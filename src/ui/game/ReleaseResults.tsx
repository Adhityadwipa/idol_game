'use client';
import { useState } from 'react';
import type { GameState, Release } from '@/engine';
import { PxIcon, useGameT } from './kit';

interface ChartProps {
  title: string;
  icon: string;
  values: number[];
  kind: 'bar' | 'line';
  /** Warna seri (token CSS). */
  color: string;
  fmt: (n: number) => string;
  /** Peringkat: 1 di atas, 0 = di luar chart (tidak digambar). */
  rank?: boolean;
  weekLabel: (k: number) => string;
}

/** Grafik mini satu seri (tanpa legenda: judul menamai seri), tooltip saat hover/sentuh. */
export function MiniChart({ title, icon, values, kind, color, fmt, rank, weekLabel }: ChartProps) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 300;
  const H = 110;
  const pad = { l: 6, r: 6, t: 18, b: 16 };
  const n = Math.max(1, values.length);
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const present = values.filter((v) => v > 0);
  const max = rank ? Math.max(10, ...present) : Math.max(1, ...values);
  const x = (k: number) => pad.l + (n === 1 ? iw / 2 : (k / (n - 1)) * iw);
  const y = (v: number) => (rank ? pad.t + ((v - 1) / Math.max(1, max - 1)) * ih : pad.t + ih - (v / max) * ih);
  const bw = Math.max(2, Math.min(14, iw / n - 2));
  const last = values.length - 1;
  // segmen garis terputus saat lagu keluar chart
  const segs: [number, number][][] = [];
  values.forEach((v, k) => {
    if (rank && v === 0) return;
    const prevOk = k > 0 && !(rank && values[k - 1] === 0);
    if (!prevOk || !segs.length) segs.push([]);
    segs[segs.length - 1]!.push([x(k), y(v)]);
  });
  const h = hover ?? last;
  const hv = values[h] ?? 0;
  return (
    <figure className="border-2 border-violet bg-night/70 p-2">
      <figcaption className="flex items-center gap-1 text-sm font-bold">
        <PxIcon name={icon} /> <span className="flex-1">{title}</span>
        <span className="tabular-nums text-mist">{weekLabel(h)}: {rank && !hv ? '—' : rank ? `#${hv}` : fmt(hv)}</span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-1 block w-full" role="img" aria-label={title} onMouseLeave={() => setHover(null)}>
        <line x1={pad.l} x2={W - pad.r} y1={rank ? pad.t : pad.t + ih} y2={rank ? pad.t : pad.t + ih} stroke="var(--color-violet)" strokeWidth={1} />
        <text x={W - pad.r} y={10} textAnchor="end" fontSize={9} fill="var(--color-lilac)">{rank ? `#1 ↑ · #${max}` : `${fmt(max)}`}</text>
        {kind === 'bar'
          ? values.map((v, k) => {
              const top = y(v);
              const hgt = Math.max(v > 0 ? 2 : 0, pad.t + ih - top);
              return <rect key={k} x={x(k) - bw / 2} y={pad.t + ih - hgt} width={bw} height={hgt} rx={Math.min(2, bw / 2)} fill={color} opacity={hover === null || hover === k ? 1 : 0.55} />;
            })
          : segs.map((sg, k) => <polyline key={k} points={sg.map((p) => p.join(',')).join(' ')} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />)}
        {kind === 'line' && !(rank && hv === 0) && <circle cx={x(h)} cy={y(hv)} r={4} fill={color} stroke="var(--color-night)" strokeWidth={2} />}
        {hover !== null && <line x1={x(h)} x2={x(h)} y1={pad.t} y2={pad.t + ih} stroke="var(--color-lilac)" strokeWidth={1} strokeDasharray="2 2" />}
        <text x={pad.l} y={H - 3} fontSize={9} fill="var(--color-lilac)">{weekLabel(0)}</text>
        <text x={W - pad.r} y={H - 3} textAnchor="end" fontSize={9} fill="var(--color-lilac)">{weekLabel(last)}</text>
        {/* area sentuh lebih besar dari tanda */}
        {values.map((_, k) => (
          <rect key={k} x={x(k) - iw / n / 2} y={0} width={Math.max(8, iw / n)} height={H} fill="transparent" onMouseEnter={() => setHover(k)} onTouchStart={() => setHover(k)} />
        ))}
      </svg>
    </figure>
  );
}

const SALES_MILESTONES = [10_000, 50_000, 100_000, 250_000, 500_000, 1_000_000, 2_000_000];
const MV_MILESTONES = [1_000_000, 10_000_000, 50_000_000, 100_000_000, 300_000_000];

function Milestone({ label, value, steps, fmt }: { label: string; value: number; steps: number[]; fmt: (n: number) => string }) {
  const next = steps.find((m) => m > value);
  const prev = [...steps].reverse().find((m) => m <= value) ?? 0;
  const pct = next ? ((value - prev) / (next - prev)) * 100 : 100;
  return (
    <div>
      <div className="flex justify-between text-sm"><span>{label}</span><span className="text-lilac">{next ? `→ ${fmt(next)}` : '★ MAX'}</span></div>
      <div className="mt-0.5 h-2.5 bg-night" aria-hidden><div className="h-full bg-gold" style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

function Tile({ icon, label, value, sub }: { icon: string; label: string; value: string; sub?: string }) {
  return (
    <div className="flex items-center gap-2 border-2 border-violet bg-night/70 p-2">
      <PxIcon name={icon} scale={2} />
      <div className="min-w-0">
        <div className="truncate text-sm text-lilac">{label}</div>
        <div className="text-lg leading-tight font-bold text-gold tabular-nums">{value}</div>
        {sub && <div className="text-xs text-lilac">{sub}</div>}
      </div>
    </div>
  );
}

/** Dashboard hasil rilis: penjualan album, chart, streaming, MV, kemenangan. */
export function ReleaseResults({ s, r }: { s: GameState; r: Release }) {
  const { t, money, num } = useGameT();
  const compact = (v: number) => new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(v);
  const weeks = Math.max(0, s.week - r.release_week);
  const tracked = Math.min(24, weeks + 1);
  const sales = r.weekly_sales ?? [];
  const streams = r.weekly_streams ?? [];
  const ranks = r.weekly_rank ?? [];
  const mv = r.weekly_mv ?? [];
  const inChart = ranks.filter((x) => x > 0).length;
  const wl = (k: number) => t('res.week', { n: k + 1 });
  const wins = Object.values(r.show_wins).reduce((a, b) => a + (b ?? 0), 0);
  const hasHistory = sales.length + streams.length + ranks.length > 0;
  const charts = [
    { id: 'chart', icon: 'chart', on: ranks.length > 0 },
    { id: 'album', icon: 'album', on: sales.some((v) => v > 0) && r.format !== 'digital_single' },
    { id: 'stream', icon: 'music', on: streams.length > 0 },
    { id: 'mv', icon: 'camera', on: mv.length > 0 },
  ].filter((c) => c.on);
  const [tab, setTab] = useState('chart');
  const cur = charts.find((c) => c.id === tab) ?? charts[0];
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between text-sm">
        <span className="text-lilac">{weeks < 24 ? t('res.tracking', { n: tracked }) : t('res.done')}</span>
        <span className="text-gold">{t('res.grade')}: {r.score.grade} ({r.score.total.toFixed(0)})</span>
      </div>
      <div className="h-2 bg-night" aria-hidden><div className="h-full bg-mint" style={{ width: `${(tracked / 24) * 100}%` }} /></div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Tile icon="album" label={t('res.albums')} value={num(r.physical_total)} sub={t('res.firstWeek', { n: num(r.first_week_sales) })} />
        <Tile icon="chart" label={t('res.peak')} value={r.peak.melodyon ? `#${r.peak.melodyon}` : '—'} sub={t('res.globalPeak', { n: r.peak.global ? `#${r.peak.global}` : '—' })} />
        <Tile icon="music" label={t('res.streams')} value={compact(r.streams_total)} sub={t('res.inChart', { n: inChart })} />
        <Tile icon="camera" label={t('res.mv')} value={compact(r.mv_views)} />
        <Tile icon="trophy" label={t('res.wins')} value={String(wins)} />
        <Tile icon="money" label={t('res.revenue')} value={money(r.revenue)} />
      </div>
      <div className="grid gap-2 border-2 border-violet bg-night/40 p-2 sm:grid-cols-2">
        <Milestone label={t('res.salesGoal')} value={r.physical_total} steps={SALES_MILESTONES} fmt={compact} />
        <Milestone label={t('res.mvGoal')} value={r.mv_views} steps={MV_MILESTONES} fmt={compact} />
      </div>
      {hasHistory ? (
        <div>
          <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${charts.length}, minmax(0, 1fr))` }} role="tablist">
            {charts.map((c) => (
              <button key={c.id} role="tab" aria-selected={cur?.id === c.id} className={`flex min-h-11 items-center justify-center gap-1 rounded-t-lg px-1 text-sm font-bold ${cur?.id === c.id ? 'bg-gold text-[#1b1429]' : 'bg-violet/60'}`} onClick={() => setTab(c.id)} data-testid={`res-tab-${c.id}`}>
                <PxIcon name={c.icon} /> <span className="truncate">{t(`res.tab.${c.id}`)}</span>
              </button>
            ))}
          </div>
          <div className="grid gap-2 border-4 border-gold p-1 sm:grid-cols-2">
            {cur?.id === 'chart' && <MiniChart title={t('res.rankChart')} icon="chart" values={ranks} kind="line" rank color="var(--color-mint)" fmt={String} weekLabel={wl} />}
            {cur?.id === 'chart' && (r.weekly_global_rank ?? []).some((v) => v > 0) && <MiniChart title={t('chart.global')} icon="plane" values={r.weekly_global_rank!} kind="line" rank color="var(--color-sky)" fmt={String} weekLabel={wl} />}
            {cur?.id === 'album' && <MiniChart title={t('res.salesChart')} icon="album" values={sales} kind="bar" color="var(--color-gold)" fmt={compact} weekLabel={wl} />}
            {cur?.id === 'stream' && <MiniChart title={t('res.streamsChart')} icon="music" values={streams} kind="bar" color="var(--color-sky)" fmt={compact} weekLabel={wl} />}
            {cur?.id === 'mv' && <MiniChart title={t('res.mvChart')} icon="camera" values={mv} kind="line" color="var(--color-pink)" fmt={compact} weekLabel={wl} />}
          </div>
        </div>
      ) : <p className="text-sm text-lilac">{t('res.noHistory')}</p>}
      {hasHistory && (
        <details className="text-sm">
          <summary className="cursor-pointer text-lilac">{t('res.table')}</summary>
          <div className="overflow-x-auto">
            <table className="mt-1 w-full text-right tabular-nums">
              <thead><tr className="text-lilac"><th className="text-left">{t('res.weekCol')}</th><th>{t('res.rankChart')}</th><th>{t('res.salesChart')}</th><th>{t('res.streamsChart')}</th><th>{t('res.mvChart')}</th></tr></thead>
              <tbody>
                {Array.from({ length: Math.max(sales.length, streams.length, ranks.length, mv.length) }, (_, k) => (
                  <tr key={k} className="border-t border-violet"><td className="text-left">{k + 1}</td><td>{ranks[k] ? `#${ranks[k]}` : '—'}</td><td>{sales[k] !== undefined ? num(sales[k]!) : '—'}</td><td>{streams[k] !== undefined ? compact(streams[k]!) : '—'}</td><td>{mv[k] !== undefined ? compact(mv[k]!) : '—'}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  );
}
