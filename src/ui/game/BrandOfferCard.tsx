'use client';
import { Credit } from './Credit';
import { idolTag } from '@/engine/idol';
import { useState } from 'react';
import type { GameState } from '@/engine';
import { brandById } from '@/engine/brands';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { BrandLogo } from './assets';
import { Modal, Portrait, PxIcon, Tag, useGameT } from './kit';

type Offer = NonNullable<GameState['brand_offers']>[number];

/** Kartu tawaran brand: pilih durasi kontrak (pendek / standar / panjang), lalu terima atau tolak. */
export function BrandOfferCard({ s, o, onDone }: { s: GameState; o: Offer; onDone?: () => void }) {
  const { t, money } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const opts = o.options ?? [{ weeks: o.weeks, fee_week: o.fee_week }];
  const [pick, setPick] = useState(Math.min(1, opts.length - 1));
  const b = brandById(o.brand_id);
  const i = s.idols[o.idol_id];
  if (!b || !i) return null;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <BrandLogo brand={b} scale={2} />
        <div className="min-w-0 flex-1">
          <div className="font-bold">{b.name}</div>
          <div className="flex flex-wrap gap-1 text-xs"><Tag>{t(`brandcat.${b.category}`)}</Tag><Tag tone={b.tier === 3 ? 'gold' : b.tier === 2 ? 'sky' : 'violet'}>{t(`brandtier.${b.tier}`)}</Tag></div>
        </div>
      </div>
      <Credit s={s} idolId={i.id} label={t('credit.for')} />
      <p className="text-sm">{t('brand.wants', { name: idolTag(s, i) })} · <span className="text-lilac">{t('brand.expires', { n: Math.max(0, o.expires - s.week) })}</span></p>
      <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label={t('brand.length')}>
        {opts.map((op, k) => (
          <button key={k} role="radio" aria-checked={pick === k} className={`flex flex-col items-center border-2 p-1.5 text-center ${pick === k ? 'border-gold bg-violet' : 'border-violet bg-night'}`} onClick={() => setPick(k)} data-testid={`brand-opt-${k}`}>
            <span className="text-xs text-lilac">{t(`brand.len.${opts.length === 3 ? k : 1}`)}</span>
            <span className="font-bold">{t('common.weeks', { n: op.weeks })}</span>
            <span className="text-xs text-gold">{money(op.fee_week)}/{t('brand.week')}</span>
            <span className="text-xs text-mint">Σ {money(op.fee_week * op.weeks)}</span>
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <button className="px-btn flex-1" onClick={() => { void dispatch({ type: 'accept_brand', offer_id: o.id, option: pick }); onDone?.(); }} data-testid="brand-accept"><PxIcon name="check" /> {t('choice.accept')}</button>
        <button className="px-btn secondary flex-1" onClick={() => { void dispatch({ type: 'decline_brand', offer_id: o.id }); onDone?.(); }}><PxIcon name="cross" /> {t('choice.decline')}</button>
      </div>
    </div>
  );
}

/** Pop-up saat tawaran brand baru datang (bisa ditunda dengan "Nanti"). */
export function BrandOfferModal({ s }: { s: GameState }) {
  const { t } = useGameT();
  const [later, setLater] = useState<string[]>([]);
  const o = (s.brand_offers ?? []).find((x) => !later.includes(x.id) && (x.created ?? 0) >= s.week - 1);
  if (!o) return null;
  return (
    <Modal title={`${t('brand.newOffer')}`} onClose={() => setLater([...later, o.id])} actions={<button className="px-btn secondary" onClick={() => setLater([...later, o.id])}>{t('brand.later')}</button>}>
      <BrandOfferCard s={s} o={o} onDone={() => setLater([...later, o.id])} />
    </Modal>
  );
}
