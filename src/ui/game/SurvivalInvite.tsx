'use client';
import { useState } from 'react';
import type { GameState } from '@/engine';
import { skillRank } from '@/engine/idol';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { survivalBrand } from '@/engine/stage';
import { Modal, Portrait, PxIcon, useGameT } from './kit';

/** Pop-up saat pendaftaran survival dibuka: pilih trainee (maks 5) yang diajukan, atau tidak ikut. */
export function SurvivalInviteModal({ s }: { s: GameState }) {
  const { t } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const inv = s.survival_invite;
  const [pick, setPick] = useState<string[]>([]);
  if (!inv || inv.status !== 'pending') return null;
  const line = inv.gender === 'female' ? 'girl' : 'boy';
  const list = Object.values(s.idols).filter((i) => i.agency_id === s.player_agency_id && i.status === 'trainee' && i.gender === inv.gender);
  const toggle = (id: string) => setPick((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < 5 ? [...p, id] : p));
  return (
    <Modal title={`${t('svi.title')} · ${survivalBrand(inv.year).name}`}
      actions={
        <>
          <button className="px-btn secondary" onClick={() => dispatch({ type: 'decline_survival_invite' })} data-testid="surv-decline">{t('svi.no')}</button>
          <button className="px-btn gold" disabled={!pick.length} onClick={() => dispatch({ type: 'register_survival', idol_ids: pick })} data-testid="surv-submit"><PxIcon name="check" /> {t('svi.yes', { n: pick.length })}</button>
        </>
      }>
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2 border-4 p-2" style={{ borderColor: line === 'girl' ? '#FF6FA8' : '#4FA3FF', background: line === 'girl' ? 'linear-gradient(#5A2245,#1b1429)' : 'linear-gradient(#1F3560,#1b1429)' }}>
          <PxIcon name="pyramid" scale={3} />
          <div>
            <div className="text-xl font-bold text-gold">{t('svi.show', { line: t(`dr.line.${line}`), show: survivalBrand(inv.year).name })}</div>
            <div className="text-sm text-lilac">{t('svi.body')}</div>
          </div>
        </div>
        <p className="text-sm">{t('svi.pick')}</p>
        <ul className="grid grid-cols-2 gap-1 sm:grid-cols-3">
          {list.map((i) => {
            const on = pick.includes(i.id);
            return (
              <li key={i.id}>
                <button aria-pressed={on} onClick={() => toggle(i.id)} data-testid="surv-pick" className={`flex w-full items-center gap-1 border-4 p-1 text-left ${on ? 'border-gold bg-violet' : 'border-night bg-night/70'}`}>
                  <Portrait app={i.appearance} outfit={outfitSprite(i)} scale={1} />
                  <span className="min-w-0 flex-1 text-sm leading-tight"><b className="block truncate">{i.stage_name}</b><span className="text-xs text-lilac">{t('svi.skill')} {skillRank(i)}</span></span>
                  {on && <PxIcon name="check" />}
                </button>
              </li>
            );
          })}
        </ul>
        <p className="text-xs text-lilac">{t('svi.fx')}</p>
      </div>
    </Modal>
  );
}
