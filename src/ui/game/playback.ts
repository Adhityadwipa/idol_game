'use client';
import { create } from 'zustand';
import type { WeekScene } from './weekScenes';

interface Playback {
  scenes: WeekScene[] | null;
  week: number;
  start: (scenes: WeekScene[], week: number) => void;
  stop: () => void;
}

export const usePlayback = create<Playback>((set) => ({
  scenes: null,
  week: 0,
  start: (scenes, week) => set({ scenes: scenes.length ? scenes : null, week }),
  stop: () => set({ scenes: null }),
}));
