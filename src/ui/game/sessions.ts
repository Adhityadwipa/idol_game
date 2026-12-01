'use client';
// Sesi latihan langsung yang sedang berjalan (10 dtk) — status tampilan saja; hasil dihitung engine.
import { create } from 'zustand';
import type { SessionRoom } from '@/engine/training';

interface Sessions {
  active: Record<string, SessionRoom>;
  start: (idolId: string, room: SessionRoom) => void;
  end: (idolId: string) => void;
}

export const useSessions = create<Sessions>((set) => ({
  active: {},
  start: (idolId, room) => set((s) => ({ active: { ...s.active, [idolId]: room } })),
  end: (idolId) =>
    set((s) => {
      const next = { ...s.active };
      delete next[idolId];
      return { active: next };
    }),
}));

export const SESSION_MS = 10_000;

if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as { __kasSessions: typeof useSessions }).__kasSessions = useSessions;
