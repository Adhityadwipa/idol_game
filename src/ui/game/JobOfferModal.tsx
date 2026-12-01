'use client';
import { useState } from 'react';
import type { GameState, Offer } from '@/engine';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { Modal, Portrait, PxIcon, Tag, useGameT } from './kit';

export const OFFER_ICON: Record<Offer['kind'], string> = {
  drama: 'film', movie: 'film', web_drama: 'film', ost: 'music', mc: 'mic', dj: 'radio', model: 'camera', magazine: 'camera', fashion_week: 'outfit',
  cf: 'camera', musical: 'ticket', variety: 'tv', reality: 'tv', radio: 'radio', voice: 'mic',
};

/** Pop-up tawaran kerja di luar idol (aktor, MC, model, DJ radio, dll.) yang baru masuk minggu ini. */
export function JobOfferModal({ s }: { s: GameState }) {
  const { t, money } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const [later, setLater] = useState<number | null>(null);
  const fresh = s.offers.filter((o) => o.active_until === undefined && o.created === s.week);
  if (!fresh.length || later === s.week) return null;
  return (
    <Modal title={t('job.title')} onClose={() => setLater(s.week)} actions={<button className="px-btn secondary" onClick={() => setLater(s.week)} data-testid="job-later">{t('brand.later')}</button>}>
      <p className="mb-2 text-sm text-lilac">{t('job.info')}</p>
      <ul className="flex flex-col gap-2">
        {fresh.map((o) => {
          const i = s.idols[o.idol_id];
          if (!i) return null;
          return (
            <li key={o.id} className="flex flex-col gap-1.5 border-4 border-gold bg-night/70 p-2" data-testid="job-offer">
              <div className="flex items-center gap-2">
                <PxIcon name={OFFER_ICON[o.kind] ?? 'star'} scale={2} />
                <div className="min-w-0 flex-1">
                  <b className="block">{t(`offer.${o.kind}`)}</b>
                  <span className="flex flex-wrap gap-1 text-xs">
                    <Tag tone="gold">+{money(o.fee)}</Tag>
                    <Tag>{t('job.weeks', { n: o.weeks })}</Tag>
                    <Tag tone="pink">+{o.fame} fame</Tag>
                  </span>
                </div>
                <span className="flex flex-col items-center text-xs"><Portrait app={i.appearance} outfit={outfitSprite(i)} scale={1} />{i.stage_name}</span>
              </div>
              <p className="text-xs text-lilac">{t(`job.d.${o.kind}`)}</p>
              <div className="flex gap-2">
                <button className="px-btn flex-1" onClick={() => dispatch({ type: 'accept_offer', offer_id: o.id })} data-testid="job-accept"><PxIcon name="check" /> {t('choice.accept')}</button>
                <button className="px-btn secondary" onClick={() => dispatch({ type: 'decline_offer', offer_id: o.id })}>{t('choice.decline')}</button>
              </div>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}
