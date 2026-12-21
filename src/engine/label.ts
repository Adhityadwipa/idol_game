// Kehendak agensi di label: menerima/menolak ajakan, dan mengajukan permintaan sendiri ke pemain.
import { collabDefs } from '@/data/catalog';
import { acceptCollabOffer, busyGroup } from './collab';
import { addLog, addMoney, balance, clamp, player, rngFor } from './core';
import { investable, valuation } from './holdings';
import { groupFans, skillScore } from './idol';
import { hasUnlock } from './levels';
import { publish } from './news';
import { GameError, signingFee } from './recruit';
import { labelGroups, planTour, tourAllowed, tourCost, tourForecast, venuesIn, type TourInput } from './stage';
import type { CollabType, GameState, ID, VenueId, Week, WeekReport } from './types';

export const LABEL_REQUESTS = ['concert', 'collab', 'fund', 'trainee', 'leave'] as const;
export interface LabelRequest {
  id: ID;
  agency_id: ID;
  kind: (typeof LABEL_REQUESTS)[number];
  created: Week;
  expires: Week;
  /** Biaya bagi pemain bila disetujui. */
  amount: number;
  my_group?: ID;
  their_group?: ID;
  venue?: VenueId;
  collab_type?: CollabType;
  idol_id?: ID;
}
const cfg = () => balance.label;
const majority = (state: GameState, id: ID) => (state.holdings?.[id] ?? 0) >= 0.51;
const bump = (state: GameState, id: ID, d: number) => { const a = state.agencies[id]; if (a) a.relation = clamp(a.relation + d, -100, 100); };

/** Peluang agensi mau bergabung ke label: relasi, saham kita, dan reputasi kita dibanding mereka. */
export function joinChance(state: GameState, id: ID): number {
  const a = state.agencies[id];
  if (!a) return 0;
  if (majority(state, id)) return 1;
  return clamp(0.2 + a.relation / 100 + (state.holdings?.[id] ?? 0) * 0.9 + (player(state).reputation - a.reputation) / 200, 0.03, 0.95);
}
/** Peluang anggota label setuju ikut konser label. */
export function concertChance(state: GameState, id: ID): number {
  const a = state.agencies[id];
  if (!a) return 0;
  return clamp(0.45 + a.relation / 120 + (state.holdings?.[id] ?? 0) * 0.6, 0.05, 0.95);
}
export const inviteBlocked = (state: GameState, id: ID): number => Math.max(0, (state.label?.blocks?.[id] ?? 0) - state.week);

/** Ajak agensi lain ke label; mereka bebas menolak. Mengembalikan true bila diterima. */
export function inviteToLabel(state: GameState, id: ID): boolean {
  const l = state.label;
  const a = state.agencies[id];
  if (!l || !a || !investable(state).includes(a) || l.members.includes(id)) throw new GameError('err.notFound');
  if (inviteBlocked(state, id)) throw new GameError('err.lab.wait', { n: inviteBlocked(state, id) });
  if (!rngFor(state, state.week, `label-invite|${id}`).chance(joinChance(state, id))) {
    (l.blocks ??= {})[id] = state.week + cfg().refuse_weeks;
    bump(state, id, -2);
    addLog(state, 'log.lab.refuse', { agency: a.name });
    return false;
  }
  l.members.push(id);
  bump(state, id, 5);
  addLog(state, 'log.lab.join', { agency: a.name, label: l.name });
  publish(state, 'labelJoin', { vars: { agency: a.name, label: l.name }, views: 20000 });
  return true;
}

/** Minta anggota label ikut konser label; jawabannya berlaku beberapa minggu. */
export function askConcert(state: GameState, id: ID): boolean {
  const l = state.label;
  if (!l?.members.includes(id)) throw new GameError('err.notFound');
  const cur = l.replies?.[id];
  if (cur && cur.until > state.week) throw new GameError('err.lab.wait', { n: cur.until - state.week });
  const ok = rngFor(state, state.week, `label-ask|${id}`).chance(concertChance(state, id));
  (l.replies ??= {})[id] = { ok, until: state.week + cfg().refuse_weeks };
  return ok;
}

function leave(state: GameState, id: ID, report?: WeekReport): void {
  const l = state.label!;
  const a = state.agencies[id]!;
  l.members = l.members.filter((x) => x !== id);
  (l.blocks ??= {})[id] = state.week + cfg().refuse_weeks * 2;
  delete l.replies?.[id];
  state.label_requests = (state.label_requests ?? []).filter((r) => r.agency_id !== id);
  bump(state, id, -5);
  addLog(state, 'log.lab.leave', { agency: a.name, label: l.name });
  report?.lines.push({ key: 'rep.lab.leave', vars: { agency: a.name, label: l.name } });
  publish(state, 'labelLeave', { vars: { agency: a.name, label: l.name }, views: 40000 });
}

const tourOf = (r: LabelRequest): TourInput => ({ kind: 'label', group_ids: [r.my_group!, r.their_group!], stops: [{ market: 'KR', venue: r.venue! }], ticket_mult: 1, idol_share: balance.concert.idol_share_default, cost_share: cfg().concert_cost_share });

function makeRequest(state: GameState, id: ID): LabelRequest | null {
  const a = state.agencies[id]!;
  const rng = rngFor(state, state.week, `label-req|${id}`);
  const base = { id: `lr${state.week}_${id}`, agency_id: id, created: state.week, expires: state.week + cfg().request_weeks, amount: 0 };
  const round = (v: number) => Math.round(v / 1e6) * 1e6;
  if (a.relation < 0 && !majority(state, id) && rng.chance(0.3 - a.relation / 100)) return { ...base, kind: 'leave', amount: round(clamp(valuation(state, id) * 0.02, 3e7, 1e9)) };
  const mine = Object.values(state.groups).filter((g) => g.agency_id === state.player_agency_id && g.status === 'active' && g.release_ids.length > 0).sort((x, y) => groupFans(y) - groupFans(x));
  const theirs = labelGroups(state).filter((g) => g.agency_id === id);
  for (const kind of rng.shuffle(['concert', 'collab', 'fund', 'trainee'] as const)) {
    if (kind === 'fund') return { ...base, kind, amount: round(clamp(valuation(state, id) * 0.03, 2e7, 5e8)) };
    if (kind === 'trainee') {
      const t = Object.values(state.idols).filter((i) => i.agency_id === id && i.status === 'trainee').sort((x, y) => skillScore(y) - skillScore(x))[0];
      if (t) return { ...base, kind, idol_id: t.id, amount: round(signingFee(t.stats) * 1.5) };
      continue;
    }
    if (!mine.length || !theirs.length) continue;
    if (kind === 'collab') {
      const free = mine.find((g) => !busyGroup(state, g.id));
      const types = collabDefs().filter((d) => !d.overseas && hasUnlock(state, d.unlock));
      if (free && types.length) return { ...base, kind, my_group: free.id, their_group: rng.pick(theirs.slice(0, 3)).id, collab_type: rng.pick(types).id };
      continue;
    }
    for (const venue of venuesIn('KR').reverse()) {
      const r: LabelRequest = { ...base, kind, my_group: mine[0]!.id, their_group: theirs[0]!.id, venue };
      const input = tourOf(r);
      const cost = tourCost(input);
      if (tourAllowed(state, input, true) || cost > player(state).money * 0.5) continue;
      const f = tourForecast(state, input);
      if (f.stops[0]!.fill >= 0.5 && f.agency > cost) return { ...r, amount: cost };
    }
  }
  return null;
}

/** Mingguan: tenggat permintaan, lalu mungkin satu permintaan baru dari anggota label. */
export function runLabel(state: GameState, report: WeekReport): void {
  const l = state.label;
  if (!l) return;
  for (const r of (state.label_requests ?? []).filter((x) => x.expires <= state.week)) {
    if (r.kind === 'leave') leave(state, r.agency_id, report);
    else bump(state, r.agency_id, -2);
  }
  state.label_requests = (state.label_requests ?? []).filter((r) => r.expires > state.week && l.members.includes(r.agency_id));
  const rng = rngFor(state, state.week, 'label');
  if (state.label_requests.length >= 2 || !rng.chance(cfg().request_chance)) return;
  const pool = l.members.filter((id) => state.agencies[id] && !state.agencies[id]!.bankrupt && !state.label_requests!.some((r) => r.agency_id === id));
  if (!pool.length) return;
  const r = makeRequest(state, rng.pick(pool));
  if (r) state.label_requests.push(r);
}

export function answerLabel(state: GameState, requestId: ID, accept: boolean): void {
  const r = (state.label_requests ?? []).find((x) => x.id === requestId);
  if (!r || !state.label) throw new GameError('err.notFound');
  const me = player(state);
  state.label_requests = state.label_requests!.filter((x) => x !== r);
  if (!accept) {
    if (r.kind === 'leave') leave(state, r.agency_id);
    else bump(state, r.agency_id, -4);
    return;
  }
  if (me.money < r.amount) throw new GameError('err.money');
  if (r.kind === 'concert') {
    (state.label.replies ??= {})[r.agency_id] = { ok: true, until: state.week + cfg().refuse_weeks };
    planTour(state, tourOf(r));
  } else if (r.kind === 'collab') {
    const offer = { id: `co_${r.id}`, type: r.collab_type!, their_group: r.their_group!, my_group: r.my_group!, profit_split: 0.6, expires: state.week + 1 };
    (state.collab_offers ??= []).push(offer);
    acceptCollabOffer(state, offer.id);
  } else {
    if (r.kind === 'trainee') {
      const i = state.idols[r.idol_id!];
      if (!i || i.agency_id !== r.agency_id || i.status !== 'trainee') throw new GameError('err.notFound');
      i.agency_id = me.id;
      i.joined_week = state.week;
      i.contract = { type: 'trainee', start_week: state.week, length_weeks: balance.contract.length_weeks, agency_share: 1, debt: 0, salary: 0 };
    }
    addMoney(state, me.id, -r.amount, 'invest');
    addMoney(state, r.agency_id, r.amount, 'invest');
  }
  bump(state, r.agency_id, r.kind === 'leave' ? 25 : r.kind === 'fund' ? 12 : 6);
}
