'use client';
import { useRouter } from 'next/navigation';
import { NickBanners, TicketArt } from '@/ui/game/Era';
import { useHubTab } from '@/ui/game/hub';
import { crowdStick, stageEra } from '@/scenes/performance';
import { isFocusGroup } from '@/engine/focus';
import { useState } from 'react';
import { MARKETS, type GameState, type Group, type Market, type VenueId } from '@/engine';
import { members } from '@/engine/group';
import { balance } from '@/engine/core';
import { hasUnlock, unlockLevel } from '@/engine/levels';
import { concertChance } from '@/engine/label';
import { concertAllowed, concertForecast, labelAgreed, labelGroups, labelWait, TOUR_MAX_STOPS, tourAllowed, tourForecast, venuesIn, VENUES, type TourInput } from '@/engine/stage';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { Logo } from '@/ui/game/assets';
import { Card, PxIcon, Tag, useGameT } from '@/ui/game/kit';
import { PerformanceView } from '@/ui/game/PerformanceView';

const CON = balance.concert;
/** Ajakan ke agensi rekanan: mereka bebas setuju atau menolak ikut konser label. */
function AskLabel({ s, id }: { s: GameState; id: string }) {
  const { t } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const toast = useGame((x) => x.toast);
  const r = s.label?.replies?.[id];
  if (r && r.until > s.week) return <Tag tone={r.ok ? 'mint' : 'ruby'}>{r.ok ? t('lab.yes') : t('lab.no', { n: r.until - s.week })}</Tag>;
  const ask = async () => {
    if (!(await dispatch({ type: 'ask_label', agency_id: id }))) return;
    const ok = !!useGame.getState().state?.label?.replies?.[id]?.ok;
    toast({ key: ok ? 'lab.askYes' : 'lab.askNo', vars: { agency: s.agencies[id]!.name }, tone: ok ? 'good' : 'error' });
  };
  return <button className="px-btn ml-2" onClick={ask} data-testid="label-ask">{t('lab.ask')} · {t('lab.chance', { n: Math.round(concertChance(s, id) * 100) })}</button>;
}

type Mode = 'single' | 'world' | 'agency' | 'label';
/** Maks grup di konser label (sama dengan batas aksi plan_tour). */
const LABEL_MAX = 12;
type Place = Market | 'online';
/** Warna "bendera" pixel fiktif per wilayah (bukan bendera resmi). */
const FLAG: Record<Place, [string, string, string]> = {
  KR: ['#F4EEFF', '#E0475B', '#2B5FD9'], JP: ['#F4EEFF', '#E0475B', '#F4EEFF'], CN: ['#B0122B', '#FFC857', '#B0122B'],
  SEA: ['#2FA8A0', '#FFC857', '#E0475B'], US: ['#2B5FD9', '#F4EEFF', '#E0475B'], EU: ['#1F2A44', '#FFC857', '#2B5FD9'], online: ['#8A2BE2', '#9BE7FF', '#FF6FA8'],
};
/** Ukuran ikon kursi per venue (visual kapasitas). */
const seatBlocks = (seats: number) => Math.max(1, Math.min(10, Math.round(Math.log10(seats) * 2.6 - 4.5)));
const placeVenues = (p: Place): VenueId[] => (p === 'online' ? ['online'] : venuesIn(p));
const fansIn = (gs: Group[], p: Place) => gs.reduce((n, g) => n + (p === 'online' ? Object.values(g.fans.by_country).reduce((a, b) => a + (b ?? 0), 0) : g.fans.by_country[p] ?? 0), 0);

function Flag({ p, big }: { p: Place; big?: boolean }) {
  const [a, b, c] = FLAG[p];
  return (
    <span className={`grid shrink-0 grid-cols-3 border-2 border-night ${big ? 'h-10 w-14' : 'h-6 w-9'}`} aria-hidden>
      <span style={{ background: a }} /><span style={{ background: b }} /><span style={{ background: c }} />
    </span>
  );
}

/** Kartu negara: bendera pixel, nama, fans di wilayah itu, jumlah venue. */
function CountryCard({ p, gs, on, order, disabled, onClick }: { p: Place; gs: Group[]; on: boolean; order?: number; disabled?: string | null; onClick: () => void }) {
  const { t, num } = useGameT();
  return (
    <button role="checkbox" aria-checked={on} disabled={!!disabled} onClick={onClick} data-testid={`country-${p}`}
      className={`relative flex flex-col items-start gap-1 border-4 p-2 text-left ${on ? 'border-gold bg-violet' : 'border-night bg-night/70'} ${disabled ? 'opacity-50' : 'hover:border-gold'}`}>
      {order !== undefined && <span className="absolute top-1 right-1 bg-gold px-1.5 text-sm font-bold text-[#1b1429]">{order + 1}</span>}
      <Flag p={p} big />
      <b>{t(p === 'online' ? 'venue.online' : `market.${p}`)}</b>
      <span className="text-xs text-lilac">{t('tour.fansHere', { n: num(Math.round(fansIn(gs, p))) })}</span>
      <span className="text-xs text-lilac">{t('tour.venues', { n: placeVenues(p).length })}</span>
      {disabled && <span className="text-xs text-gold">{disabled}</span>}
    </button>
  );
}

function VenueCard({ s, k, gid, on, fill, onClick, songsOk }: { s: GameState; k: VenueId; gid: string; on: boolean; fill: number; onClick: () => void; songsOk?: boolean }) {
  const { t, money, num } = useGameT();
  const vv = VENUES[k];
  const need = songsOk === undefined ? concertAllowed(s, gid, k) : vv.unlock && !hasUnlock(s, vv.unlock) ? 'err.venueLocked' : songsOk ? null : 'err.needSongs';
  const blocks = seatBlocks(vv.seats * vv.shows);
  return (
    <button role="radio" aria-checked={on} data-testid={`venue-${k}`} onClick={onClick}
      className={`flex flex-col gap-1 border-4 p-2 text-left ${on ? 'border-gold bg-violet' : 'border-night bg-night/70'} ${need ? 'opacity-60' : ''}`}>
      <div className="flex items-center gap-1 font-bold">{need ? <PxIcon name="lock" /> : <PxIcon name="concert" />} {t(`venue.${k}`)}</div>
      <div className="flex flex-wrap gap-0.5" aria-hidden>
        {Array.from({ length: blocks }, (_, n) => <span key={n} className="h-2.5 w-2.5" style={{ background: n < Math.round(fill * blocks) ? '#5ED6A0' : '#4A3B6B' }} />)}
      </div>
      <div className="text-sm text-lilac">{num(vv.seats * vv.shows)} {t('con.seats')}{vv.shows > 1 ? ` · ${vv.shows}×` : ''}</div>
      <div className="text-sm">{t('con.rental')}: {money(vv.cost)}</div>
      {need && <div className="text-xs text-ruby">{need === 'err.venueLocked' ? t('con.venueLocked') : t('con.needSongs', { n: vv.releases })}</div>}
    </button>
  );
}

/** Layar konser & tur: pilih negara dulu → venue; konser tunggal, tur dunia (maks 5 negara), tur agensi (≥2 grup). */
export default function ConcertPage() {
  const { t, money, num } = useGameT();
  const router = useRouter();
  const s = useGame((x) => x.state)!;
  const dispatch = useGame((x) => x.dispatch);
  const a = s.agencies[s.player_agency_id]!;
  const focus = Object.values(s.groups).filter((g) => g.agency_id === a.id && g.status === 'active' && isFocusGroup(s, g.id));
  const allActive = Object.values(s.groups).filter((g) => g.agency_id === a.id && g.status === 'active');
  const [mode, setMode] = useState<Mode>('single');
  const [step, setStep] = useState<'country' | 'venue'>('country');
  const [gid, setGid] = useState(focus[0]?.id ?? '');
  const [agencyIds, setAgencyIds] = useState<string[]>(allActive.map((g) => g.id));
  const partners = labelGroups(s);
  const [labelIds, setLabelIds] = useState<string[]>([...allActive.slice(0, 3), ...partners.slice(0, 3)].map((g) => g.id));
  const [places, setPlaces] = useState<Place[]>([]);
  const [picks, setPicks] = useState<Partial<Record<Place, VenueId>>>({});
  const [preview, setPreview] = useState<VenueId>('hall');
  const [price, setPrice] = useState(VENUES.hall.ticket);
  const [mult, setMult] = useState(1);
  const [share, setShare] = useState(CON.idol_share_default);
  const [view, setView] = useState<'plan' | 'last'>('plan');
  const g = s.groups[gid];
  if (!g) return <p className="text-lilac">{t('collab.needActive')}</p>;
  const gs = mode === 'agency' ? agencyIds.map((id) => s.groups[id]!).filter(Boolean) : mode === 'label' ? labelIds.map((id) => s.groups[id]!).filter((x) => x && (x.agency_id === a.id || labelAgreed(s, x.agency_id))) : [g];
  const wait = labelWait(s);
  const toggleLabel = (x: Group) => setLabelIds((ids) => {
    if (!ids.includes(x.id)) return ids.length < LABEL_MAX ? [...ids, x.id] : ids;
    // minimal 1 grup kita dan 1 grup rekanan
    const own = (id: string) => s.groups[id]?.agency_id === a.id;
    return ids.filter((id) => own(id) === own(x.id)).length > 1 ? ids.filter((id) => id !== x.id) : ids;
  });
  const tour = mode !== 'single';
  const maxStops = tour ? TOUR_MAX_STOPS : 1;
  const last = [...s.concerts].reverse().find((c) => c.result && s.groups[c.group_id]?.agency_id === a.id);
  const pending = s.concerts.filter((c) => !c.result && s.groups[c.group_id]?.agency_id === a.id);
  const tours = [...(s.tours ?? [])].reverse();

  // ---- konser tunggal ----
  const place = places[0];
  const venue: VenueId = (place && picks[place]) || preview;
  const v = VENUES[venue];
  const single = !tour && place ? concertForecast(s, g.id, venue, place === 'online' ? 'KR' : place, 1, { price, share }) : null;
  const singleWhy = !tour && place && picks[place] ? concertAllowed(s, g.id, venue) : 'need';
  const stepPrice = (d: number) => setPrice((p) => Math.min(CON.ticket_max, Math.max(CON.ticket_min, p + d * CON.ticket_step)));

  // ---- tur ----
  const tourInput: TourInput | null = tour && places.length && places.every((p) => picks[p])
    ? { kind: mode, group_ids: gs.map((x) => x.id), stops: places.map((p) => ({ market: p as Market, venue: picks[p]! })), ticket_mult: mult, idol_share: share }
    : null;
  const tf = tourInput ? tourForecast(s, tourInput) : null;
  const tourWhy = tourInput ? tourAllowed(s, tourInput) : 'need';
  const songs = Math.max(...gs.map((x) => x.release_ids.length)) + (mode === 'world' ? 0 : gs.length);

  const togglePlace = (p: Place) => {
    setPlaces((ps) => (ps.includes(p) ? ps.filter((x) => x !== p) : maxStops === 1 ? [p] : ps.length < maxStops ? [...ps, p] : ps));
    if (maxStops === 1) {
      const first = placeVenues(p)[Math.min(1, placeVenues(p).length - 1)]!;
      setPicks({ [p]: first });
      setPreview(first);
      setPrice(VENUES[first].ticket);
      setStep('venue');
    }
  };
  const placeLock = (p: Place): string | null => {
    if (!tour) return null;
    if (p === 'online') return t('tour.noOnline');
    if (mode === 'world' && (p === 'US' || p === 'EU') && !hasUnlock(s, 'world_tour')) return t('common.locked', { level: unlockLevel('world_tour') });
    if (mode === 'world' && !hasUnlock(s, 'asia_tour')) return t('common.locked', { level: unlockLevel('asia_tour') });
    return null;
  };
  const switchMode = (m: Mode) => { setMode(m); setStep('country'); setPlaces([]); setPicks({}); };

  // adegan: venue terpilih (atau konser terakhir)
  const lastG = last?.result ? s.groups[last.group_id] : undefined;
  const showLast = view === 'last' && !!last?.result && !!lastG;
  const fc = tour ? tf?.stops.find((x) => x.venue === preview) : single;
  const att = showLast ? last!.result!.attendance : fc?.attendance ?? 0;
  const cap = showLast ? last!.result!.capacity : fc?.capacity ?? VENUES[preview].seats * VENUES[preview].shows;
  const crowd = Math.round((att / Math.max(1, cap)) * 20) / 20 || 0.4;
  const sceneGroups = showLast ? (last!.group_ids ?? [last!.group_id]).map((id) => s.groups[id]!).filter(Boolean) : gs;
  const sceneVenue = showLast ? last!.venue : preview;
  const lead = sceneGroups[0] ?? g;
  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <PerformanceView
          key={`${sceneGroups.map((x) => x.id).join()}|${crowd}|${view}|${sceneVenue}`}
          options={{
            backdrop: 'concert', venue: sceneVenue, anim: 'dance-4',
            members: sceneGroups.flatMap((x) => members(s, x).slice(0, sceneGroups.length > 1 ? 4 : 13)).slice(0, 12).map((m) => ({ id: m.id, app: m.appearance, outfit: outfitSprite(m, 'stage') })),
            crowd, lightstick: crowdStick(lead), ...stageEra(lead), lines: lead.member_ids,
          }}
          className="aspect-[4/3] max-h-[38dvh] w-full"
        />
        <NickBanners s={s} ids={sceneGroups.flatMap((x) => x.member_ids).slice(0, 12)} />
        <div className="absolute top-2 left-2 flex items-center gap-2 bg-night/85 px-2 py-1">
          <PxIcon name={tour ? 'plane' : 'concert'} /> <span className="font-bold text-gold">{t(`venue.${sceneVenue}`)}</span>
        </div>
        <div className="absolute right-2 bottom-2 bg-night/85 px-2 py-1 tabular-nums">{t('con.seats')}: {num(att)} / {num(cap)}{att >= cap && att > 0 ? ' · SOLD OUT' : ''}</div>
      </div>
      {last?.result && (
        <div className="grid grid-cols-2 gap-1" role="tablist">
          {(['plan', 'last'] as const).map((k) => <button key={k} role="tab" aria-selected={view === k} className={`px-btn ${view === k ? 'gold' : 'secondary'}`} onClick={() => setView(k)}>{t(k === 'plan' ? 'con.viewPlan' : 'con.viewLast')}</button>)}
        </div>
      )}

      {/* jenis: konser / tur dunia / tur agensi */}
      <div className="grid grid-cols-2 gap-1 sm:grid-cols-4" role="tablist" aria-label={t('tour.mode')}>
        {(['single', 'world', 'agency', 'label'] as const).map((m) => (
          <button key={m} role="tab" aria-selected={mode === m} data-testid={`con-mode-${m}`} disabled={(m === 'agency' && allActive.length < 2) || (m === 'label' && !partners.length)}
            className={`px-btn px-1 text-sm ${mode === m ? '' : 'secondary'}`} onClick={() => switchMode(m)}>
            <PxIcon name={m === 'single' ? 'concert' : m === 'world' ? 'plane' : m === 'label' ? 'collab' : 'building'} /> {t(`tour.mode.${m}`)}
          </button>
        ))}
      </div>
      {allActive.length < 2 && <p className="text-xs text-lilac">{t('tour.agencyNeed')}</p>}
      {!partners.length && <p className="text-xs text-lilac">{t('tour.labelNeed')}</p>}
      <p className="text-sm text-lilac">{t(`tour.info.${mode}`, { max: TOUR_MAX_STOPS, pct: Math.round(CON.label_partner_share * 100), n: CON.label_gap })}</p>
      {mode === 'label' && wait > 0 && <p className="text-gold">{t('err.labelWait', { n: wait })}</p>}

      {/* grup */}
      {mode === 'label' ? (
        <div className="flex flex-col gap-2" data-testid="label-groups">
          {[a.id, ...new Set(partners.map((x) => x.agency_id))].map((aid) => (
            <div key={aid}>
              <b className={aid === a.id ? 'text-gold' : 'text-lilac'}>{s.agencies[aid]!.name}</b>
              {aid !== a.id && <AskLabel s={s} id={aid} />}
              <div className="mt-1 flex flex-wrap gap-2">
                {(aid === a.id ? allActive : partners.filter((x) => x.agency_id === aid)).map((x) => {
                  const open = aid === a.id || labelAgreed(s, aid);
                  const on = open && labelIds.includes(x.id);
                  return (
                    <button key={x.id} role="checkbox" aria-checked={on} disabled={!open} className={`flex min-h-11 items-center gap-2 border-2 px-2 ${on ? 'border-gold bg-violet' : 'border-violet bg-night opacity-70'}`} onClick={() => toggleLabel(x)}>
                      {on && <PxIcon name="check" />} <Logo name={x.name} color={x.official_colors[0]!} style={x.logo_style} scale={1} /> {x.name}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : mode !== 'agency' ? (
        focus.length > 1 && (
          <div className="flex gap-2 overflow-x-auto" role="radiogroup" aria-label={t('con.group')}>
            {focus.map((x) => (
              <button key={x.id} role="radio" aria-checked={x.id === gid} className={`flex min-h-11 shrink-0 items-center gap-2 border-2 px-2 ${x.id === gid ? 'border-gold bg-violet' : 'border-violet bg-night'}`} onClick={() => setGid(x.id)}>
                <Logo name={x.name} color={x.official_colors[0]!} style={x.logo_style} scale={1} /> {x.name}
              </button>
            ))}
          </div>
        )
      ) : (
        <div className="flex flex-wrap gap-2" data-testid="agency-groups">
          {allActive.map((x) => {
            const on = agencyIds.includes(x.id);
            return (
              <button key={x.id} role="checkbox" aria-checked={on} className={`flex min-h-11 items-center gap-2 border-2 px-2 ${on ? 'border-gold bg-violet' : 'border-violet bg-night opacity-70'}`}
                onClick={() => setAgencyIds((ids) => (on ? (ids.length > 2 ? ids.filter((y) => y !== x.id) : ids) : [...ids, x.id]))}>
                {on && <PxIcon name="check" />} <Logo name={x.name} color={x.official_colors[0]!} style={x.logo_style} scale={1} /> {x.name}
              </button>
            );
          })}
        </div>
      )}

      {/* langkah */}
      <div className="flex items-center gap-2">
        <Tag tone={step === 'country' ? 'gold' : 'violet'}>1 · {t('tour.stepCountry')}</Tag>
        <span className="text-lilac">→</span>
        <Tag tone={step === 'venue' ? 'gold' : 'violet'}>2 · {t('tour.stepVenue')}</Tag>
      </div>

      {step === 'country' ? (
        <Card>
          <h2 className="mb-1 text-xl font-bold text-gold">{t(tour ? 'tour.pickCountries' : 'tour.pickCountry', { max: maxStops })}</h2>
          {tour && <p className="mb-2 text-sm text-lilac">{t('tour.picked', { n: places.length, max: maxStops })}</p>}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid="country-grid">
            {([...MARKETS, ...(tour ? [] : ['online' as const])] as Place[]).map((p) => (
              <CountryCard key={p} p={p} gs={gs} on={places.includes(p)} order={tour && places.includes(p) ? places.indexOf(p) : undefined} disabled={placeLock(p)} onClick={() => togglePlace(p)} />
            ))}
          </div>
          {tour && (
            <button className="px-btn gold mt-3 w-full" disabled={places.length < (mode === 'world' ? 2 : 1)} data-testid="tour-next"
              onClick={() => { setPicks(Object.fromEntries(places.map((p) => [p, picks[p] ?? placeVenues(p)[Math.min(1, placeVenues(p).length - 1)]]))); setPreview(picks[places[0]!] ?? placeVenues(places[0]!)[Math.min(1, placeVenues(places[0]!).length - 1)]!); setStep('venue'); }}>
              {t('tour.next')} →
            </button>
          )}
        </Card>
      ) : (
        <>
          <button className="px-btn secondary self-start" onClick={() => setStep('country')} data-testid="tour-back">← {t('tour.changeCountry')}</button>
          {places.map((p, k) => (
            <Card key={p}>
              <h2 className="mb-2 flex items-center gap-2 text-lg font-bold text-gold">{tour && <span className="bg-gold px-1.5 text-[#1b1429]">{k + 1}</span>}<Flag p={p} /> {t(p === 'online' ? 'venue.online' : `market.${p}`)}</h2>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4" role="radiogroup">
                {placeVenues(p).map((vk) => {
                  const fill = tour
                    ? (tourForecast(s, { kind: mode, group_ids: gs.map((x) => x.id), stops: [{ market: p as Market, venue: vk }], ticket_mult: 1, idol_share: share }).stops[0]?.fill ?? 0)
                    : (concertForecast(s, g.id, vk, p === 'online' ? 'KR' : p, 1, { price: VENUES[vk].ticket, share })?.fill ?? 0);
                  return (
                    <VenueCard key={vk} s={s} k={vk} gid={g.id} on={picks[p] === vk} fill={fill} songsOk={tour ? songs >= VENUES[vk].releases : undefined}
                      onClick={() => { setPicks({ ...picks, [p]: vk }); setPreview(vk); if (!tour) setPrice(VENUES[vk].ticket); }} />
                  );
                })}
              </div>
            </Card>
          ))}

          <Card>
            <div className="mb-3"><TicketArt g={g} venue={preview} price={money(tour ? Math.round(VENUES[preview].ticket * mult) : price)} /></div>
            {!tour ? (
              <>
                <div className="flex items-center gap-2">
                  <PxIcon name="ticket" scale={2} />
                  <span className="flex-1 font-bold">{t('con.ticket')}</span>
                  <button className="px-btn secondary min-w-11" aria-label="−" disabled={price <= CON.ticket_min} onClick={() => stepPrice(-1)} data-testid="ticket-minus">−</button>
                  <span className="min-w-28 text-center text-xl text-gold tabular-nums" data-testid="ticket-price">{money(price)}</span>
                  <button className="px-btn secondary min-w-11" aria-label="+" disabled={price >= CON.ticket_max} onClick={() => stepPrice(1)} data-testid="ticket-plus">+</button>
                </div>
                <input type="range" className="mt-2 h-11 w-full accent-[#FFC857]" aria-label={t('con.ticket')} min={CON.ticket_min} max={CON.ticket_max} step={CON.ticket_step} value={price} onChange={(e) => setPrice(Number(e.target.value))} />
                <p className="text-sm text-lilac">{t('con.standard', { p: money(v.ticket) })} · {price / v.ticket < 0.95 ? t('con.cheapHint') : price / v.ticket > 1.05 ? t('con.dearHint') : t('con.fairHint')}</p>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2">
                  <PxIcon name="ticket" scale={2} />
                  <span className="flex-1 font-bold">{t('tour.ticketMult')}</span>
                  <b className="text-gold">×{mult.toFixed(1)}</b>
                </div>
                <input type="range" className="h-11 w-full accent-[#FFC857]" aria-label={t('tour.ticketMult')} min={0.5} max={2} step={0.1} value={mult} onChange={(e) => setMult(Number(e.target.value))} data-testid="tour-mult" />
                <p className="text-sm text-lilac">{mult < 0.95 ? t('con.cheapHint') : mult > 1.05 ? t('con.dearHint') : t('con.fairHint')}</p>
              </>
            )}
            <div className="mt-3 flex items-center gap-2">
              <PxIcon name="money" scale={2} />
              <span className="flex-1 font-bold">{t('con.split')}</span>
              <b className="text-pink" data-testid="idol-share">{t('con.idolPct', { n: Math.round(share * 100) })}</b>
              <b className="text-gold">{t('con.agencyPct', { n: Math.round((1 - share) * 100) })}</b>
            </div>
            <input type="range" className="h-11 w-full accent-[#FF6FA8]" aria-label={t('con.split')} min={0} max={CON.idol_share_max} step={0.05} value={share} onChange={(e) => setShare(Number(e.target.value))} data-testid="share-range" />
            <p className={`mt-1 text-sm ${share >= 0.3 ? 'text-mint' : share < 0.1 ? 'text-ruby' : 'text-lilac'}`}>{t(share >= 0.3 ? 'con.shareHappy' : share >= 0.15 ? 'con.shareOk' : share < 0.1 ? 'con.shareSad' : 'con.shareLow')}</p>

            {!tour && single && (
              <dl className="mt-2 grid grid-cols-2 gap-x-3 text-sm">
                <dt>{t('con.forecast')}</dt><dd className="text-right tabular-nums">{num(single.attendance)} ({Math.round(single.fill * 100)}%)</dd>
                <dt>{t('con.revenue')}</dt><dd className="text-right tabular-nums">{money(single.revenue)}</dd>
                <dt>{t('con.idolPay')}</dt><dd className="text-right tabular-nums text-pink">{money(single.idolPay)} <span className="text-lilac">({money(single.perMember)}/{t('con.member')})</span></dd>
                <dt>{t('con.merch')}</dt><dd className="text-right tabular-nums">{money(single.merch)}</dd>
                <dt>{t('con.overhead')}</dt><dd className="text-right tabular-nums text-ruby">−{money(single.overhead)}</dd>
                <dt>{t('con.rental')}</dt><dd className="text-right tabular-nums text-ruby">−{money(single.rental)}</dd>
                <dt className="font-bold">{t('con.profit')}</dt><dd className={`text-right font-bold tabular-nums ${single.profit >= 0 ? 'text-mint' : 'text-ruby'}`}>{money(single.profit)}</dd>
              </dl>
            )}
            {tour && tf && (
              <div className="mt-2 text-sm" data-testid="tour-forecast">
                <ol className="flex flex-col gap-1">
                  {tf.stops.map((x, k) => (
                    <li key={x.market} className="grid grid-cols-[1.5rem_auto_1fr_auto] items-center gap-2 bg-night/60 px-1 py-0.5">
                      <b className="text-gold">{k + 1}</b><Flag p={x.market} />
                      <span className="truncate">{t(`venue.${x.venue}`)} · {num(x.attendance)}/{num(x.capacity)}</span>
                      <span className={`tabular-nums ${x.agency - x.cost >= 0 ? 'text-mint' : 'text-ruby'}`}>{money(x.agency - x.cost)}</span>
                    </li>
                  ))}
                </ol>
                <dl className="mt-2 grid grid-cols-2 gap-x-3">
                  <dt>{t('con.forecast')}</dt><dd className="text-right tabular-nums">{num(tf.attendance)} / {num(tf.capacity)}</dd>
                  <dt>{t('con.idolPay')}</dt><dd className="text-right tabular-nums text-pink">{money(tf.idolPay)}</dd>
                  {tf.partner > 0 && <><dt>{t('tour.partnerPay')}</dt><dd className="text-right tabular-nums text-sky">{money(tf.partner)}</dd></>}
                  <dt>{t('tour.cost')}</dt><dd className="text-right tabular-nums text-ruby">−{money(tf.cost)}</dd>
                  <dt className="font-bold">{t('con.profit')}</dt><dd className={`text-right font-bold tabular-nums ${tf.profit >= 0 ? 'text-mint' : 'text-ruby'}`}>{money(tf.profit)}</dd>
                </dl>
              </div>
            )}
            {tour && tourWhy && tourWhy !== 'need' && <p className="mt-1 text-sm text-gold">{t(tourWhy, { n: wait, max: TOUR_MAX_STOPS })}</p>}
            {!tour && singleWhy && singleWhy !== 'need' && <p className="mt-1 text-sm text-gold">{t(singleWhy, { n: v.releases })}</p>}
            {!tour ? (
              <button className="px-btn mt-3 w-full" disabled={a.money < v.cost || !!singleWhy || !place} data-testid="concert-start"
                onClick={() => dispatch({ type: 'plan_concert', group_id: g.id, venue, market: place === 'online' || !place ? 'KR' : place, ticket_price: price, idol_share: share })}>
                {t('con.start')} · {money(v.cost)}
              </button>
            ) : (
              <button className="px-btn gold mt-3 w-full" disabled={!tourInput || !!tourWhy || a.money < (tf?.cost ?? 0)} data-testid="tour-start"
                onClick={async () => { if (tourInput && (await dispatch({ type: 'plan_tour', ...tourInput }))) { setStep('country'); setPlaces([]); setPicks({}); } }}>
                <PxIcon name="plane" /> {t(mode === 'label' ? 'tour.startLabel' : mode === 'agency' ? 'tour.startAgency' : 'tour.startWorld', { n: places.length })} · {money(tf?.cost ?? 0)}
              </button>
            )}
          </Card>
        </>
      )}

      {pending.length > 0 && (
        <Card>
          <button className="px-btn gold mb-2 w-full" onClick={() => { useHubTab.getState().open('setlist'); router.push('/game/hub'); }} data-testid="open-setlist"><PxIcon name="music" /> {t('set.open')}</button>
          <h2 className="font-bold text-gold">{t('con.pending')}</h2>
          <ul className="text-sm">{pending.map((c) => <li key={c.id}>⏳ {(c.group_ids ?? [c.group_id]).map((id) => s.groups[id]?.name).join(' · ')} · {t(`venue.${c.venue}`)} · {t(`market.${c.market}`)} · {money(c.ticket_price)} · {t('ag.onWeek', { week: c.week - s.week })}</li>)}</ul>
        </Card>
      )}
      {tours.length > 0 && (
        <Card>
          <h2 className="font-bold text-gold">{t('tour.history')}</h2>
          <ul className="flex flex-col gap-1 text-sm" data-testid="tour-history">
            {tours.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center gap-2 bg-night/60 p-1.5">
                <Tag tone={x.kind === 'label' ? 'gold' : x.kind === 'agency' ? 'pink' : 'sky'}>{t(`tour.mode.${x.kind}`)}</Tag>
                <b>{x.name}</b>
                <span className="text-lilac">{x.concert_ids.map((id) => s.concerts.find((c) => c.id === id)?.market).filter(Boolean).map((m) => t(`market.${m}`)).join(' → ')}</span>
                {x.done ? <span className="text-mint">{num(x.done.attendance)}/{num(x.done.capacity)} · {money(x.done.profit)} · +{num(x.done.fans_gain)} fans</span> : <Tag tone="gold">{t('tour.ongoing')}</Tag>}
              </li>
            ))}
          </ul>
        </Card>
      )}
      {last?.result && (
        <Card>
          <h2 className="font-bold text-gold">{t('con.last')}</h2>
          <p className="text-sm">{(last.group_ids ?? [last.group_id]).map((id) => s.groups[id]?.name).join(' · ')} · {t(`venue.${last.venue}`)} · {num(last.result.attendance)}/{num(last.result.capacity)} · {money((last.result.revenue - (last.result.idol_pay ?? 0) + last.result.merch - (last.result.partner_pay ?? 0)) * balance.economy.player_income_mult)} · {t('con.idolPay')}: {money(last.result.idol_pay ?? 0)} · +{num(last.result.fans_gain)} fans{last.result.attendance >= last.result.capacity ? ' · SOLD OUT' : ''}</p>
        </Card>
      )}
    </div>
  );
}
