'use client';
// Dunia Idol V3.9: panggilan video fans, dinding pesan, lomba mirip, paket dari rumah, taruhan member, camilan.
import { useEffect, useState } from 'react';
import { hubData } from '@/data/catalog';
import { balance, player, type GameState, type Group, type Idol } from '@/engine';
import { eraConcept } from '@/engine/brand';
import { makeRng } from '@/engine/core';
import { members } from '@/engine/group';
import { myActive } from '@/engine/hub';
import { isAvailable, makeAppearance } from '@/engine/idol';
import {
  BET_PENALTIES, liveSnack, LOOK_SIZE, LOOK_WAYS, openBet, openCall, openLook, openParcel, PARCEL_CARES, snackCost, snackGuess, snackWait, WALL_MAX,
  type CallGrade, type SnackDesign, type WallNote,
} from '@/engine/life';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { practiceOutfit, type Appearance } from '@/sprites/character';
import { eraCss } from '@/sprites/era';
import { EraSymbol } from '../Era';
import { Card, IdolSprite, Portrait, Tag, useGameT } from '../kit';
import { Empty, GroupChips, IdolPick, PixelArt, Room, type HubProps } from './art';

const cfg = balance.hub;
const useAct = () => useGame((x) => x.dispatch);
const pick = (on: boolean) => `border-4 ${on ? 'border-gold bg-violet' : 'border-violet bg-night/70'}`;
/** Wajah orang biasa yang selalu sama untuk satu kunci. */
const stranger = (s: GameState, n: number): Appearance => { const rng = makeRng(s.seed + n * 101); return makeAppearance(rng, rng.chance(0.6) ? 'female' : 'male', 'KR'); };
const say = 'border-4 border-[#1b1429] bg-white p-2 text-lg leading-tight font-bold text-[#1b1429]';

// ---------- Panggilan video fans ----------
const CALL_SECONDS = 20;
const ANIM: Record<CallGrade, 'celebrate' | 'wave' | 'sad' | 'idle'> = { 2: 'celebrate', 1: 'wave', 0: 'idle', '-1': 'sad' };
export function FanCallTab({ s }: HubProps) {
  const { t, num } = useGameT();
  const c = openCall(s);
  const done = s.hub?.fancall;
  const [step, setStep] = useState(c?.step ?? -1);
  if (!done || (!c && done.step < done.list.length)) return <Empty icon="camera">{t('call.empty')}</Empty>;
  // setelah menjawab, reaksi fans terlihat dulu sebelum panggilan berikutnya
  const shown = step >= 0 && step < done.list.length ? step : -1;
  if (shown >= 0) return <CallScreen key={shown} s={s} k={shown} next={() => setStep(shown + 1)} />;
  if (c && step < 0) return <CallScreen key={c.step} s={s} k={c.step} next={() => setStep(c.step)} />;
  return (
    <Card className="flex flex-col gap-3">
      <b className="text-xl text-gold">{t('call.end')}</b>
      {done.list.map((x, k) => { const i = s.idols[x.idol_id]; return i && <div key={k} className="flex items-center gap-2 bg-night/60 p-1"><Portrait app={i.appearance} outfit={outfitSprite(i)} scale={2} /><span className="min-w-0"><b className="block">{i.stage_name}</b><span className={x.got === 2 ? 'text-mint' : x.got === 1 ? 'text-gold' : 'text-pink'}>{t(`call.g.${x.got ?? 0}`)}</span></span></div>; })}
      <p>{t('call.fans', { n: num(done.fans ?? 0) })}</p>
      <p className="text-lilac">{t('call.again')}</p>
    </Card>
  );
}
function CallScreen({ s, k, next }: HubProps & { k: number; next: () => void }) {
  const { t } = useGameT();
  const dispatch = useAct();
  const c = s.hub!.fancall!;
  const x = c.list[k]!;
  const i = s.idols[x.idol_id];
  const answered = x.got !== undefined;
  const [on, setOn] = useState(false);
  const [left, setLeft] = useState(CALL_SECONDS);
  const [mine, setMine] = useState<number>();
  const send = (answer: number) => { if (answered) return; setMine(answer); dispatch({ type: 'fancall_answer', answer }); };
  useEffect(() => {
    if (!on || answered || left <= 0) return;
    const id = window.setTimeout(() => { setLeft(left - 1); if (left === 1) dispatch({ type: 'fancall_answer', answer: -1 }); }, 1000);
    return () => window.clearTimeout(id);
  }, [on, left, answered, dispatch]);
  if (!i) return null;
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center justify-between"><b>{t('call.no', { k: k + 1, n: c.list.length })}</b><Tag tone={left <= 5 && !answered ? 'ruby' : 'gold'}>{t('call.left', { n: left })}</Tag></div>
      <div className="relative border-4 border-[#1b1429] bg-[#1b1429] p-1" data-testid="call-screen">
        <Room bg="linear-gradient(#FFD6E8 0 74%,#D9A9C0 74%)" className="h-64"><IdolSprite app={i.appearance} outfit={outfitSprite(i)} anim={answered ? ANIM[x.got!] : on ? 'idle' : 'wave'} scale={5} title={i.stage_name} /></Room>
        <div className="absolute top-3 right-3 border-4 border-white bg-[#CFE8FF]"><Portrait app={stranger(s, c.week * 7 + k)} outfit={null} scale={2} bg="#CFE8FF" title={t('call.fan')} /></div>
        <b className="absolute top-3 left-3 bg-[#1b1429] px-2 text-white">{i.stage_name}</b>
        <div className="absolute inset-x-3 bottom-3 h-3 bg-[#1b1429]"><div className="h-full bg-pink" style={{ width: `${(left / CALL_SECONDS) * 100}%` }} /></div>
      </div>
      {!on && !answered ? (
        <><p>{t('call.info', { n: CALL_SECONDS })}</p><button className="px-btn gold" onClick={() => setOn(true)} data-testid="call-go">{t('call.go')}</button></>
      ) : (
        <>
          <p className={say}>{t(`ask.${x.ask}.q`)}</p>
          {answered ? (
            <>
              {mine !== undefined && mine >= 0 && <p><b>{i.stage_name}:</b> {t(`ask.${x.ask}.a${mine + 1}`)}</p>}
              <p className={x.got === 2 ? 'text-mint' : x.got === 1 ? 'text-gold' : 'text-pink'} role="status">{t(`call.r.${x.got}`)}</p>
              <button className="px-btn gold" onClick={next} data-testid="call-next">{t(k + 1 < c.list.length ? 'call.next' : 'call.finish')}</button>
            </>
          ) : [0, 1, 2].map((a) => <button key={a} className="px-btn secondary text-left" onClick={() => send(a)} data-testid={`call-${a}`}>{t(`ask.${x.ask}.a${a + 1}`)}</button>)}
        </>
      )}
    </Card>
  );
}

// ---------- Dinding pesan ----------
const PAPER = ['#FFE9A8', '#FFC4DC', '#C6F2D8', '#CFE3FF'];
export function WallTab({ s }: HubProps) {
  const { t } = useGameT();
  const dispatch = useAct();
  const wall = [...(s.hub?.wall ?? [])].reverse().filter((n) => s.groups[n.group_id]);
  const [id, setId] = useState<string>();
  const [who, setWho] = useState<string>();
  const note = wall.find((n) => n.id === id);
  const g = note && s.groups[note.group_id];
  const crew = g ? members(s, g).filter(isAvailable) : [];
  const spent = s.hub?.wall_last === s.week;
  const text = (n: WallNote) => t(`wall.n.${n.kind}`, { group: s.groups[n.group_id]!.name, name: s.idols[n.idol_id ?? '']?.stage_name ?? s.groups[n.group_id]!.name });
  if (!wall.length) return <Empty icon="heart">{t('wall.empty')}</Empty>;
  return (
    <div className="flex flex-col gap-3">
      <p>{t('wall.info')}</p>
      <div className="grid grid-cols-2 gap-3 border-4 border-[#1b1429] bg-[#E9D3B4] p-3 sm:grid-cols-3" data-testid="wall">
        {wall.map((n, k) => (
          <button key={n.id} onClick={() => { setId(n.id === id ? undefined : n.id); setWho(undefined); }} aria-pressed={n.id === id} data-testid="wall-note" className={`flex min-h-28 flex-col justify-between gap-1 p-2 text-left leading-tight text-[#1b1429] shadow-[4px_4px_0_0_rgba(27,20,41,0.35)] ${n.id === id ? 'outline-4 outline-[#a3214f]' : ''}`} style={{ background: PAPER[Number(n.id.slice(1)) % 4], transform: `rotate(${[-1.5, 1, -0.5, 1.5][k % 4]}deg)` }}>
            <span>{text(n)}</span>
            {n.reply && s.idols[n.reply.idol_id] && <span className="border-t-4 border-dashed border-[#1b1429]/40 pt-1 font-bold text-[#a3214f]">♥ {t(`wall.r.${n.reply.line + 1}`)} – {s.idols[n.reply.idol_id]!.stage_name}</span>}
          </button>
        ))}
      </div>
      {note && g && (
        <Card className="flex flex-col gap-2">
          <p className={say} style={{ background: PAPER[Number(note.id.slice(1)) % 4] }}>{text(note)}</p>
          {note.reply ? <p className={note.reply.found ? 'text-mint' : 'text-lilac'}>{t(note.reply.found ? 'wall.found' : 'wall.secret')}</p> : spent ? <p className="text-lilac">{t('wall.spent')}</p> : (
            <>
              <b className="text-gold">{t('wall.who')}</b>
              <IdolPick idols={crew} value={who} onPick={setWho} testid="wall-idol" />
              <button className="px-btn gold" disabled={!who} onClick={() => dispatch({ type: 'wall_reply', note_id: note.id, idol_id: who! })} data-testid="wall-send">{t('wall.send')}</button>
            </>
          )}
        </Card>
      )}
      <p className="text-lilac">{t('wall.max', { n: WALL_MAX })}</p>
    </div>
  );
}

// ---------- Lomba mirip ----------
const HAIR = ['#7A3B2F', '#FFC857', '#3F6FC4', '#B39DDB', '#E0475B'];
/** Peserta: kostum sama, tapi rambut, mata, atau kulitnya sedikit berbeda. */
const twin = (a: Appearance, k: number): Appearance => ({ ...a, skin: (a.skin + (k % 2 ? 1 : 7)) % 8, eyeColor: (a.eyeColor + k) % 4, hairColor: k % 2 ? HAIR[k % 5]! : a.hairColor, makeup: undefined });
export function LookTab({ s }: HubProps) {
  const { t, num } = useGameT();
  const dispatch = useAct();
  const open = openLook(s);
  const l = open ?? (s.hub?.look?.way ? s.hub.look : undefined);
  const i = l && s.idols[l.idol_id];
  if (!l || !i) return <Empty icon="user">{t('look.empty')}</Empty>;
  const at = l.way === 'judge' ? -1 : l.rank ? l.rank - 1 : 2;
  const outfit = outfitSprite(i, 'stage') ?? practiceOutfit(i.appearance);
  let k = 0;
  return (
    <Card className="flex flex-col gap-3">
      <Room bg="repeating-linear-gradient(90deg,#FFC857 0 24px,#FF9D4D 24px 48px)" className="h-56">
        <span className="absolute inset-x-3 top-2 border-4 border-[#1b1429] bg-white p-1 text-center text-lg font-bold text-[#a3214f]">{t('look.sign', { name: i.stage_name })}</span>
        <div className="flex w-full items-end justify-around">
          {Array.from({ length: LOOK_SIZE }, (_, n) => {
            const real = n === at;
            const app = real ? i.appearance : twin(i.appearance, ++k);
            return <div key={n} className="flex min-w-0 flex-1 flex-col items-center"><IdolSprite app={app} outfit={outfit} anim={l.way ? (n === 0 ? 'celebrate' : real && n === LOOK_SIZE - 1 ? 'sad' : 'wave') : n % 2 ? 'wave' : 'idle'} scale={2.4} title={real && l.way ? i.stage_name : t('look.guest')} /><b className={`w-full border-t-4 border-[#1b1429] text-center ${real && l.way ? 'bg-[#a3214f] text-white' : 'bg-white text-[#1b1429]'}`} style={{ height: l.way ? [48, 40, 34, 30, 28][n] : 28 }}>{n + 1}</b></div>;
          })}
        </div>
      </Room>
      {l.way ? (
        <>
          <b className="text-xl text-gold">{t(l.rank ? 'look.rank' : 'look.judged', { name: i.stage_name, k: l.rank ?? 0 })}</b>
          <p>{t(l.rank ? (l.rank === 1 ? 'look.res.1' : l.rank >= 4 ? 'look.res.3' : 'look.res.2') : 'look.res.0', { name: i.stage_name })}</p>
          <p className="text-mint">{t('look.fans', { n: num(l.fans ?? 0) })}</p>
        </>
      ) : (
        <>
          <p>{t('look.info', { name: i.stage_name })}</p>
          {LOOK_WAYS.map((w) => <button key={w} className={`px-btn text-left ${w === 'over' ? '' : 'secondary'}`} onClick={() => dispatch({ type: 'look_join', way: w })} data-testid={`look-${w}`}><b className="block">{t(`look.${w}`)}</b><span className="block">{t(`look.${w}.d`, { n: Math.round(i.stats.variety) })}</span></button>)}
          <p className="text-lilac">{t('life.wait', { n: cfg.life_wait - (s.week - l.week) })}</p>
        </>
      )}
    </Card>
  );
}

// ---------- Paket dari rumah ----------
const FOOD: Record<string, string> = { kimbap: 'kimbap', stew: 'bowl', onigiri: 'onigiri', curry: 'bowl', dumpling: 'dumpling', noodle: 'bowl', rendang: 'plate', satay: 'skewer', cookie: 'cookie', pie: 'plate', bread: 'bread', soup: 'bowl' };
export function ParcelTab({ s }: HubProps) {
  const { t, money } = useGameT();
  const dispatch = useAct();
  const open = openParcel(s);
  const p = open ?? (s.hub?.parcel?.care ? s.hub.parcel : undefined);
  const i = p && s.idols[p.idol_id];
  const [box, setBox] = useState(false);
  if (!p || !i) return <Empty icon="home">{t('parc.empty')}</Empty>;
  const seen = box || !!p.care;
  const pals = Object.values(s.idols).filter((x) => x.agency_id === s.player_agency_id && ['active', 'trainee'].includes(x.status) && x.id !== i.id).slice(0, 2);
  return (
    <Card className="flex flex-col gap-3">
      <Room bg={p.care === 'home' ? 'linear-gradient(#9BE7FF 0 72%,#8fbf7a 72%)' : 'linear-gradient(#FFE3B8 0 72%,#C98A5E 72%)'} className="h-56">
        <div className="flex items-end gap-3">
          <IdolSprite app={i.appearance} outfit={outfitSprite(i)} anim={p.care ? 'celebrate' : seen ? 'wave' : 'sad'} scale={4} title={i.stage_name} />
          {p.care !== 'home' && <div className="pb-2"><PixelArt id={p.care === 'call' ? 'phone' : seen ? `f_${FOOD[p.food] ?? 'bowl'}` : 'parcel'} label={t(seen ? `food.${p.food}` : 'parc.box')} size={p.care === 'call' ? 56 : 84} /></div>}
          {p.care === 'share' && pals.map((x) => <IdolSprite key={x.id} app={x.appearance} outfit={outfitSprite(x)} anim="celebrate" scale={2.8} title={x.stage_name} />)}
        </div>
      </Room>
      {!seen ? <><p>{t('parc.come', { name: i.stage_name })}</p><button className="px-btn gold" onClick={() => setBox(true)} data-testid="parcel-open">{t('parc.open')}</button></> : (
        <>
          <b className="text-gold">{t(`food.${p.food}`)}</b>
          <p className={say}>{t(`parc.note.${p.note}`)}</p>
          {p.care ? <p className="text-mint">{t(`parc.res.${p.care}`, { name: i.stage_name })}</p> : (
            <>
              <div className="flex flex-wrap gap-2"><Tag tone="ruby">{t('parc.stress', { n: Math.round(i.condition.stress) })}</Tag><Tag tone="gold">{t('parc.mood', { n: Math.round(i.condition.mood) })}</Tag></div>
              {PARCEL_CARES.map((x) => <button key={x} className={`px-btn text-left ${x === 'share' ? '' : 'secondary'}`} disabled={x === 'home' && player(s).money < cfg.home_cost} onClick={() => dispatch({ type: 'parcel_care', care: x })} data-testid={`parcel-${x}`}><b className="block">{t(`parc.${x}`)}</b><span className="block">{t(`parc.${x}.d`, { m: money(cfg.home_cost) })}</span></button>)}
              <p className="text-lilac">{t('life.wait', { n: cfg.life_wait - (s.week - p.week) })}</p>
            </>
          )}
        </>
      )}
    </Card>
  );
}

// ---------- Taruhan ----------
export function BetTab({ s }: HubProps) {
  const { t } = useGameT();
  const dispatch = useAct();
  const open = openBet(s);
  const b = open ?? (s.hub?.bet?.loser ? s.hub.bet : undefined);
  const [guess, setGuess] = useState<string>();
  const [pen, setPen] = useState<(typeof BET_PENALTIES)[number]>('hair');
  const two = b ? [s.idols[b.a], s.idols[b.b]] : [];
  if (!b || !two[0] || !two[1]) return <Empty icon="vote">{t('bet.empty')}</Empty>;
  const duo = two as [Idol, Idol];
  const loser = duo.find((i) => i.id === b.loser);
  const v = { a: duo[0].stage_name, b: duo[1].stage_name };
  return (
    <Card className="flex flex-col gap-3">
      <Room bg="linear-gradient(#5F87A0 0 72%,#C98A5E 72%)" className="h-56">
        <div className="flex w-full items-end justify-around">
          {duo.map((i, k) => <div key={i.id} className="text-center"><IdolSprite app={i.appearance} outfit={outfitSprite(i)} anim={!loser ? (k ? 'wave' : 'idle') : i.id === loser.id ? 'sad' : 'celebrate'} scale={4} title={i.stage_name} /><b className={`px-2 text-[#1b1429] ${k ? 'bg-sky' : 'bg-pink'}`}>{i.stage_name}</b></div>)}
        </div>
        <span className="absolute inset-x-3 top-2 border-4 border-[#1b1429] bg-white p-1 text-center text-lg leading-tight font-bold text-[#1b1429]">{t(`bet.g.${b.game}`)}</span>
      </Room>
      {b.score && loser ? (
        <>
          {duo.map((i, k) => <div key={i.id} className="grid grid-cols-[6rem_1fr_2.5rem] items-center gap-2"><b className="truncate">{i.stage_name}</b><span className="h-5 bg-night"><span className={`block h-full ${k ? 'bg-sky' : 'bg-pink'}`} style={{ width: `${b.score![k]}%` }} /></span><b className="text-right">{b.score![k]}</b></div>)}
          <b className="text-xl text-gold">{t(b.guess === loser.id ? 'bet.wrong' : 'bet.right')}</b>
          <p>{t(`bet.res.${b.penalty}`, { name: loser.stage_name })}</p>
        </>
      ) : (
        <>
          <p>{t('bet.info', v)}</p>
          <b className="text-gold">{t('bet.guess')}</b>
          <div className="grid grid-cols-2 gap-2">{duo.map((i) => <button key={i.id} aria-pressed={guess === i.id} data-testid="bet-guess" className={`min-h-11 truncate p-2 ${pick(guess === i.id)}`} onClick={() => setGuess(i.id)}>{i.stage_name}</button>)}</div>
          <b className="text-gold">{t('bet.pen')}</b>
          {BET_PENALTIES.map((x) => <button key={x} aria-pressed={pen === x} data-testid={`bet-${x}`} className={`p-2 text-left ${pick(pen === x)}`} onClick={() => setPen(x)}><b className="block">{t(`bet.p.${x}`)}</b>{t(`bet.p.${x}.d`)}</button>)}
          <button className="px-btn gold" disabled={!guess} onClick={() => dispatch({ type: 'bet_judge', guess: guess!, penalty: pen })} data-testid="bet-go">{t('bet.go')}</button>
          <p className="text-lilac">{t('life.wait', { n: cfg.life_wait - (s.week - b.week) })}</p>
        </>
      )}
    </Card>
  );
}

// ---------- Camilan ----------
/** Bungkus camilan: pola, dua warna, simbol, dan wajah bintangnya. */
function SnackPack({ look, flavor, face, group, size = 150 }: { look: SnackDesign['look']; flavor: string; face?: Idol; group: string; size?: number }) {
  const { t } = useGameT();
  return (
    <div className="flex shrink-0 flex-col" style={{ width: size }} data-testid="snack-pack">
      <div style={{ height: 8, background: '#C0C0C8', borderTop: '4px dashed #1b1429' }} />
      <div className="flex flex-col items-center gap-1 border-x-4 border-[#1b1429] px-1 py-2" style={eraCss(look, 28)}>
        <b className="w-full truncate bg-[#1b1429] px-1 text-center text-white" style={{ fontSize: Math.max(14, size / 9) }}>{group}</b>
        <div className="border-4 border-white bg-white">{face ? <Portrait app={face.appearance} outfit={outfitSprite(face, 'stage')} scale={size > 120 ? 3 : 2} bg={hubData().flavors.find((f) => f.id === flavor)?.color ?? '#fff'} title={face.stage_name} /> : <EraSymbol id={look.symbol} size={48} />}</div>
        <span className="flex w-full items-center justify-center gap-1 bg-white px-1 text-center leading-tight font-bold text-[#1b1429]" style={{ fontSize: Math.max(14, size / 10) }}>{size > 120 && <EraSymbol id={look.symbol} size={18} />}{t(`snk.f.${flavor}`)}</span>
      </div>
      <div style={{ height: 8, background: '#C0C0C8', borderBottom: '4px dashed #1b1429' }} />
    </div>
  );
}
export function SnackTab({ s }: HubProps) {
  const { t, money, num } = useGameT();
  const gs = myActive(s);
  const [gid, setGid] = useState(gs[0]?.id);
  const g = gs.find((x) => x.id === gid) ?? gs[0];
  const live = liveSnack(s);
  const list = (s.hub?.snacks ?? []).filter((x) => x !== live);
  const wait = snackWait(s);
  return (
    <div className="flex flex-col gap-3">
      {live ? (
        <Card className="flex flex-col gap-3">
          <Room bg="repeating-linear-gradient(0deg,#FFF4E0 0 60px,#8A5A3B 60px 68px)" className="h-64"><SnackPack look={live.look} flavor={live.flavor} face={s.idols[live.face]} group={live.group} /></Room>
          <b className="text-gold">{t('snk.live', { group: live.group, n: cfg.snack_weeks - live.weeks.length })}</b>
          {live.weeks.length ? <p className={live.grade === 'hit' ? 'text-mint' : live.grade === 'ok' ? '' : 'text-pink'}>{t(`snk.g.${live.grade}`)}</p> : <p className="text-lilac">{t('snk.soon')}</p>}
          {live.weeks.map((w, k) => <p key={k} className="bg-night/60 p-1">{t('snk.week', { k: k + 1, n: num(w.sold), m: money(w.profit) })}</p>)}
        </Card>
      ) : !g ? <Empty icon="gift">{t('brand.noGroup')}</Empty> : wait > 0 ? <Empty icon="gift">{t('snk.wait', { n: wait })}</Empty> : <>{gs.length > 1 && <GroupChips groups={gs} value={g.id} onPick={setGid} />}<SnackMaker key={g.id} s={s} g={g} /></>}
      {list.length > 0 && (
        <Card className="flex flex-col gap-2">
          <b className="text-gold">{t('snk.shelf')}</b>
          <div className="flex gap-3 overflow-x-auto pb-2">{list.map((x) => { const net = x.weeks.reduce((n, w) => n + w.profit, 0) - x.cost; return <div key={x.start} className="flex shrink-0 flex-col items-center"><SnackPack look={x.look} flavor={x.flavor} face={s.idols[x.face]} group={x.group} size={104} /><b className={net >= 0 ? 'text-mint' : 'text-pink'}>{net >= 0 ? '+' : ''}{money(net)}</b></div>; })}</div>
        </Card>
      )}
    </div>
  );
}
function SnackMaker({ s, g }: HubProps & { g: Group }) {
  const { t, money } = useGameT();
  const dispatch = useAct();
  const d = hubData();
  const crew = members(s, g);
  const [flavor, setFlavor] = useState(d.flavors[0]!.id);
  const [colors, setColors] = useState<[string, string]>(g.era?.colors ?? ['#FF6FA8', '#F4E3C1']);
  const [pattern, setPattern] = useState(g.era?.pattern ?? d.patterns[1]!.id);
  const [symbol, setSymbol] = useState(g.era?.symbol ?? 'star');
  const [face, setFace] = useState(crew[0]?.id ?? '');
  const design: SnackDesign = { flavor, look: { pattern, colors, symbol }, face };
  const q = snackGuess(s, g, design);
  const cost = snackCost(g);
  return (
    <Card className="flex flex-col gap-3">
      <Room bg="linear-gradient(#FFE3EE 0 76%,#D98CAF 76%)" className="h-64"><SnackPack look={design.look} flavor={flavor} face={crew.find((i) => i.id === face)} group={g.name} /></Room>
      <b className="text-gold">{t('snk.flavor')}</b>
      <div className="grid grid-cols-2 gap-2">{d.flavors.map((f) => <button key={f.id} aria-pressed={flavor === f.id} data-testid={`snack-${f.id}`} className={`flex min-h-11 items-center gap-2 p-1 text-left leading-tight ${pick(flavor === f.id)}`} onClick={() => setFlavor(f.id)}><span className="h-6 w-6 shrink-0 border-2 border-white" style={{ background: f.color }} />{t(`snk.f.${f.id}`)}</button>)}</div>
      {([0, 1] as const).map((k) => <div key={k} className="flex flex-col gap-1"><b className="text-gold">{t(`snk.c${k + 1}`)}</b><div className="grid grid-cols-8 gap-1">{d.box_colors.map((c) => <button key={c} aria-pressed={colors[k] === c} aria-label={`${t(`snk.c${k + 1}`)} ${c}`} className={`h-11 border-4 ${colors[k] === c ? 'border-gold' : 'border-night'}`} style={{ background: c }} onClick={() => setColors(k ? [colors[0], c] : [c, colors[1]])} />)}</div></div>)}
      <b className="text-gold">{t('snk.pattern')}</b>
      <div className="grid grid-cols-4 gap-1">{d.patterns.map((p) => <button key={p.id} aria-pressed={pattern === p.id} aria-label={t(`era.p.${p.id}`)} className={`h-11 border-4 ${pattern === p.id ? 'border-gold' : 'border-night'}`} style={eraCss({ pattern: p.id, colors })} onClick={() => setPattern(p.id)} />)}</div>
      <b className="text-gold">{t('snk.symbol')}</b>
      <div className="grid grid-cols-8 gap-1">{d.era_symbols.map((x) => <button key={x} aria-pressed={symbol === x} aria-label={t(`era.s.${x}`)} className={`flex h-11 items-center justify-center border-4 bg-white ${symbol === x ? 'border-gold' : 'border-night'}`} onClick={() => setSymbol(x)}><EraSymbol id={x} size={22} /></button>)}</div>
      <b className="text-gold">{t('snk.face')}</b>
      <IdolPick idols={crew} value={face} onPick={setFace} sub={(i) => t(q.weird ? 'snk.funny' : 'snk.charm', { n: Math.round(q.weird ? i.stats.variety : i.stats.charisma) })} testid="snack-face" />
      <Tag tone={q.weird ? 'pink' : q.value >= 70 ? 'mint' : 'gold'}>{t(q.weird ? 'snk.gamble' : 'snk.guess', { n: q.value })}</Tag>
      <p className="text-lilac">{t(q.weird ? 'snk.weird' : 'snk.safe')}</p>
      {q.tips.map((x) => <p key={x} className="text-pink">{t(`snk.tip.${x}`, { c: eraConcept(s, g) })}</p>)}
      <button className="px-btn gold" disabled={!face || player(s).money < cost} onClick={() => dispatch({ type: 'snack_sell', group_id: g.id, design })} data-testid="snack-sell">{t('snk.sell', { m: money(cost) })}</button>
      <p className="text-lilac">{t('snk.info', { n: cfg.snack_weeks })}</p>
    </Card>
  );
}
