// Contoh idol untuk demo & galeri (data dummy dari katalog).
import { outfits } from '@/data/catalog';
import type { Appearance } from '@/sprites/character';
import type { ShowcaseIdol } from '@/scenes/showcase';

export const DEMO_APPEARANCES: Appearance[] = [
  { skin: 1, height: 1, eyeShape: 'round', eyeColor: 1, hairStyle: 'long-wavy', hairColor: '#F4A6C6/#B39DDB', feminine: true, makeup: [{ overlay: 'lip-glossy', color: '#FF7EB6' }, { overlay: 'cheek-peach-blush', color: '#FFAA85' }] },
  { skin: 3, height: 2, eyeShape: 'almond', eyeColor: 0, hairStyle: 'wolf-cut', hairColor: '#1C1C2E', feminine: false },
  { skin: 0, height: 0, eyeShape: 'sparkle', eyeColor: 2, hairStyle: 'twin-tails', hairColor: '#E8C07A', feminine: true, makeup: [{ overlay: 'special-star-stickers', color: '#D4AF37' }] },
  { skin: 5, height: 1, eyeShape: 'upturned', eyeColor: 1, hairStyle: 'high-ponytail', hairColor: '#B33939', feminine: true, makeup: [{ overlay: 'eye-graphic-liner', color: '#1E1A24' }] },
  { skin: 2, height: 2, eyeShape: 'monolid', eyeColor: 4, hairStyle: 'two-block', hairColor: '#5A8FD8', feminine: false },
];

export function demoIdols(): ShowcaseIdol[] {
  const list = outfits();
  const picks = ['OF-0001-CON', 'OF-0002-FAN'];
  const anims = ['dance-3', 'dance-5', 'dance-2', 'dance-4', 'rap'] as const;
  return DEMO_APPEARANCES.map((app, i) => {
    const o = list.find((x) => x.id === picks[i]) ?? list[(i * 137) % list.length]!;
    return { app, outfit: o.sprite, anim: anims[i]! };
  });
}
