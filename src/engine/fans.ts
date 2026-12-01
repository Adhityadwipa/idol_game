// Lapisan fans (SPEC §10.1).
import type { FanBase, Market } from './types';
import { MARKETS } from './types';

export function emptyFans(): FanBase {
  return {
    general: 0,
    casual: 0,
    core: 0,
    by_member: {},
    by_country: Object.fromEntries(MARKETS.map((m) => [m, 0])) as Record<Market, number>,
    loyalty: 60,
    mood: 60,
  };
}

export function totalFans(f: FanBase): number {
  return Math.round(f.casual + f.core);
}

/** Tambah fans ke lapisan tertentu dan sebarkan ke negara. */
export function addFans(f: FanBase, layer: 'general' | 'casual' | 'core', n: number, market: Market = 'KR'): void {
  f[layer] = Math.max(0, f[layer] + n);
  if (layer !== 'general') f.by_country[market] = Math.max(0, (f.by_country[market] ?? 0) + n);
}

/** Kejenuhan pasar: pertumbuhan melambat saat fans mendekati jutaan. */
export function saturation(f: FanBase): number {
  return 1 / (1 + (f.casual + f.core) / 3_000_000);
}

export const GENERAL_CAP = 15_000_000;


/** Kepadatan penonton studio music show/fansign 0.15–1 dari fans inti & buzz (untuk adegan). */
export function studioCrowd(g: { fans: { core: number }; buzz: number }): number {
  const fromFans = Math.log10(Math.max(10, g.fans.core)) / 6; // 1 jt fans inti ≈ penuh
  return Math.round(Math.max(0.15, Math.min(1, fromFans * 0.75 + (g.buzz / 100) * 0.25)) * 20) / 20;
}
