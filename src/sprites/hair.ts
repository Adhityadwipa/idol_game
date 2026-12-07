// 30 gaya rambut prosedural: lapisan depan (poni, sisi) + belakang (massa, kuncir, cepol).
// Grid 24×32 dengan anchor (12,15) = anchor kepala; kotak kepala chibi x5..18, y3..14.
import { CharGrid, type SpriteTemplate } from './template';

type Bangs = 'full' | 'side' | 'curtain' | 'middle' | 'sidepart' | 'none' | 'spiky' | 'comma' | 'wispy' | 'baby' | 'swept' | 'parted-long' | 'choppy';
type Texture = 'straight' | 'wavy' | 'curly' | 'braids' | 'spiky';

interface HairDef {
  bangs: Bangs;
  volume: number; // 0 normal, 1 tebal, -1 tipis
  side: number; // y bawah rambut samping depan (0 = tanpa)
  back: number; // y bawah massa belakang (0 = tanpa)
  backWidth?: number; // tambahan lebar massa belakang
  texture?: Texture;
  shaved?: boolean; // sisi dicukur (undercut/two-block)
  extras?: ((front: CharGrid, back: CharGrid) => void)[];
}

const CX = 11.5;
const TOP = 3;
/** Gaya dengan cepol/kepang di atas kepala tidak memakai helai ahoge. */
const NO_AHOGE = new Set(['spiky-up', 'pompadour', 'faux-hawk', 'man-bun', 'cat-ear-buns', 'afro-puff', 'messy-bun', 'half-up-half-down', 'space-buns', 'braided-crown', 'buzz-cut', 'slicked-back', 'bubble-ponytail']);

function circle(g: CharGrid, cx: number, cy: number, r: number, ch = 'r') {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++)
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r + 0.3) g.set(x, y, ch);
}
function rect(g: CharGrid, x0: number, y0: number, x1: number, y1: number, ch = 'r') {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g.set(x, y, ch);
}

const bun = (cx: number, cy: number, r: number) => (_f: CharGrid, b: CharGrid) => circle(b, cx, cy, r);
const tail = (x0: number, x1: number, y0: number, y1: number) => (_f: CharGrid, b: CharGrid) => {
  for (let y = y0; y <= y1; y++) {
    const narrow = y > y1 - 2 ? 1 : 0;
    rect(b, x0 + narrow, y, x1 - narrow, y);
  }
};
const bubbles = (x: number) => (_f: CharGrid, b: CharGrid) => {
  for (const cy of [6, 10, 14, 18]) circle(b, x, cy, 1.6);
};
const crownBraid = (f: CharGrid) => {
  for (let x = 6; x <= 17; x++) f.set(x, TOP, x % 2 ? 'h' : 'R');
};
const stray = (f: CharGrid) => {
  f.set(5, 12, 'r');
  f.set(18, 13, 'r');
  f.set(9, 1, 'r');
};

export const HAIR_STYLES: Record<string, HairDef> = {
  'afro-puff': { bangs: 'none', volume: 1, side: 0, back: 0, texture: 'curly', extras: [bun(CX, 1.5, 3.5)] },
  bob: { bangs: 'full', volume: 0, side: 14, back: 15 },
  'bowl-cut': { bangs: 'full', volume: 1, side: 11, back: 12 },
  'box-braids': { bangs: 'middle', volume: 0, side: 22, back: 27, texture: 'braids' },
  'braided-crown': { bangs: 'middle', volume: 0, side: 0, back: 12, extras: [crownBraid] },
  'bubble-ponytail': { bangs: 'side', volume: 0, side: 0, back: 0, extras: [bun(18.5, 4, 2), bubbles(20)] },
  'buzz-cut': { bangs: 'none', volume: -1, side: 0, back: 0 },
  'comma-hair': { bangs: 'comma', volume: 0, side: 10, back: 12 },
  'curtain-bangs': { bangs: 'curtain', volume: 0, side: 16, back: 22 },
  'half-up-half-down': { bangs: 'wispy', volume: 0, side: 16, back: 22, extras: [bun(CX, 2.5, 2)] },
  'high-ponytail': { bangs: 'side', volume: 0, side: 0, back: 0, extras: [bun(17, 3, 2.2), tail(18, 20, 5, 20)] },
  'hime-cut': { bangs: 'full', volume: 0, side: 13, back: 24 },
  'ice-cream-waves': { bangs: 'side', volume: 0, side: 20, back: 24, texture: 'wavy' },
  lob: { bangs: 'curtain', volume: 0, side: 17, back: 18 },
  'long-straight': { bangs: 'middle', volume: 0, side: 22, back: 25 },
  'long-wavy': { bangs: 'middle', volume: 0, side: 22, back: 25, texture: 'wavy', backWidth: 1 },
  'low-ponytail': { bangs: 'side', volume: 0, side: 0, back: 0, extras: [tail(17, 19, 13, 22)] },
  'messy-bun': { bangs: 'wispy', volume: 0, side: 0, back: 0, extras: [bun(CX, 1.8, 2.6), stray] },
  'middle-part': { bangs: 'middle', volume: 0, side: 14, back: 16 },
  mullet: { bangs: 'side', volume: 0, side: 10, back: 18 },
  'perm-curls': { bangs: 'wispy', volume: 1, side: 13, back: 15, texture: 'curly' },
  pixie: { bangs: 'side', volume: 0, side: 10, back: 11 },
  shag: { bangs: 'curtain', volume: 0, side: 16, back: 17, texture: 'spiky' },
  'side-part': { bangs: 'sidepart', volume: 0, side: 10, back: 12 },
  'slicked-back': { bangs: 'none', volume: 0, side: 9, back: 11 },
  'space-buns': { bangs: 'full', volume: 0, side: 13, back: 14, extras: [bun(6, 2.5, 2.4), bun(17, 2.5, 2.4)] },
  'twin-tails': { bangs: 'full', volume: 0, side: 0, back: 0, extras: [bun(4.5, 6, 1.8), bun(18.5, 6, 1.8), tail(2, 4, 7, 22), tail(19, 21, 7, 22)] },
  'two-block': { bangs: 'comma', volume: 1, side: 9, back: 12, shaved: true },
  undercut: { bangs: 'none', volume: 1, side: 8, back: 11, shaved: true },
  'wolf-cut': { bangs: 'spiky', volume: 0, side: 15, back: 16, texture: 'spiky' },
  'side-ponytail': { bangs: 'side', volume: 0, side: 12, back: 0, extras: [bun(18, 5, 2), tail(18, 20, 7, 19)] },
  'long-layered': { bangs: 'curtain', volume: 0, side: 21, back: 26, texture: 'wavy', backWidth: 1 },
  'twin-braids': { bangs: 'full', volume: 0, side: 0, back: 0, texture: 'braids', extras: [tail(3, 5, 9, 23), tail(18, 20, 9, 23)] },
  'princess-half-up': { bangs: 'full', volume: 0, side: 18, back: 25, extras: [bun(6, 3, 1.6), bun(17, 3, 1.6)] },
  'see-through-bangs': { bangs: 'wispy', volume: 0, side: 11, back: 13 },
  'messy-fringe': { bangs: 'spiky', volume: 1, side: 11, back: 12, texture: 'spiky' },
  'dandy-cut': { bangs: 'full', volume: 0, side: 10, back: 12 },
  'hush-cut': { bangs: 'wispy', volume: 0, side: 15, back: 17, texture: 'spiky' },
  'tied-back-long': { bangs: 'sidepart', volume: 0, side: 10, back: 0, extras: [tail(17, 18, 12, 20)] },
  'shoulder-perm': { bangs: 'curtain', volume: 1, side: 14, back: 16, texture: 'curly' },
};

export const HAIR_STYLE_IDS = Object.keys(HAIR_STYLES);

// ---- gaya baru: pratinjau dulu (/preview/hair), belum dipakai idol di game ----
/** Kepang/ekor di lapisan depan (menjuntai di depan bahu). */
const frontTail = (x0: number, x1: number, y0: number, y1: number, braided = true) => (f: CharGrid) => {
  for (let y = y0; y <= y1; y++) {
    const n = y > y1 - 2 ? 1 : 0;
    rect(f, x0 + n, y, x1 - n, y, braided && y % 2 ? 'R' : 'r');
  }
};
/** Ikal spiral (drill): ekor bergelombang dengan kilau. */
const drill = (x: number, y0: number, y1: number) => (_f: CharGrid, b: CharGrid) => {
  for (let y = y0; y <= y1; y++) {
    const off = Math.round(Math.sin((y - y0) / 1.6));
    rect(b, x - 1 + off, y, x + 1 + off, y, y % 3 === 0 ? 'h' : 'r');
  }
};
/** Duri ke atas (spiky / mohawk); `w` = lebar area duri. */
const spikesUp = (x0: number, x1: number, h: number, step = 2) => (f: CharGrid) => {
  for (let x = x0; x <= x1; x += step) for (let k = 0; k < h; k++) f.set(x, TOP - 1 - k, 'r');
  for (let x = x0; x <= x1; x++) f.set(x, TOP - 1, 'r');
};
const pompadour = (f: CharGrid) => {
  circle(f, 10.5, 1.5, 3.8);
  circle(f, 14.5, 2, 3);
};
/** Rambut sisi kanan lebih panjang (asimetris). */
const longRight = (y1: number) => (f: CharGrid) => rect(f, 18, 8, 20, y1);

export const PREVIEW_HAIR_STYLES: Record<string, HairDef> = {
  'baby-bangs-bob': { bangs: 'baby', volume: 0, side: 13, back: 14 },
  'wavy-bob': { bangs: 'side', volume: 1, side: 14, back: 15, texture: 'wavy' },
  'curly-bob': { bangs: 'wispy', volume: 1, side: 13, back: 14, texture: 'curly' },
  'asym-bob': { bangs: 'swept', volume: 0, side: 11, back: 13, extras: [longRight(17)] },
  'very-long-straight': { bangs: 'middle', volume: 0, side: 25, back: 29 },
  'long-curly': { bangs: 'wispy', volume: 1, side: 22, back: 26, texture: 'curly', backWidth: 2 },
  'swept-long': { bangs: 'swept', volume: 0, side: 21, back: 24 },
  'baby-bangs-long': { bangs: 'baby', volume: 0, side: 22, back: 25 },
  'low-pigtails': { bangs: 'full', volume: 0, side: 10, back: 12, extras: [frontTail(2, 4, 11, 17, false), frontTail(19, 21, 11, 17, false)] },
  'long-twintails': { bangs: 'side', volume: 0, side: 0, back: 0, extras: [bun(5, 4, 1.8), bun(18, 4, 1.8), tail(1, 4, 5, 27), tail(19, 22, 5, 27)] },
  'drill-twintails': { bangs: 'full', volume: 0, side: 0, back: 0, extras: [bun(5, 5, 1.8), bun(18, 5, 1.8), drill(3, 7, 21), drill(20, 7, 21)] },
  'twin-buns-tails': { bangs: 'full', volume: 0, side: 12, back: 13, extras: [bun(6, 2.5, 2.2), bun(17, 2.5, 2.2), tail(4, 6, 4, 14), tail(17, 19, 4, 14)] },
  'side-braid': { bangs: 'sidepart', volume: 0, side: 12, back: 14, extras: [frontTail(17, 19, 10, 24)] },
  'side-pony-front': { bangs: 'swept', volume: 0, side: 10, back: 12, extras: [bun(5, 10, 1.6), frontTail(3, 5, 11, 22, false)] },
  'low-bun': { bangs: 'side', volume: 0, side: 11, back: 12, extras: [bun(CX, 13, 2.8)] },
  'cat-ear-buns': { bangs: 'full', volume: 0, side: 20, back: 24, extras: [bun(6.5, 1.5, 1.7), bun(16.5, 1.5, 1.7)] },
  'choppy-layers': { bangs: 'choppy', volume: 0, side: 15, back: 17, texture: 'spiky' },
  'wolf-long': { bangs: 'spiky', volume: 0, side: 19, back: 22, texture: 'spiky' },
  'spiky-up': { bangs: 'none', volume: 0, side: 8, back: 10, extras: [spikesUp(6, 17, 4)] },
  pompadour: { bangs: 'none', volume: 0, side: 9, back: 11, extras: [pompadour] },
  'faux-hawk': { bangs: 'none', volume: 0, side: 8, back: 10, shaved: true, extras: [spikesUp(10, 13, 4, 1)] },
  'curly-short': { bangs: 'wispy', volume: 1, side: 9, back: 11, texture: 'curly' },
  'shadow-perm': { bangs: 'comma', volume: 1, side: 11, back: 13, texture: 'wavy' },
  'long-bangs-boy': { bangs: 'parted-long', volume: 0, side: 12, back: 14 },
  'man-bun': { bangs: 'sidepart', volume: 0, side: 9, back: 11, extras: [bun(CX, 1, 2.2)] },
  'crew-cut': { bangs: 'baby', volume: -1, side: 8, back: 10 },
  'swept-fringe': { bangs: 'swept', volume: 0, side: 10, back: 12 },
  'short-dreads': { bangs: 'middle', volume: 1, side: 14, back: 15, texture: 'braids' },
  'parted-wavy': { bangs: 'parted-long', volume: 1, side: 15, back: 17, texture: 'wavy' },
  'textured-crop': { bangs: 'choppy', volume: 0, side: 8, back: 10, texture: 'spiky' },
  'messy-medium': { bangs: 'spiky', volume: 1, side: 13, back: 15, texture: 'spiky' },
  'center-part-short': { bangs: 'middle', volume: 0, side: 9, back: 11 },
  'wavy-medium': { bangs: 'sidepart', volume: 1, side: 14, back: 16, texture: 'wavy' },
  'half-tied-boy': { bangs: 'sidepart', volume: 0, side: 11, back: 12, extras: [tail(17, 18, 11, 17)] },
  'afro-short': { bangs: 'none', volume: 1, side: 9, back: 12, texture: 'curly' },
};
export const PREVIEW_HAIR_STYLE_IDS = Object.keys(PREVIEW_HAIR_STYLES);
/** Pembagian gaya rambut cewek/cowok (pratinjau). Gaya yang tidak terdaftar di sini = cowok. */
export const GIRL_HAIR = new Set([
  'long-straight', 'long-wavy', 'bob', 'lob', 'hime-cut', 'high-ponytail', 'twin-tails', 'curtain-bangs', 'half-up-half-down', 'ice-cream-waves', 'space-buns', 'messy-bun', 'braided-crown', 'box-braids', 'bubble-ponytail', 'low-ponytail', 'pixie', 'perm-curls', 'afro-puff', 'long-layered', 'twin-braids', 'princess-half-up', 'see-through-bangs', 'shoulder-perm', 'side-ponytail', 'baby-bangs-bob', 'wavy-bob', 'curly-bob', 'asym-bob', 'very-long-straight', 'long-curly', 'swept-long', 'baby-bangs-long', 'low-pigtails', 'long-twintails', 'drill-twintails', 'twin-buns-tails', 'side-braid', 'side-pony-front', 'low-bun', 'cat-ear-buns', 'choppy-layers',
]);
export const hairForGirl = (style: string) => GIRL_HAIR.has(style);

function bangsBottom(b: Bangs, x: number): number {
  // y bawah poni pada kolom x (x 5..18); -1 = tanpa poni di kolom itu
  const t = (x - 5) / 13; // 0 kiri → 1 kanan
  // tepi poni sedikit acak-acakan (khas gaya chibi)
  const jag = x % 3 === 1 ? 1 : 0;
  switch (b) {
    case 'full':
      return 7 + jag;
    case 'side':
      return Math.round(8 - t * 3.5) + jag;
    case 'curtain': {
      const d = Math.abs(x - CX);
      return d < 1 ? 4 : Math.round(4 + d * 0.75);
    }
    case 'middle':
      return Math.abs(x - CX) < 1 ? 3 : 5 + jag;
    case 'sidepart':
      return x < 9 ? 5 : x === 9 ? 4 : Math.round(5 + (x - 9) / 3);
    case 'spiky':
      return x % 2 ? 7 : 6;
    case 'comma':
      return x === 10 || x === 11 ? 8 : Math.round(6 + t) + jag;
    case 'wispy':
      return x % 3 === 0 ? 7 : 6;
    case 'none':
      return 4;
    case 'baby':
      return 5;
    case 'swept':
      return Math.round(5 + t * 5) + jag;
    case 'parted-long': {
      const d = Math.abs(x - CX);
      return d < 1 ? 3 : Math.min(10, Math.round(5 + d));
    }
    case 'choppy':
      return x % 2 ? 8 : 6;
  }
}

function buildFront(d: HairDef): CharGrid {
  const g = new CharGrid(24, 32);
  const v = d.volume;
  const rx = 7.7 + v;
  const ry = 7.6 + v;
  // tudung kepala (cap) — lebih bervolume dari kepala chibi
  for (let y = TOP - 1 - Math.max(0, v); y <= 8; y++)
    for (let x = 3; x <= 20; x++) {
      const inside = (x - CX) ** 2 / (rx * rx) + (y - 9.5) ** 2 / (ry * ry) <= 1;
      if (inside && y <= bangsBottom(d.bangs, Math.min(18, Math.max(5, x)))) g.set(x, y, 'r');
    }
  if (d.bangs === 'spiky') for (let x = 6; x <= 17; x += 3) g.set(x, TOP - 2, 'r');
  // rambut samping depan (membingkai wajah), ujung bawah berjumbai
  if (d.side > 0) {
    const w = d.side >= 15 ? 2 : 1;
    for (let y = 5; y <= d.side; y++) {
      const wave = d.texture === 'wavy' && y % 4 >= 2 ? 1 : 0;
      for (let i = 0; i < w; i++) {
        g.set(4 - i - wave + (v > 0 ? -1 : 0), y, 'r');
        g.set(19 + i + wave + (v > 0 ? 1 : 0), y, 'r');
      }
      if (d.side <= 14 || y < 12) {
        g.set(5, y, 'r');
        g.set(18, y, 'r');
      }
    }
    g.set(4 - (w - 1) - (v > 0 ? 1 : 0), d.side + 1, 'r');
    g.set(19 + (w - 1) + (v > 0 ? 1 : 0), d.side + 1, 'r');
    if (d.texture === 'spiky') {
      g.set(3, d.side + 1, 'r');
      g.set(20, d.side + 1, 'r');
    }
  }
  if (d.shaved) for (let y = 6; y <= 9; y++) {
    g.set(4, y, 'R');
    g.set(19, y, 'R');
  }
  return g;
}

/** Helai ahoge melengkung di puncak kepala. */
function ahoge(g: CharGrid): void {
  const y = TOP - 1;
  g.set(12, y, 'r');
  g.set(13, y - 1, 'r');
  g.set(14, y - 1, 'r');
}

function buildBack(d: HairDef): CharGrid {
  const g = new CharGrid(24, 32);
  if (d.back > 0) {
    const bw = d.backWidth ?? 0;
    for (let y = 5; y <= d.back; y++) {
      const taper = y > d.back - 2 ? 1 : 0;
      const wave = d.texture === 'wavy' && y % 4 >= 2 ? 1 : 0;
      const x0 = 3 - bw + taper - wave;
      const x1 = 20 + bw - taper + wave;
      for (let x = x0; x <= x1; x++) g.set(x, y, 'r');
    }
    // ujung bawah berjumbai
    for (let x = 4; x <= 19; x += 3) g.set(x, d.back + 1, 'r');
    if (d.texture === 'spiky') for (let x = 4; x <= 19; x += 2) g.set(x, d.back + 1, 'r');
  }
  if (d.volume > 0 && d.back > 0) circle(g, CX, 7.5, 9, 'r');
  return g;
}

function shade(g: CharGrid, d: HairDef): void {
  const rows = g.rows();
  const filled = (x: number, y: number) => (rows[y]?.[x] ?? '.') !== '.';
  for (let y = 0; y < g.h; y++)
    for (let x = 0; x < g.w; x++) {
      if (!filled(x, y) || g.get(x, y) !== 'r') continue;
      if (!filled(x + 1, y) || !filled(x, y + 1) || x >= 16) g.set(x, y, 'R');
      // helai-helai gelap memberi kesan rambut bertekstur
      else if (y >= 7 && (x + (y >> 2)) % 4 === 0) g.set(x, y, 'R');
      if (d.texture === 'braids' && y > 12 && y % 2 === 0) g.set(x, y, 'R');
      if (d.texture === 'curly' && (x + y * 2) % 5 === 0) g.set(x, y, 'h');
    }
  // kilau melengkung di kiri atas
  for (let x = 7; x <= 10; x++) if (g.get(x, TOP + 1) === 'r') g.set(x, TOP + 1, 'h');
  for (const [x, y] of [[6, TOP + 2], [11, TOP], [6, TOP + 3]] as const) if (g.get(x, y) === 'r') g.set(x, y, 'h');
  if (d.texture === 'wavy') for (let y = 12; y < g.h; y += 4) for (const x of [5, 18]) if (g.get(x, y) !== '.') g.set(x, y, 'h');
}

const cache = new Map<string, { front: SpriteTemplate; back: SpriteTemplate }>();

/** Template depan & belakang untuk satu gaya rambut. */
export function hairTemplates(style: string): { front: SpriteTemplate; back: SpriteTemplate } {
  const hit = cache.get(style);
  if (hit) return hit;
  const d = HAIR_STYLES[style] ?? PREVIEW_HAIR_STYLES[style] ?? HAIR_STYLES.bob!;
  const front = buildFront(d);
  const back = buildBack(d);
  for (const ex of d.extras ?? []) ex(front, back);
  if (!NO_AHOGE.has(style)) ahoge(front);
  shade(front, d);
  shade(back, d);
  front.outline();
  back.outline();
  const out = {
    front: { id: `hair-${style}-front`, w: 24, h: 32, anchor: [12, 15] as [number, number], frames: [front.rows()], kind: 'hair' as const },
    back: { id: `hair-${style}-back`, w: 24, h: 32, anchor: [12, 15] as [number, number], frames: [back.rows()], kind: 'hair' as const },
  };
  cache.set(style, out);
  return out;
}
