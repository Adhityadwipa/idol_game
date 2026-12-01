'use client';
import { isFocusGroup } from '@/engine/focus';
import { useState } from 'react';
import type { Market, VenueId } from '@/engine';
import { members } from '@/engine/group';
import { balance } from '@/engine/core';
import { concertAllowed, concertForecast, VENUE_IDS, VENUES } from '@/engine/stage';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { Logo } from '@/ui/game/assets';
import { Card, PxIcon, useGameT } from '@/ui/game/kit';
import { PerformanceView } from '@/ui/game/PerformanceView';

const CON = balance.concert;
/** Ukuran ikon kursi per venue (visual kapasitas). */
const seatBlocks = (seats: number) => Math.max(1, Math.min(10, Math.round(Math.log10(seats) * 2.6 - 4.5)));

/** Layar konser: adegan venue, kursi, sewa tempat, harga tiket bebas, bagi hasil idol/agensi, perkiraan transparan. */
export default function ConcertPage() {
  const { t, money, num } = useGameT();
  const s = useGame((x) => x.state)!;
  const dispatch = useGame((x) => x.dispatch);
  const a = s.agencies[s.player_agency_id]!;
  const groups = Object.values(s.groups).filter((g) => g.agency_id === a.id && g.status === 'active' && isFocusGroup(s, g.id));
  const [gid, setGid] = useState(groups[0]?.id ?? '');
  const [venue, setVenue] = useState<VenueId>('hall');
  const [market, setMarket] = useState<Market>('KR');
  const [price, setPrice] = useState(VENUES.hall.ticket);
  const [share, setShare] = useState(CON.idol_share_default);
  const [view, setView] = useState<'plan' | 'last'>('plan');
  const g = s.groups[gid];
  const v = VENUES[venue];
  const mult = price / v.ticket;
  const f = g ? concertForecast(s, g.id, venue, market, 1, { price, share }) : null;
  const why = g ? concertAllowed(s, g.id, venue) : 'err.invalid';
  const step = (d: number) => setPrice((p) => Math.min(CON.ticket_max, Math.max(CON.ticket_min, p + d * CON.ticket_step)));
  const last = [...s.concerts].reverse().find((c) => c.result && s.groups[c.group_id]?.agency_id === a.id);
  const pending = s.concerts.filter((c) => !c.result && s.groups[c.group_id]?.agency_id === a.id);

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
          key={`${sceneGroup.id}|${crowd}|${view}|${sceneVenue}`}
          options={{
            backdrop: 'concert',
            venue: sceneVenue,
            anim: 'dance-4',
            members: members(s, sceneGroup).map((m) => ({ id: m.id, app: m.appearance, outfit: outfitSprite(m, 'stage') })),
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

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5" role="radiogroup" aria-label={t('con.venue')}>
        {[...VENUE_IDS].sort((a, b) => VENUES[a].cost - VENUES[b].cost).map((k) => {
          const vv = VENUES[k];
          const need = concertAllowed(s, g.id, k);
          const fx = concertForecast(s, g.id, k, vv.markets[0] as Market, 1, { price: vv.ticket, share });
          return (
            <button
              key={k}
              role="radio"
              aria-checked={venue === k}
              data-testid={`venue-${k}`}
              className={`flex flex-col gap-1 border-4 p-2 text-left ${venue === k ? 'border-gold bg-violet' : 'border-night bg-night/70'} ${need ? 'opacity-60' : ''}`}
              onClick={() => {
                setVenue(k);
                setMarket(vv.markets[0] as Market);
                setPrice(vv.ticket);
              }}
            >
              <div className="flex items-center gap-1 font-bold">{need ? <PxIcon name="lock" /> : <PxIcon name={k.includes('tour') ? 'plane' : 'concert'} />} {t(`venue.${k}`)}</div>
              <div className="flex flex-wrap gap-0.5" aria-hidden>
                {Array.from({ length: seatBlocks(vv.seats * vv.shows) }, (_, n) => <span key={n} className="h-2.5 w-2.5" style={{ background: fx && n < Math.round(fx.fill * seatBlocks(vv.seats * vv.shows)) ? '#5ED6A0' : '#4A3B6B' }} />)}
              </div>
              <div className="text-sm text-lilac">{num(vv.seats * vv.shows)} {t('con.seats')}{vv.shows > 1 ? ` · ${vv.shows}×` : ''}</div>
              <div className="text-sm">{t('con.rental')}: {money(vv.cost)}</div>
              {need && <div className="text-xs text-ruby">{need === 'err.venueLocked' ? t('con.venueLocked') : t('con.needSongs', { n: vv.releases })}</div>}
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
          <button className="px-btn secondary min-w-11" aria-label="−" disabled={price <= CON.ticket_min} onClick={() => step(-1)} data-testid="ticket-minus">−</button>
          <span className="min-w-28 text-center text-xl text-gold tabular-nums" data-testid="ticket-price">{money(f.price)}</span>
          <button className="px-btn secondary min-w-11" aria-label="+" disabled={price >= CON.ticket_max} onClick={() => step(1)} data-testid="ticket-plus">+</button>
        </div>
        <input type="range" className="mt-2 h-11 w-full accent-[#FFC857]" aria-label={t('con.ticket')} min={CON.ticket_min} max={CON.ticket_max} step={CON.ticket_step} value={price} onChange={(e) => setPrice(Number(e.target.value))} />
        <p className="text-sm text-lilac">{t('con.standard', { p: money(v.ticket) })} · {mult < 0.95 ? t('con.cheapHint') : mult > 1.05 ? t('con.dearHint') : t('con.fairHint')}</p>
        <div className="mt-2 h-3 bg-night" aria-hidden><div className={`h-full ${f.fill >= 1 ? 'bg-mint' : f.fill > 0.6 ? 'bg-gold' : 'bg-ruby'}`} style={{ width: `${f.fill * 100}%` }} /></div>

        <div className="mt-3 flex items-center gap-2">
          <PxIcon name="money" scale={2} />
          <span className="flex-1 font-bold">{t('con.split')}</span>
          <b className="text-pink" data-testid="idol-share">{t('con.idolPct', { n: Math.round(share * 100) })}</b>
          <b className="text-gold">{t('con.agencyPct', { n: Math.round((1 - share) * 100) })}</b>
        </div>
        <input type="range" className="h-11 w-full accent-[#FF6FA8]" aria-label={t('con.split')} min={0} max={CON.idol_share_max} step={0.05} value={share} onChange={(e) => setShare(Number(e.target.value))} data-testid="share-range" />
        <div className="flex h-5 w-full overflow-hidden border-2 border-night" aria-hidden>
          <span className="bg-pink" style={{ width: `${share * 100}%` }} />
          <span className="flex-1 bg-gold" />
        </div>
        <p className={`mt-1 text-sm ${share >= 0.3 ? 'text-mint' : share < 0.1 ? 'text-ruby' : 'text-lilac'}`}>{t(share >= 0.3 ? 'con.shareHappy' : share >= 0.15 ? 'con.shareOk' : share < 0.1 ? 'con.shareSad' : 'con.shareLow')}</p>

        <dl className="mt-2 grid grid-cols-2 gap-x-3 text-sm">
          <dt>{t('con.forecast')}</dt><dd className="text-right tabular-nums">{num(f.attendance)} ({Math.round(f.fill * 100)}%)</dd>
          <dt>{t('con.revenue')}</dt><dd className="text-right tabular-nums">{money(f.revenue)}</dd>
          <dt>{t('con.idolPay')}</dt><dd className="text-right tabular-nums text-pink">{money(f.idolPay)} <span className="text-lilac">({money(f.perMember)}/{t('con.member')})</span></dd>
          <dt>{t('con.merch')}</dt><dd className="text-right tabular-nums">{money(f.merch)}</dd>
          <dt>{t('con.rental')}</dt><dd className="text-right tabular-nums text-ruby">−{money(f.rental)}</dd>
          <dt className="font-bold">{t('con.profit')}</dt><dd className={`text-right font-bold tabular-nums ${f.profit >= 0 ? 'text-mint' : 'text-ruby'}`}>{money(f.profit)}</dd>
        </dl>
        <button className="px-btn mt-3 w-full" disabled={a.money < v.cost || !!why} onClick={() => dispatch({ type: 'plan_concert', group_id: g.id, venue, market, ticket_price: price, idol_share: share })} data-testid="concert-start">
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
          <p className="text-sm">{s.groups[last.group_id]?.name} · {t(`venue.${last.venue}`)} · {num(last.result.attendance)}/{num(last.result.capacity)} · {money(last.result.revenue - (last.result.idol_pay ?? 0) + last.result.merch)} · {t('con.idolPay')}: {money(last.result.idol_pay ?? 0)} · +{num(last.result.fans_gain)} fans{last.result.attendance >= last.result.capacity ? ' · SOLD OUT' : ''}</p>
        </Card>
      )}
    </div>
  );
}
