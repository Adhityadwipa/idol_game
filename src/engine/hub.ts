// Dunia Idol: siaran langsung, chat grup, surat fans, hari tukar posisi, semesta MV, lelang demo, olahraga, kafe, agensi teman, warisan.
import { z } from 'zod';
import { hubData } from '@/data/catalog';
import { LIGHTSTICK_SHAPES, LOGO_STYLES } from '@/sprites/assets';
import { EYE_COLORS, EYE_SHAPE_IDS } from '@/sprites/body/head';
import type { Appearance } from '@/sprites/character';
import { HAIR_STYLE_IDS } from '@/sprites/hair';
import { addMoney, avg, balance, calendar, clamp, player, rngFor, uid } from './core';
import { runAlumni, type Alumnus, type Reunion } from './alumni';
import type { DemoItem } from './demos';
import { addFans } from './fans';
import { changeRelation, members } from './group';
import { generateIdol, groupFans, isAvailable } from './idol';
import { gainExp } from './levels';
import type { Memory } from './memories';
import { remember } from './memories';
import { publish } from './news';
import { GameError } from './recruit';
import { createNpcGroup, newAgency } from './world';
import { CONCEPTS, GENRES, type GameState, type Group, type ID, type Idol, type StatKey, type Week, type WeekReport } from './types';

export interface Live { leaked?: boolean; idol_id: ID; week: Week; qs: string[]; picks: number[]; score: number; viewers: number; result?: { fans: number; mood: number; leak: boolean } }
export interface Chat { id: string; week: Week; group_id: ID; chat: string; who: ID[]; reply?: number }
export interface FanStory { name: string; app: Appearance; group_id: ID; group: string; bond: number; next: Week; letters: { week: Week; n: number; mood: string; reply?: string }[]; ending?: 'staff' | 'friend' | 'quiet' }
export const SWAP_ROLES = ['vocal', 'dance', 'rap'] as const;
export interface SwapDay { year: number; group_id: ID; results: { idol_id: ID; from: string; to: string; score: number; grade: 'gem' | 'ok' | 'chaos' }[] }
export interface Lore { links: { release_id: ID; symbol: string }[]; story: string; chain: number; done: number; theory?: 'wait' | 'true' | 'false' | 'mystery' }
export interface Auction { id: string; week: Week; until: Week; demo: DemoItem; price: number; leader: ID | null; rivals: { id: ID; max: number; out: boolean; mad?: boolean }[]; log: { who: ID; price: number }[]; result?: 'won' | 'lost' }
export interface Sports { year: number; results: { event: string; idol_id: ID; rank: number; field: { name: string; score: number; mine?: boolean }[] }[] }
export interface Cafe { level: number; menu: string[]; taste: string; staff?: ID; last?: { visitors: number; profit: number; hits: number }; total: number }
export interface Legacy { gen: number; money: number; reputation: number; halls: { agency: string; years: number; trophies: number; groups: { name: string; color: string; logo: number; trophies: number }[] }[] }
export interface Hub {
  live?: Live | null; chats?: Chat[]; fan?: FanStory; fans_done?: { name: string; ending: string }[]; swap?: SwapDay; lore?: Record<ID, Lore>; auction?: Auction | null; sports?: Sports; cafe?: Cafe;
  friends?: { agency_id: ID; group_id: ID }[]; legacy?: Legacy; memories?: Memory[]; memory_seq?: number; alumni?: Alumnus[]; reunion?: Reunion | null;
}
const cfg = () => balance.hub;
const hub = (state: GameState): Hub => (state.hub ??= {});
const pay = (state: GameState, n: number, cat: string) => {
  if (n <= 0) return;
  if (player(state).money < n) throw new GameError('err.money');
  addMoney(state, player(state).id, -n, cat);
};
export const myActive = (state: GameState): Group[] => Object.values(state.groups).filter((g) => g.agency_id === state.player_agency_id && g.status === 'active').sort((a, b) => groupFans(b) - groupFans(a));
const ownActive = (state: GameState, id: ID): Group => {
  const g = myActive(state).find((x) => x.id === id);
  if (!g) throw new GameError('err.notActive');
  return g;
};

// ---------- Siaran langsung ----------
export function startLive(state: GameState, idolId: ID): void {
  const i = state.idols[idolId];
  const g = i && myActive(state).find((x) => x.member_ids.includes(idolId));
  const h = hub(state);
  if (!i || !g || !isAvailable(i)) throw new GameError('err.notActive');
  if (h.live?.week === state.week) throw new GameError('err.hub.once');
  if (i.condition.stamina < 20) throw new GameError('err.hub.stamina');
  i.condition.stamina -= cfg().live_stamina;
  const rng = rngFor(state, state.week, `live|${idolId}`);
  h.live = { idol_id: idolId, week: state.week, qs: rng.shuffle(hubData().live.map((q) => q.id)).slice(0, 3), picks: [], score: 0, viewers: Math.round(200 + (g.fans.core * 0.06 + i.personal_fame * 0.03) * rng.range(0.7, 1.3)) };
}
export function answerLive(state: GameState, choice: number): void {
  const l = hub(state).live;
  const i = l && state.idols[l.idol_id];
  if (!l || !i || l.result) throw new GameError('err.invalid');
  const g = myActive(state).find((x) => x.member_ids.includes(i.id));
  const qid = l.qs[l.picks.length]!;
  const a = hubData().live.find((q) => q.id === qid)!.answers[choice]!;
  l.picks.push(choice);
  // tantangan bakat (nyanyi/dance) bergantung skill sebenarnya
  const talent = a.stat ? (i.stats[a.stat] >= 45 ? 1 : -2) : 0;
  l.score += a.score + talent;
  l.viewers = Math.round(l.viewers * (1 + (a.score + talent) * 0.08));
  const leak = !!a.leak && Object.values(state.productions).some((p) => p.group_id === g?.id && p.stage < 8);
  if (g) {
    g.fans.mood = clamp(g.fans.mood + (a.mood ?? 0) + talent, 0, 100);
    g.buzz = clamp(g.buzz + (a.buzz ?? 0) + (leak ? 10 : 0), 0, 100);
  }
  i.condition.stress = clamp(i.condition.stress + (a.stress ?? 0), 0, 100);
  if (leak) player(state).reputation = clamp(player(state).reputation - 2, 0, 100);
  if (l.picks.length < l.qs.length) { l.leaked ||= leak; return; }
  const fans = Math.round(Math.min(cfg().live_gain_cap, l.viewers * 0.03 * Math.max(0, l.score)));
  if (g) { addFans(g.fans, 'casual', fans); g.fans.mood = clamp(g.fans.mood + 2, 0, 100); }
  i.personal_fame += Math.round(fans * 0.3);
  gainExp(state, 8);
  l.result = { fans, mood: 2, leak: leak || !!l.leaked };
}

// ---------- Chat grup ----------
function rollChat(state: GameState): void {
  const h = hub(state);
  h.chats = (h.chats ?? []).filter((c) => state.groups[c.group_id]).slice(0, 20);
  const rng = rngFor(state, state.week, 'chat');
  if (h.chats.some((c) => c.reply === undefined && c.week >= state.week - 3) || !rng.chance(cfg().chat_chance)) return;
  const gs = myActive(state).filter((g) => g.member_ids.length > 1);
  if (!gs.length) return;
  const g = rng.pick(gs);
  const ms = members(state, g);
  const mood = avg(ms.map((m) => m.condition.mood));
  const when = avg(ms.map((m) => m.condition.stamina)) < 45 ? 'tired' : mood > 70 ? 'happy' : mood < 45 ? 'sad' : undefined;
  const recent = h.chats.slice(0, 4).map((c) => c.chat);
  const pool = hubData().chats.filter((c) => (!c.when || c.when === when) && !recent.includes(c.id));
  if (!pool.length) return;
  const c = rng.pick(pool);
  h.chats.unshift({ id: `c${state.week}`, week: state.week, group_id: g.id, chat: c.id, who: rng.shuffle(ms.map((m) => m.id)).slice(0, 3) });
}
export function replyChat(state: GameState, chatId: string, choice: number): void {
  const c = hub(state).chats?.find((x) => x.id === chatId);
  const g = c && state.groups[c.group_id];
  if (!c || !g || c.reply !== undefined) throw new GameError('err.notFound');
  const r = hubData().chats.find((x) => x.id === c.chat)!.replies[choice]!;
  pay(state, r.money ?? 0, 'other');
  c.reply = choice;
  for (const m of members(state, g)) {
    m.condition.mood = clamp(m.condition.mood + (r.mood ?? 0), 0, 100);
    m.condition.stress = clamp(m.condition.stress + (r.stress ?? 0), 0, 100);
    m.loyalty = clamp(m.loyalty + (r.loyalty ?? 0), 0, 100);
  }
  if (r.rel && c.who[0] && c.who[1] && g.member_ids.includes(c.who[0]) && g.member_ids.includes(c.who[1])) changeRelation(g, c.who[0], c.who[1], r.rel);
}

// ---------- Kisah satu fans ----------
export const FAN_CHAPTERS = 8;
function rollFan(state: GameState): void {
  const h = hub(state);
  const rng = rngFor(state, state.week, 'fan');
  if (!h.fan || (h.fan.ending && state.week >= h.fan.next)) {
    const gs = myActive(state).filter((g) => g.release_ids.length);
    if (!gs.length) return;
    if (h.fan?.ending) h.fans_done = [...(h.fans_done ?? []), { name: h.fan.name, ending: h.fan.ending }].slice(-12);
    // hanya nama & wajahnya yang dipakai; ia bukan idol dan tidak masuk daftar idol
    const x = generateIdol(state, rng, { quality: 0.1, ageRange: [15, 17] });
    const g = rng.pick(gs);
    h.fan = { name: x.stage_name.charAt(0) + x.stage_name.slice(1).toLowerCase(), app: x.appearance, group_id: g.id, group: g.name, bond: 30, next: state.week, letters: [] };
  }
  const f = h.fan;
  if (f.ending || state.week < f.next) return;
  const last = f.letters.at(-1);
  if (last && !last.reply) f.bond = clamp(f.bond - 5, 0, 100);
  const g = state.groups[f.group_id];
  const mood = !g || g.status === 'disbanded' ? 'gone' : g.status === 'hiatus' ? 'hiatus' : state.show_results.some((r) => r.week >= state.week - 5 && state.releases[r.winner_release]?.group_id === g.id) ? 'win' : g.last_release_week !== null && state.week - g.last_release_week < 5 ? 'comeback' : g.fans.mood < 45 ? 'worried' : 'quiet';
  f.letters.push({ week: state.week, n: f.letters.length + 1, mood });
  f.next = state.week + cfg().fan_gap;
}
export function replyFan(state: GameState, reply: string): void {
  const f = hub(state).fan;
  const l = f?.letters.at(-1);
  const r = hubData().fan_replies.find((x) => x.id === reply);
  if (!f || !l || l.reply || !r) throw new GameError('err.invalid');
  pay(state, r.cost, 'other');
  l.reply = reply;
  f.bond = clamp(f.bond + r.bond, 0, 100);
  const g = state.groups[f.group_id];
  if (g && r.bond > 0) g.fans.mood = clamp(g.fans.mood + 2, 0, 100);
  if (l.n < FAN_CHAPTERS) return;
  f.ending = f.bond >= 80 ? 'staff' : f.bond >= 45 ? 'friend' : 'quiet';
  f.next = state.week + 8;
  if (f.ending !== 'quiet') {
    player(state).reputation = clamp(player(state).reputation + (f.ending === 'staff' ? 4 : 2), 0, 100);
    if (g && g.status !== 'disbanded') { g.fans.loyalty = clamp(g.fans.loyalty + (f.ending === 'staff' ? 8 : 4), 0, 100); addFans(g.fans, 'core', Math.min(3000, g.fans.core * 0.02)); }
  }
}

// ---------- Hari tukar posisi (sekali setahun, April) ----------
const inWindow = (week: Week, start: number) => { const w = calendar(week).weekOfYear; return w >= start && w < start + 4; };
export const swapOpen = (state: GameState): boolean => inWindow(state.week, cfg().swap_week) && state.hub?.swap?.year !== calendar(state.week).year && myActive(state).some((g) => g.member_ids.length > 1);
export function runSwapDay(state: GameState, groupId: ID): void {
  const g = ownActive(state, groupId);
  if (!swapOpen(state) || g.member_ids.length < 2) throw new GameError('err.hub.closed');
  const rng = rngFor(state, state.week, `swap|${groupId}`);
  const results = members(state, g).filter(isAvailable).map((m) => {
    const order = [...SWAP_ROLES].sort((a, b) => m.stats[b] - m.stats[a]);
    const from = order[0]!;
    const to = rng.pick(order.slice(1));
    const score = Math.round(clamp(m.stats[to] * 0.55 + m.stats.variety * 0.15 + rng.range(0, 45), 0, 100));
    const grade = score >= 60 ? ('gem' as const) : score >= 32 ? ('ok' as const) : ('chaos' as const);
    if (grade === 'gem') { m.potential[to] = Math.min(100, m.potential[to] + 4); m.stats[to] = Math.min(m.potential[to], m.stats[to] + 2); }
    m.condition.mood = clamp(m.condition.mood + (grade === 'chaos' ? 4 : 7), 0, 100);
    return { idol_id: m.id, from, to, score, grade };
  });
  if (!results.length) throw new GameError('err.notActive');
  g.buzz = clamp(g.buzz + 8 + results.filter((r) => r.grade === 'chaos').length * 2, 0, 100);
  g.fans.mood = clamp(g.fans.mood + 6, 0, 100);
  hub(state).swap = { year: calendar(state.week).year, group_id: g.id, results };
  remember(state, 'swap', g, undefined, { group: g.name });
}

// ---------- Semesta cerita MV ----------
export const symbolStory = (id: string) => hubData().symbols.find((s) => s.id === id)?.story ?? '';
/** Rilisan terbaru tiap grup yang masih bisa diberi simbol. */
export function loreOpen(state: GameState): { g: Group; release_id: ID; title: string }[] {
  return myActive(state).flatMap((g) => {
    const r = state.releases[g.release_ids.at(-1) ?? ''];
    if (!r || r.collab_id || state.week - r.release_week > cfg().lore_weeks || state.hub?.lore?.[g.id]?.links.some((l) => l.release_id === r.id)) return [];
    return [{ g, release_id: r.id, title: r.title }];
  });
}
export function addSymbol(state: GameState, releaseId: ID, symbol: string): void {
  const o = loreOpen(state).find((x) => x.release_id === releaseId);
  const story = symbolStory(symbol);
  if (!o || !story) throw new GameError('err.invalid');
  const all = (hub(state).lore ??= {});
  const l = (all[o.g.id] ??= { links: [], story, chain: 0, done: 0 });
  if (l.links.slice(-3).some((x) => x.symbol === symbol)) throw new GameError('err.lore.repeat');
  const broken = l.chain > 0 && l.story !== story;
  // teori yang sudah dibenarkan lalu ceritanya diputus: fans merasa dibohongi
  if (broken && l.theory === 'true') o.g.fans.mood = clamp(o.g.fans.mood - 8, 0, 100);
  l.chain = broken ? 1 : l.chain + 1;
  l.story = story;
  l.links.push({ release_id: releaseId, symbol });
  l.theory = 'wait';
  o.g.buzz = clamp(o.g.buzz + 4 + l.chain * 2, 0, 100);
  const r = state.releases[releaseId]!;
  r.mv_views = Math.round(r.mv_views * (1 + 0.04 * Math.min(4, l.chain)));
  if (l.chain === 3) {
    l.done++;
    addFans(o.g.fans, 'core', Math.min(8000, o.g.fans.core * 0.04));
    player(state).reputation = clamp(player(state).reputation + 2, 0, 100);
    publish(state, 'lore', { vars: { group: o.g.name, fandom: o.g.fandom_name, story }, group_id: o.g.id, views: 20000 + groupFans(o.g) * 0.3 });
  }
}
export function answerTheory(state: GameState, groupId: ID, answer: 'true' | 'false' | 'mystery'): void {
  const l = state.hub?.lore?.[groupId];
  const g = ownActive(state, groupId);
  if (!l || l.theory !== 'wait') throw new GameError('err.invalid');
  l.theory = answer;
  if (answer === 'true') { addFans(g.fans, 'core', Math.min(3000, g.fans.core * 0.01)); g.fans.mood = clamp(g.fans.mood + 5, 0, 100); }
  else if (answer === 'false') { g.fans.mood = clamp(g.fans.mood - 3, 0, 100); g.buzz = clamp(g.buzz + 4, 0, 100); }
  else g.buzz = clamp(g.buzz + 6, 0, 100);
  if (l.chain >= 3) l.chain = 0; // cerita tamat; rilisan berikutnya memulai cerita baru
}

// ---------- Lelang lagu demo ----------
export const BIDS = { small: 0.06, big: 0.2, bluff: 0.45 } as const;
function rollAuction(state: GameState): void {
  const h = hub(state);
  const a = h.auction;
  if (a && !a.result && state.week >= a.until) closeAuction(state, a, false);
  if ((a && state.week < a.until + cfg().auction_gap) || !myActive(state).length) return;
  const rng = rngFor(state, state.week, 'auction');
  if (!rng.chance(0.25)) return;
  const quality = rng.int(70, 94);
  const demo: DemoItem = { id: uid(state, 'dm'), genre: rng.pick(GENRES), quality, hook: clamp(quality + rng.int(-10, 8), 50, 98), composer: rng.pick(['Moonlit Works', 'Aurora Lab', 'Velvet Keys', 'Starfall Music']), price: 0, week: state.week };
  const worth = (quality - 50) * 3_500_000;
  const pool = Object.values(state.agencies).filter((x) => !x.is_player && !x.bankrupt && ['big', 'mid'].includes(x.tier));
  const rivals = rng.shuffle(pool).slice(0, 3).map((x) => ({ id: x.id, max: Math.round(worth * rng.range(0.55, x.tier === 'big' ? 1.4 : 1.05)), out: false }));
  if (!rivals.length) return;
  h.auction = { id: `au${state.week}`, week: state.week, until: state.week + cfg().auction_weeks, demo, price: Math.round((worth * 0.35) / 1e6) * 1e6, leader: null, rivals, log: [] };
}
export const nextBid = (a: Auction, step: keyof typeof BIDS): number => Math.ceil((a.price * (1 + BIDS[step])) / 1e6) * 1e6;
function closeAuction(state: GameState, a: Auction, mine: boolean): void {
  if (mine) {
    addMoney(state, player(state).id, -a.price, 'production');
    a.demo.price = a.price;
    (state.demo_library ??= []).push(a.demo);
    a.result = 'won';
  } else {
    const w = a.rivals.find((r) => r.id === a.leader) ?? [...a.rivals].sort((x, y) => y.max - x.max)[0]!;
    a.leader = w.id;
    addMoney(state, w.id, -a.price, 'production');
    a.result = 'lost';
  }
  publish(state, 'auction', { vars: { agency: state.agencies[a.leader!]?.name ?? '', composer: a.demo.composer, price: a.price }, views: 15000 });
}
export function bidAuction(state: GameState, step: keyof typeof BIDS): void {
  const a = hub(state).auction;
  if (!a || a.result) throw new GameError('err.invalid');
  if ((state.demo_library ?? []).length >= 12) throw new GameError('err.demoFull');
  const price = nextBid(a, step);
  if (player(state).money < price) throw new GameError('err.money');
  const rng = rngFor(state, state.week, `bid|${a.id}|${a.log.length}`);
  a.price = price;
  a.leader = state.player_agency_id;
  a.log.push({ who: a.leader, price });
  for (const r of a.rivals.filter((x) => !x.out)) {
    // lompatan besar menciutkan nyali lawan; gertakan kadang malah memancing emosi
    if (step === 'big') r.max *= 0.94;
    if (step === 'bluff') { r.mad = rng.chance(0.3); r.max *= r.mad ? 1.15 : 0.72; }
    if (r.max < price * 1.05) r.out = true;
  }
  const left = a.rivals.filter((r) => !r.out);
  if (!left.length) return closeAuction(state, a, true);
  const r = rng.pick(left);
  a.price = Math.min(Math.round(r.max / 1e6) * 1e6, Math.ceil((price * 1.05) / 1e6) * 1e6);
  a.leader = r.id;
  a.log.push({ who: r.id, price: a.price });
}
export function passAuction(state: GameState): void {
  const a = hub(state).auction;
  if (!a || a.result) throw new GameError('err.invalid');
  closeAuction(state, a, false);
}

// ---------- Pekan olahraga idol (sekali setahun, September) ----------
export const sportsOpen = (state: GameState): boolean => inWindow(state.week, cfg().sports_week) && state.hub?.sports?.year !== calendar(state.week).year && myActive(state).length > 0;
export const sportScore = (i: Idol, event: string): number => {
  const e = hubData().sports.find((x) => x.id === event)!;
  return Math.round(avg(e.stats.map((k: StatKey) => i.stats[k])) * 0.7 + i.condition.stamina * 0.3);
};
export function enterSports(state: GameState, picks: Record<string, ID>): void {
  if (!sportsOpen(state)) throw new GameError('err.hub.closed');
  const events = hubData().sports;
  const ids = events.map((e) => picks[e.id]);
  const mine = new Set(myActive(state).flatMap((g) => g.member_ids));
  const year = calendar(state.week).year;
  const results = events.map((e, n) => {
    const i = state.idols[ids[n] ?? ''];
    if (!i || !mine.has(i.id) || !isAvailable(i)) throw new GameError('err.notActive');
    const rng = rngFor(state, state.week, `sports|${e.id}`);
    const foes = rng.shuffle(Object.values(state.groups).filter((g) => g.agency_id !== state.player_agency_id && g.status === 'active' && g.member_ids.length > 0)).slice(0, 5)
      .map((g) => state.idols[rng.pick(g.member_ids)]).filter((x): x is Idol => !!x);
    const field: { name: string; score: number; mine?: boolean }[] = [
      { name: i.stage_name, score: Math.round(sportScore(i, e.id) + rng.range(-10, 14)), mine: true },
      ...foes.map((x) => ({ name: x.stage_name, score: Math.round(sportScore({ ...x, condition: { ...x.condition, stamina: 70 } }, e.id) * 0.9 + rng.range(-12, 12)) })),
    ].sort((a, b) => b.score - a.score);
    const rank = field.findIndex((x) => x.mine) + 1;
    const g = myActive(state).find((x) => x.member_ids.includes(i.id))!;
    i.condition.stamina = clamp(i.condition.stamina - 12, 0, 100);
    i.condition.mood = clamp(i.condition.mood + (rank <= 3 ? 8 : 2), 0, 100);
    if (rank <= 3) {
      const w = 4 - rank;
      i.personal_fame += w * 400 + Math.round(i.personal_fame * 0.02 * w);
      addFans(g.fans, 'casual', Math.min(6000, 300 * w + g.fans.core * 0.01 * w));
      g.buzz = clamp(g.buzz + w * 3, 0, 100);
    }
    return { event: e.id, idol_id: i.id, rank, field };
  });
  if (new Set(ids).size < Math.min(ids.length, mine.size)) throw new GameError('err.sport.dup');
  hub(state).sports = { year, results };
  gainExp(state, 20);
  const best = [...results].sort((a, b) => a.rank - b.rank)[0]!;
  const bi = state.idols[best.idol_id]!;
  const bg = myActive(state).find((x) => x.member_ids.includes(bi.id))!;
  publish(state, 'sports', { vars: { name: bi.stage_name, group: bg.name, rank: best.rank, event: best.event }, group_id: bg.id, idol_id: bi.id, views: 30000 });
}

// ---------- Kafe agensi ----------
export const TASTES = ['sweet', 'bitter', 'fruit', 'cute'] as const;
export const cafeUpgradeCost = (state: GameState): number | null => cfg().cafe_cost[state.hub?.cafe?.level ?? 0] ?? null;
export function upgradeCafe(state: GameState): void {
  const cost = cafeUpgradeCost(state);
  if (cost === null) throw new GameError('err.invalid');
  pay(state, cost, 'facility');
  const h = hub(state);
  if (h.cafe) h.cafe.level++;
  else h.cafe = { level: 1, menu: ['latte', 'americano', 'strawberry'], taste: rngFor(state, state.week, 'taste').pick(TASTES), total: 0 };
}
export function setCafe(state: GameState, menu: string[], staffId: ID | null): void {
  const c = state.hub?.cafe;
  const ids = [...new Set(menu)];
  if (!c || ids.length !== 3 || ids.some((m) => !hubData().menu.some((x) => x.id === m))) throw new GameError('err.cafe.menu');
  if (staffId && state.idols[staffId]?.agency_id !== state.player_agency_id) throw new GameError('err.notFound');
  c.menu = ids;
  if (staffId) c.staff = staffId; else delete c.staff;
}
function runCafe(state: GameState): void {
  const c = state.hub?.cafe;
  if (!c) return;
  const rng = rngFor(state, state.week, 'cafe');
  const fans = myActive(state).reduce((n, g) => n + groupFans(g), 0);
  const hits = c.menu.filter((m) => hubData().menu.find((x) => x.id === m)?.tag === c.taste).length;
  const st = state.idols[c.staff ?? ''];
  const helper = st && st.agency_id === state.player_agency_id && isAvailable(st) ? st : undefined;
  if (c.staff && st?.agency_id !== state.player_agency_id) delete c.staff;
  const visitors = Math.round((120 + Math.min(4000, Math.sqrt(fans) * 2.2)) * (0.6 + c.level * 0.4) * (1 + hits * 0.25) * (helper ? 1.3 : 1) * rng.range(0.85, 1.15));
  const profit = visitors * cfg().cafe_visit;
  addMoney(state, player(state).id, profit, 'shop');
  if (helper) {
    helper.condition.stamina = clamp(helper.condition.stamina - 4, 0, 100);
    helper.condition.stress = clamp(helper.condition.stress - 3, 0, 100);
    for (const gid of helper.group_ids) { const g = state.groups[gid]; if (g) g.fans.mood = clamp(g.fans.mood + 1, 0, 100); }
  }
  c.last = { visitors, profit: Math.round(profit * balance.economy.player_income_mult), hits };
  c.total += c.last.profit;
  if (calendar(state.week).weekOfMonth === 1) c.taste = rng.pick(TASTES.filter((x) => x !== c.taste));
}

// ---------- Kode agensi teman ----------
const Hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/);
const N = (lo: number, hi: number) => z.number().min(lo).max(hi);
const FriendSchema = z.object({
  a: z.string().trim().min(1).max(30), n: z.string().trim().min(1).max(20), f: z.string().trim().min(1).max(20), c: z.array(Hex).min(1).max(5), k: z.enum(CONCEPTS), l: N(0, LOGO_STYLES - 1).int(), s: z.enum(LIGHTSTICK_SHAPES as unknown as [string, ...string[]]),
  q: N(0, 5_000_000), t: N(0, 999).int(), r: N(0, 100),
  m: z.array(z.object({
    n: z.string().trim().min(1).max(20), g: z.enum(['f', 'm']), y: N(14, 60).int(),
    p: z.tuple([N(0, 7).int(), N(0, 2).int(), z.enum(EYE_SHAPE_IDS as [string, ...string[]]), N(0, EYE_COLORS.length - 1).int(), z.enum(HAIR_STYLE_IDS as [string, ...string[]]), z.string().regex(/^#[0-9A-Fa-f]{6}(\/#[0-9A-Fa-f]{6})?$/)]),
    s: z.tuple([N(1, 100), N(1, 100), N(1, 100), N(1, 100)]),
  })).min(1).max(13),
});
const PREFIX = 'KAS1.';
export function friendCode(state: GameState, groupId: ID): string {
  const g = ownActive(state, groupId);
  const me = player(state);
  const r = (n: number) => Math.round(clamp(n, 1, 100));
  const data: z.infer<typeof FriendSchema> = {
    a: me.name.slice(0, 30), n: g.name.slice(0, 20), f: g.fandom_name.slice(0, 20), c: g.official_colors.slice(0, 5), k: g.identity_concept, l: g.logo_style, s: g.lightstick, q: Math.round(Math.min(5e6, groupFans(g))), t: Math.min(999, g.trophies), r: Math.round(me.reputation),
    m: members(state, g).slice(0, 13).map((m) => ({ n: m.stage_name.slice(0, 20), g: m.gender === 'female' ? 'f' : 'm', y: clamp(m.age, 14, 60), p: [m.appearance.skin, m.appearance.height, m.appearance.eyeShape, m.appearance.eyeColor, m.appearance.hairStyle, m.appearance.hairColor], s: [r(m.stats.vocal), r(m.stats.dance), r(m.stats.rap), r(m.stats.stage)] })),
  };
  let bin = '';
  for (const b of new TextEncoder().encode(JSON.stringify(data))) bin += String.fromCharCode(b);
  return PREFIX + btoa(bin);
}
export function readFriendCode(code: string): z.infer<typeof FriendSchema> | null {
  try {
    const raw = code.replace(/\s/g, '');
    if (!raw.startsWith(PREFIX)) return null;
    const bytes = Uint8Array.from(atob(raw.slice(PREFIX.length)), (c) => c.charCodeAt(0));
    const p = FriendSchema.safeParse(JSON.parse(new TextDecoder().decode(bytes)));
    return p.success ? p.data : null;
  } catch {
    return null;
  }
}
export function importFriend(state: GameState, code: string): void {
  const d = readFriendCode(code);
  if (!d) throw new GameError('err.friend.code');
  const h = hub(state);
  if ((h.friends ?? []).length >= cfg().friends_max) throw new GameError('err.friend.max', { n: cfg().friends_max });
  if ((h.friends ?? []).some((f) => state.groups[f.group_id]?.name === d.n && state.agencies[f.agency_id]?.name === d.a)) throw new GameError('err.friend.dup');
  const rng = rngFor(state, state.week, `friend|${d.a}|${d.n}`);
  const a = newAgency(state, rng, { name: d.a, tier: d.r >= 45 ? 'mid' : 'small', reputation: clamp(d.r, 15, 80), relation: 25, color: d.c[0] });
  const g = createNpcGroup(state, rng, a, d.n, 0.5, 1, d.m.length);
  Object.assign(g, { fandom_name: d.f, official_colors: d.c, identity_concept: d.k, logo_style: d.l, lightstick: d.s, trophies: d.t, debut_week: state.week - 24, contract_end_week: state.week + 240, last_release_week: state.week - 12, rookie_year: null });
  // fans dibatasi dari grup terbesar di dunia ini supaya kode tidak merusak persaingan
  const cap = Math.max(20_000, ...Object.values(state.groups).filter((x) => x.id !== g.id).map(groupFans));
  const fans = Math.min(d.q, cap);
  const mult = fans / Math.max(1, groupFans(g));
  g.fans.core = Math.round(g.fans.core * mult); g.fans.casual = Math.round(g.fans.casual * mult); g.fans.general = Math.round(fans * 3);
  for (const k of Object.keys(g.fans.by_country) as (keyof typeof g.fans.by_country)[]) g.fans.by_country[k] = Math.round(g.fans.by_country[k] * mult);
  g.member_ids.forEach((id, n) => {
    const i = state.idols[id]!;
    const m = d.m[n]!;
    const [skin, height, eyeShape, eyeColor, hairStyle, hairColor] = m.p;
    Object.assign(i, { name: m.n, stage_name: m.n, gender: m.g === 'f' ? 'female' : 'male', age: m.y, appearance: { skin, height: height as 0 | 1 | 2, eyeShape, eyeColor, hairStyle, hairColor, feminine: m.g === 'f' } });
    (['vocal', 'dance', 'rap', 'stage'] as const).forEach((k, x) => { i.stats[k] = m.s[x]!; i.potential[k] = Math.max(i.potential[k], m.s[x]!); });
  });
  (h.friends ??= []).push({ agency_id: a.id, group_id: g.id });
  publish(state, 'friend', { vars: { group: g.name, agency: a.name, fandom: g.fandom_name }, group_id: g.id, views: 25000 });
}

// ---------- Museum & generasi kedua ----------
export function museumGroups(state: GameState): Group[] {
  return Object.values(state.groups).filter((g) => g.agency_id === state.player_agency_id && g.debut_week !== null).sort((a, b) => b.trophies - a.trophies || groupFans(b) - groupFans(a));
}
/** Warisan yang dibawa ke simpanan baru; minimal 1 tahun bermain. */
export function legacyOf(state: GameState): Legacy | null {
  if (state.week <= 48) return null;
  const a = player(state);
  const trophies = state.counters.trophies_total;
  const old = state.hub?.legacy;
  return {
    gen: (old?.gen ?? 1) + 1,
    money: Math.round(Math.min(500, 40 + trophies * 4 + a.level * 10)) * 1_000_000,
    reputation: Math.round(Math.min(20, a.reputation * 0.12 + trophies * 0.1)),
    halls: [...(old?.halls ?? []), { agency: a.name, years: calendar(state.week).year, trophies, groups: museumGroups(state).slice(0, 5).map((g) => ({ name: g.name, color: g.official_colors[0]!, logo: g.logo_style, trophies: g.trophies })) }].slice(-5),
  };
}

/** Mingguan, setelah minggu bertambah. */
export function runHub(state: GameState, report: WeekReport): void {
  if (state.hub?.memories === undefined) {
    // simpanan lama: isi album dengan debut grup yang sudah ada
    hub(state).memories = [];
    for (const g of museumGroups(state)) remember(state, 'debut', g, undefined, { group: g.name, title: state.releases[g.release_ids[0] ?? '']?.title ?? '' });
  }
  rollChat(state);
  rollFan(state);
  rollAuction(state);
  runCafe(state);
  runAlumni(state, report);
}
