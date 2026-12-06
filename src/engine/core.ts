// Utilitas inti engine: RNG deterministik, waktu, id, balance.
import balanceJson from '@config/balance.json';
import { hashString } from '@/sprites/color';
import type { GameState, ID, Week } from './types';

export const balance = balanceJson;
export type Balance = typeof balanceJson;

/** RNG deterministik (mulberry32). */
export interface Rng {
  (): number;
  int(min: number, max: number): number;
  pick<T>(arr: readonly T[]): T;
  chance(p: number): boolean;
  range(min: number, max: number): number;
  shuffle<T>(arr: T[]): T[];
  normal(mean: number, sd: number): number;
}

export function makeRng(seed: number): Rng {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const r = next as Rng;
  r.int = (min, max) => Math.floor(next() * (max - min + 1)) + min;
  r.pick = (arr) => arr[Math.floor(next() * arr.length)]!;
  r.chance = (p) => next() < p;
  r.range = (min, max) => min + next() * (max - min);
  r.shuffle = (arr) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [arr[i], arr[j]] = [arr[j]!, arr[i]!];
    }
    return arr;
  };
  r.normal = (mean, sd) => {
    const u = Math.max(1e-9, next());
    const v = next();
    return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  return r;
}

/** RNG per minggu & domain = hash(seed, week, domain) (SPEC §4.4). */
export function rngFor(state: Pick<GameState, 'seed'>, week: Week, domain: string): Rng {
  return makeRng(hashString(`${state.seed}|${week}|${domain}`));
}

export const WEEKS_PER_MONTH = 4;
export const WEEKS_PER_YEAR = 48;

export function calendar(week: Week) {
  const w = week - 1;
  return {
    year: Math.floor(w / WEEKS_PER_YEAR) + 1,
    month: Math.floor((w % WEEKS_PER_YEAR) / WEEKS_PER_MONTH) + 1,
    weekOfMonth: (w % WEEKS_PER_MONTH) + 1,
    weekOfYear: (w % WEEKS_PER_YEAR) + 1,
  };
}

export function uid(state: GameState, prefix: string): ID {
  state.counters.uid += 1;
  return `${prefix}${state.counters.uid.toString(36)}`;
}

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const round = (v: number) => Math.round(v);
export const avg = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
export const sum = (a: number[]) => a.reduce((s, x) => s + x, 0);

export function addLog(state: GameState, key: string, vars: Record<string, string | number> = {}): void {
  state.log.unshift({ week: state.week, key, vars });
  if (state.log.length > 200) state.log.length = 200;
}

export function addMoney(state: GameState, agencyId: ID, amount: number, category: string): void {
  const a = state.agencies[agencyId];
  if (!a) return;
  // pemain: pemasukan dipangkas agar uang tidak terlalu mudah (pinjaman dikecualikan)
  if (a.is_player && amount > 0 && category !== 'loan') amount *= balance.economy.player_income_mult;
  a.money += Math.round(amount);
  if (a.is_player) {
    const bucket = amount >= 0 ? state.month_income : state.month_expense;
    bucket[category] = (bucket[category] ?? 0) + Math.abs(Math.round(amount));
  }
}

export function player(state: GameState) {
  return state.agencies[state.player_agency_id]!;
}
