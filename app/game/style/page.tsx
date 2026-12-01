'use client';
import Link from 'next/link';
import { idolTag } from '@/engine/idol';
import { useState } from 'react';
import { outfits } from '@/data/catalog';
import { STYLE_SLOTS, type StyleSlot } from '@/engine';
import { members } from '@/engine/group';
import { outfitFits, outfitSprite, owns } from '@/engine/style';
import { useGame } from '@/game/store';
import { composeCharacter } from '@/sprites/character';
import { SpriteCanvas } from '@/ui/SpriteCanvas';
import { conceptStyle, inkOn } from '@/ui/game/conceptStyle';
import { Card, PageTitle, Portrait, PxIcon, Tag, useGameT } from '@/ui/game/kit';

const SLOT_ICON: Record<StyleSlot, string> = { daily: 'home', practice: 'music', stage: 'mic' };
const SLOT_ANIM: Record<StyleSlot, 'idle' | 'dance-2' | 'wave'> = { daily: 'idle', practice: 'dance-2', stage: 'wave' };
const PER = 18;

/** Atur gaya karakter: outfit harian (di gedung), latihan (ruang latihan), dan panggung (promosi, konser, award). */
export default function StylePage() {
  const { t } = useGameT();
  const s = useGame((x) => x.state)!;
  const dispatch = useGame((x) => x.dispatch);
  const roster = Object.values(s.idols).filter((i) => i.agency_id === s.player_agency_id && (i.status === 'trainee' || i.status === 'active' || i.status === 'hiatus'));
  const [idolId, setIdolId] = useState(roster[0]?.id ?? '');
  const [slot, setSlot] = useState<StyleSlot>('stage');
  const [concept, setConcept] = useState('');
  const [page, setPage] = useState(1);
  const idol = s.idols[idolId];
  if (!idol) return <p className="text-lilac">{t('tut.recruit')}</p>;
  const current = (k: StyleSlot) => (k === 'daily' ? idol.equipped_outfit_id : idol.style_slots?.[k]) ?? null;
  const owned = outfits().filter((o) => owns(s, o.id) && outfitFits(o, idol) && (!concept || o.concept === concept));
  const concepts = [...new Set(outfits().filter((o) => owns(s, o.id) && outfitFits(o, idol)).map((o) => o.concept))];
  const pages = Math.max(1, Math.ceil(owned.length / PER));
  const cur = Math.min(page, pages);
  const group = Object.values(s.groups).find((g) => g.member_ids.includes(idol.id) && g.status !== 'disbanded');
  const set = (id: string | null) => dispatch({ type: 'set_style_slot', idol_id: idol.id, slot, outfit_id: id });
  const applyGroup = () => {
    const id = current(slot);
    if (!group || !id) return;
    const o = outfits().find((x) => x.id === id)!;
    for (const m of members(s, group)) if (outfitFits(o, m)) dispatch({ type: 'set_style_slot', idol_id: m.id, slot, outfit_id: id });
  };
  return (
    <div className="flex flex-col gap-3">
      <PageTitle icon="outfit">{t('nav.style')}</PageTitle>
      <p className="text-sm text-lilac">{t('sty.info')}</p>
      <div className="flex gap-2 overflow-x-auto pb-1" role="radiogroup">
        {roster.map((i) => (
          <button key={i.id} role="radio" aria-checked={i.id === idolId} className={`flex shrink-0 items-center gap-1 border-4 p-1 ${i.id === idolId ? 'border-pink' : 'border-night'}`} onClick={() => setIdolId(i.id)}>
            <Portrait app={i.appearance} outfit={outfitSprite(i, slot)} scale={1} /> {idolTag(s, i)}
          </button>
        ))}
      </div>

      {/* tiga lemari gaya: klik untuk memilih slot yang diatur */}
      <div className="grid grid-cols-3 gap-2" role="tablist">
        {STYLE_SLOTS.map((k) => {
          const o = current(k) ? outfits().find((x) => x.id === current(k)) : undefined;
          const look = outfitSprite(idol, k);
          return (
            <button key={k} role="tab" aria-selected={slot === k} data-testid={`slot-${k}`} onClick={() => { setSlot(k); setPage(1); }}
              className={`flex flex-col items-center gap-1 border-4 p-2 ${slot === k ? 'border-gold bg-violet' : 'border-night bg-night/70'}`}>
              <span className="flex items-center gap-1 text-sm font-bold"><PxIcon name={SLOT_ICON[k]} /> {t(`sty.${k}`)}</span>
              <SpriteCanvas cacheKey={`sty|${idol.id}|${k}|${JSON.stringify([idol.appearance, look])}`} frames={() => [0, 1].map((f) => composeCharacter(idol.appearance, look, SLOT_ANIM[k], f))} fps={2} scale={3} />
              <span className="line-clamp-2 text-xs leading-tight text-lilac">{o ? o.name : k === 'daily' ? t('sty.default') : t('sty.same')}</span>
            </button>
          );
        })}
      </div>

      <Card>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <h2 className="flex-1 text-xl font-bold text-gold">{t('sty.pick', { slot: t(`sty.${slot}`) })}</h2>
          {current(slot) && <button className="px-btn secondary" onClick={() => set(null)}>{t(slot === 'daily' ? 'dr.remove' : 'sty.useDaily')}</button>}
          {group && current(slot) && <button className="px-btn secondary" onClick={applyGroup}>{t('dr.applyAll', { group: group.name })}</button>}
        </div>
        <div className="mb-2 flex flex-wrap gap-1">
          {['', ...concepts].map((c) => {
            const col = c ? conceptStyle(c).color : '#3B2F5C';
            return <button key={c || 'all'} aria-pressed={concept === c} onClick={() => { setConcept(c); setPage(1); }} className={`min-h-11 border-4 px-2 text-sm font-bold ${concept === c ? 'border-snow' : 'border-night'}`} style={{ background: col, color: inkOn(col) }}>{c || t('dr.fit.all')}</button>;
          })}
        </div>
        {!owned.length ? (
          <p className="text-sm text-lilac">{t('sty.none')} <Link href="/game/shop" className="text-gold underline">{t('nav.shop')}</Link></p>
        ) : (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            {owned.slice((cur - 1) * PER, cur * PER).map((o) => {
              const on = current(slot) === o.id;
              return (
                <button key={o.id} onClick={() => set(o.id)} aria-pressed={on} className={`flex flex-col items-center gap-1 p-1 text-center ${on ? 'bg-violet outline outline-4 outline-gold' : 'bg-night/60'}`}>
                  <SpriteCanvas cacheKey={`styo|${o.id}|${idol.appearance.feminine}`} frames={() => [composeCharacter({ ...idol.appearance, makeup: [] }, o.sprite, 'idle', 0)]} scale={2} />
                  <span className="px-1 text-xs font-bold" style={{ background: conceptStyle(o.concept).color, color: inkOn(conceptStyle(o.concept).color) }}>{o.concept}</span>
                  <span className="line-clamp-2 text-xs leading-tight">{o.name}</span>
                  <Tag>{o.usage}</Tag>
                </button>
              );
            })}
          </div>
        )}
        {pages > 1 && (
          <div className="mt-2 flex items-center justify-center gap-2">
            <button className="px-btn secondary" disabled={cur <= 1} onClick={() => setPage(cur - 1)} aria-label={t('shop.prev')}>◀</button>
            <span>{cur} / {pages}</span>
            <button className="px-btn secondary" disabled={cur >= pages} onClick={() => setPage(cur + 1)} aria-label={t('shop.next')}>▶</button>
          </div>
        )}
      </Card>
      <Link href="/game/dressing" className="px-btn secondary self-start"><PxIcon name="hair" /> {t('sty.hairMakeup')}</Link>
    </div>
  );
}
