'use client';
import { releaseArtist, releasePerformers } from '@/engine/collab';
import { idolTag } from '@/engine/idol';
import { useEffect, useState, type ReactNode } from 'react';
import { create } from 'zustand';
import type { AwardResult, GameState } from '@/engine';
import { members } from '@/engine/group';
import { CEREMONIES, DAESANG } from '@/engine/stage';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { useSettings } from '../settings';
import { AlbumCover, Logo } from './assets';
import { Modal, Portrait, PxIcon, useGameT } from './kit';
import { PerformanceView } from './PerformanceView';
import { AwardCeremony } from './AwardCeremony';

/** Antrean upacara award yang perlu diputar (setelah minggu upacara selesai). */
export interface AwardShowItem { ceremony: string; year: number; groups: string[]; idols: string[]; stage: string[] }
export const useAwardShow = create<{ queue: AwardShowItem[]; push: (q: AwardShowItem) => void; next: () => void }>((set) => ({
  queue: [],
  push: (q) => set((x) => ({ queue: x.queue.some((y) => y.ceremony === q.ceremony && y.year === q.year) ? x.queue : [...x.queue, q] })),
  next: () => set((x) => ({ queue: x.queue.slice(1) })),
}));

const ALWAYS = ['best_selling_album', 'best_streaming_song'];

function agencyOf(s: GameState, e: { group: string; idol?: string }) {
  return e.idol ? s.idols[e.idol]?.agency_id : s.groups[e.group]?.agency_id;
}

/** Kategori yang ditampilkan: yang melibatkan agensi kita (3 besar) + album terlaris & lagu streaming terbanyak. */
export function showCategories(s: GameState, ceremony: string, year: number): AwardResult[] {
  const list = s.awards.filter((a) => a.ceremony === ceremony && a.year === year && a.top?.length);
  const pick = list.filter((a) => ALWAYS.includes(a.category) || a.top!.some((e) => agencyOf(s, e) === s.player_agency_id));
  return pick.sort((a, b) => Number(DAESANG.includes(a.category)) - Number(DAESANG.includes(b.category)) || Number(ALWAYS.includes(b.category)) - Number(ALWAYS.includes(a.category)));
}

/** Pop-up undangan upacara: hadir atau tidak. */
export function AwardInviteModal({ s }: { s: GameState }) {
  const { t } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const inv = s.award_invite;
  if (!inv || inv.week !== s.week || inv.status !== 'pending') return null;
  const cer = CEREMONIES.find((c) => c.id === inv.ceremony);
  return (
    <Modal title={t('awi.title')}
      actions={
        <>
          <button className="px-btn secondary" onClick={() => dispatch({ type: 'respond_award_invite', attend: false })} data-testid="award-decline">{t('awi.decline')}</button>
          <button className="px-btn gold" onClick={() => dispatch({ type: 'respond_award_invite', attend: true })} data-testid="award-attend"><PxIcon name="check" /> {t('awi.attend')}</button>
        </>
      }>
      <div className="flex flex-col items-center gap-2 text-center">
        <div className="flex items-center gap-2 border-4 border-gold bg-night px-3 py-2" style={{ background: 'linear-gradient(#3B2A1A,#1b1429)' }}>
          <PxIcon name="trophy" scale={3} />
          <div>
            <div className="text-xl font-bold text-gold">{t(`ceremony.${inv.ceremony}`)}</div>
            {cer && <div className="text-sm text-lilac">{t(`aw.kind.${cer.kind}`)}</div>}
          </div>
        </div>
        <p>{t('awi.body')}</p>
        <div className="flex flex-wrap justify-center gap-2">
          {inv.group_ids.map((id) => { const g = s.groups[id]; return g ? <span key={id} className="flex items-center gap-1 bg-night/70 px-2 py-1"><Logo name={g.name} color={g.official_colors[0]!} style={g.logo_style} scale={1} /> {g.name}</span> : null; })}
          {inv.idol_ids.slice(0, 6).map((id) => { const i = s.idols[id]; return i ? <span key={id} className="flex flex-col items-center text-xs"><Portrait app={i.appearance} outfit={outfitSprite(i)} scale={1} />{idolTag(s, i)}</span> : null; })}
        </div>
        <p className="text-xs text-lilac">{t('awi.onlyNominees')}</p>
        <ul className="w-full text-left text-sm">
          <li className="text-mint">✓ {t('awi.attendFx')}</li>
          <li className="text-ruby">✗ {t('awi.declineFx')}</li>
        </ul>
      </div>
    </Modal>
  );
}

function NomineeLabel({ s, e }: { s: GameState; e: NonNullable<AwardResult['top']>[number] }) {
  const g = s.groups[e.group];
  const i = e.idol ? s.idols[e.idol] : undefined;
  const r = e.release ? s.releases[e.release] : undefined;
  return (
    <div className="flex min-w-0 items-center gap-2">
      {i ? <Portrait app={i.appearance} outfit={outfitSprite(i)} scale={1} /> : r && g ? <AlbumCover s={s} g={g} title={r.title} concept={r.concept} seed={r.cover_seed} scale={0.5} /> : g ? <Logo name={g.name} color={g.official_colors[0]!} style={g.logo_style} scale={1} /> : null}
      <div className="min-w-0">
        <b className="block truncate">{i ? idolTag(s, i) : r ? `“${r.title}”` : g?.name ?? '?'}</b>
        <span className="block truncate text-xs text-lilac">{i ? g?.name ?? '' : r ? releaseArtist(s, r) : ''}</span>
      </div>
    </div>
  );
}

/** Upacara award lengkap untuk acara yang dihadiri (lihat AwardCeremony). */
export function AwardShowOverlay({ s }: { s: GameState }) {
  const q = useAwardShow((x) => x.queue[0]);
  if (!q) return null;
  return <AwardCeremony key={`${q.ceremony}|${q.year}`} s={s} q={q} />;
}

export function CategoryView({ s, q, cat, step, total, onNext, onSkip, heading, title, extra, mc }: { s: GameState; q: { ceremony: string; year: number }; cat: AwardResult; step: number; total: number; onNext: () => void; onSkip: () => void; heading?: string; title?: string; extra?: ReactNode; mc?: string }) {
  const { t, num } = useGameT();
  const reduce = useSettings((x) => x.reduceMotion);
  // dengan MC: pembacaan nominasi (kartu muncul satu per satu) → "dan pemenangnya…" (bar terisi) → juara
  const [phase, setPhase] = useState<'intro' | 'bars' | 'winner'>(mc ? 'intro' : 'bars');
  const [fill, setFill] = useState(false);
  useEffect(() => {
    const lead = mc && !reduce ? 2600 : 0;
    const z = mc ? setTimeout(() => setPhase('bars'), lead) : undefined;
    const a = setTimeout(() => setFill(true), reduce ? 0 : lead + 150);
    const b = setTimeout(() => setPhase('winner'), reduce ? 300 : lead + 3400);
    return () => { clearTimeout(a); clearTimeout(b); if (z) clearTimeout(z); };
  }, [reduce, mc]);
  const top = cat.top!;
  const max = Math.max(...top.map((e) => e.score), 1);
  const winner = top[0]!;
  const mine = agencyOf(s, winner) === s.player_agency_id;
  const stageMembers = winner.idol ? [s.idols[winner.idol]].filter((x) => !!x) : winner.release && s.releases[winner.release] ? releasePerformers(s, s.releases[winner.release]!, 8) : s.groups[winner.group] ? members(s, s.groups[winner.group]!) : [];
  const big = DAESANG.includes(cat.category);
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0b0712]/90 p-3" role="dialog" aria-modal aria-label={t(`ceremony.${q.ceremony}`)} data-testid="award-show">
      <div className="flex max-h-full w-full max-w-xl flex-col gap-2 overflow-y-auto border-4 border-gold p-3" style={{ background: 'radial-gradient(circle at 50% 0%, #5A3B7A 0%, #1b1429 60%)' }}>
        <div className="flex items-center gap-2">
          <PxIcon name="trophy" scale={2} />
          <div className="flex-1">
            <div className="font-bold text-gold">{heading ?? `${t(`ceremony.${q.ceremony}`)} ${q.year}`}</div>
            <div className="text-xs text-lilac">{t('aws.step', { n: step + 1, total })}</div>
          </div>
          <button className="px-btn secondary" onClick={onSkip}>{t('aws.skip')}</button>
        </div>
        <div className={`border-4 px-2 py-1 text-center text-xl font-bold ${big ? 'border-gold bg-gold text-[#1b1429]' : 'border-pink bg-pink/30 text-snow'}`}>{big ? '★ ' : ''}{title ?? t(`award.${cat.category}`)}</div>
        {extra}
        {mc && phase !== 'winner' && (
          <div className="flex items-start gap-2 border-l-4 border-gold bg-night/80 px-2 py-1" data-testid="mc-line">
            <PxIcon name="mic" />
            <p className="text-sm"><b className="text-gold">{mc}:</b> {phase === 'intro' ? t('cer.readNominees', { cat: title ?? t(`award.${cat.category}`) }) : <span className="animate-pulse">{t('cer.andWinner')}</span>}</p>
          </div>
        )}

        {phase === 'winner' && (
          <div className="relative" style={{ animation: 'px-pop .4s both' }}>
            <PerformanceView options={{ backdrop: 'award', anim: 'celebrate', members: stageMembers.map((i) => ({ id: i!.id, app: i!.appearance, outfit: outfitSprite(i!, 'stage') })), crowd: 0.9, confetti: true, accent: '#FFC857' }} className="aspect-video max-h-[30dvh] w-full" />
            <div className="absolute inset-x-2 bottom-2 flex items-center gap-2 bg-night/85 px-2 py-1">
              <PxIcon name="crown" />
              <span className="min-w-0 flex-1 truncate font-bold text-gold">{t('aws.winner')}: <NomineeName s={s} e={winner} /></span>
              {mine && <span className="bg-pink px-1 text-xs font-bold">{t('chart.ours')}</span>}
            </div>
          </div>
        )}

        <ol className="flex flex-col gap-2" data-testid="award-nominees">
          {top.map((e, k) => {
            const ours = agencyOf(s, e) === s.player_agency_id;
            const win = phase === 'winner' && k === 0;
            const pct = (e.score / max) * 100;
            return (
              <li key={k} className={`flex flex-col gap-1 border-4 p-1.5 ${win ? 'border-gold bg-gold/20 shadow-[0_0_14px_#FFC857]' : ours ? 'border-pink bg-pink/15' : 'border-night bg-night/70'}`} style={mc ? { animation: 'px-pop .4s both', animationDelay: `${k * 700}ms` } : undefined}>
                <div className="flex items-center gap-2">
                  <span className="w-6 text-center font-bold text-lilac">{phase === 'winner' ? k + 1 : '?'}</span>
                  <div className="min-w-0 flex-1"><NomineeLabel s={s} e={e} /></div>
                  {win && <PxIcon name="trophy" scale={2} />}
                </div>
                <div className="h-4 w-full bg-night" aria-hidden>
                  <div className="h-full" style={{ width: fill ? `${pct}%` : '0%', background: win ? '#FFC857' : ours ? '#FF6FA8' : '#7A5FA3', transition: `width ${2.6 + k * 0.2}s cubic-bezier(.2,.8,.2,1)` }} />
                </div>
                {phase === 'winner' && <span className="text-right text-xs text-lilac">{t('aws.points', { n: num(Math.round(e.score)) })}</span>}
              </li>
            );
          })}
        </ol>
        <button className="px-btn gold" disabled={phase !== 'winner'} onClick={onNext} data-testid="award-next">{step + 1 < total ? t('aws.next') : t('aws.finish')}</button>
      </div>
    </div>
  );
}

function NomineeName({ s, e }: { s: GameState; e: NonNullable<AwardResult['top']>[number] }) {
  const g = s.groups[e.group];
  const i = e.idol ? s.idols[e.idol] : undefined;
  const r = e.release ? s.releases[e.release] : undefined;
  return <>{i ? idolTag(s, i) : r ? `${releaseArtist(s, r)} · “${r.title}”` : g?.name ?? '?'}</>;
}
