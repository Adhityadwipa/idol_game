// Evaluasi akhir promosi: kekuatan, kekurangan, dan masukan konkret untuk comeback berikutnya.
import { members } from './group';
import { avg } from './core';
import type { GameState, Release } from './types';

export interface Feedback {
  strengths: { key: string; vars?: Record<string, string | number> }[];
  weaknesses: { key: string; vars?: Record<string, string | number> }[];
  tips: { key: string; vars?: Record<string, string | number> }[];
  verdict: 'hit' | 'good' | 'ok' | 'flop';
}

const PARTS = ['song', 'perform', 'visual', 'trend', 'fandom', 'buzz'] as const;

export function releaseFeedback(state: GameState, r: Release): Feedback {
  const sc = r.score;
  const g = state.groups[r.group_id];
  const ms = g ? members(state, g) : [];
  const strengths: Feedback['strengths'] = [];
  const weaknesses: Feedback['weaknesses'] = [];
  const tips: Feedback['tips'] = [];
  const sorted = [...PARTS].sort((a, b) => sc[b] - sc[a]);
  for (const k of sorted.slice(0, 2)) if (sc[k] >= 50) strengths.push({ key: `fb.strong.${k}`, vars: { v: Math.round(sc[k]) } });
  for (const k of [...sorted].reverse().slice(0, 3)) if (sc[k] < 50) weaknesses.push({ key: `fb.weak.${k}`, vars: { v: Math.round(sc[k]) } });

  // masukan per komponen lemah
  for (const w of weaknesses) {
    const k = w.key.split('.')[2]!;
    if (k === 'perform') {
      const vocal = avg(ms.map((m) => m.stats.vocal));
      const dance = avg(ms.map((m) => m.stats.dance));
      tips.push({ key: vocal < dance ? 'fb.tip.trainVocal' : 'fb.tip.trainDance', vars: { v: Math.round(Math.min(vocal, dance)) } });
    } else tips.push({ key: `fb.tip.${k}` });
  }
  if (sc.competition >= 5) {
    weaknesses.push({ key: 'fb.weak.competition', vars: { v: Math.round(sc.competition) } });
    tips.push({ key: 'fb.tip.competition' });
  }
  // dari hasil nyata
  const peak = r.peak.melodyon ?? 0;
  const wins = Object.values(r.show_wins).reduce((a, b) => a + (b ?? 0), 0);
  if (peak && peak <= 10) strengths.push({ key: 'fb.strong.chart', vars: { n: peak } });
  if (!peak || peak > 50) {
    weaknesses.push({ key: 'fb.weak.chart' });
    tips.push({ key: 'fb.tip.chart' });
  }
  if (wins > 0) strengths.push({ key: 'fb.strong.wins', vars: { n: wins } });
  else if (g && g.agency_id === state.player_agency_id) tips.push({ key: 'fb.tip.shows' });
  if (r.format !== 'digital_single' && g && r.physical_total < g.fans.core * 0.5) {
    weaknesses.push({ key: 'fb.weak.sales' });
    tips.push({ key: 'fb.tip.sales' });
  }
  if (ms.some((m) => m.condition.stamina < 30)) tips.push({ key: 'fb.tip.rest' });
  const verdict = sc.total >= 75 || (peak && peak <= 5) ? 'hit' : sc.total >= 60 ? 'good' : sc.total >= 45 ? 'ok' : 'flop';
  if (!tips.length) tips.push({ key: 'fb.tip.keep' });
  return { strengths: strengths.slice(0, 4), weaknesses: weaknesses.slice(0, 4), tips: [...new Map(tips.map((t) => [t.key, t])).values()].slice(0, 4), verdict };
}
