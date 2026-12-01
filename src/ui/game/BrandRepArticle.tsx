'use client';
import { useState } from 'react';
import { idolTag } from '@/engine/idol';
import { create } from 'zustand';
import type { GameState } from '@/engine';
import type { RepGroup, RepPerson } from '@/engine/reputation';
import { outfitSprite } from '@/engine/style';
import { Logo } from './assets';
import { Modal, Portrait, PxIcon, useGameT } from './kit';

/** Antrean artikel brand reputasi (muncul di awal bulan). */
export const useBrandRepArticle = create<{ week: number | null; open: (w: number) => void; close: () => void }>((set) => ({
  week: null,
  open: (week) => set({ week }),
  close: () => set({ week: null }),
}));

type GFilter = 'all' | 'boy' | 'girl';
const MEDAL = ['#FFC857', '#D9DEE8', '#E39B5B'];

function Move({ now, prev }: { now: number; prev: number | null }) {
  if (prev === null) return <span className="text-xs text-mint">NEW</span>;
  if (prev === now) return <span className="text-xs text-lilac">–</span>;
  return prev > now ? <span className="text-xs text-mint">▲{prev - now}</span> : <span className="text-xs text-ruby">▼{now - prev}</span>;
}

/** Isi artikel: tab grup / individu, filter campuran / boy / girl, 10 besar dengan poin. */
export function BrandRepBody({ s }: { s: GameState }) {
  const { t, num } = useGameT();
  const rep = s.brand_rep;
  const [tab, setTab] = useState<'group' | 'person'>('group');
  const [f, setF] = useState<GFilter>('all');
  if (!rep) return <p className="text-lilac">{t('brep.none')}</p>;
  const groups = rep.groups.filter((g) => f === 'all' || g.line === f).slice(0, 10);
  const people = rep.people.filter((p) => f === 'all' || (f === 'girl' ? p.gender === 'female' : p.gender === 'male')).slice(0, 10);
  const top = tab === 'group' ? (groups[0] ? s.groups[groups[0].id]?.name : '') : people[0] ? nameOf(s, people[0]) : '';
  const max = Math.max(1, ...(tab === 'group' ? groups : people).map((x) => x.pts));
  const isMine = (x: RepGroup | RepPerson) => (tab === 'group' ? s.groups[x.id]?.agency_id : s.idols[x.id]?.agency_id) === s.player_agency_id;
  return (
    <div className="flex flex-col gap-2">
      <div className="border-l-4 border-gold bg-night/70 p-2">
        <div className="text-xs text-lilac">{t('brep.kicker', { y: rep.year, m: t(`month.${rep.month}`) })}</div>
        <h3 className="text-lg leading-tight font-bold text-snow">{t(tab === 'group' ? 'brep.headG' : 'brep.headP', { name: top ?? '-', m: t(`month.${rep.month}`) })}</h3>
        <p className="text-xs text-lilac">{t('brep.method')}</p>
      </div>
      <div className="grid grid-cols-2 gap-1" role="tablist">
        {(['group', 'person'] as const).map((k) => (
          <button key={k} role="tab" aria-selected={tab === k} className={`px-btn ${tab === k ? '' : 'secondary'}`} onClick={() => setTab(k)} data-testid={`brep-tab-${k}`}>{t(`brep.tab.${k}`)}</button>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-1">
        {(['all', 'boy', 'girl'] as const).map((k) => (
          <button key={k} aria-pressed={f === k} className={`min-h-11 border-4 text-sm font-bold ${f === k ? 'border-snow' : 'border-night'} ${k === 'boy' ? 'bg-sky text-[#1b1429]' : k === 'girl' ? 'bg-pink text-snow' : 'bg-violet text-snow'}`} onClick={() => setF(k)} data-testid={`brep-f-${k}`}>
            {t(tab === 'group' ? `brep.fg.${k}` : `brep.fp.${k}`)}
          </button>
        ))}
      </div>
      <ol className="flex flex-col gap-1" data-testid="brep-list">
        {(tab === 'group' ? groups : people).map((x, k) => {
          const mine = isMine(x);
          const g = tab === 'group' ? s.groups[x.id] : undefined;
          const i = tab === 'person' ? s.idols[x.id] : undefined;
          return (
            <li key={x.id} className={`flex items-center gap-2 p-1 ${mine ? 'border-2 border-gold bg-pink/30' : 'bg-night/60'}`}>
              <b className="flex h-8 w-8 shrink-0 items-center justify-center" style={k < 3 ? { background: MEDAL[k], color: '#1b1429' } : { color: '#FFC857' }}>{k + 1}</b>
              {g ? <Logo name={g.name} color={g.official_colors[0]!} style={g.logo_style} scale={1} /> : i ? <Portrait app={i.appearance} outfit={outfitSprite(i)} scale={1} /> : <span className="flex h-8 w-8 items-center justify-center bg-violet"><PxIcon name={KIND_ICON[(x as RepPerson).kind] ?? 'star'} /></span>}
              <div className="min-w-0 flex-1">
                <b className="block truncate">{g ? g.name : nameOf(s, x as RepPerson)}</b>
                <span className="block truncate text-xs text-lilac">{g ? t(`brep.line.${(x as RepGroup).line}`) : subOf(s, x as RepPerson, t)}</span>
                <span className="mt-0.5 block h-1.5 bg-night"><span className="block h-full bg-gold" style={{ width: `${(x.pts / max) * 100}%` }} /></span>
              </div>
              <div className="text-right">
                <b className="block text-sm tabular-nums text-gold">{num(x.pts)}</b>
                <Move now={k + 1} prev={x.prev} />
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

const KIND_ICON: Record<string, string> = { actor: 'film', singer: 'mic', mc: 'tv', model: 'camera', comedian: 'heart', idol: 'star' };

function nameOf(s: GameState, p: RepPerson): string {
  return p.kind === 'idol' ? (s.idols[p.id] ? idolTag(s, s.idols[p.id]!) : undefined) ?? '?' : p.name ?? '?';
}
function subOf(s: GameState, p: RepPerson, t: (k: string, v?: Record<string, string | number>) => string): string {
  if (p.kind !== 'idol') return t(`brep.kind.${p.kind}${p.kind === 'actor' && p.gender === 'female' ? 'f' : ''}`);
  const i = s.idols[p.id];
  const g = i?.group_ids.map((id) => s.groups[id]).find(Boolean);
  return `${t('brep.kind.idol')}${g ? ` · ${g.name}` : ''}`;
}

/** Pop-up artikel di awal bulan. */
export function BrandRepModal({ s }: { s: GameState }) {
  const { t } = useGameT();
  const week = useBrandRepArticle((x) => x.week);
  const close = useBrandRepArticle((x) => x.close);
  if (week === null || !s.brand_rep) return null;
  return (
    <Modal title={t('brep.title')} onClose={close} wide actions={<button className="px-btn" onClick={close} data-testid="brep-close">{t('common.close')}</button>}>
      <BrandRepBody s={s} />
    </Modal>
  );
}
