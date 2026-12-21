// Kanal berita: artikel dari kejadian nyata di dunia game + gosip mingguan. Berita tentang artis pemain bisa ditanggapi.
import { newsDefs } from '@/data/catalog';
import { hashString } from '@/sprites/color';
import { addMoney, avg, balance, clamp, player, rngFor } from './core';
import { addFans } from './fans';
import { members, relation } from './group';
import { groupFans, idolTag } from './idol';
import { remember } from './memories';
import { GameError } from './recruit';
import type { GameEvent, GameState, Group, ID, Idol, Week } from './types';

export const NEWS_RESPONSES = ['confirm', 'deny', 'silent', 'sue'] as const;
export type NewsResponse = (typeof NEWS_RESPONSES)[number];
export interface Article {
  id: ID;
  week: Week;
  /** Id di data/news.json, atau jenis pop-up pengumuman (teks news.*). */
  def: string;
  title: number;
  vars: Record<string, string | number>;
  group_id?: ID;
  idol_id?: ID;
  other_id?: ID;
  views: number;
  mine?: boolean;
  /** Skandal: ditanggapi lewat event terkait. */
  event_id?: ID;
  /** Gosip tentang artis kita: tenggat menanggapi & kebenarannya. */
  until?: Week;
  truth?: boolean;
  response?: NewsResponse;
  effect?: { fans: number; mood: number; buzz: number };
}
type Fx = { core: number; mood: number; buzz: number; rep: number; pub: number };

export const newsDef = (id: string) => newsDefs().find((d) => d.id === id);
const KEEP = 100;

export function publish(state: GameState, def: string, a: Omit<Article, 'id' | 'week' | 'def' | 'title' | 'mine'>, cast?: ID[]): void {
  const mine = state.groups[a.group_id ?? '']?.agency_id === state.player_agency_id || state.idols[a.idol_id ?? '']?.agency_id === state.player_agency_id;
  // berita sejenis tentang artis lain maks 2 per minggu supaya kanal tidak monoton
  if (!mine && (state.articles ?? []).filter((x) => x.week === state.week && x.def === def && !x.mine).length >= 2) return;
  state.news_seq = (state.news_seq ?? 0) + 1;
  const id = `n${state.news_seq}`;
  if (mine) remember(state, def, state.groups[a.group_id ?? ''], a.idol_id, a.vars, cast);
  const art: Article = { id, week: state.week, def, title: 1 + (hashString(`${state.seed}|${id}`) % (newsDef(def)?.titles ?? 1)), ...a, views: Math.round(a.views), ...(mine ? { mine } : {}) };
  const list = [art, ...(state.articles ?? [])];
  // berita yang masih menunggu tanggapan tidak pernah terpotong
  state.articles = list.filter((x, k) => k < KEEP || (x.until !== undefined && !x.response));
}

/** Skandal/rumor artis kita ikut diberitakan; tanggapannya lewat event yang sama. */
export function publishScandal(state: GameState, e: GameEvent): void {
  const g = state.groups[e.group_id ?? state.idols[e.idol_id ?? '']?.group_ids[0] ?? ''];
  publish(state, 'scandal', { vars: { ...e.vars, topic: e.type, ekey: e.key, agency: player(state).name, name: state.idols[e.idol_id ?? '']?.stage_name ?? g?.name ?? '', group: g?.name ?? '' }, group_id: g?.id, idol_id: e.idol_id, event_id: e.id, views: (g ? groupFans(g) : 0) + 10000 });
}

/** Gosip tentang artis kita yang masih menunggu tanggapan. */
export const pendingArticles = (state: GameState): Article[] => (state.articles ?? []).filter((a) => a.until !== undefined && !a.response);

function gossip(state: GameState, g: Group, key: string, mine: boolean): void {
  const rng = rngFor(state, state.week, `gossip|${key}`);
  const ms = members(state, g).filter((i) => i.status === 'active');
  if (!ms.length) return;
  const pool = newsDefs().filter((d) => d.gossip && !(d.gossip.scope === 'group' && ms.length < 2 && d.id === 'feud'));
  let roll = rng.range(0, pool.reduce((s, d) => s + d.gossip!.weight, 0));
  const def = pool.find((d) => (roll -= d.gossip!.weight) <= 0) ?? pool[0]!;
  const scope = def.gossip!.scope;
  const i = scope === 'group' ? undefined : rng.pick(ms);
  let other: Idol | undefined;
  if (scope === 'pair') {
    const near = Object.values(state.groups).filter((x) => x.id !== g.id && x.agency_id !== state.player_agency_id && x.status === 'active').sort((a, b) => Math.abs(groupFans(a) - groupFans(g)) - Math.abs(groupFans(b) - groupFans(g))).slice(0, 20);
    const partners = near.flatMap((x) => members(state, x)).filter((x) => x.age >= 19 && x.gender !== i!.gender);
    if (!partners.length || i!.age < 19) return;
    other = rng.pick(partners);
  }
  let truth = rng.chance(def.gossip!.truth);
  // kejadian yang bisa diperiksa memakai keadaan sebenarnya
  if (mine && def.id === 'overwork') truth = avg(ms.map((m) => m.condition.stamina)) < 45;
  if (mine && def.id === 'feud') truth = ms.some((a) => ms.some((b) => a !== b && relation(g, a.id, b.id) < -20));
  const vars = { group: g.name, fandom: g.fandom_name, agency: state.agencies[g.agency_id]?.name ?? '', name: i ? idolTag(state, i) : g.name, other: other ? idolTag(state, other) : '' };
  publish(state, def.id, { vars, group_id: g.id, idol_id: i?.id, other_id: other?.id, views: (groupFans(g) * 0.3 + 2000) * rng.range(0.5, 2), ...(mine ? { until: state.week + balance.news.answer_weeks, truth } : {}) });
  if (!mine) {
    g.buzz = clamp(g.buzz + 4, 0, 100);
    g.fans.mood = clamp(g.fans.mood + (def.tone === 'good' ? 3 : def.tone === 'bad' ? -4 : 0), 0, 100);
  }
}

/** Mingguan (di awal minggu baru): tutup tenggat, lalu gosip baru untuk artis lain dan sesekali artis kita. */
export function runNews(state: GameState): void {
  for (const a of pendingArticles(state)) if (a.until! <= state.week) respondArticle(state, a.id, 'silent');
  const rng = rngFor(state, state.week, 'news');
  const active = Object.values(state.groups).filter((g) => g.status === 'active');
  const npc = active.filter((g) => g.agency_id !== state.player_agency_id).sort((a, b) => groupFans(b) - groupFans(a)).slice(0, 50);
  const n = rng.int(...(balance.news.npc_weekly as [number, number]));
  for (const g of rng.shuffle(npc).slice(0, n)) gossip(state, g, g.id, false);
  const mine = active.filter((g) => g.agency_id === state.player_agency_id && g.release_ids.length > 0);
  const last = (state.articles ?? []).find((a) => a.until !== undefined);
  if (mine.length && (!last || state.week - last.week >= balance.news.mine_gap) && rng.chance(balance.news.mine_chance)) gossip(state, rng.pick(mine), 'mine', true);
}

/** Tanggapan resmi agensi atas berita artisnya. Membantah hal yang benar berisiko terbongkar. */
export function respondArticle(state: GameState, id: ID, response: NewsResponse): void {
  const a = pendingArticles(state).find((x) => x.id === id);
  if (!a) throw new GameError('err.notFound');
  const def = newsDef(a.def)!;
  const me = player(state);
  if (response === 'sue') {
    if (def.tone !== 'bad') throw new GameError('err.invalid');
    if (me.staff.legal <= 0) throw new GameError('err.needLegal');
    if (me.money < balance.news.sue_cost) throw new GameError('err.money');
    addMoney(state, me.id, -balance.news.sue_cost, 'legal');
  }
  a.response = response;
  const g = state.groups[a.group_id ?? ''];
  if (!g || g.status === 'disbanded') return;
  const exposed = response === 'deny' && def.tone === 'bad' && !!a.truth && rngFor(state, state.week, `expose|${a.id}`).chance(balance.news.expose_chance);
  const table = balance.news.fx as Record<string, Record<string, Fx>>;
  const fx = exposed ? (balance.news.exposed as Fx) : table[def.tone]![`${response}_${a.truth ? 'true' : 'false'}`]!;
  const before = groupFans(g);
  addFans(g.fans, 'core', g.fans.core * fx.core);
  addFans(g.fans, 'casual', g.fans.casual * fx.core * 0.5);
  g.fans.mood = clamp(g.fans.mood + fx.mood, 0, 100);
  g.buzz = clamp(g.buzz + fx.buzz, 0, 100);
  me.reputation = clamp(me.reputation + fx.rep, 0, 100);
  const who = a.idol_id ? [state.idols[a.idol_id]] : members(state, g);
  for (const i of who) {
    if (!i) continue;
    i.public_reputation = clamp(i.public_reputation + fx.pub, -100, 100);
    if (def.tone === 'bad') i.condition.stress = clamp(i.condition.stress + 5, 0, 100);
  }
  a.effect = { fans: Math.round(groupFans(g) - before), mood: fx.mood, buzz: fx.buzz };
  if (response !== 'silent') publish(state, exposed ? 'exposed' : 'statement', { vars: { ...a.vars, resp: response }, group_id: a.group_id, idol_id: a.idol_id, views: a.views * 0.8 });
}
