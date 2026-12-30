// Konser & tur, musim award, survival show (SPEC §9.5–9.6, Fase 11).
import { posterBoost } from './craft';
import { playNight } from './brand';
import { addLog, addMoney, avg, balance, calendar, clamp, player, rngFor, uid } from './core';
import { addFans } from './fans';
import { autoPositions, groupType, members, moveSkill } from './group';
import { generateIdol, groupFans, hasTrait, isAvailable, repFactor, skillScore, idolTag } from './idol';
import { achieve, gainExp, hasUnlock } from './levels';
import { emptyFans } from './fans';
import { stressGain } from './training';
import { FOCUS_MAX, focusGroupIds } from './focus';
import { remember } from './memories';
import { GameError } from './recruit';
import { pushNews } from './hiatus';
import { rewardOutfit } from './style';
import { post } from './fandom';
import { MARKETS, type Idol, type Offer, type SurvivalContestant, type SurvivalMission, type SurvivalShow, type AwardResult, type Concert, type GameState, type Group, type Tour, type ID, type Market, type VenueId, type WeekReport } from './types';

// ---------- Konser ----------
type VenueCfg = { seats: number; cost: number; ticket: number; shows: number; level: number; markets: string[]; releases: number; unlock?: string };
export const VENUES = balance.venues as Record<VenueId, VenueCfg>;
export const VENUE_IDS = Object.keys(VENUES) as VenueId[];
const CON = balance.concert;
const INCOME = balance.economy.player_income_mult;

/** Pengali harga tiket lama (dipertahankan untuk kompatibilitas aksi lama). */
export const TICKET_MULTS = [0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6] as const;

function concertDemand(state: GameState, g: Group, venue: VenueId, market: Market, ticketMult: number): number {
  const v = VENUES[venue];
  // konser online menjangkau fans dari semua negara
  const marketFans = venue === 'online' ? Object.values(g.fans.by_country).reduce((s, n) => s + (n ?? 0), 0) * 0.6 : venue.includes('tour') ? v.markets.reduce((s, m) => s + (g.fans.by_country[m as Market] ?? 0), 0) : g.fans.by_country[market] ?? 0;
  const base = marketFans * 0.35 + g.fans.casual * 0.03 * (market === 'KR' ? 1 : 0.3) + g.fans.core * 0.1 + 60;
  // fans inti tidak terlalu peka harga; penonton kasual sangat peka
  return base * posterBoost(state, g.id) * Math.pow(1 / Math.max(0.1, ticketMult), 1.4);
}

/** Bagi hasil tiket: pendapatan bersih (setelah potongan venue) dibagi idol & agensi. */
function split(attendance: number, price: number, share: number) {
  const gross = attendance * price * (1 - CON.venue_cut);
  return { gross, idol: gross * share, agency: gross * (1 - share) };
}

/** Perkiraan transparan untuk layar konser (tanpa acak). `price` boleh harga tiket langsung. */
export function concertForecast(state: GameState, groupId: ID, venue: VenueId, market: Market, ticketMult = 1, opts: { price?: number; share?: number } = {}) {
  const g = state.groups[groupId];
  const v = VENUES[venue];
  if (!g) return null;
  const price = Math.round(opts.price ?? v.ticket * ticketMult);
  const share = opts.share ?? CON.idol_share_default;
  const capacity = v.seats * v.shows;
  const attendance = Math.round(Math.min(capacity, concertDemand(state, g, venue, market, price / v.ticket)));
  const sp = split(attendance, price, share);
  const merch = attendance * balance.economy.merch_per_attendee * (hasUnlock(state, 'merch') ? 1 : 0.3) * (venue === 'online' ? 0.2 : 1);
  const revenue = Math.round(sp.gross);
  const idolPay = Math.round(sp.idol);
  // pemain hanya menerima sebagian pemasukan (addMoney); perkiraan harus sama dengan yang benar-benar masuk
  const agency = Math.round((sp.agency + merch) * INCOME);
  return { capacity, attendance, price, revenue, merch: Math.round(merch), idolPay, agency, rental: v.cost, overhead: Math.round((sp.agency + merch) * (1 - INCOME)), profit: agency - v.cost, fill: attendance / capacity, perMember: Math.round(idolPay / Math.max(1, g.member_ids.length)) };
}

export function concertAllowed(state: GameState, groupId: ID, venue: VenueId): string | null {
  const g = state.groups[groupId];
  const v = VENUES[venue];
  if (!g || !v) return 'err.invalid';
  if (v.unlock && !hasUnlock(state, v.unlock)) return 'err.venueLocked';
  if (g.release_ids.length < (v.releases ?? 1)) return 'err.needSongs';
  return null;
}

export function planConcert(state: GameState, groupId: ID, venue: VenueId, market: Market, ticketMult = 1, opts: { price?: number; share?: number } = {}): Concert {
  if (opts.price === undefined && !(TICKET_MULTS as readonly number[]).includes(ticketMult)) throw new GameError('err.invalid');
  const v = VENUES[venue];
  const g = state.groups[groupId];
  if (!v || !g || g.agency_id !== state.player_agency_id || g.status !== 'active') throw new GameError('err.invalid');
  if (!v.markets.includes(market)) throw new GameError('err.invalid');
  const why = concertAllowed(state, groupId, venue);
  if (why) throw new GameError(why, { n: v.releases });
  if (state.concerts.some((c) => !c.result && (c.group_ids ?? [c.group_id]).includes(groupId))) throw new GameError('err.busy');
  const price = Math.round(opts.price ?? v.ticket * ticketMult);
  if (price < CON.ticket_min || price > CON.ticket_max) throw new GameError('err.invalid');
  const share = opts.share ?? CON.idol_share_default;
  if (share < 0 || share > CON.idol_share_max) throw new GameError('err.invalid');
  const a = player(state);
  if (a.money < v.cost) throw new GameError('err.money');
  addMoney(state, a.id, -v.cost, 'concert');
  const big = v.seats * v.shows >= 10000;
  const c: Concert = { id: uid(state, 'k'), group_id: groupId, venue, market, week: state.week + (venue.includes('tour') ? 4 : big ? 3 : 1), shows: v.shows, ticket_price: price, idol_share: share };
  state.concerts.push(c);
  addLog(state, 'log.concertPlanned', { group: g.name, venue, market });
  return c;
}

// ---------- Tur dunia & tur agensi ----------
export const TOUR_MAX_STOPS = 5;
export const TOUR_TRAVEL = 30_000_000;
/** Penonton tur agensi tumpang tindih (fans yang sama datang untuk beberapa grup). */
const AGENCY_OVERLAP = 0.8;
/** Venue yang bisa jadi kota tur (bukan paket tur lama / online). */
export const venuesIn = (market: Market): VenueId[] => VENUE_IDS.filter((k) => !k.includes('tour') && k !== 'online' && VENUES[k].markets.includes(market)).sort((a, b) => VENUES[a].seats - VENUES[b].seats);

export interface TourInput {
  kind: Tour['kind'];
  group_ids: ID[];
  stops: { market: Market; venue: VenueId }[];
  ticket_mult: number;
  idol_share: number;
  /** Porsi biaya yang ditanggung pemain (hanya diisi server). */
  cost_share?: number;
}

/** Grup agensi lain yang bernaung di label kita (boleh ikut konser label), terpopuler dulu. */
export function labelGroups(state: GameState): Group[] {
  const ids = (state.label?.members ?? []).filter((id) => state.agencies[id] && !state.agencies[id]!.bankrupt);
  return Object.values(state.groups).filter((g) => ids.includes(g.agency_id) && g.status === 'active' && g.type !== 'project' && g.release_ids.length > 0).sort((a, b) => groupFans(b) - groupFans(a));
}

/** Agensi rekanan sudah menyetujui ajakan konser label. */
export const labelAgreed = (state: GameState, agencyId: ID): boolean => { const r = state.label?.replies?.[agencyId]; return !!r?.ok && r.until > state.week; };

/** Sisa jeda (minggu) sebelum konser label berikutnya. */
export function labelWait(state: GameState): number {
  const last = Math.max(-Infinity, ...(state.tours ?? []).filter((x) => x.kind === 'label').map((x) => x.start_week));
  return Math.max(0, last + CON.label_gap - state.week);
}

/** Porsi pendapatan tiap agensi rekanan, sebanding penonton yang dibawa grupnya; penyelenggara menanggung biaya dan menyimpan sisanya. */
function partnerShares(state: GameState, gs: Group[], demand: number[]): Record<ID, number> {
  const total = demand.reduce((a, b) => a + b, 0) || 1;
  const out: Record<ID, number> = {};
  gs.forEach((g, k) => { if (g.agency_id !== state.player_agency_id) out[g.agency_id] = (out[g.agency_id] ?? 0) + (demand[k]! / total) * CON.label_partner_share; });
  return out;
}
const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);

export function tourAllowed(state: GameState, input: TourInput, beforeReply = false): string | null {
  const gs = input.group_ids.map((id) => state.groups[id]);
  if (!gs.length || new Set(input.group_ids).size !== gs.length) return 'err.invalid';
  const mine = gs.filter((g) => g?.agency_id === state.player_agency_id && g.status === 'active').length;
  if (input.kind === 'label') {
    const partners = new Set(labelGroups(state).map((g) => g.id));
    if (gs.some((g) => !g || (g.agency_id === state.player_agency_id ? g.status !== 'active' : !partners.has(g.id)))) return 'err.invalid';
    if (!mine || mine === gs.length) return 'err.labelTourMin';
    if (!beforeReply && gs.some((g) => g!.agency_id !== state.player_agency_id && !labelAgreed(state, g!.agency_id))) return 'err.labelNoReply';
    if (labelWait(state)) return 'err.labelWait';
  } else if (mine !== gs.length) return 'err.invalid';
  if (input.kind === 'agency' && gs.length < 2) return 'err.agencyTourMin';
  if (input.kind === 'world' && gs.length !== 1) return 'err.invalid';
  if (!input.stops.length || input.stops.length > TOUR_MAX_STOPS) return 'err.tourStops';
  if (input.kind === 'world' && input.stops.length < 2) return 'err.tourStops';
  if (new Set(input.stops.map((x) => x.market)).size !== input.stops.length) return 'err.tourStops';
  if (input.kind === 'world') {
    const far = input.stops.some((x) => x.market === 'US' || x.market === 'EU');
    if (!hasUnlock(state, far ? 'world_tour' : 'asia_tour')) return 'err.tourLocked';
  } else if (!hasUnlock(state, 'concert')) return 'err.tourLocked';
  const songs = Math.max(...gs.map((g) => g!.release_ids.length)) + (input.kind === 'world' ? 0 : gs.length);
  for (const st of input.stops) {
    const v = VENUES[st.venue];
    if (!v || !venuesIn(st.market).includes(st.venue)) return 'err.invalid';
    if (v.unlock && !hasUnlock(state, v.unlock)) return 'err.venueLocked';
    if (songs < v.releases) return 'err.needSongs';
  }
  if (state.concerts.some((c) => !c.result && (c.group_ids ?? [c.group_id]).some((id) => input.group_ids.includes(id)))) return 'err.busy';
  return null;
}

export function tourCost(input: TourInput): number {
  return Math.round(input.stops.reduce((n, st) => n + VENUES[st.venue].cost + (st.market === 'KR' ? 0 : TOUR_TRAVEL), 0) * (input.cost_share ?? 1));
}

/** Perkiraan per kota + total (transparan, tanpa acak). */
export function tourForecast(state: GameState, input: TourInput) {
  const gs = input.group_ids.map((id) => state.groups[id]).filter((g): g is Group => !!g);
  const stops = input.stops.map((st) => {
    const v = VENUES[st.venue];
    const price = Math.round(v.ticket * input.ticket_mult);
    const capacity = v.seats * v.shows;
    const each = gs.map((g) => concertDemand(state, g, st.venue, st.market, input.ticket_mult));
    const demand = each.reduce((a, b) => a + b, 0) * (gs.length > 1 ? AGENCY_OVERLAP : 1);
    const attendance = Math.round(Math.min(capacity, demand));
    const sp = split(attendance, price, input.idol_share);
    const merch = attendance * balance.economy.merch_per_attendee * (hasUnlock(state, 'merch') ? 1 : 0.3);
    const net = sp.agency + merch;
    const cut = sum(partnerShares(state, gs, each));
    return { ...st, price, capacity, attendance, fill: attendance / capacity, partner: Math.round(net * cut), agency: Math.round(net * (1 - cut) * INCOME), idolPay: Math.round(sp.idol), cost: v.cost + (st.market === 'KR' ? 0 : TOUR_TRAVEL) };
  });
  const cost = stops.reduce((n, x) => n + x.cost, 0);
  const agency = stops.reduce((n, x) => n + x.agency, 0);
  return { stops, cost, agency, partner: stops.reduce((n, x) => n + x.partner, 0), profit: agency - cost, attendance: stops.reduce((n, x) => n + x.attendance, 0), capacity: stops.reduce((n, x) => n + x.capacity, 0), idolPay: stops.reduce((n, x) => n + x.idolPay, 0) };
}

export function planTour(state: GameState, input: TourInput): Tour {
  const why = tourAllowed(state, input);
  if (why) throw new GameError(why, { max: TOUR_MAX_STOPS, n: labelWait(state) });
  if (input.ticket_mult < 0.5 || input.ticket_mult > 2 || input.idol_share < 0 || input.idol_share > CON.idol_share_max) throw new GameError('err.invalid');
  const cost = tourCost(input);
  const a = player(state);
  if (a.money < cost) throw new GameError('err.money');
  addMoney(state, a.id, -cost, 'concert');
  // grup kita selalu di depan: group_id konser menentukan agensi penyelenggara
  const gs = input.group_ids.map((id) => state.groups[id]!).sort((x, y) => Number(y.agency_id === a.id) - Number(x.agency_id === a.id));
  const id = uid(state, 't');
  const name = input.kind === 'label' ? `${state.label!.name} ${input.stops.length > 1 ? 'Label Tour' : 'Label Concert'}` : input.kind === 'agency' ? `${a.name} Family Tour` : `${gs[0]!.name} World Tour`;
  const tour: Tour = { id, kind: input.kind, name, group_ids: gs.map((g) => g.id), concert_ids: [], start_week: state.week + 3, ...(input.cost_share ? { cost_share: input.cost_share } : {}) };
  input.stops.forEach((st, k) => {
    const v = VENUES[st.venue];
    const c: Concert = {
      id: uid(state, 'k'), group_id: gs[0]!.id, group_ids: gs.length > 1 ? gs.map((g) => g.id) : undefined, venue: st.venue, market: st.market,
      week: state.week + 3 + k, shows: v.shows, ticket_price: Math.round(v.ticket * input.ticket_mult), idol_share: input.idol_share, tour_id: id,
    };
    state.concerts.push(c);
    tour.concert_ids.push(c.id);
  });
  (state.tours ??= []).push(tour);
  addLog(state, 'log.tourPlanned', { name, n: input.stops.length });
  return tour;
}

export function runConcerts(state: GameState, report: WeekReport): void {
  for (const c of state.concerts) {
    if (c.result || c.week !== state.week) continue;
    const g = state.groups[c.group_id];
    if (!g) continue;
    const v = VENUES[c.venue];
    if (!v) continue;
    const rng = rngFor(state, state.week, `concert|${c.id}`);
    const gs = (c.group_ids ?? [c.group_id]).map((id) => state.groups[id]).filter((x): x is Group => !!x && (x.id === g.id || x.status !== 'disbanded'));
    const ms = gs.flatMap((x) => members(state, x)).filter(isAvailable);
    const perf = clamp(avg(ms.map((m) => (m.stats.vocal + moveSkill(gs[0], m) + m.stats.stage) / 3 + (hasTrait(m, 'stage_star') ? 10 : 0))) * (avg(ms.map((m) => m.condition.stamina)) < 30 ? 0.8 : 1), 0, 100);
    const mult = c.ticket_price / v.ticket;
    const each = gs.map((x) => concertDemand(state, x, c.venue, c.market, mult));
    const demand = each.reduce((n, x) => n + x, 0) * (gs.length > 1 ? AGENCY_OVERLAP : 1);
    const capacity = v.seats * c.shows;
    const attendance = Math.round(Math.min(capacity, demand * rng.range(0.85, 1.1)));
    const share = c.idol_share ?? CON.idol_share_default;
    const sp = split(attendance, c.ticket_price, share);
    const revenue = sp.gross;
    const idolPay = Math.round(sp.idol);
    const { night, mult: vibe } = playNight(state, c, gs);
    if (night) c.night = night;
    const merch = vibe * attendance * balance.economy.merch_per_attendee * (hasUnlock(state, 'merch') ? 1 : 0.3) * (c.venue === 'online' ? 0.2 : 1);
    const fansGain = Math.round(attendance * (perf / 100) * 0.4 * vibe);
    const shares = partnerShares(state, gs, each);
    const partnerPay = Math.round((sp.agency + merch) * sum(shares));
    const earned = sp.agency + merch - partnerPay;
    addMoney(state, g.agency_id, earned, 'concert');
    for (const [id, x] of Object.entries(shares)) {
      addMoney(state, id, (sp.agency + merch) * x, 'concert');
      state.agencies[id]!.relation = Math.min(100, state.agencies[id]!.relation + 3);
    }
    // bagi hasil yang adil membuat idol senang; terlalu kecil membuat mereka kecewa
    for (const m of ms) {
      if (share >= 0.3) { m.condition.mood += 10; m.condition.stress -= 6; }
      else if (share >= 0.15) m.condition.mood += 5;
      else if (share < 0.1) { m.condition.mood -= 8; m.condition.stress += stressGain(m, 6); }
      m.condition.mood = clamp(m.condition.mood, 0, 100);
      m.condition.stress = clamp(m.condition.stress, 0, 100);
    }
    // tur agensi: fans baru dibagi ke semua grup (fans silang antar-grup agensi)
    for (const x of gs) {
      addFans(x.fans, 'core', (fansGain * 0.5) / gs.length, c.market);
      addFans(x.fans, 'casual', (fansGain * 0.5) / gs.length + (gs.length > 1 ? fansGain * 0.1 : 0), c.market);
      // tiket mahal membuat fans kurang puas, tiket murah menambah loyalitas
      x.fans.loyalty = clamp(x.fans.loyalty + 5 - (mult - 1) * 10, 0, 100);
      x.buzz = clamp(x.buzz + 6, 0, 100);
    }
    for (const m of ms) {
      m.condition.stamina -= 15;
      m.stats.stage = Math.min(m.potential.stage, m.stats.stage + 1);
      m.stats.charisma = Math.min(m.potential.charisma, m.stats.charisma + 0.8);
    }
    c.result = { attendance, capacity, revenue: Math.round(revenue), merch: Math.round(merch), fans_gain: fansGain, perf: Math.round(perf), idol_pay: idolPay, ...(partnerPay ? { partner_pay: partnerPay } : {}) };
    const sold = attendance >= capacity;
    if (sold) state.counters.sold_out++;
    gainExp(state, 60 + (sold ? 40 : 0) + (c.venue.includes('tour') ? 80 : 0), report);
    achieve(state, 'first_concert', report);
    if (!state.unlocked_themes.includes('home')) state.unlocked_themes.push('home');
    if (state.counters.sold_out >= 10) {
      achieve(state, 'sold_out_10', report, 100);
      if (!state.unlocked_themes.includes('tears')) state.unlocked_themes.push('tears');
    }
    if (c.venue === 'stadium') achieve(state, 'stadium', report, 120);
    if (c.venue === 'world_tour') achieve(state, 'world_tour', report, 200);
    for (const x of gs) if (x.agency_id === state.player_agency_id) remember(state, sold ? 'soldout' : 'concert', x, undefined, { group: x.name, venue: c.venue, att: attendance });
    report.lines.push({ key: 'rep.concert', vars: { group: gs.map((x) => x.name).join(' · '), venue: c.venue, att: attendance, cap: capacity, rev: Math.round(earned * INCOME), pay: idolPay }, group_id: g.id });
    // tur: rangkum setelah kota terakhir
    const tour = c.tour_id ? state.tours?.find((x) => x.id === c.tour_id) : undefined;
    if (tour && !tour.done && tour.concert_ids.every((id) => state.concerts.find((k) => k.id === id)?.result)) {
      const ks = tour.concert_ids.map((id) => state.concerts.find((k) => k.id === id)!);
      const cost = ks.reduce((n, k) => n + VENUES[k.venue].cost + (k.market === 'KR' ? 0 : TOUR_TRAVEL), 0) * (tour.cost_share ?? 1);
      const profit = ks.reduce((n, k) => n + (k.result!.revenue - (k.result!.idol_pay ?? 0) + k.result!.merch - (k.result!.partner_pay ?? 0)), 0) * INCOME - cost;
      tour.done = { attendance: ks.reduce((n, k) => n + k.result!.attendance, 0), capacity: ks.reduce((n, k) => n + k.result!.capacity, 0), profit: Math.round(profit), fans_gain: ks.reduce((n, k) => n + k.result!.fans_gain, 0) };
      report.lines.push({ key: tour.kind === 'label' ? 'rep.labelTourDone' : tour.kind === 'agency' ? 'rep.agencyTourDone' : 'rep.tourDone', vars: { name: tour.name, n: ks.length, att: tour.done.attendance }, group_id: g.id });
      gainExp(state, 100 + ks.length * 30, report);
      if (tour.kind === 'world' && ks.some((k) => k.market === 'US' || k.market === 'EU')) achieve(state, 'world_tour', report, 200);
    }
    addLog(state, 'log.concert', { group: g.name, venue: c.venue, att: attendance });
  }
}

// ---------- Musim award (minggu 41–48) ----------
export type CeremonyKind = 'music' | 'disc' | 'film' | 'variety' | 'fan' | 'producer' | 'performance' | 'drama' | 'global' | 'creator';
/** Kalender ajang penghargaan (nama fiktif). */
export const CEREMONIES = [
  { id: 'melody_makers', week: 12, kind: 'producer' },
  { id: 'dance_crown', week: 16, kind: 'performance' },
  { id: 'silver_screen', week: 20, kind: 'film' },
  { id: 'drama_night', week: 26, kind: 'drama' },
  { id: 'global_star', week: 34, kind: 'global' },
  { id: 'creator_awards', week: 38, kind: 'creator' },
  { id: 'global_fan', week: 30, kind: 'fan' },
  { id: 'disc_crown', week: 40, kind: 'disc' },
  { id: 'golden_wave', week: 44, kind: 'music' },
  { id: 'seoul_star', week: 46, kind: 'music' },
  { id: 'laugh_star', week: 47, kind: 'variety' },
  { id: 'asia_pop', week: 48, kind: 'music' },
] as const satisfies readonly { id: string; week: number; kind: CeremonyKind }[];
/** Kategori daesang (hadiah utama) — butuh unlock "award besar" untuk pemain. */
export const DAESANG = ['artist_of_year', 'song_of_year', 'album_of_year', 'disc_daesang', 'digital_daesang', 'film_grand', 'variety_grand'];

export function prepareAwardStage(state: GameState, groupId: ID): void {
  const g = state.groups[groupId];
  if (!g || g.agency_id !== state.player_agency_id) throw new GameError('err.notFound');
  const { weekOfYear } = calendar(state.week);
  if (weekOfYear < 41) throw new GameError('err.notAwardSeason');
  const cost = 25_000_000;
  if (player(state).money < cost) throw new GameError('err.money');
  addMoney(state, state.player_agency_id, -cost, 'award');
  state.award_stage[groupId] = true;
  for (const m of members(state, g)) m.condition.stamina -= 10;
}

/** Kirim undangan ke upacara award minggu ini bila agensi punya grup/idol yang layak dinominasikan. */
export function rollAwardInvite(state: GameState, report: WeekReport): void {
  const { weekOfYear } = calendar(state.week);
  const cer = CEREMONIES.find((c) => c.week === weekOfYear);
  if (!cer) return;
  const me = state.player_agency_id;
  // hanya yang relevan diundang: award aktor → idol yang bermain drama/film, award produser → idol yang memproduseri, dst.
  const groupKinds: CeremonyKind[] = ['music', 'disc', 'fan', 'variety', 'performance', 'global', 'creator', 'producer'];
  const group_ids = groupKinds.includes(cer.kind) ? Object.values(state.groups).filter((g) => g.agency_id === me && g.status === 'active' && g.release_ids.length).map((g) => g.id) : [];
  const relevant: Partial<Record<CeremonyKind, string[]>> = {
    film: ['drama', 'ost', 'musical'], drama: ['drama', 'ost'], variety: ['variety', 'mc', 'radio', 'cf', 'model'],
    producer: ['produce', 'lyrics'], creator: ['content', 'model', 'cf', 'cover', 'charity'], global: ['global', 'collab'],
  };
  const idol_ids = cer.kind === 'music' || cer.kind === 'disc' ? [] : Object.values(state.idols)
    .filter((i) => i.agency_id === me && i.status === 'active' && (cer.kind === 'fan' || cer.kind === 'performance' || (relevant[cer.kind] ?? []).some((k) => (i.year_works?.[k] ?? 0) > 0)))
    .map((i) => i.id);
  if (!group_ids.length && !idol_ids.length) return;
  state.award_invite = { ceremony: cer.id, week: state.week, group_ids, idol_ids, status: 'pending' };
  report.lines.push({ key: 'rep.awardInvite', vars: { ceremony: cer.id } });
}

/** Siapa dari agensi kita yang hadir: grup yang dinominasikan di kategori grup/rilisan + idol yang dinominasikan di kategori perorangan. */
export function awardAttendees(state: GameState, results: AwardResult[], inv: { group_ids: ID[]; idol_ids: ID[] }): { groups: ID[]; idols: ID[] } {
  const me = state.player_agency_id;
  const groups = new Set<ID>();
  const idols = new Set<ID>();
  for (const r of results) {
    if (r.nominee_idols || r.winner_idol) {
      for (const id of [...(r.nominee_idols ?? []), r.winner_idol ?? '']) if (state.idols[id]?.agency_id === me) idols.add(id);
    } else {
      for (const gid of [...r.nominees, r.winner_group]) if (state.groups[gid]?.agency_id === me) groups.add(gid);
    }
  }
  // grup yang tampil di special stage juga hadir
  for (const gid of Object.keys(state.award_stage ?? {})) if (state.award_stage[gid] && state.groups[gid]?.agency_id === me) groups.add(gid);
  // tidak ada nominasi sama sekali: hadir sebagai tamu (perwakilan paling populer saja)
  if (!groups.size && !idols.size) {
    if (inv.group_ids[0]) groups.add(inv.group_ids[0]);
    else if (inv.idol_ids.length) idols.add([...inv.idol_ids].sort((a, b) => (state.idols[b]?.personal_fame ?? 0) - (state.idols[a]?.personal_fame ?? 0))[0]!);
  }
  // idol yang grupnya sudah hadir tidak dihitung dua kali
  for (const gid of groups) for (const id of state.groups[gid]?.member_ids ?? []) idols.delete(id);
  return { groups: [...groups], idols: [...idols] };
}

export function respondAwardInvite(state: GameState, attend: boolean): void {
  const inv = state.award_invite;
  if (!inv || inv.week !== state.week) throw new GameError('err.notFound');
  inv.status = attend ? 'accepted' : 'declined';
}

export function runAwards(state: GameState, report: WeekReport): void {
  const { weekOfYear, year } = calendar(state.week);
  const cer = CEREMONIES.find((c) => c.week === weekOfYear);
  if (!cer) return;
  const rng = rngFor(state, state.week, `award|${cer.id}`);
  const inv = state.award_invite?.week === state.week ? state.award_invite : null;
  // tidak hadir: peluang menang turun (artis yang hadir lebih diutamakan)
  const absent = inv?.status === 'declined' ? 0.8 : 1;
  const presence = (agencyId: ID | null | undefined) => (agencyId === state.player_agency_id ? absent : 1);
  const groups = Object.values(state.groups).filter((g) => g.status === 'active' && g.release_ids.length);
  const yearReleases = Object.values(state.releases).filter((r) => calendar(Math.max(1, r.release_week)).year === year && r.release_week >= 1);
  const playerBig = hasUnlock(state, 'big_awards');
  // ajang Korea: agensi C-pop (home CN) tidak dinominasikan
  const eligible = (agencyId: ID | null | undefined, daesang: boolean) => !state.agencies[agencyId ?? '']?.home && (agencyId !== state.player_agency_id || !daesang || playerBig);
  const bonus = (g: Group) => (cer.kind === 'music' && state.award_stage[g.id] ? 1.08 : 1) * rng.range(0.93, 1.07);
  // faktor kejutan (juri/voting): yang teratas tidak selalu menang, apalagi bila skornya berdekatan
  const upset = () => rng.range(0.75, 1.25);
  const results: AwardResult[] = [];
  const pickGroup = (cat: string, score: (g: Group) => number, filter: (g: Group) => boolean = () => true) => {
    const daesang = DAESANG.includes(cat);
    const cands = groups.filter((g) => filter(g) && eligible(g.agency_id, daesang)).map((g) => ({ g, s: score(g) * bonus(g) * upset() * presence(g.agency_id) * repFactor(state, g) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
    if (!cands.length) return;
    results.push({ year, ceremony: cer.id, category: cat, winner_group: cands[0]!.g.id, nominees: cands.slice(0, 5).map((c) => c.g.id), top: cands.slice(0, 3).map((c) => ({ group: c.g.id, score: c.s })) });
  };
  const pickRelease = (cat: string, score: (r: (typeof yearReleases)[number]) => number, filter: (r: (typeof yearReleases)[number]) => boolean = () => true) => {
    const daesang = DAESANG.includes(cat);
    const best = yearReleases.filter((r) => filter(r) && state.groups[r.group_id] && eligible(state.groups[r.group_id]!.agency_id, daesang)).map((r) => ({ r, s: score(r) * upset() * presence(r.agency_id) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
    if (best[0]) results.push({ year, ceremony: cer.id, category: cat, winner_group: best[0].r.group_id, winner_release: best[0].r.id, nominees: best.slice(0, 5).map((x) => x.r.group_id), top: best.slice(0, 3).map((x) => ({ group: x.r.group_id, release: x.r.id, score: x.s })) });
  };
  // kandidat perorangan: idol aktif; idol NPC dianggap punya karya bila statnya menonjol
  const idols = Object.values(state.idols).filter((i) => i.status === 'active' && i.agency_id);
  const works = (i: Idol, k: Offer['kind'] | 'produce' | 'lyrics' | 'choreo' | 'content' | 'collab' | 'global' | 'cover' | 'charity') => {
    const w = i.year_works?.[k] ?? 0;
    if (i.agency_id === state.player_agency_id) return w;
    const s = i.stats;
    const stat = k === 'drama' || k === 'musical' ? s.acting : k === 'mc' ? s.mc : k === 'ost' || k === 'cover' ? s.vocal : k === 'cf' || k === 'model' ? s.visual
      : k === 'produce' ? s.producing : k === 'lyrics' ? s.songwriting : k === 'choreo' ? s.dance : k === 'global' ? (s.lang_en + s.lang_ja) / 2 + 10 : k === 'collab' ? (s.vocal + s.charisma) / 2 : s.variety;
    return stat >= 50 ? 1 + Math.floor((stat - 50) / 20) : 0;
  };
  const pickIdol = (cat: string, score: (i: Idol) => number, filter: (i: Idol) => boolean = () => true) => {
    const daesang = DAESANG.includes(cat);
    const cands = idols.filter((i) => filter(i) && eligible(i.agency_id, daesang)).map((i) => ({ i, s: score(i) * upset() * presence(i.agency_id) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
    if (!cands.length) return;
    const w = cands[0]!.i;
    results.push({ year, ceremony: cer.id, category: cat, winner_group: w.group_ids[0] ?? '', winner_idol: w.id, nominees: cands.slice(0, 5).map((c) => c.i.group_ids[0] ?? ''), nominee_idols: cands.slice(0, 5).map((c) => c.i.id), top: cands.slice(0, 3).map((c) => ({ group: c.i.group_ids[0] ?? '', idol: c.i.id, score: c.s })) });
  };
  // popularitas pribadi ditimbang akar kuadrat agar karya nyata (drama, produksi, dll.) lebih menentukan
  const fameScore = (i: Idol) => Math.sqrt(i.personal_fame) * 4;
  const rookie = (g: Group) => g.rookie_year === year;
  const soloGender = (g: Group) => state.idols[g.member_ids[0] ?? '']?.gender;
  const type = (g: Group) => groupType(state, g);
  switch (cer.kind) {
    case 'music':
      pickGroup('rookie_male', (g) => g.year_points + groupFans(g) / 1000, (g) => rookie(g) && type(g) === 'boy');
      pickGroup('rookie_female', (g) => g.year_points + groupFans(g) / 1000, (g) => rookie(g) && type(g) !== 'boy');
      pickGroup('best_male_group', (g) => g.year_points, (g) => g.member_ids.length > 1 && type(g) === 'boy');
      pickGroup('best_female_group', (g) => g.year_points, (g) => g.member_ids.length > 1 && type(g) !== 'boy');
      pickGroup('best_solo', (g) => g.year_points, (g) => g.member_ids.length === 1);
      // kategori penyanyi solo
      pickGroup('best_male_solo', (g) => g.year_points + groupFans(g) / 2000, (g) => g.member_ids.length === 1 && soloGender(g) === 'male');
      pickGroup('best_female_solo', (g) => g.year_points + groupFans(g) / 2000, (g) => g.member_ids.length === 1 && soloGender(g) === 'female');
      pickGroup('solo_rookie', (g) => g.year_points + groupFans(g) / 1000, (g) => g.member_ids.length === 1 && rookie(g));
      pickGroup('best_solo_vocal', (g) => avg(members(state, g).map((m) => m.stats.vocal)) * 12 + g.year_points / 60, (g) => g.member_ids.length === 1);
      pickRelease('best_solo_song', (r) => r.streams_total * (1 + r.score.total / 100), (r) => state.groups[r.group_id]?.member_ids.length === 1);
      pickGroup('best_dance', (g) => avg(members(state, g).map((m) => m.stats.dance)) * 10 + g.year_points / 50);
      pickGroup('best_vocal', (g) => avg(members(state, g).map((m) => m.stats.vocal)) * 10 + g.year_points / 50);
      pickRelease('best_mv', (r) => r.mv_views);
      pickRelease('best_selling_album', (r) => r.physical_total, (r) => r.format !== 'digital_single');
      pickRelease('best_streaming_song', (r) => r.streams_total);
      pickGroup('popularity', (g) => g.fans.core);
      pickGroup('best_global', (g) => MARKETS.filter((m) => m !== 'KR').reduce((sum, m) => sum + (g.fans.by_country[m] ?? 0), 0));
      pickGroup('artist_of_year', (g) => g.year_points + g.trophies * 5);
      pickRelease('song_of_year', (r) => r.streams_total * r.score.total);
      pickRelease('album_of_year', (r) => r.physical_total * (r.format === 'full' ? 1.3 : 1), (r) => r.format === 'full' || r.format === 'mini');
      break;
    case 'disc':
      pickRelease('disc_daesang', (r) => r.physical_total, (r) => r.format !== 'digital_single');
      pickRelease('digital_daesang', (r) => r.streams_total);
      pickRelease('disc_bonsang', (r) => r.physical_total * r.score.total, (r) => r.format !== 'digital_single');
      pickRelease('digital_bonsang', (r) => r.streams_total * r.score.total);
      pickRelease('disc_solo', (r) => r.physical_total + r.streams_total / 40, (r) => state.groups[r.group_id]?.member_ids.length === 1);
      pickRelease('disc_rookie', (r) => r.physical_total + r.streams_total / 50, (r) => state.groups[r.group_id]?.rookie_year === year);
      break;
    case 'fan':
      pickIdol('fan_male', (i) => i.personal_fame + (i.group_ids[0] ? groupFans(state.groups[i.group_ids[0]]!) / 50 : 0) + i.stats.visual * 100, (i) => i.gender === 'male');
      pickIdol('fan_female', (i) => i.personal_fame + (i.group_ids[0] ? groupFans(state.groups[i.group_ids[0]]!) / 50 : 0) + i.stats.visual * 100, (i) => i.gender === 'female');
      pickGroup('best_fandom', (g) => g.fans.core * (g.fans.loyalty / 50));
      pickIdol('trend_icon', (i) => i.stats.fashion * 60 + i.stats.visual * 40 + works(i, 'cf') * 800 + works(i, 'model') * 800 + fameScore(i));
      break;
    case 'film':
      pickIdol('film_grand', (i) => (works(i, 'drama') ? i.stats.acting * 30 + works(i, 'drama') * 900 + fameScore(i) : 0));
      pickIdol('new_actor', (i) => (works(i, 'drama') ? i.stats.acting * 25 + works(i, 'drama') * 500 : 0), (i) => i.gender === 'male');
      pickIdol('new_actress', (i) => (works(i, 'drama') ? i.stats.acting * 25 + works(i, 'drama') * 500 : 0), (i) => i.gender === 'female');
      pickIdol('actor_popularity', (i) => (works(i, 'drama') ? i.personal_fame + i.stats.visual * 200 : 0));
      pickIdol('best_ost', (i) => (works(i, 'ost') ? i.stats.vocal * 40 + works(i, 'ost') * 800 : 0));
      pickIdol('best_musical', (i) => (works(i, 'musical') ? i.stats.acting * 20 + i.stats.vocal * 20 + works(i, 'musical') * 600 : 0));
      break;
    case 'variety':
      pickIdol('variety_grand', (i) => i.stats.variety * 25 + i.stats.mc * 15 + (works(i, 'variety') + works(i, 'mc')) * 700 + fameScore(i));
      pickIdol('rookie_entertainer_m', (i) => (works(i, 'variety') || works(i, 'radio') ? i.stats.variety * 30 + works(i, 'variety') * 500 : 0), (i) => i.gender === 'male');
      pickIdol('rookie_entertainer_f', (i) => (works(i, 'variety') || works(i, 'radio') ? i.stats.variety * 30 + works(i, 'variety') * 500 : 0), (i) => i.gender === 'female');
      pickIdol('best_mc', (i) => (works(i, 'mc') ? i.stats.mc * 40 + works(i, 'mc') * 700 : 0));
      pickIdol('best_radio', (i) => (works(i, 'radio') ? i.stats.variety * 20 + works(i, 'radio') * 600 : 0));
      pickIdol('best_cf', (i) => (works(i, 'cf') + works(i, 'model') ? i.stats.visual * 30 + (works(i, 'cf') + works(i, 'model')) * 600 : 0));
      pickGroup('best_variety_group', (g) => avg(members(state, g).map((m) => m.stats.variety)) * 10 + g.buzz * 5);
      break;
    case 'producer':
      // idol yang memproduseri / menulis lagu sendiri (demo buatan idol dipakai di rilisan)
      pickIdol('best_producer', (i) => (works(i, 'produce') ? i.stats.producing * 30 + works(i, 'produce') * 900 + yearReleases.filter((r) => r.producer_id === i.id).length * 1500 : 0));
      pickIdol('best_lyricist', (i) => (works(i, 'lyrics') + works(i, 'produce') ? i.stats.songwriting * 30 + works(i, 'lyrics') * 800 : 0));
      pickIdol('producer_rookie', (i) => (works(i, 'produce') ? i.stats.producing * 25 + works(i, 'produce') * 600 : 0), (i) => i.age <= 22);
      pickRelease('best_collab_song', (r) => r.streams_total * (1 + r.score.total / 100), (r) => !!r.partner_group_ids?.length || !!r.feat);
      pickRelease('best_self_produced', (r) => r.streams_total + r.physical_total * 20, (r) => !!r.producer_id);
      break;
    case 'performance':
      pickGroup('best_performance', (g) => avg(members(state, g).map((m) => (m.stats.dance + m.stats.stage) / 2)) * 10 + g.year_points / 40, (g) => g.member_ids.length > 1);
      pickIdol('best_choreographer', (i) => i.stats.dance * 25 + works(i, 'choreo') * 800 + i.stats.stage * 5);
      pickIdol('best_stage_solo', (i) => i.stats.stage * 20 + i.stats.charisma * 15 + fameScore(i));
      pickIdol('best_dance_male', (i) => i.stats.dance * 30 + works(i, 'choreo') * 400, (i) => i.gender === 'male');
      pickIdol('best_dance_female', (i) => i.stats.dance * 30 + works(i, 'choreo') * 400, (i) => i.gender === 'female');
      break;
    case 'drama':
      pickIdol('best_actor', (i) => (works(i, 'drama') ? i.stats.acting * 30 + works(i, 'drama') * 900 + fameScore(i) : 0), (i) => i.gender === 'male');
      pickIdol('best_actress', (i) => (works(i, 'drama') ? i.stats.acting * 30 + works(i, 'drama') * 900 + fameScore(i) : 0), (i) => i.gender === 'female');
      pickIdol('idol_actor', (i) => (works(i, 'drama') && i.group_ids.length ? i.stats.acting * 25 + fameScore(i) : 0));
      pickIdol('drama_ost', (i) => (works(i, 'ost') ? i.stats.vocal * 35 + works(i, 'ost') * 800 : 0));
      pickIdol('best_couple', (i) => (works(i, 'drama') ? i.stats.visual * 20 + i.stats.acting * 15 + works(i, 'drama') * 400 : 0));
      break;
    case 'global':
      pickGroup('global_group', (g) => MARKETS.filter((m) => m !== 'KR').reduce((sum, m) => sum + (g.fans.by_country[m] ?? 0), 0), (g) => g.member_ids.length > 1);
      pickGroup('global_solo', (g) => MARKETS.filter((m) => m !== 'KR').reduce((sum, m) => sum + (g.fans.by_country[m] ?? 0), 0), (g) => g.member_ids.length === 1);
      pickGroup('japan_artist', (g) => (g.fans.by_country.JP ?? 0) * (g.jp_debut_week ? 1.4 : 1));
      pickIdol('global_icon', (i) => works(i, 'global') * 1000 + (i.stats.lang_en + i.stats.lang_ja + i.stats.lang_zh) * 10 + fameScore(i));
      pickIdol('best_global_collab', (i) => (works(i, 'collab') ? works(i, 'collab') * 900 + works(i, 'global') * 900 + fameScore(i) : 0));
      break;
    case 'creator':
      pickIdol('best_creator', (i) => (works(i, 'content') ? works(i, 'content') * 900 + i.stats.variety * 20 + fameScore(i) : 0));
      pickIdol('best_model', (i) => (works(i, 'model') + works(i, 'cf') ? (works(i, 'model') + works(i, 'cf')) * 700 + i.stats.visual * 25 + i.stats.fashion * 15 : 0));
      pickIdol('best_cover', (i) => (works(i, 'cover') ? works(i, 'cover') * 800 + i.stats.vocal * 25 : 0));
      pickIdol('charity_award', (i) => (works(i, 'charity') ? works(i, 'charity') * 1000 + fameScore(i) : 0));
      pickGroup('best_content_group', (g) => avg(members(state, g).map((m) => m.stats.variety)) * 8 + g.buzz * 6 + g.fans.core / 2000);
      break;
  }
  state.awards.push(...results);
  if (inv?.status !== 'declined' && inv) {
    // yang hadir hanya yang masuk nominasi (mis. award aktor → hanya idol aktornya, bukan satu grup)
    const att = awardAttendees(state, results, inv);
    inv.attend_groups = att.groups;
    inv.attend_idols = att.idols;
    // hadir di upacara: tampil di karpet merah → fans & mood naik, stamina turun
    for (const gid of att.groups) {
      const g = state.groups[gid];
      if (!g) continue;
      g.fans.general += 8000;
      for (const m of members(state, g)) {
        m.condition.stamina = clamp(m.condition.stamina - 6, 0, 100);
        m.condition.mood = clamp(m.condition.mood + 6, 0, 100);
      }
    }
    for (const id of att.idols) {
      const i = state.idols[id];
      if (i) {
        i.personal_fame += 2000;
        i.condition.stamina = clamp(i.condition.stamina - 6, 0, 100);
        i.condition.mood = clamp(i.condition.mood + 6, 0, 100);
      }
    }
    report.lines.push({ key: 'rep.awardAttend', vars: { ceremony: cer.id } });
  }
  for (const r of results) {
    const g = state.groups[r.winner_group];
    const idol = r.winner_idol ? state.idols[r.winner_idol] : undefined;
    if (g) {
      g.buzz = clamp(g.buzz + 5, 0, 100);
      g.fans.general += 50_000;
    }
    if (idol) idol.personal_fame += 20_000;
    const agencyId = idol?.agency_id ?? g?.agency_id;
    if (agencyId === state.player_agency_id) {
      const daesang = DAESANG.includes(r.category);
      const who = idol ? idol.stage_name : g!.name;
      report.lines.push({ key: 'rep.award', vars: { ceremony: cer.id, category: r.category, group: who } });
      addLog(state, 'log.award', { ceremony: cer.id, category: r.category, group: who });
      player(state).reputation = clamp(player(state).reputation + (daesang ? 8 : 3), 0, 100);
      gainExp(state, daesang ? 300 : 100, report);
      rewardOutfit(state, daesang ? 'grand_award' : 'award', report);
      if (r.category === 'rookie') achieve(state, 'rookie_award', report, 80);
      if (daesang) {
        achieve(state, 'daesang', report, 300);
        if (!state.unlocked_themes.includes('forever')) state.unlocked_themes.push('forever');
      }
    }
  }
  const top = results.find((r) => DAESANG.includes(r.category)) ?? results[0];
  const topName = top ? (top.winner_idol ? state.idols[top.winner_idol]?.stage_name : state.groups[top.winner_group]?.name) : undefined;
  post(state, { kind: 'news', key: 'feed.news.award', vars: { ceremony: cer.id, group: topName ?? '-' }, group_id: top?.winner_group, idol_id: top?.winner_idol, likes: rng.int(5000, 50000) });
  if (weekOfYear === 48) {
    for (const g of Object.values(state.groups)) g.year_points = 0;
    for (const i of Object.values(state.idols)) if (i.year_works) delete i.year_works;
    state.award_stage = {};
  }
}

// ---------- Survival show "Next Debut" (12 episode, gaya acara survival) ----------
/** Musim tahun ganjil = girl group, tahun genap = boy group. */
export function survivalGender(year: number): 'female' | 'male' {
  return year % 2 === 1 ? 'female' : 'male';
}
export const SURVIVAL_EPISODES = 12;
const SB_A = ['NEXT', 'DREAM', 'NEON', 'CROWN', 'PRISM', 'STELLAR', 'FUTURE', 'GOLDEN', 'VELVET', 'RISING', 'NOVA', 'ECHO'];
const SB_B = ['DEBUT', 'STAGE', 'QUEST', 'ROUTE', 'GATE', 'LINE', 'ARENA', 'SIGNAL', 'LADDER', 'ORBIT'];
const SB_COLORS = ['#FF6FA8', '#4FA3FF', '#FFC857', '#5ED6A0', '#8A2BE2', '#FF8C42', '#E0475B', '#2FA8A0', '#B39DDB', '#D4AF37', '#C6FF3D', '#9BE7FF'];
/** Identitas acara survival per musim: nama, warna, dan gaya logo berbeda tiap tahun (unik ±60 musim). */
export function survivalBrand(year: number): { name: string; color: string; logo: number } {
  const y = Math.max(0, year - 1);
  return { name: `${SB_A[(y * 7) % SB_A.length]} ${SB_B[(y * 3) % SB_B.length]}`, color: SB_COLORS[(y * 5) % SB_COLORS.length]!, logo: (y * 3) % 14 };
}
export const SURVIVAL_START_WEEK = 17; // minggu-dalam-tahun episode 1
/** Misi tiap episode (indeks 1–12). */
export const SURVIVAL_MISSIONS: SurvivalMission[] = ['grade', 'grade', 'variety', 'group', 'variety', 'variety', 'position', 'variety', 'variety', 'concept', 'variety', 'variety', 'final'];
/** Episode eliminasi → jumlah yang bertahan (final: 12 girl / 11 boy). */
export const SURVIVAL_CUTS: Record<number, number> = { 4: 35, 8: 20 };
export const SURVIVAL_SUPPORT_COST = [0, 20_000_000, 60_000_000, 150_000_000];
const SUPPORT_BOOST = [1, 1.08, 1.18, 1.3];
export const finalSize = (g: 'female' | 'male') => (g === 'female' ? 12 : 11);
/** Jumlah line-up debut musim ini (beragam 5–12, deterministik per tahun & gender). */
export function lineupSize(state: GameState, year: number, gender: 'female' | 'male'): number {
  const r = rngFor(state, year * 48, `lineup|${gender}`);
  return r.pick([5, 6, 7, 7, 8, 9, 9, 10, 11, 12]);
}

/** Saat pendaftaran survival dibuka (minggu 13): undangan ke agensi bila punya trainee yang sesuai gender musim ini. */
export function rollSurvivalInvite(state: GameState, report: WeekReport): void {
  const { weekOfYear, year } = calendar(state.week);
  if (weekOfYear !== 13 || !hasUnlock(state, 'survival')) return;
  const gender = survivalGender(year);
  const ok = Object.values(state.idols).some((i) => i.agency_id === state.player_agency_id && i.status === 'trainee' && i.gender === gender);
  if (!ok) return;
  state.survival_invite = { year, gender, status: 'pending' };
  report.lines.push({ key: 'rep.survivalInvite', vars: { line: gender === 'female' ? 'girl' : 'boy' } });
}

export function declineSurvivalInvite(state: GameState): void {
  if (!state.survival_invite) throw new GameError('err.notFound');
  state.survival_invite.status = 'declined';
}

export function registerSurvival(state: GameState, idolIds: ID[]): void {
  const { weekOfYear, year } = calendar(state.week);
  if (!hasUnlock(state, 'survival')) throw new GameError('err.locked', { feature: 'survival' });
  if (weekOfYear < 13 || weekOfYear > 16) throw new GameError('err.notRegistration');
  if (idolIds.length > 5) throw new GameError('err.invalid');
  const gender = survivalGender(year);
  for (const id of idolIds) {
    const i = state.idols[id];
    if (!i || i.agency_id !== state.player_agency_id || i.status !== 'trainee' || i.gender !== gender) throw new GameError('err.invalid');
  }
  if (!state.survival || state.survival.year !== year) state.survival = { year, registered: [], contestants: [], round: 0, strategy: 'balanced', gender, episode: 0, support: 0 };
  state.survival.registered = idolIds;
  if (state.survival_invite?.year === year) state.survival_invite.status = idolIds.length ? 'accepted' : 'declined';
}

export function setSurvivalStrategy(state: GameState, strategy: 'balanced' | 'screen_time' | 'skill'): void {
  if (!state.survival) throw new GameError('err.notFound');
  state.survival.strategy = strategy;
}

export function setSurvivalSupport(state: GameState, level: number): void {
  if (!state.survival) throw new GameError('err.notFound');
  if (!Number.isInteger(level) || level < 0 || level > 3) throw new GameError('err.invalid');
  state.survival.support = level;
}

export function gradeOfSkill(v: number): NonNullable<SurvivalContestant['grade']> {
  return v >= 72 ? 'SS' : v >= 63 ? 'S' : v >= 55 ? 'A' : v >= 45 ? 'B' : v >= 35 ? 'C' : v >= 25 ? 'D' : 'F';
}

function startSurvival(state: GameState, report: WeekReport, year: number): void {
  const rng = rngFor(state, state.week, 'survival|start');
  const gender = survivalGender(year);
  const prev = state.survival && state.survival.year === year ? state.survival : null;
  const show: SurvivalShow = { year, registered: prev?.registered ?? [], contestants: [], round: 1, strategy: prev?.strategy ?? 'balanced', gender, episode: 0, support: prev?.support ?? 0, final_size: lineupSize(state, year, gender) };
  const ids = show.registered.filter((id) => state.idols[id]?.status === 'trainee');
  const npcTrainees = Object.values(state.idols).filter((i) => i.status === 'trainee' && i.gender === gender && i.agency_id && i.agency_id !== state.player_agency_id);
  rng.shuffle(npcTrainees);
  for (const i of npcTrainees.slice(0, 50)) ids.push(i.id);
  while (ids.length < 60) {
    const ag = rng.pick(Object.values(state.agencies).filter((a) => !a.is_player && !a.bankrupt && a.tier !== 'overseas' && a.tier !== 'jp' && a.name !== 'Next Debut Project'));
    const i = generateIdol(state, rng, { agencyId: ag.id, quality: ag.reputation / 110, status: 'trainee', gender });
    // sebagian peserta adalah trainee elit (grade S/SS) agar persaingan lebih berat
    if (rng.chance(0.15)) {
      const up = rng.chance(0.35) ? 34 : 24;
      for (const k of ['vocal', 'dance', 'rap', 'stage', 'visual', 'charisma', 'variety'] as const) {
        i.potential[k] = Math.min(100, Math.max(i.potential[k], i.stats[k] + up + 8));
        i.stats[k] = Math.min(i.potential[k], i.stats[k] + up);
      }
    }
    state.idols[i.id] = i;
    ids.push(i.id);
  }
  show.contestants = ids.map((id) => {
    const i = state.idols[id]!;
    return { idol_id: id, agency_id: i.agency_id!, score: 0, eliminated_round: null, rank: 0, votes: 0, grade: gradeOfSkill(skillScore(i)) };
  });
  state.survival = show;
  post(state, { kind: 'news', key: 'feed.news.survivalStart', vars: { n: ids.length, show: survivalBrand(year).name }, likes: rng.int(10000, 90000) });
  if (show.registered.length) report.lines.push({ key: 'rep.survivalStart', vars: { n: ids.length, show: survivalBrand(year).name } });
}

function missionScore(i: Idol, mission: SurvivalMission, rng: ReturnType<typeof rngFor>): number {
  const v = i.stats;
  const base =
    mission === 'grade' ? (v.vocal + v.dance + v.rap) / 3 :
    mission === 'group' ? (v.dance + v.stage + v.vocal) / 3 + 5 * (hasTrait(i, 'natural_leader') ? 1 : 0) :
    mission === 'position' ? Math.max(v.vocal, v.dance, v.rap) :
    mission === 'concept' ? (v.stage + v.charisma + v.visual) / 3 :
    mission === 'final' ? (v.vocal + v.dance + v.stage + v.charisma) / 4 :
    v.variety * 0.7 + v.visual * 0.3;
  return clamp(Math.round(base + rng.int(-12, 12)), 0, 100);
}

function logSurvival(state: GameState, c: SurvivalContestant, year: number, result: 'debut' | 'out', episode: number): void {
  const i = state.idols[c.idol_id];
  if (i) (i.survival_history ??= []).push({ year, show: survivalBrand(year).name, rank: c.rank, result, episode });
}
const GRADE_MULT = { SS: 1.3, S: 1.22, A: 1.15, B: 1.07, C: 1, D: 0.94, F: 0.88 } as const;
export function runSurvival(state: GameState, report: WeekReport): void {
  const { weekOfYear, year } = calendar(state.week);
  const ep = weekOfYear - SURVIVAL_START_WEEK + 1;
  if (ep < 1 || ep > SURVIVAL_EPISODES) return;
  // acara tetap tayang setiap tahun sebagai bagian dunia industri
  if (ep === 1 && (!state.survival || state.survival.year !== year || !state.survival.contestants.length)) startSurvival(state, report, year);
  const s = state.survival;
  if (!s || s.year !== year || !s.contestants.length || (s.episode ?? 0) >= ep) return;
  s.episode = ep;
  const gender = s.gender ?? survivalGender(year);
  const mission = SURVIVAL_MISSIONS[ep]!;
  const rng = rngFor(state, state.week, `survival|ep${ep}`);
  const alive = s.contestants.filter((c) => c.eliminated_round === null);
  const support = s.support ?? 0;
  // biaya dukungan promosi pemain
  const mineAlive = alive.filter((c) => c.agency_id === state.player_agency_id);
  if (support > 0 && mineAlive.length) addMoney(state, state.player_agency_id, -SURVIVAL_SUPPORT_COST[support]!, 'promo');
  const hype = 40_000 * (1 + ep * 0.35); // penonton tumbuh tiap episode
  let mvp: SurvivalContestant | undefined;
  for (const c of alive) {
    const i = state.idols[c.idol_id];
    if (!i) continue;
    c.prev_rank = c.rank || undefined;
    const mine = c.agency_id === state.player_agency_id;
    const strat = mine ? s.strategy : 'balanced';
    const m = missionScore(i, mission, rng);
    c.mission = m;
    const screen = i.stats.variety * 0.5 + (hasTrait(i, 'cheerful') || hasTrait(i, 'moodmaker') ? 15 : 0) + (hasTrait(i, 'introvert') ? -8 : 0) + (strat === 'screen_time' ? 15 : 0);
    const appeal = i.stats.visual * 0.5 + i.stats.charisma * 0.5;
    const agencyPull = (state.agencies[c.agency_id]?.reputation ?? 30) * 0.4;
    const skillW = strat === 'skill' ? 0.5 : 0.35;
    const raw = m * skillW + screen * 0.25 + appeal * 0.25 + agencyPull * 0.15 + rng.range(-5, 5);
    // posisi teratas mendapat sorotan lebih (center effect)
    const center = c.rank === 1 ? 1.1 : c.rank > 0 && c.rank <= 11 ? 1.04 : 1;
    const gain = Math.max(0, raw) * hype * 0.01 * center * (mine ? SUPPORT_BOOST[support]! : 1);
    c.votes = Math.round((c.votes ?? 0) + gain);
    c.score = Math.round(raw * 10) / 10;
    if (!mvp || m > (mvp.mission ?? 0)) mvp = c;
    i.personal_fame += Math.round(gain * 0.05);
    i.stats.stage = Math.min(i.potential.stage, i.stats.stage + 0.6);
    if (mission === 'variety') i.stats.variety = Math.min(i.potential.variety, i.stats.variety + 0.6);
    i.condition.stress = clamp(i.condition.stress + stressGain(i, 4), 0, 100);
  }
  // benefit misi: pemenang misi mendapat suara bonus
  if (mvp && mission !== 'variety') mvp.votes = Math.round((mvp.votes ?? 0) * 1.08 + hype * 0.2);
  // peringkat = suara × skill saat ini × grade evaluasi (level), bukan suara saja
  for (const c of alive) {
    const i = state.idols[c.idol_id];
    c.points = Math.round((c.votes ?? 0) * (0.6 + 0.4 * (i ? skillScore(i) : 0) / 100) * GRADE_MULT[c.grade ?? 'C']);
  }
  alive.sort((a, b) => (b.points ?? 0) - (a.points ?? 0));
  alive.forEach((c, k) => (c.rank = k + 1));
  const keep = ep === SURVIVAL_EPISODES ? (s.final_size ?? finalSize(gender)) : SURVIVAL_CUTS[ep];
  if (keep !== undefined) {
    for (const c of alive.slice(keep)) {
      c.eliminated_round = s.round;
      c.out_episode = ep;
      logSurvival(state, c, year, 'out', ep);
    }
    for (const c of mineAlive) report.lines.push({ key: c.rank <= keep ? 'rep.survivalPass' : 'rep.survivalOut', vars: { name: idolTag(state, state.idols[c.idol_id]!), rank: c.rank, round: ep } });
    if (mineAlive.length) state.survival_popup = { episode: ep, cut: keep };
    s.round++;
  } else for (const c of mineAlive) report.lines.push({ key: 'rep.survivalRank', vars: { name: idolTag(state, state.idols[c.idol_id]!), rank: c.rank, ep, show: survivalBrand(year).name } });
  s.last = { episode: ep, mission, mvp: mvp?.idol_id, cut: keep };
  if (ep === SURVIVAL_EPISODES) for (const c of alive.slice(0, keep!)) logSurvival(state, c, year, 'debut', ep);
  if (ep === SURVIVAL_EPISODES) formProjectGroup(state, alive.slice(0, keep!).map((c) => c.idol_id), report);
}

const PN_HEAD = ['AE', 'LU', 'ZE', 'VY', 'KAI', 'NO', 'IRA', 'SOL', 'XE', 'MI', 'RHY', 'ELL', 'OR', 'TE', 'QUIN', 'YU', 'DA', 'SE', 'HYU', 'ORI'];
const PN_TAIL = ['RA', 'ON', 'IS', 'IX', 'NA', 'VE', 'LIA', 'RIS', 'NOVA', 'TH', 'KA', 'ZEN', 'LUX', 'VIA', 'RIN', 'MO', 'SIA', 'TEN', 'RO', 'XY'];
const PN_WORD = ['ORBIT', 'PRISM', 'HALO', 'ECHO', 'COMET', 'VERSE', 'BLOOM', 'PULSE', 'CROWN', 'NOVA', 'AURA', 'LYRIC', 'DRIFT', 'GLOW', 'SPARK', 'TIDE', 'ZERO', 'APEX', 'MUSE', 'ARC'];
/** Nama grup proyek kreatif (gabungan suku kata, kata + angka line-up, simbol), unik. */
function projectName(state: GameState, year: number, size: number): string {
  const used = new Set(Object.values(state.groups).map((g) => g.name));
  const r = rngFor(state, year * 48 + 12, 'project-name');
  const make = () => {
    const syl = r.pick(PN_HEAD) + r.pick(PN_TAIL);
    const word = r.pick(PN_WORD);
    return r.pick([
      syl, `${syl}${size}`, `${word}${size}`, `${word}:${r.pick(PN_TAIL)}`, `${syl}-${size}`, `${r.pick(PN_HEAD)}:${word}`,
      `X${size}${r.pick(PN_TAIL)}`, `${word} ${r.pick(['NINE', 'SEVEN', 'ZERO', 'ONE', 'X'])}`, `${syl}.`, `${size}${word}`,
    ]).slice(0, 12);
  };
  for (let k = 0; k < 20; k++) {
    const n = make();
    if (!used.has(n)) return n;
  }
  return `NEXT:${year}`;
}

export function formProjectGroup(state: GameState, ids: ID[], report: WeekReport): void {
  const { year } = calendar(state.week);
  let host = Object.values(state.agencies).find((a) => a.name === 'Next Debut Project');
  if (!host) {
    const id = uid(state, 'a');
    host = { ...Object.values(state.agencies).find((a) => a.tier === 'mid')!, id, name: 'Next Debut Project', tier: 'mid', money: 5e9, relation: 30, trainee_target: 0 };
    state.agencies[id] = host;
  }
  const shares: Record<ID, number> = {};
  for (const id of ids) {
    const ag = state.idols[id]!.agency_id!;
    shares[ag] = (shares[ag] ?? 0) + 1 / ids.length;
  }
  const gid = uid(state, 'g');
  const fans = emptyFans();
  fans.core = 150_000;
  fans.casual = 600_000;
  fans.general = 3_000_000;
  for (const m of MARKETS) fans.by_country[m] = m === 'KR' ? 500_000 : 50_000;
  const g: Group = {
    id: gid, agency_id: host.id, name: projectName(state, year, ids.length), type: 'project', member_ids: ids, fandom_name: 'Nexters', official_colors: ['#FFC857'],
    identity_concept: 'Fresh', logo_style: 0, lightstick: 'star', debut_week: state.week + 2, status: 'predebut', fans, buzz: 70, trophies: 0,
    release_ids: [], positions: {}, relations: {}, last_release_week: null, rival_ids: [], contract_end_week: state.week + 96, project_shares: shares,
    year_points: 0, rookie_year: year,
  };
  state.groups[gid] = g;
  for (const id of ids) state.idols[id]!.group_ids.push(gid);
  autoPositions(state, g);
  state.survival!.project_group_id = gid;
  const mine = ids.filter((id) => state.idols[id]!.agency_id === state.player_agency_id).length;
  report.lines.push({ key: 'rep.projectGroup', vars: { group: g.name, mine }, group_id: g.id });
  if (mine) {
    achieve(state, 'survival_debut', report, 120);
    rewardOutfit(state, 'season', report);
    // trainee kita masuk line-up → pemain memilih: kelola grup ini atau tidak (+ lama kontrak)
    state.survival_deal = { group_id: gid, year, status: 'pending' };
  }
  post(state, { kind: 'news', key: 'feed.news.projectGroup', vars: { group: g.name, show: survivalBrand(year).name }, group_id: gid, likes: 120000 });
}

/** Trainee yang sedang ikut survival (belum tereliminasi) atau sedang debut di grup proyek survival: tidak bisa masuk grup lain. */
export function survivalBusy(state: GameState, i: Idol): boolean {
  if (i.group_ids.some((gid) => state.groups[gid]?.type === 'project' && state.groups[gid]?.status !== 'disbanded')) return true;
  const sv = state.survival;
  if (!sv || sv.project_group_id || !sv.registered.includes(i.id)) return false;
  const c = sv.contestants.find((x) => x.idol_id === i.id);
  return !c || c.eliminated_round === null;
}

export const PROJECT_YEARS = [1, 2, 3, 5] as const;
export const PROJECT_SIGN_FEE = 30_000_000;

/** Kelola sendiri grup proyek: identitas grup buatan pemain + lama kontrak; anggota agensi lain dipinjamkan. */
export function manageProjectGroup(state: GameState, input: { group_id: ID; years: number; name: string; fandom_name: string; colors: string[]; concept: Group['identity_concept']; logo_style: number; lightstick: Group['lightstick'] }): void {
  const d = state.survival_deal;
  const g = state.groups[input.group_id];
  if (!d || d.status !== 'pending' || d.group_id !== input.group_id || !g) throw new GameError('err.notFound');
  if (!(PROJECT_YEARS as readonly number[]).includes(input.years)) throw new GameError('err.invalid');
  const name = input.name.trim().slice(0, 24);
  if (!name) throw new GameError('err.name');
  if (Object.values(state.groups).some((x) => x.id !== g.id && x.name.toLowerCase() === name.toLowerCase() && x.status !== 'disbanded')) throw new GameError('err.nameTaken');
  g.agency_id = state.player_agency_id;
  g.name = name;
  g.fandom_name = input.fandom_name.trim().slice(0, 24) || `${name}ies`;
  g.official_colors = input.colors.slice(0, 2);
  g.identity_concept = input.concept;
  g.logo_style = input.logo_style;
  g.lightstick = input.lightstick;
  g.contract_end_week = state.week + input.years * 48;
  for (const id of g.member_ids) {
    const i = state.idols[id];
    if (i && i.agency_id && i.agency_id !== state.player_agency_id) {
      i.loan_from = i.agency_id;
      i.agency_id = state.player_agency_id;
    }
  }
  d.status = 'managed';
  d.years = input.years;
  // grup proyek yang baru dikelola langsung jadi grup fokus (menggantikan fokus terlama)
  const prev = focusGroupIds(state).filter((x) => x !== g.id);
  state.focus_groups = [...prev.slice(-(FOCUS_MAX - 1)), g.id];
  addLog(state, 'log.projectManaged', { group: g.name, years: input.years });
}

/** Tidak mengelola: grup tetap dikelola penyelenggara, pemain hanya memilih lama kontrak. */
export function externalProjectGroup(state: GameState, groupId: ID, years: number): void {
  const d = state.survival_deal;
  const g = state.groups[groupId];
  if (!d || d.status !== 'pending' || d.group_id !== groupId || !g) throw new GameError('err.notFound');
  if (!(PROJECT_YEARS as readonly number[]).includes(years)) throw new GameError('err.invalid');
  g.contract_end_week = state.week + years * 48;
  d.status = 'external';
  d.years = years;
}

/** Setelah kontrak grup proyek habis: tawarkan kontrak trainee ke anggota dari agensi lain. */
export function signProjectMember(state: GameState, idolId: ID): void {
  const o = state.project_end_offer;
  const i = state.idols[idolId];
  if (!o || !o.idol_ids.includes(idolId) || !i) throw new GameError('err.notFound');
  const a = player(state);
  if (a.money < PROJECT_SIGN_FEE) throw new GameError('err.money');
  addMoney(state, a.id, -PROJECT_SIGN_FEE, 'recruit');
  i.agency_id = a.id;
  delete i.loan_from;
  i.status = 'trainee';
  i.contract = { type: 'trainee', start_week: state.week, length_weeks: 7 * 48, agency_share: balance.contract.agency_share, debt: 0, salary: 0 };
  o.idol_ids = o.idol_ids.filter((x) => x !== idolId);
  if (!o.idol_ids.length) state.project_end_offer = null;
  addLog(state, 'log.projectSigned', { name: idolTag(state, i) });
}

export function closeProjectOffer(state: GameState): void {
  state.project_end_offer = null;
}

/** Kontrak grup proyek habis: grup bubar; trainee kita kembali berstatus trainee, anggota pinjaman kembali ke agensinya. */
export function expireProjectGroups(state: GameState): void {
  for (const g of Object.values(state.groups))
    if (g.type === 'project' && g.status !== 'disbanded' && g.contract_end_week !== null && state.week >= g.contract_end_week) {
      g.status = 'disbanded';
      const managed = g.agency_id === state.player_agency_id;
      const offer: ID[] = [];
      for (const id of g.member_ids) {
        const i = state.idols[id];
        if (!i) continue;
        i.group_ids = i.group_ids.filter((x) => x !== g.id);
        if (i.loan_from) {
          i.agency_id = i.loan_from;
          delete i.loan_from;
          if (managed) offer.push(i.id);
        }
        // anggota milik pemain yang tak punya grup lain kembali menjadi trainee
        if (i.agency_id === state.player_agency_id && !i.group_ids.some((x) => state.groups[x]?.status !== 'disbanded')) i.status = 'trainee';
      }
      if (managed && offer.length) state.project_end_offer = { group_id: g.id, group_name: g.name, idol_ids: offer };
      const ours = g.member_ids.map((id) => state.idols[id]).filter((i) => i && i.agency_id === state.player_agency_id);
      if (managed || ours.length) pushNews(state, { kind: 'project_end', vars: { name: g.name, names: ours.map((i) => i!.stage_name).join(', '), managed: managed ? 1 : 0 }, group_id: g.id });
      addLog(state, 'log.projectEnd', { group: g.name });
    }
  void gainExp;
}
