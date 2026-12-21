'use client';
import { useState } from 'react';
import { managerDefs } from '@/data/catalog';
import { hashString } from '@/sprites/color';
import { MANAGER_BUDGETS, balance, type GameState, type Group, type ManagerBudget, type ManagerProposal } from '@/engine';
import { makeRng } from '@/engine/core';
import { makeAppearance } from '@/engine/idol';
import { managerById, managerLoad, proposalCost } from '@/engine/managers';
import { productionWeeks } from '@/engine/comeback';
import { useGame } from '@/game/store';
import { AlbumCover, Logo } from './assets';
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
      <div className="flex items-center gap-2">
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
      </div>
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
        <button className="px-btn flex-1" disabled={p.kind === 'comeback' && cash < proposalCost(p.format, budget)} onClick={() => answer('approve')} data-testid="mgr-approve"><PxIcon name="check" /> {t('mgr.approve')}</button>
        <button className="px-btn secondary" disabled={p.idea >= balance.manager.max_ideas} onClick={() => answer('other')} data-testid="mgr-other">{t('mgr.other')}</button>
        <button className="px-btn secondary" onClick={() => answer('reject')} data-testid="mgr-reject"><PxIcon name="cross" /> {t('choice.decline')}</button>
      </div>
    </div>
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
