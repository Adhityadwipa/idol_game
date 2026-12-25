'use client';
import { create } from 'zustand';
import type { WeekScene } from './weekScenes';

interface Playback {
  scenes: WeekScene[] | null;
  week: number;
  /** Hasil nyata minggu ini (dari laporan engine). */
  gain: { fans: number; money: number };
  start: (scenes: WeekScene[], week: number, gain: { fans: number; money: number }) => void;
  stop: () => void;
}

export const usePlayback = create<Playback>((set) => ({
  scenes: null,
  week: 0,
  gain: { fans: 0, money: 0 },
  start: (scenes, week, gain) => set({ scenes: scenes.length ? scenes : null, week, gain }),
  stop: () => set({ scenes: null }),
}));

// jendela uji visual (dev saja)
if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as { __kasPlay: typeof usePlayback }).__kasPlay = usePlayback;
