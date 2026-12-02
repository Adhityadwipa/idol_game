'use client';
import { useEffect, useState } from 'react';
import type { GameState, Idol, WorkResult } from '@/engine';
import { calendar } from '@/engine/core';
import { brandById } from '@/engine/brands';
import { gigById } from '@/engine/gigs';
import { idolTag } from '@/engine/idol';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { useSettings } from '../settings';
import { BrandLogo, Logo } from './assets';
import { Overlay, Portrait, PxIcon, Tag, useGameT } from './kit';

const GRADE_TONE = { flop: 'ruby', normal: 'violet', good: 'mint', hit: 'gold' } as const;
const GRADE_COLOR = { flop: '#E04F5F', normal: '#B9A6E0', good: '#5FD3A0', hit: '#FFC857' } as const;

/** Bentuk "media" tiap metrik: sampul majalah, layar TV, poster film, dll. */
const FRAME: Record<string, { bg: string; ink: string; icon: string; label: string }> = {
  copies: { bg: 'linear-gradient(#F4EEFF,#E7D9FF)', ink: '#1b1429', icon: 'news', label: 'work.frame.magazine' },
  rating: { bg: 'linear-gradient(#24324F,#0F1626)', ink: '#F4EEFF', icon: 'tv', label: 'work.frame.tv' },
  views: { bg: 'linear-gradient(#3A1D3F,#14101F)', ink: '#F4EEFF', icon: 'film', label: 'work.frame.online' },
  audience: { bg: 'linear-gradient(#5A1F2B,#1b1429)', ink: '#FFC857', icon: 'film', label: 'work.frame.poster' },
  streams: { bg: 'linear-gradient(#1F4A3C,#10241D)', ink: '#F4EEFF', icon: 'music', label: 'work.frame.music' },
  listeners: { bg: 'linear-gradient(#4A3A1F,#211A0E)', ink: '#F4EEFF', icon: 'radio', label: 'work.frame.radio' },
  sales: { bg: 'linear-gradient(#FFF4D6,#F6DFA0)', ink: '#1b1429', icon: 'gift', label: 'work.frame.brand' },
  impressions: { bg: 'linear-gradient(#FFE1EE,#F7B8D3)', ink: '#1b1429', icon: 'camera', label: 'work.frame.photo' },
};

export function useWorkLabel() {
  const { t, num } = useGameT();
  const kindLabel = (r: WorkResult) => (r.kind.startsWith('brand_') ? t(`work.${r.kind}`) : gigById(r.kind) ? t(`gig.${r.kind}`) : t(`offer.${r.kind}`));
  const value = (metric: string, v: number) => (metric === 'rating' ? `${v.toFixed(1)}%` : metric === 'lift' ? `+${v}%` : num(v));
  return { kindLabel, value };
}

/** Angka yang naik dari 0 (dimatikan bila "kurangi gerakan"). */
function CountUp({ to, fmt }: { to: number; fmt: (v: number) => string }) {
  const reduce = useSettings((x) => x.reduceMotion);
  const [k, setK] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const tm = window.setInterval(() => setK((x) => { if (x >= 19) window.clearInterval(tm); return Math.min(20, x + 1); }), 40);
    return () => window.clearInterval(tm);
  }, [to, reduce]);
  const v = reduce || k >= 20 ? to : to * (1 - (1 - k / 20) ** 3);
  return <>{fmt(v)}</>;
}

function cast(s: GameState, r: WorkResult): Idol[] {
  return r.idol_ids.map((id) => s.idols[id]).filter((i): i is Idol => !!i);
}

/** Satu "media" hasil kegiatan. */
function WorkCover({ s, r, big }: { s: GameState; r: WorkResult; big?: boolean }) {
  const { t } = useGameT();
  const { kindLabel, value } = useWorkLabel();
  const f = FRAME[r.metric] ?? FRAME.views!;
  const people = cast(s, r);
  const brand = r.brand_id ? brandById(r.brand_id) : undefined;
  const g = r.group_id ? s.groups[r.group_id] : undefined;
  const fmt = (v: number) => value(r.metric, r.metric === 'rating' ? Math.round(v * 10) / 10 : Math.round(v));
  return (
    <div className="flex flex-col gap-1 border-4 border-night p-2" style={{ background: f.bg, color: f.ink }} data-testid="work-cover">
      <div className="flex items-center gap-2">
        <PxIcon name={f.icon} />
        <span className="min-w-0 flex-1 truncate text-xs font-bold uppercase tracking-wider">{t(f.label)} · {kindLabel(r)}</span>
        <Tag tone={GRADE_TONE[r.grade]}>{t(`work.grade.${r.grade}`)}</Tag>
      </div>
      {r.title && <div className={`truncate font-bold ${big ? 'text-2xl' : 'text-lg'}`} style={{ textShadow: f.ink === '#1b1429' ? 'none' : '2px 2px 0 #1b1429' }}>{r.metric === 'copies' ? r.title.toUpperCase() : `“${r.title}”`}</div>}
      <div className="flex items-end gap-2">
        <div className="flex flex-wrap items-end gap-1">
          {brand && <BrandLogo brand={brand} scale={1} />}
          {g && people.length > 3 && <Logo name={g.name} color={g.official_colors[0]!} style={g.logo_style} scale={1} />}
          {people.slice(0, big ? 5 : 3).map((i) => <Portrait key={i.id} app={i.appearance} outfit={outfitSprite(i, 'stage')} scale={big && people.length <= 2 ? 2 : 1} />)}
        </div>
        <div className="ml-auto min-w-0 text-right">
          <div className={`font-bold leading-none ${big ? 'text-3xl' : 'text-xl'}`} style={{ color: f.ink === '#1b1429' ? '#5A2245' : GRADE_COLOR[r.grade] }}>
            {big ? <CountUp to={r.value} fmt={fmt} /> : fmt(r.value)}
          </div>
          <div className="text-xs">{t(`work.m.${r.metric}`)}</div>
          {r.metric2 && r.value2 !== undefined && <div className="text-xs font-bold">{value(r.metric2, r.value2)} {t(`work.m.${r.metric2}`)}</div>}
        </div>
      </div>
      <div className="truncate text-xs opacity-80">{g ? g.name : people.map((i) => idolTag(s, i)).join(', ')}</div>
    </div>
  );
}

/** Pop-up pemberitahuan hasil kegiatan minggu ini, dipisah per grup / idol. */
export function WorkResultsModal({ s }: { s: GameState }) {
  const { t } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const ids = s.work_popups ?? [];
  const list = ids.map((id) => (s.work_results ?? []).find((r) => r.id === id)).filter((r): r is WorkResult => !!r);
  const [k, setK] = useState(0);
  if (!list.length) return null;
  const r = list[Math.min(k, list.length - 1)]!;
  const last = k >= list.length - 1;
  const close = () => { setK(0); void dispatch({ type: 'dismiss_work_results' }); };
  return (
    <Overlay label={t('work.title')} testid="work-popup">
      <div className="flex max-h-[92dvh] w-full max-w-md flex-col gap-2 overflow-y-auto border-4 border-gold bg-[#1b1429] p-3" style={{ animation: 'px-pop .35s both' }}>
        <div className="flex items-center gap-2">
          <PxIcon name="chart" scale={2} />
          <div className="min-w-0 flex-1">
            <div className="font-bold text-gold">{t('work.title')}</div>
            <div className="text-xs text-lilac">{t('work.count', { n: k + 1, total: list.length })}</div>
          </div>
        </div>
        <WorkCover key={r.id} s={s} r={r} big />
        <p className="text-sm">{t(`work.grade.${r.grade}.d`)}</p>
        <p className="text-xs text-lilac">{t('work.saved')}</p>
        <div className="flex gap-2">
          <button className="px-btn secondary flex-1" onClick={close} data-testid="work-close">{t('work.closeAll')}</button>
          <button className="px-btn gold flex-1" onClick={() => (last ? close() : setK(k + 1))} data-testid="work-next">{last ? 'OK' : t('cer.next')}</button>
        </div>
      </div>
    </Overlay>
  );
}

/** Catatan hasil kegiatan di profil idol / grup. */
export function WorkLog({ s, list, noTitle }: { s: GameState; list: WorkResult[]; noTitle?: boolean }) {
  const { t } = useGameT();
  const { kindLabel, value } = useWorkLabel();
  const [all, setAll] = useState(false);
  const best = [...list].sort((a, b) => ['flop', 'normal', 'good', 'hit'].indexOf(b.grade) - ['flop', 'normal', 'good', 'hit'].indexOf(a.grade))[0];
  const shown = all ? list : list.slice(0, 6);
  const wk = (w: number) => { const c = calendar(Math.max(1, w)); return t('hud.week', { year: c.year, month: t(`month.${c.month}`), week: c.weekOfMonth }); };
  return (
    <div data-testid="work-log">
      {!noTitle && <h3 className="mb-1 flex items-center gap-1 font-bold text-gold"><PxIcon name="chart" /> {t('work.log')}</h3>}
      {list.length ? (
        <>
          <div className="mb-2 flex flex-wrap gap-1 text-xs">
            <Tag tone="sky">{t('work.total', { n: list.length })}</Tag>
            <Tag tone="gold">{t('work.hits', { n: list.filter((r) => r.grade === 'hit').length })}</Tag>
          </div>
          {best && <div className="mb-2"><div className="mb-1 text-xs text-lilac">{t('work.best')}</div><WorkCover s={s} r={best} /></div>}
          <ul className="flex flex-col gap-1">
            {shown.map((r) => (
              <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-2 border-violet bg-night/60 p-1 text-sm">
                <div className="min-w-0">
                  <div className="truncate font-bold">{kindLabel(r)}{r.title ? ` · ${r.title}` : ''}</div>
                  <div className="truncate text-xs text-lilac">{wk(r.week)}{r.group_id ? '' : ` · ${cast(s, r).map((i) => i.stage_name).join(', ')}`}</div>
                </div>
                <div className="text-right">
                  <b style={{ color: GRADE_COLOR[r.grade] }}>{value(r.metric, r.value)}</b>
                  <div className="text-xs text-lilac">{t(`work.m.${r.metric}`)}</div>
                </div>
              </li>
            ))}
          </ul>
          {list.length > 6 && <button className="px-btn secondary mt-1 w-full" onClick={() => setAll(!all)}>{all ? t('work.less') : t('work.more', { n: list.length - 6 })}</button>}
        </>
      ) : <p className="text-sm text-lilac">{t('work.none')}</p>}
    </div>
  );
}
