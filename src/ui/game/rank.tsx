'use client';
import { rankOf, SKILL_RANKS, type SkillRank } from '@/engine/idol';
import { artistGradeInfo } from '@/engine/grade';

/** Warna tiap rank (F → SSS) agar mudah dibedakan di profil & kartu. */
export const RANK_STYLE: Record<SkillRank, { bg: string; fg: string; hex: string }> = {
  F: { bg: '#8a8a9a', fg: '#1b1429', hex: '#8a8a9a' },
  E: { bg: '#b07a52', fg: '#1b1429', hex: '#b07a52' },
  D: { bg: '#5ed6a0', fg: '#1b1429', hex: '#5ed6a0' },
  C: { bg: '#2fa8a0', fg: '#ffffff', hex: '#2fa8a0' },
  B: { bg: '#4fa3ff', fg: '#1b1429', hex: '#4fa3ff' },
  A: { bg: '#a06cff', fg: '#ffffff', hex: '#a06cff' },
  S: { bg: '#ffc857', fg: '#1b1429', hex: '#ffc857' },
  SS: { bg: '#ff3e7f', fg: '#ffffff', hex: '#ff3e7f' },
  SSS: { bg: 'linear-gradient(90deg,#ff3e7f,#ffc857,#5ed6a0,#4fa3ff,#a06cff)', fg: '#1b1429', hex: '#ffffff' },
};

export function RankBadge({ rank, small, title }: { rank: SkillRank; small?: boolean; title?: string }) {
  const st = RANK_STYLE[rank];
  return (
    <span
      className={`inline-block text-center font-bold shadow-[inset_0_-2px_0_0_rgba(0,0,0,0.25)] ${small ? 'min-w-7 px-1 text-sm' : 'min-w-9 px-1.5'}`}
      style={{ background: st.bg, color: st.fg }}
      title={title}
    >
      {rank}
    </span>
  );
}

/** Baris skill: rank sekarang (berwarna), bar, dan rank maksimal perkiraan dari rentang potensi. */
export function StatRow({ label, value, range, maxLabel }: { label: string; value: number; range: [number, number]; maxLabel: string }) {
  const cur = rankOf(value);
  const max = rankOf(range[1]);
  const st = RANK_STYLE[cur];
  return (
    <div className="grid grid-cols-[6.5rem_auto_1fr_2.4rem_auto] items-center gap-1.5" title={`${label}: ${Math.round(value)} · ${maxLabel} ${max} (${range[0]}–${range[1]})`}>
      <span className="truncate text-sm">{label}</span>
      <RankBadge rank={cur} small />
      <div className="relative h-3 bg-night" role="meter" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className="absolute inset-y-0 bg-amethyst/50" style={{ left: `${range[0]}%`, width: `${Math.max(1, range[1] - range[0])}%` }} />
        <div className="absolute inset-y-0 left-0" style={{ width: `${Math.min(100, value)}%`, background: st.bg }} />
      </div>
      <span className="text-right text-sm tabular-nums">{Math.round(value)}</span>
      <span className="flex items-center gap-0.5 text-xs text-lilac">↑<RankBadge rank={max} small /></span>
    </div>
  );
}

export function RankLegend() {
  return (
    <div className="flex flex-wrap gap-0.5" aria-hidden>
      {SKILL_RANKS.map((r) => <RankBadge key={r} rank={r} small />)}
    </div>
  );
}

/** Grade artis F–SS (popularitas + hasil rilisan), berbingkai agar beda dari rank skill. */
export function ArtistGradeBadge({ s, g, small }: { s: import('@/engine').GameState; g: import('@/engine').Group; small?: boolean }) {
  const info = artistGradeInfo(s, g);
  const st = RANK_STYLE[info.grade];
  return (
    <span className={`inline-flex items-center gap-0.5 border-2 border-snow/80 font-bold ${small ? 'px-1 text-xs' : 'px-1.5 text-sm'}`} style={{ background: st.bg, color: st.fg }}
      title={`Grade ${info.grade} · ${info.score}/100`} data-testid="artist-grade">
      <span aria-hidden>★</span>{info.grade}
    </span>
  );
}
