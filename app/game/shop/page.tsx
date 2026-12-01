'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { hair as hairCat, makeup as makeupCat, outfits } from '@/data/catalog';
import { ConceptSchema, type Outfit } from '@/data/schemas';
import { balance } from '@/engine/core';
import { GACHA_RARITIES, gachaPool, outfitLine, owns, type GachaBanner } from '@/engine/style';
import { useGame } from '@/game/store';
import { composeCharacter, DEFAULT_APPEARANCE, type Appearance } from '@/sprites/character';
import { SpriteCanvas } from '@/ui/SpriteCanvas';
import { conceptStyle, inkOn } from '@/ui/game/conceptStyle';
import { Card, PageTitle, PxIcon, Tag, useGameT } from '@/ui/game/kit';

type TabId = 'gacha' | 'outfit' | 'hair' | 'makeup';
type Line = 'girl' | 'boy' | 'unisex';
const PER = 24;
const RARITY_COLOR: Record<string, string> = { Common: '#B39DDB', Rare: '#4FA3FF', Epic: '#FF6FA8', Legendary: '#FFC857' };
const LINE_ICON: Record<string, string> = { girl: 'female', boy: 'male', all: 'outfit', unisex: 'fans' };
const MANNEQUIN: Record<'girl' | 'boy', Appearance> = {
  girl: { ...DEFAULT_APPEARANCE, feminine: true, hairStyle: 'long-straight', hairColor: '#3A2418' },
  boy: { ...DEFAULT_APPEARANCE, feminine: false, hairStyle: 'slicked-back', hairColor: '#2B1D16' },
};
const mannequinFor = (o: Outfit) => MANNEQUIN[outfitLine(o) === 'boy' ? 'boy' : 'girl'];

/** Kartu outfit kecil dengan sprite manekin. */
function OutfitThumb({ o, scale = 2 }: { o: Outfit; scale?: number }) {
  const app = mannequinFor(o);
  return <SpriteCanvas cacheKey={`shop|${o.id}|${app.feminine}`} frames={() => [composeCharacter(app, o.sprite, 'idle', 0)]} scale={scale} />;
}

export default function ShopPage() {
  const { t, money } = useGameT();
  const s = useGame((x) => x.state)!;
  const dispatch = useGame((x) => x.dispatch);
  const cash = s.agencies[s.player_agency_id]!.money;
  const [tab, setTab] = useState<TabId>('gacha');
  const [banner, setBanner] = useState<GachaBanner>('girl');
  const [line, setLine] = useState<Line | ''>('');
  const [concept, setConcept] = useState('');
  const [page, setPage] = useState(1);
  const [reveal, setReveal] = useState(0); // naik tiap tarikan agar animasi kartu diputar ulang
  const g = balance.gacha;
  const gs = s.gacha ?? { pulls: 0, pity: 0, last: [] };

  const pool = useMemo(() => gachaPool(banner), [banner]);
  const poolCount = Object.fromEntries(GACHA_RARITIES.map((r) => [r, pool.filter((o) => o.rarity === r).length]));
  const exclusive = pool.filter((o) => o.unlock === 'gacha').length;
  const shopList = useMemo(
    () => outfits().filter((o) => o.unlock === 'shop' && (!line || outfitLine(o) === line) && (!concept || o.concept === concept)).sort((a, b) => a.price - b.price),
    [line, concept],
  );
  const hairList = [...hairCat()].filter((h) => h.rarity !== 'Legendary').sort((a, b) => a.price - b.price);
  const mkList = [...makeupCat()].sort((a, b) => a.price - b.price);
  const len = tab === 'outfit' ? shopList.length : tab === 'hair' ? hairList.length : mkList.length;
  const pages = Math.max(1, Math.ceil(len / PER));
  const cur = Math.min(page, pages);
  const slice = <T,>(a: T[]) => a.slice((cur - 1) * PER, cur * PER);
  const ownedOutfits = outfits().filter((o) => owns(s, o.id)).length;

  const pull = (count: 1 | 10) => {
    dispatch({ type: 'gacha_pull', count, banner });
    setReveal((n) => n + 1);
  };
  const BuyBtn = ({ id, price }: { id: string; price: number }) =>
    owns(s, id) ? <Tag tone="mint">✓ {t('shop.owned')}</Tag> : (
      <button className="px-btn secondary w-full" disabled={cash < price} onClick={() => dispatch({ type: 'buy_item', item_id: id })}>{money(price)}</button>
    );

  return (
    <div className="flex flex-col gap-3">
      <PageTitle icon="outfit" right={<Tag tone="gold">{t('shop.collection', { n: ownedOutfits, total: outfits().length })}</Tag>}>{t('nav.shop')}</PageTitle>
      <div className="grid grid-cols-4 gap-1" role="tablist">
        {(['gacha', 'outfit', 'hair', 'makeup'] as TabId[]).map((k) => (
          <button key={k} role="tab" aria-selected={tab === k} data-testid={`shop-tab-${k}`} className={`px-btn ${tab === k ? '' : 'secondary'}`} onClick={() => { setTab(k); setPage(1); }}>
            <PxIcon name={k === 'gacha' ? 'gift' : k} /> {t(`shop.tab.${k}`)}
          </button>
        ))}
      </div>
      <Link href="/game/dressing" className="px-btn secondary self-start"><PxIcon name="outfit" /> {t('shop.toDressing')}</Link>

      {tab === 'gacha' && (
        <>
          <div className="grid grid-cols-3 gap-2">
            {(['girl', 'boy', 'all'] as GachaBanner[]).map((b) => (
              <button key={b} data-testid={`gacha-banner-${b}`} aria-pressed={banner === b} onClick={() => setBanner(b)}
                className={`flex flex-col items-center gap-1 border-4 p-2 ${banner === b ? 'border-gold' : 'border-night'}`}
                style={{ background: b === 'girl' ? 'linear-gradient(#FF6FA8,#7A3B8F)' : b === 'boy' ? 'linear-gradient(#4FA3FF,#2E2A6B)' : 'linear-gradient(#FFC857,#B0457A)' }}>
                <PxIcon name={LINE_ICON[b]!} scale={3} />
                <b className="text-snow">{t(`shop.banner.${b}`)}</b>
              </button>
            ))}
          </div>
          <Card>
            <h2 className="mb-2 text-xl font-bold text-gold">{t('shop.rates')}</h2>
            <ul className="flex flex-col gap-1 text-sm">
              {GACHA_RARITIES.map((r) => (
                <li key={r} className="flex items-center gap-2">
                  <span className="w-24 font-bold" style={{ color: RARITY_COLOR[r] }}>{r}</span>
                  <span className="h-3 flex-1 bg-night"><span className="block h-3" style={{ width: `${Math.max(2, g.rates[r] * 100)}%`, background: RARITY_COLOR[r] }} /></span>
                  <b className="w-12 text-right">{Math.round(g.rates[r] * 100)}%</b>
                  <span className="w-20 text-right text-xs text-lilac">{t('shop.items', { n: poolCount[r] ?? 0 })}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-sm text-lilac">{t('shop.rules', { pity: g.pity_legendary, ex: exclusive })}</p>
            <p className="mt-1 text-sm font-bold text-gold" data-testid="gacha-pity">{t('shop.pity', { n: g.pity_legendary - gs.pity })}</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button className="px-btn secondary" data-testid="gacha-1" disabled={cash < g.cost_single} onClick={() => pull(1)}>{t('shop.pull1')} · {money(g.cost_single)}</button>
              <button className="px-btn gold" data-testid="gacha-10" disabled={cash < g.cost_ten} onClick={() => pull(10)}>{t('shop.pull10')} · {money(g.cost_ten)}</button>
            </div>
          </Card>
          {gs.last.length > 0 && (
            <Card>
              <h2 className="mb-2 text-xl font-bold text-gold">{t('shop.result')}</h2>
              <div key={reveal} className="grid grid-cols-2 gap-2 sm:grid-cols-5" data-testid="gacha-result">
                {gs.last.map((x, k) => {
                  const o = outfits().find((y) => y.id === x.id);
                  if (!o) return null;
                  const c = RARITY_COLOR[x.rarity] ?? '#B39DDB';
                  return (
                    <div key={k} className="flex flex-col items-center gap-1 border-4 bg-night/70 p-2 text-center" style={{ borderColor: c, boxShadow: x.rarity === 'Legendary' || x.rarity === 'Epic' ? `0 0 12px ${c}` : undefined, animation: 'px-pop .35s both', animationDelay: `${k * 90}ms` }}>
                      <span className="px-1 text-xs font-bold" style={{ background: c, color: inkOn(c) }}>{x.rarity}</span>
                      <OutfitThumb o={o} />
                      <span className="text-xs leading-tight">{o.name}</span>
                      {x.dupe ? <span className="text-xs text-lilac">{t('shop.dupe', { m: money(x.refund) })}</span> : <Tag tone="mint">{t('shop.new')}</Tag>}
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
        </>
      )}

      {tab === 'outfit' && (
        <>
          <div className="grid grid-cols-4 gap-1">
            {(['', 'girl', 'boy', 'unisex'] as const).map((l) => (
              <button key={l || 'all'} aria-pressed={line === l} className={`px-btn ${line === l ? '' : 'secondary'}`} onClick={() => { setLine(l); setPage(1); }}>
                <PxIcon name={LINE_ICON[l || 'all']!} /> {l ? t(`dr.line.${l}`) : t('dr.fit.all')}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1">
            {['', ...ConceptSchema.options].map((c) => {
              const col = c ? conceptStyle(c).color : '#3B2F5C';
              return (
                <button key={c || 'all'} aria-pressed={concept === c} onClick={() => { setConcept(c); setPage(1); }}
                  className={`min-h-11 border-4 px-2 text-sm font-bold ${concept === c ? 'border-snow' : 'border-night'}`} style={{ background: col, color: inkOn(col) }}>
                  {c || t('dr.fit.all')}
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {slice(shopList).map((o) => (
              <div key={o.id} className="flex flex-col items-center gap-1 bg-night/60 p-2 text-center">
                <OutfitThumb o={o} />
                <div className="flex flex-wrap justify-center gap-1 text-xs">
                  <span className="px-1 font-bold" style={{ background: conceptStyle(o.concept).color, color: inkOn(conceptStyle(o.concept).color) }}>{o.concept}</span>
                  <span className="px-1 font-bold" style={{ background: RARITY_COLOR[o.rarity], color: inkOn(RARITY_COLOR[o.rarity]!) }}>{o.rarity}</span>
                </div>
                <div className="text-sm leading-tight">{o.name}</div>
                <div className="text-xs text-lilac">{o.usage} · {t('dr.bonus', { c: o.bonus.concept_points, l: o.bonus.look_points })}</div>
                <BuyBtn id={o.id} price={o.price} />
              </div>
            ))}
          </div>
        </>
      )}

      {tab === 'hair' && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {slice(hairList).map((h) => (
            <div key={h.id} className="flex flex-col items-center gap-1 bg-night/60 p-2 text-center">
              <SpriteCanvas cacheKey={`shoph|${h.id}`} frames={() => [composeCharacter({ ...MANNEQUIN.girl, hairStyle: h.sprite.style, hairColor: h.sprite.color }, null, 'idle', 0)]} scale={2} />
              <div className="text-sm leading-tight">{h.style}</div>
              <div className="flex items-center gap-1 text-xs"><span className="inline-block h-3 w-3 border border-night" style={{ background: h.color.hex }} /> {h.color.name}</div>
              <BuyBtn id={h.id} price={h.price} />
            </div>
          ))}
        </div>
      )}

      {tab === 'makeup' && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {slice(mkList).map((m) => (
            <div key={m.id} className="flex flex-col items-center gap-1 bg-night/60 p-2 text-center">
              <PxIcon name="makeup" scale={3} />
              <div className="text-sm leading-tight">{m.type} · {m.style}</div>
              <div className="text-xs text-lilac">{m.color_label}</div>
              <BuyBtn id={m.id} price={m.price} />
            </div>
          ))}
        </div>
      )}

      {tab !== 'gacha' && pages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button className="px-btn secondary" disabled={cur <= 1} onClick={() => setPage(cur - 1)} aria-label={t('shop.prev')}>◀</button>
          <span>{cur} / {pages}</span>
          <button className="px-btn secondary" disabled={cur >= pages} onClick={() => setPage(cur + 1)} aria-label={t('shop.next')}>▶</button>
        </div>
      )}
    </div>
  );
}
