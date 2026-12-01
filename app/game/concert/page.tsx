'use client';
import { useState } from 'react';
import type { Market, VenueId } from '@/engine';
import { members } from '@/engine/group';
import { hasUnlock } from '@/engine/levels';
import { concertForecast, TICKET_MULTS, VENUE_IDS, VENUES } from '@/engine/stage';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { Logo } from '@/ui/game/assets';
import { Card, PxIcon, useGameT } from '@/ui/game/kit';
import { PerformanceView } from '@/ui/game/PerformanceView';

/** Layar konser: adegan venue malam, kursi, sewa tempat, harga tiket +/− dengan perkiraan transparan. */
export default function ConcertPage() {
  const { t, money, num } = useGameT();
  const s = useGame((x) => x.state)!;
  const dispatch = useGame((x) => x.dispatch);
  const a = s.agencies[s.player_agency_id]!;
  const groups = Object.values(s.groups).filter((g) => g.agency_id === a.id && g.status === 'active');
  const [gid, setGid] = useState(groups[0]?.id ?? '');
  const [venue, setVenue] = useState<VenueId>('hall');
  const [market, setMarket] = useState<Market>('KR');
  const [mi, setMi] = useState(TICKET_MULTS.indexOf(1));
  const [view, setView] = useState<'plan' | 'last'>('plan');
  const mult = TICKET_MULTS[mi]!;
  const g = s.groups[gid];
  const v = VENUES[venue];
  const f = g ? concertForecast(s, g.id, venue, market, mult) : null;
  const last = [...s.concerts].reverse().find((c) => c.result && s.groups[c.group_id]?.agency_id === a.id);
  const pending = s.concerts.filter((c) => !c.result && s.groups[c.group_id]?.agency_id === a.id);

  if (!hasUnlock(s, 'concert')) return <p className="text-lilac">{t('common.locked', { level: 5 })}</p>;
  if (!g || !f) return <p className="text-lilac">{t('collab.needActive')}</p>;
  const lastG = last?.result ? s.groups[last.group_id] : undefined;
  const showLast = view === 'last' && !!last?.result && !!lastG;
  // jumlah penonton yang tampil = perkiraan penonton (atau hasil nyata konser terakhir) / kapasitas
  const att = showLast ? last!.result!.attendance : f.attendance;
  const cap = showLast ? last!.result!.capacity : f.capacity;
  const crowd = Math.round((att / cap) * 20) / 20;
  const sceneGroup = showLast ? lastG! : g;
  const sceneVenue = showLast ? last!.venue : venue;
  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <PerformanceView
          key={`${sceneGroup.id}|${crowd}|${view}`}
          options={{
            backdrop: 'concert',
            anim: 'dance-4',
            members: members(s, sceneGroup).map((m) => ({ id: m.id, app: m.appearance, outfit: outfitSprite(m) })),
            crowd,
            lightstick: { shape: sceneGroup.lightstick, color: sceneGroup.official_colors[0]! },
            accent: sceneGroup.official_colors[0],
            lines: sceneGroup.member_ids,
          }}
          className="aspect-[4/3] max-h-[38dvh] w-full"
        />
        <div className="absolute top-2 left-2 flex items-center gap-2 bg-night/85 px-2 py-1">
          <PxIcon name="concert" /> <span className="font-bold text-gold">{t(`venue.${sceneVenue}`)}</span>
        </div>
        <div className="absolute right-2 bottom-2 bg-night/85 px-2 py-1 tabular-nums">
          {t('con.seats')}: {num(att)} / {num(cap)}{att >= cap ? ' · SOLD OUT' : ''}
        </div>
      </div>
      {last?.result && (
        <div className="grid grid-cols-2 gap-1" role="tablist">
          {(['plan', 'last'] as const).map((v) => (
            <button key={v} role="tab" aria-selected={view === v} className={`px-btn ${view === v ? 'gold' : 'secondary'}`} onClick={() => setView(v)}>{t(v === 'plan' ? 'con.viewPlan' : 'con.viewLast')}</button>
          ))}
        </div>
      )}

      {groups.length > 1 && (
        <div className="flex gap-2 overflow-x-auto" role="radiogroup" aria-label={t('con.group')}>
          {groups.map((x) => (
            <button key={x.id} role="radio" aria-checked={x.id === gid} className={`flex min-h-11 shrink-0 items-center gap-2 border-2 px-2 ${x.id === gid ? 'border-gold bg-violet' : 'border-violet bg-night'}`} onClick={() => setGid(x.id)}>
              <Logo name={x.name} color={x.official_colors[0]!} style={x.logo_style} scale={1} /> {x.name}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup" aria-label={t('con.venue')}>
        {[...VENUE_IDS].sort((a, b) => VENUES[a].cost - VENUES[b].cost).map((k) => {
          const vv = VENUES[k];
          const locked = a.level < vv.level || (k === 'asia_tour' && !hasUnlock(s, 'asia_tour')) || (k === 'world_tour' && !hasUnlock(s, 'world_tour'));
          return (
            <button
              key={k}
              role="radio"
              aria-checked={venue === k}
              disabled={locked}
              className={`border-2 p-2 text-left ${venue === k ? 'border-gold bg-violet' : 'border-violet bg-night'} ${locked ? 'opacity-50' : ''}`}
              onClick={() => {
                setVenue(k);
                setMarket(vv.markets[0] as Market);
              }}
            >
              <div className="flex items-center gap-1 font-bold">{locked && <PxIcon name="lock" />} {t(`venue.${k}`)}</div>
              <div className="text-sm text-lilac">{num(vv.seats * vv.shows)} {t('con.seats')} · Lv {vv.level}</div>
              <div className="text-sm">{t('con.rental')}: {money(vv.cost)}</div>
            </button>
          );
        })}
      </div>

      {v.markets.length > 1 && (
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('con.market')}>
          {v.markets.map((m) => (
            <button key={m} role="radio" aria-checked={market === m} className={`px-btn ${market === m ? '' : 'secondary'}`} onClick={() => setMarket(m as Market)}>{t(`market.${m}`)}</button>
          ))}
        </div>
      )}

      <Card>
        <div className="flex items-center gap-2">
          <PxIcon name="ticket" scale={2} />
          <span className="flex-1 font-bold">{t('con.ticket')}</span>
          <button className="px-btn secondary min-w-11" aria-label="−" disabled={mi === 0} onClick={() => setMi(mi - 1)} data-testid="ticket-minus">−</button>
          <span className="min-w-28 text-center text-xl text-gold tabular-nums" data-testid="ticket-price">{money(f.price)}</span>
          <button className="px-btn secondary min-w-11" aria-label="+" disabled={mi === TICKET_MULTS.length - 1} onClick={() => setMi(mi + 1)} data-testid="ticket-plus">+</button>
        </div>
        <p className="mt-1 text-sm text-lilac">{mult < 1 ? t('con.cheapHint') : mult > 1 ? t('con.dearHint') : ' '}</p>
        <div className="mt-2 h-3 bg-night" aria-hidden><div className={`h-full ${f.fill >= 1 ? 'bg-mint' : f.fill > 0.6 ? 'bg-gold' : 'bg-ruby'}`} style={{ width: `${f.fill * 100}%` }} /></div>
        <dl className="mt-2 grid grid-cols-2 gap-x-3 text-sm">
          <dt>{t('con.forecast')}</dt><dd className="text-right tabular-nums">{num(f.attendance)} ({Math.round(f.fill * 100)}%)</dd>
          <dt>{t('con.revenue')}</dt><dd className="text-right tabular-nums">{money(f.revenue)}</dd>
          <dt>{t('con.rental')}</dt><dd className="text-right tabular-nums text-ruby">−{money(f.rental)}</dd>
          <dt className="font-bold">{t('con.profit')}</dt><dd className={`text-right font-bold tabular-nums ${f.profit >= 0 ? 'text-mint' : 'text-ruby'}`}>{money(f.profit)}</dd>
        </dl>
        <button className="px-btn mt-3 w-full" disabled={a.money < v.cost} onClick={() => dispatch({ type: 'plan_concert', group_id: g.id, venue, market, ticket_mult: mult })} data-testid="concert-start">
          {t('con.start')} · {money(v.cost)}
        </button>
      </Card>

      {pending.length > 0 && (
        <Card>
          <h2 className="font-bold text-gold">{t('con.pending')}</h2>
          <ul className="text-sm">{pending.map((c) => <li key={c.id}>⏳ {s.groups[c.group_id]?.name} · {t(`venue.${c.venue}`)} · {money(c.ticket_price)} · {t('ag.onWeek', { week: c.week - s.week })}</li>)}</ul>
        </Card>
      )}
      {last?.result && (
        <Card>
          <h2 className="font-bold text-gold">{t('con.last')}</h2>
          <p className="text-sm">{s.groups[last.group_id]?.name} · {t(`venue.${last.venue}`)} · {num(last.result.attendance)}/{num(last.result.capacity)} · {money(last.result.revenue + last.result.merch)} · +{num(last.result.fans_gain)} fans{last.result.attendance >= last.result.capacity ? ' · SOLD OUT' : ''}</p>
        </Card>
      )}
    </div>
  );
}
