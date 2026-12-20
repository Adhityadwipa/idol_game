'use client';
import { useState } from 'react';
import type { GameState, SurvivalContestant } from '@/engine';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { Modal, Portrait, PxIcon, Tag, useGameT } from './kit';

function Row({ s, c, mine, out }: { s: GameState; c: SurvivalContestant; mine: boolean; out: boolean }) {
  const { t, num } = useGameT();
  const i = s.idols[c.idol_id]!;
  return (
    <li className={`flex items-center gap-2 px-1 ${mine ? 'border-2 border-gold bg-violet' : 'bg-night/60'} ${out ? 'opacity-60' : ''}`} data-testid={mine ? 'scut-mine' : undefined}>
      <span className={`w-8 text-right font-bold ${c.rank <= 3 ? 'text-gold' : ''}`}>#{c.rank}</span>
      <Portrait app={i.appearance} outfit={outfitSprite(i)} scale={1} />
      <div className="min-w-0 flex-1">
        <div className="truncate font-bold">{i.stage_name} {mine && <PxIcon name="star" />}</div>
        <div className="truncate text-sm text-lilac">{s.agencies[c.agency_id]?.name}</div>
      </div>
      <Tag tone={out ? 'ruby' : 'mint'}>{t(out ? 'scut.out' : 'scut.pass')}</Tag>
      <span className="w-24 text-right text-sm tabular-nums" title={`${t('scut.votes')} ${num(c.votes ?? 0)}`}><b>{num(c.points ?? c.votes ?? 0)}</b><br /><span className="text-lilac">🗳 {num(c.votes ?? 0)}</span></span>
    </li>
  );
}

/** Pop-up tiap tahap eliminasi survival: trainee kita + daftar semua finalis tahap ini. */
export function SurvivalCutModal({ s }: { s: GameState }) {
  const { t } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const [all, setAll] = useState(false);
  const p = s.survival_popup!;
  const sv = s.survival;
  const close = () => dispatch({ type: 'dismiss_survival_popup' });
  // finalis tahap ini = yang masih bertahan + yang baru tersingkir di episode ini
  const field = (sv?.contestants ?? []).filter((c) => c.eliminated_round === null || c.out_episode === p.episode).sort((a, b) => a.rank - b.rank);
  const isMine = (c: SurvivalContestant) => c.agency_id === s.player_agency_id;
  const mine = field.filter(isMine);
  return (
    <Modal title={t('scut.title', { ep: p.episode })} onClose={close} wide actions={<>
      <button className="px-btn secondary" aria-pressed={all} onClick={() => setAll(!all)}>{t(all ? 'scut.mineOnly' : 'scut.all', { n: field.length })}</button>
      <button className="px-btn gold" onClick={close}>{t('common.close')}</button>
    </>}>
      <p className="mb-2 text-lilac">{t('scut.info', { cut: p.cut })} {t('scut.rankRule')}</p>
      <ol className="flex flex-col gap-1">
        {(all ? field : mine).map((c) => <Row key={c.idol_id} s={s} c={c} mine={isMine(c)} out={c.eliminated_round !== null} />)}
      </ol>
    </Modal>
  );
}
