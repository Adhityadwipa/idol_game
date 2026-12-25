// Karya & panggung di Dunia Idol: lagu berlapis, poster, musikal, tukar lagu, lagu tertidur, sayembara kostum, lagu musiman, kartu foto.
import { z } from 'zod';
import { hubData, outfits } from '@/data/catalog';
import { addMoney, avg, balance, calendar, clamp, player, rngFor, uid } from './core';
import { fromCode, LookSchema, packLook, POSTER_LAYOUTS, POSTER_LOOKS, POSTER_TAGS, toCode, unpackLook, type Poster, type Tune } from './craft';
import type { OutfitSprite } from '@/data/schemas';
import type { Appearance } from '@/sprites/character';
import { addFans } from './fans';
import { members, moveSkill } from './group';
import { addWork, groupFans, isAvailable } from './idol';
import { gainExp } from './levels';
import { remember } from './memories';
import { publish } from './news';
import { GameError } from './recruit';
import { grantItem, outfitFits, outfitSprite, owns, setStyleSlot } from './style';
import type { GameState, Group, ID, Idol, Release, StatKey, Week } from './types';

export const ROLES = ['lead', 'villain', 'clown'] as const;
export type Role = (typeof ROLES)[number];
export interface Musical { week: Week; show: string; cast: { role: Role; idol_id: ID; score: number; twist: 'hit' | 'miss' | null }[]; total: number; audience: number; profit: number }
export interface CoverSwap { week: Week; mine: ID; theirs: ID; my_title: string; their_title: string; my_score: number; their_score: number; votes: number; win: boolean }
export interface Sleeper { release_id: ID; week: Week; until: Week; cause: string; options: string[]; guess?: string; push?: boolean }
export interface Contest { week: Week; group_id: ID; designs: { outfit: string; fan: string; why: number }[]; pick?: number }
export interface CardSet { release_id: ID; group_id: ID; title: string; group: string; color: string; cast: { n: string; a: Appearance; o?: string; x?: OutfitSprite }[]; done?: boolean }
export interface ForeignCard { n: string; g: string; t: string; c: string; a: Appearance; o?: string; rare: boolean }
export interface StudioState {
  posters?: Record<ID, Poster>; musical?: Musical; cover?: CoverSwap; sleeper?: Sleeper | null; sleeper_next?: Week; contest?: Contest; season_song?: { key: string; release_id: ID };
  cards?: { sets: CardSet[]; own: Record<string, number>; packs?: { week: Week; n: number }; last?: string[]; foreign?: ForeignCard[] };
}
const cfg = () => balance.hub;
const hub = (state: GameState): StudioState => (state.hub ??= {});
const pay = (state: GameState, n: number, cat: string) => {
  if (player(state).money < n) throw new GameError('err.money');
  addMoney(state, player(state).id, -n, cat);
};
const active = (state: GameState): Group[] => Object.values(state.groups).filter((g) => g.agency_id === state.player_agency_id && g.status === 'active');
const mine = (state: GameState, id: ID): Group => {
  const g = active(state).find((x) => x.id === id);
  if (!g) throw new GameError('err.notActive');
  return g;
};
const songs = (state: GameState): Release[] => Object.values(state.releases).filter((r) => r.agency_id === state.player_agency_id && !r.collab_id && state.groups[r.group_id]);
/** Sisa minggu sampai boleh lagi (0 = boleh sekarang). */
export const waitFor = (state: GameState, last: Week | undefined, gap: number): number => (last === undefined ? 0 : Math.max(0, last + gap - state.week));
const boost = (state: GameState, releaseId: ID, kind: string, mult: number, weeks: number) => {
  state.chart_events = [...(state.chart_events ?? []).filter((e) => e.release_id !== releaseId), { id: uid(state, 'ce'), release_id: releaseId, kind, mult, weeks_left: weeks, start: state.week, sign: 1 }];
};

// ---------- Lagu berlapis ----------
/** Karya yang bisa diaransemen: produksi yang belum rilis (memengaruhi skor) dan rilisan lama (hanya suara). */
export function tuneTargets(state: GameState): { id: ID; title: string; genre: string; group: string; tune?: Tune; live: boolean; seed: number }[] {
  const prod = Object.values(state.productions).filter((p) => p.stage < 8 && state.groups[p.group_id]?.agency_id === state.player_agency_id)
    .map((p) => ({ id: p.id, title: p.title, genre: p.demo?.genre ?? 'Dance-pop', group: state.groups[p.group_id]!.name, tune: p.tune, live: true, seed: p.started_week }));
  const rel = songs(state).sort((a, b) => b.release_week - a.release_week).slice(0, 12).map((r) => ({ id: r.id, title: r.title, genre: r.genre, group: state.groups[r.group_id]!.name, tune: r.tune, live: false, seed: r.cover_seed }));
  return [...prod, ...rel];
}
export function saveTune(state: GameState, target: ID, tune: Tune): void {
  if (!tuneTargets(state).some((x) => x.id === target)) throw new GameError('err.notFound');
  const t = state.productions[target] ?? state.releases[target]!;
  t.tune = tune;
}

// ---------- Poster ----------
export const posterConcept = (state: GameState, g: Group) => Object.values(state.productions).find((p) => p.group_id === g.id && p.stage < 8)?.concept ?? state.releases[g.release_ids.at(-1) ?? '']?.concept ?? g.identity_concept;
export function savePoster(state: GameState, groupId: ID, look: string, layout: Poster['layout'], tag: number, star: ID | null): void {
  const g = mine(state, groupId);
  const l = POSTER_LOOKS.find((x) => x.id === look);
  if (!l || !POSTER_LAYOUTS.includes(layout) || tag < 0 || tag >= POSTER_TAGS || (star && !g.member_ids.includes(star))) throw new GameError('err.invalid');
  const all = (hub(state).posters ??= {});
  const old = all[g.id];
  const match = l.fits.includes(posterConcept(state, g));
  // desain boleh diubah kapan saja; efeknya sekali tiap 8 minggu
  const fresh = !old || state.week - old.week >= cfg().poster_gap;
  all[g.id] = { look, layout, tag, ...(star ? { star } : {}), week: fresh ? state.week : old.week, match: fresh ? match : old.match };
  if (!fresh) return;
  g.buzz = clamp(g.buzz + (match ? 8 : 3), 0, 100);
  publish(state, 'poster', { vars: { group: g.name, fandom: g.fandom_name }, group_id: g.id, views: 8000 + groupFans(g) * 0.1 });
}

// ---------- Drama musikal ----------
const ROLE_STATS: Record<Role, StatKey[]> = { lead: ['vocal', 'acting', 'stage'], villain: ['charisma', 'acting', 'vocal'], clown: ['variety', 'acting', 'stage'] };
const AGAINST: Record<Role, string[]> = { lead: ['rebel', 'introvert', 'careless_sns'], villain: ['cheerful', 'fanfriendly', 'moodmaker', 'fragile'], clown: ['perfectionist', 'ambitious', 'introvert'] };
export const roleFit = (i: Idol, r: Role): number => Math.round(avg(ROLE_STATS[r].map((k) => i.stats[k])));
/** Peran yang berlawanan dengan sifatnya: bisa mengejutkan, bisa juga gagal. */
export const againstType = (i: Idol, r: Role): boolean => i.traits.some((x) => AGAINST[r].includes(x));
export const castPool = (state: GameState): Idol[] => [...new Map(active(state).flatMap((g) => members(state, g)).filter(isAvailable).map((i) => [i.id, i])).values()];
export function holdMusical(state: GameState, show: string, cast: Record<Role, ID>): void {
  if (!hubData().musicals.includes(show)) throw new GameError('err.invalid');
  if (waitFor(state, hub(state).musical?.week, cfg().musical_gap)) throw new GameError('err.hub.wait', { n: waitFor(state, hub(state).musical?.week, cfg().musical_gap) });
  if (new Set(Object.values(cast)).size < 3) throw new GameError('err.sport.dup');
  const pool = castPool(state);
  const rng = rngFor(state, state.week, `musical|${show}`);
  const rows = ROLES.map((role) => {
    const i = pool.find((x) => x.id === cast[role]);
    if (!i) throw new GameError('err.notActive');
    const twist = againstType(i, role) ? (rng.chance(0.62) ? ('hit' as const) : ('miss' as const)) : null;
    return { role, i, twist, score: Math.round(clamp(roleFit(i, role) * 0.85 + rng.range(4, 16) + (twist === 'hit' ? 16 : twist === 'miss' ? -10 : 0), 5, 100)) };
  });
  pay(state, cfg().musical_cost, 'content');
  const total = Math.round(avg(rows.map((r) => r.score)));
  const audience = Math.round(6000 * (total / 50) ** 1.6 * rng.range(0.9, 1.1));
  const gross = Math.round((cfg().musical_cost * 2 * total) / 50);
  addMoney(state, player(state).id, gross, 'concert');
  for (const { i, score, twist } of rows) {
    i.personal_fame += Math.round(score * 12 + i.personal_fame * 0.01);
    i.stats.acting = Math.min(i.potential.acting, i.stats.acting + 1.5);
    i.condition.stamina = clamp(i.condition.stamina - 14, 0, 100);
    i.condition.mood = clamp(i.condition.mood + (twist === 'miss' ? -3 : 7), 0, 100);
    i.public_reputation = clamp(i.public_reputation + (score >= 60 ? 5 : 1), -100, 100);
    addWork(i, 'musical');
    for (const g of active(state).filter((x) => x.member_ids.includes(i.id))) addFans(g.fans, 'casual', Math.min(4000, audience * 0.15));
  }
  hub(state).musical = { week: state.week, show, cast: rows.map(({ role, i, score, twist }) => ({ role, idol_id: i.id, score, twist })), total, audience, profit: Math.round(gross * balance.economy.player_income_mult - cfg().musical_cost) };
  gainExp(state, 25);
  const best = [...rows].sort((a, b) => b.score - a.score)[0]!;
  const bg = active(state).find((x) => x.member_ids.includes(best.i.id))!;
  publish(state, 'musical', { vars: { name: best.i.stage_name, group: bg.name, show, n: audience }, group_id: bg.id, idol_id: best.i.id, views: 20000 + audience }, rows.map((r) => r.i.id));
}

// ---------- Tukar lagu ----------
export const hitOf = (state: GameState, g: Group): Release | undefined => g.release_ids.map((id) => state.releases[id]).filter((r): r is Release => !!r && !r.collab_id).sort((a, b) => b.streams_total - a.streams_total || b.score.total - a.score.total)[0];
export function coverRivals(state: GameState, g: Group): Group[] {
  return Object.values(state.groups).filter((x) => x.id !== g.id && x.status === 'active' && !x.overseas_id && hitOf(state, x))
    .sort((a, b) => Math.abs(Math.log((groupFans(a) + 1) / (groupFans(g) + 1))) - Math.abs(Math.log((groupFans(b) + 1) / (groupFans(g) + 1)))).slice(0, 6);
}
const stagePower = (state: GameState, g: Group): number => avg(members(state, g).map((m) => (m.stats.vocal + moveSkill(g, m) + m.stats.stage) / 3));
export function swapSongs(state: GameState, groupId: ID, otherId: ID): void {
  const g = mine(state, groupId);
  const o = coverRivals(state, g).find((x) => x.id === otherId);
  const a = hitOf(state, g);
  const b = o && hitOf(state, o);
  const wait = waitFor(state, hub(state).cover?.week, cfg().cover_gap);
  if (wait) throw new GameError('err.hub.wait', { n: wait });
  if (!o || !a || !b) throw new GameError('err.invalid');
  const rng = rngFor(state, state.week, `cover|${g.id}|${o.id}`);
  // makin jauh konsepnya, makin sulit dibawakan tapi makin mengejutkan
  const far = a.concept !== b.concept;
  const my = Math.round(clamp(stagePower(state, g) + rng.range(far ? -10 : -4, far ? 18 : 10), 5, 100));
  const their = Math.round(clamp(stagePower(state, o) + rng.range(far ? -10 : -4, far ? 18 : 10), 5, 100));
  const votes = Math.round(clamp(50 + (my - their) * 1.4, 12, 88));
  const win = votes >= 50;
  g.buzz = clamp(g.buzz + (win ? 12 : 8), 0, 100);
  o.buzz = clamp(o.buzz + 8, 0, 100);
  g.fans.mood = clamp(g.fans.mood + (win ? 6 : -3), 0, 100);
  addFans(g.fans, 'casual', Math.min(6000, o.fans.core * 0.01 * (win ? 1 : 0.4)));
  boost(state, a.id, 'celebrity_cover', win ? 2 : 2.8, 4); // versi mereka yang lebih laku ikut mengangkat lagu asli kita
  boost(state, b.id, 'celebrity_cover', win ? 2.8 : 2, 4);
  for (const m of members(state, g)) m.condition.stamina = clamp(m.condition.stamina - 8, 0, 100);
  const oa = state.agencies[o.agency_id];
  if (oa && !oa.is_player) oa.relation = clamp(oa.relation + 4, -100, 100);
  hub(state).cover = { week: state.week, mine: g.id, theirs: o.id, my_title: a.title, their_title: b.title, my_score: my, their_score: their, votes, win };
  gainExp(state, 15);
  publish(state, 'coverswap', { vars: { group: g.name, other: o.name, title: b.title, n: votes }, group_id: g.id, views: 15000 + (groupFans(g) + groupFans(o)) * 0.1 });
}

// ---------- Lagu yang tertidur ----------
export const SLEEPER_CAUSES = ['viral_challenge', 'drama_ost', 'variety_bgm', 'fancam_viral', 'overseas_tiktok'] as const;
function rollSleeper(state: GameState): void {
  const h = hub(state);
  const s = h.sleeper;
  if (s && !s.guess && state.week >= s.until) { s.guess = '-'; s.push = false; boost(state, s.release_id, s.cause, 2, 3); }
  if ((s && !s.guess) || state.week < (h.sleeper_next ?? 0)) return;
  const rng = rngFor(state, state.week, 'sleeper');
  const busy = new Set((state.chart_events ?? []).map((e) => e.release_id));
  const pool = songs(state).filter((r) => state.week - r.release_week > cfg().sleeper_age && !busy.has(r.id));
  if (!pool.length || !rng.chance(0.08)) return;
  const r = rng.pick(pool);
  const all = rng.shuffle([...SLEEPER_CAUSES]);
  h.sleeper = { release_id: r.id, week: state.week, until: state.week + 3, cause: all[0]!, options: rng.shuffle(all.slice(0, 3)) };
  h.sleeper_next = state.week + cfg().sleeper_gap;
}
export function answerSleeper(state: GameState, guess: string, push: boolean): void {
  const s = state.hub?.sleeper;
  const r = s && state.releases[s.release_id];
  if (!s || s.guess || !r || !s.options.includes(guess)) throw new GameError('err.invalid');
  if (push) pay(state, cfg().sleeper_push, 'marketing');
  s.guess = guess;
  s.push = push;
  const right = guess === s.cause;
  boost(state, r.id, s.cause, push ? (right ? 5.5 : 2.2) : right ? 3.6 : 2.8, push ? 4 : 6);
  const g = state.groups[r.group_id]!;
  if (!push) g.fans.loyalty = clamp(g.fans.loyalty + 2, 0, 100);
  if (g.status === 'active') g.buzz = clamp(g.buzz + (right ? 8 : 4), 0, 100);
  publish(state, 'sleeper', { vars: { group: g.name, title: r.title, ev: s.cause }, group_id: g.id, views: 25000 });
}

// ---------- Sayembara kostum ----------
const FAN_NAMES = ['Rara', 'Minseo', 'Haruka', 'Dito', 'Yuna', 'Lintang', 'Sora', 'Kei', 'Nadia', 'Jiho', 'Mei', 'Bagas'];
export const CONTEST_WHYS = 6;
export function openContest(state: GameState, groupId: ID): void {
  const g = mine(state, groupId);
  const c = hub(state).contest;
  const wait = c && c.pick === undefined ? 1 : waitFor(state, c?.week, cfg().contest_gap);
  if (wait) throw new GameError('err.hub.wait', { n: wait });
  const rng = rngFor(state, state.week, `contest|${g.id}`);
  const ms = members(state, g);
  const pool = outfits().filter((o) => ['Epic', 'Legendary'].includes(o.rarity) && !owns(state, o.id) && ms.every((m) => outfitFits(o, m)));
  const some = pool.length >= 3 ? pool : outfits().filter((o) => o.rarity !== 'Common' && !owns(state, o.id) && ms.some((m) => outfitFits(o, m)));
  if (some.length < 3) throw new GameError('err.notFound');
  const names = rng.shuffle([...FAN_NAMES]);
  const whys = rng.shuffle([1, 2, 3, 4, 5, 6]);
  hub(state).contest = { week: state.week, group_id: g.id, designs: rng.shuffle([...some]).slice(0, 3).map((o, n) => ({ outfit: o.id, fan: names[n]!, why: whys[n]! })) };
}
export function pickContest(state: GameState, n: number): void {
  const c = hub(state).contest;
  const d = c?.designs[n];
  if (!c || c.pick !== undefined || !d) throw new GameError('err.invalid');
  const g = mine(state, c.group_id);
  pay(state, cfg().contest_prize, 'styling');
  c.pick = n;
  grantItem(state, d.outfit);
  const o = outfits().find((x) => x.id === d.outfit)!;
  for (const m of members(state, g)) if (m.agency_id === state.player_agency_id && outfitFits(o, m)) setStyleSlot(state, m.id, 'stage', o.id);
  g.fans.mood = clamp(g.fans.mood + 6, 0, 100);
  g.fans.loyalty = clamp(g.fans.loyalty + 2, 0, 100);
  addFans(g.fans, 'core', Math.min(2000, g.fans.core * 0.01));
  gainExp(state, 12);
}

// ---------- Musim & lagu tahunan ----------
export const SEASONS = ['winter', 'spring', 'summer', 'autumn'] as const;
export type Season = (typeof SEASONS)[number];
export const SEASON_THEME: Record<Season, string> = { winter: 'winter', spring: 'spring', summer: 'summer', autumn: 'rain' };
export const seasonOf = (week: Week): Season => SEASONS[Math.floor((calendar(week).month % 12) / 3)]!;
/** Desember dihitung bersama Januari–Februari berikutnya. */
export const seasonKey = (week: Week): string => { const c = calendar(week); return `${c.month === 12 ? c.year + 1 : c.year}${seasonOf(week)}`; };
export const seasonSongs = (state: GameState, season = seasonOf(state.week)): Release[] => songs(state).filter((r) => r.theme === SEASON_THEME[season]).sort((a, b) => b.score.total - a.score.total);
function rollSeason(state: GameState): void {
  if (seasonKey(state.week) === seasonKey(state.week - 1)) return;
  // lagu musiman yang bagus kembali sendiri tiap tahun
  const r = seasonSongs(state).find((x) => x.score.total >= cfg().season_score && state.week - x.release_week > 24);
  if (r) boost(state, r.id, 'season', 2.6, 6);
}
export function promoteSeason(state: GameState, releaseId: ID): void {
  const key = seasonKey(state.week);
  const r = seasonSongs(state).find((x) => x.id === releaseId);
  if (!r || hub(state).season_song?.key === key) throw new GameError('err.invalid');
  pay(state, cfg().season_cost, 'marketing');
  hub(state).season_song = { key, release_id: r.id };
  boost(state, r.id, 'season', 2.6 + r.score.total / 50, 6);
  const g = state.groups[r.group_id]!;
  g.fans.mood = clamp(g.fans.mood + 5, 0, 100);
  if (g.status === 'active') g.buzz = clamp(g.buzz + 6, 0, 100);
}

// ---------- Buku kartu foto ----------
export const cardKey = (set: CardSet, n: number, rare: boolean) => `${set.release_id}|${n}|${rare ? 1 : 0}`;
export const CARD_PACKS = 5;
const MAX_SETS = 14;
/** Kartu memotret kostum & rambut member tepat saat rilis. */
export function addCardSet(state: GameState, r: Release): void {
  const c = (hub(state).cards ??= { sets: [], own: {} });
  const g = state.groups[r.group_id];
  if (!g || c.sets.some((x) => x.release_id === r.id)) return;
  const cast = members(state, g).slice(0, 13).map((i) => { const o = i.style_slots?.stage ?? i.equipped_outfit_id; return { n: i.stage_name, a: i.appearance, ...(o ? { o } : {}), ...(i.custom_outfit && outfitSprite(i, 'stage') === i.custom_outfit ? { x: i.custom_outfit } : {}) }; });
  if (!cast.length) return;
  c.sets.unshift({ release_id: r.id, group_id: g.id, title: r.title, group: g.name, color: g.official_colors[0]!, cast });
  if (c.sets.length > MAX_SETS) {
    // yang dilepas: set terlama yang belum punya kartu; bila semua punya, biarkan
    const k = c.sets.findLastIndex((x) => !Object.keys(c.own).some((o) => o.startsWith(`${x.release_id}|`)));
    if (k > 0) c.sets.splice(k, 1);
  }
}
export const packsLeft = (state: GameState): number => CARD_PACKS - (state.hub?.cards?.packs?.week === state.week ? state.hub.cards.packs.n : 0);
export function openPack(state: GameState, releaseId: ID): void {
  const c = hub(state).cards;
  const set = c?.sets.find((x) => x.release_id === releaseId);
  if (!c || !set) throw new GameError('err.notFound');
  if (packsLeft(state) <= 0) throw new GameError('err.hub.packs');
  pay(state, cfg().card_pack, 'content');
  const n = CARD_PACKS - packsLeft(state);
  const rng = rngFor(state, state.week, `pack|${releaseId}|${n}`);
  c.packs = { week: state.week, n: n + 1 };
  c.last = Array.from({ length: 3 }, () => cardKey(set, rng.int(0, set.cast.length - 1), rng.chance(cfg().card_rare)));
  for (const k of c.last) c.own[k] = (c.own[k] ?? 0) + 1;
  if (!set.done && set.cast.every((_, k) => c.own[cardKey(set, k, false)] && c.own[cardKey(set, k, true)])) {
    set.done = true;
    const g = state.groups[set.group_id];
    if (g && g.status !== 'disbanded') { g.fans.loyalty = clamp(g.fans.loyalty + 4, 0, 100); g.fans.mood = clamp(g.fans.mood + 6, 0, 100); }
    gainExp(state, 40);
  }
}
const CARD = 'KAC1.';
const CardSchema = z.object({ n: z.string().trim().min(1).max(20), g: z.string().trim().min(1).max(20), t: z.string().trim().min(1).max(40), c: z.string().regex(/^#[0-9A-Fa-f]{6}$/), f: z.boolean(), p: LookSchema, o: z.string().max(40).optional(), r: z.boolean() });
const findCard = (state: GameState, key: string) => {
  const [rid, n, rare] = key.split('|');
  const set = state.hub?.cards?.sets.find((x) => x.release_id === rid);
  const m = set?.cast[Number(n)];
  return set && m ? { set, m, rare: rare === '1' } : null;
};
export function cardCode(state: GameState, key: string): string {
  const x = findCard(state, key);
  if (!x) return '';
  return toCode(CARD, { n: x.m.n.slice(0, 20), g: x.set.group.slice(0, 20), t: x.set.title.slice(0, 40), c: x.set.color, f: !!x.m.a.feminine, p: packLook(x.m.a), ...(x.m.o ? { o: x.m.o } : {}), r: x.rare } satisfies z.infer<typeof CardSchema>);
}
/** Kartu kembar dilepas saat kodenya dikirim ke teman. */
export function sendCard(state: GameState, key: string): void {
  const own = state.hub?.cards?.own;
  if (!own || (own[key] ?? 0) < 2 || !findCard(state, key)) throw new GameError('err.card.dup');
  own[key]!--;
}
export function receiveCard(state: GameState, code: string): void {
  const d = fromCode(CARD, code, CardSchema);
  if (!d || (d.o && !outfits().some((o) => o.id === d.o))) throw new GameError('err.friend.code');
  const c = (hub(state).cards ??= { sets: [], own: {} });
  const list = (c.foreign ??= []);
  if (list.some((x) => x.n === d.n && x.g === d.g && x.t === d.t && x.rare === d.r)) throw new GameError('err.card.have');
  list.unshift({ n: d.n, g: d.g, t: d.t, c: d.c, a: unpackLook(d.p, d.f), ...(d.o ? { o: d.o } : {}), rare: d.r });
  list.length = Math.min(list.length, 24);
}

export function runStudio(state: GameState): void {
  if (!hub(state).cards) for (const g of active(state)) { const r = state.releases[g.release_ids.at(-1) ?? '']; if (r && !r.collab_id) addCardSet(state, r); }
  for (const r of songs(state)) if (r.release_week === state.week - 1) addCardSet(state, r);
  rollSeason(state);
  rollSleeper(state);
}
