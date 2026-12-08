'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { LOCALES, type Locale } from '@/i18n';
import { getAuthMode } from '@/lib/auth';
import { asset } from '@/lib/basePath';
import { useAuth } from './auth';
import { isDay } from './daytime';
import { useSettings, useT } from './settings';

export function AppShell({ children }: { children: React.ReactNode }) {
  const t = useT();
  const { locale, setLocale, textScale, setTextScale, reduceMotion, setReduceMotion } = useSettings();
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const user = useAuth((x) => x.user);
  const signOut = useAuth((x) => x.signOut);
  useEffect(() => {
    void useAuth.getState().init();
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- tunggu hidrasi agar setelan dari localStorage tidak memicu mismatch
  useEffect(() => setMounted(true), []);

  const theme = useSettings((x) => x.theme);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  // latar siang/malam mengikuti jam perangkat (dicek tiap menit)
  useEffect(() => {
    const tick = () => (document.documentElement.dataset.time = isDay() ? 'day' : 'night');
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) void navigator.serviceWorker.register(asset('/sw.js')).catch(() => undefined);
  }, []);
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.style.setProperty('--text-scale', String(textScale));
    document.documentElement.dataset.reduceMotion = reduceMotion ? 'true' : 'false';
  }, [locale, textScale, reduceMotion]);

  const local = getAuthMode() === 'local';
  const path = usePathname();
  // Layar game memakai bingkai penuh sendiri (HUD + dok); banner mode lokal tampil di HUD.
  if (path?.startsWith('/game')) return <main className="min-h-dvh">{children}</main>;
  const isDev = process.env.NODE_ENV === 'development';

  return (
    <div className="flex min-h-dvh flex-col">
      {local && (
        <div role="status" className="bg-gold px-4 py-2 text-center text-[#1b1429]">
          <strong>{t('mode.local')}</strong> · <span>{t('mode.local.detail')}</span>
        </div>
      )}
      <header className="flex flex-wrap items-center gap-3 border-b-4 border-violet bg-plum px-4 py-2">
        <Link href="/" className="text-xl font-bold text-pink">
          {t('app.title')}
        </Link>
        {isDev && (
          <nav className="flex flex-wrap gap-3">
            <Link className="underline decoration-2 underline-offset-4" href="/dev/sprites">
              {t('nav.devSprites')}
            </Link>
            <Link className="underline decoration-2 underline-offset-4" href="/dev/outfits">
              {t('nav.devOutfits')}
            </Link>
          </nav>
        )}
        {mounted && !local && (
          <span className="flex items-center gap-2">
            {user ? (
              <>
                <span className="text-sm text-lilac">{user.email}</span>
                <button className="px-btn secondary" onClick={() => void signOut()}>{t('auth.logout' as never)}</button>
              </>
            ) : (
              <Link className="px-btn" href="/login">{t('auth.login.title' as never)}</Link>
            )}
          </span>
        )}
        {mounted && (
          <button
            className="px-btn secondary ml-auto sm:hidden"
            aria-expanded={open}
            aria-controls="settings-panel"
            aria-label={t('nav.settings')}
            onClick={() => setOpen((v) => !v)}
          >
            ⚙
          </button>
        )}
        {mounted && (
          <div id="settings-panel" className={`${open ? 'flex' : 'hidden'} w-full flex-wrap items-center gap-3 sm:ml-auto sm:flex sm:w-auto`}>
            <label className="flex items-center gap-2">
              <span className="sr-only">{t('settings.language')}</span>
              <select
                className="px-input"
                value={locale}
                onChange={(e) => setLocale(e.target.value as Locale)}
                aria-label={t('settings.language')}
              >
                {LOCALES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2">
              <span>{t('settings.textSize')}</span>
              <select
                className="px-input"
                value={textScale}
                onChange={(e) => setTextScale(Number(e.target.value))}
              >
                {[1, 1.25, 1.5].map((s) => (
                  <option key={s} value={s}>
                    {Math.round(s * 100)}%
                  </option>
                ))}
              </select>
            </label>
            <label className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                className="h-5 w-5 accent-pink"
                checked={reduceMotion}
                onChange={(e) => setReduceMotion(e.target.checked)}
              />
              <span>{t('settings.reduceMotion')}</span>
            </label>
          </div>
        )}
      </header>
      <main className="flex-1">{children}</main>
    </div>
  );
}
