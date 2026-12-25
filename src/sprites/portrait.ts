// Potret 32×32 (kepala + bahu) untuk daftar idol, SNS, berita.
import { PixelBuffer, Tag } from './buffer';
import { composeCharacter, type Appearance } from './character';
import { hexToRgba, lighten } from './color';
import type { OutfitSprite } from '@/data/schemas';

export function composePortrait(app: Appearance, outfit: OutfitSprite | null, bg = '#7A5FA3'): PixelBuffer {
  const body = composeCharacter({ ...app, backAddon: undefined }, outfit, 'idle', 0);
  const r = body.res;
  const out = new PixelBuffer(32 * r, 32 * r);
  out.res = r;
  const base = hexToRgba(bg);
  const c = 16 * r - 0.5;
  for (let y = 0; y < out.h; y++)
    for (let x = 0; x < out.w; x++) {
      const d = Math.hypot(x - c, y - c);
      if (d <= 15.6 * r) out.set(x, y, d < 11 * r ? lighten(base, 0.12) : base, Tag.Other);
    }
  // puncak kepala ±2 px di bawah tepi atas, potong di bahu
  let top = 0;
  while (top < body.h && ![...Array(body.w).keys()].some((x) => body.opaque(x, top))) top++;
  out.draw(body.crop(0, top, body.w, out.h - 2 * r), (out.w - body.w) / 2, 2 * r);
  return out;
}
