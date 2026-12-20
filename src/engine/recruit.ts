// Rekrutmen tanpa gacha (SPEC §6.1): kandidat diketahui sebelum dikontrak, potensi berupa rentang.
import { addLog, addMoney, balance, player, rngFor } from './core';
import { generateIdol, type Profile, idolTag } from './idol';
import type { GameState, ID, Market } from './types';

export type RecruitChannel = 'open_audition' | 'street_casting' | 'sns_cover' | 'global_audition' | 'transfer';

const PROFILE: Record<RecruitChannel, Profile[]> = {
  open_audition: ['balanced', 'vocal', 'dance', 'rap', 'visual'],
  street_casting: ['visual'],
  sns_cover: ['vocal', 'dance'],
  global_audition: ['global', 'balanced', 'dance'],
  transfer: ['trained'],
};

export class GameError extends Error {
  constructor(
    readonly key: string,
    readonly vars: Record<string, string | number> = {},
  ) {
    super(key);
  }
}

export function recruit(state: GameState, channel: RecruitChannel, city = 'Seoul', gender?: 'female' | 'male', nations?: Market[]): ID[] {
  const cfg = balance.recruit[channel];
  const a = player(state);
  if (a.money < cfg.cost) throw new GameError('err.money');
  const capacity = traineeCapacity(state);
  const roster = Object.values(state.idols).filter((i) => i.agency_id === a.id && (i.status === 'trainee' || i.status === 'active')).length;
  if (roster >= capacity) throw new GameError('err.capacity', { capacity });
  const attempt = state.candidates.length + state.counters.uid;
  const rng = rngFor(state, state.week, `recruit|${channel}|${city}|${attempt}|${gender ?? 'any'}${nations ? `|${nations.join(',')}` : ''}`);
  addMoney(state, a.id, -cfg.cost, 'recruit');
  // kandidat lama dari kanal yang sama hilang
  const n = rng.int(cfg.min, cfg.max);
  const ids: ID[] = [];
  const quality = 0.15 + a.reputation / 200 + (channel === 'global_audition' ? 0.1 : 0) + (channel === 'transfer' ? 0.35 : 0);
  for (let k = 0; k < n; k++) {
    const nationality: Market | undefined = nations?.length ? rng.pick(nations) : channel === 'global_audition' ? rng.pick(['JP', 'CN', 'SEA', 'US', 'EU'] as const) : channel === 'transfer' ? undefined : 'KR';
    const idol = generateIdol(state, rng, { quality: quality + rng.range(-0.1, 0.15), profile: rng.pick(PROFILE[channel]), nationality, gender });
    if (channel === 'street_casting') idol.stats.visual = Math.min(idol.potential.visual, idol.stats.visual + 20);
    if (channel === 'transfer') {
      for (const s of ['vocal', 'dance', 'rap', 'stage'] as const) idol.stats[s] = Math.min(idol.potential[s], idol.stats[s] + 20);
    }
    idol.visual_base = idol.stats.visual;
    (idol as { expires?: number }).expires = state.week + balance.recruit.candidate_expiry_weeks;
    state.idols[idol.id] = idol;
    state.candidates.push(idol.id);
    ids.push(idol.id);
  }
  addLog(state, 'log.recruit', { n, channel });
  return ids;
}

export function traineeCapacity(state: GameState): number {
  return [10, 20, 35, 50, 80, 120, 150, 180, 220, 260, 300][player(state).facilities.building] ?? 10;
}

export function signCandidate(state: GameState, idolId: ID): void {
  const idol = state.idols[idolId];
  if (!idol || !state.candidates.includes(idolId)) throw new GameError('err.notFound');
  const a = player(state);
  const fee = signingFee(idol.stats);
  if (a.money < fee) throw new GameError('err.money');
  addMoney(state, a.id, -fee, 'recruit');
  idol.agency_id = a.id;
  idol.status = 'trainee';
  idol.joined_week = state.week;
  idol.contract = { type: 'trainee', start_week: state.week, length_weeks: balance.contract.length_weeks, agency_share: 1, debt: 0, salary: 0 };
  state.candidates = state.candidates.filter((c) => c !== idolId);
  addLog(state, 'log.sign', { name: idolTag(state, idol) });
}

export function signingFee(stats: { vocal: number; dance: number; rap: number; stage: number }): number {
  const s = (stats.vocal + stats.dance + stats.rap + stats.stage) / 4;
  return Math.round((1_000_000 + s * s * 4_000) / 100_000) * 100_000;
}

export function dropCandidate(state: GameState, idolId: ID): void {
  state.candidates = state.candidates.filter((c) => c !== idolId);
  delete state.idols[idolId];
}

/** Kandidat kedaluwarsa (agensi lain merekrut mereka). */
export function expireCandidates(state: GameState): void {
  for (const id of [...state.candidates]) {
    const i = state.idols[id] as (typeof state.idols)[string] & { expires?: number };
    if (!i || (i.expires ?? 0) <= state.week) dropCandidate(state, id);
  }
}

export type AuditionScope = 'regional' | 'national' | 'global';
export type Audition = { scope: AuditionScope; country: Market; budget: number; age: [number, number]; gender?: 'female' | 'male'; start_week: number; end_week: number };

/** Audisi agensi: bayar budget di depan, kandidat muncul saat selesai (pop-up). */
export function startAudition(state: GameState, o: Omit<Audition, 'start_week' | 'end_week'> & { weeks: number }): void {
  const cfg = balance.recruit.audition;
  const a = player(state);
  if (state.audition) throw new GameError('err.auditionRunning');
  if (o.budget < cfg[o.scope].min_budget || o.age[0] > o.age[1]) throw new GameError('err.invalid');
  if (a.money < o.budget) throw new GameError('err.money');
  addMoney(state, a.id, -o.budget, 'recruit');
  const weeks = Math.max(1, Math.min(cfg.max_weeks, o.weeks));
  state.audition = { scope: o.scope, country: o.scope === 'regional' ? 'KR' : o.country, budget: o.budget, age: o.age, ...(o.gender ? { gender: o.gender } : {}), start_week: state.week, end_week: state.week + weeks };
}

/** Jumlah & kualitas kandidat: budget (log) dan durasi menaikkan keduanya. */
export function auditionYield(au: Audition, reputation: number): { n: number; quality: number } {
  const cfg = balance.recruit.audition;
  const b = Math.log2(au.budget / cfg[au.scope].min_budget);
  const weeks = au.end_week - au.start_week;
  return {
    n: Math.min(cfg.max_candidates, cfg[au.scope].base + weeks + Math.floor(b * 2)),
    quality: 0.15 + reputation / 200 + Math.min(0.2, b * 0.05) + weeks * 0.01 + (au.scope === 'global' ? 0.05 : 0),
  };
}

export function finishAudition(state: GameState): void {
  const au = state.audition;
  if (!au || state.week < au.end_week) return;
  const rng = rngFor(state, state.week, `audition|${au.start_week}`);
  const { n, quality } = auditionYield(au, player(state).reputation);
  const ids: ID[] = [];
  for (let k = 0; k < n; k++) {
    const nationality: Market = au.scope === 'global' ? rng.pick(['KR', 'JP', 'CN', 'SEA', 'US', 'EU'] as const) : au.country;
    const idol = generateIdol(state, rng, { quality: quality + rng.range(-0.1, 0.15), profile: rng.pick(PROFILE.open_audition), nationality, gender: au.gender, ageRange: au.age });
    (idol as { expires?: number }).expires = state.week + balance.recruit.candidate_expiry_weeks;
    state.idols[idol.id] = idol;
    state.candidates.push(idol.id);
    ids.push(idol.id);
  }
  state.audition = null;
  state.audition_result = ids;
  addLog(state, 'log.recruit', { n, channel: 'audition' });
}
