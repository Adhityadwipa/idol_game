// Potret 32×32 (kepala + bahu) untuk daftar idol, SNS, berita.
import { buildPose, ANIMATIONS } from './body/anchors';
import { headOrigin } from './body/head';
import { PixelBuffer, Tag } from './buffer';
import { composeCharacter, type Appearance } from './character';
import { hexToRgba, lighten } from './color';
import type { OutfitSprite } from '@/data/schemas';

export function composePortrait(app: Appearance, outfit: OutfitSprite | null, bg = '#7A5FA3'): PixelBuffer {
  const body = composeCharacter(app, outfit, 'idle', 0);
  const pose = buildPose(ANIMATIONS.idle.frames[0]!, app.height);
  const [, oy] = headOrigin(pose.anchors.head);
  const out = new PixelBuffer(32, 32);
  const base = hexToRgba(bg);
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      const d = Math.hypot(x - 15.5, y - 15.5);
      if (d <= 15.6) out.set(x, y, d < 11 ? lighten(base, 0.12) : base, Tag.Other);
    }
  // kepala ±3 px di bawah tepi atas, potong di bahu
  const top = oy - 4;
  out.draw(body.crop(0, top, 24, Math.min(32, 31 - top)), 4, 2);
  return out;
}
