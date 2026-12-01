'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_LOCALE, translate, type Locale, type MessageKey } from '@/i18n';

interface SettingsState {
  locale: Locale;
  textScale: number; // 1.0–1.5
  reduceMotion: boolean;
  theme: 'dark' | 'light';
  sfx: number; // 0–1
  bgm: boolean;
  /** Animasi jadwal mingguan (±15 dtk) setelah tiap minggu. */
  weekAnim: boolean;
  /** Rekap akhir minggu: 3 besar chart → juara. */
  weeklyShow: boolean;
  /** 'manual': minggu maju hanya saat pemain menekan Jalankan minggu; 'auto': waktu berjalan sendiri. */
  timeMode: 'manual' | 'auto';
  setTimeMode: (v: 'manual' | 'auto') => void;
  setWeekAnim: (v: boolean) => void;
  setWeeklyShow: (v: boolean) => void;
  setTheme: (t: 'dark' | 'light') => void;
  setSfx: (v: number) => void;
  setBgmOn: (v: boolean) => void;
  setLocale: (l: Locale) => void;
  setTextScale: (s: number) => void;
  setReduceMotion: (v: boolean) => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      locale: DEFAULT_LOCALE,
      textScale: 1,
      reduceMotion: false,
      theme: 'dark',
      sfx: 0.6,
      bgm: false,
      weekAnim: true,
      weeklyShow: true,
      timeMode: 'manual',
      setTimeMode: (timeMode) => set({ timeMode }),
      setWeekAnim: (weekAnim) => set({ weekAnim }),
      setWeeklyShow: (weeklyShow) => set({ weeklyShow }),
      setTheme: (theme) => set({ theme }),
      setSfx: (sfx) => set({ sfx: Math.min(1, Math.max(0, sfx)) }),
      setBgmOn: (bgm) => set({ bgm }),
      setLocale: (locale) => set({ locale }),
      setTextScale: (textScale) => set({ textScale: Math.min(1.5, Math.max(1, textScale)) }),
      setReduceMotion: (reduceMotion) => set({ reduceMotion }),
    }),
    { name: 'kas-settings' },
  ),
);

export function useT() {
  const locale = useSettings((s) => s.locale);
  return (key: MessageKey, vars?: Record<string, string | number>) => translate(locale, key, vars);
}
