'use client';
import Link from 'next/link';
import { create } from 'zustand';
import type { GameState } from '@/engine';
import { AlbumCover } from './assets';
import { Modal, useGameT } from './kit';
import { MiniChart } from './ReleaseResults';

/** Rilis yang laporan bulan pertamanya sedang dibuka. */
export const useMonthReport = create<{ id: string | null; open: (id: string | null) => void }>((set) => ({ id: null, open: (id) => set({ id }) }));

/** Data 4 minggu pertama: peringkat chart, total album terjual (kumulatif), total views MV. */
export function monthData(s: GameState, id: string) {
  const r = s.releases[id];
  if (!r) return null;
  const weeks = 4;
  const rank = (r.weekly_rank ?? []).slice(0, weeks);
  // digital single tidak punya album fisik → pakai total streaming
  const digital = r.format === 'digital_single';
  const sales = (digital ? r.weekly_streams : r.weekly_sales).slice(0, weeks);
  let cum = 0;
  const salesCum = sales.map((v) => (cum += v));
  const mv = (r.weekly_mv ?? []).slice(0, weeks);
  return { r, rank, salesCum, mv, digital };
}

export function MonthReportModal({ s }: { s: GameState }) {
  const { t, num } = useGameT();
  const id = useMonthReport((x) => x.id);
  const open = useMonthReport((x) => x.open);
  if (!id) return null;
  const d = monthData(s, id);
  if (!d) return null;
  const { r, rank, salesCum, mv, digital } = d;
  const salesLabel = digital ? t('month.streamsCum') : t('month.salesCum');
  const g = s.groups[r.group_id];
  const compact = (v: number) => new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(v);
  const wl = (k: number) => t('res.week', { n: k + 1 });
  const close = () => open(null);
  return (
    <Modal title={t('month.title', { title: r.title })} onClose={close} wide actions={<><Link href="/game/results" className="px-btn secondary" onClick={close}>{t('month.full')}</Link><button className="px-btn" onClick={close}>OK</button></>}>
      <div className="mb-3 flex items-center gap-3">
        {g && <AlbumCover s={s} g={g} title={r.title} concept={r.concept} seed={r.cover_seed} scale={2} />}
        <div>
          <div className="text-lg font-bold text-pink">“{r.title}”</div>
          <div className="text-sm text-lilac">{g?.name} · {t(`format.${r.format}`)} · {r.concept} · {r.genre}</div>
          <div className="mt-1 text-sm">{t('res.peak')}: <b className="text-gold">{r.peak.melodyon ? `#${r.peak.melodyon}` : '—'}</b> · {salesLabel}: <b className="text-gold">{digital ? compact(salesCum[salesCum.length - 1] ?? 0) : num(salesCum[salesCum.length - 1] ?? 0)}</b> · {t('res.mv')}: <b className="text-gold">{compact(mv[mv.length - 1] ?? 0)}</b></div>
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        <MiniChart title={t('res.rankChart')} icon="chart" values={rank.length ? rank : [0]} kind="line" rank color="var(--color-mint)" fmt={String} weekLabel={wl} />
        <MiniChart title={salesLabel} icon={digital ? 'music' : 'album'} values={salesCum.length ? salesCum : [0]} kind="bar" color="var(--color-gold)" fmt={compact} weekLabel={wl} />
        <MiniChart title={t('res.mvChart')} icon="camera" values={mv.length ? mv : [0]} kind="bar" color="var(--color-pink)" fmt={compact} weekLabel={wl} />
      </div>
      <table className="mt-3 w-full text-right text-sm tabular-nums">
        <thead><tr className="text-lilac"><th className="text-left">{t('res.weekCol')}</th><th>{t('res.rankChart')}</th><th>{salesLabel}</th><th>{t('res.mvChart')}</th></tr></thead>
        <tbody>
          {[0, 1, 2, 3].map((k) => (
            <tr key={k} className="border-t border-violet"><td className="text-left">{k + 1}</td><td>{rank[k] ? `#${rank[k]}` : '—'}</td><td>{salesCum[k] !== undefined ? (digital ? compact(salesCum[k]!) : num(salesCum[k]!)) : '—'}</td><td>{mv[k] !== undefined ? compact(mv[k]!) : '—'}</td></tr>
          ))}
        </tbody>
      </table>
    </Modal>
  );
}
