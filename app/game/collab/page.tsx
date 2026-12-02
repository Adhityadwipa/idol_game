'use client';
import { ArtistGradeBadge } from '@/ui/game/rank';
import { useMemo, useState } from 'react';
import { CONCEPTS, GENRES, RELEASE_FOCUS, type CollabProd, type GameState, type Group, type Idol } from '@/engine';
import { foreignArtists, acceptScore, collabCost, collabSides, COLLAB_TYPES, defaultProd, MV_TIER_COST, overseasAcceptScore, sideName } from '@/engine/collab';
import { balance } from '@/engine/core';
import { isFocusGroup } from '@/engine/focus';
import { members } from '@/engine/group';
import { groupFans, idolLevel, skillRank } from '@/engine/idol';
import { hasUnlock, unlockLevel } from '@/engine/levels';
import { outfitSprite } from '@/engine/style';
import { overseasArtists } from '@/data/catalog';
import type { CollabDef, OverseasArtist } from '@/data/schemas';
import { useGame } from '@/game/store';
import { Logo } from '@/ui/game/assets';
import { Card, Modal, PageTitle, Portrait, PxIcon, Tag, useGameT } from '@/ui/game/kit';
import { PerformanceView } from '@/ui/game/PerformanceView';
import { CollabOfferCard } from '@/ui/game/CollabOffer';
import { RankBadge } from '@/ui/game/rank';

type Side = { group_id: string; idol_id?: string };
type Partner = { kind: 'group' | 'solo'; group_id: string; idol_id?: string } | { kind: 'overseas'; overseas_id: string };
type Pop = 'mine' | 'partner' | 'type' | null;

const CATS = ['song', 'stage', 'content', 'global'] as const;
const catOf = (d: CollabDef): (typeof CATS)[number] => (d.overseas ? 'global' : d.song ? 'song' : ['music_show', 'concert', 'festival', 'award', 'dance', 'street'].includes(d.backdrop) ? 'stage' : 'content');
const MARKET_FLAG: Record<string, string> = { JP: 'JP', CN: 'CN', SEA: 'SEA', US: 'US', EU: 'EU' };

function SideFace({ s, side, scale = 1 }: { s: GameState; side: Side; scale?: number }) {
  const g = s.groups[side.group_id];
  const i = side.idol_id ? s.idols[side.idol_id] : undefined;
  if (i) return <Portrait app={i.appearance} outfit={outfitSprite(i)} scale={scale} />;
  return g ? <Logo name={g.name} color={g.official_colors[0]!} style={g.logo_style} scale={scale} /> : null;
}

/** Kartu slot besar yang membuka pop-up pilihan. */
function Slot({ label, children, onClick, testid }: { label: string; children: React.ReactNode; onClick: () => void; testid: string }) {
  return (
    <button className="flex min-h-24 w-full flex-col items-start gap-1 border-4 border-violet bg-night/70 p-2 text-left hover:border-gold" onClick={onClick} data-testid={testid}>
      <span className="text-xs font-bold tracking-wide text-lilac uppercase">{label}</span>
      <span className="flex w-full items-center gap-2">{children}</span>
    </button>
  );
}

function Seg<T extends string | number>({ label, value, options, onChange, fmt }: { label: string; value: T; options: readonly T[]; onChange: (v: T) => void; fmt: (v: T) => string }) {
  return (
    <div>
      <div className="mb-1 text-sm text-lilac">{label}</div>
      <div className="flex flex-wrap gap-1" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button key={String(o)} role="radio" aria-checked={value === o} className={`px-btn ${value === o ? '' : 'secondary'}`} onClick={() => onChange(o)}>{fmt(o)}</button>
        ))}
      </div>
    </div>
  );
}

export default function CollabPage() {
  const { t, money, num } = useGameT();
  const s = useGame((x) => x.state)!;
  const dispatch = useGame((x) => x.dispatch);
  const mine = Object.values(s.groups).filter((g) => g.agency_id === s.player_agency_id && g.status === 'active' && isFocusGroup(s, g.id));
  const [my, setMy] = useState<Side | null>(mine[0] ? { group_id: mine[0].id } : null);
  const [partner, setPartner] = useState<Partner | null>(null);
  const [type, setType] = useState<string>('dance_challenge');
  const [split, setSplit] = useState(0.5);
  const [prod, setProd] = useState<CollabProd>({ genre: 'Dance-pop', concept: 'Fresh', format: 'digital_single', mv: 1, focus: 'balanced', lang: 'ko' });
  const [pop, setPop] = useState<Pop>(null);
  const info = COLLAB_TYPES().find((d) => d.id === type)!;
  const anySolo = !!my?.idol_id || partner?.kind === 'solo' || (partner?.kind === 'overseas' && overseasArtists().find((a) => a.id === partner.overseas_id)?.kind === 'solo');
  const myGroup = my ? s.groups[my.group_id] : undefined;
  const score = !myGroup || !partner ? 0 : partner.kind === 'overseas' ? overseasAcceptScore(s, myGroup.id, partner.overseas_id, split) : s.groups[partner.group_id]?.agency_id === s.player_agency_id ? 100 : acceptScore(s, myGroup.id, partner.group_id, split);
  const problem = !myGroup ? 'collab.pickMine' : !partner ? 'collab.pickPartner' : !hasUnlock(s, info.unlock) ? 'collab.locked' : info.overseas && partner.kind !== 'overseas' ? 'collab.needOverseas' : anySolo && !info.solo ? 'collab.noSolo' : null;
  const cost = collabCost(type, split, info.song ? prod : undefined);
  const collabs = Object.values(s.collabs).sort((a, b) => b.week - a.week);
  const last = collabs.find((c) => c.status === 'released');
  const lastPerf = last ? collabSides(last).flatMap((sd) => (sd.idol_id && s.idols[sd.idol_id] ? [s.idols[sd.idol_id]!] : s.groups[sd.group_id] ? members(s, s.groups[sd.group_id]!).slice(0, 3) : [])) : [];
  const send = () => {
    if (!myGroup || !partner) return;
    dispatch({
      type: 'propose_collab', collab_type: type, my_group: myGroup.id, my_idol: my?.idol_id, profit_split: split, prod: info.song ? prod : undefined,
      ...(partner.kind === 'overseas' ? { overseas_id: partner.overseas_id } : { their_group: partner.group_id, their_idol: partner.idol_id }),
    });
  };
  const partnerName = !partner ? '' : partner.kind === 'overseas' ? overseasArtists().find((a) => a.id === partner.overseas_id)?.name ?? '?' : sideName(s, partner);
  return (
    <div className="flex flex-col gap-3">
      <PageTitle icon="collab">{t('nav.collab')}</PageTitle>
      {last && lastPerf.length > 1 && (
        <PerformanceView
          options={{ backdrop: 'music_show', anim: 'dance-3', members: lastPerf.map((m) => ({ id: m.id, app: m.appearance, outfit: outfitSprite(m) })), crowd: 0.7, accent: s.groups[last.group_ids[0]!]?.official_colors[0], confetti: true }}
          className="aspect-video max-h-[38dvh] w-full"
        />
      )}
      {!!s.collab_offers?.length && (
        <Card>
          <h2 className="mb-2 text-xl font-bold text-gold">{t('coff.pending')}</h2>
          <div className="grid gap-2 md:grid-cols-2">{s.collab_offers.map((o) => <CollabOfferCard key={o.id} s={s} o={o} />)}</div>
        </Card>
      )}
      {!mine.length ? <p className="text-lilac">{t('collab.needActive')}</p> : (
        <Card>
          <h2 className="mb-2 text-xl font-bold text-gold">{t('collab.propose')}</h2>
          <div className="grid gap-2 sm:grid-cols-3">
            <Slot label={t('collab.mine')} onClick={() => setPop('mine')} testid="collab-slot-mine">
              {my && <SideFace s={s} side={my} />}
              <b className="truncate">{my ? sideName(s, my) : t('collab.choose')}</b>
              {my?.idol_id && <Tag tone="sky">{t('collab.soloTag')}</Tag>}
            </Slot>
            <Slot label={t('collab.partner')} onClick={() => setPop('partner')} testid="collab-slot-partner">
              {partner && partner.kind !== 'overseas' && <SideFace s={s} side={partner} />}
              {partner?.kind === 'overseas' && <PxIcon name="plane" scale={2} />}
              <b className="truncate">{partner ? partnerName : t('collab.choose')}</b>
              {partner && <Tag tone={partner.kind === 'overseas' ? 'gold' : partner.kind === 'solo' ? 'sky' : 'pink'}>{t(`collab.kind.${partner.kind}`)}</Tag>}
            </Slot>
            <Slot label={t('collab.type')} onClick={() => setPop('type')} testid="collab-slot-type">
              <PxIcon name={info.icon} scale={2} />
              <span className="min-w-0">
                <b className="block truncate">{t(`collab.${type}`)}</b>
                <span className="text-xs text-lilac">{money(info.cost)} · {t('common.weeks', { n: info.weeks })}{info.song ? ` · ♪ ${t('collab.songTag')}` : ''}</span>
              </span>
            </Slot>
          </div>
          {info.song && (
            <div className="mt-3 flex flex-col gap-2 border-4 border-violet bg-night/50 p-2" data-testid="collab-prod">
              <h3 className="font-bold text-gold">♪ {t('collab.prod')}</h3>
              <label className="flex flex-col gap-1 text-sm text-lilac">{t('collab.genre')}
                <select className="px-input" value={prod.genre} onChange={(e) => setProd({ ...prod, genre: e.target.value as CollabProd['genre'] })}>{GENRES.map((g) => <option key={g}>{g}</option>)}</select>
              </label>
              <label className="flex flex-col gap-1 text-sm text-lilac">{t('grp.concept')}
                <select className="px-input" value={prod.concept} onChange={(e) => setProd({ ...prod, concept: e.target.value as CollabProd['concept'] })}>{CONCEPTS.map((g) => <option key={g}>{g}</option>)}</select>
              </label>
              <Seg label={t('collab.format')} value={prod.format} options={['digital_single', 'single'] as const} onChange={(v) => setProd({ ...prod, format: v })} fmt={(v) => `${t(`format.${v}`)}${v === 'single' ? ' +₩30 jt' : ''}`} />
              <Seg label={t('collab.mv')} value={prod.mv} options={[0, 1, 2, 3] as const} onChange={(v) => setProd({ ...prod, mv: v })} fmt={(v) => `${t(`collab.mv.${v}`)}${MV_TIER_COST[v] ? ` ${money(MV_TIER_COST[v]!)}` : ''}`} />
              <Seg label={t('collab.focus')} value={prod.focus} options={RELEASE_FOCUS} onChange={(v) => setProd({ ...prod, focus: v })} fmt={(v) => t(`focus.${v}`)} />
              <Seg label={t('collab.lang')} value={prod.lang} options={['ko', 'en', 'ja', 'mix'] as const} onChange={(v) => setProd({ ...prod, lang: v })} fmt={(v) => t(`collab.lang.${v}`)} />
            </div>
          )}
          <label className="mt-3 flex flex-wrap items-center gap-2">{t('collab.split')}
            <input type="range" min={10} max={90} value={Math.round(split * 100)} onChange={(e) => setSplit(Number(e.target.value) / 100)} aria-label={t('collab.split')} />
            <span>{Math.round(split * 100)}% / {Math.round((1 - split) * 100)}%</span>
          </label>
          <p className="mt-2 text-sm">
            {t('common.cost')}: <b className="text-gold">{money(cost)}</b> · {t('common.weeks', { n: info.weeks })}
            {partner && <> · <span className={score >= balance.collab.accept ? 'text-mint' : score >= balance.collab.counter ? 'text-gold' : 'text-ruby'}>{t('collab.chance', { score: Math.max(0, Math.min(100, Math.round(score))) })}</span></>}
          </p>
          {problem && <p className="mt-1 text-sm text-gold" data-testid="collab-problem">{t(problem, { level: unlockLevel(info.unlock) })}</p>}
          <button className="px-btn gold mt-2" disabled={!!problem} onClick={send} data-testid="collab-send"><PxIcon name="collab" /> {t('collab.send')}</button>
        </Card>
      )}
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('collab.history')}</h2>
        {!collabs.length && <p className="text-lilac">—</p>}
        <ul className="flex flex-col gap-1">
          {collabs.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-2 bg-night/60 p-2 text-sm">
              <Tag tone={c.status === 'released' ? 'mint' : c.status === 'rejected' ? 'ruby' : 'gold'}>{t(`collab.status.${c.status}`)}</Tag>
              {c.from_npc && <Tag tone="sky">{t('collab.fromNpc')}</Tag>}
              {t(`collab.${c.type}`)} · {collabSides(c).map((sd) => sideName(s, sd)).join(' × ')} · {Math.round(c.profit_split * 100)}%
              {c.result && <span className="text-mint">+{num(c.result.fans_gain)} fans · {money(c.result.revenue)}{c.result.fan_war ? ` · ${t('collab.fanWar')}` : ''}</span>}
              {c.status === 'countered' && c.counter && (
                <>
                  <span>{t('collab.counter', { p: Math.round(c.counter.profit_split * 100) })}</span>
                  <button className="px-btn" onClick={() => dispatch({ type: 'answer_counter', collab_id: c.id, accept: true })}>{t('choice.accept')}</button>
                  <button className="px-btn secondary" onClick={() => dispatch({ type: 'answer_counter', collab_id: c.id, accept: false })}>{t('choice.decline')}</button>
                </>
              )}
            </li>
          ))}
        </ul>
      </Card>
      {pop === 'mine' && <PickMine s={s} groups={mine} onPick={(v) => { setMy(v); setPop(null); }} onClose={() => setPop(null)} />}
      {pop === 'partner' && myGroup && <PickPartner s={s} mine={myGroup} split={split} onPick={(v) => {
        setPartner(v);
        if (v.kind === 'overseas') { const a = overseasArtists().find((x) => x.id === v.overseas_id); if (a && (GENRES as readonly string[]).includes(a.genre)) setProd((p) => ({ ...p, genre: a.genre as CollabProd['genre'], lang: a.market === 'JP' ? 'ja' : 'en' })); }
        else if (s.groups[v.group_id]) setProd((p) => ({ ...p, concept: defaultProd(s.groups[v.group_id]!).concept }));
        setPop(null);
      }} onClose={() => setPop(null)} />}
      {pop === 'type' && <PickType s={s} current={type} solo={anySolo} overseas={partner?.kind === 'overseas'} onPick={(v) => { setType(v); setPop(null); }} onClose={() => setPop(null)} />}
    </div>
  );
}

/** Pop-up: pilih pihak kita — grup fokus, atau satu member (solo). */
function PickMine({ s, groups, onPick, onClose }: { s: GameState; groups: Group[]; onPick: (v: Side) => void; onClose: () => void }) {
  const { t } = useGameT();
  const [tab, setTab] = useState<'group' | 'solo'>('group');
  return (
    <Modal title={t('collab.mine')} onClose={onClose} wide actions={<button className="px-btn secondary" onClick={onClose}>{t('common.back')}</button>}>
      <Tabs tab={tab} setTab={setTab} tabs={['group', 'solo']} />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" data-testid="pick-mine">
        {tab === 'group'
          ? groups.map((g) => <GroupCard key={g.id} s={s} g={g} onClick={() => onPick({ group_id: g.id })} />)
          : groups.flatMap((g) => members(s, g).map((i) => <IdolCard key={i.id} s={s} i={i} g={g} onClick={() => onPick({ group_id: g.id, idol_id: i.id })} />))}
      </div>
    </Modal>
  );
}

function Tabs<T extends string>({ tab, setTab, tabs }: { tab: T; setTab: (t: T) => void; tabs: readonly T[] }) {
  const { t } = useGameT();
  return (
    <div className="mb-2 grid gap-1" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }} role="tablist">
      {tabs.map((k) => <button key={k} role="tab" aria-selected={tab === k} data-testid={`pick-tab-${k}`} className={`px-btn ${tab === k ? '' : 'secondary'}`} onClick={() => setTab(k)}>{t(`collab.kind.${k}`)}</button>)}
    </div>
  );
}

function GroupCard({ s, g, onClick, extra }: { s: GameState; g: Group; onClick: () => void; extra?: React.ReactNode }) {
  const { num } = useGameT();
  return (
    <button className="flex flex-col items-center gap-1 border-4 border-night bg-night/70 p-2 text-center hover:border-gold" onClick={onClick} data-testid="pick-card">
      <Logo name={g.name} color={g.official_colors[0]!} style={g.logo_style} scale={1} />
      <b className="w-full truncate">{g.name}</b>
      <span className="w-full truncate text-xs text-lilac">{s.agencies[g.agency_id]?.name} · {num(groupFans(g))}</span>
      <ArtistGradeBadge s={s} g={g} small />
      {extra}
    </button>
  );
}

function IdolCard({ s, i, g, onClick, extra }: { s: GameState; i: Idol; g: Group; onClick: () => void; extra?: React.ReactNode }) {
  return (
    <button className="flex flex-col items-center gap-1 border-4 border-night bg-night/70 p-2 text-center hover:border-gold" onClick={onClick} data-testid="pick-card">
      <Portrait app={i.appearance} outfit={outfitSprite(i)} scale={1} />
      <b className="w-full truncate">{i.stage_name}</b>
      <span className="flex items-center gap-1 text-xs text-lilac">Lv {idolLevel(i)} <RankBadge rank={skillRank(i)} small /></span>
      <span className="flex w-full min-w-0 items-center justify-center gap-1 text-xs text-lilac"><span className="truncate">{g.name}</span> <ArtistGradeBadge s={s} g={g} small /></span>
      {extra}
    </button>
  );
}

/** Pop-up: pilih partner — grup NPC, solo (satu member grup NPC), atau artis luar negeri. */
function PickPartner({ s, mine, split, onPick, onClose }: { s: GameState; mine: Group; split: number; onPick: (v: Partner) => void; onClose: () => void }) {
  const { t, num } = useGameT();
  const overseasOk = hasUnlock(s, 'collab_overseas');
  const [tab, setTab] = useState<'group' | 'solo' | 'overseas' | 'agency'>('group');
  const [q, setQ] = useState('');
  const [gender, setGender] = useState<'all' | 'female' | 'male'>('all');
  const [limit, setLimit] = useState(24);
  const groups = useMemo(() => Object.values(s.groups).filter((g) => g.agency_id !== s.player_agency_id && g.status === 'active' && !g.overseas_id && g.type !== 'project').sort((a, b) => groupFans(b) - groupFans(a)), [s]);
  const match = (name: string) => !q || name.toLowerCase().includes(q.toLowerCase());
  const chance = (gid: string) => Math.max(0, Math.min(100, Math.round(acceptScore(s, mine.id, gid, split))));
  const chip = (sc: number) => <span className={`text-xs font-bold ${sc >= balance.collab.accept ? 'text-mint' : sc >= balance.collab.counter ? 'text-gold' : 'text-ruby'}`}>{t('collab.chanceShort', { score: sc })}</span>;
  const gOk = (g: Group) => gender === 'all' || members(s, g).every((i) => i.gender === gender);
  // kolab internal: grup & idol agensi sendiri (selalu diterima)
  const ownGroups = Object.values(s.groups).filter((g) => g.agency_id === s.player_agency_id && g.status === 'active' && g.id !== mine.id);
  const ownIdols = Object.values(s.idols).filter((i) => i.agency_id === s.player_agency_id && i.status === 'active' && !mine.member_ids.includes(i.id));
  const list = tab === 'agency'
    ? [
        ...ownGroups.filter((g) => match(g.name)).map((g) => <GroupCard key={g.id} s={s} g={g} onClick={() => onPick({ kind: 'group', group_id: g.id })} extra={<span className="text-xs font-bold text-gold">{t('collab.internal')}</span>} />),
        ...ownIdols.filter((i) => match(i.stage_name) && (gender === 'all' || i.gender === gender)).map((i) => {
          const g = i.group_ids.map((x) => s.groups[x]).find((x) => x && x.status === 'active');
          return g ? <IdolCard key={i.id} s={s} i={i} g={g} onClick={() => onPick({ kind: 'solo', group_id: g.id, idol_id: i.id })} extra={<span className="text-xs font-bold text-gold">{t('collab.internal')}</span>} /> : null;
        }),
      ]
    : tab === 'group'
    ? groups.filter((g) => match(g.name) && gOk(g)).map((g) => <GroupCard key={g.id} s={s} g={g} onClick={() => onPick({ kind: 'group', group_id: g.id })} extra={chip(chance(g.id))} />)
    : tab === 'solo'
      ? groups.flatMap((g) => members(s, g).filter((i) => (match(i.stage_name) || match(g.name)) && (gender === 'all' || i.gender === gender)).map((i) => ({ i, g }))).sort((a, b) => b.i.personal_fame - a.i.personal_fame)
          .map(({ i, g }) => <IdolCard key={i.id} s={s} i={i} g={g} onClick={() => onPick({ kind: 'solo', group_id: g.id, idol_id: i.id })} extra={chip(chance(g.id))} />)
      : foreignArtists().filter((a) => match(a.name) && (gender === 'all' || a.gender === gender)).sort((a, b) => b.fans - a.fans)
          .map((a) => <OverseasCard key={a.id} a={a} onClick={() => onPick({ kind: 'overseas', overseas_id: a.id })} extra={chip(Math.max(0, Math.min(100, Math.round(overseasAcceptScore(s, mine.id, a.id, split)))))} fans={num(a.fans)} />);
  return (
    <Modal title={t('collab.partner')} onClose={onClose} wide actions={<button className="px-btn secondary" onClick={onClose}>{t('common.back')}</button>}>
      <Tabs tab={tab} setTab={(k) => { if (k !== 'overseas' || overseasOk) { setTab(k); setLimit(24); } }} tabs={['group', 'solo', 'overseas', 'agency']} />
      {!overseasOk && <p className="mb-2 text-xs text-lilac">{t('collab.overseasLock', { level: unlockLevel('collab_overseas') })}</p>}
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <input className="px-input w-full" placeholder={t('collab.search')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('collab.search')} data-testid="pick-search" />
        {(['all', 'female', 'male'] as const).map((g) => <button key={g} className={`px-btn ${gender === g ? '' : 'secondary'}`} onClick={() => setGender(g)}>{t(`collab.g.${g}`)}</button>)}
      </div>
      {tab === 'agency' && !list.some((x) => x) && <p className="mb-2 text-sm text-lilac" data-testid="pick-agency-empty">{t('collab.internalEmpty')}</p>}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid="pick-partner">{list.slice(0, limit)}</div>
      {list.length > limit && <button className="px-btn secondary mt-2 w-full" onClick={() => setLimit(limit + 24)}>{t('collab.more', { n: list.length - limit })}</button>}
    </Modal>
  );
}

function OverseasCard({ a, onClick, extra, fans }: { a: OverseasArtist; onClick: () => void; extra: React.ReactNode; fans: string }) {
  const { t } = useGameT();
  return (
    <button className="flex flex-col items-center gap-1 border-4 border-gold/60 bg-[linear-gradient(#1F3560,#1b1429)] p-2 text-center hover:border-gold" onClick={onClick} data-testid="pick-card">
      <span className="flex h-10 w-10 items-center justify-center bg-sky/30"><PxIcon name={a.kind === 'solo' ? 'mic' : 'fans'} scale={2} /></span>
      <b className="w-full truncate">{a.name}</b>
      <span className="text-xs text-lilac">{MARKET_FLAG[a.market]} · {a.genre} · {t(`collab.kind.${a.kind === 'solo' ? 'solo' : 'group'}`)}</span>
      <span className="text-xs text-lilac">{fans}</span>
      {extra}
    </button>
  );
}

/** Pop-up: pilih jenis kolab — kartu per kategori (lagu, panggung, konten, global). */
function PickType({ s, current, solo, overseas, onPick, onClose }: { s: GameState; current: string; solo: boolean; overseas: boolean; onPick: (v: string) => void; onClose: () => void }) {
  const { t, money } = useGameT();
  const [cat, setCat] = useState<(typeof CATS)[number]>('song');
  const all = COLLAB_TYPES();
  return (
    <Modal title={t('collab.type')} onClose={onClose} wide actions={<button className="px-btn secondary" onClick={onClose}>{t('common.back')}</button>}>
      <div className="mb-2 grid grid-cols-2 gap-1 sm:grid-cols-4" role="tablist">
        {CATS.map((k) => <button key={k} role="tab" aria-selected={cat === k} className={`px-btn px-1 text-sm ${cat === k ? '' : 'secondary'}`} onClick={() => setCat(k)} data-testid={`type-cat-${k}`}>{t(`collab.cat.${k}`)} <span className="text-xs">({all.filter((d) => catOf(d) === k).length})</span></button>)}
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" data-testid="pick-type">
        {all.filter((d) => catOf(d) === cat).map((d) => {
          const lock = !hasUnlock(s, d.unlock);
          const why = lock ? t('common.locked', { level: unlockLevel(d.unlock) }) : solo && !d.solo ? t('collab.noSoloShort') : d.overseas && !overseas ? t('collab.needOverseasShort') : null;
          return (
            <button key={d.id} disabled={!!why} onClick={() => onPick(d.id)} data-testid="type-card"
              className={`flex items-start gap-2 border-4 p-2 text-left ${current === d.id ? 'border-gold bg-violet' : 'border-night bg-night/70'} ${why ? 'opacity-50' : 'hover:border-gold'}`}>
              <PxIcon name={d.icon} scale={2} />
              <span className="min-w-0 flex-1">
                <b className="block">{t(`collab.${d.id}`)}</b>
                <span className="block text-xs text-lilac">{t(`collab.d.${d.id}`)}</span>
                <span className="mt-1 flex flex-wrap gap-1 text-xs">
                  <Tag tone="gold">{money(d.cost)}</Tag><Tag>{t('common.weeks', { n: d.weeks })}</Tag>
                  {d.song && <Tag tone="pink">♪ {t('collab.songTag')}</Tag>}{d.solo && <Tag tone="sky">{t('collab.soloOk')}</Tag>}{d.overseas && <Tag tone="mint">{t('collab.kind.overseas')}</Tag>}
                  <Tag tone="mint">+{d.buzz} buzz</Tag>
                </span>
                {why && <span className="mt-1 block text-xs text-gold">{why}</span>}
              </span>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}
