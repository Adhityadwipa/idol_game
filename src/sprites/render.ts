// Rendering ke tekstur PixiJS + cache (VISUAL_SPEC §3.1, §10).
import { CanvasSource, Texture } from 'pixi.js';
import type { AnimationId } from './body/anchors';
import { ANIMATION_IDS } from './body/anchors';
import { PixelBuffer } from './buffer';
import { composeCharacter, FRAME_H, FRAME_W, type Appearance, type RenderOptions } from './character';
import { hashString } from './color';
import { getOverride } from './overrides';
import { rasterizeTemplate, type SpriteTemplate, type TemplateColors } from './template';
import type { OutfitSprite } from '@/data/schemas';

/** Buffer → <canvas> (browser). */
export function bufferToCanvas(buf: PixelBuffer): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = buf.w;
  c.height = buf.h;
  const ctx = c.getContext('2d')!;
  ctx.putImageData(new ImageData(buf.toBytes() as Uint8ClampedArray<ArrayBuffer>, buf.w, buf.h), 0, 0);
  return c;
}

/** Template → buffer, memakai override PNG bila ada. */
export function templateBuffer(t: SpriteTemplate, colors: TemplateColors = {}, frame = 0): PixelBuffer {
  const ov = getOverride(t.id);
  if (ov) {
    const n = Math.max(1, Math.floor(ov.w / t.w));
    return ov.crop((frame % n) * t.w, 0, t.w, t.h);
  }
  return rasterizeTemplate(t, colors, frame);
}

const texCache = new Map<string, Texture>();
const MAX_TEXTURES = 4000;

function cached(key: string, make: () => PixelBuffer): Texture {
  const hit = texCache.get(key);
  if (hit) return hit;
  if (texCache.size > MAX_TEXTURES) {
    for (const [k, t] of texCache) {
      t.destroy(true);
      texCache.delete(k);
      if (texCache.size < MAX_TEXTURES / 2) break;
    }
  }
  const buf = make();
  // res 2 (sprite PNG): tekstur detail dengan ukuran logis tetap, posisi adegan tidak berubah
  const tex = new Texture({ source: new CanvasSource({ resource: bufferToCanvas(buf), resolution: buf.res, scaleMode: 'nearest' }) });
  texCache.set(key, tex);
  return tex;
}

/** renderTemplate(template, colors, frameIndex) → Texture, cache per (id, warna, frame). */
export function renderTemplate(t: SpriteTemplate, colors: TemplateColors = {}, frame = 0): Texture {
  const key = `t|${t.id}|${hashString(JSON.stringify(colors))}|${frame}|${getOverride(t.id) ? 'ov' : ''}`;
  return cached(key, () => templateBuffer(t, colors, frame));
}

/** Override pakaian: sheet 24×32, baris = animasi, kolom = frame. */
export const pieceOverride: NonNullable<RenderOptions['overrideLayer']> = (piece, id, anim, frame) => {
  const ov = getOverride(`${piece}-${id}`);
  if (!ov) return null;
  const row = ANIMATION_IDS.indexOf(anim);
  const rows = Math.floor(ov.h / FRAME_H);
  const cols = Math.floor(ov.w / FRAME_W);
  const r = row < rows ? row : 0;
  const c = frame < cols ? frame : 0;
  return ov.crop(c * FRAME_W, r * FRAME_H, FRAME_W, FRAME_H);
};

export function characterKey(app: Appearance, outfit: OutfitSprite | null, extra = ''): string {
  return `${hashString(JSON.stringify(app))}|${hashString(JSON.stringify(outfit))}|${extra}`;
}

/** Tekstur karakter, satu per (idol, outfit, animasi, frame) — render ulang hanya saat penampilan berubah. */
export function characterTexture(app: Appearance, outfit: OutfitSprite | null, anim: AnimationId, frame: number, opts: { injured?: boolean } = {}): Texture {
  const key = `c|${characterKey(app, outfit, opts.injured ? 'inj' : '')}|${anim}|${frame}`;
  return cached(key, () => composeCharacter(app, outfit, anim, frame, { ...opts, overrideLayer: pieceOverride }));
}

export function bufferTexture(key: string, make: () => PixelBuffer): Texture {
  return cached(`b|${key}`, make);
}
