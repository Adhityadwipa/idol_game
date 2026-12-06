'use client';
// Pratinjau karakter berlapis (chibi) untuk ditinjau pemilik sebelum dipakai di game. Tidak ditautkan dari menu.
import { useState } from 'react';
import { ANIMATION_IDS, ANIMATIONS, type AnimationId } from '@/sprites/body/anchors';
import { EYE_COLORS, SKIN_TONES } from '@/sprites/body/head';
import { CHIBI_EYE_IDS, CHIBI_HAIR, chibiCharacter, type ChibiLook } from '@/sprites/chibi';
import { BOTTOM_IDS } from '@/sprites/clothing/bottoms';
import { SHOE_IDS } from '@/sprites/clothing/shoes';
import { TOP_IDS } from '@/sprites/clothing/tops';
import type { OutfitSprite } from '@/data/schemas';
import { SpriteCanvas } from '@/ui/SpriteCanvas';
import { useT } from '@/ui/settings';

const HAIR_IDS = Object.keys(CHIBI_HAIR);
const HAIR_COLORS = ['#2B1D16', '#3B2418', '#6B4226', '#E8C870', '#C0302A', '#F4B8D0', '#EEEEEE', '#2E2E3A', '#6B4AA0', '#3A7BD5', '#5FD3A0', '#E05A8B/#6B4AA0', '#3A7BD5/#8EC9FF'];
const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)]!;

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-sm text-lilac">{label}</span>
      {children}
    </label>
  );
}

function Choice({ label, value, options, onChange }: { label: string; value: string; options: readonly string[]; onChange: (v: string) => void }) {
  return (
    <Field label={label}>
      <select className="px-input min-h-11" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </Field>
  );
}

export default function ChibiPreview() {
  const t = useT();
  const [look, setLook] = useState<ChibiLook>({ feminine: true, skin: 1, hairColor: '#3B2418', hairStyle: 'twin-tails', eyeShape: 'big', eyeColor: 1 });
  const [o, setO] = useState<OutfitSprite>({
    top: 'sailor-blouse', bottom: 'pleated-mini-skirt', shoes: 'mary-janes', accessory: 'none',
    primary: '#F4EEFF', secondary: '#26416B', material: 'jersey', motif: 'minimal', motif_render: 'trim',
  });
  const [anim, setAnim] = useState<AnimationId>('idle');
  const L = (p: Partial<ChibiLook>) => setLook((l) => ({ ...l, ...p }));
  const O = (p: Partial<OutfitSprite>) => setO((x) => ({ ...x, ...p }));
  const key = JSON.stringify([look, o]);
  const random = () => {
    L({ feminine: Math.random() < 0.5, skin: Math.floor(Math.random() * 8), hairColor: pick(HAIR_COLORS), hairStyle: pick(HAIR_IDS), eyeShape: pick(CHIBI_EYE_IDS), eyeColor: Math.floor(Math.random() * EYE_COLORS.length) });
    O({ top: pick(TOP_IDS), bottom: pick(BOTTOM_IDS), shoes: pick(SHOE_IDS), primary: `#${Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0')}`, secondary: `#${Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0')}` });
  };

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-4 p-4 text-base">
      <h1 className="text-2xl text-gold">{t('preview.title')}</h1>
      <p className="text-lilac">{t('preview.note')}</p>
      <div className="flex flex-col gap-4 md:flex-row">
        <div className="flex flex-col items-center gap-2 bg-night/60 p-4">
          <SpriteCanvas
            cacheKey={`pv|${key}|${anim}`}
            frames={() => ANIMATIONS[anim].frames.map((_, f) => chibiCharacter(look, o, anim, f))}
            fps={4}
            scale={5}
            lazy={false}
          />
          <button type="button" className="px-btn min-h-11 px-4" onClick={random}>
            {t('preview.random')}
          </button>
        </div>
        <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-3">
          <Field label={t('preview.gender')}>
            <div className="flex gap-2">
              {([true, false] as const).map((f) => (
                <button key={String(f)} type="button" className={`px-btn min-h-11 flex-1 ${look.feminine === f ? 'bg-pink' : ''}`} onClick={() => L({ feminine: f })}>
                  {t(f ? 'preview.girl' : 'preview.boy')}
                </button>
              ))}
            </div>
          </Field>
          <Choice label={t('preview.hair')} value={look.hairStyle} options={HAIR_IDS} onChange={(v) => L({ hairStyle: v })} />
          <Choice label={t('preview.hairColor')} value={look.hairColor} options={HAIR_COLORS} onChange={(v) => L({ hairColor: v })} />
          <Choice label={t('preview.skin')} value={String(look.skin)} options={SKIN_TONES.map((_, i) => String(i))} onChange={(v) => L({ skin: Number(v) })} />
          <Choice label={t('preview.eyes')} value={look.eyeShape} options={CHIBI_EYE_IDS} onChange={(v) => L({ eyeShape: v })} />
          <Choice label={t('preview.eyeColor')} value={EYE_COLORS[look.eyeColor]!.id} options={EYE_COLORS.map((e) => e.id)} onChange={(v) => L({ eyeColor: EYE_COLORS.findIndex((e) => e.id === v) })} />
          <Choice label={t('preview.top')} value={o.top} options={TOP_IDS} onChange={(v) => O({ top: v })} />
          <Choice label={t('preview.bottom')} value={o.bottom} options={BOTTOM_IDS} onChange={(v) => O({ bottom: v })} />
          <Choice label={t('preview.shoes')} value={o.shoes} options={SHOE_IDS} onChange={(v) => O({ shoes: v })} />
          <Field label={t('preview.primary')}>
            <input type="color" className="h-11 w-full" value={o.primary} onChange={(e) => O({ primary: e.target.value.toUpperCase() })} />
          </Field>
          <Field label={t('preview.secondary')}>
            <input type="color" className="h-11 w-full" value={o.secondary} onChange={(e) => O({ secondary: e.target.value.toUpperCase() })} />
          </Field>
          <Choice label={t('preview.anim')} value={anim} options={ANIMATION_IDS} onChange={(v) => setAnim(v as AnimationId)} />
        </div>
      </div>
      <h2 className="text-xl text-gold">{t('preview.allHair')}</h2>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-8">
        {HAIR_IDS.map((h) => (
          <button key={h} type="button" className={`flex flex-col items-center gap-1 bg-night/60 p-1 ${h === look.hairStyle ? 'outline outline-2 outline-pink' : ''}`} onClick={() => L({ hairStyle: h })}>
            <SpriteCanvas cacheKey={`pvh|${h}|${key}`} frames={() => [chibiCharacter({ ...look, hairStyle: h }, o, 'idle', 0)]} scale={2} lazy={false} />
            <span className="text-sm">{h}</span>
          </button>
        ))}
      </div>
    </main>
  );
}
