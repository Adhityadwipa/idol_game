// Grade artis F–SS: gabungan popularitas (fans) dan hasil rilisan (skor, penjualan, streaming, peringkat chart, trofi).
import { clamp } from './core';
import { groupFans } from './idol';
import type { GameState, Group } from './types';

export const ARTIST_GRADES = ['F', 'D', 'C', 'B', 'A', 'S', 'SS'] as const;
export type ArtistGrade = (typeof ARTIST_GRADES)[number];
const CUTS = [28, 39, 49, 58, 66, 72];

export interface ArtistGradeInfo { grade: ArtistGrade; score: number; pop: number; works: number }

/** Skor 0–100: popularitas maks 55 + hasil rilisan maks 45. */
export function artistGradeInfo(state: GameState, g: Group): ArtistGradeInfo {
  const fans = groupFans(g);
  const pop = clamp(((Math.log10(1 + fans) - 3) / 4.5) * 55, 0, 55);
  const rels = g.release_ids.map((id) => state.releases[id]).filter((r) => !!r && r.release_week <= state.week);
  let works = 0;
  if (rels.length) {
    const recent = rels.slice(-6);
    const avgScore = recent.reduce((s, r) => s + r!.score.total, 0) / recent.length;
    const sales = rels.reduce((s, r) => s + r!.physical_total + r!.streams_total / 150, 0);
    const bestPeak = Math.min(...rels.map((r) => Math.min(...Object.values(r!.peak).filter((x): x is number => typeof x === 'number'), 101)));
    works = avgScore * 0.13 + clamp((Math.log10(1 + sales) - 2) * 2.2, 0, 13) + (bestPeak <= 100 ? (101 - bestPeak) / 101 * 8 : 0) + Math.min(6, Math.sqrt(g.trophies) * 1.5);
  }
  const score = Math.round(clamp(pop + clamp(works, 0, 45), 0, 100));
  const k = CUTS.findIndex((c) => score < c);
  return { grade: ARTIST_GRADES[k === -1 ? ARTIST_GRADES.length - 1 : k]!, score, pop: Math.round(pop), works: Math.round(clamp(works, 0, 45)) };
}

export const artistGrade = (state: GameState, g: Group): ArtistGrade => artistGradeInfo(state, g).grade;
