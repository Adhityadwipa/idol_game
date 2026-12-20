// Reaksi fans & publik saat konsep diumumkan (tahap 2: foto konsep, mood film, dll.) dan saat materi pre-rilis (tahap 7).
import { balance, clamp, rngFor } from './core';
import { themeFit } from './comeback';
import { members } from './group';
import { skillScore } from './idol';
import { topTrends } from './market';
import type { GameState, Production } from './types';

export const REVEALS = { concept_photo: 3, mood_film: 4, logo_reveal: 2, schedule_poster: 1 } as const;
export type RevealId = keyof typeof REVEALS;
export const REVEAL_IDS = Object.keys(REVEALS) as RevealId[];
export const revealCost = (ids: readonly string[] = []) => ids.reduce((s, k) => s + (balance.comeback.reveal_cost[k as RevealId] ?? 0), 0);

export interface Reaction { group_id: string; stage: 2 | 7 | 'member'; idol_id?: string; positive: number; buzz: number; comments: { who: 'fan' | 'netizen'; tone: 'pos' | 'neu' | 'neg'; n: number; user: string }[] }

const HANDLES = ['moon', 'star', 'luv', 'daily', 'stan', 'bias', 'aegyo', 'cloud', 'peach', 'ocean', 'neon', 'sunny'];

/** Hitung sentimen (0–100 % positif) + komentar, tambahkan buzz, simpan untuk pop-up. */
export function rollReaction(state: GameState, p: Production, stage: 2 | 7, reveals: readonly string[]): Reaction {
  const g = state.groups[p.group_id]!;
  const rng = rngFor(state, state.week, `reaction|${p.id}|${stage}`);
  const ms = members(state, g);
  const visual = ms.length ? ms.reduce((s, m) => s + m.stats.visual, 0) / ms.length : 50;
  const trend = p.concept ? topTrends(state).concepts.indexOf(p.concept) : -1;
  const base = stage === 2
    ? 45 + (g.identity_concept === p.concept ? 10 : 0) + (trend >= 0 ? 15 - trend * 4 : -5) + (p.concept && p.theme ? themeFit(p.concept, p.theme) * 4 : 0) + (visual - 50) / 4 + reveals.length * 2
    : 45 + reveals.length * 3 + g.buzz / 5 + (p.demo ? (p.demo.hook - 50) / 4 : 0);
  const positive = Math.round(clamp(base + rng.range(-12, 12), 5, 97));
  const reach = reveals.reduce((s, k) => s + (REVEALS[k as RevealId] ?? 1), stage === 2 ? 1 : 0);
  const buzz = Math.round(reach * (positive / 50));
  g.buzz = clamp(g.buzz + buzz, 0, 100);
  g.fans.mood = clamp(g.fans.mood + (positive - 50) / 10, 0, 100);
  const comments: Reaction['comments'] = [];
  for (let k = 0; k < 5; k++) {
    const roll = rng.range(0, 100);
    const tone = roll < positive ? 'pos' : roll < positive + (100 - positive) / 2 ? 'neu' : 'neg';
    comments.push({ who: rng.chance(0.55) ? 'fan' : 'netizen', tone, n: rng.int(1, 4), user: `${rng.pick(HANDLES)}_${rng.int(10, 999)}` });
  }
  const r: Reaction = { group_id: g.id, stage, positive, buzz, comments };
  state.reaction_popup = r;
  return r;
}

/** Reaksi publik saat agensi mengumumkan member baru di grup yang sudah debut. */
export function rollMemberReaction(state: GameState, groupId: string, idolId: string): Reaction {
  const g = state.groups[groupId]!;
  const i = state.idols[idolId]!;
  const rng = rngFor(state, state.week, `reaction|member|${groupId}|${idolId}`);
  const ms = members(state, g).filter((m) => m.id !== idolId);
  const avgSkill = ms.length ? ms.reduce((s, m) => s + skillScore(m), 0) / ms.length : 50;
  const base = 40 + (skillScore(i) - avgSkill) / 2 + (i.stats.visual - 50) / 4 + (g.fans.mood - 50) / 5 - Math.max(0, g.member_ids.length - 7) * 4 + Math.min(10, i.personal_fame / 5000);
  const positive = Math.round(clamp(base + rng.range(-15, 15), 5, 95));
  const buzz = Math.round(4 + positive / 15);
  g.buzz = clamp(g.buzz + buzz, 0, 100);
  g.fans.mood = clamp(g.fans.mood + (positive - 50) / 6, 0, 100);
  // fans inti bisa pergi bila tidak setuju, atau bertambah bila disambut baik
  g.fans.core = Math.max(0, Math.round(g.fans.core * (1 + (positive - 50) / 1500)));
  const comments: Reaction['comments'] = [];
  for (let k = 0; k < 8; k++) {
    const roll = rng.range(0, 100);
    const tone = roll < positive ? 'pos' : roll < positive + (100 - positive) / 3 ? 'neu' : 'neg';
    comments.push({ who: rng.chance(0.5) ? 'fan' : 'netizen', tone, n: rng.int(1, 4), user: `${rng.pick(HANDLES)}_${rng.int(10, 999)}` });
  }
  const r: Reaction = { group_id: g.id, stage: 'member', idol_id: idolId, positive, buzz, comments };
  state.reaction_popup = r;
  return r;
}
