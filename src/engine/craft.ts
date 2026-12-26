// Karya buatan pemain: lagu berlapis, poster, dan kode berbagi (murni, tanpa mengubah state).
import { z } from 'zod';
import { EYE_COLORS, EYE_SHAPE_IDS } from '@/sprites/body/head';
import type { Appearance } from '@/sprites/character';
import { HAIR_COLOR_RE } from '@/sprites/color';
import { HAIR_STYLE_IDS } from '@/sprites/hair';
import { clamp, makeRng } from './core';
import type { Concept, GameState, ID, Release, Week } from './types';

// ---------- Lagu berlapis ----------
export const TUNE_PATTERNS = 4;
export const TUNE_STEPS = 8;
export const TUNE_ROWS = 8;
const layer = z.number().int().min(0).max(TUNE_PATTERNS);
/** drum/bass/chord: 0 = mati, 1–4 pola. notes: tinggi nada per ketukan (0–7), −1 = diam. */
export const TuneSchema = z.object({ drum: layer, bass: layer, chord: layer, notes: z.array(z.number().int().min(-1).max(TUNE_ROWS - 1)).length(TUNE_STEPS), tempo: z.number().int().min(0).max(2) });
export type Tune = z.infer<typeof TuneSchema>;

const SLOW = new Set(['Ballad', 'R&B', 'Acoustic', 'Lo-fi', 'City pop', 'Bossa nova', 'Orchestral', 'Trot']);
const FAST = new Set(['EDM', 'Hyperpop', 'House', 'Jersey club', 'Drill', 'UK garage', 'Pop-punk', 'Rock/Band']);
export const genreTempo = (genre: string): number => (SLOW.has(genre) ? 0 : FAST.has(genre) ? 2 : 1);

/** Nilai aransemen 0–100 + catatan apa yang kurang. */
export function tuneScore(t: Tune, genre: string): { score: number; tips: string[] } {
  const n = t.notes.filter((x) => x >= 0);
  const leaps = n.slice(1).map((x, k) => Math.abs(x - n[k]!));
  const leap = leaps.length ? leaps.reduce((a, b) => a + b, 0) / leaps.length : 0;
  const layers = [t.drum, t.bass, t.chord].filter(Boolean).length;
  const checks: [string, number, boolean][] = [
    ['layers', 39, layers === 3], ['melody', 13, n.length >= 4], ['smooth', 18, n.length >= 4 && leap >= 0.8 && leap <= 2.5],
    ['variety', 10, new Set(n).size >= 3], ['ending', 10, [0, 2, 4, 5, 7].includes(t.notes.at(-1)!)], ['tempo', 10, t.tempo === genreTempo(genre)],
  ];
  return { score: layers * 13 + checks.slice(1).reduce((a, [, w, ok]) => a + (ok ? w : 0), 0), tips: checks.filter((c) => !c[2]).map((c) => c[0]) };
}
/** Tambahan skor rilis 0–4. */
export const tuneBonus = (t: Tune | undefined, genre: string): number => (t ? Math.round(tuneScore(t, genre).score / 2.5) / 10 : 0);
/** Lagu tanpa aransemen pemain tetap punya nada sendiri dari benih sampulnya. */
export function tuneOf(r: Pick<Release, 'tune' | 'cover_seed' | 'genre'>): Tune {
  if (r.tune) return r.tune;
  const rng = makeRng(r.cover_seed);
  let n = rng.int(1, 5);
  const notes = Array.from({ length: TUNE_STEPS }, () => (n = clamp(n + rng.int(-2, 2), 0, TUNE_ROWS - 1)));
  return { drum: rng.int(1, TUNE_PATTERNS), bass: rng.int(1, TUNE_PATTERNS), chord: rng.int(1, TUNE_PATTERNS), notes, tempo: genreTempo(r.genre) };
}

// ---------- Poster ----------
export const POSTER_LOOKS: { id: string; from: string; to: string; ink: string; fits: Concept[] }[] = [
  { id: 'sunset', from: '#FF9FB8', to: '#5B2A86', ink: '#FFE08A', fits: ['Fresh', 'Dreamy', 'Healing', 'Classic', 'Trot'] },
  { id: 'ocean', from: '#9BE7FF', to: '#1F4FA0', ink: '#FFFFFF', fits: ['Summer', 'Sporty', 'Pure', 'Teen'] },
  { id: 'neon', from: '#1B1429', to: '#D9435F', ink: '#5ED6A0', fits: ['Girl Crush', 'Boy Crush', 'Hip-hop', 'Cyberpunk', 'Street', 'Sexy'] },
  { id: 'cream', from: '#FFE9C7', to: '#E8964A', ink: '#2B1E2F', fits: ['Retro', 'Vintage', 'Elegant', 'Royal'] },
  { id: 'candy', from: '#FFD6E8', to: '#FF6FA8', ink: '#FFFFFF', fits: ['Cute', 'Y2K', 'Teen'] },
  { id: 'forest', from: '#D8EBC4', to: '#2F6B4F', ink: '#FFF4E0', fits: ['Fantasy', 'Healing', 'Pure'] },
  { id: 'shadow', from: '#4B4B5E', to: '#0E0A16', ink: '#E0475B', fits: ['Dark', 'Horror', 'Mystic', 'Rock'] },
  { id: 'chrome', from: '#E6ECF5', to: '#5C6F9A', ink: '#1B1429', fits: ['Futuristic', 'Cyberpunk', 'Y2K'] },
];
export const POSTER_LAYOUTS = ['top', 'bottom', 'solo', 'side'] as const;
export const POSTER_TAGS = 6;
export interface Poster { look: string; layout: (typeof POSTER_LAYOUTS)[number]; tag: number; star?: ID; week: Week; match: boolean }
/** Poster yang serasi membuat konser grup ini lebih diminati selama 12 minggu. */
export const posterBoost = (state: GameState, groupId: ID): number => {
  const p = state.hub?.posters?.[groupId];
  return p?.match && state.week - p.week <= 12 ? 1.06 : 1;
};

// ---------- Kode berbagi ----------
export const LookSchema = z.tuple([z.number().int().min(0).max(7), z.number().int().min(0).max(2), z.enum(EYE_SHAPE_IDS as [string, ...string[]]), z.number().int().min(0).max(EYE_COLORS.length - 1), z.enum(HAIR_STYLE_IDS as [string, ...string[]]), z.string().regex(HAIR_COLOR_RE)]);
export type Look = z.infer<typeof LookSchema>;
export const packLook = (a: Appearance): Look => [a.skin, a.height, a.eyeShape, a.eyeColor, a.hairStyle, a.hairColor];
export const unpackLook = ([skin, height, eyeShape, eyeColor, hairStyle, hairColor]: Look, feminine: boolean): Appearance => ({ skin, height: height as 0 | 1 | 2, eyeShape, eyeColor, hairStyle, hairColor, feminine });

export function toCode(prefix: string, data: unknown): string {
  let bin = '';
  for (const b of new TextEncoder().encode(JSON.stringify(data))) bin += String.fromCharCode(b);
  return prefix + btoa(bin);
}
export function fromCode<T>(prefix: string, code: string, schema: z.ZodType<T>): T | null {
  try {
    const raw = code.replace(/\s/g, '');
    if (!raw.startsWith(prefix)) return null;
    const bytes = Uint8Array.from(atob(raw.slice(prefix.length)), (c) => c.charCodeAt(0));
    const p = schema.safeParse(JSON.parse(new TextDecoder().decode(bytes)));
    return p.success ? p.data : null;
  } catch {
    return null;
  }
}
