'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { calendar, type GameState, type GameEvent } from '@/engine';
import { groupFans } from '@/engine/idol';
import { expToNext, hasUnlock, unlocksAt } from '@/engine/levels';
import { useGame, type Toast } from '@/game/store';
import { Bar, Modal, PxIcon, useGameT } from './kit';
import { IdolPanel, RoomPanel } from './panels';

export const GAME_NAV: { href: string; key: string; icon: string; unlock?: string }[] = [
  { href: '/game', key: 'nav.building', icon: 'building' },
  { href: '/game/idols', key: 'nav.idols', icon: 'user' },
  { href: '/game/schedule', key: 'nav.schedule', icon: 'calendar' },
  { href: '/game/groups', key: 'nav.groups', icon: 'fans', unlock: 'debut' },
  { href: '/game/production', key: 'nav.production', icon: 'album', unlock: 'debut' },
  { href: '/game/promo', key: 'nav.promo', icon: 'mic', unlock: 'debut' },
  { href: '/game/charts', key: 'nav.charts', icon: 'chart' },
  { href: '/game/shows', key: 'nav.shows', icon: 'trophy' },
  { href: '/game/fandom', key: 'nav.fandom', icon: 'sns' },
  { href: '/game/industry', key: 'nav.industry', icon: 'news' },
  { href: '/game/city', key: 'nav.city', icon: 'home' },
  { href: '/game/collab', key: 'nav.collab', icon: 'collab', unlock: 'collab_challenge' },
  { href: '/game/dressing', key: 'nav.dressing', icon: 'outfit' },
  { href: '/game/agency', key: 'nav.agency', icon: 'money' },
  { href: '/game/inbox', key: 'nav.inbox', icon: 'alert' },
  { href: '/game/achievements', key: 'nav.achievements', icon: 'crown' },
  { href: '/game/settings', key: 'nav.settingsPage', icon: 'settings' },
];

export function pendingEvents(s: GameState): GameEvent[] {
  return s.events.filter((e) => !e.resolved);
}

function Hud({ s }: { s: GameState }) {
  const { t, money, num } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const busy = useGame((x) => x.busy);
  const a = s.agencies[s.player_agency_id]!;
  const c = calendar(s.week);
  const fans = Object.values(s.groups).filter((g) => g.agency_id === a.id && g.status !== 'disbanded').reduce((sum, g) => sum + groupFans(g), 0);
  const next = expToNext(a.level);
  const inbox = pendingEvents(s).length + s.offers.filter((o) => o.active_until === undefined).length;
  return (
    <div className="sticky top-0 z-30 flex flex-wrap items-center gap-x-4 gap-y-1 border-b-4 border-violet bg-plum px-3 py-2">
      <span className="flex items-center gap-1 font-semibold" title={t('hud.week', { year: c.year, month: t(`month.${c.month}`), week: c.weekOfMonth })}>
        <PxIcon name="calendar" /> {t('hud.week', { year: c.year, month: t(`month.${c.month}`), week: c.weekOfMonth })}
      </span>
      <span className={`flex items-center gap-1 ${a.money < 0 ? 'text-ruby' : ''}`} title={t('hud.money')}>
        <PxIcon name="money" /> {money(a.money)}
      </span>
      <span className="flex items-center gap-1" title={t('hud.fans')}>
        <PxIcon name="fans" /> {num(fans)}
      </span>
      <span className="flex min-w-28 items-center gap-1" title={`EXP ${a.exp}${next ? ` / ${next}` : ''}`}>
        <PxIcon name="star" /> {t('hud.level', { level: a.level })}
        {next && <span className="ml-1 h-2 w-14 bg-night"><span className="block h-full bg-gold" style={{ width: `${Math.min(100, ((a.exp - (expToNext(a.level - 1) ?? 0)) / (next - (expToNext(a.level - 1) ?? 0))) * 100)}%` }} /></span>}
      </span>
      <Link href="/game/inbox" className="relative flex items-center gap-1" aria-label={t('hud.inbox')}>
        <PxIcon name="alert" />
        {inbox > 0 && <span className="bg-ruby px-1.5 text-sm text-snow">{inbox}</span>}
      </Link>
      <button className="px-btn ml-auto" disabled={busy || a.bankrupt} onClick={() => dispatch({ type: 'advance_week' })} data-testid="next-week">
        {busy ? t('hud.processing') : `${t('hud.next')} ▶`}
      </button>
    </div>
  );
}

function Nav({ s }: { s: GameState }) {
  const { t } = useGameT();
  const path = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto border-b-2 border-violet bg-night px-2 py-1 lg:w-52 lg:shrink-0 lg:flex-col lg:overflow-visible lg:border-r-2 lg:border-b-0" aria-label="Menu game">
      {GAME_NAV.map((n) => {
        const locked = n.unlock && !hasUnlock(s, n.unlock);
        const active = path === n.href;
        return (
          <Link
            key={n.href}
            href={n.href}
            className={`flex min-h-11 shrink-0 items-center gap-2 px-2 whitespace-nowrap ${active ? 'bg-violet text-gold' : 'hover:bg-plum'} ${locked ? 'opacity-50' : ''}`}
            aria-current={active ? 'page' : undefined}
          >
            <PxIcon name={locked ? 'lock' : n.icon} /> {t(n.key)}
          </Link>
        );
      })}
    </nav>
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
  const v: Record<string, string | number> = { ...vars };
  for (const key of ['show', 'kind', 'venue', 'category', 'ceremony', 'market', 'type', 'channel']) if (typeof v[key] === 'string') v[key] = t(`${key === 'kind' ? 'offer' : key === 'category' ? 'award' : key === 'type' ? 'collab' : key}.${v[key]}`);
  if (typeof v.id === 'string') v.id = t(`ach.${v.id}`);
  if (typeof v.unlocks === 'string') v.unlocks = (v.unlocks as string).split(', ').filter(Boolean).map((f) => t(`feature.${f}`)).join(', ');
  for (const key of ['fee', 'rev', 'amount']) if (typeof v[key] === 'number') v[key] = money(v[key] as number).replace('₩', '');
  if (v.prev === 0 && k === 'rep.chart') return <li>{t(k, v)} <span className="text-mint">NEW</span></li>;
  return <li>{t(k, v)}</li>;
}

function ReportModal() {
  const { t, money, num } = useGameT();
  const report = useGame((x) => x.report);
  const close = useGame((x) => x.closeReport);
  const s = useGame((x) => x.state);
  if (!report || !s) return null;
  const c = calendar(report.week);
  const mr = report.month_report;
  return (
    <Modal title={t('report.title', { week: `${c.year}-${c.month}-${c.weekOfMonth}` })} onClose={close} actions={<button className="px-btn" onClick={close} autoFocus>OK</button>}>
      <div className="mb-3 flex flex-wrap gap-4">
        <span>{t('report.money')}: <b className={report.money_delta >= 0 ? 'text-mint' : 'text-ruby'}>{report.money_delta >= 0 ? '+' : ''}{money(report.money_delta)}</b></span>
        <span>{t('report.fans')}: <b className="text-mint">+{num(Math.max(0, report.fans_delta))}</b></span>
      </div>
      <ul className="list-disc space-y-1 pl-5">
        {report.lines.length ? report.lines.map((l, i) => <ReportLine key={i} k={l.key} vars={l.vars} />) : <li>{t('report.nothing')}</li>}
      </ul>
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
  const e = pendingEvents(s).find((x) => !skipped.includes(x.id));
  if (report || !e) return null;
  const scandal = ['dating', 'live_blunder', 'old_post', 'plagiarism', 'leak', 'sasaeng', 'bullying'].includes(e.type);
  return (
    <Modal title={scandal ? `⚠ ${t('event.scandal')}` : t('hud.inbox')} onClose={() => setSkipped([...skipped, e.id])}>
      <p className="mb-2 text-lg">{t(e.key, e.vars)}</p>
      <p className="mb-3 text-sm text-lilac">{t('event.deadline')}</p>
      <div className="flex flex-wrap gap-2">
        {e.choices.map((c) => (
          <button key={c.id} className="px-btn secondary" onClick={() => dispatch({ type: 'respond_event', event_id: e.id, choice: c.id })}>
            {t(c.key)}
          </button>
        ))}
      </div>
    </Modal>
  );
}

function UnlockModal({ s }: { s: GameState }) {
  const { t } = useGameT();
  const report = useGame((x) => x.report);
  const level = s.agencies[s.player_agency_id]!.level;
  const [seen, setSeen] = useState(level);
  if (report || level <= seen) return null;
  const feats = Array.from({ length: level - seen }, (_, k) => unlocksAt(seen + k + 1)).flat();
  return (
    <Modal title={t('unlock.title')} onClose={() => setSeen(level)} actions={<button className="px-btn" onClick={() => setSeen(level)}>OK</button>}>
      <p className="mb-2 text-2xl text-gold">{t('hud.level', { level })}</p>
      <ul className="list-disc pl-5">{feats.map((f) => <li key={f}>{t(`feature.${f}`)}</li>)}</ul>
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
  if (!s) return null;
  return (
    <div className="flex min-h-[calc(100dvh-7rem)] flex-col">
      <Hud s={s} />
      <div className="flex flex-1 flex-col lg:flex-row">
        <Nav s={s} />
        <div className="min-w-0 flex-1 p-3">{children}</div>
      </div>
      <OfflineModal />
      <ReportModal />
      <EventModal s={s} />
      <UnlockModal key={s.seed} s={s} />
      {selectedIdol && <IdolPanel s={s} id={selectedIdol} />}
      {selectedRoom && <RoomPanel s={s} room={selectedRoom} />}
      {s.agencies[s.player_agency_id]!.bankrupt && <Bankrupt />}
      <Toasts toasts={toasts} />
    </div>
  );
}

export { Bar };
