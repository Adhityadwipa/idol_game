'use client';
import type { GameState } from '@/engine';
import { player } from '@/engine/core';
import type { LabelRequest } from '@/engine/label';
import { members } from '@/engine/group';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { LOGO_STYLES } from '@/sprites/assets';
import { Logo } from './assets';
import { IdolSprite, Modal, Tag, useGameT } from './kit';

function RequestCard({ s, r }: { s: GameState; r: LabelRequest }) {
  const { t, money } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const a = s.agencies[r.agency_id]!;
  const mine = s.groups[r.my_group ?? ''];
  const theirs = s.groups[r.their_group ?? ''];
  const idol = s.idols[r.idol_id ?? ''];
  const cast = idol ? [idol] : [mine, theirs].flatMap((g) => (g ? members(s, g).slice(0, 2) : []));
  const answer = (accept: boolean) => dispatch({ type: 'answer_label', request_id: r.id, accept });
  return (
    <li className="flex flex-col gap-2 border-4 border-gold bg-night/70 p-2" data-testid="label-request">
      <div className="flex flex-wrap items-center gap-2">
        <Logo name={a.name.split(' ').map((w) => w[0]).join('').slice(0, 3)} color="#B39DDB" style={(a.name.length * 3) % LOGO_STYLES} scale={1} />
        <b className="min-w-0 flex-1 truncate">{a.name}</b>
        <Tag tone={a.relation < 0 ? 'ruby' : 'mint'}>{t('lab.relation', { n: Math.round(a.relation) })}</Tag>
      </div>
      {cast.length > 0 && <div className="flex items-end justify-center gap-1 bg-violet/40 p-1">{cast.map((i) => <IdolSprite key={i.id} app={i.appearance} outfit={outfitSprite(i)} anim="wave" scale={1.5} />)}</div>}
      <p>“{t(`lab.rq.${r.kind}`, { mine: mine?.name ?? '', theirs: theirs?.name ?? '', venue: r.venue ? t(`venue.${r.venue}`) : '', type: r.collab_type ? t(`collab.${r.collab_type}`) : '', name: idol?.stage_name ?? '' })}”</p>
      {r.amount > 0 && <p className="text-gold">{t('lab.cost', { m: money(r.amount) })}</p>}
      <div className="flex flex-wrap gap-1">
        <button className="px-btn" disabled={player(s).money < r.amount} onClick={() => answer(true)} data-testid="label-accept">{t(r.kind === 'leave' ? 'lab.persuade' : 'lab.accept')}</button>
        <button className="px-btn secondary" onClick={() => answer(false)} data-testid="label-reject">{t(r.kind === 'leave' ? 'lab.letGo' : 'lab.reject')}</button>
      </div>
    </li>
  );
}

/** Permintaan yang diajukan agensi di bawah label. */
export function LabelRequests({ s }: { s: GameState }) {
  const list = s.label_requests ?? [];
  if (!list.length) return null;
  return <ul className="flex flex-col gap-2">{list.map((r) => <RequestCard key={r.id} s={s} r={r} />)}</ul>;
}

export function LabelRequestModal({ s, onDone }: { s: GameState; onDone: () => void }) {
  const { t } = useGameT();
  return <Modal title={t('lab.inbox')} onClose={onDone} actions={<button className="px-btn secondary" onClick={onDone} data-testid="label-later">{t('art.later')}</button>}><LabelRequests s={s} /></Modal>;
}
