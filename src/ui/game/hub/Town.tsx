'use client';
// Dunia Idol, bagian kehidupan: bagaimana jika, kapsul waktu, radio, kota, hantu studio, kedai, kelas anak.
import { useState } from 'react';
import { balance, calendar } from '@/engine';
import { members } from '@/engine/group';
import { myActive } from '@/engine/hub';
import { isAvailable } from '@/engine/idol';
import { outfitSprite } from '@/engine/style';
import { seasonOf } from '@/engine/studio';
import { DINER_SHARES, GHOST_CHAPTERS, KIDS_MAX, LANDMARK_KINDS, landmarks, pendingCall, RADIO_STYLES, whatIfChoices, type Landmark } from '@/engine/town';
import { useGame } from '@/game/store';
import { Logo } from '../assets';
import { Bar, Card, IdolSprite, Portrait, PxIcon, Tag, useGameT } from '../kit';
import { SeasonFx } from '../SeasonFx';
import { Empty, IdolPick, PixelArt, PosterArt, Room, TreeArt, type HubProps } from './art';
import { LEAF } from './Create';

const cfg = balance.hub;
const useAct = () => useGame((x) => x.dispatch);
const crew = (s: HubProps['s']) => [...new Map(myActive(s).flatMap((g) => members(s, g)).filter(isAvailable).map((i) => [i.id, i])).values()];
const NIGHT = 'linear-gradient(#1a1440,#46306f 74%,#2a1f40 74%)';

// ---------- Bagaimana jika ----------
export function WhatifTab({ s }: HubProps) {
  const { t, num } = useGameT();
  const dispatch = useAct();
  const w = s.hub?.whatif;
  const used = w?.year === calendar(s.week).year;
  const list = whatIfChoices(s);
  const cast = (w?.cast ?? []).flatMap((id) => (s.idols[id] ? [s.idols[id]!] : []));
  return (
    <div className="flex flex-col gap-3">
      {w && (
        <Card className="flex flex-col gap-2">
          <b className="text-xl text-gold">{t(`wif.k.${w.kind}`, { name: w.name, other: w.other })}</b>
          <Room bg={w.better ? 'linear-gradient(#FF9FB8,#7A5FA3 74%,#4a3a63 74%)' : 'linear-gradient(#4B4B5E,#7E7E94 74%,#2a2a38 74%)'}>
            <div className="flex" style={{ filter: 'sepia(.5) saturate(.8)' }}>{cast.map((i) => <IdolSprite key={i.id} app={i.appearance} outfit={outfitSprite(i, 'stage')} anim={w.better ? 'celebrate' : 'sad'} scale={2.4} title={i.stage_name} />)}</div>
            <span className="absolute top-2 left-2 bg-night/80 px-2">{t('wif.other')}</span>
          </Room>
          <p>{t(`wif.${w.kind}.${w.better ? 'b' : 'w'}${w.outcome}`, { name: w.name, other: w.other })}</p>
          <div className="grid grid-cols-2 gap-2 text-center">{([['wif.real', w.real], ['wif.alt', w.alt]] as const).map(([k, n]) => <div key={k} className="bg-night/60 p-2"><span className="text-lilac">{t(k)}</span><b className="block text-2xl text-gold">{num(n)}</b><span>{t(`wif.u.${w.kind}`)}</span></div>)}</div>
          <p className="text-mint">{t(w.better ? 'wif.gainB' : 'wif.gainW')}</p>
        </Card>
      )}
      {used ? <Empty icon="calendar">{t('wif.used')}</Empty> : !list.length ? <Empty icon="info">{t('wif.none')}</Empty> : (
        <Card className="flex flex-col gap-2"><p>{t('wif.info')}</p>{list.slice(0, 12).map((c) => <button key={c.kind + c.ref} className="px-btn secondary text-left" onClick={() => dispatch({ type: 'what_if', kind: c.kind, ref: c.ref })} data-testid="whatif-go">{t(`wif.q.${c.kind}`, { name: c.name })}</button>)}</Card>
      )}
    </div>
  );
}

// ---------- Kapsul waktu ----------
export function CapsuleTab({ s }: HubProps) {
  const { t } = useGameT();
  const dispatch = useAct();
  const [note, setNote] = useState<Record<string, string>>({});
  const list = s.hub?.capsules ?? [];
  if (!list.length) return <Empty icon="clock">{t('cap.empty')}</Empty>;
  return (
    <div className="flex flex-col gap-3">
      {[...list].reverse().map((c) => {
        const left = c.open - s.week;
        return (
          <Card key={c.group_id} className="flex flex-col gap-2">
            <b className="text-xl text-gold">{t('cap.title', { group: c.group })}</b>
            {!c.opened ? (
              <>
                <Room bg="linear-gradient(#9BE7FF,#FFD8B8 62%,#8A5A3A 62%)" className="h-40">{c.msgs.slice(0, 2).map((m) => <IdolSprite key={m.idol_id} app={m.a} outfit={s.idols[m.idol_id] ? outfitSprite(s.idols[m.idol_id]!) : null} scale={2} title={m.n} />)}<div className="pb-2"><PixelArt id="capsule" label={t('hub.t.capsule')} size={92} /></div>{c.msgs.slice(2, 4).map((m) => <IdolSprite key={m.idol_id} app={m.a} outfit={s.idols[m.idol_id] ? outfitSprite(s.idols[m.idol_id]!) : null} scale={2} title={m.n} />)}</Room>
                {left > 0 ? (
                  <>
                    <p>{t('cap.wait', { n: left, m: c.msgs.length })}</p>
                    <label className="flex flex-col gap-1"><span className="text-lilac">{t('cap.note')}</span><input className="px-input w-full" maxLength={80} value={note[c.group_id] ?? c.note ?? ''} onChange={(e) => setNote({ ...note, [c.group_id]: e.target.value })} data-testid="capsule-note" /></label>
                    <button className="px-btn secondary" disabled={(note[c.group_id] ?? c.note ?? '') === (c.note ?? '')} onClick={() => dispatch({ type: 'capsule_note', group_id: c.group_id, note: note[c.group_id] ?? '' })}>{t('cap.save')}</button>
                  </>
                ) : <button className="px-btn gold" onClick={() => dispatch({ type: 'capsule_open', group_id: c.group_id })} data-testid="capsule-open">{t('cap.open')}</button>}
              </>
            ) : (
              <>
                {c.msgs.map((m) => (
                  <div key={m.idol_id} className="flex items-center gap-2 bg-night/60 p-2"><Portrait app={m.a} outfit={s.idols[m.idol_id] ? outfitSprite(s.idols[m.idol_id]!) : null} scale={2} title={m.n} /><div className="min-w-0 flex-1"><b>{m.n}</b><p>“{t(`cap.m.${m.k}`)}”</p><p className={m.ok ? 'text-mint' : 'text-pink'}>{t(`cap.${m.ok ? 'y' : 'n'}.${m.k}`)}</p></div></div>
                ))}
                {c.note && <p className="border-l-4 border-gold bg-night/60 p-2">{t('cap.you')}: “{c.note}”</p>}
              </>
            )}
          </Card>
        );
      })}
    </div>
  );
}

// ---------- Radio tengah malam ----------
export function RadioTab({ s }: HubProps) {
  const { t } = useGameT();
  const dispatch = useAct();
  const [host, setHost] = useState<string>();
  const call = pendingCall(s);
  const idols = crew(s);
  const h = idols.find((i) => i.id === host);
  const past = (s.hub?.radio?.calls ?? []).filter((c) => c.choice !== undefined);
  return (
    <div className="flex flex-col gap-3">
      <Room bg="linear-gradient(#141030,#3a2a6b 70%,#241a3d 70%)" className="h-52 px-dark">
        <span className="absolute top-3 right-4 h-8 w-8 rounded-full bg-[#FFE9A8]" />
        {h ? <IdolSprite app={h.appearance} outfit={outfitSprite(h)} anim={call ? 'idle' : 'wave'} scale={4} title={h.stage_name} /> : <div className="pb-6"><PxIcon name="radio" scale={6} /></div>}
        <div className="absolute bottom-0 left-1/2 ml-8"><PixelArt id="mic" label="" size={56} /></div>
        <b className="absolute top-3 left-3 bg-ruby px-2 text-snow">{t('rad.on')}</b>
      </Room>
      {!call ? <Empty icon="radio">{t('rad.quiet')}</Empty> : (
        <Card className="flex flex-col gap-2">
          <p className="border-l-4 border-gold bg-night/60 p-2">☎ {t(`rad.${call.id}.q`)}</p>
          <b className="text-gold">{t('rad.host')}</b>
          <IdolPick idols={idols.slice(0, 30)} value={host} onPick={setHost} testid="radio-host" sub={(i) => { const b = [...RADIO_STYLES].sort((a, z) => i.stats[z.stat] - i.stats[a.stat])[0]!; return t(`rad.s.${b.id}`); }} />
          {RADIO_STYLES.map((x, n) => <button key={x.id} className="px-btn secondary text-left" disabled={!h} onClick={() => dispatch({ type: 'radio_answer', idol_id: host!, choice: n })} data-testid="radio-answer"><span className="text-gold">{t(`rad.s.${x.id}`)}:</span> {t(`rad.${call.id}.a${n + 1}`)}</button>)}
        </Card>
      )}
      {past.map((c) => (
        <Card key={`${c.id}${c.week}`} className="flex flex-col gap-1">
          <p className="text-lilac">☎ {t(`rad.${c.id}.q`)}</p>
          <p><b>{s.idols[c.host ?? '']?.stage_name ?? '-'}:</b> {t(`rad.${c.id}.a${c.choice! + 1}`)}</p>
          {s.week >= c.follow ? <p className={c.ok ? 'text-mint' : 'text-pink'}>{t('rad.later')} {t(`rad.${c.id}.${c.ok ? 'y' : 'n'}`)}</p> : <p className="text-lilac">{t('rad.waiting', { n: c.follow - s.week })}</p>}
        </Card>
      ))}
    </div>
  );
}

// ---------- Kota yang mengingat ----------
function Spot({ s, m }: HubProps & { m: Landmark }) {
  const g = s.groups[m.group_id ?? ''];
  const ms = g ? members(s, g).slice(0, 4) : [];
  const row = (scale: number) => ms.map((i) => <IdolSprite key={i.id} app={i.appearance} outfit={outfitSprite(i, 'stage')} scale={scale} title={i.stage_name} />);
  switch (m.kind) {
    case 'poster': return g && s.hub?.posters?.[g.id] ? <PosterArt s={s} g={g} p={s.hub.posters[g.id]!} w={112} /> : null;
    case 'mural': return <div className="flex h-36 w-44 flex-col items-center justify-end border-4 border-[#8A5A3A]" style={{ background: `repeating-linear-gradient(0deg, rgba(0,0,0,.12) 0 3px, transparent 3px 14px), linear-gradient(${g?.official_colors[0]}, #7A5FA3)` }}><b className="text-snow">{g?.name}</b><div className="flex">{row(1.5)}</div></div>;
    case 'billboard': return <div className="flex flex-col items-center"><div className="flex h-24 w-44 items-end justify-center overflow-hidden border-4 border-[#1b1429]" style={{ background: `linear-gradient(#1b1429, ${g?.official_colors[0]})` }}>{row(1.5)}</div><div className="flex w-28 justify-between"><i className="h-20 w-2 bg-[#4B4B5E]" /><i className="h-20 w-2 bg-[#4B4B5E]" /></div></div>;
    case 'statue': return <PixelArt id="statue" label="" size={100} />;
    case 'bench': return <PixelArt id="bench" label="" size={96} />;
    case 'street': return <PixelArt id="sign" label="" size={88} />;
    case 'cafe': return <PixelArt id="shop" label="" size={140} />;
  }
}
export function TownTab({ s }: HubProps) {
  const { t, num } = useGameT();
  const list = landmarks(s);
  const [pick, setPick] = useState(0);
  const now = seasonOf(s.week);
  const m = list[pick];
  const vars = (x: Landmark) => ({ ...x.vars, ...(typeof x.vars.n === 'number' ? { n: num(x.vars.n) } : {}), ...(typeof x.vars.venue === 'string' ? { venue: t(`venue.${x.vars.venue}`) } : {}) });
  const got = new Set(list.map((x) => x.kind));
  return (
    <div className="flex flex-col gap-3">
      <div className="relative border-4 border-night">
        <div className="overflow-x-auto" data-testid="town-street">
          <div className="relative flex h-72 w-max min-w-full items-end gap-5 px-4 pb-6" style={{ background: 'linear-gradient(#5B8FD8,#FFD8B8 68%,#B7A9C9 68% 72%,#6B6480 72% 88%,#4B4560 88%)' }}>
            {!list.length && <><TreeArt color={LEAF[now]} size={90} /><p className="max-w-52 self-center bg-night/85 p-3">{t('twn.empty')}</p><TreeArt color={LEAF[now]} size={70} /></>}
            {list.map((x, n) => <div key={n} className="flex shrink-0 items-end gap-5"><button onClick={() => setPick(n)} aria-label={t(`twn.${x.kind}`, vars(x))} aria-pressed={pick === n} data-testid="town-spot" className={`flex min-h-11 min-w-11 items-end border-b-4 ${pick === n ? 'border-gold' : 'border-transparent'}`}><Spot s={s} m={x} /></button>{n % 2 === 0 && <TreeArt color={LEAF[now]} size={66} />}</div>)}
          </div>
        </div>
        <SeasonFx week={s.week} />
      </div>
      {m && <Card className="flex items-start gap-2 border-gold">{s.groups[m.group_id ?? ''] && <Logo name={s.groups[m.group_id!]!.name} color={s.groups[m.group_id!]!.official_colors[0]!} style={s.groups[m.group_id!]!.logo_style} scale={1} />}<p className="min-w-0 flex-1">{t(`twn.${m.kind}`, vars(m))}</p></Card>}
      <Card className="flex flex-col gap-1"><b className="text-gold">{t('twn.how', { n: got.size, max: LANDMARK_KINDS.length })}</b>{LANDMARK_KINDS.map((k) => <p key={k} className={got.has(k) ? 'text-mint' : 'text-lilac'}>{got.has(k) ? '✓' : '○'} {t(`twn.h.${k}`)}</p>)}</Card>
    </div>
  );
}

// ---------- Hantu studio ----------
export function GhostTab({ s }: HubProps) {
  const { t } = useGameT();
  const dispatch = useAct();
  const h = s.hub?.ghost ?? { chapter: 0, next: 0 };
  const run = 'run' in h ? h.run : undefined;
  const step = run?.steps[run.step];
  const who = s.idols[run?.idol_id ?? ''];
  const wait = Math.max(0, h.next - s.week);
  const done = h.chapter >= GHOST_CHAPTERS;
  return (
    <div className="flex flex-col gap-3">
      <Room bg="linear-gradient(#0E0A16,#2a2050 72%,#1a1430 72%)" className="h-52 px-dark">
        {who && <IdolSprite app={who.appearance} outfit={outfitSprite(who)} scale={3} title={who.stage_name} />}
        <div className="px-shine ml-6 pb-8" style={{ opacity: run ? 0.25 + run.right * 0.3 : 0.35 + h.chapter * 0.13 }}><PixelArt id="ghost" label={t('hub.t.ghost')} size={88} /></div>
        <b className="absolute top-3 left-3 bg-night/80 px-2">{t('gst.chapter', { n: h.chapter, max: GHOST_CHAPTERS })}</b>
      </Room>
      {step && run ? (
        <Card className="flex flex-col gap-2">
          <b className="text-gold">{t('gst.step', { n: run.step + 1, r: run.right })}</b>
          <p className="border-l-4 border-gold bg-night/60 p-2">{t(`gst.k.${step.clue}`)}</p>
          {step.options.map((o) => <button key={o} className="px-btn secondary" onClick={() => dispatch({ type: 'ghost_step', room: o })} data-testid="ghost-room">{t(`gst.r.${o}`)}</button>)}
        </Card>
      ) : (
        <>
          {'last' in h && h.last && <Card><b className={h.last.won ? 'text-mint' : 'text-pink'}>{t(h.last.won ? 'gst.won' : 'gst.lost', { n: h.last.right })}</b></Card>}
          {done ? <Empty icon="music">{t('gst.end')}</Empty> : wait ? <Empty icon="calendar">{t('gst.wait', { n: wait })}</Empty> : crew(s).length ? (
            <Card className="flex flex-col gap-2"><p>{t('gst.info')}</p><b className="text-gold">{t('gst.who')}</b><IdolPick idols={crew(s).slice(0, 30)} onPick={(id) => dispatch({ type: 'ghost_start', idol_id: id })} testid="ghost-who" sub={(i) => t('live.stamina', { n: Math.round(i.condition.stamina) })} /></Card>
          ) : <Empty icon="user">{t('hub.needGroup')}</Empty>}
        </>
      )}
      {Array.from({ length: h.chapter }, (_, n) => h.chapter - n).map((n) => <Card key={n}><b className="text-gold">{t('gst.part', { n })}</b><p>{t(`gst.c${n}`)}</p></Card>)}
    </div>
  );
}

// ---------- Kedai tengah malam ----------
/** Wajah CEO tetap sama tiap kali bertemu: diturunkan dari id agensinya. */
const boss = (s: HubProps['s'], id: string) => Object.values(s.idols).find((i) => i.agency_id === id);
export function DinerTab({ s }: HubProps) {
  const { t, money } = useGameT();
  const dispatch = useAct();
  const d = s.hub?.diner;
  const [pick, setPick] = useState<string>();
  const guests = (d?.guests ?? []).flatMap((id) => (s.agencies[id] ? [s.agencies[id]!] : []));
  const a = guests.find((x) => x.id === pick);
  return (
    <div className="flex flex-col gap-3">
      <Room bg={NIGHT} className="h-52 px-dark">
        {[8, 42, 76].map((x) => <span key={x} className="absolute top-0" style={{ left: `${x}%` }}><PixelArt id="lantern" label="" size={44} /></span>)}
        <div className="absolute inset-x-0 bottom-9 flex justify-center gap-3">{guests.map((x) => { const i = boss(s, x.id); return i && <button key={x.id} onClick={() => setPick(x.id)} aria-label={x.name} aria-pressed={pick === x.id} data-testid="diner-guest" className={pick === x.id ? '' : 'opacity-80'}><IdolSprite app={{ ...i.appearance, hairColor: '#4B4B5E' }} outfit={null} anim={pick === x.id ? 'wave' : 'idle'} scale={2.5} title={x.name} /></button>; })}</div>
        <div className="relative"><PixelArt id="table" label="" size={300} /></div>
      </Room>
      {!guests.length ? <Empty icon="calendar">{t('dnr.closed', { n: Math.max(1, (d?.next ?? s.week) - s.week) })}</Empty> : (
        <Card className="flex flex-col gap-2">
          <p>{t('dnr.info', { m: money(cfg.diner_cost) })}</p>
          {guests.map((x) => <button key={x.id} aria-pressed={pick === x.id} onClick={() => setPick(x.id)} className={`flex min-h-11 items-center justify-between gap-2 border-4 p-2 text-left ${pick === x.id ? 'border-gold bg-violet' : 'border-violet bg-night/70'}`}><b className="min-w-0 truncate">{t('dnr.ceo', { agency: x.name })}</b><Tag tone={x.relation > 15 ? 'mint' : x.relation < -15 ? 'ruby' : 'violet'}>{t(x.relation > 15 ? 'dnr.warm' : x.relation < -15 ? 'dnr.cold' : 'dnr.plain')}</Tag></button>)}
          {a && DINER_SHARES.map((x) => <button key={x} className="px-btn text-left" onClick={() => dispatch({ type: 'diner_talk', agency_id: a.id, share: x })} data-testid={`diner-${x}`}><b className="block">{t(`dnr.s.${x}`)}</b><span className="text-base font-normal">{t(`dnr.e.${x}`)}</span></button>)}
        </Card>
      )}
      {(d?.gossip ?? []).map((g) => (
        <Card key={`${g.agency_id}${g.week}`} className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2"><b className="min-w-0 truncate text-gold">{t('dnr.ceo', { agency: s.agencies[g.agency_id]?.name ?? '?' })}</b>{s.week >= g.week + 4 ? <Tag tone={g.truth ? 'mint' : 'ruby'}>{t(g.truth ? 'dnr.true' : 'dnr.false')}</Tag> : <Tag>{t('dnr.unsure')}</Tag>}</div>
          <p>“{t(`dnr.g.${g.kind}`, { ...g.vars, ...(typeof g.vars.stat === 'string' ? { stat: t(`stat.${g.vars.stat}`) } : {}), week: g.week })}”</p>
          {g.caught && <p className="text-pink">{t('dnr.caught')}</p>}
        </Card>
      ))}
    </div>
  );
}

// ---------- Kelas bintang kecil ----------
export function KidsTab({ s }: HubProps) {
  const { t, money } = useGameT();
  const dispatch = useAct();
  const k = s.hub?.kids;
  const teacher = s.idols[k?.teacher ?? ''];
  return (
    <div className="flex flex-col gap-3">
      <Room bg="linear-gradient(#FFE9C7,#FFD0E2 72%,#C98F5A 72%)" className="h-48">
        <span className="absolute top-2 left-3 border-4 border-[#8A5A3A] bg-[#2F6B4F] px-3 py-1 text-snow">♪ {t('kid.board')}</span>
        {teacher && <IdolSprite app={teacher.appearance} outfit={outfitSprite(teacher)} anim="dance-2" scale={3} title={teacher.stage_name} />}
        {(k?.list ?? []).map((c, n) => <IdolSprite key={c.id} app={{ ...c.a, height: 0 }} outfit={null} anim={teacher ? 'dance-2' : n % 2 ? 'idle' : 'wave'} scale={1.8} title={c.n} />)}
      </Room>
      {!k ? <Card className="flex flex-col gap-2"><p>{t('kid.info')}</p><button className="px-btn" onClick={() => dispatch({ type: 'kids_open' })} data-testid="kids-open">{t('kid.open', { m: money(cfg.kids_cost) })}</button></Card> : (
        <>
          <Card className="flex flex-col gap-2"><b className="text-gold">{t('kid.list', { n: k.list.length, max: KIDS_MAX })}</b>
            {k.list.map((c) => <div key={c.id} className="flex items-center gap-2 bg-night/60 p-2"><Portrait app={c.a} outfit={null} scale={1.5} title={c.n} /><div className="min-w-0 flex-1"><b>{c.n}</b> <span className="text-lilac">{t('kid.row', { a: c.age, n: Math.max(1, c.grad - s.week) })}</span><Bar label={t('kid.skill')} value={Math.round(c.skill)} color="bg-mint" /></div></div>)}
          </Card>
          <Card className="flex flex-col gap-2"><b className="text-gold">{t('kid.teacher')}</b><p>{t('kid.teacherInfo')}</p><IdolPick idols={crew(s).slice(0, 30)} value={k.teacher} onPick={(id) => dispatch({ type: 'kids_teacher', idol_id: k.teacher === id ? null : id })} testid="kids-teacher" sub={(i) => t('live.stamina', { n: Math.round(i.condition.stamina) })} /></Card>
          {k.grads.length > 0 && <Card><b className="text-gold">{t('kid.grads')}</b><p>{k.grads.join(', ')}</p></Card>}
        </>
      )}
    </div>
  );
}
