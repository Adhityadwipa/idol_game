'use client';
import { useState } from 'react';
import type { GameState, Group } from '@/engine';
import { exitImpact } from '@/engine/agency';
import { members } from '@/engine/group';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { IdolSprite, Modal, Portrait, PxIcon, useGameT } from './kit';

/** Keluarkan member & bubarkan grup/solo, dengan konfirmasi dan perkiraan fans yang pergi. */
export function GroupExit({ s, g }: { s: GameState; g: Group }) {
  const { t, num } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const [mode, setMode] = useState<'kick' | 'disband' | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  if (g.type === 'project' || g.status === 'disbanded') return null;
  const ms = members(s, g);
  const loss = (id: string | null) => { const x = exitImpact(s, g, id); return num(x.core + x.casual); };
  const close = () => { setMode(null); setPick(null); };
  const kick = async (release: boolean) => { if (pick && (await dispatch({ type: 'remove_member', group_id: g.id, idol_id: pick, release }))) close(); };
  const back = <button className="px-btn secondary" onClick={close}>{t('common.back')}</button>;
  return (
    <>
      {ms.length > 1 && <button className="px-btn secondary" onClick={() => setMode('kick')} data-testid="kick-open"><PxIcon name="user" /> {t('exit.kick')}</button>}
      <button className="px-btn secondary" onClick={() => setMode('disband')} data-testid="disband-open"><PxIcon name="alert" /> {t('exit.disband')}</button>
      {mode === 'kick' && (
        <Modal title={t('exit.kickTitle', { group: g.name })} onClose={close} actions={back}>
          <p className="mb-2">{t('exit.kickInfo')}</p>
          <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label={t('exit.kick')}>
            {ms.map((m) => (
              <button key={m.id} role="radio" aria-checked={pick === m.id} className={`flex flex-col items-center border-4 p-1 ${pick === m.id ? 'border-ruby bg-violet' : 'border-night bg-night/60'}`} onClick={() => setPick(m.id)} data-testid="kick-pick">
                <Portrait app={m.appearance} outfit={outfitSprite(m)} /> <span className="w-full truncate text-center">{m.stage_name}</span>
              </button>
            ))}
          </div>
          {pick && (
            <div className="mt-2 flex flex-col gap-1">
              <p className="font-bold text-ruby">{t('exit.loss', { n: loss(pick) })}</p>
              <button className="px-btn" onClick={() => kick(false)} data-testid="kick-stay">{t('exit.stay')}</button>
              <button className="px-btn secondary" onClick={() => kick(true)} data-testid="kick-release">{t('exit.release')}</button>
            </div>
          )}
        </Modal>
      )}
      {mode === 'disband' && (
        <Modal title={t('exit.disbandTitle', { group: g.name })} onClose={close} actions={<>{back}<button className="px-btn" onClick={async () => { if (await dispatch({ type: 'disband_group', group_id: g.id })) close(); }} data-testid="disband-yes">{t('exit.confirm')}</button></>}>
          <div className="mb-2 flex flex-wrap justify-center gap-1 bg-night/70 p-2">{ms.slice(0, 7).map((m) => <IdolSprite key={m.id} app={m.appearance} outfit={outfitSprite(m)} anim="sad" scale={1.5} />)}</div>
          <p>{t('exit.disbandInfo', { n: loss(null) })}</p>
        </Modal>
      )}
    </>
  );
}
