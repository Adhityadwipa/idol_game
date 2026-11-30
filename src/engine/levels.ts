// Level agensi & unlock bertahap (SPEC §14.5, solusi K1).
import { addLog, balance, player } from './core';
import { rewardOutfit } from './style';
import type { GameState, WeekReport } from './types';

const EXP = balance.levels.exp;
const UNLOCKS = balance.levels.unlocks as Record<string, string[]>;

export function levelForExp(exp: number): number {
  let lvl = 1;
  EXP.forEach((need, i) => {
    if (exp >= need) lvl = i + 1;
  });
  return lvl;
}

export function expToNext(level: number): number | null {
  return EXP[level] ?? null;
}

export function unlockLevel(feature: string): number {
  for (const [lvl, feats] of Object.entries(UNLOCKS)) if (feats.includes(feature)) return Number(lvl);
  return 1;
}

export function hasUnlock(state: GameState, feature: string): boolean {
  return player(state).level >= unlockLevel(feature);
}

export function unlocksAt(level: number): string[] {
  return UNLOCKS[String(level)] ?? [];
}

export function gainExp(state: GameState, amount: number, report?: WeekReport): void {
  const a = player(state);
  a.exp += Math.round(amount);
  const lvl = levelForExp(a.exp);
  while (a.level < lvl) {
    a.level++;
    addLog(state, 'log.levelUp', { level: a.level });
    report?.lines.push({ key: 'rep.levelUp', vars: { level: a.level, unlocks: unlocksAt(a.level).join(', ') } });
  }
}

export function achieve(state: GameState, id: string, report?: WeekReport, exp = 30): boolean {
  if (state.achievements[id]) return false;
  state.achievements[id] = state.week;
  gainExp(state, exp, report);
  report?.lines.push({ key: 'rep.achievement', vars: { id } });
  addLog(state, 'log.achievement', { id });
  rewardOutfit(state, 'mission', report);
  return true;
}
