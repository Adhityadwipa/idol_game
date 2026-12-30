// V3.8: setlist konser, kotak album, julukan fans, duel trainee, identitas era, toko pop-up, rumah terbuka.
import { z } from 'zod';
import { hubData } from '@/data/catalog';
import { addMoney, balance, calendar, clamp, player, rngFor } from './core';
import { addFans } from './fans';
import { members } from './group';
import { generateIdol, groupFans, isAvailable, skillScore } from './idol';
import { gainExp } from './levels';
import { publish } from './news';
import { GameError, traineeCapacity } from './recruit';
import { survivalBusy } from './stage';
import { seasonKey } from './studio';
import type { Concept, Concert, GameState, Group, ID, Idol, Release, Week } from './types';

const cfg = () => balance.hub;
const color = z.string().regex(/^#[0-9A-Fa-f]{6}$/);
export const EraSchema = z.object({ pattern: z.string().max(20), colors: z.tuple([color, color]), symbol: z.string().max(20) });
export type Era = z.infer<typeof EraSchema>;
export const BoxSchema = z.object({ color, items: z.array(z.string().max(20)).max(4) });
export type AlbumBox = z.infer<typeof BoxSchema>;
export interface Night { score: number; curve: number[]; end: 'encore' | 'early' | 'calm' }
export interface Nickname { id: string; week: Week; proud: boolean }
export interface Duel { key: string; rival_id: ID; rival: string; agency: string; idol_id?: ID; stake?: 'pride' | 'contract'; rounds?: { stat: DuelStat; me: number; foe: number }[]; win?: boolean }
export interface Popup { group_id: ID; start: Week; layout: string; weeks: { visitors: number; buyers: number; profit: number }[] }
export interface House { year: number; rooms: { id: string; items: string[] }[]; step: number; leaked: number; wrong: number; result?: { visitors: number; fans: number } }
export interface BrandState {
  nick?: { idol_id: ID; group_id: ID; id: string; week: Week } | null; nick_last?: Week; nick_reply?: { idol_id: ID; id: string; reply: NickReply; ok: boolean };
  duel?: Duel; duel_log?: { week: Week; name: string; foe: string; agency: string; win: boolean; stake: string }[];
  popup?: Popup | null; popup_done?: Week; popup_last?: { group: string; visitors: number; profit: number };
  house?: House;
}
const hub = (state: GameState): BrandState => (state.hub ??= {});
const myGroup = (state: GameState, id: ID): Group => {
  const g = state.groups[id];
  if (!g || g.agency_id !== state.player_agency_id || !['active', 'predebut'].includes(g.status)) throw new GameError('err.notActive');
  return g;
};
const pay = (state: GameState, n: number, cat: string) => {
  if (player(state).money < n) throw new GameError('err.money');
  addMoney(state, player(state).id, -n, cat);
};

// ---------- Setlist konser ----------
export const SETLIST_MAX = 5;
/** Tempo lagu 0–100: dari genre, aransemen (tempo), dan ciri tiap lagu. */
export const songEnergy = (r: Pick<Release, 'genre' | 'tune' | 'id'>): number => {
  const twist = ([...r.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7) % 31) - 15;
  return clamp((hubData().energy[r.genre] ?? 55) + (r.tune ? (r.tune.tempo - 1) * 10 : 0) + twist, 5, 100);
};
export const concertSongs = (state: GameState, c: Concert): Release[] => [...new Set((c.group_ids ?? [c.group_id]).flatMap((id) => state.groups[id]?.release_ids ?? []))].flatMap((id) => (state.releases[id] ? [state.releases[id]!] : [])).sort((a, b) => b.streams_total - a.streams_total);
export const pendingConcerts = (state: GameState): Concert[] => state.concerts.filter((c) => !c.result && c.week >= state.week && state.groups[c.group_id]?.agency_id === state.player_agency_id).sort((a, b) => a.week - b.week);
/** Alur energi penonton: kontras tempo menyegarkan, lagu terbesar di akhir membuat penonton menolak pulang. */
export function nightOf(songs: Release[]): Night {
  const hit = [...songs].sort((a, b) => b.streams_total - a.streams_total)[0];
  let mood = 50;
  const curve = songs.map((r, k) => {
    const e = songEnergy(r);
    mood += (r.score.total - 50) * 0.12;
    if (k === 0) mood += e >= 55 ? 8 : 0;
    else {
      const d = Math.abs(e - songEnergy(songs[k - 1]!));
      mood += d >= 20 ? 9 : d < 10 ? -7 : 2;
      if (songs[0] === hit) mood -= 5;
    }
    if (k > 0 && k === songs.length - 1) mood += r === hit ? 18 : e < 45 ? -15 : 0;
    return Math.round((mood = clamp(mood, 5, 100)));
  });
  const last = songs.at(-1);
  return { score: Math.round((curve.reduce((a, b) => a + b, 0) / Math.max(1, curve.length) + mood) / 2), curve, end: last && songs.length > 1 && last === hit ? 'encore' : last && songEnergy(last) < 45 ? 'early' : 'calm' };
}
export const nightRank = (n: number): 'legend' | 'good' | 'plain' => (n >= 80 ? 'legend' : n >= 60 ? 'good' : 'plain');
export function setSetlist(state: GameState, concertId: ID, ids: ID[]): void {
  const c = pendingConcerts(state).find((x) => x.id === concertId);
  if (!c) throw new GameError('err.notFound');
  const songs = concertSongs(state, c);
  if (songs.length < 2 || ids.length !== Math.min(SETLIST_MAX, songs.length) || new Set(ids).size !== ids.length || ids.some((id) => !songs.some((r) => r.id === id))) throw new GameError('err.invalid');
  c.setlist = ids;
}
/** Dipanggil saat konser berlangsung: pengali fans & merch dari urutan lagu. */
export function playNight(state: GameState, c: Concert, gs: Group[]): { night?: Night; mult: number } {
  if (!c.setlist) return { mult: 1 };
  const night = nightOf(c.setlist.flatMap((id) => (state.releases[id] ? [state.releases[id]!] : [])));
  for (const g of gs) g.fans.loyalty = clamp(g.fans.loyalty + (night.score - 50) / 10, 0, 100);
  if (nightRank(night.score) === 'legend') publish(state, 'legend', { vars: { group: gs[0]!.name, venue: c.venue, title: state.releases[c.setlist.at(-1)!]?.title ?? '' }, group_id: gs[0]!.id, views: 20000 + groupFans(gs[0]!) * 0.2 });
  return { night, mult: 0.85 + night.score / 285 };
}

// ---------- Kotak album ----------
export const boxItems = () => hubData().box;
export const boxCost = (b?: AlbumBox): number => (b?.items ?? []).reduce((n, id) => n + (boxItems().find((x) => x.id === id)?.cost ?? 0), 0);
export const boxPull = (b?: AlbumBox): number => 1 + (b?.items ?? []).reduce((n, id) => n + (boxItems().find((x) => x.id === id)?.pull ?? 0), 0);
/** Pembelian ulang tiap minggu: fans mengejar kartu yang belum lengkap. */
export const boxAgain = (b?: AlbumBox): number => 1 + (b?.items ?? []).reduce((n, id) => n + (boxItems().find((x) => x.id === id)?.again ?? 0), 0);
/** Pendapatan agensi per album setelah biaya isi kotak. */
export const albumNet = (r: { box?: AlbumBox }): number => balance.economy.album_price * balance.economy.album_agency_cut - boxCost(r.box);
export function saveBox(state: GameState, groupId: ID, box: AlbumBox): void {
  const g = myGroup(state, groupId);
  if (new Set(box.items).size !== box.items.length || box.items.some((id) => !boxItems().some((x) => x.id === id))) throw new GameError('err.invalid');
  g.box = box;
}

// ---------- Identitas era ----------
const light = (hex: string) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; };
/** Nilai 0–100: pola cocok konsep, dua warna kontras, dan berbeda dari era sebelumnya. */
export function eraScore(era: Era, concept: Concept, prev?: Era): { score: number; tips: string[] } {
  const fit = hubData().patterns.find((p) => p.id === era.pattern)?.fits.includes(concept) ?? false;
  const contrast = Math.abs(light(era.colors[0]) - light(era.colors[1]));
  const fresh = !prev || prev.pattern !== era.pattern || prev.symbol !== era.symbol;
  return { score: Math.round((fit ? 45 : 15) + Math.min(35, contrast * 120) + (fresh ? 20 : 0)), tips: [...(fit ? [] : ['fit']), ...(contrast < 0.25 ? ['contrast'] : []), ...(fresh ? [] : ['fresh'])] };
}
export const lastEra = (state: GameState, g: Group): Era | undefined => state.releases[g.release_ids.filter((id) => !state.releases[id]?.collab_id).at(-1) ?? '']?.era;
/** Konsep yang sedang dikerjakan (produksi berjalan) atau konsep dasar grup. */
export const eraConcept = (state: GameState, g: Group): Concept => Object.values(state.productions).find((p) => p.group_id === g.id && p.stage < 8)?.concept ?? g.identity_concept;
export function saveEra(state: GameState, groupId: ID, era: Era): void {
  const g = myGroup(state, groupId);
  if (!hubData().patterns.some((p) => p.id === era.pattern) || !hubData().era_symbols.includes(era.symbol)) throw new GameError('err.invalid');
  g.era = era;
}
/** Skor tambahan rilisan dari identitas era (0–3). */
export const eraBonus = (state: GameState, g: Group, concept: Concept): number => (g.era ? (eraScore(g.era, concept, lastEra(state, g)).score / 100) * 3 : 0);

// ---------- Julukan dari fans ----------
export const NICK_REPLIES = ['accept', 'joke', 'fight'] as const;
export type NickReply = (typeof NICK_REPLIES)[number];
const nickPool = (state: GameState) => Object.values(state.groups).filter((g) => g.agency_id === state.player_agency_id && g.status === 'active').flatMap((g) => members(state, g).filter((i) => isAvailable(i) && !i.nickname).map((i) => ({ g, i })));
function giveNick(state: GameState, i: Idol, g: Group, id: string, proud: boolean): void {
  i.nickname = { id, week: state.week, proud };
  publish(state, 'nickname', { vars: { name: i.stage_name, group: g.name, fandom: g.fandom_name, nick: id }, group_id: g.id, idol_id: i.id, views: 5000 + groupFans(g) * 0.1 });
}
function rollNick(state: GameState): void {
  const h = hub(state);
  if (h.nick) {
    const i = state.idols[h.nick.idol_id];
    const g = state.groups[h.nick.group_id];
    if (state.week - h.nick.week < 3 && i && g) return;
    // tidak dijawab: julukan menempel begitu saja
    if (i && g) giveNick(state, i, g, h.nick.id, false);
    h.nick = null;
    return;
  }
  const rng = rngFor(state, state.week, 'nick');
  if (state.week - (h.nick_last ?? 0) < cfg().nick_gap || !rng.chance(0.35)) return;
  const pool = nickPool(state);
  if (!pool.length) return;
  const { g, i } = rng.pick(pool);
  const used = Object.values(state.idols).flatMap((x) => (x.nickname ? [x.nickname.id] : []));
  const free = hubData().nicks.filter((id) => !used.includes(id));
  h.nick = { idol_id: i.id, group_id: g.id, id: rng.pick(free.length ? free : hubData().nicks), week: state.week };
  h.nick_last = state.week;
}
export const jokeChance = (i: Idol): number => clamp(0.35 + i.stats.variety / 150 + i.stats.charisma / 400, 0, 0.95);
export function replyNick(state: GameState, reply: NickReply): void {
  const h = hub(state);
  const n = h.nick;
  const i = n && state.idols[n.idol_id];
  const g = n && state.groups[n.group_id];
  if (!n || !i || !g) throw new GameError('err.notFound');
  const rng = rngFor(state, n.week, `nick|${i.id}`);
  const ok = reply === 'accept' || rng.chance(reply === 'joke' ? jokeChance(i) : 0.45);
  const fans = Math.round(Math.min(cfg().live_gain_cap, 200 + groupFans(g) * 0.01));
  if (reply === 'accept') { addFans(g.fans, 'core', fans * 0.4); g.fans.loyalty = clamp(g.fans.loyalty + 4, 0, 100); }
  else if (reply === 'joke') { if (ok) { addFans(g.fans, 'casual', fans * 1.5); g.buzz = clamp(g.buzz + 8, 0, 100); i.personal_fame += Math.round(fans * 0.3); } else i.condition.mood = clamp(i.condition.mood - 6, 0, 100); }
  else if (ok) i.condition.mood = clamp(i.condition.mood + 6, 0, 100);
  else { g.fans.mood = clamp(g.fans.mood - 6, 0, 100); g.buzz = clamp(g.buzz + 6, 0, 100); i.condition.mood = clamp(i.condition.mood - 4, 0, 100); }
  if (!(reply === 'fight' && ok)) giveNick(state, i, g, n.id, reply !== 'fight' && ok);
  h.nick_reply = { idol_id: i.id, id: n.id, reply, ok };
  h.nick = null;
}

// ---------- Duel trainee ----------
export const DUEL_STATS = ['vocal', 'dance', 'rap'] as const;
export type DuelStat = (typeof DUEL_STATS)[number] | 'stage';
export const duelists = (state: GameState): Idol[] => Object.values(state.idols).filter((i) => i.agency_id === state.player_agency_id && i.status === 'trainee' && isAvailable(i)).sort((a, b) => skillScore(b) - skillScore(a));
export const bestDuel = (i: Idol) => [...DUEL_STATS].sort((a, b) => i.stats[b] - i.stats[a])[0]!;
const rivalOk = (state: GameState, d: Duel) => { const r = state.idols[d.rival_id]; return !!r && r.status === 'trainee' && !!r.agency_id && r.agency_id !== state.player_agency_id; };
function rollDuel(state: GameState): void {
  const h = hub(state);
  const key = seasonKey(state.week);
  if (h.duel?.key === key && (h.duel.win !== undefined || rivalOk(state, h.duel))) return;
  const best = duelists(state)[0];
  if (!best) { if (h.duel?.win === undefined) delete h.duel; return; }
  const rng = rngFor(state, state.week, `duel|${key}`);
  const free = (i: Idol) => i.status === 'trainee' && !!i.agency_id && i.agency_id !== state.player_agency_id && !i.group_ids.some((g) => state.groups[g] && state.groups[g]!.status !== 'disbanded') && !survivalBusy(state, i);
  let foe = Object.values(state.idols).filter(free).sort((a, b) => Math.abs(skillScore(a) - skillScore(best)) - Math.abs(skillScore(b) - skillScore(best)))[0];
  if (!foe) {
    const a = rng.pick(Object.values(state.agencies).filter((x) => !x.is_player && !x.bankrupt));
    foe = generateIdol(state, rng, { agencyId: a.id, quality: player(state).reputation / 120, status: 'trainee' });
    state.idols[foe.id] = foe;
  }
  h.duel = { key, rival_id: foe.id, rival: foe.stage_name, agency: state.agencies[foe.agency_id!]?.name ?? '' };
}
export function startDuel(state: GameState, idolId: ID, stake: 'pride' | 'contract', stat: (typeof DUEL_STATS)[number]): void {
  const h = hub(state);
  const d = h.duel;
  const me = duelists(state).find((i) => i.id === idolId);
  if (!d || d.win !== undefined || !me || !rivalOk(state, d)) throw new GameError('err.notFound');
  const foe = state.idols[d.rival_id]!;
  if (stake === 'contract') {
    if (survivalBusy(state, me) || me.group_ids.some((g) => state.groups[g] && state.groups[g]!.status !== 'disbanded')) throw new GameError('err.inGroup', { name: me.stage_name });
    const cap = traineeCapacity(state);
    if (Object.values(state.idols).filter((i) => i.agency_id === state.player_agency_id && ['trainee', 'active'].includes(i.status)).length >= cap) throw new GameError('err.capacity', { capacity: cap });
  }
  const rng = rngFor(state, state.week, `duel|${idolId}|${d.key}`);
  const roll = (i: Idol, s: DuelStat) => Math.round(clamp(i.stats[s] + rng.range(-7, 7) + (i.condition.stamina < 30 ? -6 : 0), 1, 100));
  const rounds = ([stat, bestDuel(foe), 'stage'] as const).map((s) => ({ stat: s, me: roll(me, s), foe: roll(foe, s) }));
  const win = rounds.filter((r) => r.me > r.foe).length >= 2;
  Object.assign(d, { idol_id: idolId, stake, rounds, win });
  me.condition.stamina = clamp(me.condition.stamina - 15, 0, 100);
  // menang atau kalah, pengalaman panggung menempel
  for (const s of [stat, 'stage'] as const) me.stats[s] = Math.min(me.potential[s], me.stats[s] + (win ? 2 : 1));
  me.condition.mood = clamp(me.condition.mood + (win ? 12 : -8), 0, 100);
  me.duels = [(me.duels?.[0] ?? 0) + (win ? 1 : 0), (me.duels?.[1] ?? 0) + (win ? 0 : 1)];
  const a = player(state);
  a.reputation = clamp(a.reputation + (stake === 'pride' ? (win ? 1.5 : -1) : 0), 0, 100);
  if (win) me.personal_fame += 300;
  gainExp(state, win ? 40 : 15);
  publish(state, win ? 'duelWin' : 'duelLose', { vars: { name: me.stage_name, foe: foe.stage_name, agency: d.agency }, idol_id: me.id, views: 6000 });
  h.duel_log = [{ week: state.week, name: me.stage_name, foe: foe.stage_name, agency: d.agency, win, stake }, ...(h.duel_log ?? [])].slice(0, 8);
  if (stake !== 'contract') return;
  const moved = win ? foe : me;
  moved.agency_id = win ? a.id : foe.agency_id;
  moved.group_ids = [];
  moved.joined_week = state.week;
  delete moved.transfer_block;
  if (win) foe.contract = { type: 'trainee', start_week: state.week, length_weeks: balance.contract.length_weeks, agency_share: 1, debt: 0, salary: 0 };
}

// ---------- Toko pop-up ----------
export const SHOP_W = 4;
export const SHOP_H = 4;
/** Sel pintu masuk (harus kosong). */
export const SHOP_DOOR = SHOP_W * SHOP_H - 2;
export const SHOP_LIMIT: Record<string, number> = { s: 5, c: 2, p: 2 };
const near = (k: number) => [k % SHOP_W ? k - 1 : -1, k % SHOP_W < SHOP_W - 1 ? k + 1 : -1, k - SHOP_W, k + SHOP_W].filter((n) => n >= 0 && n < SHOP_W * SHOP_H);
export const validLayout = (l: string) => new RegExp(`^[scp.]{${SHOP_W * SHOP_H}}$`).test(l) && l[SHOP_DOOR] === '.' && Object.entries(SHOP_LIMIT).every(([c, n]) => l.split(c).length - 1 <= n);
/** Alur belanja: yang tidak terjangkau dari pintu percuma, foto yang menempel kasir membuat antrean macet. */
export function shopFlow(l: string): { buy: number; draw: number; tips: string[]; walk: Set<number> } {
  const walk = new Set([SHOP_DOOR]);
  for (const k of walk) for (const n of near(k)) if (l[n] === '.') walk.add(n);
  const reach = (c: string) => [...l].flatMap((x, k) => (x === c && near(k).some((n) => walk.has(n)) ? [k] : []));
  const [shelf, cash, photo] = [reach('s'), reach('c'), reach('p')];
  const jam = photo.some((k) => near(k).some((n) => l[n] === 'c'));
  const roomy = walk.size >= 6;
  const total = [...l].filter((c) => c !== '.').length;
  const buy = !cash.length || !shelf.length ? 0 : clamp(0.25 + shelf.length * 0.11 + (cash.length > 1 ? 0.06 : 0) + (cash.some((k) => near(k).includes(SHOP_DOOR)) ? 0.08 : 0) - (jam ? 0.22 : 0) - (roomy ? 0 : 0.2), 0.05, 0.95);
  return { buy, draw: 1 + photo.length * 0.2, walk, tips: [...(cash.length ? [] : ['cash']), ...(shelf.length < 3 ? ['shelf'] : []), ...(photo.length ? [] : ['photo']), ...(jam ? ['jam'] : []), ...(roomy ? [] : ['room']), ...(shelf.length + cash.length + photo.length < total ? ['reach'] : [])] };
}
const popupCrowd = (g: Group) => Math.round(150 + Math.min(60000, g.fans.core * 0.02 + g.fans.casual * 0.002) * (0.7 + g.buzz / 150));
export const popupRent = (g: Group): number => Math.max(3_000_000, Math.round((popupCrowd(g) * cfg().popup_margin * 0.9) / 100_000) * 100_000);
export const popupWait = (state: GameState): number => Math.max(0, (state.hub?.popup_done ?? -99) + cfg().popup_gap - state.week);
export function openPopup(state: GameState, groupId: ID, layout: string): void {
  const g = myGroup(state, groupId);
  if (g.status !== 'active') throw new GameError('err.notActive');
  if (hub(state).popup || popupWait(state) > 0) throw new GameError('err.hub.wait', { n: hub(state).popup ? cfg().popup_weeks : popupWait(state) });
  if (!validLayout(layout)) throw new GameError('err.invalid');
  pay(state, popupRent(g), 'merch');
  hub(state).popup = { group_id: groupId, start: state.week, layout, weeks: [] };
}
export function arrangePopup(state: GameState, layout: string): void {
  const p = hub(state).popup;
  if (!p || !validLayout(layout)) throw new GameError('err.invalid');
  p.layout = layout;
}
function runPopup(state: GameState): void {
  const h = hub(state);
  const p = h.popup;
  if (!p) return;
  const g = state.groups[p.group_id];
  if (g?.status === 'active') {
    const f = shopFlow(p.layout);
    const visitors = Math.round(popupCrowd(g) * f.draw * rngFor(state, state.week, 'popup').range(0.9, 1.1));
    const buyers = Math.round(visitors * f.buy);
    const profit = buyers * cfg().popup_margin;
    addMoney(state, player(state).id, profit, 'merch');
    addFans(g.fans, 'casual', visitors * (f.draw - 1) * 0.3);
    g.fans.mood = clamp(g.fans.mood + (f.buy >= 0.6 ? 2 : f.buy < 0.35 ? -3 : 0), 0, 100);
    p.weeks.push({ visitors, buyers, profit: Math.round(profit * balance.economy.player_income_mult) });
    if (p.weeks.length === 1) publish(state, 'popup', { vars: { group: g.name, fandom: g.fandom_name, n: visitors }, group_id: g.id, views: 4000 + visitors });
  }
  if (p.weeks.length < cfg().popup_weeks && g?.status === 'active') return;
  h.popup_last = { group: g?.name ?? '', visitors: p.weeks.reduce((n, w) => n + w.visitors, 0), profit: p.weeks.reduce((n, w) => n + w.profit, 0) };
  h.popup = null;
  h.popup_done = state.week;
}

// ---------- Rumah terbuka ----------
export const HOUSE_LEAKS = 3;
const HOUSE_ITEMS = 9;
export const houseOpen = (state: GameState): boolean => { const h = state.hub?.house; return h?.year !== calendar(state.week).year && Object.values(state.groups).some((g) => g.agency_id === state.player_agency_id && g.status === 'active'); };
export function startHouse(state: GameState): void {
  if (!houseOpen(state)) throw new GameError('err.hub.year');
  pay(state, cfg().house_cost, 'other');
  const rng = rngFor(state, state.week, 'house');
  const d = hubData().house;
  const f = player(state).facilities;
  const rooms = rng.shuffle([...d.rooms]).sort((a, b) => (f[b] ?? 0) - (f[a] ?? 0)).slice(0, cfg().house_rooms);
  hub(state).house = { year: calendar(state.week).year, rooms: rooms.map((id) => ({ id, items: rng.shuffle([...rng.shuffle([...d.leaks]).slice(0, HOUSE_LEAKS), ...rng.shuffle([...d.props]).slice(0, HOUSE_ITEMS - HOUSE_LEAKS)]) })), step: 0, leaked: 0, wrong: 0 };
}
/** Satu ruangan: `hidden` = nomor benda yang disembunyikan. Hitung mundur ada di layar; hasil dihitung di sini. */
export function hideRoom(state: GameState, hidden: number[]): void {
  const h = hub(state).house;
  const room = h?.rooms[h.step];
  if (!h || h.result || !room || new Set(hidden).size !== hidden.length || hidden.some((k) => k >= room.items.length)) throw new GameError('err.invalid');
  const leaks = hubData().house.leaks;
  h.leaked += room.items.filter((x, k) => leaks.includes(x) && !hidden.includes(k)).length;
  h.wrong += hidden.filter((k) => !leaks.includes(room.items[k]!)).length;
  if (++h.step < h.rooms.length) return;
  const gs = Object.values(state.groups).filter((g) => g.agency_id === state.player_agency_id && g.status === 'active');
  const charm = clamp(1 - h.leaked * 0.08 - h.wrong * 0.06, 0.1, 1);
  const visitors = Math.round(300 + Math.min(20000, gs.reduce((n, g) => n + g.fans.core, 0) * 0.01));
  const fans = Math.round(visitors * charm);
  for (const g of gs) {
    addFans(g.fans, 'core', fans / gs.length);
    g.fans.loyalty = clamp(g.fans.loyalty + Math.round(8 * charm), 0, 100);
    if (h.leaked) g.buzz = clamp(g.buzz + Math.min(12, h.leaked * 2), 0, 100);
  }
  const a = player(state);
  a.reputation = clamp(a.reputation + (h.leaked === 0 ? 2 : -Math.min(3, h.leaked * 0.5)), 0, 100);
  gainExp(state, h.leaked === 0 ? 60 : 30);
  h.result = { visitors, fans };
  if (gs[0]) publish(state, h.leaked ? 'houseLeak' : 'openhouse', { vars: { agency: a.name, n: visitors, k: h.leaked, group: gs[0].name }, group_id: gs[0].id, views: visitors * 5 });
}

export function runBrand(state: GameState): void {
  rollNick(state);
  rollDuel(state);
  runPopup(state);
}
