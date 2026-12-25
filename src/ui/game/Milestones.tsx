'use client';
import { collabSides, sideName } from '@/engine/collab';
import { create } from 'zustand';
import { isAllKill } from '@/engine/chart';
import type { GameState } from '@/engine';
import { members } from '@/engine/group';
import { outfitSprite } from '@/engine/style';
import { AlbumCover, Logo } from './assets';
import { IdolSprite, PxIcon, useGameT } from './kit';
import { PerformanceView } from './PerformanceView';

export type MilestoneKind = 'pak' | 'first_no1' | 'first_win' | 'million' | 'debut' | 'solo_debut' | 'jp_debut' | 'global_debut' | 'collab' | 'award';
export interface Milestone { kind: MilestoneKind; group_id: string; release_id?: string; collab_id?: string }

export const useMilestones = create<{ queue: Milestone[]; push: (m: Milestone[]) => void; next: () => void }>((set) => ({
  queue: [],
  push: (m) => set((x) => ({ queue: [...x.queue, ...m] })),
  next: () => set((x) => ({ queue: x.queue.slice(1) })),
}));

/** Bandingkan state sebelum & sesudah minggu untuk menemukan momen penting milik agensi pemain. */
export function detectMilestones(before: GameState, after: GameState): Milestone[] {
  const out: Milestone[] = [];
  const me = after.player_agency_id;
  for (const r of Object.values(after.releases)) {
    if (r.agency_id !== me) continue;
    const prev = before.releases[r.id];
    if (isAllKill(after, r.id) && !isAllKill(before, r.id)) out.push({ kind: 'pak', group_id: r.group_id, release_id: r.id });
    else if (r.peak.melodyon === 1 && prev?.peak.melodyon !== 1 && !Object.values(before.releases).some((x) => x.group_id === r.group_id && x.peak.melodyon === 1))
      out.push({ kind: 'first_no1', group_id: r.group_id, release_id: r.id });
    if (r.physical_total >= 1_000_000 && (prev?.physical_total ?? 0) < 1_000_000) out.push({ kind: 'million', group_id: r.group_id, release_id: r.id });
  }
  for (const g of Object.values(after.groups)) {
    if (g.agency_id !== me) continue;
    const pg = before.groups[g.id];
    if (pg?.status === 'predebut' && g.status === 'active') out.push({ kind: g.type === 'solo' ? 'solo_debut' : 'debut', group_id: g.id, release_id: g.release_ids[g.release_ids.length - 1] });
    if (g.jp_debut_week && !pg?.jp_debut_week) out.push({ kind: 'jp_debut', group_id: g.id, release_id: g.release_ids[g.release_ids.length - 1] });
    if (g.global_debut_week && !pg?.global_debut_week) out.push({ kind: 'global_debut', group_id: g.id, release_id: g.release_ids[g.release_ids.length - 1] });
    if (g.trophies > 0 && (pg?.trophies ?? 0) === 0) out.push({ kind: 'first_win', group_id: g.id, release_id: g.release_ids[g.release_ids.length - 1] });
  }
  // piala penghargaan: satu pesta per grup pemenang
  const won = new Set(after.awards.slice(before.awards.length).map((a) => a.winner_group).filter((id) => after.groups[id]?.agency_id === me));
  for (const id of won) out.push({ kind: 'award', group_id: id });
  // kolab selesai minggu ini → pop-up hasil seperti selesai produksi
  for (const c of Object.values(after.collabs)) {
    if (c.status !== 'released' || before.collabs[c.id]?.status === 'released') continue;
    const gid = c.group_ids.find((id) => after.groups[id]?.agency_id === me) ?? c.group_ids[0]!;
    out.push({ kind: 'collab', group_id: gid, release_id: c.release_id, collab_id: c.id });
  }
  return out;
}

/** Gaya per jenis momen: warna latar, sinar, ikon, judul. */
/** Momen yang dirayakan dengan pesta di atap agensi. */
const PARTY: MilestoneKind[] = ['debut', 'solo_debut', 'first_win', 'first_no1', 'pak', 'award'];
const STYLE: Record<MilestoneKind, { bg: string; ray: string; icon: string; border: string }> = {
  pak: { bg: 'linear-gradient(160deg,#3B1F00,#FFC857 45%,#FF6FA8 75%,#4FA3FF)', ray: '#FFF6A8', icon: 'crown', border: '#FFC857' },
  first_no1: { bg: 'linear-gradient(160deg,#3A0F2A,#FF6FA8 60%,#FFC857)', ray: '#FFD6E8', icon: 'chart', border: '#FF6FA8' },
  first_win: { bg: 'linear-gradient(160deg,#1F2A10,#5ED6A0 55%,#FFC857)', ray: '#E6FFF2', icon: 'trophy', border: '#5ED6A0' },
  million: { bg: 'linear-gradient(160deg,#20242E,#C0C0C8 50%,#F4EEFF)', ray: '#FFFFFF', icon: 'disc', border: '#E8ECF5' },
  debut: { bg: 'linear-gradient(160deg,#1B1429,#7A5FA3 50%,#FF6FA8)', ray: '#FFC857', icon: 'star', border: '#B39DDB' },
  solo_debut: { bg: 'linear-gradient(160deg,#1B1429,#4FA3FF 50%,#B39DDB)', ray: '#9BE7FF', icon: 'user', border: '#4FA3FF' },
  jp_debut: { bg: 'linear-gradient(160deg,#2A0E18,#E0475B 45%,#F4EEFF)', ray: '#FFD6DC', icon: 'plane', border: '#E0475B' },
  global_debut: { bg: 'linear-gradient(160deg,#0E1A3A,#2B5FD9 45%,#9BE7FF)', ray: '#CDEBFF', icon: 'plane', border: '#4FA3FF' },
  award: { bg: 'linear-gradient(160deg,#2A1408,#D99A2B 50%,#FFE08A)', ray: '#FFF6C8', icon: 'trophy', border: '#FFC857' },
  collab: { bg: 'linear-gradient(160deg,#0E1A2E,#4FA3FF 45%,#FF6FA8)', ray: '#F4EEFF', icon: 'collab', border: '#4FA3FF' },
};

/** Pop-up momen penting dengan gaya khusus (PAK, #1 pertama, menang pertama, million seller, debut). */
export function MilestoneModal({ s }: { s: GameState }) {
  const { t, num, money } = useGameT();
  const m = useMilestones((x) => x.queue[0]);
  const next = useMilestones((x) => x.next);
  if (!m) return null;
  const g = s.groups[m.group_id];
  if (!g) return <button className="px-btn fixed bottom-4 left-1/2 z-[75] -translate-x-1/2" onClick={next}>{t('ms.ok')}</button>;
  const r = m.release_id ? s.releases[m.release_id] : undefined;
  const st = STYLE[m.kind];
  const c = m.collab_id ? s.collabs[m.collab_id] : undefined;
  const ms = (c ? collabSides(c).flatMap((sd) => (sd.idol_id && s.idols[sd.idol_id] ? [s.idols[sd.idol_id]!] : s.groups[sd.group_id] ? members(s, s.groups[sd.group_id]!).slice(0, 4) : [])) : members(s, g)).slice(0, 8);
  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center bg-[#0b0712]/90 p-3" role="dialog" aria-modal aria-label={t(`ms.${m.kind}`)} data-testid="milestone">
      <div className="relative flex max-h-full w-full max-w-md flex-col items-center gap-3 overflow-x-hidden overflow-y-auto border-4 p-4 text-center" style={{ background: st.bg, borderColor: st.border, animation: 'px-pop .45s both' }}>
        {/* sinar berputar */}
        <div className="px-rays pointer-events-none absolute top-1/2 left-1/2 h-[200%] w-[200%] -translate-x-1/2 -translate-y-1/2 opacity-30" aria-hidden
          style={{ background: `repeating-conic-gradient(${st.ray} 0 10deg, transparent 10deg 20deg)` }} />
        <div className="relative flex items-center gap-2">
          <PxIcon name={st.icon} scale={3} />
          <span className="px-shine text-sm font-bold tracking-widest text-snow drop-shadow">{t('ms.kicker')}</span>
          <PxIcon name={st.icon} scale={3} />
        </div>
        <h2 className="px-shine relative text-3xl leading-tight font-bold text-snow" style={{ textShadow: '3px 3px 0 #1b1429' }}>{t(`ms.${m.kind}`)}</h2>
        {c ? (
          <div className="relative flex items-center gap-2 bg-night/60 px-2 py-1">
            {collabSides(c).map((sd, k) => { const x = s.groups[sd.group_id]; return x ? <span key={sd.group_id} className="flex items-center gap-2">{k > 0 && <b className="text-xl text-gold">×</b>}<Logo name={sideName(s, sd)} color={x.official_colors[0]!} style={x.logo_style} scale={1} /></span> : null; })}
          </div>
        ) : <div className="relative bg-night/60 px-2 py-1"><Logo name={g.name} color={g.official_colors[0]!} style={g.logo_style} scale={2} /></div>}
        {c?.result && (
          <div className="relative grid w-full grid-cols-3 gap-1 text-xs" data-testid="collab-result">
            <span className="bg-night/70 p-1 text-snow"><b className="block text-base text-mint">+{num(c.result.fans_gain)}</b>{t('ms.fans')}</span>
            <span className="bg-night/70 p-1 text-snow"><b className="block text-base text-gold">+{c.result.buzz}</b>{t('ms.buzz')}</span>
            <span className="bg-night/70 p-1 text-snow"><b className="block text-base text-gold">{money(c.result.revenue)}</b>{t('ms.revenue')}</span>
            {r && <span className="col-span-3 bg-night/70 p-1 text-snow">{t('ms.collabSong', { grade: r.score.grade, total: Math.round(r.score.total) })}</span>}
            {c.result.fan_war && <span className="col-span-3 bg-ruby/70 p-1 text-snow">{t('ms.fanWar')}</span>}
          </div>
        )}
        {r && <div className="relative flex items-center gap-2 bg-night/70 p-2"><AlbumCover s={s} g={g} title={r.title} concept={r.concept} seed={r.cover_seed} scale={1} /><b className="text-snow">“{r.title}”</b></div>}
        {m.kind === 'pak' && (
          <div className="relative flex flex-wrap justify-center gap-1">
            {(['melodyon', 'global', 'cirque'] as const).map((c) => <span key={c} className="bg-gold px-2 py-0.5 text-xs font-bold text-[#1b1429]">#1 {t(`chart.${c}`)}</span>)}
          </div>
        )}
        {PARTY.includes(m.kind) ? (
          <div className="relative w-full" data-testid="rooftop-party">
            <PerformanceView options={{ backdrop: 'rooftop_party', anim: 'celebrate', confetti: true, members: ms.map((i) => ({ id: i.id, app: i.appearance, outfit: outfitSprite(i, 'stage') })) }} className="h-52 w-full" />
          </div>
        ) : (
          <div className="relative flex flex-wrap items-end justify-center gap-1">
            {ms.map((i) => <IdolSprite key={i.id} app={i.appearance} outfit={outfitSprite(i, 'stage')} anim="celebrate" scale={2} />)}
          </div>
        )}
        <p className="relative bg-night/70 px-2 py-1 text-sm text-snow">{t(`ms.${m.kind}.d`, { group: g.name, title: r?.title ?? '', type: c ? t(`collab.${c.type}`) : '' })}</p>
        <button className="px-btn gold relative" onClick={next} data-testid="milestone-ok">{t('ms.ok')}</button>
      </div>
    </div>
  );
}

if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as { __kasMilestones: typeof useMilestones }).__kasMilestones = useMilestones;
