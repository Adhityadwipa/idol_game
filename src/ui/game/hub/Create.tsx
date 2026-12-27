'use client';
// Dunia Idol, bagian karya: lagu berlapis, poster, musikal, tukar lagu, lagu tertidur, sayembara kostum, lagu musiman, kartu foto.
import { useEffect, useState } from 'react';
import { outfits } from '@/data/catalog';
import { balance } from '@/engine';
import { POSTER_LAYOUTS, POSTER_LOOKS, POSTER_TAGS, TUNE_PATTERNS, TUNE_ROWS, TUNE_STEPS, tuneBonus, tuneOf, tuneScore, type Poster, type Tune } from '@/engine/craft';
import { members } from '@/engine/group';
import { myActive } from '@/engine/hub';
import { againstType, cardCode, cardKey, CARD_PACKS, castPool, coverRivals, hitOf, packsLeft, posterConcept, ROLES, roleFit, SEASONS, seasonKey, seasonOf, seasonSongs, tuneTargets, waitFor, type Role } from '@/engine/studio';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { useSettings } from '../../settings';
import { playTune } from '../../tune';
import { AlbumCover } from '../assets';
import { Bar, Card, IdolSprite, Tag, useGameT } from '../kit';
import { PerformanceView } from '../PerformanceView';
import { SeasonFx } from '../SeasonFx';
import { CardArt, Empty, GroupChips, IdolPick, PixelArt, PosterArt, Room, spriteById, TreeArt, type HubProps } from './art';

const cfg = balance.hub;
const useAct = () => useGame((x) => x.dispatch);
const LAYERS = ['drum', 'bass', 'chord'] as const;

// ---------- Studio lapis lagu ----------
export function SongTab({ s }: HubProps) {
  const { t } = useGameT();
  const list = tuneTargets(s);
  const [id, setId] = useState(list[0]?.id);
  const cur = list.find((x) => x.id === id) ?? list[0];
  if (!cur) return <Empty icon="music">{t('sng.empty')}</Empty>;
  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1"><b className="text-gold">{t('sng.pick')}</b>
        <select className="px-input w-full" value={cur.id} onChange={(e) => setId(e.target.value)} data-testid="song-pick">{list.map((x) => <option key={x.id} value={x.id}>{x.live ? '★ ' : ''}{x.title} · {x.group}</option>)}</select>
      </label>
      <Mixer key={cur.id} s={s} cur={cur} />
    </div>
  );
}
function Mixer({ s, cur }: HubProps & { cur: ReturnType<typeof tuneTargets>[number] }) {
  const { t } = useGameT();
  const dispatch = useAct();
  const volume = useSettings((x) => x.sfx);
  const [tune, setTune] = useState<Tune>(() => tuneOf({ tune: cur.tune, cover_seed: cur.seed, genre: cur.genre as never }));
  const [on, setOn] = useState(false);
  const [beat, setBeat] = useState(-1);
  useEffect(() => (on ? playTune(tune, volume, setBeat) : undefined), [on, tune, volume]);
  const { score, tips } = tuneScore(tune, cur.genre);
  const g = Object.values(s.groups).find((x) => x.name === cur.group && x.agency_id === s.player_agency_id);
  const saved = JSON.stringify(cur.tune) === JSON.stringify(tune);
  const note = (step: number, row: number) => setTune({ ...tune, notes: tune.notes.map((n, k) => (k === step ? (n === row ? -1 : row) : n)) });
  return (
    <>
      <Room bg="linear-gradient(#3a2a6b,#7A5FA3 70%,#2a1f40 70%)" className="h-36 px-dark">
        {g && members(s, g).slice(0, 6).map((m, n) => <IdolSprite key={m.id} app={m.appearance} outfit={outfitSprite(m)} anim={on ? 'dance-2' : n % 2 ? 'idle' : 'wave'} scale={2} title={m.stage_name} />)}
        <span className="absolute top-2 left-2"><PixelArt id="cassette" label="" size={48} /></span>
      </Room>
      <div className="grid grid-cols-3 gap-2">
        <button className={`px-btn ${on ? 'secondary' : ''}`} onClick={() => { setOn(!on); setBeat(-1); }} data-testid="song-play">{on ? `■ ${t('sng.stop')}` : `▶ ${t('sng.play')}`}</button>
        <button className="px-btn secondary" onClick={() => { let n = Math.floor(Math.random() * 6) + 1; setTune({ ...tune, notes: tune.notes.map(() => (n = Math.max(0, Math.min(TUNE_ROWS - 1, n + Math.floor(Math.random() * 5) - 2)))) }); }}>{t('sng.random')}</button>
        <button className="px-btn gold" disabled={saved} onClick={() => dispatch({ type: 'save_tune', target: cur.id, tune })} data-testid="song-save">{saved ? t('sng.saved') : t('sng.save')}</button>
      </div>
      {volume <= 0 && <p className="text-pink">{t('sng.mute')}</p>}
      <Card className="flex flex-col gap-2">
        {LAYERS.map((k) => (
          <div key={k} className="grid grid-cols-[4.5rem_1fr] items-center gap-2">
            <b>{t(`sng.l.${k}`)}</b>
            <div className="grid grid-cols-5 gap-1">
              {Array.from({ length: TUNE_PATTERNS + 1 }, (_, n) => <button key={n} aria-pressed={tune[k] === n} aria-label={`${t(`sng.l.${k}`)} ${n || t('sng.off')}`} className={`min-h-11 border-4 font-bold ${tune[k] === n ? 'border-gold bg-violet' : 'border-violet bg-night/70 text-lilac'}`} onClick={() => setTune({ ...tune, [k]: n })}>{n || '✕'}</button>)}
            </div>
          </div>
        ))}
        <div className="grid grid-cols-[4.5rem_1fr] items-center gap-2">
          <b>{t('sng.tempo')}</b>
          <div className="grid grid-cols-3 gap-1">{[0, 1, 2].map((n) => <button key={n} aria-pressed={tune.tempo === n} className={`min-h-11 border-4 ${tune.tempo === n ? 'border-gold bg-violet' : 'border-violet bg-night/70 text-lilac'}`} onClick={() => setTune({ ...tune, tempo: n })}>{t(`sng.t.${n}`)}</button>)}</div>
        </div>
      </Card>
      <Card className="flex flex-col gap-2">
        <b className="text-gold">{t('sng.melody')}</b>
        <div className="grid grid-cols-8 gap-0.5" data-testid="song-grid">
          {Array.from({ length: TUNE_ROWS }, (_, r) => TUNE_ROWS - 1 - r).flatMap((row) => Array.from({ length: TUNE_STEPS }, (_, step) => (
            <button key={`${row}-${step}`} aria-label={t('sng.cell', { a: step + 1, b: row + 1 })} aria-pressed={tune.notes[step] === row} onClick={() => note(step, row)} className="h-11" style={{ background: tune.notes[step] === row ? (beat === step ? '#FFFFFF' : '#FFC857') : beat === step ? '#7A5FA3' : step % 2 ? '#2a1f40' : '#35284f' }} />
          )))}
        </div>
      </Card>
      <Card className="flex flex-col gap-2">
        <Bar label={t('sng.score')} value={score} color="bg-gold" />
        {cur.live ? <p className="text-mint">{t('sng.bonus', { n: tuneBonus(tune, cur.genre).toFixed(1) })}</p> : <p className="text-lilac">{t('sng.old')}</p>}
        {tips.map((x) => <p key={x}>• {t(`sng.tip.${x}`)}</p>)}
      </Card>
    </>
  );
}

// ---------- Studio poster ----------
export function PosterTab({ s }: HubProps) {
  const { t } = useGameT();
  const groups = myActive(s);
  const [gid, setGid] = useState(groups[0]?.id);
  const g = groups.find((x) => x.id === gid) ?? groups[0];
  if (!g) return <Empty icon="camera">{t('hub.needGroup')}</Empty>;
  return <div className="flex flex-col gap-3"><GroupChips groups={groups} value={g.id} onPick={setGid} /><PosterDesk key={g.id} s={s} gid={g.id} /></div>;
}
function PosterDesk({ s, gid }: HubProps & { gid: string }) {
  const { t } = useGameT();
  const dispatch = useAct();
  const g = s.groups[gid]!;
  const old = s.hub?.posters?.[gid];
  const [p, setP] = useState<Pick<Poster, 'look' | 'layout' | 'tag' | 'star'>>(old ?? { look: 'sunset', layout: 'top', tag: 0 });
  const concept = posterConcept(s, g);
  const fits = POSTER_LOOKS.find((x) => x.id === p.look)!.fits.includes(concept);
  const wait = waitFor(s, old?.week, cfg.poster_gap);
  return (
    <>
      <div className="grid grid-cols-[150px_minmax(0,1fr)] gap-3 sm:grid-cols-[250px_minmax(0,1fr)]">
        <div className="sticky top-1 self-start sm:hidden"><PosterArt s={s} g={g} p={p} w={150} /></div>
        <div className="sticky top-1 hidden self-start sm:block"><PosterArt s={s} g={g} p={p} w={250} /></div>
        <div className="flex flex-col gap-2">
          <b className="text-gold">{t('pst.look')}</b>
          <div className="grid grid-cols-2 gap-1">{POSTER_LOOKS.map((l) => <button key={l.id} aria-pressed={p.look === l.id} onClick={() => setP({ ...p, look: l.id })} className={`flex min-h-12 flex-col justify-end border-4 ${p.look === l.id ? 'border-gold' : 'border-night'}`} style={{ background: `linear-gradient(${l.from}, ${l.to})` }}><span className="bg-night/70 px-1 text-snow">{t(`pst.l.${l.id}`)}</span></button>)}</div>
          <p className={fits ? 'text-mint' : 'text-lilac'}>{fits ? t('pst.fit', { concept }) : t('pst.unfit', { concept })}</p>
          <b className="text-gold">{t('pst.layout')}</b>
          {POSTER_LAYOUTS.map((l) => <button key={l} aria-pressed={p.layout === l} className={`px-btn ${p.layout === l ? 'gold' : 'secondary'}`} onClick={() => setP({ ...p, layout: l })}>{t(`pst.y.${l}`)}</button>)}
          {p.layout === 'solo' && <><b className="text-gold">{t('pst.star')}</b><IdolPick idols={members(s, g)} value={p.star} onPick={(star) => setP({ ...p, star })} /></>}
          <label className="flex flex-col gap-1"><b className="text-gold">{t('pst.tag')}</b><select className="px-input w-full" value={p.tag} onChange={(e) => setP({ ...p, tag: Number(e.target.value) })}>{Array.from({ length: POSTER_TAGS }, (_, n) => <option key={n} value={n}>{t(`pst.g.${n}`)}</option>)}</select></label>
        </div>
      </div>
      <button className="px-btn" onClick={() => dispatch({ type: 'save_poster', group_id: gid, look: p.look, layout: p.layout, tag: p.tag, star: p.star ?? null })} data-testid="poster-save">{t('pst.save')}</button>
      <p className="text-lilac">{wait ? t('pst.wait', { n: wait }) : t('pst.info')}</p>
    </>
  );
}

// ---------- Drama musikal ----------
const SHOWS = ['lighthouse', 'masquerade', 'bakery'] as const;
export function MusicalTab({ s }: HubProps) {
  const { t, money, num } = useGameT();
  const dispatch = useAct();
  const [show, setShow] = useState<string>(SHOWS[0]);
  const [cast, setCast] = useState<Partial<Record<Role, string>>>({});
  const last = s.hub?.musical;
  const wait = waitFor(s, last?.week, cfg.musical_gap);
  const pool = castPool(s);
  const ready = ROLES.every((r) => cast[r]);
  const actors = (last?.cast ?? []).flatMap((c) => (s.idols[c.idol_id] ? [{ ...c, i: s.idols[c.idol_id]! }] : []));
  return (
    <div className="flex flex-col gap-3">
      {last && actors.length > 0 && (
        <Card className="flex flex-col gap-2">
          <b className="text-xl text-gold">{t(`msc.s.${last.show}`)}</b>
          <PerformanceView options={{ backdrop: 'theater', anim: 'celebrate', members: actors.map(({ i }) => ({ id: i.id, app: i.appearance, outfit: outfitSprite(i, 'stage') })), crowd: Math.min(1, last.total / 80) }} />
          <p>{t(last.total >= 75 ? 'msc.r.great' : last.total >= 50 ? 'msc.r.good' : 'msc.r.bad', { n: num(last.audience) })}</p>
          {actors.map(({ i, role, score, twist }) => <div key={i.id} className="flex items-center gap-2 bg-night/60 p-2"><b className="min-w-0 flex-1 truncate">{i.stage_name} · {t(`msc.p.${role}`)}</b>{twist && <Tag tone={twist === 'hit' ? 'mint' : 'ruby'}>{t(`msc.tw.${twist}`)}</Tag>}<b className="text-gold">{score}</b></div>)}
          <p className={last.profit >= 0 ? 'text-mint' : 'text-pink'}>{t('msc.profit', { m: money(last.profit) })}</p>
        </Card>
      )}
      {wait > 0 ? <Empty icon="calendar">{t('msc.wait', { n: wait })}</Empty> : pool.length < 3 ? <Empty icon="user">{t('msc.need')}</Empty> : (
        <Card className="flex flex-col gap-2">
          <b className="text-gold">{t('msc.pick')}</b>
          {SHOWS.map((x) => <button key={x} aria-pressed={show === x} onClick={() => setShow(x)} className={`border-4 p-2 text-left ${show === x ? 'border-gold bg-violet' : 'border-violet bg-night/70'}`}><b className="block">{t(`msc.s.${x}`)}</b><span className="text-lilac">{t(`msc.d.${x}`)}</span></button>)}
          {ROLES.map((r) => (
            <div key={r} className="flex flex-col gap-1">
              <b className="text-gold">{t(`msc.p.${r}`)}</b>
              <IdolPick idols={pool.filter((i) => ROLES.every((o) => o === r || cast[o] !== i.id)).sort((a, b) => roleFit(b, r) - roleFit(a, r)).slice(0, 20)} value={cast[r]} onPick={(id) => setCast({ ...cast, [r]: id })} testid={`cast-${r}`} sub={(i) => `${t('msc.fit', { n: roleFit(i, r) })}${againstType(i, r) ? ` · ${t('msc.risk')}` : ''}`} />
            </div>
          ))}
          <button className="px-btn" disabled={!ready} onClick={async () => { if (await dispatch({ type: 'musical', show, cast: cast as Record<Role, string> })) setCast({}); }} data-testid="musical-go">{t('msc.go', { m: money(cfg.musical_cost) })}</button>
          <p className="text-lilac">{t('msc.info')}</p>
        </Card>
      )}
    </div>
  );
}

// ---------- Tukar lagu ----------
export function CoverTab({ s }: HubProps) {
  const { t, num } = useGameT();
  const dispatch = useAct();
  const groups = myActive(s).filter((g) => hitOf(s, g));
  const [gid, setGid] = useState(groups[0]?.id);
  const g = groups.find((x) => x.id === gid) ?? groups[0];
  const c = s.hub?.cover;
  const wait = waitFor(s, c?.week, cfg.cover_gap);
  const mine = c && s.groups[c.mine];
  const other = c && s.groups[c.theirs];
  return (
    <div className="flex flex-col gap-3">
      {c && mine && other && (
        <Card className="flex flex-col gap-2">
          <b className={`text-xl ${c.win ? 'text-mint' : 'text-pink'}`}>{t(c.win ? 'cvr.win' : 'cvr.lose', { group: mine.name, other: other.name })}</b>
          <PerformanceView options={{ backdrop: 'music_show', anim: 'dance-3', members: members(s, mine).map((i) => ({ id: i.id, app: i.appearance, outfit: outfitSprite(i, 'stage') })), crowd: 0.9, accent: other.official_colors[0], confetti: c.win }} />
          {([[mine, c.their_title, c.my_score, c.votes], [other, c.my_title, c.their_score, 100 - c.votes]] as const).map(([x, title, score, v]) => (
            <div key={x.id} className="bg-night/60 p-2"><div className="flex justify-between gap-2"><b className="min-w-0 truncate">{x.name} — “{title}”</b><b className="text-gold">{v}%</b></div><div className="mt-1 h-3 bg-night"><div className="h-full" style={{ width: `${v}%`, background: x.official_colors[0] }} /></div><span className="text-lilac">{t('cvr.score', { n: score })}</span></div>
          ))}
        </Card>
      )}
      {!g ? <Empty icon="music">{t('cvr.need')}</Empty> : wait > 0 ? <Empty icon="calendar">{t('cvr.wait', { n: wait })}</Empty> : (
        <>
          <GroupChips groups={groups} value={g.id} onPick={setGid} />
          <Card><p>{t('cvr.info', { title: hitOf(s, g)!.title })}</p></Card>
          {coverRivals(s, g).map((o) => {
            const r = hitOf(s, o)!;
            return (
              <Card key={o.id} className="flex items-center gap-2">
                <AlbumCover s={s} g={o} title={r.title} concept={r.concept} seed={r.cover_seed} scale={1} />
                <div className="min-w-0 flex-1"><b className="block truncate">{o.name}</b><span className="block truncate text-lilac">“{r.title}” · {r.concept}</span><Tag tone={r.concept === hitOf(s, g)!.concept ? 'mint' : 'pink'}>{t(r.concept === hitOf(s, g)!.concept ? 'cvr.near' : 'cvr.far')}</Tag> <span className="text-lilac">{num(o.fans.core)} {t('cvr.core')}</span></div>
                <button className="px-btn" onClick={() => dispatch({ type: 'swap_songs', group_id: g.id, other_id: o.id })} data-testid="cover-go">{t('cvr.go')}</button>
              </Card>
            );
          })}
        </>
      )}
    </div>
  );
}

// ---------- Lagu yang tertidur ----------
export function SleeperTab({ s }: HubProps) {
  const { t, money } = useGameT();
  const dispatch = useAct();
  const [guess, setGuess] = useState<string>();
  const x = s.hub?.sleeper;
  const r = x && s.releases[x.release_id];
  const g = r && s.groups[r.group_id];
  if (!x || !r || !g) return <Room bg="linear-gradient(#1a1440,#46306f)" className="h-56 px-dark"><div className="flex flex-col items-center gap-3 self-center p-4 text-center"><PixelArt id="cassette" label="" size={96} /><p>{t('slp.empty')}</p></div></Room>;
  const right = x.guess === x.cause;
  return (
    <div className="flex flex-col gap-3">
      <Room bg={x.guess ? 'linear-gradient(#FF9FB8,#7A5FA3)' : 'linear-gradient(#1a1440,#46306f)'} className={x.guess ? 'h-52' : 'h-52 px-dark'}><div className="flex flex-col items-center gap-1 self-center"><AlbumCover s={s} g={g} title={r.title} concept={r.concept} seed={r.cover_seed} scale={2} /><b className="text-xl">{r.title}</b><span className="text-lilac">{g.name} · {t('slp.old', { n: s.week - r.release_week })}</span></div>{!x.guess && <span className="absolute top-3 right-6 text-3xl font-bold text-gold">Zzz</span>}</Room>
      {x.guess ? (
        <Card className="flex flex-col gap-2"><b className={right ? 'text-mint' : 'text-gold'}>{t(x.guess === '-' ? 'slp.auto' : right ? 'slp.right' : 'slp.wrong', { cause: t(`cev.${x.cause}`) })}</b><p>{t(x.push ? 'slp.pushed' : 'slp.natural')}</p></Card>
      ) : (
        <Card className="flex flex-col gap-2">
          <p>{t('slp.wake', { n: x.until - s.week })}</p>
          <p className="border-l-4 border-gold bg-night/60 p-2">“{t(`slp.k.${x.cause}`)}”</p>
          <b className="text-gold">{t('slp.ask')}</b>
          {x.options.map((o) => <button key={o} aria-pressed={guess === o} className={`px-btn ${guess === o ? 'gold' : 'secondary'}`} onClick={() => setGuess(o)} data-testid="sleeper-guess">{t(`cev.${o}`)}</button>)}
          <div className="grid gap-2 sm:grid-cols-2">
            <button className="px-btn" disabled={!guess} onClick={() => dispatch({ type: 'sleeper_answer', guess: guess!, push: true })} data-testid="sleeper-push">{t('slp.push', { m: money(cfg.sleeper_push) })}</button>
            <button className="px-btn secondary" disabled={!guess} onClick={() => dispatch({ type: 'sleeper_answer', guess: guess!, push: false })}>{t('slp.let')}</button>
          </div>
          <p className="text-lilac">{t('slp.info')}</p>
        </Card>
      )}
    </div>
  );
}

// ---------- Kostum rancangan fans ----------
export function ContestTab({ s }: HubProps) {
  const { t, money } = useGameT();
  const dispatch = useAct();
  const groups = myActive(s);
  const [gid, setGid] = useState(groups[0]?.id);
  const c = s.hub?.contest;
  const g = c && s.groups[c.group_id];
  const wait = waitFor(s, c?.week, cfg.contest_gap);
  const name = (id: string) => outfits().find((o) => o.id === id)?.name ?? '';
  const chosen = c?.pick !== undefined ? c.designs[c.pick] : undefined;
  return (
    <div className="flex flex-col gap-3">
      {c && g && !chosen && (
        <>
          <p>{t('cst.pick', { group: g.name, m: money(cfg.contest_prize) })}</p>
          {c.designs.map((d, n) => (
            <Card key={d.outfit} className="flex flex-col gap-2">
              <Room bg="linear-gradient(#FFE9C7,#E8964A 72%,#8A5A3A 72%)" className="h-36">{members(s, g).slice(0, 5).map((m, k) => <IdolSprite key={m.id} app={m.appearance} outfit={spriteById(d.outfit)} anim={k % 2 ? 'idle' : 'wave'} scale={2} title={m.stage_name} />)}</Room>
              <b className="text-gold">{name(d.outfit)}</b>
              <p>{t('cst.by', { fan: d.fan })} “{t(`cst.w.${d.why}`)}”</p>
              <button className="px-btn" onClick={() => dispatch({ type: 'contest_pick', n })} data-testid="contest-pick">{t('cst.choose')}</button>
            </Card>
          ))}
        </>
      )}
      {chosen && g && <Card className="flex flex-col gap-2"><b className="text-mint">{t('cst.won', { fan: chosen.fan, name: name(chosen.outfit) })}</b><Room bg="linear-gradient(#FF9FB8,#7A5FA3 72%,#2a1f40 72%)" className="h-40">{members(s, g).slice(0, 6).map((m) => <IdolSprite key={m.id} app={m.appearance} outfit={spriteById(chosen.outfit)} anim="celebrate" scale={2} title={m.stage_name} />)}</Room><p>{t('cst.worn', { group: g.name })}</p></Card>}
      {(!c || chosen) && (wait > 0 ? <Empty icon="calendar">{t('cst.wait', { n: wait })}</Empty> : !groups.length ? <Empty icon="outfit">{t('hub.needGroup')}</Empty> : (
        <Card className="flex flex-col gap-2"><p>{t('cst.info')}</p><GroupChips groups={groups} value={gid} onPick={setGid} /><button className="px-btn" disabled={!gid} onClick={() => dispatch({ type: 'contest_open', group_id: gid! })} data-testid="contest-open">{t('cst.open')}</button></Card>
      ))}
    </div>
  );
}

// ---------- Musim & lagu tahunan ----------
const SKY = { winter: 'linear-gradient(#8FB4E8,#DCEBFF 74%,#FFFFFF 74%)', spring: 'linear-gradient(#9BE7FF,#FFE0EC 74%,#5ED6A0 74%)', summer: 'linear-gradient(#3F6FC4,#FFB98A 74%,#2F8F7A 74%)', autumn: 'linear-gradient(#5C6F9A,#B7A9C9 74%,#8A5A3A 74%)' };
export const LEAF = { winter: '#EAF3FF', spring: '#FF9FC4', summer: '#3FA877', autumn: '#E8964A' };
export function SeasonTab({ s }: HubProps) {
  const { t, money } = useGameT();
  const dispatch = useAct();
  const now = seasonOf(s.week);
  const used = s.hub?.season_song?.key === seasonKey(s.week) ? s.hub.season_song.release_id : null;
  const list = seasonSongs(s, now);
  const cast = myActive(s).flatMap((g) => members(s, g).slice(0, 3)).slice(0, 4);
  return (
    <div className="flex flex-col gap-3">
      <Room bg={SKY[now]} className="h-48"><TreeArt color={LEAF[now]} size={84} />{cast.map((m) => <IdolSprite key={m.id} app={m.appearance} outfit={outfitSprite(m)} anim="wave" scale={2} title={m.stage_name} />)}<TreeArt color={LEAF[now]} size={64} /><SeasonFx week={s.week} season={now} /></Room>
      <Card><b className="text-xl text-gold">{t(`ssn.${now}`)}</b><p>{t(`ssn.h.${now}`)}</p></Card>
      {list.length === 0 && <Empty icon="music">{t('ssn.none', { theme: t(`theme.${{ winter: 'winter', spring: 'spring', summer: 'summer', autumn: 'rain' }[now]}`) })}</Empty>}
      {list.map((r) => {
        const g = s.groups[r.group_id]!;
        const ev = (s.chart_events ?? []).some((e) => e.release_id === r.id && e.kind === 'season');
        return (
          <Card key={r.id} className="flex items-center gap-2">
            <AlbumCover s={s} g={g} title={r.title} concept={r.concept} seed={r.cover_seed} scale={1} />
            <div className="min-w-0 flex-1"><b className="block truncate">{r.title}</b><span className="block truncate text-lilac">{g.name}</span>{ev ? <Tag tone="mint">{t('ssn.live')}</Tag> : r.score.total >= cfg.season_score ? <Tag tone="gold">{t('ssn.yearly')}</Tag> : <Tag>{t('ssn.low')}</Tag>}</div>
            <button className="px-btn" disabled={!!used} onClick={() => dispatch({ type: 'season_song', release_id: r.id })} data-testid="season-go">{used === r.id ? '✓' : t('ssn.go', { m: money(cfg.season_cost) })}</button>
          </Card>
        );
      })}
      <Card className="flex flex-col gap-1"><b className="text-gold">{t('ssn.all')}</b>{SEASONS.map((x) => <div key={x} className="flex items-center gap-2"><TreeArt color={LEAF[x]} size={28} /><span className="flex-1">{t(`ssn.${x}`)}</span><span className="text-lilac">{t('ssn.count', { n: seasonSongs(s, x).length })}</span></div>)}<p className="text-lilac">{t('ssn.info')}</p></Card>
    </div>
  );
}

// ---------- Buku kartu foto ----------
export function CardsTab({ s }: HubProps) {
  const { t, money } = useGameT();
  const dispatch = useAct();
  const toast = useGame((x) => x.toast);
  const c = s.hub?.cards;
  const [rid, setRid] = useState<string>();
  const [code, setCode] = useState('');
  const [sent, setSent] = useState('');
  const sets = c?.sets ?? [];
  const set = sets.find((x) => x.release_id === rid) ?? sets[0];
  const left = packsLeft(s);
  const art = (key: string, count: number, x = set) => {
    const [id, n, rare] = key.split('|');
    const st = x?.release_id === id ? x : sets.find((y) => y.release_id === id);
    const m = st?.cast[Number(n)];
    return st && m ? <CardArt name={m.n} group={st.group} color={st.color} app={m.a} outfit={m.o} look={m.x} rare={rare === '1'} count={count} rareLabel={t('crd.rare')} /> : null;
  };
  const all = set ? [false, true].flatMap((rare) => set.cast.map((_, n) => cardKey(set, n, rare))) : [];
  const have = all.filter((k) => c?.own[k]).length;
  const send = async (key: string) => {
    const x = cardCode(s, key);
    if (await dispatch({ type: 'card_send', key })) { setSent(x); navigator.clipboard?.writeText(x).then(() => toast({ key: 'fr.copied', tone: 'good' }), () => {}); }
  };
  return (
    <div className="flex flex-col gap-3">
      {!set ? <Empty icon="album">{t('crd.empty')}</Empty> : (
        <>
          <select className="px-input w-full" aria-label={t('crd.set')} value={set.release_id} onChange={(e) => setRid(e.target.value)}>{sets.map((x) => <option key={x.release_id} value={x.release_id}>{x.done ? '★ ' : ''}{x.title} · {x.group}</option>)}</select>
          <Card className="flex flex-col gap-2">
            {c?.last && <div className="px-pop mx-auto grid w-full max-w-xs grid-cols-3 gap-2" key={c.last.join() + left}>{c.last.map((k, n) => <div key={n}>{art(k, 1)}</div>)}</div>}
            <button className="px-btn" disabled={left <= 0} onClick={() => dispatch({ type: 'card_pack', release_id: set.release_id })} data-testid="card-pack">{t('crd.open', { m: money(cfg.card_pack), n: left, max: CARD_PACKS })}</button>
          </Card>
          <Bar label={t('crd.progress')} value={have} max={all.length} color="bg-gold" />
          <p className={set.done ? 'text-mint' : 'text-lilac'}>{t(set.done ? 'crd.done' : 'crd.goal')}</p>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5" data-testid="card-grid">
            {all.map((k) => <div key={k} className="flex flex-col gap-1">{art(k, c?.own[k] ?? 0)}{(c?.own[k] ?? 0) > 1 && <button className="px-btn secondary" onClick={() => send(k)} data-testid="card-send">{t('crd.send')}</button>}</div>)}
          </div>
        </>
      )}
      <Card className="flex flex-col gap-2">
        <b className="text-gold">{t('crd.trade')}</b>
        <p>{t('crd.tradeInfo')}</p>
        {sent && <textarea className="px-input h-20 w-full text-base" readOnly value={sent} aria-label={t('crd.sent')} onFocus={(e) => e.target.select()} data-testid="card-sent" />}
        <textarea className="px-input h-20 w-full text-base" value={code} maxLength={1500} onChange={(e) => setCode(e.target.value)} placeholder="KAC1.…" aria-label={t('crd.paste')} data-testid="card-code" />
        <button className="px-btn" disabled={code.trim().length < 10} onClick={async () => { if (await dispatch({ type: 'card_receive', code: code.trim() })) setCode(''); }}>{t('crd.receive')}</button>
        {!!c?.foreign?.length && <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">{c.foreign.map((f, n) => <CardArt key={n} name={f.n} group={f.g} color={f.c} app={f.a} outfit={f.o} rare={f.rare} rareLabel={t('crd.rare')} />)}</div>}
      </Card>
    </div>
  );
}
