'use client';
// Pratinjau gaya rambut & warna mata baru untuk ditinjau pemilik sebelum dipakai di game. Tidak ditautkan dari menu.
import { useState } from 'react';
import { ANIMATIONS } from '@/sprites/body/anchors';
import { EYE_COLORS, NEW_EYE_COLOR_FROM } from '@/sprites/body/head';
import { composeCharacter, DEFAULT_APPEARANCE, DEFAULT_OUTFIT, type Appearance } from '@/sprites/character';
import { HAIR_STYLE_IDS, hairForGirl, PREVIEW_HAIR_STYLE_IDS } from '@/sprites/hair';
import { SpriteCanvas } from '@/ui/SpriteCanvas';
import { useT } from '@/ui/settings';

const OUTFIT = { ...DEFAULT_OUTFIT, primary: '#FF6FA8', secondary: '#4B3A6B', accessory: 'none' };
const HAIR_COLORS = ['#2B1D16', '#6B4226', '#E8C870', '#C0302A', '#F4B8D0', '#EEEEEE', '#6B4AA0', '#3A7BD5', '#5FD3A0', '#F4A6C6/#5A8FD8', '#1A1A1A/#F8C8DC@money', '#1A1A1A/#2F6BFF@inner', '#1A1A1A/#F3F4F8@split', '#E8C870/#FF4F9A@tips', '#5B3A29/#E8C870@streak'];

export default function HairPreview() {
  const t = useT();
  const [look, setLook] = useState<Appearance>({ ...DEFAULT_APPEARANCE, hairStyle: PREVIEW_HAIR_STYLE_IDS[0]!, eyeColor: NEW_EYE_COLOR_FROM + 3 });
  const L = (p: Partial<Appearance>) => setLook((l) => ({ ...l, ...p }));
  const mine = (ids: string[]) => ids.filter((h) => hairForGirl(h) === look.feminine);
  const newIds = mine(PREVIEW_HAIR_STYLE_IDS);
  const oldIds = mine(HAIR_STYLE_IDS.filter((h) => !PREVIEW_HAIR_STYLE_IDS.includes(h)));
  const key = `${look.feminine}|${look.hairColor}|${look.eyeColor}|${look.skin}`;

  const Style = ({ id, isNew }: { id: string; isNew: boolean }) => (
    <button type="button" onClick={() => L({ hairStyle: id })} className={`relative flex min-h-11 flex-col items-center gap-1 bg-night/60 p-1 ${id === look.hairStyle ? 'outline outline-2 outline-pink' : ''}`}>
      {isNew && <span className="absolute top-0 right-0 bg-pink px-1 text-sm">{t('previewHair.badge')}</span>}
      <SpriteCanvas cacheKey={`ph|${id}|${key}`} frames={() => [composeCharacter({ ...look, hairStyle: id }, OUTFIT, 'idle', 0)]} scale={3} />
      <span className="text-sm break-all">{id}</span>
    </button>
  );

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-4 p-4 text-base">
      <h1 className="text-2xl text-gold">{t('previewHair.title')}</h1>
      <p className="text-lilac">{t('previewHair.note')}</p>
      <div className="flex flex-col items-center gap-3 bg-night/60 p-4 sm:flex-row sm:items-start">
        <SpriteCanvas cacheKey={`phb|${look.hairStyle}|${key}`} frames={() => ANIMATIONS.idle.frames.map((_, f) => composeCharacter(look, OUTFIT, 'idle', f))} fps={4} scale={7} lazy={false} />
        <div className="flex flex-1 flex-col gap-3">
          <p className="text-xl text-gold">{look.hairStyle}</p>
          <div className="flex gap-2">
            {([true, false] as const).map((f) => (
              <button key={String(f)} type="button" className={`px-btn min-h-11 flex-1 ${look.feminine === f ? 'outline outline-4 outline-gold' : 'opacity-60'}`} onClick={() => L({ feminine: f, hairStyle: PREVIEW_HAIR_STYLE_IDS.find((h) => hairForGirl(h) === f)! })}>
                {t(f ? 'preview.girl' : 'preview.boy')}
              </button>
            ))}
          </div>
          <span className="text-sm text-lilac">{t('preview.hairColor')}</span>
          <div className="flex flex-wrap gap-2">
            {HAIR_COLORS.map((c) => (
              <button key={c} type="button" aria-label={c} onClick={() => L({ hairColor: c })} className={`size-11 border-2 ${look.hairColor === c ? 'border-gold' : 'border-night'}`}
                style={{ background: c.includes('/') ? `linear-gradient(${c.split('@')[0]!.split('/').join(',')})` : c }} />
            ))}
          </div>
        </div>
      </div>
      <h2 className="text-xl text-gold">{t(look.feminine ? 'preview.girl' : 'preview.boy')} · {t('previewHair.new')} ({newIds.length})</h2>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-8">{newIds.map((h) => <Style key={h} id={h} isNew />)}</div>
      <h2 className="text-xl text-gold">{t('previewHair.eyes')} ({EYE_COLORS.length})</h2>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {EYE_COLORS.map((e, i) => (
          <button key={e.id} type="button" onClick={() => L({ eyeColor: i })} className={`relative flex min-h-11 flex-col items-center gap-1 bg-night/60 p-1 ${i === look.eyeColor ? 'outline outline-2 outline-pink' : ''}`}>
            {i >= NEW_EYE_COLOR_FROM && <span className="absolute top-0 right-0 bg-pink px-1 text-sm">{t('previewHair.badge')}</span>}
            <SpriteCanvas cacheKey={`pe|${i}|${key}|${look.hairStyle}`} frames={() => [composeCharacter({ ...look, eyeColor: i }, OUTFIT, 'idle', 0).cropLogical(3, 1, 18, 16)]} scale={4} />
            <span className="flex items-center gap-1 text-sm"><span className="inline-block size-3" style={{ background: e.hex }} />{e.id}</span>
          </button>
        ))}
      </div>
      <h2 className="text-xl text-gold">{t(look.feminine ? 'preview.girl' : 'preview.boy')} · {t('previewHair.old')} ({oldIds.length})</h2>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-8">{oldIds.map((h) => <Style key={h} id={h} isNew={false} />)}</div>
    </main>
  );
}
