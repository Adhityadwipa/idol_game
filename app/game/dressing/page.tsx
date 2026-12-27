'use client';
import { hairFits } from '@/engine/idol';
import { idolTag } from '@/engine/idol';
import { useMemo, useState } from 'react';
import { hair as hairCat, makeup as makeupCat, outfits } from '@/data/catalog';
import { ConceptSchema, RaritySchema, UsageSchema, type Outfit } from '@/data/schemas';
import { makeupLayers, outfitFits, outfitLine, outfitSprite, owns } from '@/engine/style';
import { conceptStyle, HAIR_GROUPS, inkOn } from '@/ui/game/conceptStyle';
import { composeCharacter } from '@/sprites/character';
import { ACCESSORY_TYPES, isAccessoryType } from '@/sprites/headwear';
import { hexToRgba } from '@/sprites/color';
import { useGame } from '@/game/store';
import { SpriteCanvas } from '@/ui/SpriteCanvas';
import { Card, PageTitle, Portrait, PxIcon, Tag, useGameT } from '@/ui/game/kit';

type TabId = 'outfit' | 'hair' | 'accessory' | 'makeup';
const PER = 24;

function colorDistance(a: string, b: string) {
  const x = hexToRgba(a) >>> 8;
  const y = hexToRgba(b) >>> 8;
  return Math.hypot(((x >> 16) & 255) - ((y >> 16) & 255), ((x >> 8) & 255) - ((y >> 8) & 255), (x & 255) - (y & 255));
}

export default function DressingPage() {
  const { t, money } = useGameT();
  const s = useGame((x) => x.state)!;
  const dispatch = useGame((x) => x.dispatch);
  const roster = Object.values(s.idols).filter((i) => i.agency_id === s.player_agency_id && i.status !== 'left' && i.status !== 'candidate');
  const [idolId, setIdolId] = useState(roster[0]?.id ?? '');
  const idol = s.idols[idolId];
  const [tab, setTab] = useState<TabId>('outfit');
  const [zoom, setZoom] = useState(6);
  const [side, setSide] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [compare, setCompare] = useState<string[]>([]);
  const [f, setF] = useState({ concept: '', usage: '', rarity: '', owned: '', color: '', fit: 'match', hairCat: '', mkType: '' });
  const [page, setPage] = useState(1);
  const groups = Object.values(s.groups).filter((g) => g.agency_id === s.player_agency_id && g.status !== 'disbanded');
  const group = idol ? groups.find((g) => g.member_ids.includes(idol.id)) : undefined;

  const list = useMemo(() => {
    const all = outfits();
    return all.filter(
      (o) =>
        (f.fit === 'all' || (f.fit === 'match' ? !idol || outfitFits(o, idol) : outfitLine(o) === f.fit)) &&
        (!f.concept || o.concept === f.concept) &&
        (!f.usage || o.usage === f.usage) &&
        (!f.rarity || o.rarity === f.rarity) &&
        (!f.owned || (f.owned === 'yes') === owns(s, o.id)) &&
        (!f.color || o.palette.hex.some((h) => colorDistance(h, f.color) < 90)),
    ).sort((a, b) => a.price - b.price); // termurah → termahal
  }, [f, s, idol]);

  const hairLine = (st: string) => (hairFits(st, true) && hairFits(st, false) ? 'unisex' : hairFits(st, true) ? 'girl' : 'boy');
  const hairList = hairCat()
    .filter((h) => f.fit === 'all' || (f.fit === 'match' ? !idol || hairFits(h.sprite.style, idol.appearance.feminine) : hairLine(h.sprite.style) === f.fit))
    .filter((h) => !f.hairCat || (HAIR_GROUPS[f.hairCat] ?? []).includes(h.sprite.style))
    .sort((a, b) => a.price - b.price);
  const isAcc = tab === 'accessory';
  const makeupList = [...makeupCat()].filter((m) => isAccessoryType(m.type) === isAcc && (!f.mkType || m.type === f.mkType)).sort((a, b) => a.price - b.price);
  // jumlah per konsep (mengikuti filter lini) untuk grid kategori
  const lineOk = (o: Outfit) => f.fit === 'all' || (f.fit === 'match' ? !idol || outfitFits(o, idol) : outfitLine(o) === f.fit);
  const conceptCount = Object.fromEntries(ConceptSchema.options.map((c) => [c, outfits().filter((o) => o.concept === c && lineOk(o)).length]));
  if (!idol) return <p className="text-lilac">{t('tut.recruit')}</p>;
  const previewOutfit = preview ? outfits().find((o) => o.id === preview) : undefined;
  const look = previewOutfit?.sprite ?? outfitSprite(idol);
  const anim = side ? 'walk' : 'idle';
  const pages = Math.max(1, Math.ceil((tab === 'outfit' ? list.length : tab === 'hair' ? hairList.length : makeupList.length) / PER));
  const cur = Math.min(page, pages);
  const setFilter = (k: keyof typeof f, v: string) => {
    setF({ ...f, [k]: v });
    setPage(1);
  };

  const OutfitTile = ({ o }: { o: Outfit }) => {
    const own = owns(s, o.id);
    const shop = o.unlock === 'shop';
    return (
      <div className={`flex flex-col items-center gap-1 bg-night/60 p-2 text-center ${idol.equipped_outfit_id === o.id ? 'outline outline-4 outline-pink' : ''}`}>
        <button onClick={() => setPreview(o.id)} aria-label={o.name}>
          <SpriteCanvas cacheKey={`dr|${o.id}|${idol.appearance.feminine}`} frames={() => [composeCharacter({ ...idol.appearance, makeup: [] }, o.sprite, 'idle', 0)]} scale={2} />
        </button>
        <div className="flex flex-wrap justify-center gap-1 text-xs">
          <span className="px-1 font-bold" style={{ background: conceptStyle(o.concept).color, color: inkOn(conceptStyle(o.concept).color) }}>{o.concept}</span>
          <span className={`px-1 font-bold ${outfitLine(o) === 'girl' ? 'bg-pink text-snow' : outfitLine(o) === 'boy' ? 'bg-sky text-[#1b1429]' : 'bg-mint text-[#1b1429]'}`} title={t(`dr.line.${outfitLine(o)}`)}>{outfitLine(o) === 'girl' ? '♀' : outfitLine(o) === 'boy' ? '♂' : '⚥'}</span>
        </div>
        <div className="text-sm leading-tight">{o.name}</div>
        <div className="flex items-center gap-1 text-xs">
          {o.palette.hex.map((h) => <span key={h} className="inline-block h-3 w-3 border border-night" style={{ background: h }} />)} {o.palette.name}
        </div>
        <div className="flex flex-wrap justify-center gap-1 text-xs">
          <Tag>{o.usage}</Tag>
          <Tag tone={o.rarity === 'Legendary' ? 'gold' : o.rarity === 'Epic' ? 'pink' : o.rarity === 'Rare' ? 'sky' : 'violet'}>{o.rarity}</Tag>
        </div>
        <div className="text-xs text-lilac">{t('dr.bonus', { c: o.bonus.concept_points, l: o.bonus.look_points })}</div>
        {!outfitFits(o, idol) ? (
          <span className="text-xs text-ruby">{t(outfitLine(o) === 'girl' ? 'dr.onlyGirl' : 'dr.onlyBoy')}</span>
        ) : own ? (
          <button className="px-btn w-full" onClick={() => dispatch({ type: 'equip_outfit', idol_id: idol.id, outfit_id: o.id })}>{t('dr.wear')}</button>
        ) : shop ? (
          <button className="px-btn secondary w-full" disabled={s.agencies[s.player_agency_id]!.money < o.price} onClick={() => dispatch({ type: 'buy_item', item_id: o.id })}>{money(o.price)}</button>
        ) : (
          <span className="text-xs text-gold">{t(`dr.unlock.${o.unlock}`)}</span>
        )}
        <label className="flex items-center gap-1 text-xs">
          <input type="checkbox" checked={compare.includes(o.id)} onChange={() => setCompare((c) => (c.includes(o.id) ? c.filter((x) => x !== o.id) : [...c, o.id].slice(-2)))} /> {t('dr.compare')}
        </label>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <PageTitle icon="outfit">{t('nav.dressing')}</PageTitle>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {roster.map((i) => (
          <button key={i.id} className={`flex shrink-0 items-center gap-1 border-4 p-1 ${i.id === idolId ? 'border-pink' : 'border-night'}`} onClick={() => { setIdolId(i.id); setPreview(null); }} aria-pressed={i.id === idolId}>
            <Portrait app={i.appearance} outfit={outfitSprite(i)} scale={1} /> {idolTag(s, i)}
          </button>
        ))}
      </div>
      <div className="grid gap-3 lg:grid-cols-[auto_1fr]">
        <Card className="flex flex-col items-center gap-2 lg:sticky lg:top-16 lg:self-start">
          <SpriteCanvas cacheKey={`drbig|${JSON.stringify([idol.appearance, look, anim])}`} frames={() => (side ? [0, 1, 2, 3] : [0, 1]).map((k) => composeCharacter(idol.appearance, look, anim, k))} fps={side ? 6 : 2} scale={zoom} lazy={false} />
          <div className="flex flex-wrap justify-center gap-2">
            {[4, 6, 8].map((z) => <button key={z} className={`px-btn ${zoom === z ? '' : 'secondary'}`} onClick={() => setZoom(z)}>×{z}</button>)}
            <button className="px-btn secondary" onClick={() => setSide(!side)}>{side ? t('dr.front') : t('dr.side')}</button>
          </div>
          {previewOutfit && <p className="max-w-56 text-center text-sm text-gold">{t('dr.previewing')}: {previewOutfit.name}</p>}
          {group && idol.equipped_outfit_id && (
            <button className="px-btn secondary" onClick={() => dispatch({ type: 'apply_group_outfit', group_id: group.id, outfit_id: idol.equipped_outfit_id! })}>{t('dr.applyAll', { group: group.name })}</button>
          )}
          {group && <button className="px-btn secondary" onClick={() => setFilter('color', group.official_colors[0]!)}>{t('dr.groupColor')}</button>}
          <button className="px-btn secondary" onClick={() => dispatch({ type: 'equip_outfit', idol_id: idol.id, outfit_id: null })}>{t('dr.remove')}</button>
        </Card>
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            {(['outfit', 'hair', 'accessory', 'makeup'] as TabId[]).map((k) => <button key={k} className={`px-btn ${tab === k ? '' : 'secondary'}`} onClick={() => { setTab(k); setFilter('mkType', ''); }}>{t(`dr.tab.${k}`)}</button>)}
          </div>
          {/* lini: cocok untuk idol ini / girl group / boy group / unisex / semua */}
          <div className="grid grid-cols-5 gap-1" role="tablist" aria-label={t('dr.f.fit')}>
            {([['match', idol.appearance.feminine ? 'female' : 'male', t('dr.fit.match')], ['girl', 'female', t('dr.line.girl')], ['boy', 'male', t('dr.line.boy')], ['unisex', 'fans', t('dr.line.unisex')], ['all', 'outfit', t('dr.fit.all')]] as const).map(([v, ic, label]) => (
              <button key={v} role="tab" aria-selected={f.fit === v} className={`flex min-h-12 flex-col items-center justify-center gap-0.5 border-2 text-xs leading-tight ${f.fit === v ? 'border-gold bg-violet text-gold' : 'border-violet bg-night'}`} onClick={() => setFilter('fit', v)}>
                <PxIcon name={ic} /> {label}
              </button>
            ))}
          </div>
          {tab === 'outfit' && (
            <>
              <div className="grid grid-cols-3 gap-1 sm:grid-cols-5 xl:grid-cols-8" role="tablist" aria-label={t('dr.f.concept')}>
                <button role="tab" aria-selected={!f.concept} className={`flex min-h-12 flex-col items-center justify-center border-2 text-xs ${!f.concept ? 'border-gold bg-violet text-gold' : 'border-violet bg-night'}`} onClick={() => setFilter('concept', '')}>
                  <PxIcon name="star" /> {t('common.all')}
                </button>
                {ConceptSchema.options.map((c) => {
                  const st = conceptStyle(c);
                  const on = f.concept === c;
                  return (
                    <button key={c} role="tab" aria-selected={on} className={`relative flex min-h-12 flex-col items-center justify-center border-2 text-xs leading-tight ${on ? 'border-gold' : 'border-violet'}`} style={{ background: on ? st.color : `color-mix(in srgb, ${st.color} 28%, #1b1429)`, color: on ? inkOn(st.color) : undefined }} onClick={() => setFilter('concept', c)}>
                      <PxIcon name={st.icon} /> <span className="truncate">{c}</span>
                      <span className="absolute top-0 right-0.5 text-[0.6rem] opacity-80">{conceptCount[c]}</span>
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {(['', ...UsageSchema.options] as string[]).map((u) => <button key={u || 'all'} className={`border px-2 py-1 text-xs ${f.usage === u ? 'border-gold bg-violet text-gold' : 'border-violet bg-night'}`} onClick={() => setFilter('usage', u)}>{u || t('dr.f.usage')}</button>)}
                <span className="mx-1 text-violet">|</span>
                {(['', ...RaritySchema.options] as string[]).map((r) => <button key={r || 'all'} className={`border px-2 py-1 text-xs ${f.rarity === r ? 'border-gold bg-violet text-gold' : 'border-violet bg-night'}`} onClick={() => setFilter('rarity', r)}>{r || t('dr.f.rarity')}</button>)}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {([['', t('dr.f.owned')], ['yes', t('dr.owned')], ['no', t('dr.notOwned')]] as const).map(([v, label]) => <button key={v || 'all'} className={`border px-2 py-1 text-xs ${f.owned === v ? 'border-gold bg-violet text-gold' : 'border-violet bg-night'}`} onClick={() => setFilter('owned', v)}>{label}</button>)}
                <label className="flex items-center gap-1 text-xs">
                  <input type="color" className="h-9 w-9" value={f.color || '#ff6fa8'} onChange={(e) => setFilter('color', e.target.value)} aria-label={t('dr.f.color')} /> {t('dr.f.color')}
                  {f.color && <button className="px-btn secondary" onClick={() => setFilter('color', '')}>✕</button>}
                </label>
                <span className="ml-auto text-sm text-lilac">{list.length} {t('dr.items')}</span>
              </div>
            </>
          )}
          {tab === 'hair' && (
            <div className="grid grid-cols-5 gap-1" role="tablist">
              {(['', 'long', 'short', 'tied', 'textured'] as const).map((k) => (
                <button key={k || 'all'} role="tab" aria-selected={f.hairCat === k} className={`flex min-h-12 flex-col items-center justify-center border-2 text-xs ${f.hairCat === k ? 'border-gold bg-violet text-gold' : 'border-violet bg-night'}`} onClick={() => setFilter('hairCat', k)}>
                  <PxIcon name="hair" /> {k ? t(`dr.hair.${k}`) : t('common.all')}
                </button>
              ))}
            </div>
          )}
          {(tab === 'makeup' || isAcc) && (
            <div className="flex gap-1 *:flex-1" role="tablist">
              {['', ...(isAcc ? ACCESSORY_TYPES : ['Lip', 'Eye', 'Brow', 'Cheek', 'Special'])].map((k) => (
                <button key={k || 'all'} role="tab" aria-selected={f.mkType === k} className={`flex min-h-12 flex-col items-center justify-center border-2 text-xs ${f.mkType === k ? 'border-gold bg-violet text-gold' : 'border-violet bg-night'}`} onClick={() => setFilter('mkType', k)}>
                  <PxIcon name={isAcc ? 'star' : 'makeup'} /> {k ? t(`dr.mk.${k}`) : t('common.all')}
                </button>
              ))}
            </div>
          )}
          {compare.length === 2 && tab === 'outfit' && (
            <Card>
              <h3 className="mb-2 font-bold text-gold">{t('dr.compare')}</h3>
              <div className="flex flex-wrap justify-around gap-3">
                {compare.map((id) => {
                  const o = outfits().find((x) => x.id === id)!;
                  return (
                    <div key={id} className="flex flex-col items-center">
                      <SpriteCanvas cacheKey={`cmp|${id}|${idol.id}`} frames={() => [composeCharacter(idol.appearance, o.sprite, 'idle', 0)]} scale={5} lazy={false} />
                      <b>{o.name}</b>
                      <span className="text-sm">{o.concept} · {o.usage} · {o.rarity}</span>
                      <span className="text-sm">+{o.bonus.concept_points} konsep · +{o.bonus.look_points} look</span>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
            {tab === 'outfit' && list.slice((cur - 1) * PER, cur * PER).map((o) => <OutfitTile key={o.id} o={o} />)}
            {tab === 'hair' &&
              hairList.slice((cur - 1) * PER, cur * PER).map((h) => {
                const own = owns(s, h.id);
                return (
                  <div key={h.id} className={`flex flex-col items-center gap-1 bg-night/60 p-2 text-center ${idol.equipped_hair_id === h.id ? 'outline outline-4 outline-pink' : ''}`}>
                    <SpriteCanvas cacheKey={`hr|${h.id}|${idol.appearance.skin}`} frames={() => [composeCharacter({ ...idol.appearance, hairStyle: h.sprite.style, hairColor: h.sprite.color }, look, 'idle', 0).cropLogical(2, 0, 20, 22)]} scale={3} />
                    <div className="text-sm">{h.style}</div>
                    <div className="flex items-center gap-1 text-xs">
                      {h.sprite.color.split('@')[0]!.split('/').map((c) => <span key={c} className="inline-block h-3 w-3 border border-night" style={{ background: c }} />)} {h.color.name}
                    </div>
                    {own ? (
                      <button className="px-btn w-full" onClick={() => dispatch({ type: 'equip_hair', idol_id: idol.id, hair_id: h.id })}>{t('dr.wear')}</button>
                    ) : h.rarity === 'Legendary' ? (
                      <span className="text-xs text-gold">{t('dr.unlock.award')}</span>
                    ) : (
                      <button className="px-btn secondary w-full" onClick={() => dispatch({ type: 'buy_item', item_id: h.id })}>{money(h.price)}</button>
                    )}
                  </div>
                );
              })}
            {(tab === 'makeup' || isAcc) &&
              makeupList.slice((cur - 1) * PER, cur * PER).map((m) => {
                const own = owns(s, m.id);
                const on = idol.equipped_makeup_ids?.includes(m.id);
                const next = on ? (idol.equipped_makeup_ids ?? []).filter((x) => x !== m.id) : [...(idol.equipped_makeup_ids ?? []), m.id];
                return (
                  <div key={m.id} className={`flex flex-col items-center gap-1 bg-night/60 p-2 text-center ${on ? 'outline outline-4 outline-pink' : ''}`}>
                    <SpriteCanvas cacheKey={`mk|${m.id}|${idol.id}`} frames={() => [composeCharacter({ ...idol.appearance, makeup: makeupLayers([m.id]) }, look, 'idle', 0).cropLogical(isAcc ? 0 : 4, isAcc ? 0 : 2, isAcc ? 24 : 16, isAcc ? 20 : 14)]} scale={isAcc ? 3 : 4} />
                    <div className="text-sm">{m.type} · {m.style}</div>
                    <div className="text-xs">{m.color_label}</div>
                    {own ? (
                      <button className="px-btn w-full" onClick={() => dispatch({ type: 'equip_makeup', idol_id: idol.id, makeup_ids: next })}>{on ? t('dr.remove') : t('dr.wear')}</button>
                    ) : (
                      <button className="px-btn secondary w-full" onClick={() => dispatch({ type: 'buy_item', item_id: m.id })}>{money(m.price)}</button>
                    )}
                  </div>
                );
              })}
          </div>
          <div className="flex items-center gap-3">
            <button className="px-btn secondary" disabled={cur <= 1} onClick={() => setPage(cur - 1)}>◀</button>
            <span>{cur} / {pages}</span>
            <button className="px-btn secondary" disabled={cur >= pages} onClick={() => setPage(cur + 1)}>▶</button>
          </div>
        </div>
      </div>
    </div>
  );
}
