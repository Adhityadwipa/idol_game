'use client';
import { releaseArtist } from '@/engine/collab';
import Link from 'next/link';
import { create } from 'zustand';
import type { GameState, Release } from '@/engine';
import { releaseFeedback } from '@/engine/feedback';
import { AlbumCover } from './assets';
import { members } from '@/engine/group';
import { outfitSprite } from '@/engine/style';
import { useCountUp } from './LivePanels';
import { IdolSprite, Modal, PxIcon, useGameT } from './kit';
import { iconForKey } from './iconMap';
import { MiniChart } from './ReleaseResults';

export type ReportStage = 'preorder' | 'week1' | 'final';
interface Q { id: string; stage: ReportStage }
/** Antrean pop-up hasil rilis: pre-order → minggu pertama → hasil akhir (1 bulan). */
export const useMonthReport = create<{ queue: Q[]; id: string | null; push: (q: Q) => void; open: (id: string | null) => void; next: () => void }>((set) => ({
  queue: [],
  id: null,
  push: (q) => set((x) => ({ queue: [...x.queue.filter((y) => !(y.id === q.id && y.stage === q.stage)), q] })),
  open: (id) => set((x) => (id ? { queue: [{ id, stage: 'final' }, ...x.queue] } : { queue: x.queue.slice(1) })),
  next: () => set((x) => ({ queue: x.queue.slice(1) })),
}));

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

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="border-2 border-violet bg-night/70 p-2">
      <div className="text-sm text-lilac">{label}</div>
      <div className="text-xl font-bold text-gold tabular-nums">{value}</div>
      {sub && <div className="text-xs text-lilac">{sub}</div>}
    </div>
  );
}

function Header({ s, r }: { s: GameState; r: Release }) {
  const { t } = useGameT();
  const g = s.groups[r.group_id];
  return (
    <div className="mb-3 flex items-center gap-3">
      {g && <AlbumCover s={s} g={g} title={r.title} concept={r.concept} seed={r.cover_seed} scale={2} />}
      <div>
        <div className="text-lg font-bold text-pink">“{r.title}”</div>
        <div className="text-sm text-lilac">{releaseArtist(s, r)} · {t(`format.${r.format}`)} · {r.concept} · {r.genre}</div>
        <div className="text-sm">{t('res.grade')}: <b className="text-gold">{r.score.grade} ({r.score.total.toFixed(0)})</b></div>
      </div>
    </div>
  );
}

/** Pop-up rilis baru: jumlah pre-order (atau pre-save untuk digital single). */
function PreorderBody({ s, r }: { s: GameState; r: Release }) {
  const { t, num } = useGameT();
  const g = s.groups[r.group_id];
  const prev = g ? g.release_ids.map((id) => s.releases[id]).filter((x) => x && x.id !== r.id && x.release_week < r.release_week && x.preorders !== undefined).pop() : undefined;
  const digital = r.format === 'digital_single';
  const n = r.preorders ?? 0;
  const diff = prev?.preorders ? Math.round(((n - prev.preorders) / Math.max(1, prev.preorders)) * 100) : null;
  return (
    <>
      <Header s={s} r={r} />
      <div className="grid grid-cols-2 gap-2">
        <Tile label={digital ? t('rel.presave') : t('rel.preorder')} value={num(n)} sub={diff === null ? t('rel.firstRecord') : `${diff >= 0 ? '▲' : '▼'} ${Math.abs(diff)}% ${t('rel.vsPrev')}`} />
        <Tile label={t('res.albums')} value={digital ? '—' : num(r.first_week_sales)} sub={digital ? t('rel.digitalOnly') : t('rel.firstDay')} />
      </div>
      <p className="mt-2 text-sm text-lilac">{t('rel.preorderHint')}</p>
    </>
  );
}

/** Pop-up minggu pertama: debut chart, streaming, penjualan, MV. */
function Week1Body({ s, r }: { s: GameState; r: Release }) {
  const { t, num } = useGameT();
  const compact = (v: number) => new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(v);
  const ranks = r.weekly_rank ?? [];
  const debut = ranks.find((x) => x > 0) ?? 0;
  const now = ranks[ranks.length - 1] ?? 0;
  const wins = Object.values(r.show_wins).reduce((a, b) => a + (b ?? 0), 0);
  return (
    <>
      <Header s={s} r={r} />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Tile label={t('rel.debutRank')} value={debut ? `#${debut}` : '—'} sub={now ? `${t('rel.nowRank')} #${now}` : debut ? t('rel.leftChart') : t('rel.outChart')} />
        <Tile label={t('res.streams')} value={compact(r.streams_total)} />
        <Tile label={t('res.mv')} value={compact(r.mv_views)} />
        <Tile label={t('rel.firstWeekSales')} value={r.format === 'digital_single' ? '—' : num(r.first_week_sales)} />
        <Tile label={t('res.wins')} value={String(wins)} />
        <Tile label={t('res.revenue')} value={compact(r.revenue)} />
      </div>
    </>
  );
}

function FeedbackBlock({ s, r }: { s: GameState; r: Release }) {
  const { t } = useGameT();
  const fb = releaseFeedback(s, r);
  const tone = { hit: 'bg-gold text-[#1b1429]', good: 'bg-mint text-[#1b1429]', ok: 'bg-sky text-[#1b1429]', flop: 'bg-ruby text-snow' }[fb.verdict];
  return (
    <div className="mt-3 flex flex-col gap-2">
      <div className={`px-2 py-1 text-center font-bold ${tone}`}>{t(`fb.verdict.${fb.verdict}`)}</div>
      {fb.strengths.length > 0 && (
        <div><h3 className="font-bold text-mint">✓ {t('fb.strengths')}</h3><ul className="flex flex-col gap-1 text-sm">{fb.strengths.map((x, k) => <li key={k} className="flex items-start gap-1.5 border-l-4 border-mint bg-night/50 px-2 py-0.5"><PxIcon name="check" /> {t(x.key, x.vars)}</li>)}</ul></div>
      )}
      {fb.weaknesses.length > 0 && (
        <div><h3 className="font-bold text-ruby">✗ {t('fb.weaknesses')}</h3><ul className="flex flex-col gap-1 text-sm">{fb.weaknesses.map((x, k) => <li key={k} className="flex items-start gap-1.5 border-l-4 border-ruby bg-night/50 px-2 py-0.5"><PxIcon name="cross" /> {t(x.key, x.vars)}</li>)}</ul></div>
      )}
      <div><h3 className="font-bold text-gold">💡 {t('fb.tips')}</h3><ul className="flex flex-col gap-1 text-sm">{fb.tips.map((x, k) => <li key={k} className="flex items-start gap-1.5 border-l-4 border-gold bg-night/50 px-2 py-0.5"><PxIcon name={iconForKey(x.key)} /> {t(x.key, x.vars)}</li>)}</ul></div>
    </div>
  );
}

/** Kartu hasil penjualan: anggota menari di tepi atas, angka dihitung naik. */
function SalesCard({ s, r }: { s: GameState; r: Release }) {
  const { t, num, money } = useGameT();
  const g = s.groups[r.group_id];
  const digital = r.format === 'digital_single';
  const main = useCountUp(0, digital ? r.streams_total : r.physical_total, 1800);
  const streams = useCountUp(0, r.streams_total, 2200);
  const cash = useCountUp(0, r.revenue, 2600);
  return (
    <div className="mb-3" data-testid="sales-card">
      <div className="flex items-end justify-center" aria-hidden>
        {g && members(s, g).slice(0, 7).map((i) => <IdolSprite key={i.id} app={i.appearance} outfit={outfitSprite(i, 'stage')} anim="dance-2" scale={2} />)}
      </div>
      <div className="rounded-lg bg-gold p-3 text-[#1b1429]">
        <div className="text-center font-bold">{t(digital ? 'res.streams' : 'res.albums')}</div>
        <div className="text-center text-4xl leading-tight font-bold tabular-nums">{num(main)}</div>
        {!digital && <div className="mt-1 flex justify-between border-t-2 border-[#1b1429]/20 pt-1"><span>{t('res.streams')}</span><b className="tabular-nums">{num(streams)}</b></div>}
        <div className="mt-2 flex justify-between rounded bg-[#1b1429] px-2 py-1 text-snow"><span>{t('res.revenue')}</span><b className="tabular-nums text-[#ffc857]">{money(cash)}</b></div>
      </div>
    </div>
  );
}

export function MonthReportModal({ s }: { s: GameState }) {
  const { t, num } = useGameT();
  const head = useMonthReport((x) => x.queue[0]);
  const next = useMonthReport((x) => x.next);
  if (!head) return null;
  const id = head.id;
  const rr = s.releases[id];
  if (!rr) return null;
  if (head.stage !== 'final') {
    return (
      <Modal title={t(head.stage === 'preorder' ? 'rel.preorderTitle' : 'rel.week1Title', { title: rr.title })} onClose={next} wide actions={<button className="px-btn" onClick={next}>OK</button>}>
        {head.stage === 'preorder' ? <PreorderBody s={s} r={rr} /> : <Week1Body s={s} r={rr} />}
      </Modal>
    );
  }
  const d = monthData(s, id);
  if (!d) return null;
  const { r, rank, salesCum, mv, digital } = d;
  const salesLabel = digital ? t('month.streamsCum') : t('month.salesCum');
  const g = s.groups[r.group_id];
  const compact = (v: number) => new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(v);
  const wl = (k: number) => t('res.week', { n: k + 1 });
  const close = next;
  return (
    <Modal title={t('month.finalTitle', { title: r.title })} onClose={close} wide actions={<><Link href="/game/results" className="px-btn secondary" onClick={close}>{t('month.full')}</Link><button className="px-btn" onClick={close}>OK</button></>}>
      <SalesCard key={r.id} s={s} r={r} />
      <div className="mb-3 flex items-center gap-3">
        {g && <AlbumCover s={s} g={g} title={r.title} concept={r.concept} seed={r.cover_seed} scale={2} />}
        <div>
          <div className="text-lg font-bold text-pink">“{r.title}”</div>
          <div className="text-sm text-lilac">{releaseArtist(s, r)} · {t(`format.${r.format}`)} · {r.concept} · {r.genre} · {r.score.grade}</div>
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
      <FeedbackBlock s={s} r={r} />
    </Modal>
  );
}

if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as { __kasReports: typeof useMonthReport }).__kasReports = useMonthReport;
