'use client';
import { WorkResultsModal } from './WorkResults';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { staminaRefillCost } from '@/engine/training';
import { calendar, type GameState, type GameEvent, type WeekReport } from '@/engine';
import { Logo } from './assets';
import { balance } from '@/engine/core';
import { groupFans } from '@/engine/idol';
import { expToNext, hasUnlock, unlocksAt } from '@/engine/levels';
import { pendingProduction } from '@/engine/comeback';
import { useGame, type Toast } from '@/game/store';
import { Bar, Modal, Portrait, PxIcon, useGameT } from './kit';
import { outfitSprite } from '@/engine/style';
import { IdolPanel, RoomPanel } from './panels';
import { BuildingView } from './BuildingView';
import { useClock, WEEK_SECONDS, type Banner, type Speed } from './clock';
import { getAuthMode } from '@/lib/auth';
import { EVENT_ICON, iconForKey } from './iconMap';
import { topTrends } from '@/engine/market';
import { useSettings } from '../settings';
import { usePlayback } from './playback';
import { WeekPlayback } from './WeekPlayback';
import { MonthReportModal, useMonthReport } from './MonthReport';
import { BrandOfferModal } from './BrandOfferCard';
import { ManagerProposalModal } from './Manager';
import { PromoOfferModal } from './PromoOffers';
import { CollabOfferModal } from './CollabOffer';
import { IdolWishModal } from './IdolWish';
import { AuditionResultModal } from './Audition';
import { CreationOfferModal } from './Creations';
import { WhatsNew } from './WhatsNew';
import { QuestCard } from './QuestCard';
import { SurvivalCutModal } from './SurvivalCut';
import { ReactionModal } from './LivePanels';
import { storyEvents } from '@/data/catalog';
import { FanMomentModal } from './FanLife';
import { LabelRequestModal } from './LabelInbox';
import { ArticlePopup } from './News';
import { AuctionInvite, hubBadge } from './hub';
import { pendingArticles } from '@/engine/news';
import { NewsPopup } from './Hiatus';
import { AwardInviteModal, AwardShowOverlay, useAwardShow } from './AwardShow';
import { useWeeklyShow, WeeklyShowOverlay } from './WeeklyShow';
import { BrandRepModal, useBrandRepArticle } from './BrandRepArticle';
import { SurvivalInviteModal } from './SurvivalInvite';
import { ProjectEndModal, SurvivalDealModal } from './SurvivalDeal';
import { RenewalModal } from './Renewal';
import { JobOfferModal } from './JobOfferModal';
import { detectMilestones, MilestoneModal, useMilestones } from './Milestones';
import { buildWeekScenes } from './weekScenes';

/** Maju satu minggu; lalu putar rekap animasi jadwal (bila diaktifkan). */
async function advanceWeek(auto: boolean) {
  const before = useGame.getState().state;
  if (!before) return;
  // mode otomatis: jangan maju selama tahap produksi menunggu keputusan
  if (auto && pendingProduction(before)) return;
  useClock.getState().setProgress(0);
  const ok = await useGame.getState().dispatch({ type: 'advance_week' });
  const st = useGame.getState();
  if (!ok || !st.state) return;
  const r = st.report;
  if (useSettings.getState().weekAnim) {
    const fans = (x: GameState) => Object.values(x.groups).filter((g) => g.agency_id === x.player_agency_id).reduce((n, g) => n + groupFans(g), 0);
    usePlayback.getState().start(buildWeekScenes(before, st.state, r), before.week, { fans: fans(st.state) - fans(before), money: r?.money_delta ?? 0 });
  }
  // pop-up hasil rilis: pre-order saat rilis, hasil minggu pertama, hasil akhir setelah sebulan promosi
  for (const x of Object.values(st.state.releases)) {
    if (x.agency_id !== st.state.player_agency_id) continue;
    const age = st.state.week - x.release_week;
    if (age === 1 && x.release_week === before.week) useMonthReport.getState().push({ id: x.id, stage: 'preorder' });
    else if (age === 2) useMonthReport.getState().push({ id: x.id, stage: 'week1' });
    else if (age === 4) useMonthReport.getState().push({ id: x.id, stage: 'final' });
  }
  // momen penting (PAK, #1 pertama, debut, dll.) → pop-up bergaya khusus
  const ms = detectMilestones(before, st.state);
  if (ms.length) useMilestones.getState().push(ms);
  // rekap akhir minggu (3 besar chart → juara) & artikel brand reputasi awal bulan
  if (useSettings.getState().weeklyShow) useWeeklyShow.getState().open(before.week);
  if (st.state.brand_rep?.week === st.state.week) useBrandRepArticle.getState().open(st.state.week);
  // upacara award yang dihadiri → scene penghargaan
  const inv = before.award_invite;
  if (inv && inv.week === before.week && inv.status !== 'declined') {
    const year = calendar(before.week).year;
    if (st.state.awards.some((a) => a.ceremony === inv.ceremony && a.year === year)) {
      const done = st.state.award_invite?.week === before.week ? st.state.award_invite : inv;
      useAwardShow.getState().push({ ceremony: inv.ceremony, year, groups: done.attend_groups ?? inv.group_ids, idols: done.attend_idols ?? inv.idol_ids, stage: Object.keys(before.award_stage ?? {}).filter((g) => before.award_stage[g] && before.groups[g]?.agency_id === before.player_agency_id) });
    }
  }
  if (auto && r) {
    st.closeReport();
    useClock.getState().pushBanner(r);
  }
}

export const GAME_NAV: { href: string; key: string; icon: string; unlock?: string }[] = [
  { href: '/game', key: 'nav.building', icon: 'building' },
  { href: '/game/idols', key: 'nav.idols', icon: 'user' },
  { href: '/game/schedule', key: 'nav.schedule', icon: 'calendar' },
  { href: '/game/groups', key: 'nav.groups', icon: 'fans', unlock: 'debut' },
  { href: '/game/production', key: 'nav.production', icon: 'album', unlock: 'debut' },
  { href: '/game/demos', key: 'nav.demos', icon: 'music' },
  { href: '/game/promo', key: 'nav.promo', icon: 'mic', unlock: 'debut' },
  { href: '/game/charts', key: 'nav.charts', icon: 'chart' },
  { href: '/game/shows', key: 'nav.shows', icon: 'trophy' },
  { href: '/game/fandom', key: 'nav.fandom', icon: 'sns' },
  { href: '/game/news', key: 'nav.news', icon: 'news' },
  { href: '/game/industry', key: 'nav.industry', icon: 'building' },
  { href: '/game/city', key: 'nav.city', icon: 'home' },
  { href: '/game/hub', key: 'nav.hub', icon: 'star' },
  { href: '/game/collab', key: 'nav.collab', icon: 'collab', unlock: 'collab_challenge' },
  { href: '/game/shop', key: 'nav.shop', icon: 'gift' },
  { href: '/game/style', key: 'nav.style', icon: 'outfit' },
  { href: '/game/dressing', key: 'nav.dressing', icon: 'outfit' },
  { href: '/game/atelier', key: 'nav.atelier', icon: 'lightstick' },
  { href: '/game/concert', key: 'nav.concert', icon: 'concert' },
  { href: '/game/survival', key: 'nav.survival', icon: 'pyramid' },
  { href: '/game/awards', key: 'nav.awards', icon: 'trophy' },
  { href: '/game/results', key: 'nav.results', icon: 'chart' },
  { href: '/game/brands', key: 'nav.brands', icon: 'crown' },
  { href: '/game/gigs', key: 'nav.gigs', icon: 'money' },
  { href: '/game/agency', key: 'nav.agency', icon: 'money' },
  { href: '/game/inbox', key: 'nav.inbox', icon: 'alert' },
  { href: '/game/achievements', key: 'nav.achievements', icon: 'crown' },
  { href: '/game/settings', key: 'nav.settingsPage', icon: 'settings' },
];

/** Path tanpa garis miring akhir (ekspor statis memakai trailingSlash). */
function useGamePath(): string {
  return (usePathname() ?? '/').replace(/(.)\/$/, '$1');
}

export function pendingEvents(s: GameState): GameEvent[] {
  return s.events.filter((e) => !e.resolved);
}

/** Kelompok menu: tiap tombol dok membuka panel popup bertab di atas gedung. */
export const SECTIONS: { id: string; icon: string; routes: string[]; color: string }[] = [
  { id: 'artist', icon: 'user', routes: ['/game/idols', '/game/schedule', '/game/groups', '/game/survival'], color: '#FF6FA8' },
  { id: 'production', icon: 'album', routes: ['/game/production', '/game/demos', '/game/results', '/game/collab'], color: '#4FA3FF' },
  { id: 'concert', icon: 'concert', routes: ['/game/concert'], color: '#FF8C42' },
  { id: 'promo', icon: 'mic', routes: ['/game/promo', '/game/shows', '/game/awards', '/game/charts', '/game/fandom', '/game/news'], color: '#5ED6A0' },
  { id: 'shop', icon: 'gift', routes: ['/game/shop', '/game/atelier', '/game/style', '/game/dressing'], color: '#E879F9' },
  { id: 'agency', icon: 'building', routes: ['/game/agency', '/game/hub', '/game/city', '/game/industry'], color: '#FFC857' },
  { id: 'system', icon: 'settings', routes: ['/game/inbox', '/game/achievements', '/game/settings'], color: '#B39DDB' },
];
const TOOLBAR = ['/game/inbox', '/game/awards', '/game/charts', '/game/fandom', '/game/news', '/game/hub', '/game/achievements', '/game/settings'];
const navOf = (href: string) => GAME_NAV.find((n) => n.href === href) ?? GAME_NAV[0]!;

function Pill({ icon, children, className = '', title, color = '#B39DDB' }: { icon: string; children: React.ReactNode; className?: string; title?: string; color?: string }) {
  return (
    <span className={`px-pill flex min-h-9 min-w-0 items-center gap-1 px-2 ${className}`} style={{ '--accent': color } as React.CSSProperties} title={title}>
      <PxIcon name={icon} /> <span className="truncate">{children}</span>
    </span>
  );
}

function ClockControls() {
  const { t } = useGameT();
  const speed = useClock((c) => c.speed);
  const setSpeed = useClock((c) => c.setSpeed);
  const opts: { v: Speed; label: string; glyph: string }[] = [
    { v: 0, label: t('clock.pause'), glyph: '❚❚' },
    { v: 1, label: t('clock.play'), glyph: '▶' },
    { v: 2, label: t('clock.fast'), glyph: '▶▶' },
  ];
  return (
    <div className="flex" role="group" aria-label={t('clock.play')}>
      {opts.map((o) => (
        <button
          key={o.v}
          className={`min-h-11 min-w-11 border-2 border-violet px-2 ${speed === o.v ? 'bg-gold text-[#1b1429]' : 'bg-night/90'}`}
          aria-pressed={speed === o.v}
          aria-label={o.label}
          title={o.label}
          data-testid={`speed-${o.v}`}
          onClick={() => setSpeed(o.v)}
        >
          {o.glyph}
        </button>
      ))}
    </div>
  );
}

function Hud({ s, compact }: { s: GameState; compact?: boolean }) {
  const { t, money, num, locale } = useGameT();
  const timeMode = useSettings((x) => x.timeMode);
  const pend = pendingProduction(s);
  const busy = useGame((x) => x.busy);
  const progress = useClock((c) => c.progress);
  const a = s.agencies[s.player_agency_id]!;
  const c = calendar(s.week);
  const fans = Object.values(s.groups).filter((g) => g.agency_id === a.id && g.status !== 'disbanded').reduce((sum, g) => sum + groupFans(g), 0);
  const next = expToNext(a.level);
  const prev = expToNext(a.level - 1) ?? 0;
  const expPct = next ? Math.min(100, ((a.exp - prev) / (next - prev)) * 100) : 100;
  const local = getAuthMode() === 'local';
  return (
    <div className="px-hud z-30 flex flex-col gap-1 px-2 pt-1.5 pb-1 lg:flex-row lg:flex-wrap lg:items-center lg:gap-2 lg:pb-2">
      <div className="flex items-center gap-1 lg:w-[30rem] lg:shrink-0">
        <span className="flex min-h-9 shrink-0 flex-col justify-center rounded-md border-2 border-gold/70 bg-night/70 px-1.5 font-bold leading-none text-gold" title={`EXP ${a.exp}${next ? ` / ${next}` : ''}`}>
          <span className="flex items-center gap-1"><PxIcon name="star" /> {t('hud.level', { level: a.level })}</span>
          <span className="mt-0.5 h-1.5 w-full bg-violet" aria-hidden><span className="block h-full bg-gold" style={{ width: `${expPct}%` }} /></span>
        </span>
        <Pill icon="money" color="#FFC857" className={`min-w-0 flex-[1.3] ${a.money < 0 ? 'text-ruby' : ''}`} title={t('hud.money')}>{money(a.money)}</Pill>
        <Pill icon="fans" color="#FF6FA8" className="flex-1" title={`${t('hud.fans')}: ${num(fans)}`}>{new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(fans)}</Pill>
      </div>
      <div className="flex items-center gap-1 lg:min-w-[26rem] lg:flex-1">
        <span className="relative flex min-h-11 min-w-0 flex-1 items-center gap-1 overflow-hidden rounded-md border-2 border-white/15 bg-night/60 px-2 font-semibold">
          <span className="absolute inset-y-0 left-0 bg-violet/60" style={{ width: `${progress * 100}%` }} aria-hidden />
          <span className="relative flex min-w-0 items-center gap-1"><PxIcon name="calendar" /> <span className="truncate">{t('hud.week', { year: c.year, month: t(`month.${c.month}`), week: c.weekOfMonth })}</span></span>
        </span>
        {timeMode === 'auto' && <ClockControls />}
        {pend ? (
          <Link href="/game/production" className="px-btn secondary flex items-center gap-1 whitespace-nowrap" data-testid="next-week-blocked" title={t('err.productionPending', { title: pend.title, stage: pend.stage })}>
            <PxIcon name="lock" /> <span className="flex flex-col text-left leading-tight"><span className="text-sm">{t('hud.prodPending')}</span><span className="text-xs text-gold">{t('hud.prodStage', { stage: t(`stage.${pend.stage}`) })}</span></span>
          </Link>
        ) : <button
          className={`px-btn ${timeMode === 'manual' ? 'gold flex items-center gap-1 whitespace-nowrap' : ''}`}
          disabled={busy || a.bankrupt}
          onClick={() => void advanceWeek(false)}
          data-testid="next-week"
          aria-label={t('hud.next')}
          title={t('hud.runHint')}
        >
          {busy ? '…' : timeMode === 'manual' ? <>▶ {t('hud.run')}</> : '⏭'}
        </button>}
      </div>
      <div className={`items-center gap-1 lg:flex lg:basis-full xl:basis-auto ${compact ? 'hidden' : 'flex'}`}>
        {local && <span className="bg-gold px-2 text-sm text-[#1b1429]" role="status">{t('mode.local')}</span>}
        <Link href="/game/industry" className="flex min-w-0 items-center gap-1 bg-night/90 px-2 text-sm" data-testid="trend-chip" title={t('trend.title')}>
          <span aria-hidden>🔥</span> <span className="truncate">{t('trend.chip', { c: topTrends(s).concepts[0] ?? '-', g: topTrends(s).genres[0] ?? '-' })}</span>
        </Link>
      </div>
    </div>
  );
}

function Toolbar({ s, hidden }: { s: GameState; hidden?: boolean }) {
  const { t } = useGameT();
  const path = useGamePath();
  const inbox = pendingEvents(s).length + s.offers.filter((o) => o.active_until === undefined).length;
  return (
    <nav className={`px-toolbar pointer-events-none absolute inset-x-0 top-0 z-20 grid-cols-8 gap-0.5 px-1 pt-1 [&>*]:pointer-events-auto lg:flex lg:justify-end lg:gap-1.5 lg:py-1.5 ${hidden ? 'hidden' : 'grid'}`} aria-label={t('dock.system')}>
      {TOOLBAR.map((href) => {
        const n = navOf(href);
        return (
          <Link key={href} href={href} className="px-tool relative flex h-11 w-full min-w-0 items-center justify-center lg:w-11 lg:shrink-0" style={{ '--accent': SECTIONS.find((x) => x.routes.includes(href))?.color } as React.CSSProperties} aria-current={path === href ? 'page' : undefined} aria-label={t(n.key)} title={t(n.key)}>
            <PxIcon name={n.icon} scale={2} />
            {href === '/game/news' && pendingArticles(s).length > 0 && <span className="absolute top-0 right-0 rounded-sm bg-ruby px-1 text-sm leading-tight text-snow">{pendingArticles(s).length}</span>}
            {href === '/game/hub' && hubBadge(s) > 0 && <span className="absolute top-0 right-0 rounded-sm bg-ruby px-1 text-sm leading-tight text-snow">{hubBadge(s)}</span>}
            {href === '/game/inbox' && inbox > 0 && <span className="absolute top-0 right-0 rounded-sm bg-ruby px-1 text-sm leading-tight text-snow">{inbox}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

function Dock({ s }: { s: GameState }) {
  const { t } = useGameT();
  const path = useGamePath();
  return (
    <nav className="z-30 grid grid-cols-6 gap-0.5 border-t-2 border-[#1b1429] bg-plum px-1 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] lg:w-32 lg:shrink-0 lg:grid-cols-1 lg:content-start lg:gap-2 lg:border-t-0 lg:border-r-4 lg:px-2 lg:pt-2" aria-label="Menu game">
      {SECTIONS.filter((x) => x.id !== 'system').map((sec) => {
        const active = sec.routes.includes(path);
        const locked = sec.id === 'production' && !hasUnlock(s, 'debut');
        return (
          <Link
            key={sec.id}
            href={active ? '/game' : sec.routes[0]!}
            className={`px-dock flex min-h-[58px] flex-col lg:min-h-24 items-center justify-center gap-0.5 ${locked ? 'opacity-60 grayscale' : ''}`}
            style={{ '--accent': sec.color } as React.CSSProperties}
            aria-current={active ? 'page' : undefined}
            data-testid={`dock-${sec.id}`}
          >
            <span className="px-dock-icon"><PxIcon name={locked ? 'lock' : sec.icon} scale={2} /></span>
            <span className="block max-w-full truncate text-[0.95rem] leading-tight font-bold tracking-[-0.09em] max-[380px]:text-sm max-[340px]:text-xs lg:tracking-normal">{t(`dock.${sec.id}`)}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/** Panel popup bertab yang menampung halaman menu, di atas gedung. */
function Sheet({ s, children }: { s: GameState; children: React.ReactNode }) {
  const { t } = useGameT();
  const path = useGamePath();
  const router = useRouter();
  const sec = SECTIONS.find((x) => x.routes.includes(path));
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('[role="dialog"]') && router.push('/game');
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [router]);
  const routes = sec?.routes ?? [path];
  return (
    <div className="absolute inset-0 z-40 flex flex-col lg:left-auto lg:w-[min(860px,62%)] lg:p-2" data-testid="sheet" style={{ '--accent': sec?.color ?? '#FF6FA8' } as React.CSSProperties}>
      <div className="px-panel flex h-full w-full flex-col shadow-[-8px_0_24px_rgba(0,0,0,0.45)]">
        <div className="px-sheet-head flex items-center gap-1 p-1.5">
          <div className="flex flex-1 gap-1 overflow-x-auto" role="tablist">
            {routes.map((href) => {
              const n = navOf(href);
              const locked = n.unlock && !hasUnlock(s, n.unlock);
              return (
                <Link key={href} href={href} role="tab" aria-selected={href === path} className={`px-tab flex min-h-11 shrink-0 items-center gap-1 px-1.5 text-sm font-bold whitespace-nowrap sm:px-2 sm:text-base ${locked ? 'opacity-60' : ''}`}>
                  <PxIcon name={locked ? 'lock' : n.icon} /> {t(n.key)}
                </Link>
              );
            })}
          </div>
          <Link href="/game" className="px-btn secondary" aria-label={t('common.close')} data-testid="sheet-close">✕</Link>
        </div>
        <div className="px-sheet-body min-h-0 flex-1 overflow-y-auto p-2 sm:p-3">{children}</div>
      </div>
    </div>
  );
}

/** Waktu berjalan otomatis; berhenti bila ada laporan/keputusan yang perlu dilihat. */
function Ticker() {
  useEffect(() => {
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(0.5, (now - last) / 1000);
      last = now;
      const c = useClock.getState();
      const g = useGame.getState();
      const st = g.state;
      if (useSettings.getState().timeMode !== 'auto' || !c.speed || !st || g.busy || g.report || g.offline || document.querySelector('[role="dialog"]') || pendingEvents(st).length || st.agencies[st.player_agency_id]!.bankrupt) return;
      const p = c.progress + dt / WEEK_SECONDS[c.speed];
      if (p < 1) {
        c.setProgress(p);
        return;
      }
      c.setProgress(0);
      void advanceWeek(true);
    }, 100);
    return () => window.clearInterval(id);
  }, []);
  return null;
}

function BannerItem({ b }: { b: Banner }) {
  const { t, money } = useGameT();
  const drop = useClock((c) => c.dropBanner);
  useEffect(() => {
    const id = window.setTimeout(() => drop(b.id), b.report.month_report ? 15000 : 7000);
    return () => window.clearTimeout(id);
  }, [b.id, b.report.month_report, drop]);
  const r = b.report;
  const c = calendar(r.week);
  return (
    <button
      className="pointer-events-auto px-panel w-full p-2 text-left"
      onClick={() => {
        drop(b.id);
        useGame.setState({ report: r });
      }}
      aria-label={t('banner.open')}
    >
      <div className="flex justify-between gap-2 text-sm">
        <span className="text-gold">{r.month_report ? t('banner.month') : t('report.title', { week: `${c.year}-${c.month}-${c.weekOfMonth}` })}</span>
        <span className={r.money_delta >= 0 ? 'text-mint' : 'text-ruby'}>{r.money_delta >= 0 ? '+' : ''}{money(r.money_delta)}</span>
      </div>
      <ul className="truncate text-sm">
        {r.lines.slice(0, 2).map((l, i) => <ReportLine key={i} k={l.key} vars={l.vars} />)}
      </ul>
    </button>
  );
}

function Banners() {
  const banners = useClock((c) => c.banners);
  const { t } = useGameT();
  const s = useGame((x) => x.state);
  const speed = useClock((c) => c.speed);
  const waiting = s && speed > 0 && pendingEvents(s).length > 0;
  return (
    <div className="pointer-events-none absolute inset-x-2 top-14 z-20 flex flex-col gap-1" aria-live="polite">
      {waiting && <div className="bg-tangerine px-2 text-[#1b1429]">{t('clock.waitEvent')}</div>}
      {banners.map((b) => <BannerItem key={b.id} b={b} />)}
    </div>
  );
}

function Toasts({ toasts }: { toasts: Toast[] }) {
  const { t } = useGameT();
  const dismiss = useGame((x) => x.dismiss);
  return (
    <div className="pointer-events-none fixed right-2 bottom-2 z-[60] flex max-w-sm flex-col gap-2" aria-live="polite">
      {toasts.map((x) => (
        <button key={x.id} onClick={() => dismiss(x.id)} className={`pointer-events-auto px-panel p-3 text-left ${x.tone === 'error' ? 'text-ruby' : x.tone === 'good' ? 'text-mint' : ''}`}>
          {t(x.key, x.vars)}
        </button>
      ))}
    </div>
  );
}

export function ReportLine({ k, vars }: { k: string; vars: Record<string, string | number> }) {
  const { t, money } = useGameT();
  if (k === 'log.eventResolved') {
    // tampilkan nama event & pilihan yang manusiawi, bukan kode internal
    const ty = String(vars.type);
    const ch = String(vars.choice);
    const chKey = `choice.${ch}`;
    const chTxt = t(chKey) === chKey ? ch : t(chKey);
    return (
      <li className="flex items-start gap-1.5">
        <span className="mt-0.5 shrink-0"><PxIcon name={EVENT_ICON[ty] ?? 'info'} /></span>
        <span>{t('log.eventResolved2', { type: t(`evtype.${ty}`), choice: chTxt })}</span>
      </li>
    );
  }
  const v: Record<string, string | number> = { ...vars };
  if (typeof v.gig === 'string') v.gig = v.gig.startsWith('promo:') ? t(`promo.${v.gig.slice(6)}`).replace(/ \(.*\)$/, '') : t(`gig.${v.gig}`);
  for (const key of ['show', 'kind', 'venue', 'category', 'ceremony', 'market', 'type', 'channel']) if (typeof v[key] === 'string') v[key] = t(`${key === 'kind' ? 'offer' : key === 'category' ? 'award' : key === 'type' ? 'collab' : key}.${v[key]}`);
  if (typeof v.id === 'string') v.id = t(`ach.${v.id}`);
  if (typeof v.ev === 'string') v.ev = t(`cev.${v.ev}`);
  if (k === 'rep.idolWish' && typeof v.wish === 'string') v.wish = t(`wish.${v.wish}`);
  if (typeof v.unlocks === 'string') v.unlocks = (v.unlocks as string).split(', ').filter(Boolean).map((f) => t(`feature.${f}`)).join(', ');
  for (const key of ['fee', 'rev', 'amount', 'pay']) if (typeof v[key] === 'number') v[key] = money(v[key] as number).replace('₩', '');
  return (
    <li className="flex items-start gap-1.5">
      <span className="mt-0.5 shrink-0"><PxIcon name={iconForKey(k)} /></span>
      <span>{t(k, v)}{v.prev === 0 && k === 'rep.chart' ? <span className="ml-1 text-mint">NEW</span> : null}</span>
    </li>
  );
}

/** Laporan dipisah per grup: tab "Umum" + satu tab per grup (dengan logo & jumlah kabar). */
function ReportTabs({ s, lines }: { s: GameState; lines: WeekReport['lines'] }) {
  const { t } = useGameT();
  const gids = [...new Set(lines.map((l) => l.group_id).filter((x): x is string => !!x && !!s.groups[x]))]
    .sort((a, b) => Number(s.groups[b]!.agency_id === s.player_agency_id) - Number(s.groups[a]!.agency_id === s.player_agency_id));
  const general = lines.filter((l) => !l.group_id || !s.groups[l.group_id]);
  const tabs = [...(general.length || !gids.length ? ['__all'] : []), ...gids];
  const [tab, setTab] = useState(tabs[0]!);
  const cur = tabs.includes(tab) ? tab : tabs[0]!;
  const shown = cur === '__all' ? general : lines.filter((l) => l.group_id === cur);
  return (
    <div>
      {tabs.length > 1 && (
        <div className="mb-2 flex gap-1 overflow-x-auto pb-1" role="tablist" data-testid="report-tabs">
          {tabs.map((k) => {
            const g = s.groups[k];
            const n = k === '__all' ? general.length : lines.filter((l) => l.group_id === k).length;
            return (
              <button key={k} role="tab" aria-selected={cur === k} onClick={() => setTab(k)} data-testid="report-tab"
                className={`flex min-h-11 shrink-0 items-center gap-1 border-2 px-2 text-sm ${cur === k ? 'border-gold bg-violet' : 'border-violet bg-night'}`}>
                {g ? <Logo name={g.name} color={g.official_colors[0]!} style={g.logo_style} scale={1} /> : <PxIcon name="building" />}
                <span>{g ? g.name : t('report.general')}</span><b className="text-gold">{n}</b>
              </button>
            );
          })}
        </div>
      )}
      <ul className="space-y-1">
        {shown.length ? shown.map((l, i) => <ReportLine key={i} k={l.key} vars={l.vars} />) : <li>{t('report.nothing')}</li>}
      </ul>
    </div>
  );
}

function ReportModal() {
  const { t, money, num } = useGameT();
  const report = useGame((x) => x.report);
  const close = useGame((x) => x.closeReport);
  const s = useGame((x) => x.state);
  const playing = usePlayback((p) => !!p.scenes);
  if (!report || !s || playing) return null;
  const c = calendar(report.week);
  const mr = report.month_report;
  return (
    <Modal title={t('report.title', { week: `${c.year}-${c.month}-${c.weekOfMonth}` })} onClose={close} actions={<button className="px-btn" onClick={close} autoFocus>OK</button>}>
      <div className="mb-3 flex flex-wrap gap-4">
        <span>{t('report.money')}: <b className={report.money_delta >= 0 ? 'text-mint' : 'text-ruby'}>{report.money_delta >= 0 ? '+' : ''}{money(report.money_delta)}</b></span>
        <span>{t('report.fans')}: <b className="text-mint">+{num(Math.max(0, report.fans_delta))}</b></span>
      </div>
      <ReportTabs s={s} lines={report.lines} />
      {report.evaluation && (
        <div className="mt-3">
          <h3 className="font-bold text-gold">{t('report.evaluation')}</h3>
          <ol className="pl-5">
            {report.evaluation.map((e) => (
              <li key={e.idol_id}>#{e.rank} {s.idols[e.idol_id]?.stage_name ?? '?'} — {e.score}</li>
            ))}
          </ol>
        </div>
      )}
      {mr && (
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div>
            <h3 className="font-bold text-mint">{t('report.income')}</h3>
            {Object.entries(mr.income).map(([k, v]) => <div key={k} className="flex justify-between text-sm"><span>{k}</span><span>{money(v)}</span></div>)}
          </div>
          <div>
            <h3 className="font-bold text-ruby">{t('report.expense')}</h3>
            {Object.entries(mr.expense).map(([k, v]) => <div key={k} className="flex justify-between text-sm"><span>{k}</span><span>{money(v)}</span></div>)}
          </div>
        </div>
      )}
    </Modal>
  );
}

/** Event/krisis yang menunggu respons muncul setelah laporan ditutup. */
function EventModal({ s }: { s: GameState }) {
  const { t } = useGameT();
  const report = useGame((x) => x.report);
  const dispatch = useGame((x) => x.dispatch);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [result, setResult] = useState<string | null>(null);
  const { money, num } = useGameT();
  const playing = usePlayback((p) => !!p.scenes);
  const done = result ? s.events.find((x) => x.id === result) : undefined;
  if (done?.outcome && !playing) {
    const o = done.outcome;
    return (
      <Modal title={t('sev.result')} onClose={() => setResult(null)} actions={<button className="px-btn" onClick={() => setResult(null)} data-testid="story-ok">OK</button>}>
        {o.ok !== undefined && <p className={`mb-2 text-center text-xl font-bold ${o.ok ? 'text-mint' : 'text-ruby'}`}>{t(o.ok ? 'sev.ok' : 'sev.fail')}</p>}
        <div className="grid grid-cols-3 gap-1 text-center" data-testid="story-outcome">
          <div className="border-2 border-violet bg-night/70 p-2"><PxIcon name="fans" scale={2} /><b className={`block text-lg ${o.fans < 0 ? 'text-ruby' : 'text-mint'}`}>{o.fans >= 0 ? '+' : '−'}{num(Math.abs(o.fans))}</b><span className="text-xs text-lilac">{t('hud.fans')}</span></div>
          <div className="border-2 border-violet bg-night/70 p-2"><PxIcon name="money" scale={2} /><b className={`block text-lg ${o.money < 0 ? 'text-ruby' : 'text-mint'}`}>{o.money ? money(o.money) : '—'}</b><span className="text-xs text-lilac">{t('hud.money')}</span></div>
          <div className="border-2 border-violet bg-night/70 p-2"><PxIcon name="sns" scale={2} /><b className={`block text-lg ${o.buzz < 0 ? 'text-ruby' : 'text-mint'}`}>{o.buzz ? `${o.buzz > 0 ? '+' : ''}${o.buzz}` : '—'}</b><span className="text-xs text-lilac">Buzz</span></div>
        </div>
      </Modal>
    );
  }
  const e = pendingEvents(s).find((x) => !skipped.includes(x.id));
  if (report || !e || playing) return null;
  const story = e.type.startsWith('story:') ? storyEvents().find((d) => `story:${d.id}` === e.type) : undefined;
  const scandal = ['dating', 'live_blunder', 'old_post', 'plagiarism', 'leak', 'sasaeng', 'bullying'].includes(e.type);
  return (
    <Modal title={scandal ? `⚠ ${t('event.scandal')}` : t('hud.inbox')} onClose={() => setSkipped([...skipped, e.id])}>
      {typeof e.vars.pair === 'string' && (() => {
        const [x, y] = (e.vars.pair as string).split('|');
        const a = s.idols[x!];
        const b = s.idols[y!];
        return a && b ? (
          <div className="mb-2 flex items-center justify-center gap-3">
            <Portrait app={a.appearance} outfit={outfitSprite(a)} scale={3} />
            <PxIcon name="heart" scale={3} />
            <Portrait app={b.appearance} outfit={outfitSprite(b)} scale={3} />
          </div>
        ) : null;
      })()}
      <p className="mb-2 text-lg">{t(e.key, e.vars)}</p>
      <p className="mb-3 text-sm text-lilac">{t('event.deadline')}</p>
      <div className="flex flex-wrap gap-2">
        {e.choices.map((c) => {
          const fx = story?.choices.find((x) => x.id === c.id);
          return (
            <button key={c.id} className={`px-btn secondary ${story ? 'flex w-full flex-col items-start text-left' : ''}`} data-testid="event-choice"
              onClick={async () => { if ((await dispatch({ type: 'respond_event', event_id: e.id, choice: c.id })) && story) setResult(e.id); }}>
              <span>{t(c.key)}</span>
              {fx && <span className="mt-0.5 flex flex-wrap gap-1 text-xs">
                {fx.risk !== undefined && <span className="bg-gold px-1 text-[#1b1429]">{t('sev.risk', { p: Math.round(fx.risk * 100) })}</span>}
                {[fx.risk !== undefined ? fx.ok : fx].map((x) => x && (
                  <span key="fx" className="flex flex-wrap gap-1">
                    {x.fans ? <span className={x.fans < 0 ? 'bg-ruby px-1 text-snow' : 'bg-mint px-1 text-[#1b1429]'}>{t('hud.fans')} {x.fans > 0 ? '+' : '−'}{Math.round(Math.abs(x.fans) * 1000) / 10}%</span> : null}
                    {x.money ? <span className={x.money < 0 ? 'bg-ruby/70 px-1 text-snow' : 'bg-gold px-1 text-[#1b1429]'}>{money(x.money)}</span> : null}
                    {x.buzz ? <span className="bg-sky px-1 text-[#1b1429]">Buzz {x.buzz > 0 ? '+' : ''}{x.buzz}</span> : null}
                  </span>
                ))}
                {fx.fail?.fans ? <span className="bg-ruby px-1 text-snow">{t('sev.ifFail', { p: Math.round(Math.abs(fx.fail.fans) * 1000) / 10 })}</span> : null}
              </span>}
            </button>
          );
        })}
      </div>
    </Modal>
  );
}

function UnlockModal({ s }: { s: GameState }) {
  const { t } = useGameT();
  const report = useGame((x) => x.report);
  const level = s.agencies[s.player_agency_id]!.level;
  const [seen, setSeen] = useState(level);
  const b1 = useBrandRepArticle((x) => x.week !== null);
  const b2 = useWeeklyShow((x) => x.week !== null);
  const b3 = useAwardShow((x) => x.queue.length > 0);
  const busy = b1 || b2 || b3;
  if (report || busy || level <= seen) return null;
  const feats = Array.from({ length: level - seen }, (_, k) => unlocksAt(seen + k + 1)).flat();
  return (
    <Modal title={t('unlock.title')} onClose={() => setSeen(level)} actions={<button className="px-btn" onClick={() => setSeen(level)}>OK</button>}>
      <p className="mb-2 text-2xl text-gold">{t('hud.level', { level })}</p>
      <ul className="grid grid-cols-2 gap-1">{feats.map((f) => <li key={f} className="px-pop flex items-center gap-1.5 border-2 border-gold bg-night/70 px-2 py-1"><PxIcon name={iconForKey(f)} /> {t(`feature.${f}`)}</li>)}</ul>
    </Modal>
  );
}

/** "Selama kamu pergi" (SPEC §4.3). */
function OfflineModal() {
  const { t } = useGameT();
  const off = useGame((x) => x.offline);
  const close = useGame((x) => x.closeOffline);
  if (!off) return null;
  return (
    <Modal title={t('away.title')} onClose={close} actions={<button className="px-btn" onClick={close}>OK</button>}>
      <p>{off.stamina > 0 ? t('away.body', { hours: Math.floor(off.minutes / 60), n: off.idols, stamina: off.stamina }) : t('away.short', { minutes: off.minutes })}</p>
    </Modal>
  );
}

/** Laporan bulan pertama muncul setelah rekap animasi & laporan mingguan ditutup. */
function MonthGate({ s }: { s: GameState }) {
  const report = useGame((x) => x.report);
  const playing = usePlayback((p) => !!p.scenes);
  if (report || playing) return null;
  return <MonthReportModal s={s} />;
}

/** Pop-up tawaran brand muncul setelah rekap & laporan ditutup. */
/** Tombol khusus: stamina semua idol & trainee langsung penuh dengan biaya kecil. */
function StaminaButton({ s }: { s: GameState }) {
  const { t, money } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const cost = staminaRefillCost(s);
  const auto = s.auto_stamina !== false;
  const list = Object.values(s.idols).filter((i) => i.agency_id === s.player_agency_id && (i.status === 'trainee' || i.status === 'active'));
  if (!list.length) return null;
  const avgSt = Math.round(list.reduce((n, i) => n + i.condition.stamina, 0) / list.length);
  const full = list.every((i) => i.condition.stamina >= 100);
  if (full)
    return (
      <span className="absolute top-14 right-2 z-10 flex items-center gap-1">
        <span className="flex min-h-9 items-center gap-1 bg-night/85 px-2 text-xs text-mint" data-testid="stamina-refill"><PxIcon name="stamina" /> {t('stm.full')}</span>
        <AutoToggle on={auto} />
      </span>
    );
  return (
    <span className="absolute top-14 right-2 z-10 flex max-w-[60%] items-start gap-1">
    <button
      className="px-quest gold flex min-h-11 items-center gap-1.5 px-2 disabled:opacity-60"
      disabled={s.agencies[s.player_agency_id]!.money < cost}
      onClick={() => dispatch({ type: 'refill_stamina' })}
      title={t('stm.hint', { n: list.length })}
      data-testid="stamina-refill"
    >
      <PxIcon name="stamina" />
      <span className="flex flex-col text-left leading-tight">
        <b className="text-sm">{t('stm.btn')}</b>
        <span className="text-xs">{money(cost)} · {avgSt}%</span>
      </span>
    </button>
    <AutoToggle on={auto} />
    </span>
  );
}

/** Saklar isi stamina otomatis (akhir minggu, bila ada stamina < 50% & uang cukup). */
function AutoToggle({ on }: { on: boolean }) {
  const { t } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  return (
    <button className={`flex min-h-11 min-w-11 flex-col items-center justify-center rounded-lg px-1 text-xs leading-tight font-bold ${on ? 'bg-mint text-[#1b1429]' : 'bg-night/85 text-lilac'}`}
      onClick={() => dispatch({ type: 'set_auto_stamina', on: !on })} aria-pressed={on} title={t('stm.autoHint')} data-testid="stamina-auto">
      AUTO<span>{on ? 'ON' : 'OFF'}</span>
    </button>
  );
}

function BrandGate({ s }: { s: GameState }) {
  const report = useGame((x) => x.report);
  const playing = usePlayback((p) => !!p.scenes);
  const month = useMonthReport((x) => x.queue.length > 0);
  const show = useAwardShow((x) => x.queue.length > 0);
  const weekly = useWeeklyShow((x) => x.week !== null);
  const milestone = useMilestones((x) => x.queue.length > 0);
  const [mgrSeen, setMgrSeen] = useState<Record<number, boolean>>({});
  const [promoSeen, setPromoSeen] = useState<Record<number, boolean>>({});
  const [collabSeen, setCollabSeen] = useState<Record<number, boolean>>({});
  const [wishSeen, setWishSeen] = useState<Record<number, boolean>>({});
  const [momentSeen, setMomentSeen] = useState<Record<number, boolean>>({});
  const [newsSeen, setNewsSeen] = useState(-1);
  const [labelSeen, setLabelSeen] = useState(-1);
  const [auctionSeen, setAuctionSeen] = useState(-1);
  const article = useBrandRepArticle((x) => x.week !== null);
  if (playing) return null;
  if (show) return <AwardShowOverlay s={s} />;
  if (weekly) return <WeeklyShowOverlay s={s} />;
  if (milestone) return <MilestoneModal s={s} />;
  if (report || month || pendingEvents(s).length) return null;
  if (s.award_invite?.week === s.week && s.award_invite.status === 'pending') return <AwardInviteModal s={s} />;
  if (s.reaction_popup) return <ReactionModal s={s} />;
  if (s.audition_result) return <AuditionResultModal s={s} />;
  if (s.creation_offer || (s.creation_nego && s.creation_nego !== 'countered')) return <CreationOfferModal s={s} />;
  if (s.survival_invite?.status === 'pending') return <SurvivalInviteModal s={s} />;
  if (s.survival_popup) return <SurvivalCutModal key={s.survival_popup.episode} s={s} />;
  if (s.survival_deal?.status === 'pending' && s.groups[s.survival_deal.group_id]) return <SurvivalDealModal key={s.survival_deal.group_id} s={s} />;
  if ((s.news_popups ?? []).length) return <NewsPopup s={s} />;
  if ((s.work_popups ?? []).length) return <WorkResultsModal s={s} />;
  if (s.project_end_offer?.idol_ids.length) return <ProjectEndModal s={s} />;
  if (s.project_renewal && s.project_renewal.snoozed_week !== s.week && s.groups[s.project_renewal.group_id]) return <RenewalModal key={s.project_renewal.group_id} s={s} />;
  if (article) return <BrandRepModal s={s} />;
  if (s.offers.some((o) => o.active_until === undefined && o.created === s.week)) return <JobOfferModal s={s} />;
  if ((s.fan_moments ?? []).some((m) => m.status === 'pending' && m.week === s.week) && !momentSeen[s.week]) return <FanMomentModal s={s} onDone={() => setMomentSeen({ ...momentSeen, [s.week]: true })} />;
  if ((s.idol_wishes ?? []).some((w) => w.created === s.week - 1) && !wishSeen[s.week]) return <IdolWishModal s={s} onDone={() => setWishSeen({ ...wishSeen, [s.week]: true })} />;
  if ((s.collab_offers ?? []).some((o) => o.expires === s.week + 2) && !collabSeen[s.week]) return <CollabOfferModal s={s} onDone={() => setCollabSeen({ ...collabSeen, [s.week]: true })} />;
  if ((s.manager_proposals ?? []).some((p) => p.created === s.week) && !mgrSeen[s.week]) return <ManagerProposalModal s={s} onDone={() => setMgrSeen({ ...mgrSeen, [s.week]: true })} />;
  if (newsSeen !== s.week && (s.articles ?? []).some((a) => a.until !== undefined && a.week === s.week)) return <ArticlePopup key={s.week} s={s} onDone={() => setNewsSeen(s.week)} />;
  if (labelSeen !== s.week && (s.label_requests ?? []).some((r) => r.created === s.week)) return <LabelRequestModal s={s} onDone={() => setLabelSeen(s.week)} />;
  if (auctionSeen !== s.week && s.hub?.auction?.week === s.week && !s.hub.auction.result && !s.hub.auction.log.length) return <AuctionInvite s={s} onDone={() => setAuctionSeen(s.week)} />;
  if ((s.promo_offers ?? []).some((o) => o.created === s.week) && !promoSeen[s.week]) return <PromoOfferModal s={s} onDone={() => setPromoSeen({ ...promoSeen, [s.week]: true })} />;
  return <BrandOfferModal s={s} />;
}

function Bankrupt() {
  const { t } = useGameT();
  const router = useRouter();
  const exit = useGame((x) => x.exit);
  return (
    <Modal title={t('log.bankrupt')}>
      <button className="px-btn" onClick={() => { exit(); router.push('/'); }}>{t('common.back')}</button>
    </Modal>
  );
}

export function GameShell({ children }: { children: React.ReactNode }) {
  const s = useGame((x) => x.state);
  const toasts = useGame((x) => x.toasts);
  const selectedIdol = useGame((x) => x.selectedIdol);
  const selectedRoom = useGame((x) => x.selectedRoom);
  const path = useGamePath();
  if (!s) return null;
  const home = path === '/game';
  return (
    <div className="fixed inset-0 flex justify-center bg-[#0e0a18]">
      <div className="relative flex h-full w-full max-w-[640px] flex-col overflow-hidden bg-night shadow-[0_0_0_4px_#4b3a6b] md:max-w-none 2xl:max-w-[1800px]">
        <Hud s={s} compact={!home} />
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row-reverse">
        <div className="relative min-h-0 flex-1">
          <BuildingView className="absolute inset-0" />
          <Toolbar s={s} hidden={!home} />
          {home && <StaminaButton s={s} />}
          {home && <div className="absolute top-14 left-2 z-10"><QuestCard s={s} /></div>}
          <Banners />
          <WeekPlayback />
          {home ? <div className="pointer-events-none absolute inset-x-2 bottom-2 z-10 [&>*]:pointer-events-auto">{children}</div> : <Sheet s={s}>{children}</Sheet>}
        </div>
        <Dock s={s} />
        </div>
      </div>
      <Ticker />
      <OfflineModal />
      <ReportModal />
      <EventModal s={s} />
      <MonthGate s={s} />
      <BrandGate s={s} />
      <UnlockModal key={s.seed} s={s} />
      {selectedIdol && <IdolPanel s={s} id={selectedIdol} />}
      {selectedRoom && <RoomPanel s={s} room={selectedRoom} />}
      {s.agencies[s.player_agency_id]!.bankrupt && <Bankrupt />}
      <WhatsNew />
      <Toasts toasts={toasts} />
    </div>
  );
}

export { Bar };
