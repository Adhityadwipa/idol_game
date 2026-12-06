// Karakter chibi berlapis 48×64 (res 2 → 24×32 logis), gaya sheet pemilik: kepala besar, mata besar,
// outline #2B1E2F, satu bayangan + satu highlight per warna (cahaya kiri atas).
// Lapisan terpisah: rambut belakang → badan (kulit) → bawahan → sepatu → atasan → wajah → rambut depan.
// Tiap lapisan digambar dari bentuk ber-"material" (kulit, rambut, warna pakaian…), lalu diwarnai pasti
// per material — tidak ada tebakan piksel, jadi tidak ada bercak saat warna rambut/kulit/pakaian diganti.
// PNG pemilik di public/sprites/overrides/chibi/<lapisan>/<id>.png (48×64) menggantikan versi kode
// (lihat docs/art-template/README.md).
import { ANIMATIONS, type AnimationId } from './body/anchors';
import { EYE_COLORS, SKIN_TONES } from './body/head';
import { PixelBuffer } from './buffer';
import { channels, darken, hexToRgba, lighten, luminance, mix, OUTLINE_DARK, type RGBA } from './color';
import { getOverride } from './overrides';
import type { OutfitSprite } from '@/data/schemas';

export const CW = 48;
export const CH = 64;
const MID = 47; // cermin: x' = MID - x

type Mat = 'skin' | 'hair' | 'hair2' | 'hairL' | 'p' | 'p2' | 's' | 's2' | 'w' | 'k' | 'tie' | 'line' | 'eyeD' | 'eye' | 'eyeL' | 'shine' | 'mouth' | 'tongue' | 'blush';
/** Material warna datar (tanpa bayangan otomatis). */
const FLAT = new Set<Mat>(['line', 'eyeD', 'eye', 'eyeL', 'shine', 'mouth', 'tongue', 'blush', 'hair2', 'hairL', 'p2', 's2']);
type Pt = readonly [number, number];

/** Satu lapisan: material per piksel. */
class Layer {
  m: (Mat | null)[] = new Array<Mat | null>(CW * CH).fill(null);
  in(x: number, y: number) {
    return x >= 0 && y >= 0 && x < CW && y < CH && this.m[y * CW + x] !== null;
  }
  set(x: number, y: number, mat: Mat | null) {
    if (x >= 0 && y >= 0 && x < CW && y < CH) this.m[y * CW + x] = mat;
  }
  /** Isi piksel yang pusatnya lolos `test`; `only` = hanya timpa piksel yang sudah berisi. */
  fill(test: (px: number, py: number) => boolean, mat: Mat | null, only = false) {
    for (let y = 0; y < CH; y++)
      for (let x = 0; x < CW; x++) if (test(x + 0.5, y + 0.5) && (!only || this.m[y * CW + x] !== null)) this.m[y * CW + x] = mat;
  }
  rect(x0: number, y0: number, x1: number, y1: number, mat: Mat | null) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, mat);
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, mat: Mat | null, clip?: (px: number, py: number) => boolean) {
    this.fill((px, py) => ((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2 <= 1 && (!clip || clip(px, py)), mat);
  }
  poly(pts: readonly Pt[], mat: Mat | null, only = false) {
    this.fill((px, py) => inPoly(pts, px, py), mat, only);
  }
  /** Bentuk + cerminannya. */
  polyM(pts: readonly Pt[], mat: Mat | null, only = false) {
    this.poly(pts, mat, only);
    this.poly(mirror(pts), mat, only);
  }
  ellipseM(cx: number, cy: number, rx: number, ry: number, mat: Mat | null) {
    this.ellipse(cx, cy, rx, ry, mat);
    this.ellipse(MID + 1 - cx, cy, rx, ry, mat);
  }
}

const mirror = (pts: readonly Pt[]): Pt[] => pts.map(([x, y]) => [MID + 1 - x, y] as Pt);

function inPoly(pts: readonly Pt[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i]!;
    const [xj, yj] = pts[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

const SHADE_TINT = hexToRgba('#3A2A5A');
const shadowOf = (c: RGBA) => mix(darken(c, 0.22), SHADE_TINT, 0.12);
const lightOf = (c: RGBA) => lighten(c, 0.2);

/** Gambar lapisan ke buffer: bayangan pojok kanan-bawah, highlight tepi kiri-atas, outline luar. */
function paint(out: PixelBuffer, L: Layer, col: Partial<Record<Mat, RGBA>>, outline = true, tone2?: RGBA) {
  for (let y = 0; y < CH; y++)
    for (let x = 0; x < CW; x++) {
      const mat = L.m[y * CW + x];
      if (!mat) continue;
      // rambut dua tone: bagian bawah (di bawah mata) memakai warna kedua
      const base = tone2 && y >= 22 && (mat === 'hair' || mat === 'hair2' || mat === 'hairL') ? (mat === 'hair2' ? darken(tone2, 0.3) : tone2) : (col[mat] ?? col.p!);
      let c = base;
      if (!FLAT.has(mat)) {
        const same = (dx: number, dy: number) => L.m[(y + dy) * CW + x + dx] === mat && L.in(x + dx, y + dy);
        const seam = (dx: number, dy: number) => L.in(x + dx, y + dy) && !same(dx, dy) && !FLAT.has(L.m[(y + dy) * CW + x + dx]!);
        if (!same(1, 1) || !same(2, 2) || !same(1, 2) || seam(0, -1) || seam(-1, 0)) c = shadowOf(base);
        else if (!same(-1, 0) || !same(0, -1)) c = lightOf(base);
      }
      out.set(x, y, c);
    }
  if (!outline) return;
  for (let y = 0; y < CH; y++)
    for (let x = 0; x < CW; x++)
      if (!L.in(x, y) && (L.in(x + 1, y) || L.in(x - 1, y) || L.in(x, y + 1) || L.in(x, y - 1))) out.set(x, y, OUTLINE_DARK);
}

// ---------- pose ----------
interface Pose {
  armL: 'down' | 'up' | 'hip';
  armR: 'down' | 'up' | 'hip';
  mouth: 'smile' | 'open' | 'flat' | 'frown';
  eyes: 'open' | 'happy' | 'closed';
}

/** Lengan kiri (sisi x kecil); kanan = cermin. Mengembalikan poligon lengan & pusat tangan. */
function arm(kind: Pose['armL'], wide: boolean): { poly: Pt[]; hand: Pt; sleeveCut: (px: number, py: number, short: boolean) => boolean } {
  const s = wide ? 15.5 : 16.5;
  if (kind === 'up')
    return {
      poly: [[s + 1, 31], [s - 3, 33], [s - 6, 27], [s - 7, 21], [s - 4, 20.5], [s - 3, 26], [s + 1, 29]],
      hand: [s - 5.5, 19.5],
      sleeveCut: (_x, py, short) => py >= (short ? 28.5 : 21.5),
    };
  if (kind === 'hip')
    return {
      poly: [[s + 0.5, 31], [s - 3.5, 34], [s - 4.5, 38.5], [s - 1, 42], [s + 0.5, 40], [s - 1.5, 38], [s - 0.5, 35]],
      hand: [s + 0.5, 41.5],
      sleeveCut: (_x, py, short) => py <= (short ? 35.5 : 41),
    };
  return {
    poly: [[s + 0.5, 31], [s - 3.5, 33.5], [s - 4.5, 44], [s - 0.5, 44], [s, 36]],
    hand: [s - 2.5, 45],
    sleeveCut: (_x, py, short) => py <= (short ? 36 : 43.5),
  };
}
const mirrorArm = (a: ReturnType<typeof arm>) => ({
  poly: mirror(a.poly),
  hand: [MID + 1 - a.hand[0], a.hand[1]] as Pt,
  sleeveCut: (px: number, py: number, short: boolean) => a.sleeveCut(MID + 1 - px, py, short),
});

const torso = (wide: boolean, hem: number, flare = 0): Pt[] =>
  wide
    ? [[15.5, 30.5], [32.5, 30.5], [33, 35], [31.5 + flare, hem], [16.5 - flare, hem], [15, 35]]
    : [[16.5, 30.5], [31.5, 30.5], [32, 35], [30 + flare * 1.2, Math.min(hem, 41)], [30.5 + flare, hem], [17.5 - flare, hem], [18 - flare * 1.2, Math.min(hem, 41)], [16, 35]];

// ---------- badan ----------
function drawBody(L: Layer, wide: boolean, pose: Pose) {
  L.ellipse(24, 17, 11.5, 11.5, 'skin'); // kepala
  L.ellipseM(12.5, 19.5, 1.6, 2.3, 'skin'); // telinga
  L.rect(21, 27, 26, 31, 'skin'); // leher
  L.poly(torso(wide, 45), 'skin');
  const aL = arm(pose.armL, wide);
  const aR = mirrorArm(arm(pose.armR, wide));
  for (const a of [aL, aR]) {
    L.poly(a.poly, 'skin');
    L.ellipse(a.hand[0], a.hand[1], 2.1, 1.9, 'skin');
  }
  // kaki
  L.rect(wide ? 17 : 18, 44, 22, 58, 'skin');
  L.rect(25, 44, wide ? 30 : 29, 58, 'skin');
}

// ---------- wajah ----------
// Mata kiri 5×6 (sudut luar di kiri); kanan dicerminkan. # garis, D iris gelap, d iris, l iris terang, w kilau
const EYES: Record<string, string[]> = {
  round: ['.###.', '#DDD#', 'DwDdD', 'DwddD', 'Ddlld', '.dll.'],
  big: ['.###.', '#DDD#', 'DwwdD', 'DwwdD', 'Ddlld', '.dll.'],
  almond: ['.....', '####.', '#wDDD', 'Dwddd', '.dll.', '.....'],
  upturned: ['#....', '.####', '.wDDD', '.wddD', '.dll.', '.....'],
  droopy: ['.....', '.###.', '#DDD#', 'Dwdd#', 'Ddll.', '.ll..'],
  monolid: ['.....', '.....', '#####', 'Dwddd', '.dll.', '.....'],
  dot: ['.....', '.....', '.###.', '.Dwd.', '.dld.', '.....'],
  sparkle: ['.###.', '#DDD#', 'DwDwD', 'DdwdD', 'Ddlld', '.dll.'],
};
export const CHIBI_EYE_IDS = Object.keys(EYES);
const EYE_HAPPY = ['.....', '.....', '.###.', '#...#', '.....', '.....'];
const EYE_CLOSED = ['.....', '.....', '.....', '#...#', '.###.', '.....'];
const EYE_MAT: Record<string, Mat> = { '#': 'line', D: 'eyeD', d: 'eye', l: 'eyeL', w: 'shine' };

function drawFace(L: Layer, shape: string, pose: Pose, feminine: boolean) {
  const rows = pose.eyes === 'happy' ? EYE_HAPPY : pose.eyes === 'closed' ? EYE_CLOSED : (EYES[shape] ?? EYES.round!);
  const x0 = 16, y0 = 19; // mata kiri x 16–20, kanan 27–31
  rows.forEach((r, dy) =>
    [...r].forEach((ch, dx) => {
      const m = EYE_MAT[ch];
      if (!m) return;
      L.set(x0 + dx, y0 + dy, m);
      // kilau tidak dicerminkan (cahaya tetap dari kiri atas)
      L.set(MID - x0 - dx, y0 + dy, m);
    }),
  );
  if (feminine && pose.eyes === 'open') {
    L.set(x0 - 1, y0 + 1, 'line'); // bulu mata
    L.set(MID - x0 + 1, y0 + 1, 'line');
  }
  // pipi
  for (const x of [15, 16, 17]) {
    L.set(x, 25, 'blush');
    L.set(MID - x, 25, 'blush');
  }
  // mulut
  const my = 26;
  if (pose.mouth === 'open') {
    L.rect(22, my, 25, my, 'mouth');
    L.rect(23, my + 1, 24, my + 1, 'tongue');
  } else if (pose.mouth === 'frown') {
    L.rect(23, my, 24, my, 'mouth');
    L.set(22, my + 1, 'mouth');
    L.set(25, my + 1, 'mouth');
  } else if (pose.mouth === 'flat') L.rect(23, my, 24, my, 'mouth');
  else {
    L.set(22, my, 'mouth');
    L.rect(23, my + 1, 24, my + 1, 'mouth');
    L.set(25, my, 'mouth');
  }
}

// ---------- rambut ----------
type Len = 'buzz' | 'short' | 'chin' | 'shoulder' | 'long' | 'xlong';
type Bangs = 'straight' | 'side' | 'curtain' | 'messy' | 'spiky' | 'slick' | 'part' | 'fringe';
type Extra = 'none' | 'high-pony' | 'low-pony' | 'side-pony' | 'twin' | 'buns' | 'bun' | 'braids' | 'puff' | 'undercut' | 'half-up' | 'crown';
interface HairDef {
  len: Len;
  bangs: Bangs;
  extra: Extra;
  vol?: number; // tambahan lebar volume
  wave?: boolean;
}

/** Semua id gaya rambut katalog → bentuk chibi. */
export const CHIBI_HAIR: Record<string, HairDef> = {
  'afro-puff': { len: 'short', bangs: 'fringe', extra: 'puff', wave: true },
  bob: { len: 'chin', bangs: 'straight', extra: 'none' },
  'bowl-cut': { len: 'short', bangs: 'straight', extra: 'none', vol: 1 },
  'box-braids': { len: 'long', bangs: 'part', extra: 'braids' },
  'braided-crown': { len: 'shoulder', bangs: 'part', extra: 'crown' },
  'bubble-ponytail': { len: 'short', bangs: 'side', extra: 'high-pony', wave: true },
  'buzz-cut': { len: 'buzz', bangs: 'slick', extra: 'none' },
  'comma-hair': { len: 'short', bangs: 'curtain', extra: 'none' },
  'curtain-bangs': { len: 'long', bangs: 'curtain', extra: 'none' },
  'half-up-half-down': { len: 'long', bangs: 'side', extra: 'half-up' },
  'high-ponytail': { len: 'short', bangs: 'straight', extra: 'high-pony' },
  'hime-cut': { len: 'xlong', bangs: 'straight', extra: 'none' },
  'ice-cream-waves': { len: 'long', bangs: 'side', extra: 'none', wave: true, vol: 1 },
  lob: { len: 'shoulder', bangs: 'side', extra: 'none' },
  'long-straight': { len: 'xlong', bangs: 'part', extra: 'none' },
  'long-wavy': { len: 'long', bangs: 'curtain', extra: 'none', wave: true, vol: 1 },
  'low-ponytail': { len: 'short', bangs: 'side', extra: 'low-pony' },
  'messy-bun': { len: 'short', bangs: 'messy', extra: 'bun' },
  'middle-part': { len: 'chin', bangs: 'part', extra: 'none' },
  mullet: { len: 'shoulder', bangs: 'spiky', extra: 'none' },
  'perm-curls': { len: 'short', bangs: 'messy', extra: 'none', wave: true, vol: 2 },
  pixie: { len: 'short', bangs: 'side', extra: 'none' },
  shag: { len: 'shoulder', bangs: 'messy', extra: 'none', vol: 1 },
  'side-part': { len: 'short', bangs: 'side', extra: 'none' },
  'slicked-back': { len: 'short', bangs: 'slick', extra: 'none' },
  'space-buns': { len: 'chin', bangs: 'straight', extra: 'buns' },
  'twin-tails': { len: 'short', bangs: 'straight', extra: 'twin' },
  'two-block': { len: 'short', bangs: 'messy', extra: 'undercut' },
  undercut: { len: 'short', bangs: 'slick', extra: 'undercut' },
  'wolf-cut': { len: 'shoulder', bangs: 'spiky', extra: 'none', vol: 1 },
  'side-ponytail': { len: 'short', bangs: 'side', extra: 'side-pony' },
  'long-layered': { len: 'long', bangs: 'messy', extra: 'none' },
  'twin-braids': { len: 'short', bangs: 'straight', extra: 'braids' },
  'princess-half-up': { len: 'xlong', bangs: 'curtain', extra: 'half-up', wave: true },
  'see-through-bangs': { len: 'long', bangs: 'fringe', extra: 'none' },
  'messy-fringe': { len: 'short', bangs: 'messy', extra: 'none', vol: 1 },
  'dandy-cut': { len: 'short', bangs: 'straight', extra: 'none' },
  'hush-cut': { len: 'shoulder', bangs: 'fringe', extra: 'none', vol: 1 },
  'tied-back-long': { len: 'short', bangs: 'part', extra: 'low-pony' },
  'shoulder-perm': { len: 'shoulder', bangs: 'curtain', extra: 'none', wave: true, vol: 1 },
};

const LEN_END: Record<Len, number> = { buzz: 0, short: 0, chin: 30, shoulder: 36, long: 46, xlong: 54 };

function drawHairBack(L: Layer, h: HairDef) {
  const v = h.vol ?? 0;
  if (h.len !== 'buzz') L.ellipse(24, 16, 13 + v, 12.5 + v * 0.5, 'hair'); // tempurung belakang
  const end = LEN_END[h.len];
  if (end) {
    L.rect(Math.round(11 - v), 14, Math.round(36 + v), end - 3, 'hair');
    L.ellipse(24, end - 3, 13 + v, 3, 'hair');
    if (h.wave)
      for (let y = 18; y < end - 2; y += 4) {
        L.ellipse(10.5 - v, y, 1.6, 2, 'hair');
        L.ellipse(37.5 + v, y + 2, 1.6, 2, 'hair');
      }
    else
      for (let x = 13; x < 36; x += 4) L.set(x, end, null); // ujung berpotongan
  }
  if (h.extra === 'high-pony') L.poly([[28, 4], [35, 5.5], [40, 18], [38, 36], [34.5, 30], [34, 12]], 'hair');
  if (h.extra === 'twin')
    L.polyM(
      [[12.5, 7], [8, 10], [5, 28], [8, 42], [11.5, 32], [12.5, 15]],
      'hair',
    );
  if (h.extra === 'buns') L.ellipseM(14, 6, 4.6, 4.2, 'hair');
  if (h.extra === 'bun' || h.extra === 'half-up') L.ellipse(24, h.extra === 'bun' ? 2.8 : 4, 5.2, 4, 'hair');
  if (h.extra === 'puff') L.ellipse(24, 4, 9.5, 5.5, 'hair');
}

function drawHairFront(L: Layer, h: HairDef, feminine: boolean) {
  const v = h.vol ?? 0;
  // tempurung depan (puncak kepala)
  const capBottom = h.len === 'buzz' ? 12 : h.bangs === 'slick' ? 11 : 13;
  if (h.len === 'buzz') {
    L.ellipse(24, 16.5, 12.2, 11.8, 'hair', (_x, y) => y <= capBottom);
    L.polyM([[11.5, 11], [14, 11], [13.5, 17], [12, 18]], 'hair'); // sisi tipis, bukan botak
  }
  else L.ellipse(24, 15.5, 13 + v, 11.5 + v * 0.5, 'hair', (_x, y) => y <= capBottom);
  // jambang samping (menutup telinga) kecuali undercut/buzz
  if (h.len !== 'buzz' && h.extra !== 'undercut') {
    const sideEnd = h.len === 'short' ? (feminine ? 25 : 22) : h.len === 'chin' ? 29 : 30;
    L.polyM([[10.5 - v, 11], [15, 11], [14.5, sideEnd - 2], [12.5, sideEnd], [11 - v, sideEnd - 3]], 'hair');
  }
  if (h.extra === 'undercut') {
    L.rect(11, 13, 13, 18, 'hair2');
    L.rect(MID - 13, 13, MID - 11, 18, 'hair2');
  }
  // poni
  switch (h.bangs) {
    case 'straight':
      L.rect(13, 12, 34, 17, 'hair');
      for (let x = 13; x <= 34; x++) if (x % 3 !== 1) L.set(x, 18, 'hair');
      break;
    case 'side':
      L.poly([[12, 10], [36, 10], [35.5, 20], [30, 18], [21, 14.5], [13, 14]], 'hair');
      break;
    case 'curtain':
      L.polyM([[12.5, 10], [23.5, 10], [19, 14], [14.5, 20], [12.5, 21.5]], 'hair');
      break;
    case 'part':
      L.polyM([[12.5, 10], [23.5, 10], [21, 13], [15, 18], [13, 23]], 'hair');
      break;
    case 'fringe':
      L.rect(13, 12, 34, 15, 'hair');
      for (let x = 13; x <= 34; x += 2) L.rect(x, 16, x, 17, 'hair'); // poni tipis tembus pandang
      break;
    case 'messy':
    case 'spiky':
      L.rect(13, 11, 34, 14, 'hair');
      [[15, 19], [19.5, 18.5], [24, 17.5], [28.5, 18.5], [33, 19.5]].forEach(([x, tip]) =>
        L.poly([[x! - 3.5, 14], [x! + 3.5, 14], [x!, tip!]], 'hair'),
      );
      if (h.bangs === 'spiky')
        [[14, 4], [19, 1.5], [24, 0.5], [29, 1.5], [34, 4]].forEach(([x, tip]) => L.poly([[x! - 3.5, 8], [x! + 3.5, 8], [x!, tip!]], 'hair'));
      break;
    case 'slick':
      break;
  }
  // helai: garis gelap di poni
  for (let x = 16; x <= 32; x += 4)
    for (let y = 12; y < 17; y++) if (L.m[y * CW + x] === 'hair' && L.m[(y + 2) * CW + x] === 'hair') L.set(x, y, 'hair2');
  // kilau rambut: busur terang di puncak kepala
  for (let x = 15; x <= 30; x++) {
    const y = Math.round(7 + ((x - 22.5) / 7.5) ** 2 * 2);
    if (L.m[y * CW + x] === 'hair' && (x + y) % 5 !== 0) L.set(x, y, 'hairL');
  }
  // ekstra depan
  if (h.extra === 'side-pony') {
    L.poly([[33, 9], [39, 11], [42, 28], [38.5, 40], [35.5, 30], [35, 16]], 'hair');
    L.rect(33, 9, 35, 11, 'tie');
  }
  if (h.extra === 'low-pony') L.poly([[32, 26], [36, 25], [37, 39], [34.5, 44], [32.5, 37]], 'hair');
  if (h.extra === 'high-pony') L.rect(28, 4, 30, 6, 'tie');
  if (h.extra === 'twin') {
    L.rect(11, 8, 13, 10, 'tie');
    L.rect(MID - 13, 8, MID - 11, 10, 'tie');
  }
  if (h.extra === 'braids')
    for (let y = 22; y <= 44; y += 3) {
      L.ellipseM(12.5, y, 2.1, 1.8, y % 2 ? 'hair' : 'hair');
      L.set(12, y + 1, 'hair2');
      L.set(MID - 12, y + 1, 'hair2');
    }
  if (h.extra === 'crown') for (let x = 13; x <= 34; x += 3) L.ellipse(x, 9, 1.8, 1.6, 'hair');
}

// ---------- pakaian ----------
interface TopDef {
  sleeve: 0 | 1 | 2; // tanpa / pendek / panjang
  neck: 'round' | 'v' | 'collar' | 'hood' | 'off' | 'turtle' | 'tube' | 'strap';
  hem: number;
  open?: 'p' | 's' | 'w'; // jaket terbuka: warna dalaman
  flare?: number;
  trim?: boolean;
  puff?: boolean;
}
const TOP_RULES: [RegExp, TopDef][] = [
  [/dress/, { sleeve: 1, neck: 'round', hem: 52, flare: 3 }],
  [/hoodie/, { sleeve: 2, neck: 'hood', hem: 45 }],
  [/cropped-hoodie/, { sleeve: 2, neck: 'hood', hem: 39 }],
  [/cardigan|crop-jacket/, { sleeve: 2, neck: 'v', hem: 39, open: 'w' }],
  [/cropped-knit/, { sleeve: 2, neck: 'round', hem: 39 }],
  [/blazer|suit-jacket|tweed/, { sleeve: 2, neck: 'collar', hem: 46, open: 'w' }],
  [/trench|long-coat/, { sleeve: 2, neck: 'collar', hem: 50, open: 's', flare: 1 }],
  [/jacket|windbreaker|bomber|puffer/, { sleeve: 2, neck: 'round', hem: 45, open: 's', trim: true }],
  [/turtleneck/, { sleeve: 2, neck: 'turtle', hem: 45 }],
  [/knit|sweater/, { sleeve: 2, neck: 'round', hem: 45, trim: true }],
  [/shirt-and-vest|suit-vest|corset|vest/, { sleeve: 0, neck: 'v', hem: 44, open: 'w' }],
  [/sailor/, { sleeve: 1, neck: 'collar', hem: 44, trim: true }],
  [/puff-sleeve|ruffle|peplum/, { sleeve: 1, neck: 'round', hem: 44, puff: true, flare: 1 }],
  [/button-shirt|mandarin|flannel|harness-shirt|blouse/, { sleeve: 2, neck: 'collar', hem: 45 }],
  [/off-shoulder/, { sleeve: 1, neck: 'off', hem: 43 }],
  [/tube|bustier/, { sleeve: 0, neck: 'tube', hem: 40 }],
  [/cami|halter|lace-up|tank/, { sleeve: 0, neck: 'strap', hem: 43 }],
  [/oversized-tee/, { sleeve: 1, neck: 'round', hem: 47, flare: 1 }],
];
const TOP_DEFAULT: TopDef = { sleeve: 1, neck: 'round', hem: 44 };
export const topDef = (id: string): TopDef => TOP_RULES.find(([r]) => r.test(id))?.[1] ?? TOP_DEFAULT;

function drawTop(L: Layer, d: TopDef, wide: boolean, pose: Pose) {
  if (d.neck === 'hood') L.poly([[15, 29.5], [33, 29.5], [31, 33], [17, 33]], 'p2');
  const tl = torso(wide, d.hem, d.flare ?? 0);
  L.poly(tl, 'p');
  if (d.neck === 'tube') L.fill((_x, y) => y < 34, null);
  if (d.neck === 'off') L.fill((_x, y) => y < 32.5, null);
  if (d.neck === 'round' || d.neck === 'hood') L.ellipse(24, 30.5, 3.2, 1.8, null);
  if (d.neck === 'v' || d.neck === 'collar') L.poly([[20.5, 30], [27.5, 30], [24, 35.5]], null);
  if (d.neck === 'strap') {
    L.fill((_x, y) => y < 33.5, null);
    L.rect(19, 30, 19, 33, 'p');
    L.rect(MID - 19, 30, MID - 19, 33, 'p');
  }
  if (d.neck === 'turtle') L.rect(21, 27, 26, 31, 'p');
  if (d.open) {
    const inner: Mat = d.open === 's' ? 's' : d.open === 'w' ? 'w' : 'p';
    L.poly([[21.5, 30.5], [26.5, 30.5], [26, d.hem], [22, d.hem]], inner, true);
    L.rect(21, 32, 21, d.hem, 'p2');
    L.rect(26, 32, 26, d.hem, 'p2');
  }
  if (d.neck === 'collar') L.polyM([[19.5, 29.5], [24, 30.5], [21.5, 33.5]], 'w');
  if (d.neck === 'hood') {
    L.rect(22, 32, 22, 36, 'w');
    L.rect(25, 32, 25, 36, 'w');
  }
  if (d.trim) L.fill((_x, y) => y >= d.hem - 1.2 && y <= d.hem + 0.5, 'p2', true);
  // lengan baju mengikuti pose lengan
  if (d.sleeve) {
    const short = d.sleeve === 1;
    const aL = arm(pose.armL, wide);
    const aR = mirrorArm(arm(pose.armR, wide));
    for (const a of [aL, aR]) {
      L.fill((px, py) => inPoly(a.poly, px, py) && a.sleeveCut(px, py, short), 'p');
      if (d.puff && short) {
        const [sx, sy] = a.poly[1]!;
        L.ellipse(sx + (sx < 24 ? 0.5 : -0.5), sy + 0.5, 3.2, 2.6, 'p');
      }
    }
  }
}

interface BottomDef {
  kind: 'pants' | 'shorts' | 'skirt';
  hem: number;
  flare?: number;
  pleat?: boolean;
  tights?: boolean;
}
const BOTTOM_RULES: [RegExp, BottomDef][] = [
  [/mini-dress|tulle|tiered|a-line|tennis|skort|pleated-mini|plaid|denim-mini|bubble/, { kind: 'skirt', hem: 50, flare: 2.5, pleat: true }],
  [/pencil|midi|mermaid/, { kind: 'skirt', hem: 54, flare: 0.5 }],
  [/shorts-and-tights/, { kind: 'shorts', hem: 48, tights: true }],
  [/hot-pants|biker|denim-shorts/, { kind: 'shorts', hem: 48 }],
  [/bermuda|cargo-shorts|culottes/, { kind: 'shorts', hem: 52, flare: 1 }],
  [/wide|flare|bootcut|baggy|parachute|split-hem|palazzo/, { kind: 'pants', hem: 58, flare: 2 }],
  [/cropped-trousers/, { kind: 'pants', hem: 54 }],
];
const BOTTOM_DEFAULT: BottomDef = { kind: 'pants', hem: 58 };
export const bottomDef = (id: string): BottomDef => BOTTOM_RULES.find(([r]) => r.test(id))?.[1] ?? BOTTOM_DEFAULT;

function drawBottom(L: Layer, d: BottomDef, wide: boolean) {
  const x0 = wide ? 16.5 : 17.5, x1 = wide ? 31.5 : 30.5;
  const f = d.flare ?? 0;
  if (d.kind === 'skirt') {
    L.poly([[x0, 41.5], [x1, 41.5], [x1 + f, d.hem], [x0 - f, d.hem]], 's');
    if (d.pleat) for (let x = 19; x <= 29; x += 3) L.fill((px, py) => Math.abs(px - (x + ((py - 44) / 10) * (x - 24) * 0.25)) < 0.5 && py > 44 && py < d.hem, 's2', true);
  } else {
    L.rect(Math.ceil(x0), 42, Math.floor(x1), 46, 's');
    L.poly([[x0, 45], [24, 45], [23.5 - (d.kind === 'pants' ? 0 : 0), d.hem], [x0 - f, d.hem]], 's');
    L.poly([[24, 45], [x1, 45], [x1 + f, d.hem], [24.5, d.hem]], 's');
    L.fill((px, py) => px > 23.6 && px < 24.4 && py > 47 && py < d.hem, 's2', true);
  }
  L.fill((_x, y) => y >= 41.5 && y <= 42.6, 's2', true); // ikat pinggang
}

type ShoeKind = 'sneaker' | 'boot' | 'heel' | 'flat';
const shoeKind = (id: string): ShoeKind =>
  /boot/.test(id) ? 'boot' : /heel/.test(id) ? 'heel' : /sneaker|running/.test(id) ? 'sneaker' : 'flat';

function drawShoes(L: Layer, kind: ShoeKind, wide: boolean) {
  const x0 = wide ? 16.5 : 17.5;
  const top = kind === 'boot' ? 51 : 56.5;
  L.polyM([[x0, top], [23, top], [23.5, 61], [x0 - 1.5, 61], [x0 - 1.5, 59]], 'p');
  if (kind === 'sneaker') {
    L.fill((_x, y) => y > 60.5 && y < 62.5 && _x > x0 - 2 && _x < 24, 'w');
    L.fill((_x, y) => y > 60.5 && y < 62.5 && _x > 24 && _x < MID + 2 - x0, 'w');
    L.rect(19, 58, 21, 58, 'w'); // tali
    L.rect(MID - 21, 58, MID - 19, 58, 'w');
  } else {
    L.fill((_x, y) => y > 60.5 && y < 61.6 && _x > x0 - 2 && _x < MID + 2 - x0, 'p2', true);
    if (kind === 'heel') {
      L.rect(22, 61, 22, 62, 'p2');
      L.rect(MID - 22, 61, MID - 22, 62, 'p2');
    }
  }
}

// ---------- komposisi ----------
export interface ChibiLook {
  feminine: boolean;
  skin: number;
  hairColor: string;
  hairStyle: string;
  eyeShape: string;
  eyeColor: number;
  makeup?: { overlay: string; color: string }[];
}

function poseFor(anim: AnimationId, k: number): Pose {
  switch (anim) {
    case 'wave':
      return { armL: 'down', armR: 'up', mouth: 'open', eyes: k % 2 ? 'happy' : 'open' };
    case 'celebrate':
      return { armL: 'up', armR: 'up', mouth: 'open', eyes: 'happy' };
    case 'sing':
    case 'rap':
      return { armL: 'down', armR: 'hip', mouth: k % 2 ? 'open' : 'smile', eyes: k % 3 === 2 ? 'happy' : 'open' };
    case 'sad':
      return { armL: 'down', armR: 'down', mouth: 'frown', eyes: 'open' };
    case 'sleep':
      return { armL: 'down', armR: 'down', mouth: 'flat', eyes: 'closed' };
    case 'workout':
      return { armL: k % 2 ? 'up' : 'down', armR: k % 2 ? 'down' : 'up', mouth: 'flat', eyes: 'open' };
    default:
      if (anim.startsWith('dance')) {
        const s = k % 4;
        return { armL: s === 1 ? 'up' : s === 3 ? 'hip' : 'down', armR: s === 3 ? 'up' : s === 1 ? 'hip' : 'down', mouth: 'open', eyes: s % 2 ? 'happy' : 'open' };
      }
      return { armL: 'down', armR: 'down', mouth: 'smile', eyes: k % 6 === 5 ? 'closed' : 'open' };
  }
}

/** Gerak seluruh sprite per animasi: [dx, dy, balik]. */
function motion(anim: AnimationId, k: number): [number, number, boolean] {
  if (anim === 'celebrate') return [0, [0, -6, -10, -4][k % 4]!, false];
  if (anim.startsWith('dance')) return [[0, 2, 0, -2][k % 4]!, k % 2 ? -2 : 0, k % 4 >= 2];
  if (anim === 'walk') return [0, k % 2 ? -1 : 0, false];
  if (anim === 'sit') return [0, 6, false];
  if (anim === 'sad') return [0, 1, false];
  return [0, anim === 'idle' ? 0 : k % 2, false];
}

/** PNG pemilik untuk satu bagian: abu-abu netral diwarnai `tint` (gelap-terang tetap), warna lain apa adanya. */
function partPng(path: string, tint: RGBA | null): PixelBuffer | null {
  const src = getOverride(`chibi/${path}`);
  if (!src || src.w !== CW || src.h !== CH) return null;
  if (!tint) return src;
  const out = src.clone();
  for (let i = 0; i < out.data.length; i++) {
    const c = out.data[i]!;
    if (!(c & 255)) continue;
    const [r, g, b] = channels(c);
    if (Math.max(r, g, b) - Math.min(r, g, b) > 18 || c === OUTLINE_DARK) continue;
    const d = luminance(c) - 0.62;
    out.data[i] = (d >= 0 ? lighten(tint, Math.min(0.6, d * 1.4)) : darken(tint, Math.min(0.8, -d * 1.4))) | (c & 255);
  }
  return out;
}

/** Satu frame karakter chibi 48×64 (res 2). */
export function chibiCharacter(look: ChibiLook, o: OutfitSprite, anim: AnimationId, frame: number): PixelBuffer {
  const n = ANIMATIONS[anim].frames.length;
  const k = ((frame % n) + n) % n;
  const pose = poseFor(anim, k);
  const wide = !look.feminine;
  const hair = CHIBI_HAIR[look.hairStyle] ?? (look.feminine ? CHIBI_HAIR['long-straight']! : CHIBI_HAIR['side-part']!);
  const [h1, h2] = look.hairColor.split('/');
  const hairC = hexToRgba(h1!);
  const skin = hexToRgba(SKIN_TONES[look.skin] ?? SKIN_TONES[1]);
  const eyeC = hexToRgba(EYE_COLORS[look.eyeColor]?.hex ?? EYE_COLORS[1].hex);
  const lip = look.makeup?.find((m) => m.overlay.startsWith('lip'))?.color;
  const blushM = look.makeup?.find((m) => m.overlay.startsWith('blush'))?.color;
  const p = hexToRgba(o.primary);
  const s = hexToRgba(o.secondary);
  const shoeC = luminance(s) > 0.85 ? s : darken(s, 0.3);
  const col: Partial<Record<Mat, RGBA>> = {
    skin,
    hair: hairC,
    hair2: darken(hairC, 0.3),
    hairL: lighten(hairC, 0.4),
    p,
    p2: darken(p, 0.28),
    s,
    s2: darken(s, 0.28),
    w: hexToRgba('#F7F4EE'),
    k: hexToRgba('#2E2A3A'),
    tie: hexToRgba('#E05A8B'),
    line: OUTLINE_DARK,
    eyeD: darken(eyeC, 0.35),
    eye: eyeC,
    eyeL: lighten(eyeC, 0.35),
    shine: hexToRgba('#FFFFFF'),
    mouth: hexToRgba('#8E3B4A'),
    tongue: hexToRgba(lip ?? '#F08A9B'),
    blush: mix(skin, hexToRgba(blushM ?? '#FF7F98'), 0.4),
  };
  if (lip) col.mouth = darken(hexToRgba(lip), 0.15);

  const out = new PixelBuffer(CW, CH);
  out.res = 2;
  const tone2 = h2 ? hexToRgba(h2) : undefined;
  const layer = (path: string, tint: RGBA | null, draw: (L: Layer) => void, outline = true, c = col) => {
    const png = partPng(path, tint);
    if (png) return out.draw(png, 0, 0);
    const L = new Layer();
    draw(L);
    paint(out, L, c, outline, tone2);
  };
  // bayangan lantai
  for (let x = 14; x <= 33; x++) out.set(x, 63, hexToRgba('#1B1429', x > 16 && x < 31 ? 80 : 45));
  layer(`hair-back/${look.hairStyle}`, hairC, (L) => drawHairBack(L, hair));
  layer(`body/${look.feminine ? 'girl' : 'boy'}`, skin, (L) => drawBody(L, wide, pose));
  layer(`bottom/${o.bottom}`, s, (L) => drawBottom(L, bottomDef(o.bottom), wide));
  layer(`shoes/${o.shoes}`, shoeC, (L) => drawShoes(L, shoeKind(o.shoes), wide), true, { ...col, p: shoeC, p2: darken(shoeC, 0.3) });
  layer(`top/${o.top}`, p, (L) => drawTop(L, topDef(o.top), wide, pose));
  layer(`face/${look.eyeShape}`, null, (L) => drawFace(L, look.eyeShape, pose, look.feminine), false);
  layer(`hair-front/${look.hairStyle}`, hairC, (L) => drawHairFront(L, hair, look.feminine));
  if (anim === 'sleep') {
    const rot = new PixelBuffer(CW, CH);
    rot.res = 2;
    for (let y = 0; y < CH; y++)
      for (let x = 0; x < CW; x++) {
        const c = out.get(x, y);
        if (c & 255) rot.set(CH - 1 - y - (CH - CW) / 2, CH - (CW - x) + 6, c);
      }
    return rot;
  }
  const [dx, dy, flip] = motion(anim, k);
  const fin = new PixelBuffer(CW, CH);
  fin.res = 2;
  fin.draw(flip ? out.flipped() : out, dx, dy);
  return fin;
}
