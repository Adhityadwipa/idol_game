// Aksesori kepala: topi, kacamata, jepit (V3.6). Dipasang lewat sistem makeup: overlay 'acc-*', satu per jenis.
// Grid 24×32 sama dengan rambut: puncak rambut y=2, poni sampai y=8, mata x 8–10 & 13–15 y 8–10, mulut y 13.
import { PixelBuffer, Tag } from './buffer';
import type { MakeupLayer } from './makeup';
import { CharGrid, rasterizeTemplate, type SpriteTemplate } from './template';

/** p = warna item (P gelap, h terang) · s krem · l merah muda · a emas · w putih · n hitam · g cahaya */
type Paint = (r: (x0: number, y0: number, x1?: number, y1?: number, ch?: string) => void, m: (x0: number, y0: number, x1?: number, y1?: number, ch?: string) => void) => void;

const crownTop: Paint = (r) => {
  r(7, 0, 16, 0);
  r(6, 1, 17, 1);
  r(5, 2, 18, 4);
  r(7, 1, 10, 1, 'h');
};

const HEADWEAR: Record<string, Paint> = {
  'cat-ears': (_r, m) => { m(5, 0); m(4, 1, 6, 1); m(4, 2, 8, 3); m(5, 1, 5, 2, 'l'); m(6, 2, 6, 2, 'l'); },
  'bunny-ears': (_r, m) => { m(6, 0, 8, 2); m(4, 0, 6, 1); m(2, 1, 4, 7); m(3, 2, 3, 6, 'l'); m(6, 3, 8, 3); },
  'bear-ears': (_r, m) => { m(4, 0, 7, 3); m(3, 1, 3, 2); m(5, 1, 6, 2, 'l'); },
  'fox-ears': (_r, m) => { m(4, 0, 5, 0, 'n'); m(4, 1, 6, 1); m(4, 2, 8, 3); m(5, 2, 6, 3, 'w'); },
  'devil-horns': (_r, m) => { m(4, 0); m(4, 1, 5, 1); m(5, 2, 7, 3); m(5, 1, 5, 1, 'h'); },
  halo: (r) => { r(8, 0, 15, 0, 'a'); r(7, 1, 7, 1, 'a'); r(16, 1, 16, 1, 'a'); r(9, 0, 12, 0, 'g'); },
  crown: (r) => { r(7, 2, 16, 4); r(7, 0, 7, 1); r(11, 0, 12, 1); r(16, 0, 16, 1); r(8, 3, 9, 3, 'l'); r(11, 3, 12, 3, 'w'); r(14, 3, 15, 3, 'l'); },
  tiara: (r, m) => { m(6, 4, 8, 4); m(8, 3, 10, 3); r(10, 2, 13, 3); r(11, 1, 12, 1); r(11, 2, 12, 2, 'l'); },
  beret: (r) => { r(12, 0, 13, 0, 'P'); r(6, 1, 16, 1); r(3, 2, 18, 3); r(4, 4, 18, 4, 'P'); r(6, 2, 9, 2, 'h'); },
  'bucket-hat': (r) => { r(7, 0, 16, 0); r(6, 1, 17, 2); r(6, 3, 17, 3, 's'); r(4, 4, 19, 4); r(3, 5, 20, 5, 'P'); r(7, 1, 10, 1, 'h'); },
  'baseball-cap': (r, m) => { crownTop(r, m); r(6, 5, 17, 5, 'P'); r(8, 6, 15, 6, 'P'); r(11, 2, 12, 3, 'w'); },
  'cap-backward': (r, m) => { crownTop(r, m); r(9, 3, 14, 4, 'n'); r(5, 5, 18, 5, 'P'); r(11, 5, 12, 5, 's'); },
  beanie: (r, m) => { crownTop(r, m); r(4, 4, 19, 5, 'P'); for (let x = 5; x < 20; x += 3) r(x, 4, x, 5); },
  'pom-beanie': (r) => { r(10, 0, 13, 1, 'w'); r(7, 1, 9, 1); r(14, 1, 16, 1); r(5, 2, 18, 3); r(4, 4, 19, 5, 's'); r(6, 3, 17, 3, 'P'); },
  'cowboy-hat': (r, m) => { r(8, 0, 10, 0); r(13, 0, 15, 0); r(7, 1, 16, 2); r(7, 3, 16, 3, 'n'); r(3, 4, 20, 4); m(1, 3, 2, 3); r(5, 5, 18, 5, 'P'); r(11, 3, 12, 3, 'a'); },
  'witch-hat': (r) => { r(14, 0, 16, 0); r(10, 1, 15, 1); r(8, 2, 15, 2); r(7, 3, 16, 3, 'l'); r(11, 3, 12, 3, 'a'); r(2, 4, 21, 4); r(4, 5, 19, 5, 'P'); },
  'santa-hat': (r) => { r(8, 0, 16, 0); r(6, 1, 19, 2); r(5, 3, 20, 3); r(19, 3, 20, 5, 'P'); r(19, 6, 21, 8, 'w'); r(4, 4, 18, 5, 'w'); },
  'flower-crown': (r) => { for (let x = 4, k = 0; x < 20; x += 3, k++) { const y = 4 - (k > 0 && k < 5 ? 1 : 0) - (k > 1 && k < 4 ? 1 : 0); r(x, y, x + 1, y + 1, 'pslpsl'[k]); r(x + 1, y, x + 1, y, 'a'); } },
  headband: (r) => { r(4, 4, 19, 4); r(6, 4, 9, 4, 'h'); },
  headphones: (r, m) => { r(6, 1, 17, 1, 'n'); m(4, 2, 5, 3, 'n'); m(3, 4, 3, 7, 'n'); m(2, 7, 4, 11); m(3, 8, 3, 10, 'h'); },
  veil: (r, m) => { r(6, 1, 17, 2, 'w'); m(3, 3, 5, 4, 'w'); m(1, 5, 2, 22, 'w'); m(2, 8, 2, 21, 's'); for (const x of [6, 9, 13, 16]) r(x, 2, x + 1, 3); },
  'party-hat': (r) => { r(11, 0, 12, 0, 'a'); r(10, 1, 13, 2); r(9, 3, 14, 4); r(11, 1, 11, 1, 'w'); r(13, 3, 13, 3, 'w'); r(10, 4, 10, 4, 'w'); },
  'top-hat': (r) => { r(7, 0, 16, 2); r(7, 3, 16, 3, 'l'); r(4, 4, 19, 4); r(8, 0, 8, 2, 'h'); },
  'sailor-hat': (r) => { r(7, 0, 16, 1, 'w'); r(5, 2, 18, 2, 'w'); r(5, 3, 18, 3); r(5, 4, 18, 4, 'w'); r(11, 1, 12, 2, 'a'); },
  'sun-visor': (r) => { r(4, 4, 19, 4); r(6, 5, 17, 5, 'P'); r(8, 6, 15, 6, 'P'); r(7, 4, 10, 4, 'h'); },
  antlers: (r, m) => { m(6, 0, 6, 3); m(3, 0); m(3, 1, 5, 1); m(8, 0); m(7, 1); },
  'frog-hat': (r, m) => { r(5, 2, 18, 4); r(9, 1, 14, 1); m(5, 0, 8, 2); m(6, 0, 7, 1, 'w'); m(7, 1, 7, 1, 'n'); r(10, 3, 13, 3, 'P'); m(6, 3, 7, 3, 'l'); },
  'graduation-cap': (r) => { r(9, 0, 14, 0); r(4, 1, 19, 2); r(6, 3, 17, 4, 'P'); r(18, 3, 18, 6, 'a'); r(6, 1, 10, 1, 'h'); },
  bandana: (r) => { r(6, 2, 17, 2); r(5, 3, 18, 4); r(19, 4, 21, 5); r(20, 6, 20, 7, 'P'); for (const [x, y] of [[7, 3], [10, 4], [12, 2], [14, 4], [16, 3]] as const) r(x, y, x, y, 'w'); },
};

const lens = (corner: boolean): Paint => (r, m) => {
  m(8, 7, 10, 7);
  m(8, 11, 10, 11);
  m(7, 8, 7, 10);
  m(11, 8, 11, 10);
  if (corner) for (const y of [7, 11]) { m(7, y); m(11, y); }
  r(11, 9, 12, 9);
  m(5, 8, 6, 8);
  m(8, 8, 10, 10, 'w'); // lensa terang + pupil: bingkai 1 px langsung menempel ke mata membuatnya jadi gumpalan
  m(9, 9, 9, 10, 'n');
};
/** Kacamata & masker: tanpa outline tambahan agar mata tetap terbaca. */
const EYEWEAR: Record<string, Paint> = {
  'round-glasses': lens(false),
  'square-glasses': lens(true),
  'half-rim': (r, m) => { m(7, 7, 11, 7); m(7, 8); r(11, 8, 12, 8); m(5, 8, 6, 8); },
  sunglasses: (r, m) => { m(7, 8, 10, 10); r(11, 8, 12, 8); m(5, 8, 6, 8); r(8, 8, 8, 8, 'w'); r(14, 8, 14, 8, 'w'); },
  'heart-glasses': (r, m) => { m(7, 7, 8, 7); m(10, 7, 11, 7); m(7, 8, 11, 8); m(8, 9, 10, 9); m(9, 10); m(5, 8, 6, 8); r(8, 8, 8, 8, 'w'); r(13, 8, 13, 8, 'w'); },
  'star-glasses': (r, m) => { m(9, 6, 9, 7); m(7, 8, 11, 8); m(8, 9, 10, 9); m(8, 10); m(10, 10); m(5, 8, 6, 8); r(8, 8, 8, 8, 'w'); r(13, 8, 13, 8, 'w'); },
  'cyber-visor': (r) => { r(6, 8, 17, 9); r(6, 10, 17, 10, 'P'); r(7, 8, 12, 8, 'h'); r(8, 8, 9, 8, 'w'); },
  eyepatch: (r) => { r(13, 8, 16, 10); r(14, 11, 15, 11); r(17, 7); r(18, 6); r(12, 7); r(11, 6); r(10, 5); },
  'face-mask': (r, m) => { r(7, 11, 16, 13); r(8, 14, 15, 14, 'P'); m(5, 11, 6, 11, 'P'); r(9, 12, 14, 12, 'P'); },
  monocle: (r) => { r(14, 7, 14, 7); r(13, 8, 13, 10); r(16, 8, 16, 10); r(14, 11, 15, 11); r(15, 7); r(17, 11); r(17, 12); r(18, 13); },
};

const HAIRPIN: Record<string, Paint> = {
  'side-ribbon': (r) => { r(15, 3, 16, 5); r(19, 3, 20, 5); r(17, 4, 18, 4, 'P'); r(16, 6, 16, 7, 'P'); r(19, 6, 19, 7, 'P'); },
  'big-bow': (r, m) => { m(5, 0, 8, 3); m(9, 1, 10, 2); r(11, 1, 12, 3, 'P'); m(6, 1, 6, 1, 'h'); m(9, 4, 9, 5, 'P'); },
  'star-clip': (r) => { r(6, 4); r(5, 5, 7, 5); r(6, 6); r(6, 5, 6, 5, 'w'); },
  'heart-clip': (r) => { r(5, 4); r(7, 4); r(5, 5, 7, 5); r(6, 6); r(5, 4, 5, 4, 'h'); },
  'flower-clip': (r) => { r(17, 3, 18, 3); r(16, 4, 19, 5); r(17, 6, 18, 6); r(17, 4, 18, 5, 'a'); },
  'butterfly-clip': (r) => { r(15, 3, 16, 5); r(18, 3, 19, 5); r(17, 4, 17, 5, 'n'); r(15, 5, 15, 5, 'P'); r(19, 5, 19, 5, 'P'); r(16, 3, 16, 3, 'w'); r(18, 3, 18, 3, 'w'); },
  'pearl-pins': (r) => { for (const [x, y] of [[4, 7], [5, 5], [7, 4], [9, 3]] as const) r(x, y); r(5, 5, 5, 5, 'w'); r(9, 3, 9, 3, 'w'); },
  'cherry-tie': (r, m) => { m(3, 4, 4, 5); m(3, 4, 3, 4, 'w'); m(5, 3, 5, 4, 'n'); },
  sprout: (r) => { r(11, 1, 11, 2, 'P'); r(8, 0, 10, 0); r(12, 0, 14, 0); r(9, 1, 10, 1); },
  feather: (r) => { r(18, 0, 19, 2); r(17, 2, 18, 5); r(16, 5, 16, 6, 'P'); r(18, 1, 18, 3, 'h'); },
};

export const HEAD_ACCESSORIES = { Headwear: HEADWEAR, Eyewear: EYEWEAR, Hairpin: HAIRPIN };
export const ACCESSORY_TYPES = Object.keys(HEAD_ACCESSORIES);
export const isAccessoryType = (type: string) => ACCESSORY_TYPES.includes(type);

const cache = new Map<string, SpriteTemplate>();

function template(id: string): SpriteTemplate | null {
  const hit = cache.get(id);
  if (hit) return hit;
  const paint = HEADWEAR[id] ?? EYEWEAR[id] ?? HAIRPIN[id];
  if (!paint) return null;
  const g = new CharGrid(24, 32);
  const rect = (x0: number, y0: number, x1 = x0, y1 = y0, ch = 'p') => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g.set(x, y, ch);
  };
  paint(rect, (x0, y0, x1 = x0, y1 = y0, ch = 'p') => {
    rect(x0, y0, x1, y1, ch);
    rect(23 - x1, y0, 23 - x0, y1, ch);
  });
  if (!(id in EYEWEAR)) g.outline();
  const t: SpriteTemplate = { id: `acc-${id}`, w: 24, h: 32, anchor: [12, 15], frames: [g.rows()], kind: 'item' };
  cache.set(id, t);
  return t;
}

/** Digambar paling atas, setelah rambut depan. */
export function drawHeadAccessories(buf: PixelBuffer, anchor: [number, number], side: boolean, layers: MakeupLayer[]): void {
  for (const l of layers) {
    const id = l.overlay.slice(4);
    const t = l.overlay.startsWith('acc-') ? template(id) : null;
    if (!t) continue;
    const img = rasterizeTemplate(t, { primary: l.color, secondary: '#FFF1DC', extra: '#FF9CB8' });
    const shift = side && id in EYEWEAR ? 1 : 0; // mata bergeser 1 px saat menghadap samping
    for (let y = 0; y < t.h; y++)
      for (let x = 0; x < t.w; x++) {
        const c = img.get(x, y);
        if (c & 255) buf.set(x + anchor[0] - t.anchor[0] + shift, y + anchor[1] - t.anchor[1], c, Tag.Other);
      }
  }
}
