'use client';
import type { GameState } from '@/engine';
import { gigById } from '@/engine/gigs';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { Logo } from './assets';
import { Modal, Portrait, PxIcon, Tag, useGameT } from './kit';

const PROMO_ICON: Record<string, string> = { challenge: 'dance-shoe', content: 'tv', magazine: 'camera', festival: 'concert', fanmeeting: 'gift' };

/** Daftar tawaran promosi/kerja yang masuk (bukan berdasarkan level). */
export function PromoOffers({ s, groupId, onlyNew }: { s: GameState; groupId?: string; onlyNew?: boolean }) {
  const { t, money } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const list = (s.promo_offers ?? []).filter((o) => (!groupId || (o.target === 'group' && o.target_id === groupId)) && (!onlyNew || o.created === s.week));
  if (!list.length) return <p className="flex items-center gap-2 text-sm text-lilac"><PxIcon name="news" /> {t('po.none')}</p>;
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {list.map((o) => {
        const gig = o.kind === 'gig' ? gigById(o.ref) : undefined;
        const g = o.target === 'group' ? s.groups[o.target_id] : undefined;
        const i = o.target === 'solo' ? s.idols[o.target_id] : undefined;
        return (
          <div key={o.id} className="px-pop flex flex-col gap-1.5 border-2 border-gold bg-night/70 p-2">
            <div className="flex items-center gap-2">
              <PxIcon name={gig?.icon ?? PROMO_ICON[o.ref] ?? 'star'} scale={2} />
              <div className="min-w-0 flex-1">
                <div className="font-bold">{gig ? t(`gig.${o.ref}`) : t(`promo.${o.ref}`).replace(/ \(.*\)$/, '')}</div>
                <div className="flex flex-wrap gap-1 text-xs">
                  {gig ? <Tag tone="gold">+{money(o.fee)}</Tag> : <Tag tone="mint">{t('po.special')}</Tag>}
                  {gig && <Tag>−{gig.stamina} {t('cond.stamina')}</Tag>}
                  <Tag tone="violet">{o.expires - s.week > 0 ? t('brand.expires', { n: o.expires - s.week }) : t('po.lastWeek')}</Tag>
                </div>
              </div>
              {g && <Logo name={g.name} color={g.official_colors[0]!} style={g.logo_style} scale={1} />}
              {i && <span className="flex flex-col items-center text-xs"><Portrait app={i.appearance} outfit={outfitSprite(i)} scale={1} />{i.stage_name}</span>}
            </div>
            {!gig && <p className="text-xs text-lilac">{t(`promo.${o.ref}.d`)}</p>}
            <div className="flex gap-2">
              <button className="px-btn flex-1" onClick={() => dispatch({ type: 'accept_promo_offer', offer_id: o.id })} data-testid="po-accept"><PxIcon name="check" /> {t('choice.accept')}</button>
              <button className="px-btn secondary flex-1" onClick={() => dispatch({ type: 'decline_promo_offer', offer_id: o.id })}><PxIcon name="cross" /> {t('choice.decline')}</button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Pop-up tawaran promosi/kerja berbayar yang baru masuk minggu ini (terima / tolak / nanti). */
export function PromoOfferModal({ s, onDone }: { s: GameState; onDone: () => void }) {
  const { t } = useGameT();
  if (!(s.promo_offers ?? []).some((o) => o.created === s.week)) return null;
  return (
    <Modal title={t('po.newTitle')} onClose={onDone} wide actions={<button className="px-btn secondary" onClick={onDone} data-testid="po-later">{t('brand.later')}</button>}>
      <p className="mb-2 text-sm text-lilac">{t('po.newInfo')}</p>
      <PromoOffers s={s} onlyNew />
    </Modal>
  );
}
