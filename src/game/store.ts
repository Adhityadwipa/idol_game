'use client';
// State UI game (Zustand). Semua perubahan state lewat dispatch → engine.
import { create } from 'zustand';
import { migrateState } from '@/engine/idol';
import type { Action, GameState, WeekReport } from '@/engine';
import type { OfflineSummary } from '@/engine/offline';
import { playSfx } from '@/ui/sfx';
import { burst } from '@/ui/game/confetti';
import { useSettings } from '@/ui/settings';
import { createLocalClient, type GameClient, type Slot } from './client';

export interface Toast {
  id: number;
  key: string;
  vars?: Record<string, string | number>;
  tone: 'info' | 'error' | 'good';
}

interface GameStore {
  client: GameClient;
  slot: Slot | null;
  state: GameState | null;
  report: WeekReport | null;
  offline: OfflineSummary | null;
  busy: boolean;
  toasts: Toast[];
  selectedIdol: string | null;
  selectedRoom: string | null;
  setClient: (c: GameClient) => void;
  open: (slot: Slot) => Promise<boolean>;
  start: (slot: Slot, agencyName: string, color: string, legacyFrom?: Slot) => Promise<void>;
  dispatch: (action: Action) => Promise<boolean>;
  closeReport: () => void;
  closeOffline: () => void;
  toast: (t: Omit<Toast, 'id'>) => void;
  dismiss: (id: number) => void;
  selectIdol: (id: string | null) => void;
  selectRoom: (id: string | null) => void;
  exit: () => void;
}

let toastId = 0;

export const useGame = create<GameStore>((set, get) => ({
  client: createLocalClient(),
  slot: null,
  state: null,
  report: null,
  offline: null,
  busy: false,
  toasts: [],
  selectedIdol: null,
  selectedRoom: null,
  setClient: (client) => set({ client }),
  async open(slot) {
    const r = await get().client.load(slot);
    if (!r) return false;
    set({ slot, state: migrateState(r.state), report: null, offline: r.offline && r.offline.minutes >= 30 ? r.offline : null });
    if (typeof window !== 'undefined') window.localStorage.setItem('kas-last-slot', String(slot));
    return true;
  },
  async start(slot, agencyName, color, legacyFrom) {
    const s = await get().client.create(slot, { agencyName, color, legacyFrom });
    set({ slot, state: s, report: null });
    if (typeof window !== 'undefined') window.localStorage.setItem('kas-last-slot', String(slot));
  },
  async dispatch(action) {
    const { state, slot, client } = get();
    if (!state || !slot || get().busy) return false;
    set({ busy: true });
    try {
      const r = await client.dispatch(slot, state, action);
      const vol = useSettings.getState().sfx;
      if (r.error) {
        playSfx('error', vol);
        get().toast({ key: r.error.key, vars: r.error.vars, tone: 'error' });
        return false;
      }
      if (r.report) {
        const keys = r.report.lines.map((l) => l.key);
        playSfx(keys.includes('rep.showWin') || keys.includes('rep.award') ? 'trophy' : keys.includes('rep.concert') ? 'cheer' : r.report.money_delta > 0 ? 'coin' : 'notify', vol);
      } else playSfx('click', vol);
      const act = action as { type: string; choice?: unknown; accept?: unknown; answer?: unknown; attend?: unknown };
      if (act.type.startsWith('accept_') || act.choice === 'accept' || act.accept === true || act.answer === 'approve' || act.attend === true) burst();
      set({ state: r.state, ...(r.report ? { report: r.report } : {}) });
      return true;
    } finally {
      set({ busy: false });
    }
  },
  closeReport: () => set({ report: null }),
  closeOffline: () => set({ offline: null }),
  toast(t) {
    const id = ++toastId;
    set({ toasts: [...get().toasts.slice(-3), { ...t, id }] });
    setTimeout(() => get().dismiss(id), 4000);
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
  selectIdol: (selectedIdol) => set({ selectedIdol }),
  selectRoom: (selectedRoom) => set({ selectedRoom }),
  exit: () => set({ state: null, slot: null, report: null }),
}));

// Akses debug untuk test E2E & pengembangan (tidak aktif di produksi).
if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as { __kas: typeof useGame }).__kas = useGame;
