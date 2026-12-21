'use client';
import { useState } from 'react';
import type { Agency, GameState } from '@/engine';
import { balance } from '@/engine/core';
import { investable, STAKE_STEPS, valuation } from '@/engine/holdings';
import { hasUnlock, unlockLevel } from '@/engine/levels';
import { inviteBlocked, joinChance } from '@/engine/label';
import { useGame } from '@/game/store';
import { LOGO_STYLES } from '@/sprites/assets';
import { Logo } from './assets';
import { LabelRequests } from './LabelInbox';
import { Card, Tag, useGameT } from './kit';
import { GROUP_COLORS } from './palette';
import { ArtistGradeBadge } from './rank';
import { totalFans } from '@/engine/fans';

const initials = (n: string) => n.split(' ').map((w) => w[0]).join('').slice(0, 3);
const pct = (v: number) => `${Math.round(v * 100)}%`;

/** Artis yang dinaungi agensi: grup aktif dengan grade, fans, trofi + jumlah trainee. */
function Roster({ s, id }: { s: GameState; id: string }) {
  const { t, num } = useGameT();
  const groups = Object.values(s.groups).filter((g) => g.agency_id === id && g.status !== 'disbanded').sort((a, b) => totalFans(b.fans) - totalFans(a.fans));
  const trainees = Object.values(s.idols).filter((i) => i.agency_id === id && i.status === 'trainee').length;
  return (
    <div className="flex flex-col gap-1 bg-night/70 p-2" data-testid="inv-roster">
      {groups.length === 0 && <p className="text-lilac">{t('inv.noArtist')}</p>}
      {groups.map((g) => (
        <div key={g.id} className="flex flex-wrap items-center gap-x-2">
          <ArtistGradeBadge s={s} g={g} small />
          <span className="min-w-0 flex-1 truncate font-bold" style={{ color: g.official_colors[0] }}>{g.name}</span>
          <span className="basis-full text-sm text-lilac">{t(g.type === 'solo' ? 'inv.solo' : 'inv.members', { n: g.member_ids.length })} · {num(totalFans(g.fans))} {t('inv.fans')} · 🏆{g.trophies}{g.status !== 'active' ? ` · ${t(`inv.st.${g.status}`)}` : ''}</span>
        </div>
      ))}
      <p className="text-sm text-lilac">{t('inv.trainees', { n: trainees })}</p>
    </div>
  );
}

function RosterToggle({ s, id }: { s: GameState; id: string }) {
  const { t } = useGameT();
  const [open, setOpen] = useState(false);
  const n = Object.values(s.groups).filter((g) => g.agency_id === id && g.status !== 'disbanded').length;
  return (
    <>
      <button className="px-btn secondary" onClick={() => setOpen(!open)} aria-expanded={open} data-testid="inv-roster-btn">{t('inv.artists', { n })}</button>
      {open && <div className="basis-full"><Roster s={s} id={id} /></div>}
    </>
  );
}

function AgencyRow({ s, a }: { s: GameState; a: Agency }) {
  const { t, money } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const toast = useGame((x) => x.toast);
  const own = s.holdings?.[a.id] ?? 0;
  const val = valuation(s, a.id);
  const cash = s.agencies[s.player_agency_id]!.money;
  const inLabel = s.label?.members.includes(a.id);
  const wait = inviteBlocked(s, a.id);
  const invite = async () => {
    if (!(await dispatch({ type: 'invite_label', agency_id: a.id }))) return;
    const ok = !!useGame.getState().state?.label?.members.includes(a.id);
    toast({ key: ok ? 'lab.joined' : 'lab.refused', vars: { agency: a.name }, tone: ok ? 'good' : 'error' });
  };
  return (
    <li className={`flex flex-col gap-1 p-2 ${own ? 'border-2 border-gold bg-violet' : 'bg-night/60'}`} data-testid="inv-row">
      <div className="flex flex-wrap items-center gap-2">
        <Logo name={initials(a.name)} color={own ? '#FFC857' : '#B39DDB'} style={(a.name.length * 3) % LOGO_STYLES} scale={1} />
        <div className="min-w-[10rem] flex-1">
          <div className="truncate font-bold">{a.name}</div>
          <div className="text-sm text-lilac">{t(`ind.tier.${a.tier}`)} · {t('inv.value')} {money(val)}</div>
        </div>
        {own > 0 && <Tag tone="gold">{own >= 0.51 ? t('inv.majority') : t('inv.stake')} {pct(own)}</Tag>}
        {inLabel && <Tag tone="pink">{s.label!.name}</Tag>}
      </div>
      {own > 0 && <div className="h-2 bg-night" aria-hidden><div className="h-full bg-gold" style={{ width: pct(own) }} /></div>}
      <div className="flex flex-wrap gap-1">
        <RosterToggle s={s} id={a.id} />
        {STAKE_STEPS.map((st) => {
          const add = Math.min(st, 1 - own);
          if (add <= 0.001) return null;
          const price = Math.round(val * add);
          return <button key={st} className="px-btn secondary" disabled={cash < price} onClick={() => dispatch({ type: 'buy_stake', agency_id: a.id, step: st })}>+{pct(add)} · {money(price)}</button>;
        })}
        {s.label && !inLabel && <button className="px-btn" disabled={wait > 0} onClick={invite} data-testid="label-invite">{wait ? t('lab.blocked', { n: wait }) : `${t('inv.invite')} · ${t('lab.chance', { n: Math.round(joinChance(s, a.id) * 100) })}`}</button>}
      </div>
    </li>
  );
}

function LabelForm({ s }: { s: GameState }) {
  const { t, money } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const [name, setName] = useState('');
  const [color, setColor] = useState(GROUP_COLORS[0]!);
  const [logo, setLogo] = useState(0);
  const cost = balance.invest.label_cost;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-lilac">{t('inv.labelInfo')}</p>
      <label className="flex flex-col gap-1">{t('inv.labelName')}<input className="px-input" maxLength={14} value={name} onChange={(e) => setName(e.target.value)} data-testid="label-name" /></label>
      <div className="flex flex-wrap gap-1">{GROUP_COLORS.slice(0, 12).map((c) => <button key={c} className={`h-11 w-11 border-4 ${color === c ? 'border-snow' : 'border-night'}`} style={{ background: c }} onClick={() => setColor(c)} aria-label={c} aria-pressed={color === c} />)}</div>
      <div className="flex flex-wrap gap-1">
        {Array.from({ length: LOGO_STYLES }, (_, k) => k).map((k) => (
          <button key={k} className={`border-4 ${logo === k ? 'border-pink' : 'border-night'}`} onClick={() => setLogo(k)} aria-pressed={logo === k}><Logo name={name || 'LABEL'} color={color} style={k} scale={1} /></button>
        ))}
      </div>
      <button className="px-btn gold self-end" disabled={!name.trim() || s.agencies[s.player_agency_id]!.money < cost} onClick={() => dispatch({ type: 'found_label', name: name.trim(), color, logo })} data-testid="label-found">{t('inv.found')} · {money(cost)}</button>
    </div>
  );
}

/** Investasi ke agensi lain (manajemen tetap di sana) + label induk. */
export function Holdings({ s }: { s: GameState }) {
  const { t, money } = useGameT();
  const [all, setAll] = useState(false);
  const [pick, setPick] = useState<string | null>(null);
  if (!hasUnlock(s, 'acquisition')) return <Card><h2 className="text-xl font-bold text-gold">{t('inv.title')}</h2><p className="text-lilac">{t('inv.locked', { lv: unlockLevel('acquisition') })}</p></Card>;
  const list = investable(s).sort((a, b) => (s.holdings?.[b.id] ?? 0) - (s.holdings?.[a.id] ?? 0) || valuation(s, a.id) - valuation(s, b.id));
  const owned = list.filter((a) => s.holdings?.[a.id]);
  const l = s.label;
  const me = s.agencies[s.player_agency_id]!;
  return (
    <Card>
      <h2 className="mb-1 text-xl font-bold text-gold">{t('inv.title')}</h2>
      <p className="mb-2 text-lilac">{t('inv.info')}</p>
      {l ? (
        <div className="mb-3 flex flex-col items-center gap-2 border-4 p-2" style={{ borderColor: l.color }} data-testid="label-tree">
          <Logo name={l.name} color={l.color} style={l.logo} scale={3} />
          <div className="font-bold" style={{ color: l.color }}>{l.name}</div>
          <div className="h-3 w-1 bg-lilac" aria-hidden />
          <div className="flex flex-wrap justify-center gap-2">
            {[me, ...l.members.map((id) => s.agencies[id]!).filter(Boolean)].map((a) => (
              <button key={a.id} className={`flex w-24 flex-col items-center p-1 text-center text-sm ${pick === a.id ? 'bg-violet outline outline-2 outline-gold' : 'bg-night/60'}`} onClick={() => setPick(pick === a.id ? null : a.id)} aria-pressed={pick === a.id}>
                <Logo name={initials(a.name)} color={a.id === me.id ? l.color : '#B39DDB'} style={(a.name.length * 3) % LOGO_STYLES} scale={1} />
                <span className="w-full truncate">{a.name}</span>
                <span className="text-lilac">{a.id === me.id ? t('inv.mine') : s.holdings?.[a.id] ? pct(s.holdings[a.id]!) : t('inv.partner')}{a.id !== me.id && ` · ${t('lab.relation', { n: Math.round(a.relation) })}`}</span>
              </button>
            ))}
          </div>
          <div className="w-full"><LabelRequests s={s} /></div>
          {pick && <div className="w-full"><Roster s={s} id={pick} /></div>}
        </div>
      ) : hasUnlock(s, 'investor') ? <div className="mb-3"><LabelForm s={s} /></div> : <p className="mb-3 text-sm text-lilac">{t('inv.labelLocked', { lv: unlockLevel('investor') })}</p>}
      <ul className="flex flex-col gap-1">{(all ? list : [...owned, ...list.filter((a) => !s.holdings?.[a.id]).slice(0, 5)]).map((a) => <AgencyRow key={a.id} s={s} a={a} />)}</ul>
      <button className="px-btn secondary mt-2" onClick={() => setAll(!all)} aria-pressed={all}>{t(all ? 'inv.less' : 'inv.more', { n: list.length })}</button>
      {owned.length > 0 && <p className="mt-2 text-sm text-lilac">{t('inv.weekly', { m: money(owned.reduce((x, a) => x + valuation(s, a.id) * s.holdings![a.id]! * balance.invest.dividend_rate * (l?.members.includes(a.id) ? balance.invest.label_bonus : 1), 0) * balance.economy.player_income_mult) })}</p>}
    </Card>
  );
}
