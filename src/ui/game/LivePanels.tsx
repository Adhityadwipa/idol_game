'use client';
// Panel "LIVE" di home: penjualan album & chart saat comeback, dan pre-order seminggu sebelum rilis.
// Angka akhir dari engine; animasi hitung naik & feed pembeli hanya kosmetik di klien.
import { useEffect, useRef, useState } from 'react';
import { CHARTS, type GameState, type Group } from '@/engine';
import { stageWeeks } from '@/engine/comeback';
import { useGame } from '@/game/store';
import { AlbumCover } from './assets';
import { IdolSprite, Modal, useGameT } from './kit';
import { outfitSprite } from '@/engine/style';

const CITIES = ['Seoul', 'Busan', 'Tokyo', 'Osaka', 'Jakarta', 'Manila', 'Bangkok', 'Taipei', 'Shanghai', 'Los Angeles', 'Paris', 'London', 'São Paulo', 'Kuala Lumpur'];
const HANDLES = ['moon', 'star', 'luv', 'stan', 'bias', 'peach', 'neon', 'sunny', 'cloud', 'mint'];

/** Angka yang naik halus dari `from` ke `to` selama `ms`. */
export function useCountUp(from: number, to: number, ms = 25_000) {
  const [v, setV] = useState(from);
  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const t0 = performance.now() - (reduce ? ms : 0);
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      setV(Math.round(from + (to - from) * (1 - (1 - k) ** 2)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [from, to, ms]);
  return v;
}

function BuyerFeed({ max, unit = 'live.copies' }: { max: number; unit?: string }) {
  const { t, num } = useGameT();
  const [rows, setRows] = useState<{ id: number; user: string; city: string; n: number }[]>([]);
  const id = useRef(0);
  useEffect(() => {
    const h = setInterval(() => {
      const r = { id: id.current++, user: `${HANDLES[Math.floor(Math.random() * HANDLES.length)]}_${Math.floor(Math.random() * 990 + 10)}`, city: CITIES[Math.floor(Math.random() * CITIES.length)]!, n: Math.ceil(Math.random() ** 3 * max) };
      setRows((x) => [r, ...x].slice(0, 3));
    }, 1400);
    return () => clearInterval(h);
  }, [max]);
  return (
    <ul className="flex flex-col gap-0.5 text-sm" aria-live="off">
      {rows.map((r) => <li key={r.id} className="truncate bg-night/60 px-1" style={{ animation: 'px-pop .3s both' }}>🛒 {r.user} · {r.city} · <b className="text-gold">+{num(r.n)}</b> {t(unit)}</li>)}
    </ul>
  );
}

/** Kios CD kecil di atas gedung: pegawai, tumpukan CD, dan angka berjalan. Ketuk untuk rincian. */
function CdShop({ s, g, value, label, done, testid, children }: { s: GameState; g: Group; value: string; label: string; done: boolean; testid: string; children: React.ReactNode }) {
  const { t } = useGameT();
  const [open, setOpen] = useState(false);
  const clerk = s.idols[g.member_ids[0] ?? ''];
  return (
    <>
      <button className="px-kiosk flex min-h-14 w-fit max-w-full items-end gap-2 text-left" onClick={() => setOpen(true)} data-testid={testid}>
        <span className="flex h-12 w-10 items-end justify-center overflow-hidden" aria-hidden>{clerk && <IdolSprite app={clerk.appearance} outfit={outfitSprite(clerk)} scale={1.5} anim="wave" />}</span>
        <span className="px-cds" aria-hidden />
        <span className="min-w-0 pb-1">
          <span className="block truncate text-sm leading-tight font-bold">{g.name}</span>
          <span className="block text-xl leading-tight font-bold tabular-nums">{value}</span>
          <span className="block truncate text-xs leading-tight">{label} · {t(done ? 'kiosk.done' : 'kiosk.count')}</span>
        </span>
        <span className="mb-1 self-end rounded bg-[#1b1429] px-2 py-1 text-xs text-snow">{t('kiosk.detail')}</span>
      </button>
      {open && <Modal title={g.name} onClose={() => setOpen(false)}>{children}</Modal>}
    </>
  );
}

const Live = () => <span className="animate-pulse bg-ruby px-1.5 text-sm font-bold text-snow">● LIVE</span>;

function ComebackLive({ s, g, rid }: { s: GameState; g: Group; rid: string }) {
  const { t, num } = useGameT();
  const r = s.releases[rid]!;
  const lastSales = r.weekly_sales[r.weekly_sales.length - 1] ?? r.first_week_sales;
  const lastStreams = r.weekly_streams[r.weekly_streams.length - 1] ?? 0;
  const sales = useCountUp(Math.max(0, r.physical_total - lastSales), r.physical_total);
  const streams = useCountUp(Math.max(0, r.streams_total - lastStreams), r.streams_total);
  const ranks = CHARTS.map((c) => ({ c, e: s.charts[c]?.entries.find((x) => x.release_id === rid) })).filter((x) => x.e);
  return (
    <CdShop s={s} g={g} testid="live-comeback" value={num(r.physical_total > 0 ? sales : streams)} label={t(r.physical_total > 0 ? 'live.copies' : 'live.streams')} done={r.physical_total > 0 ? sales >= r.physical_total : streams >= r.streams_total}>
      <div className="flex items-center gap-2">
        <Live />
        <b className="min-w-0 flex-1 truncate text-gold">{t('live.comeback', { group: g.name })}</b>
      </div>
      <div className="mt-2 flex gap-2">
        <AlbumCover s={s} g={g} title={r.title} concept={r.concept} seed={r.cover_seed} scale={1} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-bold">“{r.title}”</div>
          {r.physical_total > 0 ? <>
            <div className="text-sm text-lilac">💿 {t('live.sales')}</div>
            <div className="text-2xl font-bold tabular-nums text-gold">{num(sales)}</div>
            <div className="text-sm text-lilac">▶ {t('live.streams')} <b className="tabular-nums text-snow">{num(streams)}</b></div>
          </> : <>
            <div className="text-sm text-lilac">▶ {t('live.streams')}</div>
            <div className="text-2xl font-bold tabular-nums text-gold">{num(streams)}</div>
          </>}
        </div>
      </div>
      {ranks.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {ranks.map(({ c, e }) => {
            const mv = e!.prev_rank === null ? 'NEW' : e!.prev_rank > e!.rank ? `▲${e!.prev_rank - e!.rank}` : e!.prev_rank < e!.rank ? `▼${e!.rank - e!.prev_rank}` : '–';
            return <span key={c} className="border-2 border-night bg-night px-1 text-sm">{t(`chart.${c}`)} <b className="text-gold">#{e!.rank}</b> <span className={mv.startsWith('▼') ? 'text-ruby' : 'text-mint'}>{mv}</span></span>;
          })}
        </div>
      )}
      <div className="mt-2"><BuyerFeed max={Math.max(3, Math.round(lastSales / 20_000))} unit={r.physical_total > 0 ? 'live.copies' : 'live.plays'} /></div>
    </CdShop>
  );
}

function PreorderLive({ s, pid }: { s: GameState; pid: string }) {
  const { t, num } = useGameT();
  const p = s.productions[pid]!;
  const g = s.groups[p.group_id]!;
  // shortcut: perkiraan pre-order dari fans inti & buzz (tidak disimpan engine); ganti dengan angka engine bila pre-order memengaruhi penjualan
  const target = Math.round(g.fans.core * (0.4 + g.buzz / 120) * Math.sqrt(p.styling?.versions ?? 1));
  const v = useCountUp(Math.round(target * 0.15), target, 40_000);
  return (
    <CdShop s={s} g={g} testid="live-preorder" value={num(v)} label={t('kiosk.pre')} done={v >= target}>
      <div className="flex items-center gap-2">
        <Live />
        <b className="min-w-0 flex-1 truncate text-gold">{t('live.preorder', { group: g.name })}</b>
      </div>
      <div className="mt-1 truncate font-bold">“{p.title}”</div>
      <div className="text-sm text-lilac">{t('live.preorderHint')}</div>
      <div className="text-3xl font-bold tabular-nums text-gold">{num(v)}</div>
      <div className="mt-1 h-2 bg-night"><div className="h-full bg-pink" style={{ width: `${target ? (v / target) * 100 : 0}%` }} /></div>
      <div className="mt-2"><BuyerFeed max={Math.max(2, Math.round(target / 15_000))} /></div>
    </CdShop>
  );
}

export function LivePanels() {
  const s = useGame((x) => x.state)!;
  const mine = (gid: string) => s.groups[gid]?.agency_id === s.player_agency_id;
  const rel = Object.values(s.releases).filter((r) => mine(r.group_id) && r.release_week >= 1 && s.week - r.release_week <= 2).sort((a, b) => b.release_week - a.release_week)[0];
  const pre = Object.values(s.productions).find((p) => mine(p.group_id) && p.stage === 7 && p.format !== 'digital_single' && stageWeeks(p.format, 7) - p.weeks_in_stage <= 1);
  if (!rel && !pre) return null;
  return (
    <div className="flex flex-col items-start gap-2">
      {pre && <PreorderLive s={s} pid={pre.id} />}
      {rel && <ComebackLive s={s} g={s.groups[rel.group_id]!} rid={rel.id} />}
    </div>
  );
}

/** Pop-up reaksi fans & netizen atas pengumuman konsep / materi pre-rilis. */
export function ReactionModal({ s }: { s: GameState }) {
  const { t } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const r = s.reaction_popup;
  const g = r ? s.groups[r.group_id] : undefined;
  if (!r || !g) return null;
  const close = () => dispatch({ type: 'dismiss_reaction' });
  return (
    <Modal title={t(r.stage === 'member' ? 'rx.titleMem' : r.stage === 2 ? 'rx.title2' : 'rx.title7', { group: g.name, name: s.idols[r.idol_id ?? '']?.stage_name ?? '' })} onClose={close} actions={<button className="px-btn gold" onClick={close} data-testid="rx-ok">OK</button>}>
      <div className="flex flex-col gap-2" data-testid="reaction">
        {r.stage === 'member' && s.idols[r.idol_id ?? ''] && <div className="flex justify-center" style={{ animation: 'px-pop .4s both' }}><IdolSprite app={s.idols[r.idol_id!]!.appearance} outfit={outfitSprite(s.idols[r.idol_id!]!)} scale={3} /></div>}
        <div className="flex items-center gap-2">
          <span className="text-sm">👍 {r.positive}%</span>
          <div className="h-3 flex-1 bg-ruby"><div className="h-full bg-mint" style={{ width: `${r.positive}%`, transition: 'width 1s' }} /></div>
          <span className="text-sm">👎 {100 - r.positive}%</span>
        </div>
        <p className="text-center font-bold text-gold">{t(r.positive >= 65 ? 'rx.verdict.good' : r.positive >= 40 ? 'rx.verdict.mixed' : 'rx.verdict.bad')} · Buzz +{r.buzz}</p>
        <ul className="flex flex-col gap-1">
          {r.comments.map((c, k) => (
            <li key={k} className="bg-night/70 p-2 text-sm" style={{ animation: `px-pop .35s ${k * 0.15}s both` }}>
              <b className={c.who === 'fan' ? 'text-pink' : 'text-sky'}>{c.who === 'fan' ? '💗' : '💬'} @{c.user}</b>
              <div>{t(`rx.${r.stage === 'member' ? 'mem.' : ''}${c.who}.${c.tone}.${c.n}`, { group: g.name, fandom: g.fandom_name, name: s.idols[r.idol_id ?? '']?.stage_name ?? '' })}</div>
            </li>
          ))}
        </ul>
      </div>
    </Modal>
  );
}
