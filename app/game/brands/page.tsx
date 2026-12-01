'use client';
import { BrandOfferCard } from '@/ui/game/BrandOfferCard';
import { idolTag } from '@/engine/idol';
import { useState } from 'react';
import { brands } from '@/data/catalog';
import type { Brand } from '@/data/schemas';
import { appeal, brandById } from '@/engine/brands';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { BrandLogo } from '@/ui/game/assets';
import { Card, PageTitle, Portrait, Tag, useGameT } from '@/ui/game/kit';

const TIER_TONE = { 1: 'violet', 2: 'sky', 3: 'gold' } as const;

function BrandHead({ b, stacked }: { b: Brand; stacked?: boolean }) {
  const { t } = useGameT();
  return (
    <div className={stacked ? 'flex flex-col items-center gap-1 text-center' : 'flex items-center gap-2'}>
      <BrandLogo brand={b} scale={2} />
      <div className="min-w-0">
        <div className={stacked ? 'font-bold leading-tight' : 'truncate font-bold'}>{b.name}</div>
        <div className={`flex flex-wrap gap-1 text-xs ${stacked ? 'justify-center' : ''}`}>
          <Tag>{t(`brandcat.${b.category}`)}</Tag>
          <Tag tone={TIER_TONE[b.tier as 1 | 2 | 3]}>{t(`brandtier.${b.tier}`)}</Tag>
        </div>
      </div>
    </div>
  );
}

/** Brand ambassador: tawaran, kontrak aktif, dan katalog semua brand (fiktif). */
export default function BrandsPage() {
  const { t, money, num } = useGameT();
  const s = useGame((x) => x.state)!;
  const dispatch = useGame((x) => x.dispatch);
  const offers = s.brand_offers ?? [];
  const deals = s.brand_deals ?? [];
  const [tab, setTab] = useState<'offers' | 'active' | 'all'>(offers.length ? 'offers' : deals.length ? 'active' : 'all');
  const roster = Object.values(s.idols).filter((i) => i.agency_id === s.player_agency_id && (i.status === 'active' || i.status === 'trainee'));
  const best = Math.max(0, ...roster.map((i) => appeal(s, i)));
  const [cat, setCat] = useState<string>('');
  const cats = [...new Set(brands().map((b) => b.category))];
  const all = [...brands()].filter((b) => !cat || b.category === cat).sort((a, b) => a.min_appeal - b.min_appeal || a.fee_week - b.fee_week);
  return (
    <div className="flex flex-col gap-3">
      <PageTitle icon="crown">{t('brand.title')}</PageTitle>
      <div className="grid grid-cols-3 gap-1" role="tablist">
        {(['offers', 'active', 'all'] as const).map((k) => (
          <button key={k} role="tab" aria-selected={tab === k} className={`min-h-11 border-2 font-bold ${tab === k ? 'border-gold bg-violet text-gold' : 'border-violet bg-night'}`} onClick={() => setTab(k)}>
            {t(`brand.tab.${k}`)} {k === 'offers' ? offers.length : k === 'active' ? deals.length : brands().length}
          </button>
        ))}
      </div>

      {tab === 'offers' && (offers.length ? (
        <div className="grid gap-2 sm:grid-cols-2">
          {offers.map((o) => (
            <Card key={o.id}><BrandOfferCard s={s} o={o} /></Card>
          ))}
        </div>
      ) : <p className="text-lilac">{t('brand.noOffers')}</p>)}

      {tab === 'active' && (deals.length ? (
        <div className="grid gap-2 sm:grid-cols-2">
          {deals.map((d) => {
            const b = brandById(d.brand_id);
            const i = s.idols[d.idol_id];
            if (!b || !i) return null;
            const pct = Math.min(100, ((s.week - d.start) / Math.max(1, d.end - d.start)) * 100);
            return (
              <Card key={d.id}>
                <BrandHead b={b} />
                <div className="mt-2 flex items-center gap-2 text-sm">
                  <Portrait app={i.appearance} outfit={outfitSprite(i)} scale={1} />
                  <span className="flex-1 font-bold text-pink">{idolTag(s, i)}</span>
                  <span className="text-gold">{money(d.fee_week)} / {t('brand.week')}</span>
                </div>
                <div className="mt-1 h-2 bg-night" aria-hidden><div className="h-full bg-mint" style={{ width: `${pct}%` }} /></div>
                <div className="text-xs text-lilac">{t('brand.left', { n: Math.max(0, d.end - s.week) })}</div>
              </Card>
            );
          })}
        </div>
      ) : <p className="text-lilac">{t('brand.noActive')}</p>)}

      {tab === 'all' && (
        <>
          <p className="text-sm">{t('brand.yourAppeal', { v: num(best) })}</p>
          <div className="flex gap-1 overflow-x-auto pb-1" role="tablist" aria-label={t('brand.filter')}>
            {['', ...cats].map((c) => (
              <button key={c || 'all'} role="tab" aria-selected={cat === c} className={`shrink-0 border-2 px-2 py-1 text-sm ${cat === c ? 'border-gold bg-violet text-gold' : 'border-violet bg-night'}`} onClick={() => setCat(c)}>
                {c ? t(`brandcat.${c}`) : t('common.all')}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {all.map((b) => {
              const reach = best >= b.min_appeal;
              const holder = deals.find((d) => d.brand_id === b.id);
              return (
                <div key={b.id} className={`border-2 p-2 ${holder ? 'border-gold bg-violet' : 'border-violet bg-night'} ${reach || holder ? '' : 'opacity-60'}`}>
                  <BrandHead b={b} stacked />
                  <div className="mt-1 text-center text-xs text-lilac">{t('brand.need', { v: num(b.min_appeal) })} · ~{money(b.fee_week)}/{t('brand.week')}</div>
                  {holder && <div className="text-center text-xs text-gold">★ {(s.idols[holder.idol_id] ? idolTag(s, s.idols[holder.idol_id]!) : undefined)}</div>}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
