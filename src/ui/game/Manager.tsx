'use client';
import { useState } from 'react';
import { managerDefs } from '@/data/catalog';
import { hashString } from '@/sprites/color';
import { MANAGER_BUDGETS, balance, type GameState, type Group, type ManagerBudget, type ManagerProposal } from '@/engine';
import { makeRng } from '@/engine/core';
import { makeAppearance } from '@/engine/idol';
import { managerById, managerLoad, proposalCost } from '@/engine/managers';
import { productionWeeks } from '@/engine/comeback';
import { brandById } from '@/engine/brands';
import { collabCost, collabInfo, defaultProd, sideName } from '@/engine/collab';
import { idolTag } from '@/engine/idol';
import { concertForecast, VENUES } from '@/engine/stage';
import { useGame } from '@/game/store';
import { AlbumCover, BrandLogo, Logo } from './assets';
import { Modal, Portrait, PxIcon, Tag, useGameT } from './kit';

function ManagerFace({ id, scale = 2 }: { id: string; scale?: number }) {
  const m = managerById(id)!;
  return <Portrait app={makeAppearance(makeRng(hashString(`manager|${id}`)), m.gender, 'KR')} outfit={null} scale={scale} bg="#3B6E8F" title={m.name} />;
}

const promoName = (t: (k: string) => string, k: string) => t(`promo.${k}`).replace(/ \(.*\)$/, '');

function ProposalCard({ s, p }: { s: GameState; p: ManagerProposal }) {
  const { t, money } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const [budget, setBudget] = useState<ManagerBudget>('standard');
  const g = s.groups[p.group_id];
  const m = managerById(g?.manager_id);
  if (!g || !m) return null;
  const cash = s.agencies[s.player_agency_id]!.money;
  const cost = p.kind === 'comeback' ? proposalCost(p.format, budget) : p.kind === 'concert' ? VENUES[p.venue].cost : 0;
  const answer = (a: 'approve' | 'reject' | 'other') => dispatch({ type: 'answer_proposal', proposal_id: p.id, answer: a, budget });
  return (
    <div className="flex flex-col gap-2 border-2 border-gold bg-night/70 p-2" data-testid="mgr-proposal">
      <div className="flex items-start gap-2">
        <ManagerFace id={m.id} />
        <div className="min-w-0 flex-1 border-2 border-violet bg-plum p-2">
          <b className="text-gold">{m.name}</b>
          <p>{t(`mgr.say.${p.reason}`, { group: g.name, concept: p.kind === 'comeback' ? p.concept : '' })}</p>
        </div>
      </div>
      {p.kind !== 'comeback' && p.kind !== 'promo' ? <DealSummary s={s} g={g} p={p} /> : <div className="flex items-center gap-2">
        {p.kind === 'comeback' ? <AlbumCover s={s} g={g} title={p.title} concept={p.concept} seed={hashString(p.title)} scale={1} /> : <Logo name={g.name} color={g.official_colors[0]!} style={g.logo_style} scale={1} />}
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <b className="truncate">{p.kind === 'comeback' ? `${g.name} · “${p.title}”` : `${g.name} · ${t('mgr.promoPlan', { n: p.weeks })}`}</b>
          <div className="flex flex-wrap gap-1">
            {p.kind === 'comeback' ? <>
              <Tag tone="gold">{t(`format.${p.format}`)}</Tag><Tag tone="pink">{p.concept}</Tag><Tag>{t(`theme.${p.theme}`)}</Tag><Tag tone="sky">{t(`mkt.${p.market}`)}</Tag><Tag tone="mint">{t('common.weeks', { n: productionWeeks(p.format) })}</Tag>
            </> : <>
              {p.shows.map((k) => <Tag key={k} tone="gold">{t(`show.${k}`)}</Tag>)}
              {p.kinds.map((k) => <Tag key={k} tone="pink">{promoName(t, k)}</Tag>)}
            </>}
          </div>
        </div>
      </div>}
      {p.kind === 'comeback' && (
        <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label={t('mgr.budget')}>
          {MANAGER_BUDGETS.map((b) => {
            const c = proposalCost(p.format, b);
            return (
              <button key={b} role="radio" aria-checked={budget === b} disabled={cash < c} onClick={() => setBudget(b)} data-testid={`mgr-budget-${b}`}
                className={`flex min-h-11 flex-col items-center border-4 p-1 text-center ${budget === b ? 'border-gold bg-violet' : 'border-night bg-night/70'} ${cash < c ? 'opacity-50' : ''}`}>
                <b>{t(`mgr.budget.${b}`)}</b>
                <span className="text-sm text-lilac">≤ {money(c)}</span>
              </button>
            );
          })}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <button className="px-btn flex-1" disabled={cash < cost} onClick={() => answer('approve')} data-testid="mgr-approve"><PxIcon name="check" /> {t('mgr.approve')}</button>
        <button className="px-btn secondary" disabled={p.idea >= balance.manager.max_ideas} onClick={() => answer('other')} data-testid="mgr-other">{t('mgr.other')}</button>
        <button className="px-btn secondary" onClick={() => answer('reject')} data-testid="mgr-reject"><PxIcon name="cross" /> {t('choice.decline')}</button>
      </div>
    </div>
  );
}

/** Ringkasan proposal konser / kolab / brand: gambar, judul, dan angka penting. */
function DealSummary({ s, g, p }: { s: GameState; g: Group; p: Extract<ManagerProposal, { kind: 'concert' | 'collab' | 'brand' }> }) {
  const { t, money, num } = useGameT();
  const row = (label: string, value: string, tone = '') => <><dt className="text-lilac">{label}</dt><dd className={`text-right tabular-nums ${tone}`}>{value}</dd></>;
  if (p.kind === 'concert') {
    const f = concertForecast(s, g.id, p.venue, p.market, 1, { price: p.price });
    return (
      <>
        <div className="flex items-center gap-2"><PxIcon name="concert" scale={2} /><b className="min-w-0 flex-1">{g.name} · {t(`venue.${p.venue}`)}</b><Tag tone="sky">{t(`market.${p.market}`)}</Tag></div>
        {f && <dl className="grid grid-cols-2 gap-x-3">{row(t('con.ticket'), money(p.price))}{row(t('con.forecast'), `${num(f.attendance)}/${num(f.capacity)}`)}{row(t('con.rental'), `−${money(f.rental)}`, 'text-ruby')}{row(t('con.profit'), money(f.profit), f.profit >= 0 ? 'text-mint' : 'text-ruby')}</dl>}
      </>
    );
  }
  if (p.kind === 'collab') {
    const o = p.offer;
    const theirs = s.groups[o.their_group];
    if (!theirs) return null;
    const info = collabInfo(o.type);
    return (
      <>
        <div className="flex items-center gap-2">
          <Logo name={g.name} color={g.official_colors[0]!} style={g.logo_style} scale={1} /><b className="text-gold">×</b><Logo name={theirs.name} color={theirs.official_colors[0]!} style={theirs.logo_style} scale={1} />
          <b className="min-w-0 flex-1">{sideName(s, { group_id: g.id, idol_id: o.my_idol })} × {sideName(s, { group_id: theirs.id, idol_id: o.their_idol })}</b>
        </div>
        <p><PxIcon name={info.icon} /> {t(`collab.${o.type}`)} · {t('coff.share', { p: Math.round(o.profit_split * 100), cost: money(collabCost(o.type, o.profit_split * 0.6, info.song ? defaultProd(theirs) : undefined)), weeks: info.weeks })}</p>
      </>
    );
  }
  const b = brandById(p.offer.brand_id);
  const i = s.idols[p.offer.idol_id];
  if (!b || !i) return null;
  const op = p.offer.options?.[p.option] ?? p.offer;
  return (
    <>
      <div className="flex items-center gap-2"><BrandLogo brand={b} scale={1} /><b className="min-w-0 flex-1">{b.name} · {idolTag(s, i)}</b><Tag>{t(`brandcat.${b.category}`)}</Tag></div>
      <p>{t('common.weeks', { n: op.weeks })} · <span className="text-gold">{money(op.fee_week)}/{t('brand.week')}</span> · <span className="text-mint">{t('brand.total', { v: money(op.fee_week * op.weeks) })}</span></p>
    </>
  );
}

/** Semua proposal manajer yang menunggu persetujuan. */
export function ManagerProposals({ s }: { s: GameState }) {
  return <div className="flex flex-col gap-3">{(s.manager_proposals ?? []).map((p) => <ProposalCard key={`${p.id}|${p.idea}`} s={s} p={p} />)}</div>;
}

export function ManagerProposalModal({ s, onDone }: { s: GameState; onDone: () => void }) {
  const { t } = useGameT();
  return (
    <Modal title={t('mgr.inbox')} onClose={onDone} wide actions={<button className="px-btn secondary" onClick={onDone} data-testid="mgr-later">{t('brand.later')}</button>}>
      <p className="mb-2 text-lilac">{t('mgr.inboxInfo')}</p>
      <ManagerProposals s={s} />
    </Modal>
  );
}

function HireModal({ s, g, onClose }: { s: GameState; g: Group; onClose: () => void }) {
  const { t, money } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const level = s.agencies[s.player_agency_id]!.level;
  const max = balance.manager.max_groups;
  const pick = async (id: string | null) => { if (await dispatch({ type: 'assign_manager', group_id: g.id, manager_id: id })) onClose(); };
  return (
    <Modal title={t('mgr.pick', { group: g.name })} onClose={onClose} wide>
      <p className="mb-2 text-lilac">{t('mgr.info', { n: max })}</p>
      <ul className="flex flex-col gap-1">
        {managerDefs().map((m) => {
          const load = managerLoad(s, m.id);
          const mine = g.manager_id === m.id;
          const locked = level < m.min_level;
          return (
            <li key={m.id} className={`flex flex-wrap items-center gap-2 p-2 ${mine ? 'border-2 border-gold bg-violet' : 'bg-night/60'} ${locked ? 'opacity-60' : ''}`}>
              <ManagerFace id={m.id} />
              <div className="min-w-[9rem] flex-1">
                <b>{m.name}</b> <span className="text-gold" title={t('mgr.skill')}>{'★'.repeat(m.skill)}{'☆'.repeat(3 - m.skill)}</span>
                <div className="flex flex-wrap gap-1">{m.styles.map((x) => <Tag key={x} tone="pink">{x}</Tag>)}</div>
                <div className="text-sm text-lilac">{t('mgr.salary', { m: money(m.salary) })} · {t('mgr.load', { n: load, max })}</div>
              </div>
              {mine ? <button className="px-btn secondary" onClick={() => void pick(null)} data-testid="mgr-remove">{t('mgr.remove')}</button>
                : <button className="px-btn" disabled={locked || load >= max} onClick={() => void pick(m.id)} data-testid="mgr-pick">{locked ? t('common.locked', { level: m.min_level }) : load >= max ? t('mgr.full') : t('mgr.assign')}</button>}
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}

/** Baris manajer di kartu grup: siapa yang mengurus & apa yang sedang dikerjakan. */
export function ManagerRow({ s, g }: { s: GameState; g: Group }) {
  const { t } = useGameT();
  const [open, setOpen] = useState(false);
  const m = managerById(g.manager_id);
  const prod = Object.values(s.productions).find((p) => p.group_id === g.id && p.stage < 8 && p.managed);
  const plan = g.manager_plan && g.manager_plan.until > s.week ? g.manager_plan : undefined;
  const pending = (s.manager_proposals ?? []).some((p) => p.group_id === g.id);
  const status = pending ? t('mgr.st.pending') : prod ? t('mgr.st.prod', { title: prod.title, n: prod.stage }) : plan ? t('mgr.st.promo', { n: plan.until - s.week }) : t('mgr.st.train');
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 bg-night/60 p-2" data-testid="mgr-row">
      {m ? <ManagerFace id={m.id} scale={1} /> : <PxIcon name="user" />}
      <div className="min-w-[9rem] flex-1">
        {m ? <><b>{t('mgr.title')}: {m.name}</b><div className={`text-sm ${pending ? 'text-gold' : 'text-lilac'}`}>{status}</div></> : <span className="text-lilac">{t('mgr.none')}</span>}
      </div>
      <button className={`px-btn ${m ? 'secondary' : ''}`} onClick={() => setOpen(true)} data-testid="mgr-open">{m ? t('mgr.change') : t('mgr.assign')}</button>
      {open && <HireModal s={s} g={g} onClose={() => setOpen(false)} />}
    </div>
  );
}
