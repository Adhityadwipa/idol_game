'use client';
// Dunia Idol V3.8: setlist, kotak album, identitas era, julukan, duel trainee, toko pop-up, rumah terbuka.
import { useEffect, useRef, useState } from 'react';
import { hubData } from '@/data/catalog';
import { balance, player, type Concert, type GameState, type Group } from '@/engine';
import {
  albumNet, bestDuel, boxCost, boxItems, boxPull, concertSongs, DUEL_STATS, duelists, eraConcept, eraScore, houseOpen, jokeChance, lastEra, nightOf, nightRank, NICK_REPLIES, pendingConcerts, popupRent, popupWait,
  SETLIST_MAX, shopFlow, SHOP_DOOR, SHOP_LIMIT, songEnergy, type AlbumBox, type Era,
} from '@/engine/brand';
import { makeRng } from '@/engine/core';
import { members } from '@/engine/group';
import { myActive } from '@/engine/hub';
import { makeAppearance } from '@/engine/idol';
import { outfitSprite } from '@/engine/style';
import { stageEra } from '@/scenes/performance';
import { eraCss } from '@/sprites/era';
import { useGame } from '@/game/store';
import { AlbumCover } from '../assets';
import { BoxArt, EraBand, EraSymbol, TicketArt } from '../Era';
import { Card, IdolSprite, Modal, Portrait, PxIcon, Tag, useGameT } from '../kit';
import { GROUP_COLORS } from '../palette';
import { PerformanceView } from '../PerformanceView';
import { Empty, GroupChips, IdolPick, PixelArt, Room, type HubProps } from './art';

const cfg = balance.hub;
const useAct = () => useGame((x) => x.dispatch);
const pick = (on: boolean) => `border-4 ${on ? 'border-gold bg-violet' : 'border-violet bg-night/70'}`;
const names = (s: GameState, c: Concert) => (c.group_ids ?? [c.group_id]).map((id) => s.groups[id]?.name).join(' · ');
function useGroup(s: GameState): [Group | undefined, React.ReactNode] {
  const gs = Object.values(s.groups).filter((g) => g.agency_id === s.player_agency_id && ['active', 'predebut'].includes(g.status));
  const [id, setId] = useState(gs[0]?.id);
  const g = gs.find((x) => x.id === id) ?? gs[0];
  return [g, gs.length > 1 ? <GroupChips key="g" groups={gs} value={g?.id} onPick={setId} /> : null];
}
const NoGroup = () => { const { t } = useGameT(); return <Empty icon="user">{t('brand.noGroup')}</Empty>; };

// ---------- Setlist ----------
function Curve({ curve, label }: { curve: number[]; label: string }) {
  const X = (k: number) => 14 + (k * 92) / Math.max(1, curve.length - 1);
  const Y = (v: number) => 46 - v * 0.38;
  return (
    <svg viewBox="0 0 120 52" className="w-full border-4 border-[#1b1429] bg-[#1b1429]" role="img" aria-label={`${label}: ${curve.join(', ')}`}>
      {[25, 50, 75].map((v) => <line key={v} x1="4" x2="116" y1={Y(v)} y2={Y(v)} stroke="#46306f" strokeWidth=".6" />)}
      <polygon points={`${X(0)},48 ${curve.map((v, k) => `${X(k)},${Y(v)}`).join(' ')} ${X(curve.length - 1)},48`} fill="#FF6FA8" opacity=".35" />
      <polyline points={curve.map((v, k) => `${X(k)},${Y(v)}`).join(' ')} fill="none" stroke="#FF6FA8" strokeWidth="2" />
      {curve.map((v, k) => <g key={k}><rect x={X(k) - 2} y={Y(v) - 2} width="4" height="4" fill="#FFC857" /><text x={X(k)} y={Y(v) - 4} fontSize="6" fill="#F4EEFF" textAnchor="middle">{v}</text></g>)}
    </svg>
  );
}
export function SetlistTab({ s }: HubProps) {
  const { t } = useGameT();
  const list = pendingConcerts(s);
  const [id, setId] = useState(list[0]?.id);
  const c = list.find((x) => x.id === id) ?? list[0];
  const done = s.concerts.filter((x) => x.night && x.result).slice(-3).reverse();
  return (
    <div className="flex flex-col gap-3">
      {!c ? <Empty icon="concert">{t('set.empty')}</Empty> : (
        <>
          {list.length > 1 && <select className="px-input w-full" aria-label={t('hub.t.setlist')} value={c.id} onChange={(e) => setId(e.target.value)}>{list.map((x) => <option key={x.id} value={x.id}>{names(s, x)} · {t(`venue.${x.venue}`)}</option>)}</select>}
          {concertSongs(s, c).length < 2 ? <Empty icon="music">{t('set.few')}</Empty> : <Setlist key={c.id} s={s} c={c} />}
        </>
      )}
      {done.map((x) => (
        <Card key={x.id} className="flex flex-col gap-2">
          <b className="text-gold">{names(s, x)} · {t(`venue.${x.venue}`)}</b>
          <Curve curve={x.night!.curve} label={t('set.energy')} />
          <div className="flex flex-wrap gap-2"><Tag tone="gold">{t(`set.r.${nightRank(x.night!.score)}`)} {x.night!.score}</Tag><span>{t(`set.end.${x.night!.end}`)}</span></div>
        </Card>
      ))}
    </div>
  );
}
function Setlist({ s, c }: HubProps & { c: Concert }) {
  const { t } = useGameT();
  const dispatch = useAct();
  const songs = concertSongs(s, c);
  const [ids, setIds] = useState(() => c.setlist ?? songs.slice(0, SETLIST_MAX).map((r) => r.id));
  const by = (id: string) => songs.find((r) => r.id === id)!;
  const night = nightOf(ids.map(by));
  const g = s.groups[c.group_id]!;
  // menukar posisi; lagu dari luar setlist menggantikan lagu di baris itu
  const put = (k: number, id: string) => setIds((v) => { const o = v.indexOf(id); return v.map((x, n) => (n === k ? id : n === o ? v[k]! : x)); });
  return (
    <Card className="flex flex-col gap-3">
      <TicketArt g={g} venue={c.venue} price={t('set.inWeeks', { n: c.week - s.week })} />
      <Curve curve={night.curve} label={t('set.energy')} />
      <div className="flex flex-wrap items-center gap-2"><Tag tone={nightRank(night.score) === 'plain' ? 'violet' : 'gold'}>{t(`set.r.${nightRank(night.score)}`)} {night.score}</Tag><b>{t(`set.end.${night.end}`)}</b></div>
      <p className="text-lilac">{t('set.info')}</p>
      <ol className="flex flex-col gap-2">
        {ids.map((id, k) => {
          const e = songEnergy(by(id));
          return (
            <li key={k} className="flex items-center gap-1 bg-night/60 p-1">
              <b className="w-5 text-center text-xl text-gold">{k + 1}</b>
              <div className="min-w-0 flex-1">
                <select className="px-input w-full" aria-label={t('set.slot', { n: k + 1 })} value={id} onChange={(ev) => put(k, ev.target.value)}>{songs.map((r) => <option key={r.id} value={r.id}>{r === songs[0] ? '★ ' : ''}{r.title}</option>)}</select>
                <div className="mt-1 flex items-center gap-2"><span className="h-3 flex-1 bg-night"><span className="block h-full" style={{ width: `${e}%`, background: e >= 65 ? '#E0475B' : e >= 45 ? '#FFC857' : '#4FA3FF' }} /></span><span className="w-20 text-right">{t(e >= 65 ? 'set.fast' : e >= 45 ? 'set.mid' : 'set.slow')}</span></div>
              </div>
              <button className="px-btn secondary min-w-11" disabled={!k} aria-label={t('set.up')} onClick={() => put(k - 1, id)}>▲</button>
              <button className="px-btn secondary min-w-11" disabled={k === ids.length - 1} aria-label={t('set.down')} onClick={() => put(k + 1, id)}>▼</button>
            </li>
          );
        })}
      </ol>
      <button className="px-btn gold" disabled={ids.join() === c.setlist?.join()} onClick={() => dispatch({ type: 'set_setlist', concert_id: c.id, release_ids: ids })} data-testid="setlist-save">{t(ids.join() === c.setlist?.join() ? 'brand.saved' : 'set.save')}</button>
    </Card>
  );
}

// ---------- Kotak album ----------
const ItemArt = ({ id, size = 44 }: { id: string; size?: number }) => (id === 'light' ? <PxIcon name="lightstick" scale={size / 16} /> : <PixelArt id={`b_${id}`} label="" size={size} />);
export function BoxTab({ s }: HubProps) {
  const [g, chips] = useGroup(s);
  const { t } = useGameT();
  const shelf = Object.values(s.releases).filter((r) => r.box && r.agency_id === s.player_agency_id).sort((a, b) => b.release_week - a.release_week);
  return (
    <div className="flex flex-col gap-3">
      {chips}
      {g ? <BoxMaker key={g.id} g={g} /> : <NoGroup />}
      <Card>
        <b className="text-gold">{t('box.shelf')}</b>
        {!shelf.length ? <p className="mt-1 text-lilac">{t('box.shelfEmpty')}</p> : (
          <div className="mt-2 border-4 border-[#1b1429] bg-[#8A5A3B] px-2" data-testid="box-shelf">
            <div className="flex gap-3 overflow-x-auto border-b-8 border-[#5b3622] bg-[#6b4630] px-2 pt-4">{shelf.map((r) => <BoxArt key={r.id} box={r.box!} era={r.era} label={r.title} size={84} />)}</div>
            <div className="h-3" />
          </div>
        )}
      </Card>
    </div>
  );
}
function BoxMaker({ g }: { g: Group }) {
  const { t, money } = useGameT();
  const dispatch = useAct();
  const [box, setBox] = useState<AlbumBox>(g.box ?? { color: hubData().box_colors[0]!, items: [] });
  const same = JSON.stringify(box) === JSON.stringify(g.box);
  const cut = balance.economy.player_income_mult;
  return (
    <Card className="flex flex-col gap-3">
      <Room bg="linear-gradient(#FFE3C7 0 70%,#C98A5E 70%)" className="h-64 pb-3">
        <BoxArt box={box} era={g.era} size={136}>{box.items.map((id) => <ItemArt key={id} id={id} size={id === 'light' ? 52 : 46} />)}</BoxArt>
      </Room>
      <b className="text-gold">{t('box.color')}</b>
      <div className="grid grid-cols-8 gap-1">{hubData().box_colors.map((c) => <button key={c} aria-label={c} aria-pressed={box.color === c} className={`min-h-11 border-4 ${box.color === c ? 'border-gold' : 'border-[#1b1429]'}`} style={{ background: c }} onClick={() => setBox({ ...box, color: c })} />)}</div>
      <b className="text-gold">{t('box.items')}</b>
      <div className="grid grid-cols-2 gap-2">
        {boxItems().map((x) => {
          const on = box.items.includes(x.id);
          return (
            <button key={x.id} aria-pressed={on} data-testid={`box-${x.id}`} className={`flex items-center gap-2 p-2 text-left ${pick(on)}`} onClick={() => setBox({ ...box, items: on ? box.items.filter((i) => i !== x.id) : [...box.items, x.id] })}>
              <ItemArt id={x.id} />
              <span className="min-w-0"><b className="block">{t(`box.i.${x.id}`)}</b><span className="block text-pink">−{money(x.cost * cut)}</span><span className="block text-mint">{t('box.pull', { n: Math.round(x.pull * 100) })}</span></span>
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-2 gap-2 text-center">
        <div className="bg-night/60 p-2"><span className="text-lilac">{t('box.want')}</span><b className="block text-2xl text-mint">+{Math.round((boxPull(box) - 1) * 100)}%</b></div>
        <div className="bg-night/60 p-2"><span className="text-lilac">{t('box.net')}</span><b className="block text-2xl text-gold">{money(albumNet({ box }) * cut)}</b></div>
      </div>
      <p>{t(!boxCost(box) ? 'box.tipPlain' : albumNet({ box }) < 4000 ? 'box.tipLux' : 'box.tipOk')}{box.items.includes('cards') ? ` ${t('box.tipCards')}` : ''}</p>
      <button className="px-btn gold" disabled={same} onClick={() => dispatch({ type: 'save_box', group_id: g.id, box })} data-testid="box-save">{t(same ? 'brand.saved' : 'box.save')}</button>
    </Card>
  );
}

// ---------- Identitas era ----------
export function EraTab({ s }: HubProps) {
  const [g, chips] = useGroup(s);
  const { t } = useGameT();
  const past = g ? [...g.release_ids].reverse().flatMap((id) => (s.releases[id]?.era ? [s.releases[id]!] : [])) : [];
  return (
    <div className="flex flex-col gap-3">
      {chips}
      {g ? <EraMaker key={g.id} s={s} g={g} /> : <NoGroup />}
      {past.length > 0 && <Card className="flex flex-col gap-2"><b className="text-gold">{t('era.past')}</b>{past.slice(0, 6).map((r) => <EraBand key={r.id} era={r.era!}>{r.title}</EraBand>)}</Card>}
    </div>
  );
}
function EraMaker({ s, g }: HubProps & { g: Group }) {
  const { t } = useGameT();
  const dispatch = useAct();
  const [era, setEra] = useState<Era>(g.era ?? { pattern: 'stripes', colors: [g.official_colors[0]!, g.official_colors[1] ?? '#F4EEFF'], symbol: 'star' });
  const [slot, setSlot] = useState<0 | 1>(0);
  const concept = eraConcept(s, g);
  const { score, tips } = eraScore(era, concept, lastEra(s, g));
  const same = JSON.stringify(era) === JSON.stringify(g.era);
  const draft = { ...g, era };
  return (
    <Card className="flex flex-col gap-3">
      <PerformanceView options={{ backdrop: 'music_show', anim: 'dance-2', members: members(s, g).map((i) => ({ id: i.id, app: i.appearance, outfit: outfitSprite(i, 'stage') })), crowd: 0.8, ...stageEra(draft) }} className="aspect-[4/3] w-full" />
      <div className="flex items-center gap-2"><AlbumCover s={s} g={g} title={t('era.sample')} concept={concept} seed={-1} era={era} scale={2} /><div className="min-w-0 flex-1"><TicketArt g={draft} venue="hall" price={t('era.ticket')} /></div></div>
      <EraBand era={era}>{t('era.menu', { group: g.name })}</EraBand>
      <div className="flex flex-wrap items-center gap-2"><Tag tone={score >= 80 ? 'mint' : score >= 50 ? 'gold' : 'ruby'}>{t('era.score', { n: score })}</Tag><span>{t('era.concept', { c: concept })}</span></div>
      {tips.map((x) => <p key={x} className="text-pink">{t(`era.tip.${x}`)}</p>)}
      <b className="text-gold">{t('era.pattern')}</b>
      <div className="grid grid-cols-3 gap-2">{hubData().patterns.map((p) => <button key={p.id} aria-pressed={era.pattern === p.id} data-testid={`era-${p.id}`} className={`flex flex-col gap-1 p-1 ${pick(era.pattern === p.id)}`} onClick={() => setEra({ ...era, pattern: p.id })}><span className="h-10 w-full border-2 border-[#1b1429]" style={eraCss({ ...era, pattern: p.id }, 16)} /><span className="leading-tight">{p.fits.includes(concept) ? '★ ' : ''}{t(`era.p.${p.id}`)}</span></button>)}</div>
      <b className="text-gold">{t('era.colors')}</b>
      <div className="grid grid-cols-2 gap-2">{([0, 1] as const).map((k) => <button key={k} aria-pressed={slot === k} className={`flex min-h-11 items-center gap-2 p-1 ${pick(slot === k)}`} onClick={() => setSlot(k)}><span className="h-8 w-8 border-2 border-[#1b1429]" style={{ background: era.colors[k] }} />{t(`era.c${k}`)}</button>)}</div>
      <div className="grid grid-cols-6 gap-1 sm:grid-cols-12">{GROUP_COLORS.map((c) => <button key={c} aria-label={c} aria-pressed={era.colors[slot] === c} className={`min-h-11 border-4 ${era.colors[slot] === c ? 'border-gold' : 'border-[#1b1429]'}`} style={{ background: c }} onClick={() => setEra({ ...era, colors: slot ? [era.colors[0], c] : [c, era.colors[1]] })} />)}</div>
      <b className="text-gold">{t('era.symbol')}</b>
      <div className="grid grid-cols-4 gap-1 sm:grid-cols-8">{hubData().era_symbols.map((x) => <button key={x} aria-label={t(`era.s.${x}`)} aria-pressed={era.symbol === x} className={`flex min-h-12 items-center justify-center border-4 bg-white ${era.symbol === x ? 'border-gold' : 'border-[#1b1429]'}`} onClick={() => setEra({ ...era, symbol: x })}><EraSymbol id={x} /></button>)}</div>
      <button className="px-btn gold" disabled={same} onClick={() => dispatch({ type: 'save_era', group_id: g.id, era })} data-testid="era-save">{t(same ? 'brand.saved' : 'era.save')}</button>
    </Card>
  );
}

// ---------- Julukan ----------
export function NickTab({ s }: HubProps) {
  const { t } = useGameT();
  const dispatch = useAct();
  const n = s.hub?.nick;
  const i = n && s.idols[n.idol_id];
  const r = s.hub?.nick_reply;
  const last = r && s.idols[r.idol_id];
  const list = Object.values(s.idols).filter((x) => x.nickname && x.agency_id === s.player_agency_id);
  return (
    <div className="flex flex-col gap-3">
      {n && i ? (
        <Card className="flex flex-col gap-3">
          <Room bg="linear-gradient(#9BE7FF 0 72%,#C9B08A 72%)" className="h-52"><IdolSprite app={i.appearance} outfit={outfitSprite(i)} anim="wave" scale={4} title={i.stage_name} /><span className="absolute inset-x-3 top-2 border-4 border-[#1b1429] bg-white p-1 text-center text-lg font-bold text-[#a3214f]">“{t(`nick.${n.id}`)}”</span></Room>
          <p className="text-lg">{t(`nick.${n.id}.s`, { name: i.stage_name })}</p>
          <p className="text-lilac">{t('nck.ask', { name: i.stage_name, nick: t(`nick.${n.id}`) })}</p>
          {NICK_REPLIES.map((x) => <button key={x} className={`px-btn text-left ${x === 'accept' ? '' : 'secondary'}`} onClick={() => dispatch({ type: 'nick_reply', reply: x })} data-testid={`nick-${x}`}><b className="block">{t(`nck.${x}`)}</b><span className="block">{t(`nck.${x}.d`, { n: Math.round((x === 'joke' ? jokeChance(i) : 0.45) * 100) })}</span></button>)}
          <p className="text-lilac">{t('nck.wait', { n: Math.max(1, 3 - (s.week - n.week)) })}</p>
        </Card>
      ) : r && last ? <Card><b className="text-gold">{t(`nck.${r.reply}`)}</b><p>{t(`nck.res.${r.reply}.${r.ok ? 1 : 0}`, { name: last.stage_name, nick: t(`nick.${r.id}`) })}</p></Card> : <Empty icon="sns">{t('nck.empty')}</Empty>}
      {list.length > 0 && <Card><b className="text-gold">{t('nck.list')}</b><ul className="mt-2 grid grid-cols-2 gap-2">{list.map((x) => <li key={x.id} className="flex items-center gap-2 bg-night/60 p-1"><Portrait app={x.appearance} outfit={outfitSprite(x)} scale={2} /><span className="min-w-0"><b className="block truncate">{x.stage_name}</b><span className="block leading-tight text-pink">{t(`nick.${x.nickname!.id}`)}</span></span></li>)}</ul></Card>}
    </div>
  );
}

// ---------- Duel trainee ----------
export function DuelTab({ s }: HubProps) {
  const { t } = useGameT();
  const dispatch = useAct();
  const pool = duelists(s);
  const [id, setId] = useState(pool[0]?.id);
  const [stat, setStat] = useState<(typeof DUEL_STATS)[number]>('vocal');
  const [stake, setStake] = useState<'pride' | 'contract'>('pride');
  const [sure, setSure] = useState(false);
  const d = s.hub?.duel;
  const foe = d && s.idols[d.rival_id];
  const me = d?.win !== undefined ? s.idols[d.idol_id ?? ''] : (pool.find((i) => i.id === id) ?? pool[0]);
  if (!d || !foe) return <Empty icon="user">{t(pool.length ? 'duel.wait' : 'duel.none')}</Empty>;
  const go = async () => { setSure(false); if (me) await dispatch({ type: 'duel_start', idol_id: me.id, stake, stat }); };
  return (
    <div className="flex flex-col gap-3">
      <Card className="flex flex-col gap-3">
        <Room bg="radial-gradient(circle at 50% 100%,#FFC857 0 18%,transparent 18%),linear-gradient(#2a1a52 0 70%,#C98A5E 70%)" className="h-52 px-dark">
          <div className="flex w-full items-end justify-around px-2">
            {me && <div className="text-center"><IdolSprite app={me.appearance} outfit={outfitSprite(me)} anim={d.win === undefined ? 'dance-2' : d.win ? 'celebrate' : 'sad'} scale={3.4} title={me.stage_name} /><b className="bg-pink px-2 text-[#1b1429]">{me.stage_name}</b></div>}
            <b className="self-center text-4xl text-white">VS</b>
            <div className="text-center"><IdolSprite app={foe.appearance} outfit={outfitSprite(foe)} anim={d.win === undefined ? 'idle' : d.win ? 'sad' : 'celebrate'} scale={3.4} title={d.rival} /><b className="bg-sky px-2 text-[#1b1429]">{d.rival}</b></div>
          </div>
        </Room>
        <p>{t('duel.foe', { name: d.rival, agency: d.agency, stat: t(`stat.${bestDuel(foe)}`) })}</p>
        {d.rounds ? (
          <>
            {d.rounds.map((r, k) => <div key={k} className="grid grid-cols-[2.5rem_1fr_2.5rem] items-center gap-2 bg-night/60 p-1 text-center"><b className={`text-xl ${r.me > r.foe ? 'text-mint' : 'text-lilac'}`}>{r.me}</b><span className="flex h-4 bg-sky"><span className="h-full bg-pink" style={{ width: `${(r.me / (r.me + r.foe)) * 100}%` }} /></span><b className={`text-xl ${r.foe >= r.me ? 'text-mint' : 'text-lilac'}`}>{r.foe}</b><span className="col-span-3">{t('duel.round', { n: k + 1, stat: t(`stat.${r.stat}`) })}</span></div>)}
            <b className="text-xl text-gold">{t(d.win ? 'duel.win' : 'duel.lose', { name: me?.stage_name ?? '' })}</b>
            <p>{t(`duel.res.${d.stake}.${d.win ? 1 : 0}`, { name: me?.stage_name ?? '', foe: d.rival, agency: d.agency })}</p>
            <p className="text-lilac">{t('duel.next')}</p>
          </>
        ) : !me ? <p className="text-pink">{t('duel.none')}</p> : (
          <>
            <b className="text-gold">{t('duel.pick')}</b>
            <IdolPick idols={pool} value={me.id} onPick={setId} sub={(i) => `${t(`stat.${bestDuel(i)}`)} ${Math.round(i.stats[bestDuel(i)])}`} testid="duel-idol" />
            <b className="text-gold">{t('duel.stat')}</b>
            <div className="grid grid-cols-3 gap-2">{DUEL_STATS.map((x) => <button key={x} aria-pressed={stat === x} className={`min-h-11 p-1 ${pick(stat === x)}`} onClick={() => setStat(x)}>{t(`stat.${x}`)}<b className="block text-gold">{Math.round(me.stats[x])}</b></button>)}</div>
            <p className="text-lilac">{t('duel.rules', { stat: t(`stat.${bestDuel(foe)}`) })}</p>
            <b className="text-gold">{t('duel.stake')}</b>
            <div className="grid grid-cols-2 gap-2">{(['pride', 'contract'] as const).map((x) => <button key={x} aria-pressed={stake === x} data-testid={`stake-${x}`} className={`p-2 text-left ${pick(stake === x)}`} onClick={() => setStake(x)}><b className="block">{t(`duel.s.${x}`)}</b>{t(`duel.s.${x}.d`)}</button>)}</div>
            <button className="px-btn gold" onClick={() => (stake === 'contract' ? setSure(true) : go())} data-testid="duel-go">{t('duel.go')}</button>
          </>
        )}
      </Card>
      {(s.hub?.duel_log ?? []).length > 0 && <Card><b className="text-gold">{t('duel.log')}</b><ul className="mt-1">{s.hub!.duel_log!.map((x) => <li key={x.week}><b className={x.win ? 'text-mint' : 'text-ruby'}>{t(x.win ? 'duel.w' : 'duel.l')}</b> {x.name} – {x.foe} ({x.agency})</li>)}</ul></Card>}
      {sure && me && <Modal title={t('duel.s.contract')} onClose={() => setSure(false)} actions={<><button className="px-btn secondary" onClick={() => setSure(false)}>{t('art.later')}</button><button className="px-btn" onClick={go} data-testid="duel-sure">{t('duel.go')}</button></>}><p>{t('duel.sure', { name: me.stage_name, agency: d.agency })}</p></Modal>}
    </div>
  );
}

// ---------- Toko pop-up ----------
const TOOLS = [['s', 'shelf'], ['c', 'cash'], ['p', 'photo']] as const;
const START = 's.s.s.......c...';
export function PopupTab({ s }: HubProps) {
  const { t, money, num } = useGameT();
  const dispatch = useAct();
  const p = s.hub?.popup;
  const gs = myActive(s);
  const [gid, setGid] = useState(gs[0]?.id);
  const g = (p && s.groups[p.group_id]) || gs.find((x) => x.id === gid) || gs[0];
  const [lay, setLay] = useState(p?.layout ?? START);
  const [tool, setTool] = useState<string>('s');
  if (!g) return <NoGroup />;
  const wait = popupWait(s);
  const f = shopFlow(lay);
  const rng = makeRng(s.seed + (p?.start ?? 0));
  const crowd = Array.from({ length: 9 }, () => makeAppearance(rng, rng.chance(0.6) ? 'female' : 'male', 'KR'));
  const inside = [...f.walk].filter((k) => k !== SHOP_DOOR).slice(0, Math.round(f.buy * 5));
  const line = Math.min(6, Math.round((f.draw - 0.8) * 8) + 1);
  const used = (c: string) => lay.split(c).length - 1;
  const tap = (k: number) => {
    if (k === SHOP_DOOR) return;
    const next = lay[k] === tool ? '.' : tool;
    if (next !== '.' && used(tool) >= SHOP_LIMIT[tool]!) return;
    setLay(lay.slice(0, k) + next + lay.slice(k + 1));
  };
  const last = s.hub?.popup_last;
  return (
    <div className="flex flex-col gap-3">
      {!p && gs.length > 1 && <GroupChips groups={gs} value={g.id} onPick={setGid} />}
      <Card className="flex flex-col gap-3">
        <div className="border-4 border-[#1b1429] bg-[#FFD9A8]">
          <div className="border-b-4 border-[#1b1429] p-1 text-center text-lg font-bold text-[#1b1429]" style={g.era ? eraCss(g.era) : { background: g.official_colors[0] }}><span className="bg-white px-2">{t('pop.sign', { group: g.name })}</span></div>
          <div className="mx-auto grid w-full max-w-sm grid-cols-4" role="group" aria-label={t('pop.floor')}>
            {[...lay].map((c, k) => (
              <button key={k} onClick={() => tap(k)} data-testid={`cell-${k}`} aria-label={`${t('pop.cell', { n: k + 1 })}: ${t(k === SHOP_DOOR ? 'pop.door' : c === '.' ? 'pop.empty' : `pop.i.${TOOLS.find((x) => x[0] === c)![1]}`)}`} className="relative flex aspect-square items-center justify-center border border-[#d9a874]" style={{ background: k === SHOP_DOOR ? '#9BE7FF' : (k + (k >> 2)) % 2 ? '#F7E3C4' : '#FFF4E0' }}>
                {c !== '.' && <PixelArt id={`p_${TOOLS.find((x) => x[0] === c)![1]}`} label="" size={56} />}
                {k === SHOP_DOOR && <span className="font-bold text-[#1b1429]">{t('pop.door')}</span>}
                {c === '.' && inside.includes(k) && <span className="pointer-events-none absolute inset-0 flex items-end justify-center overflow-hidden"><IdolSprite app={crowd[inside.indexOf(k)]!} outfit={null} scale={1.8} title={t('cafe.guest')} /></span>}
              </button>
            ))}
          </div>
          <div className="flex h-16 items-end justify-center overflow-hidden border-t-4 border-[#1b1429] bg-[#8f8aa8]" aria-label={t('pop.queue')}>{crowd.slice(0, line).map((a, k) => <IdolSprite key={k} app={a} outfit={null} anim={k % 2 ? 'wave' : 'idle'} scale={1.8} title={t('cafe.guest')} />)}</div>
        </div>
        <div className="grid grid-cols-3 gap-2">{TOOLS.map(([c, n]) => <button key={c} aria-pressed={tool === c} data-testid={`tool-${n}`} className={`flex flex-col items-center p-1 ${pick(tool === c)}`} onClick={() => setTool(c)}><PixelArt id={`p_${n}`} label="" size={40} />{t(`pop.i.${n}`)}<b className="text-gold">{used(c)}/{SHOP_LIMIT[c]}</b></button>)}</div>
        <p className="text-lilac">{t('pop.info')}</p>
        <div className="flex flex-wrap gap-2"><Tag tone={f.buy >= 0.6 ? 'mint' : f.buy >= 0.35 ? 'gold' : 'ruby'}>{t('pop.buy', { n: Math.round(f.buy * 100) })}</Tag><Tag tone="pink">{t('pop.draw', { n: Math.round((f.draw - 1) * 100) })}</Tag></div>
        {f.tips.map((x) => <p key={x} className="text-pink">{t(`pop.tip.${x}`)}</p>)}
        {p ? (
          <>
            <b>{t('pop.left', { n: cfg.popup_weeks - p.weeks.length })}</b>
            <button className="px-btn gold" disabled={lay === p.layout} onClick={() => dispatch({ type: 'popup_arrange', layout: lay })} data-testid="popup-save">{t(lay === p.layout ? 'brand.saved' : 'pop.arrange')}</button>
            {p.weeks.map((w, k) => <p key={k} className="bg-night/60 p-1">{t('pop.week', { k: k + 1, n: num(w.visitors), b: num(w.buyers), m: money(w.profit) })}</p>)}
          </>
        ) : wait > 0 ? <p>{t('pop.wait', { n: wait })}</p> : <button className="px-btn gold" disabled={player(s).money < popupRent(g)} onClick={() => dispatch({ type: 'popup_open', group_id: g.id, layout: lay })} data-testid="popup-open">{t('pop.open', { m: money(popupRent(g)) })}</button>}
      </Card>
      {!p && last && <Card><p>{t('pop.last', { group: last.group, n: num(last.visitors), m: money(last.profit) })}</p></Card>}
    </div>
  );
}

// ---------- Rumah terbuka ----------
const HOUSE_ICON: Record<string, string> = { demo: 'disc', sketch: 'outfit', date: 'calendar', storyboard: 'film', cover: 'album', lyrics: 'contract', trophy: 'trophy', shoes: 'dance-shoe', mic: 'mic', clock: 'clock', photo: 'camera' };
const SECONDS = [16, 14, 12, 10];
const ROOM_BG = ['#FFD6E8', '#CFE8FF', '#D6F5E3', '#FFE9C7'];
const HouseItem = ({ id, size = 52 }: { id: string; size?: number }) => (HOUSE_ICON[id] ? <PxIcon name={HOUSE_ICON[id]!} scale={size / 16} /> : <PixelArt id={`h_${id}`} label="" size={size} />);
export function HouseTab({ s }: HubProps) {
  const { t, money, num } = useGameT();
  const dispatch = useAct();
  const h = s.hub?.house;
  const gs = myActive(s);
  const rng = makeRng(s.seed + 5);
  const guests = Array.from({ length: 5 }, () => makeAppearance(rng, rng.chance(0.6) ? 'female' : 'male', 'KR'));
  const row = (anim: 'wave' | 'celebrate' | 'idle') => guests.map((a, k) => <IdolSprite key={k} app={a} outfit={null} anim={anim} scale={2.2} title={t('cafe.guest')} />);
  if (h && !h.result) return <HouseRoom key={h.step} s={s} />;
  return (
    <div className="flex flex-col gap-3">
      {h?.result && (
        <Card className="flex flex-col gap-2">
          <Room bg="linear-gradient(#9BE7FF 0 72%,#8fbf7a 72%)">{row(h.leaked ? 'wave' : 'celebrate')}</Room>
          <b className="text-xl text-gold">{t(h.leaked ? 'hse.leak' : 'hse.clean', { n: h.leaked })}</b>
          <p>{t('hse.result', { n: num(h.result.visitors), f: num(h.result.fans), w: h.wrong })}</p>
        </Card>
      )}
      {houseOpen(s) ? (
        <Card className="flex flex-col gap-3">
          {!h?.result && <Room bg="linear-gradient(#9BE7FF 0 72%,#8fbf7a 72%)">{row('wave')}</Room>}
          <p>{t('hse.info')}</p>
          <b className="text-gold">{t('hse.find')}</b>
          <div className="grid grid-cols-3 gap-2">{hubData().house.leaks.map((x) => <div key={x} className="flex flex-col items-center bg-night/60 p-1 text-center leading-tight"><HouseItem id={x} size={40} />{t(`hse.i.${x}`)}</div>)}</div>
          <button className="px-btn gold" disabled={player(s).money < cfg.house_cost} onClick={() => dispatch({ type: 'house_start' })} data-testid="house-start">{t('hse.start', { m: money(cfg.house_cost) })}</button>
        </Card>
      ) : <Empty icon="home">{t(gs.length ? 'hse.used' : 'brand.noGroup')}</Empty>}
    </div>
  );
}
function HouseRoom({ s }: HubProps) {
  const { t } = useGameT();
  const dispatch = useAct();
  const h = s.hub!.house!;
  const room = h.rooms[h.step]!;
  const all = SECONDS[h.step] ?? 10;
  const [on, setOn] = useState(false);
  const [left, setLeft] = useState(all);
  const [hid, setHid] = useState<number[]>([]);
  const sent = useRef(false);
  const send = () => { if (sent.current) return; sent.current = true; dispatch({ type: 'house_hide', hidden: hid }); };
  useEffect(() => {
    if (!on || left <= 0) return;
    const id = window.setTimeout(() => setLeft(left - 1), 1000);
    return () => window.clearTimeout(id);
  }, [on, left]);
  // waktu habis: rombongan masuk, apa pun yang tersisa terlihat
  useEffect(() => { if (on && left <= 0) send(); });
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center gap-2"><b className="flex-1 text-xl text-gold">{t('hse.room', { n: h.step + 1, m: h.rooms.length })} · {t(`fac.${room.id}`)}</b><b className={`text-2xl ${left <= 4 ? 'text-ruby' : ''}`} role="timer" data-testid="house-left">{left}</b></div>
      <div className="h-3 bg-night" aria-hidden><div className={`h-full ${left <= 4 ? 'bg-ruby' : 'bg-mint'}`} style={{ width: `${(left / all) * 100}%` }} /></div>
      <div className="relative border-4 border-[#1b1429]" style={{ background: `linear-gradient(${ROOM_BG[h.step % 4]} 0 78%,#C98A5E 78%)` }}>
        <div className="grid grid-cols-3 gap-2 p-3">
          {room.items.map((x, k) => (
            <button key={k} disabled={!on} aria-pressed={hid.includes(k)} aria-label={on ? t(`hse.i.${x}`) : t('hse.covered')} data-testid="house-item" data-item={x} className="flex h-24 flex-col items-center justify-end" onClick={() => setHid(hid.includes(k) ? hid.filter((n) => n !== k) : [...hid, k])}>
              {!on ? <span className="mb-2 h-12 w-14 border-4 border-[#1b1429] bg-[#7A5FA3]" /> : hid.includes(k) ? <PixelArt id="h_cloth" label="" size={58} /> : <HouseItem id={x} />}
              <span className="h-2 w-20 border-2 border-[#1b1429] bg-[#8A5A3B]" />
            </button>
          ))}
        </div>
      </div>
      <p className="text-lilac">{t('hse.tip', { n: hid.length })}</p>
      {on ? <button className="px-btn gold" onClick={send} data-testid="house-done">{t('hse.done')}</button> : <button className="px-btn gold" onClick={() => setOn(true)} data-testid="house-go">{t('hse.go', { n: all })}</button>}
    </Card>
  );
}
