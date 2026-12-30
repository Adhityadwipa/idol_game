'use client';
import { NickBanners } from './Era';
import { useEffect, useState } from 'react';
import { calendar } from '@/engine';
import { useGame } from '@/game/store';
import { outfitSprite } from '@/engine/style';
import { Portrait, PxIcon, useGameT } from './kit';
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

const VAN = 0.9; // dtk perjalanan mobil antaradegan
const FAN_USERS = ['luna_19', 'reo_22', 'mimi_17', 'haneul_25', 'dita_21', 'kira_18', 'bintang_20', 'soo_23'];

/** Mobil agensi menuju jadwal berikutnya (jalan tampak atas). */
function VanRide({ left }: { left: number }) {
  const { t } = useGameT();
  return (
    <div className="px-road absolute inset-0 z-10 flex items-center justify-center" data-testid="van-ride">
      <span className="px-van" aria-hidden />
      <span className="px-bubble absolute top-[24%] text-center font-bold">{t('wk.next', { n: left })}</span>
    </div>
  );
}

/** Tiga besar survival di atas layar. */
function TopThree({ top }: { top: NonNullable<WeekScene['top']> }) {
  const { num } = useGameT();
  const s = useGame((x) => x.state);
  return (
    <div className="absolute inset-x-2 top-14 grid grid-cols-3 gap-1" data-testid="surv-top">
      {top.map((c) => {
        const i = s?.idols[c.id];
        return (
          <span key={c.id} className="flex min-w-0 items-center gap-1 rounded-md bg-night/85 p-1">
            {i && <Portrait app={i.appearance} outfit={outfitSprite(i)} scale={1} />}
            <span className="min-w-0 text-xs leading-tight"><b className="text-gold">#{c.rank}</b><span className="block truncate">{c.name}</span><b className="block truncate">{num(c.points)}</b></span>
          </span>
        );
      })}
    </div>
  );
}

/** Komentar fans yang naik satu per satu (hiasan). */
function FanChat({ seed, elapsed }: { seed: number; elapsed: number }) {
  const { t } = useGameT();
  const n = Math.min(4, Math.floor(elapsed / 0.8));
  return (
    <ul className="pointer-events-none absolute bottom-2 left-2 flex w-[72%] flex-col gap-1 text-sm" aria-hidden>
      {Array.from({ length: n }, (_, k) => k).slice(-3).map((k) => (
        <li key={k} className="px-rise truncate rounded-lg bg-night/75 px-2 py-0.5"><b className="text-pink">@{FAN_USERS[(seed + k * 3) % FAN_USERS.length]}</b> {t(`wk.fan.${1 + ((seed + k * 5) % 8)}`)}</li>
      ))}
    </ul>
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
  const { t, num, money } = useGameT();
  const stop = usePlayback((p) => p.stop);
  const [idx, setIdx] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [speed, setSpeed] = useState(1);
  const n = scenes.length;
  const per = sceneSeconds(n) + VAN;
  const s = useGame((x) => x.state);
  const gain = usePlayback((p) => p.gain);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const id = window.setInterval(() => {
      setElapsed((e) => {
        const ne = e + 0.1 * speed;
        if (ne < per) return ne;
        setIdx((i) => {
          if (i + 1 >= scenes.length) {
            setDone(true);
            return i;
          }
          return i + 1;
        });
        return 0;
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [scenes, speed, per]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && stop();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [stop]);
  useEffect(() => {
    if (!done) return;
    const id = window.setTimeout(stop, 2600);
    return () => window.clearTimeout(id);
  }, [done, stop]);
  const sc = scenes[Math.min(idx, n - 1)]!;
  const riding = elapsed < VAN && !done;
  const ratio = done ? 1 : Math.min(1, (idx + elapsed / per) / n);
  const speaker = sc.vars?.name ?? sc.vars?.group;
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
          <span key={d} className={`rounded-sm py-0.5 text-center text-xs font-bold ${d === sc.day ? 'bg-gold text-[#1b1429]' : scenes.some((x) => x.day === d) ? 'bg-violet' : 'bg-night/60 text-lilac'}`}>{t(`day.${d}`).slice(0, 3)}</span>
        ))}
      </div>
      <div className="relative min-h-0 flex-1">
        <PerformanceView
          key={`${sc.id}|${speed}`}
          options={{ backdrop: sc.backdrop, anim: sc.anim, members: sc.members, crowd: sc.crowd, lightstick: sc.lightstick, accent: sc.accent, era: sc.era, confetti: sc.confetti, lines: sc.lines, venue: sc.venue, speed }}
          className="h-full w-full"
        />
        {sc.backdrop === 'concert' && s && <NickBanners s={s} ids={sc.members.map((m) => m.id)} />}
        <div className="absolute inset-x-2 top-2 flex items-center gap-2 bg-night/85 px-2 py-1">
          <PxIcon name={sc.icon} scale={2} />
          <div className="min-w-0 flex-1">
            <div className="text-xs text-lilac">{t(`day.${sc.day}`)}</div>
            <div className="truncate font-bold text-gold">{t(sc.title, vars)}{sc.vars?.name ? ` · ${sc.vars.name}` : sc.vars?.group ? ` · ${sc.vars.group}` : ''}</div>
          </div>
        </div>
        {!sc.results && <span className="px-corners pointer-events-none absolute inset-2" aria-hidden />}
        {sc.top && !riding && <TopThree top={sc.top} />}
        {!sc.results && !sc.top && !riding && speaker && (
          <span className="px-bubble px-boing absolute top-[4.25rem] left-1/2 w-max max-w-[92%] -translate-x-1/2 text-center text-sm leading-tight" key={sc.id}><b className="text-[#a3214f]">{speaker}</b> <span>{t(`wk.say.${1 + ((idx + week) % 6)}`)}</span></span>
        )}
        {!sc.results && !riding && !done && <FanChat seed={idx * 3 + week} elapsed={elapsed - VAN} />}
        {gain.fans > 0 && !sc.results && <span className="absolute right-2 bottom-2 flex items-center gap-1 rounded-lg bg-night/80 px-2 py-1 font-bold text-pink tabular-nums" data-testid="heart-count"><PxIcon name="heart" /> +{num(Math.round(gain.fans * ratio))}</span>}
        {sc.results && <ResultsBoard sc={sc} elapsed={elapsed} />}
        {riding && <VanRide left={n - idx} />}
        {done && (
          <button className="px-success absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 text-center" onClick={stop} data-testid="week-success">
            <span className="px-boing text-4xl font-bold text-snow" style={{ textShadow: '3px 3px 0 #a3214f' }}>{t('wk.done')}</span>
            {gain.fans > 0 && <span className="rounded-lg bg-white px-4 py-2 text-xl font-bold text-[#a3214f] tabular-nums">♥ {t('wk.newFans', { n: num(gain.fans) })}</span>}
            <span className="rounded-lg bg-[#1b1429] px-4 py-2 font-bold text-gold tabular-nums">{t('wk.cash')} {gain.money >= 0 ? '+' : ''}{money(gain.money)}</span>
          </button>
        )}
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
