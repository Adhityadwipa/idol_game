// V3.9: panggilan video fans, dinding pesan, lomba mirip, paket dari rumah, taruhan member, camilan edisi artis.
import { z } from 'zod';
import { hubData } from '@/data/catalog';
import { EraSchema, eraConcept } from './brand';
import { addMoney, balance, clamp, player, rngFor } from './core';
import { addFans } from './fans';
import { changeRelation, members } from './group';
import { groupFans, isAvailable } from './idol';
import { gainExp } from './levels';
import { publish } from './news';
import { GameError } from './recruit';
import type { GameState, Group, ID, Idol, Week } from './types';

const cfg = () => balance.hub;
export interface FanCall { group_id: ID; week: Week; step: number; list: { idol_id: ID; ask: string; got?: CallGrade }[]; fans?: number }
/** 2 = jawaban terbaik, 1 = lumayan, 0 = canggung, -1 = waktu habis. */
export type CallGrade = -1 | 0 | 1 | 2;
export interface WallNote { id: string; week: Week; kind: string; group_id: ID; idol_id?: ID; src?: string; reply?: { idol_id: ID; week: Week; line: number; self?: boolean; found?: boolean } }
export const LOOK_WAYS = ['calm', 'over', 'judge'] as const;
export type LookWay = (typeof LOOK_WAYS)[number];
export interface Lookalike { idol_id: ID; group_id: ID; week: Week; way?: LookWay; rank?: number; fans?: number }
export const PARCEL_CARES = ['share', 'call', 'home'] as const;
export type ParcelCare = (typeof PARCEL_CARES)[number];
export interface Parcel { idol_id: ID; week: Week; food: string; note: number; care?: ParcelCare }
export const BET_PENALTIES = ['hair', 'dishes', 'video'] as const;
export type BetPenalty = (typeof BET_PENALTIES)[number];
export interface Bet { group_id: ID; a: ID; b: ID; game: string; week: Week; guess?: ID; penalty?: BetPenalty; score?: [number, number]; loser?: ID }
export const SnackSchema = z.object({ flavor: z.string().max(20), look: EraSchema, face: z.string().max(64) });
export type SnackDesign = z.infer<typeof SnackSchema>;
export interface Snack extends SnackDesign { group_id: ID; group: string; name: string; start: Week; grade: 'hit' | 'ok' | 'flop'; cost: number; weeks: { sold: number; profit: number }[]; done?: boolean }
export interface LifeState {
  fancall?: FanCall; fancall_last?: Week;
  wall?: WallNote[]; wall_seq?: number; wall_last?: Week;
  look?: Lookalike; look_last?: Week;
  parcel?: Parcel; parcel_last?: Week;
  bet?: Bet; bet_last?: Week; hair_back?: { idol_id: ID; old: string; dyed: string; until: Week }[];
  snacks?: Snack[];
}
const hub = (state: GameState): LifeState => (state.hub ??= {});
const active = (state: GameState): Group[] => Object.values(state.groups).filter((g) => g.agency_id === state.player_agency_id && g.status === 'active');
const crew = (state: GameState, g: Group): Idol[] => members(state, g).filter(isAvailable);
const mood = (i: Idol, d: number) => { i.condition.mood = clamp(i.condition.mood + d, 0, 100); };
const calm = (i: Idol, d: number) => { i.condition.stress = clamp(i.condition.stress - d, 0, 100); };
const smallCrowd = (g: Group) => Math.round(Math.min(cfg().live_gain_cap, 200 + groupFans(g) * 0.01));
/** Undangan kedaluwarsa setelah beberapa minggu; kejadian yang sudah dijawab tetap terlihat sampai yang berikutnya. */
const waiting = (state: GameState, x: { week: Week } | undefined, done: boolean) => !!x && !done && state.week - x.week < cfg().life_wait;
const due = (state: GameState, last: Week | undefined, gap: number, key: string, chance: number) => state.week - (last ?? 0) >= gap && rngFor(state, state.week, `due|${key}`).chance(chance);

// ---------- Panggilan video fans ----------
export const openCall = (state: GameState): FanCall | undefined => { const c = state.hub?.fancall; return c && waiting(state, c, c.step >= c.list.length) && c.list.every((x) => state.idols[x.idol_id]) && state.groups[c.group_id] ? c : undefined; };
function rollCall(state: GameState): void {
  const h = hub(state);
  if (openCall(state) || !due(state, h.fancall_last, cfg().fancall_gap, 'call', 0.4)) return;
  const rng = rngFor(state, state.week, 'fancall');
  const gs = active(state).filter((g) => crew(state, g).length);
  if (!gs.length) return;
  const g = rng.pick(gs);
  const who = rng.shuffle([...crew(state, g)]);
  const asks = rng.shuffle([...hubData().asks]).slice(0, 3);
  h.fancall = { group_id: g.id, week: state.week, step: 0, list: asks.map((a, k) => ({ idol_id: who[k % who.length]!.id, ask: a.id })) };
  h.fancall_last = state.week;
}
/** Hitung mundur ada di layar; `answer` -1 = waktu habis. */
export function answerFan(state: GameState, answer: number): void {
  const c = openCall(state);
  const x = c?.list[c.step];
  const def = x && hubData().asks.find((a) => a.id === x.ask);
  if (!c || !x || !def) throw new GameError('err.notFound');
  x.got = answer < 0 ? -1 : answer === def.best ? 2 : answer === def.ok ? 1 : 0;
  mood(state.idols[x.idol_id]!, x.got === 2 ? 5 : x.got === 1 ? 2 : -2);
  if (++c.step < c.list.length) return;
  const g = state.groups[c.group_id]!;
  const sum = c.list.reduce((n, v) => n + Math.max(0, v.got ?? 0), 0);
  c.fans = Math.round(smallCrowd(g) * (sum / 6));
  addFans(g.fans, 'core', c.fans);
  g.fans.loyalty = clamp(g.fans.loyalty + sum, 0, 100);
  gainExp(state, 10 + sum * 3);
}

// ---------- Dinding pesan di lobi ----------
export const WALL_MAX = 12;
export const WALL_LINES = 6;
const WALL_NEWS = ['debut', 'comeback', 'win', 'chart', 'award', 'nickname', 'legend', 'scandal', 'openhouse', 'snackHit'];
export const wallReady = (state: GameState): boolean => state.hub?.wall_last !== state.week && (state.hub?.wall ?? []).some((n) => !n.reply);
function runWall(state: GameState): void {
  const h = hub(state);
  const gs = active(state).filter((g) => crew(state, g).length);
  const wall = (h.wall ??= []);
  for (const n of wall) if (n.reply && !n.reply.found && state.week - n.reply.week >= 2) {
    n.reply.found = true;
    const g = state.groups[n.group_id];
    // balasan yang ditulis artis sendiri hanya hiasan; balasan kiriman pemain berdampak
    if (g && !n.reply.self) { addFans(g.fans, 'core', smallCrowd(g) * 0.4); g.fans.loyalty = clamp(g.fans.loyalty + 2, 0, 100); }
  }
  if (!gs.length) return;
  const rng = rngFor(state, state.week, 'wall');
  const put = (n: Omit<WallNote, 'id' | 'week'>) => { h.wall_seq = (h.wall_seq ?? 0) + 1; wall.push({ id: `w${h.wall_seq}`, week: state.week, ...n }); };
  const news = (state.articles ?? []).filter((a) => a.mine && a.week >= state.week - 1 && WALL_NEWS.includes(a.def) && gs.some((g) => g.id === a.group_id) && !wall.some((n) => n.src === a.id));
  for (const a of news.slice(0, 2)) put({ kind: a.def, group_id: a.group_id!, idol_id: a.idol_id, src: a.id });
  if (!news.length || rng.chance(0.5)) {
    const g = rng.pick(gs);
    const used = wall.slice(-6).map((n) => n.kind);
    put({ kind: rng.pick(hubData().wall.filter((k) => !used.includes(k))), group_id: g.id, idol_id: rng.pick(crew(state, g)).id });
  }
  const mine = wall.filter((n) => !n.reply && n.week < state.week);
  if (mine.length && rng.chance(0.2)) {
    const n = rng.pick(mine);
    const g = state.groups[n.group_id];
    const i = (n.idol_id && state.idols[n.idol_id]) || (g && crew(state, g)[0]);
    if (i && i.agency_id === state.player_agency_id) n.reply = { idol_id: i.id, week: state.week, line: rng.int(0, WALL_LINES - 1), self: true };
  }
  if (wall.length > WALL_MAX) wall.splice(0, wall.length - WALL_MAX);
}
export function replyWall(state: GameState, noteId: string, idolId: ID): void {
  const h = hub(state);
  const n = h.wall?.find((x) => x.id === noteId);
  const i = state.idols[idolId];
  if (h.wall_last === state.week) throw new GameError('err.hub.wait', { n: 1 });
  if (!n || n.reply || !i || !isAvailable(i) || !state.groups[n.group_id]?.member_ids.includes(idolId)) throw new GameError('err.invalid');
  n.reply = { idol_id: idolId, week: state.week, line: rngFor(state, state.week, `wall|${noteId}|${idolId}`).int(0, WALL_LINES - 1) };
  h.wall_last = state.week;
  mood(i, 3);
}

// ---------- Lomba mirip artis ----------
export const LOOK_SIZE = 5;
export const openLook = (state: GameState): Lookalike | undefined => { const l = state.hub?.look; return l && waiting(state, l, !!l.way) && state.idols[l.idol_id]?.agency_id === state.player_agency_id && state.groups[l.group_id] ? l : undefined; };
function rollLook(state: GameState): void {
  const h = hub(state);
  if (openLook(state) || !due(state, h.look_last, cfg().look_gap, 'look', 0.35)) return;
  const rng = rngFor(state, state.week, 'look');
  const pool = active(state).flatMap((g) => crew(state, g).map((i) => ({ g, i })));
  if (!pool.length) return;
  const { g, i } = rng.pick(pool);
  h.look = { idol_id: i.id, group_id: g.id, week: state.week };
  h.look_last = state.week;
}
export function joinLook(state: GameState, way: LookWay): void {
  const l = openLook(state);
  if (!l) throw new GameError('err.notFound');
  const i = state.idols[l.idol_id]!;
  const g = state.groups[l.group_id]!;
  const rng = rngFor(state, l.week, `look|${i.id}|${way}`);
  l.way = way;
  let mult = 0.5;
  if (way !== 'judge') {
    const me = way === 'calm' ? 62 + rng.range(-14, 14) : 32 + i.stats.variety * 0.55 + rng.range(-22, 22);
    l.rank = 1 + Array.from({ length: LOOK_SIZE - 1 }, () => rng.range(35, 88)).filter((x) => x > me).length;
    // makin parah kalahnya, makin lucu dan makin ramai
    mult = [1.2, 0.7, 0.9, 1.5, 2.2][l.rank - 1]!;
    mood(i, l.rank === 1 ? 8 : l.rank === LOOK_SIZE ? -4 : 2);
  } else { mood(i, 5); g.fans.loyalty = clamp(g.fans.loyalty + 4, 0, 100); }
  l.fans = Math.round(smallCrowd(g) * mult);
  addFans(g.fans, way === 'judge' ? 'core' : 'casual', l.fans);
  if (l.rank) { g.buzz = clamp(g.buzz + (l.rank >= 4 ? 8 : 4), 0, 100); i.personal_fame += Math.round(l.fans * 0.3); publish(state, l.rank === 1 ? 'lookWin' : 'lookLose', { vars: { name: i.stage_name, group: g.name, k: l.rank }, group_id: g.id, idol_id: i.id, views: 5000 + groupFans(g) * 0.1 * mult }); }
}

// ---------- Paket dari rumah ----------
export const openParcel = (state: GameState): Parcel | undefined => { const p = state.hub?.parcel; return p && waiting(state, p, !!p.care) && state.idols[p.idol_id]?.agency_id === state.player_agency_id ? p : undefined; };
function rollParcel(state: GameState): void {
  const h = hub(state);
  if (openParcel(state) || !due(state, h.parcel_last, cfg().parcel_gap, 'parcel', 0.5)) return;
  const rng = rngFor(state, state.week, 'parcel');
  const tired = (i: Idol) => i.condition.stress - i.condition.mood;
  const i = Object.values(state.idols).filter((x) => x.agency_id === state.player_agency_id && ['trainee', 'active'].includes(x.status)).sort((a, b) => tired(b) - tired(a))[0];
  if (!i || (i.condition.stress < 50 && i.condition.mood > 45 && !rng.chance(0.3))) return;
  const foods = hubData().foods;
  h.parcel = { idol_id: i.id, week: state.week, food: rng.pick(foods[i.nationality] ?? foods.KR!), note: rng.int(1, 5) };
  h.parcel_last = state.week;
}
export function careParcel(state: GameState, care: ParcelCare): void {
  const p = openParcel(state);
  if (!p) throw new GameError('err.notFound');
  const i = state.idols[p.idol_id]!;
  if (care === 'share') {
    for (const x of Object.values(state.idols)) if (x.agency_id === state.player_agency_id && ['trainee', 'active'].includes(x.status)) { mood(x, 4); calm(x, 4); }
    for (const id of i.group_ids) { const g = state.groups[id]; if (g) for (const m of g.member_ids) if (m !== i.id) changeRelation(g, i.id, m, 4); }
  } else if (care === 'call') { mood(i, 15); calm(i, 15); } else {
    if (player(state).money < cfg().home_cost) throw new GameError('err.money');
    addMoney(state, player(state).id, -cfg().home_cost, 'other');
    mood(i, 10); calm(i, 35);
    i.condition.stamina = clamp(i.condition.stamina + 35, 0, 100);
  }
  i.loyalty = clamp(i.loyalty + 3, 0, 100);
  p.care = care;
}

// ---------- Taruhan antar member ----------
const DYES = ['#5ED6A0', '#FF9D4D', '#9BE7FF', '#FF6FA8'];
export const openBet = (state: GameState): Bet | undefined => { const b = state.hub?.bet; const g = b && state.groups[b.group_id]; return b && waiting(state, b, !!b.loser) && g?.status === 'active' && g.agency_id === state.player_agency_id && g.member_ids.includes(b.a) && g.member_ids.includes(b.b) ? b : undefined; };
function rollBet(state: GameState): void {
  const h = hub(state);
  // rambut hukuman kembali seperti semula, kecuali pemain sudah mengubahnya sendiri
  h.hair_back = (h.hair_back ?? []).filter((x) => {
    if (state.week < x.until) return true;
    const i = state.idols[x.idol_id];
    if (i) i.appearance = { ...i.appearance, hairColor: i.appearance.hairColor === x.dyed ? x.old : i.appearance.hairColor, baseHair: undefined };
    return false;
  });
  if (openBet(state) || !due(state, h.bet_last, cfg().bet_gap, 'bet', 0.4)) return;
  const rng = rngFor(state, state.week, 'bet');
  const gs = active(state).filter((g) => crew(state, g).length >= 2);
  if (!gs.length) return;
  const g = rng.pick(gs);
  const [a, b] = rng.shuffle([...crew(state, g)]);
  h.bet = { group_id: g.id, a: a!.id, b: b!.id, game: rng.pick(hubData().bets).id, week: state.week };
  h.bet_last = state.week;
}
export function judgeBet(state: GameState, guess: ID, penalty: BetPenalty): void {
  const b = openBet(state);
  const def = b && hubData().bets.find((x) => x.id === b.game);
  if (!b || !def) throw new GameError('err.notFound');
  if (![b.a, b.b].includes(guess)) throw new GameError('err.invalid');
  const g = state.groups[b.group_id]!;
  const rng = rngFor(state, b.week, `bet|${b.a}|${b.b}`);
  const roll = (id: ID) => { const i = state.idols[id]!; return Math.round(clamp((def.stat ? i.stats[def.stat] : 50) * 0.6 + rng.range(5, 45), 1, 100)); };
  const score: [number, number] = [roll(b.a), roll(b.b)];
  if (score[0] === score[1]) score[0]++;
  const loser = state.idols[score[0] > score[1] ? b.b : b.a]!;
  Object.assign(b, { guess, penalty, score, loser: loser.id });
  mood(state.idols[loser.id === b.a ? b.b : b.a]!, 8);
  mood(loser, penalty === 'dishes' ? -5 : -2);
  changeRelation(g, b.a, b.b, 5);
  gainExp(state, guess === loser.id ? 8 : 20);
  if (penalty === 'hair') {
    const h = hub(state);
    const prev = h.hair_back?.find((x) => x.idol_id === loser.id);
    const old = prev?.old ?? loser.appearance.hairColor;
    const dyed = rng.pick(DYES.filter((c) => c !== loser.appearance.hairColor.toUpperCase()));
    h.hair_back = [...(h.hair_back ?? []).filter((x) => x !== prev), { idol_id: loser.id, old, dyed, until: state.week + cfg().hair_weeks }];
    loser.appearance = { ...loser.appearance, hairColor: dyed, baseHair: old };
    g.buzz = clamp(g.buzz + 6, 0, 100);
    publish(state, 'betHair', { vars: { name: loser.stage_name, group: g.name }, group_id: g.id, idol_id: loser.id, views: 4000 + groupFans(g) * 0.05 });
  } else if (penalty === 'dishes') for (const m of members(state, g)) calm(m, 5);
  else { addFans(g.fans, 'casual', smallCrowd(g)); loser.personal_fame += 200; }
}

// ---------- Camilan edisi artis ----------
const lum = (hex: string) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; };
export const liveSnack = (state: GameState): Snack | undefined => state.hub?.snacks?.find((x) => !x.done);
export const snackWait = (state: GameState): number => Math.max(0, (state.hub?.snacks?.[0]?.start ?? -99) + cfg().snack_gap - state.week);
const snackCrowd = (g: Group) => Math.round(400 + Math.min(90000, g.fans.core * 0.03 + g.fans.casual * 0.004) * (0.7 + g.buzz / 150));
export const snackCost = (g: Group): number => Math.max(500_000, Math.round((snackCrowd(g) * cfg().snack_margin * balance.economy.player_income_mult * 1.4) / 100_000) * 100_000);
/** Perkiraan sebelum dijual: rasa biasa bergantung pada desain, rasa aneh bergantung pada keberuntungan & kelucuan bintangnya. */
export function snackGuess(state: GameState, g: Group, d: SnackDesign): { weird: boolean; value: number; tips: string[] } {
  const f = hubData().flavors.find((x) => x.id === d.flavor);
  const face = state.idols[d.face];
  const clear = Math.abs(lum(d.look.colors[0]) - lum(d.look.colors[1])) >= 0.25;
  const fit = hubData().patterns.find((p) => p.id === d.look.pattern)?.fits.includes(eraConcept(state, g)) ?? false;
  const tips = [...(clear ? [] : ['contrast']), ...(fit ? [] : ['fit'])];
  if (f?.weird) return { weird: true, value: Math.round(clamp(20 + (face?.stats.variety ?? 0) * 0.35 + (clear ? 8 : 0) + (fit ? 4 : 0), 5, 75)), tips };
  return { weird: false, value: Math.round(clamp(38 + (face?.stats.charisma ?? 0) * 0.2 + (clear ? 12 : -8) + (fit ? 12 : 0), 5, 90)), tips };
}
export function sellSnack(state: GameState, groupId: ID, d: SnackDesign): void {
  const g = active(state).find((x) => x.id === groupId);
  if (!g) throw new GameError('err.notActive');
  if (liveSnack(state) || snackWait(state) > 0) throw new GameError('err.hub.wait', { n: Math.max(1, snackWait(state)) });
  const face = state.idols[d.face];
  if (!face || !g.member_ids.includes(d.face) || !hubData().flavors.some((x) => x.id === d.flavor) || !hubData().patterns.some((p) => p.id === d.look.pattern) || !hubData().era_symbols.includes(d.look.symbol)) throw new GameError('err.invalid');
  const cost = snackCost(g);
  if (player(state).money < cost) throw new GameError('err.money');
  addMoney(state, player(state).id, -cost, 'merch');
  const q = snackGuess(state, g, d);
  const rng = rngFor(state, state.week, `snack|${groupId}|${d.flavor}`);
  const luck = rng.range(-14, 14);
  const grade = q.weird ? (rng.chance(q.value / 100) ? 'hit' : 'flop') : q.value + luck >= 78 ? 'hit' : q.value + luck >= 40 ? 'ok' : 'flop';
  hub(state).snacks = [{ ...d, group_id: g.id, group: g.name, name: face.stage_name, start: state.week, grade, cost, weeks: [] } satisfies Snack, ...(hub(state).snacks ?? [])].slice(0, 8);
}
function runSnack(state: GameState): void {
  const n = liveSnack(state);
  if (!n) return;
  const g = state.groups[n.group_id];
  if (g?.status === 'active' && g.agency_id === state.player_agency_id) {
    const k = n.weeks.length;
    const sold = Math.round(snackCrowd(g) * { hit: 1, ok: 0.55, flop: 0.2 }[n.grade] * (n.grade === 'hit' ? [0.8, 1.2, 1.1, 0.8] : [1.1, 1, 0.8, 0.6])[k % 4]! * rngFor(state, state.week, 'snack').range(0.92, 1.08));
    addMoney(state, player(state).id, sold * cfg().snack_margin, 'merch');
    n.weeks.push({ sold, profit: Math.round(sold * cfg().snack_margin * balance.economy.player_income_mult) });
    if (n.grade !== 'flop') addFans(g.fans, 'casual', Math.min(cfg().live_gain_cap, sold * (n.grade === 'hit' ? 0.05 : 0.02)));
    if (k === 0 && n.grade !== 'ok') publish(state, n.grade === 'hit' ? 'snackHit' : 'snackFlop', { vars: { group: g.name, name: n.name, flavor: n.flavor, n: sold }, group_id: g.id, idol_id: n.face, views: 4000 + sold });
  } else n.done = true;
  if (n.weeks.length >= cfg().snack_weeks) n.done = true;
}

export function runLife(state: GameState): void {
  runSnack(state);
  rollCall(state);
  rollLook(state);
  rollParcel(state);
  rollBet(state);
  runWall(state);
}
