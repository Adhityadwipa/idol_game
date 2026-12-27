'use client';
import Link from 'next/link';
import { idolTag } from '@/engine/idol';
import { useState } from 'react';
import { contractTerms } from '@/engine/agency';
import { calendar, FACILITIES, MARKETS, STAFF_ROLES, type Market, type VenueId } from '@/engine';
import { facilityCost, monthlyCosts, staffSalary } from '@/engine/finance';
import { members } from '@/engine/group';
import { hasUnlock } from '@/engine/levels';
import { survivalBrand, VENUE_IDS, VENUES } from '@/engine/stage';
import { ShowBadge } from '@/ui/game/SurvivalCut';
import { Holdings } from '@/ui/game/Holdings';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { Card, PageTitle, PxIcon, Tag, useGameT, Portrait } from '@/ui/game/kit';
import { PerformanceView } from '@/ui/game/PerformanceView';
import { balance } from '@/engine/core';
import { roomBonusPct } from '@/engine/training';

const MAX_LV = balance.facility_max_level;

const FAC_ICON: Record<string, string> = { dance: 'dance-shoe', vocal: 'mic', rap: 'music', studio: 'album', dorm: 'home', gym: 'stamina', cafeteria: 'star', counseling: 'mood', content: 'camera', building: 'building' };
const STAFF_ICON: Record<string, string> = { manager: 'calendar', trainer_vocal: 'mic', trainer_dance: 'dance-shoe', trainer_rap: 'music', producer: 'album', choreographer: 'star', stylist: 'outfit', ar: 'chart', pr: 'news', legal: 'contract', counselor: 'mood', marketing: 'sns' };

/** Level sebagai blok berwarna (fasilitas sampai Lv 10, staf sampai Lv 5). */
function Levels({ l, max = 5 }: { l: number; max?: number }) {
  return (
    <div className="flex gap-0.5" role="meter" aria-valuenow={l} aria-valuemin={0} aria-valuemax={max} aria-label={`Lv ${l}`}>
      {Array.from({ length: max }, (_, k) => k + 1).map((k) => <span key={k} className={`h-2.5 flex-1 ${k <= l ? 'bg-gold' : 'bg-night'}`} />)}
      <span className="ml-1 text-xs font-bold text-gold">Lv {l}/{max}</span>
    </div>
  );
}

function Concerts() {
  const { t } = useGameT();
  return (
    <Card>
      <h2 id="concert" className="mb-2 text-xl font-bold text-gold">{t('ag.concerts')}</h2>
      <Link href="/game/concert" className="px-btn inline-flex items-center gap-2"><PxIcon name="concert" /> {t('con.title')}</Link>
    </Card>
  );
}

function Survival() {
  const { t } = useGameT();
  const year = calendar(useGame((x) => x.state)!.week).year;
  return (
    <Card>
      <h2 className="mb-2 text-xl font-bold text-gold">{t('surv.title', { name: survivalBrand(year).name })}</h2>
      <div className="mb-2"><ShowBadge year={year} /></div>
      <Link href="/game/survival" className="px-btn inline-flex items-center gap-2"><PxIcon name="star" /> {t('surv.open')}</Link>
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
      <PageTitle icon="money" right={<Tag tone="gold">{t('rep.agency')} {Math.round(a.reputation)}</Tag>}>{t('nav.agency')}</PageTitle>
      <Card>
        <h2 className="mb-1 text-xl font-bold text-gold">{t('rep.agency')} · {Math.round(a.reputation)}/100</h2>
        <div className="h-4 w-full bg-night"><div className="h-4 bg-gold" style={{ width: `${Math.min(100, a.reputation)}%` }} /></div>
        <p className="mt-1 text-sm text-lilac">{t('rep.agencyInfo')}</p>
      </Card>
      <Concerts />
      <Survival />
      <Holdings s={s} />
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('ag.facilities')}</h2>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {[...FACILITIES].sort((x, y) => facilityCost(a.facilities[x]) - facilityCost(a.facilities[y])).map((f) => {
            const l = a.facilities[f];
            return (
              <div key={f} className="flex flex-col gap-1 border-2 border-violet bg-night/60 p-2 transition-colors hover:border-gold" title={t(`fac.${f}.d`)}>
                <div className="flex items-center gap-2">
                  <PxIcon name={FAC_ICON[f] ?? 'building'} scale={2} />
                  <b className="min-w-0 flex-1 truncate">{t(`fac.${f}`)}</b>
                </div>
                <Levels l={l} max={MAX_LV} />
                <span className="truncate text-xs text-lilac">{t(`fac.${f}.d`)}</span>
                {roomBonusPct(a, f, MAX_LV) > 0 && <span className="text-xs text-mint" data-testid="fac-bonus">{f === 'building' ? t('bld.buildingBonus', { n: roomBonusPct(a, f) }) : t('bld.trainBonus', { n: roomBonusPct(a, f) })}{l < MAX_LV ? ` → +${roomBonusPct(a, f, l + 1)}%` : ''}</span>}
                {l < MAX_LV && <button className="px-btn secondary" disabled={a.money < facilityCost(l)} onClick={() => dispatch({ type: 'upgrade_facility', facility: f })}>{t('bld.upgrade', { cost: money(facilityCost(l)).replace('₩', '') })}</button>}
              </div>
            );
          })}
        </div>
      </Card>
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('ag.staff')}</h2>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {[...STAFF_ROLES].sort((x, y) => staffSalary(x, Math.min(5, a.staff[x] + 1)) - staffSalary(y, Math.min(5, a.staff[y] + 1))).map((r) => {
            const l = a.staff[r];
            return (
              <div key={r} className="flex flex-col gap-1 border-2 border-violet bg-night/60 p-2 transition-colors hover:border-gold" title={t(`staff.${r}.d`)}>
                <div className="flex items-center gap-2">
                  <PxIcon name={STAFF_ICON[r] ?? 'user'} scale={2} />
                  <b className="min-w-0 flex-1 truncate">{t(`staff.${r}`)}</b>
                </div>
                <Levels l={l} />
                <span className="truncate text-xs text-lilac">{t(`staff.${r}.d`)}</span>
                <div className="flex items-center gap-1">
                  <button className="px-btn secondary" disabled={l <= 0} onClick={() => dispatch({ type: 'set_staff', role: r, level: l - 1 })} aria-label="−">−</button>
                  <span className="flex flex-1 items-center justify-center gap-1 text-sm"><PxIcon name="money" /> {money(staffSalary(r, Math.max(1, l)))}</span>
                  <button className="px-btn" disabled={l >= 5} onClick={() => dispatch({ type: 'set_staff', role: r, level: l + 1 })} aria-label="+">+</button>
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
            const end = contractTerms(s, i).find((x) => x.kind === 'main')?.end ?? c.start_week + c.length_weeks;
            const pct = Math.min(100, ((s.week - c.start_week) / Math.max(1, c.length_weeks)) * 100);
            return (
              <li key={i.id} className="flex items-center gap-2 border-2 border-violet bg-night/60 p-1.5">
                <Portrait app={i.appearance} outfit={outfitSprite(i)} scale={1} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1"><b className="truncate">{idolTag(s, i)}</b> <Tag>{c.type}</Tag> {i.status === 'military' && <Tag tone="ruby">{t('status.military')}</Tag>}</div>
                  <div className="mt-0.5 h-1.5 bg-night" aria-hidden><div className="h-full bg-mint" style={{ width: `${pct}%` }} /></div>
                  <div className="flex gap-2 text-xs text-lilac"><span>{t('ag.ends', { year: calendar(Math.max(1, end)).year })}</span><span>· {Math.round(c.agency_share * 100)}%</span>{c.debt > 0 && <span className="text-tangerine">· −{money(c.debt)}</span>}</div>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-sm text-lilac">{t('ag.contractInfo')}</p>
      </Card>
      <div className="flex flex-wrap gap-1">{MARKETS.map((m) => <Tag key={m}>{t(`market.${m}`)}</Tag>)}</div>
    </div>
  );
}
