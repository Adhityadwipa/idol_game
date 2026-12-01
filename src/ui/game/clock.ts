'use client';
// Waktu berjalan (jeda / normal / cepat). Setiap "minggu" berlalu otomatis seperti
// game manajemen ponsel; server tetap otoritatif karena tiap minggu = aksi advance_week.
import { create } from 'zustand';
import type { WeekReport } from '@/engine';

export type Speed = 0 | 1 | 2;
/** Detik nyata per minggu game untuk tiap kecepatan. */
export const WEEK_SECONDS: Record<Exclude<Speed, 0>, number> = { 1: 30, 2: 15 };

export interface Banner {
  id: number;
  report: WeekReport;
}

interface Clock {
  speed: Speed;
  progress: number;
  banners: Banner[];
  setSpeed: (s: Speed) => void;
  setProgress: (p: number) => void;
  pushBanner: (r: WeekReport) => void;
  dropBanner: (id: number) => void;
}

let bannerId = 0;

export const useClock = create<Clock>((set) => ({
  speed: 0,
  progress: 0,
  banners: [],
  setSpeed: (speed) => set({ speed }),
  setProgress: (progress) => set({ progress }),
  pushBanner: (report) => set((c) => ({ banners: [...c.banners, { id: ++bannerId, report }].slice(-3) })),
  dropBanner: (id) => set((c) => ({ banners: c.banners.filter((b) => b.id !== id) })),
}));
