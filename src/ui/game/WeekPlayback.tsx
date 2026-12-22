'use client';
import { useEffect, useState } from 'react';
import { calendar } from '@/engine';
import { PxIcon, useGameT } from './kit';
import { PerformanceView } from './PerformanceView';
import { usePlayback } from './playback';
import { useSettings } from '../settings';
import { playTune } from '../tune';
import { sceneSeconds, type WeekScene } from './weekScenes';

function ResultsBoard({ sc, elapsed }: { sc: WeekScene; elapsed: number }) {
  const { t } = useGameT();
  const list = sc.results ?? [];
  // umumkan pemenang hari demi hari
  const shown = Math.min(list.length, 1 + Math.floor(elapsed / 0.7));
  return (
    <ol className="absolute inset-x-2 top-10 flex flex-col gap-0.5 text-sm">
      {list.slice(0, shown).map((r) => (
        <li key={r.show} className={`flex items-center gap-1 px-1.5 py-0.5 ${r.mine ? 'bg-gold text-[#1b1429]' : 'bg-night/85'}`}>
          <span className="w-12 font-bold">{t(`day.${r.day}`).slice(0, 3)}</span>
          <span className="w-28 truncate">{t(`show.${r.show}`).replace(/ \(.*\)$/, '')}</span>
          <PxIcon name="trophy" />
          <span className="min-w-0 flex-1 truncate font-bold">{r.group}</span>
        </li>
      ))}
    </ol>
  );
}

/** Rekap animasi jadwal mingguan (±15 dtk), bisa dilewati atau dipercepat ×2. */
export function WeekPlayback() {
  const scenes = usePlayback((p) => p.scenes);
  const week = usePlayback((p) => p.week);
  if (!scenes) return null;
  return <Playback key={`${week}|${scenes.map((x) => x.id).join()}`} scenes={scenes} week={week} />;
}

function Playback({ scenes, week }: { scenes: WeekScene[]; week: number }) {
  const { t } = useGameT();
  const stop = usePlayback((p) => p.stop);
  const [idx, setIdx] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [speed, setSpeed] = useState(1);
  const n = scenes.length;
  const per = sceneSeconds(n);
  useEffect(() => {
    const id = window.setInterval(() => {
      setElapsed((e) => {
        const ne = e + 0.1 * speed;
        if (ne < per) return ne;
        setIdx((i) => {
          if (i + 1 >= scenes.length) {
            window.setTimeout(stop, 0);
            return i;
          }
          return i + 1;
        });
        return 0;
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [scenes, speed, per, stop]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && stop();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [stop]);
  const sc = scenes[Math.min(idx, n - 1)]!;
  const volume = useSettings((x) => x.sfx);
  useEffect(() => (sc.tune ? playTune(sc.tune, volume) : undefined), [sc.tune, volume]);
  const c = calendar(week);
  const vars = { ...sc.vars };
  if (typeof vars.show === 'string') vars.show = t(`show.${vars.show}`).replace(/ \(.*\)$/, '');
  if (typeof vars.venue === 'string') vars.venue = t(`venue.${vars.venue}`);
  return (
    <div className="absolute inset-0 z-50 flex flex-col bg-night" role="dialog" aria-modal="true" aria-label={t('wk.title')} data-testid="week-playback">
      <div className="px-sheet-head flex items-center gap-2 p-1.5" style={{ '--accent': '#FFC857' } as React.CSSProperties}>
        <PxIcon name="calendar" scale={2} />
        <span className="flex-1 font-bold">{t('wk.title')} · {t('hud.week', { year: c.year, month: t(`month.${c.month}`), week: c.weekOfMonth })}</span>
      </div>
      {/* strip hari Senin–Minggu */}
      <div className="grid grid-cols-7 gap-0.5 bg-plum p-1">
        {[1, 2, 3, 4, 5, 6, 7].map((d) => (
          <span key={d} className={`py-0.5 text-center text-xs font-bold ${d === sc.day ? 'bg-gold text-[#1b1429]' : scenes.some((x) => x.day === d) ? 'bg-violet' : 'bg-night/60 text-lilac'}`}>{t(`day.${d}`).slice(0, 3)}</span>
        ))}
      </div>
      <div className="relative min-h-0 flex-1">
        <PerformanceView
          key={`${sc.id}|${speed}`}
          options={{ backdrop: sc.backdrop, anim: sc.anim, members: sc.members, crowd: sc.crowd, lightstick: sc.lightstick, accent: sc.accent, confetti: sc.confetti, lines: sc.lines, venue: sc.venue, speed }}
          className="h-full w-full"
        />
        <div className="absolute inset-x-2 top-2 flex items-center gap-2 bg-night/85 px-2 py-1">
          <PxIcon name={sc.icon} scale={2} />
          <div className="min-w-0 flex-1">
            <div className="text-xs text-lilac">{t(`day.${sc.day}`)}</div>
            <div className="truncate font-bold text-gold">{t(sc.title, vars)}{sc.vars?.name ? ` · ${sc.vars.name}` : sc.vars?.group ? ` · ${sc.vars.group}` : ''}</div>
          </div>
        </div>
        {sc.results && <ResultsBoard sc={sc} elapsed={elapsed} />}
      </div>
      <div className="flex items-center gap-2 bg-plum p-2">
        <div className="flex flex-1 gap-1" aria-hidden>
          {scenes.map((x, k) => (
            <span key={x.id} className="h-2 flex-1 bg-night">
              <span className="block h-full bg-gold" style={{ width: k < idx ? '100%' : k === idx ? `${(elapsed / per) * 100}%` : '0%' }} />
            </span>
          ))}
        </div>
        <button className="px-btn secondary" onClick={() => setSpeed(speed === 1 ? 2 : 1)} aria-label="×2">×{speed === 1 ? 2 : 1}</button>
        <button className="px-btn" onClick={stop} data-testid="week-skip">{t('wk.skip')} ▶▶</button>
      </div>
    </div>
  );
}
