// Tren pasar per negara (SPEC §8.3, §9.8): bobot konsep & genre bergeser tiap 8–16 minggu.
import { clamp, type Rng, rngFor } from './core';
import { CONCEPTS, GENRES, MARKETS, type Concept, type GameState, type Genre, type Market } from './types';

const PREF: Record<Market, { concepts: Concept[]; genres: Genre[] }> = {
  KR: { concepts: [], genres: [] },
  JP: { concepts: ['Cute', 'Fresh', 'Pure'], genres: ['City pop', 'Dance-pop'] },
  CN: { concepts: ['Elegant', 'Classic'], genres: ['Ballad', 'R&B'] },
  SEA: { concepts: ['Girl Crush', 'Fresh'], genres: ['Dance-pop', 'EDM'] },
  US: { concepts: ['Hip-hop', 'Y2K'], genres: ['Hip-hop', 'Synth-pop', 'R&B'] },
  EU: { concepts: ['Dark', 'Fantasy'], genres: ['EDM', 'Dance-pop', 'House'] },
};

function weights<T extends string>(rng: Rng, keys: readonly T[], pref: T[]): Record<string, number> {
  const out: Record<string, number> = {};
  const hot = rng.shuffle([...keys]).slice(0, 3);
  for (const k of keys) out[k] = clamp((pref.includes(k) ? 0.4 : 0) + (hot.includes(k) ? 0.6 : 0) + rng.range(-0.3, 0.2), -1, 1);
  return out;
}

export function initialTrends(rng: Rng): GameState['trends'] {
  return Object.fromEntries(
    MARKETS.map((m) => [m, { concepts: weights(rng, CONCEPTS, PREF[m].concepts), genres: weights(rng, GENRES, PREF[m].genres), next_shift: rng.int(8, 16) + 1 }]),
  ) as GameState['trends'];
}

export function shiftTrends(state: GameState, leader?: { concept: Concept; genre: Genre }): string[] {
  const changed: string[] = [];
  for (const m of MARKETS) {
    const t = state.trends[m];
    if (state.week < t.next_shift) continue;
    const rng = rngFor(state, state.week, `trend|${m}`);
    const next = { concepts: weights(rng, CONCEPTS, PREF[m].concepts), genres: weights(rng, GENRES, PREF[m].genres) };
    // grup NPC besar bisa memicu tren
    if (leader) {
      next.concepts[leader.concept] = 1;
      next.genres[leader.genre] = Math.max(next.genres[leader.genre] ?? 0, 0.8);
    }
    state.trends[m] = { ...next, next_shift: state.week + rng.int(8, 16) };
    changed.push(m);
  }
  return changed;
}

/** −1..1: kecocokan konsep & genre dengan pasar. */
export function trendMatch(state: GameState, concept: Concept, genre: Genre, market: Market = 'KR'): number {
  const t = state.trends[market];
  return clamp(((t.concepts[concept] ?? 0) * 0.6 + (t.genres[genre] ?? 0) * 0.4), -1, 1);
}

export function topTrends(state: GameState, market: Market = 'KR', n = 3) {
  const t = state.trends[market];
  const top = <T extends string>(r: Record<string, number>) => (Object.entries(r).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k) as T[]);
  return { concepts: top<Concept>(t.concepts), genres: top<Genre>(t.genres) };
}
