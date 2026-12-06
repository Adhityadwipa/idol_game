'use client';
import { AnimatedSprite, Container, type Application } from 'pixi.js';
import { useCallback, useEffect, useState } from 'react';
import { PixelStage } from '@/scenes/PixelStage';
import { ANIMATIONS, ANIMATION_IDS, type AnimationId } from '@/sprites/body/anchors';
import { EYE_COLORS, EYE_SHAPE_IDS, SKIN_TONES } from '@/sprites/body/head';
import { PixelBuffer } from '@/sprites/buffer';
import { composeCharacter, DEFAULT_APPEARANCE, DEFAULT_OUTFIT, type Appearance } from '@/sprites/character';
import { ACCESSORY_IDS } from '@/sprites/clothing/accessories';
import { BOTTOM_IDS } from '@/sprites/clothing/bottoms';
import { PATTERNS } from '@/sprites/clothing/garment';
import { SHOE_IDS } from '@/sprites/clothing/shoes';
import { TOP_IDS } from '@/sprites/clothing/tops';
import { hexToRgba } from '@/sprites/color';
import { EMOTES, EMOTE_IDS } from '@/sprites/emotes';
import { HAIR_STYLE_IDS } from '@/sprites/hair';
import { iconColors, iconTemplate, ICON_IDS } from '@/sprites/icons';
import { MAKEUP_COLORS } from '@/sprites/makeup';
import { loadOverrides, overrideIds } from '@/sprites/overrides';
import { composePortrait } from '@/sprites/portrait';
import { characterTexture, templateBuffer } from '@/sprites/render';
import { spriteIndex } from '@/data/catalog';
import type { OutfitSprite } from '@/data/schemas';
import { SpriteCanvas } from '@/ui/SpriteCanvas';
import { DEMO_APPEARANCES } from '@/ui/demoIdols';
import { useSettings, useT } from '@/ui/settings';

const BASE: OutfitSprite = { ...DEFAULT_OUTFIT, primary: '#FF6FA8', secondary: '#4B3A6B', accessory: 'none' };
const MAKEUP_DEMO: Record<string, string> = {
  lip: '#C2185B', eye: '#1E1A24', cheek: '#FF7EB6', brow: '#4A2C1C', special: '#D4AF37',
};

function anim(app: Appearance, outfit: OutfitSprite | null, a: AnimationId = 'idle') {
  return () => ANIMATIONS[a].frames.map((_, f) => composeCharacter(app, outfit, a, f));
}

function Cell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <figure className="flex flex-col items-center gap-1 bg-night/60 p-2 text-center">
      {children}
      <figcaption className="max-w-28 text-sm leading-tight break-words text-lilac">{label}</figcaption>
    </figure>
  );
}

function Section({ title, count, children }: { title: string; count?: number; children: React.ReactNode }) {
  return (
    <section className="px-panel p-4">
      <h2 className="mb-3 text-2xl font-bold text-gold">
        {title} {count !== undefined && <span className="text-lilac">({count})</span>}
      </h2>
      <div className="flex flex-wrap gap-2">{children}</div>
    </section>
  );
}

/** Semua animasi di kanvas PixiJS (skala integer, nearest). */
function AnimationStage() {
  const reduceMotion = useSettings((s) => s.reduceMotion);
  const onLayout = useCallback(
    ({ app, width, height }: { app: Application; width: number; height: number }) => {
      const root = new Container();
      app.stage.addChild(root);
      const portrait = height > width;
      const cols = portrait ? 4 : 8;
      const rows = Math.ceil(ANIMATION_IDS.length / cols);
      ANIMATION_IDS.forEach((a, i) => {
        const look = DEMO_APPEARANCES[i % DEMO_APPEARANCES.length]!;
        const tex = ANIMATIONS[a].frames.map((_, f) => characterTexture(look, null, a, f));
        const s = new AnimatedSprite(tex);
        s.animationSpeed = ANIMATIONS[a].fps / 60;
        s.anchor.set(0.5, 1);
        s.scale.set(2);
        s.x = Math.round((width / cols) * ((i % cols) + 0.5));
        s.y = Math.round((height / rows) * (Math.floor(i / cols) + 1)) - 6;
        if (!reduceMotion) s.play();
        root.addChild(s);
      });
      return () => root.destroy({ children: true });
    },
    [reduceMotion],
  );
  return <PixelStage onLayout={onLayout} className="h-[min(70vh,560px)] w-full" />;
}

export default function DevSprites() {
  const t = useT();
  const [scale, setScale] = useState(3);
  const [overrides, setOverrides] = useState<string[] | null>(null);
  useEffect(() => {
    void loadOverrides().then(() => setOverrides(overrideIds()));
  }, []);
  const idx = spriteIndex();
  const mannequin: Appearance = { ...DEFAULT_APPEARANCE, hairStyle: 'pixie' };
  const ov = (id: string) => (overrides?.includes(id) ? ` · ${t('dev.sprites.override')}` : '');

  if (!overrides) return <p className="p-6">{t('common.loading')}</p>;

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-4 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold text-pink">{t('dev.sprites.title')}</h1>
        <label className="ml-auto flex items-center gap-2">
          {t('dev.sprites.scale')}
          <select className="px-input" value={scale} onChange={(e) => setScale(Number(e.target.value))}>
            {[2, 3, 4, 6].map((s) => (
              <option key={s} value={s}>
                ×{s}
              </option>
            ))}
          </select>
        </label>
      </div>

      <section className="px-panel p-3">
        <h2 className="mb-2 text-2xl font-bold text-gold">
          {t('dev.sprites.animations')} <span className="text-lilac">(PixiJS)</span>
        </h2>
        <AnimationStage />
        <ol className="mt-2 grid grid-cols-2 gap-x-4 text-sm text-lilac sm:grid-cols-4 lg:grid-cols-8">
          {ANIMATION_IDS.map((a) => (
            <li key={a}>
              {a} · {ANIMATIONS[a].frames.length}f · {ANIMATIONS[a].fps}fps
            </li>
          ))}
        </ol>
      </section>

      <Section title={t('dev.sprites.animations')} count={ANIMATION_IDS.length}>
        {ANIMATION_IDS.map((a) => (
          <Cell key={a} label={a}>
            <SpriteCanvas cacheKey={`anim-${a}`} frames={anim(DEMO_APPEARANCES[0]!, null, a)} fps={ANIMATIONS[a].fps} scale={scale} title={a} />
          </Cell>
        ))}
        <Cell label="injured">
          <SpriteCanvas cacheKey="anim-injured" frames={() => [0, 1].map((f) => composeCharacter(DEMO_APPEARANCES[1]!, null, 'idle', f, { injured: true }))} fps={2} scale={scale} />
        </Cell>
      </Section>

      <Section title={t('dev.sprites.body')}>
        {SKIN_TONES.map((hex, skin) =>
          ([0, 1, 2] as const).map((height) => (
            <Cell key={`${skin}-${height}`} label={`${hex} · h${height}`}>
              <SpriteCanvas cacheKey={`body-${skin}-${height}`} frames={anim({ ...mannequin, skin, height }, null)} fps={2} scale={scale} />
            </Cell>
          )),
        )}
        {EYE_SHAPE_IDS.map((shape, i) => (
          <Cell key={shape} label={`${shape} · ${EYE_COLORS[i % EYE_COLORS.length]!.id}`}>
            <SpriteCanvas cacheKey={`eye-${shape}`} frames={() => [faceCrop(composeCharacter({ ...mannequin, hairStyle: 'slicked-back', eyeShape: shape, eyeColor: i % EYE_COLORS.length }, null, 'idle', 0))]} scale={scale + 1} />
          </Cell>
        ))}
      </Section>

      <Section title={t('dev.sprites.hair')} count={HAIR_STYLE_IDS.length}>
        {HAIR_STYLE_IDS.map((h, i) => (
          <Cell key={h} label={h + ov(`hair-${h}-front`)}>
            <div className="flex gap-1">
              <SpriteCanvas cacheKey={`hair-${h}-a`} frames={anim({ ...mannequin, hairStyle: h, hairColor: ['#2B1D16', '#E8C07A', '#8A6BD3', '#B33939'][i % 4]! }, BASE)} fps={2} scale={scale} />
              <SpriteCanvas cacheKey={`hair-${h}-b`} frames={anim({ ...mannequin, hairStyle: h, hairColor: '#F4A6C6/#5A8FD8', skin: 4 }, BASE)} fps={2} scale={scale} />
            </div>
          </Cell>
        ))}
      </Section>

      <Section title={t('dev.sprites.tops')} count={TOP_IDS.length}>
        {TOP_IDS.map((id) => (
          <Cell key={id} label={id + ov(`top-${id}`)}>
            <SpriteCanvas cacheKey={`top-${id}`} frames={anim(mannequin, { ...BASE, top: id, secondary: '#F4EEFF' })} fps={2} scale={scale} />
          </Cell>
        ))}
      </Section>
      <Section title={t('dev.sprites.bottoms')} count={BOTTOM_IDS.length}>
        {BOTTOM_IDS.map((id) => (
          <Cell key={id} label={id + ov(`bottom-${id}`)}>
            <SpriteCanvas cacheKey={`bottom-${id}`} frames={anim(mannequin, { ...BASE, top: 'graphic-tee', primary: '#F4EEFF', secondary: '#2B5FD9', bottom: id })} fps={2} scale={scale} />
          </Cell>
        ))}
      </Section>
      <Section title={t('dev.sprites.shoes')} count={SHOE_IDS.length}>
        {SHOE_IDS.map((id) => (
          <Cell key={id} label={id + ov(`shoes-${id}`)}>
            <SpriteCanvas cacheKey={`shoe-${id}`} frames={() => [composeCharacter(mannequin, { ...BASE, bottom: 'hot-pants', secondary: '#9A4F2B', shoes: id }, 'idle', 0).cropLogical(4, 18, 16, 14)]} scale={scale + 1} />
          </Cell>
        ))}
      </Section>
      <Section title={t('dev.sprites.accessories')} count={ACCESSORY_IDS.length}>
        {ACCESSORY_IDS.map((id) => (
          <Cell key={id} label={id + ov(`accessory-${id}`)}>
            <SpriteCanvas cacheKey={`acc-${id}`} frames={anim(mannequin, { ...BASE, primary: '#F4EEFF', secondary: '#E0475B', accessory: id })} fps={2} scale={scale} />
          </Cell>
        ))}
      </Section>
      <Section title={t('dev.sprites.patterns')} count={idx.motifs_pattern.length}>
        {idx.motifs_pattern.map((m) => (
          <Cell key={m} label={m}>
            <div className="flex items-end gap-1">
              <SpriteCanvas cacheKey={`tile-${m}`} frames={() => [tileBuffer(m)]} scale={scale + 3} />
              <SpriteCanvas cacheKey={`pat-${m}`} frames={anim(mannequin, { ...BASE, top: 'oversized-blazer', bottom: 'tennis-skirt', primary: '#2B5FD9', secondary: '#FFC857', motif: m, motif_render: 'pattern' })} fps={2} scale={scale} />
            </div>
          </Cell>
        ))}
      </Section>
      <Section title={t('dev.sprites.trims')} count={idx.motifs_trim.length}>
        {idx.motifs_trim.map((m) => (
          <Cell key={m} label={m}>
            <SpriteCanvas cacheKey={`trim-${m}`} frames={anim(mannequin, { ...BASE, top: 'tailored-suit-jacket', primary: '#722F37', secondary: '#111111', motif: m, motif_render: 'trim' })} fps={2} scale={scale} />
          </Cell>
        ))}
      </Section>
      <Section title={t('dev.sprites.materials')} count={idx.materials.length}>
        {idx.materials.map((m) => (
          <Cell key={m} label={m}>
            <SpriteCanvas cacheKey={`mat-${m}`} frames={anim(mannequin, { ...BASE, top: 'knit-sweater', bottom: 'a-line-skirt', primary: '#8B5CF6', secondary: '#F4A6C6', material: m })} fps={2} scale={scale} />
          </Cell>
        ))}
      </Section>
      <Section title={t('dev.sprites.makeup')} count={idx.makeup_overlays.length}>
        {idx.makeup_overlays.map((m) => (
          <Cell key={m} label={m}>
            <SpriteCanvas
              cacheKey={`mk-${m}`}
              frames={() => [faceCrop(composeCharacter({ ...mannequin, skin: 0, hairStyle: 'slicked-back', makeup: [{ overlay: m, color: MAKEUP_DEMO[m.split('-')[0]!] ?? MAKEUP_COLORS.Cherry! }] }, null, 'idle', 0))]}
              scale={scale + 1}
            />
          </Cell>
        ))}
      </Section>
      <Section title={t('dev.sprites.emotes')} count={EMOTE_IDS.length}>
        {EMOTE_IDS.map((e) => (
          <Cell key={e} label={e + ov(EMOTES[e].template.id)}>
            <SpriteCanvas cacheKey={`emote-${e}`} frames={() => [templateBuffer(EMOTES[e].template, { primary: EMOTES[e].primary, secondary: '#8FD3FF' })]} scale={scale + 2} />
          </Cell>
        ))}
      </Section>
      <Section title={t('dev.sprites.icons')} count={ICON_IDS.length}>
        {ICON_IDS.map((id) => (
          <Cell key={id} label={id + ov(`icon-${id}`)}>
            <SpriteCanvas cacheKey={`icon-${id}`} frames={() => [templateBuffer(iconTemplate(id), iconColors(id))]} scale={scale} />
          </Cell>
        ))}
      </Section>
      <Section title={t('dev.sprites.portraits')} count={DEMO_APPEARANCES.length}>
        {DEMO_APPEARANCES.map((a, i) => (
          <Cell key={i} label={a.hairStyle}>
            <SpriteCanvas cacheKey={`portrait-${i}`} frames={() => [composePortrait(a, null, ['#7A5FA3', '#2FA8A0', '#FF6FA8', '#2B5FD9', '#FF8C42'][i]!)]} scale={scale} />
          </Cell>
        ))}
      </Section>
      {overrides.length > 0 && (
        <p className="text-lilac">
          {t('dev.sprites.override')}: {overrides.join(', ')}
        </p>
      )}
    </div>
  );
}

function faceCrop(b: PixelBuffer): PixelBuffer {
  const c = b.cropLogical(3, 1, 18, 16);
  return c;
}

function tileBuffer(motif: string): PixelBuffer {
  const tile = PATTERNS[motif]!;
  const b = new PixelBuffer(8, 8);
  const P = hexToRgba('#2B5FD9');
  const X = hexToRgba(motif === 'galaxy' ? '#FFFFFF' : '#FFC857');
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) {
      const ch = tile[y % 4]![x % 4];
      b.set(x, y, ch === 'x' ? X : ch === 'a' ? hexToRgba('#D4AF37') : P);
    }
  return b;
}
