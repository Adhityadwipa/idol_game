'use client';
import { useState } from 'react';
import { calendar, FACILITIES, MARKETS, STAFF_ROLES, type Market, type VenueId } from '@/engine';
import { facilityCost, monthlyCosts, staffSalary } from '@/engine/finance';
import { members } from '@/engine/group';
import { hasUnlock } from '@/engine/levels';
import { VENUE_IDS, VENUES } from '@/engine/stage';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { Card, PageTitle, PxIcon, Tag, useGameT } from '@/ui/game/kit';
import { PerformanceView } from '@/ui/game/PerformanceView';

function Concerts() {
  const { t, money, num } = useGameT();
  const s = useGame((x) => x.state)!;
  const dispatch = useGame((x) => x.dispatch);
  const groups = Object.values(s.groups).filter((g) => g.agency_id === s.player_agency_id && g.status === 'active');
  const [gid, setGid] = useState(groups[0]?.id ?? '');
  const [venue, setVenue] = useState<VenueId>('hall');
  const [market, setMarket] = useState<Market>('KR');
  const last = [...s.concerts].reverse().find((c) => c.result && s.groups[c.group_id]?.agency_id === s.player_agency_id);
  const lg = last ? s.groups[last.group_id] : undefined;
  const v = VENUES[venue];
  return (
    <Card>
      <h2 id="concert" className="mb-2 text-xl font-bold text-gold">{t('ag.concerts')}</h2>
      {last?.result && lg && (
        <div className="mb-3">
          <PerformanceView
            options={{ backdrop: 'concert', anim: 'dance-4', members: members(s, lg).map((m) => ({ id: m.id, app: m.appearance, outfit: outfitSprite(m) })), crowd: last.result.attendance / last.result.capacity, lightstick: { shape: lg.lightstick, color: lg.official_colors[0]! }, accent: lg.official_colors[0], lines: lg.member_ids, closeups: true, confetti: true }}
            className="aspect-video max-h-[42dvh] w-full"
          />
          <p className="mt-1">{t(`venue.${last.venue}`)} · {num(last.result.attendance)}/{num(last.result.capacity)} · {money(last.result.revenue + last.result.merch)} · +{num(last.result.fans_gain)} fans{last.result.attendance >= last.result.capacity ? ' · SOLD OUT' : ''}</p>
        </div>
      )}
      {!hasUnlock(s, 'concert') ? <p className="text-lilac">{t('common.locked', { level: 5 })}</p> : !groups.length ? <p className="text-lilac">{t('collab.needActive')}</p> : (
        <div className="grid gap-2 md:grid-cols-3">
          <select className="px-input" value={gid} onChange={(e) => setGid(e.target.value)} aria-label={t('nav.groups')}>{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
          <select className="px-input" value={venue} onChange={(e) => { const nv = e.target.value as VenueId; setVenue(nv); setMarket(VENUES[nv].markets[0] as Market); }} aria-label={t('ag.venue')}>
            {VENUE_IDS.map((k) => <option key={k} value={k} disabled={s.agencies[s.player_agency_id]!.level < VENUES[k].level}>{t(`venue.${k}`)} · {num(VENUES[k].seats * VENUES[k].shows)} · Lv {VENUES[k].level}</option>)}
          </select>
          <select className="px-input" value={market} onChange={(e) => setMarket(e.target.value as Market)} aria-label={t('ag.market')}>{v.markets.map((m) => <option key={m} value={m}>{t(`market.${m}`)}</option>)}</select>
          <p className="text-sm md:col-span-2">{t('common.cost')}: {money(v.cost)} · {t('ag.ticket')}: {money(v.ticket)} · {v.shows}×</p>
          <button className="px-btn" onClick={() => dispatch({ type: 'plan_concert', group_id: gid, venue, market })}>{t('ag.plan')}</button>
        </div>
      )}
      <ul className="mt-2 text-sm">{s.concerts.filter((c) => !c.result).map((c) => <li key={c.id}>⏳ {s.groups[c.group_id]?.name} · {t(`venue.${c.venue}`)} · {t('ag.onWeek', { week: c.week - s.week })}</li>)}</ul>
    </Card>
  );
}

function Survival() {
  const { t } = useGameT();
  const s = useGame((x) => x.state)!;
  const dispatch = useGame((x) => x.dispatch);
  const { weekOfYear, year } = calendar(s.week);
  const trainees = Object.values(s.idols).filter((i) => i.agency_id === s.player_agency_id && i.status === 'trainee');
  const sv = s.survival?.year === year ? s.survival : null;
  const [pick, setPick] = useState<string[]>(sv?.registered ?? []);
  if (!hasUnlock(s, 'survival')) return null;
  const alive = sv?.contestants.filter((c) => c.eliminated_round === null) ?? [];
  return (
    <Card>
      <h2 className="mb-2 text-xl font-bold text-gold">{t('surv.title')}</h2>
      <p className="mb-2 text-sm text-lilac">{t('surv.info')}</p>
      {weekOfYear >= 13 && weekOfYear <= 16 && (
        <div className="mb-2 flex flex-wrap gap-2">
          {trainees.map((i) => <button key={i.id} className={`px-btn ${pick.includes(i.id) ? '' : 'secondary'}`} onClick={() => setPick((p) => (p.includes(i.id) ? p.filter((x) => x !== i.id) : [...p, i.id].slice(0, 3)))}>{i.stage_name}</button>)}
          <button className="px-btn" onClick={() => dispatch({ type: 'register_survival', idol_ids: pick })}>{t('surv.register', { n: pick.length })}</button>
        </div>
      )}
      {sv && sv.round >= 1 && (
        <>
          <div className="mb-2 flex flex-wrap gap-2">
            {(['balanced', 'screen_time', 'skill'] as const).map((k) => <button key={k} className={`px-btn ${sv.strategy === k ? '' : 'secondary'}`} onClick={() => dispatch({ type: 'survival_strategy', strategy: k })}>{t(`surv.strat.${k}`)}</button>)}
          </div>
          <PerformanceView options={{ backdrop: 'survival', anim: 'idle', members: alive.slice(0, 11).map((c) => s.idols[c.idol_id]).filter(Boolean).map((i) => ({ id: i!.id, app: i!.appearance, outfit: null })), crowd: 0.5 }} className="aspect-video max-h-[36dvh] w-full" />
          <ol className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
            {[...sv.contestants].sort((a, b) => (a.rank || 999) - (b.rank || 999)).slice(0, 20).map((c) => (
              <li key={c.idol_id} className={c.agency_id === s.player_agency_id ? 'text-pink' : ''}>#{c.rank || '-'} {s.idols[c.idol_id]?.stage_name} · {s.agencies[c.agency_id]?.name} · {c.score}{c.eliminated_round ? ` · ✕${c.eliminated_round}` : ''}</li>
            ))}
          </ol>
        </>
      )}
    </Card>
  );
}

export default function AgencyPage() {
  const { t, money } = useGameT();
  const s = useGame((x) => x.state)!;
  const dispatch = useGame((x) => x.dispatch);
  const a = s.agencies[s.player_agency_id]!;
  const costs = monthlyCosts(s);
  const [loan, setLoan] = useState(50_000_000);
  const contracts = Object.values(s.idols).filter((i) => i.agency_id === a.id && i.contract && i.status !== 'left');
  return (
    <div className="flex flex-col gap-3">
      <PageTitle icon="money" right={<Tag tone="gold">Rep {Math.round(a.reputation)}</Tag>}>{t('nav.agency')}</PageTitle>
      <Concerts />
      <Survival />
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('ag.facilities')}</h2>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {FACILITIES.map((f) => {
            const l = a.facilities[f];
            return (
              <div key={f} className="flex flex-col gap-1 bg-night/60 p-2">
                <div className="flex items-center gap-2"><b className="flex-1">{t(`fac.${f}`)}</b><span className="text-gold">{'★'.repeat(l)}{'☆'.repeat(5 - l)}</span></div>
                <span className="text-sm text-lilac">{t(`fac.${f}.d`)}</span>
                {l < 5 && <button className="px-btn secondary" disabled={a.money < facilityCost(l)} onClick={() => dispatch({ type: 'upgrade_facility', facility: f })}>{t('bld.upgrade', { cost: money(facilityCost(l)).replace('₩', '') })}</button>}
              </div>
            );
          })}
        </div>
      </Card>
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('ag.staff')}</h2>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {STAFF_ROLES.map((r) => {
            const l = a.staff[r];
            return (
              <div key={r} className="flex flex-col gap-1 bg-night/60 p-2">
                <b>{t(`staff.${r}`)} {l ? `· Lv ${l}` : ''}</b>
                <span className="text-sm text-lilac">{t(`staff.${r}.d`)}</span>
                <span className="text-sm">{t('ag.salary')}: {money(staffSalary(r, Math.max(1, l)))}{t('ag.perMonth')}</span>
                <div className="flex gap-1">
                  <button className="px-btn secondary" disabled={l <= 0} onClick={() => dispatch({ type: 'set_staff', role: r, level: l - 1 })}>−</button>
                  <button className="px-btn" disabled={l >= 5} onClick={() => dispatch({ type: 'set_staff', role: r, level: l + 1 })}>+</button>
                </div>
              </div>
            );
          })}
        </div>
      </Card>
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('ag.finance')}</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <h3 className="font-bold">{t('ag.monthly')}</h3>
            {Object.entries(costs).map(([k, v]) => <div key={k} className="flex justify-between text-sm"><span>{k}</span><span>{money(v)}</span></div>)}
          </div>
          <div>
            <h3 className="font-bold">{t('ag.cashflow')}</h3>
            <div className="flex h-24 items-end gap-1" role="img" aria-label={t('ag.cashflow')}>
              {s.ledger.slice(-12).map((m, k) => {
                const net = Object.values(m.income).reduce((x, y) => x + y, 0) - Object.values(m.expense).reduce((x, y) => x + y, 0);
                const max = Math.max(1, ...s.ledger.slice(-12).map((mm) => Math.abs(Object.values(mm.income).reduce((x, y) => x + y, 0) - Object.values(mm.expense).reduce((x, y) => x + y, 0))));
                return <div key={k} title={`${m.year}-${m.month}: ${money(net)}`} className={`flex-1 ${net >= 0 ? 'bg-mint' : 'bg-ruby'}`} style={{ height: `${Math.max(4, (Math.abs(net) / max) * 100)}%` }} />;
              })}
            </div>
          </div>
        </div>
        <h3 className="mt-3 font-bold">{t('ag.loans')}</h3>
        <div className="flex flex-wrap items-center gap-2">
          <select className="px-input" value={loan} onChange={(e) => setLoan(Number(e.target.value))} aria-label={t('ag.loans')}>{[50e6, 100e6, 200e6, 500e6].map((v) => <option key={v} value={v}>{money(v)}</option>)}</select>
          <button className="px-btn secondary" onClick={() => dispatch({ type: 'take_loan', amount: loan })}>{t('ag.borrow')}</button>
          {a.loans.map((l) => <button key={l.id} className="px-btn secondary" onClick={() => dispatch({ type: 'repay_loan', loan_id: l.id })}>{t('ag.repay')} {money(l.principal)}</button>)}
        </div>
      </Card>
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('ag.contracts')}</h2>
        <ul className="grid gap-1 text-sm sm:grid-cols-2">
          {contracts.map((i) => {
            const c = i.contract!;
            const end = c.start_week + c.length_weeks;
            return <li key={i.id} className="flex items-center gap-2 bg-night/60 p-1"><PxIcon name="contract" scale={1} /> {i.stage_name} · {c.type} · {Math.round(c.agency_share * 100)}% · {t('ag.ends', { year: calendar(Math.max(1, end)).year })} · debt {money(c.debt)}{i.status === 'military' ? ` · ${t('status.military')}` : ''}</li>;
          })}
        </ul>
        <p className="mt-2 text-sm text-lilac">{t('ag.contractInfo')}</p>
      </Card>
      <div className="flex flex-wrap gap-1">{MARKETS.map((m) => <Tag key={m}>{t(`market.${m}`)}</Tag>)}</div>
    </div>
  );
}
