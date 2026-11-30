// Progres offline (SPEC §4.3, solusi K2): stamina pulih +5 per 30 menit nyata.
import type { GameState } from './types';

export interface OfflineSummary {
  minutes: number;
  stamina: number;
  idols: number;
}

export const OFFLINE_STEP_MS = 30 * 60 * 1000;

export function applyOffline(state: GameState, savedAt: number, now: number): OfflineSummary | null {
  const minutes = Math.floor(Math.max(0, now - savedAt) / 60000);
  if (!state.options.offline_stamina || now - savedAt < OFFLINE_STEP_MS) return minutes >= 60 ? { minutes, stamina: 0, idols: 0 } : null;
  const steps = Math.floor((now - savedAt) / OFFLINE_STEP_MS);
  const gain = Math.min(100, steps * 5);
  let idols = 0;
  for (const i of Object.values(state.idols)) {
    if (i.agency_id !== state.player_agency_id || i.status === 'left' || i.status === 'candidate') continue;
    const before = i.condition.stamina;
    i.condition.stamina = Math.min(100, before + gain);
    if (i.condition.stamina > before) idols++;
  }
  return { minutes, stamina: gain, idols };
}
