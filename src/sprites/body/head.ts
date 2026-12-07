// Kepala, wajah, mata (8 bentuk), alis, mulut — digambar relatif ke anchor kepala.
import { PixelBuffer, Tag } from '../buffer';
import { darken, hexToRgba, lighten, type RGBA } from '../color';
import type { Eyes, Mouth } from './anchors';

export const SKIN_TONES = ['#FFE0C7', '#F6CBA6', '#E8B48A', '#D19A6A', '#B07A4F', '#8D5A3B', '#6B4129', '#4A2C1C'] as const;
export const EYE_COLORS = [
  { id: 'black', hex: '#1E1A24' },
  { id: 'dark-brown', hex: '#3B2418' },
  { id: 'brown', hex: '#6B4226' },
  { id: 'grey', hex: '#6E7180' },
  { id: 'dark-blue', hex: '#26416B' },
  { id: 'dark-green', hex: '#2E5240' },
  // baru (pratinjau /preview/hair; idol di game masih memakai indeks 0–2)
  { id: 'hazel', hex: '#8E6A3A' },
  { id: 'amber', hex: '#C08A2E' },
  { id: 'gold', hex: '#D8B040' },
  { id: 'blue', hex: '#3A7BD5' },
  { id: 'sky', hex: '#7FB8E8' },
  { id: 'teal', hex: '#2E9C9C' },
  { id: 'green', hex: '#3FA060' },
  { id: 'violet', hex: '#7A4FB5' },
  { id: 'pink', hex: '#D9628F' },
  { id: 'red', hex: '#B8323A' },
  { id: 'silver', hex: '#B8BCC8' },
  { id: 'steel-blue', hex: '#6C8DAE' },
] as const;
export const NEW_EYE_COLOR_FROM = 6;

/** Mata kiri 3×4 gaya chibi: n = garis atas/bulu mata, e = iris gelap, w = kilau. Mata kanan dicerminkan. */
export const EYE_SHAPES: Record<string, string[]> = {
  round: ['nnn', 'nwe', 'eee', '.e.'],
  big: ['nnn', 'nwe', 'ewe', 'eee'],
  almond: ['...', 'nnn', 'nwe', '.ee'],
  upturned: ['..n', 'nnw', 'nee', '.e.'],
  droopy: ['n..', 'nnn', 'ewe', '.ee'],
  monolid: ['...', 'nnn', 'nwe', '...'],
  dot: ['...', '.n.', '.w.', '.e.'],
  sparkle: ['.n.', 'nwn', 'nen', '.e.'],
};
export const EYE_SHAPE_IDS = Object.keys(EYE_SHAPES);

const EXPR_EYES: Partial<Record<Eyes, string[]>> = {
  closed: ['...', '...', 'nnn', '...'],
  happy: ['...', '.n.', 'n.n', '...'],
  focus: ['...', 'nnn', 'nee', '.e.'],
};

/** Kotak isi kepala 14×12 bergaya chibi (tanpa outline). Kiri-atas relatif ke anchor kepala. */
export const HEAD = { w: 14, h: 12, dx: -7, dy: -12 } as const;

export interface FaceSpec {
  skin: string;
  eyeShape: string;
  eyeColor: string;
  eyes: Eyes;
  mouth: Mouth;
  tear: boolean;
  side: boolean;
  browColor: string;
  browStyle?: 'arched' | 'feathered' | 'soft-angle' | 'straight';
  sad?: boolean;
  /** Wajah maskulin: rahang lebih tegas, bibir warna kulit, alis lebih tebal. */
  masculine?: boolean;
}

/** Posisi kiri-atas kotak kepala di frame. */
export function headOrigin(anchor: [number, number]): [number, number] {
  return [anchor[0] + HEAD.dx, anchor[1] + HEAD.dy];
}

export function drawHead(buf: PixelBuffer, anchor: [number, number], skin: string, side: boolean, masculine = false): void {
  const [ox, oy] = headOrigin(anchor);
  const K = hexToRgba(skin);
  const Ks = darken(K, 0.16);
  const Kl = lighten(K, 0.08);
  for (let y = 0; y < HEAD.h; y++) {
    // kepala bulat chibi; rahang maskulin sedikit lebih persegi, feminin lebih runcing lembut
    const inset = y === 0 ? 3 : y === 1 ? 1 : y === HEAD.h - 1 ? (masculine ? 2 : 3) : y === HEAD.h - 2 ? (masculine ? 1 : 1) : y === HEAD.h - 3 && !masculine ? 0 : 0;
    for (let x = inset; x < HEAD.w - inset; x++) {
      // bayangan lembut di sisi kanan & dagu, sorot tipis di pipi kiri atas
      const shade = x >= HEAD.w - 1 - inset || y === HEAD.h - 1;
      const lit = x <= inset + 1 && y >= 3 && y <= 6;
      buf.set(ox + x, oy + y, shade ? Ks : lit ? Kl : K, Tag.Skin);
    }
  }
  // telinga
  if (!side) {
    buf.set(ox - 1, oy + 6, K, Tag.Skin);
    buf.set(ox - 1, oy + 7, Ks, Tag.Skin);
  }
  buf.set(ox + HEAD.w, oy + 6, K, Tag.Skin);
  buf.set(ox + HEAD.w, oy + 7, Ks, Tag.Skin);
}

/** Koordinat fitur wajah dalam kotak kepala. */
export function faceLayout(side: boolean) {
  const shift = side ? 1 : 0;
  return {
    eyeL: [3 + shift, 5] as [number, number],
    eyeR: [8 + shift, 5] as [number, number],
    mouth: [6 + shift, 10] as [number, number],
    cheekL: [2 + shift, 9] as [number, number],
    cheekR: [11 + shift, 9] as [number, number],
    browY: 4,
  };
}

function stampEye(buf: PixelBuffer, x: number, y: number, rows: string[], mirror: boolean, eye: RGBA, lash = false): void {
  const dark = hexToRgba('#2B1E2F');
  const white = hexToRgba('#FFFFFF');
  // bulu mata (feminin): satu piksel di sudut luar atas
  if (lash && rows[0]?.includes('n')) buf.set(mirror ? x + 3 : x - 1, y, dark, Tag.Other);
  rows.forEach((row, ry) => {
    for (let rx = 0; rx < 3; rx++) {
      const ch = row[mirror ? 2 - rx : rx];
      // iris bergradasi: makin terang ke bawah agar mata tampak berkilau (gaya chibi)
      const c = ch === 'n' ? dark : ch === 'e' ? (ry >= 3 ? lighten(eye, 0.45) : ry === 2 ? lighten(eye, 0.22) : eye) : ch === 'w' ? white : 0;
      if (c) buf.set(x + rx, y + ry, c, Tag.Other);
    }
  });
}

function mixBlush(skin: RGBA, amt: number): RGBA {
  const pink = hexToRgba('#FF8FA8');
  const ch = (c: RGBA, sh: number) => (c >>> sh) & 255;
  const m = (sh: number) => Math.round(ch(skin, sh) * (1 - amt) + ch(pink, sh) * amt);
  return ((m(24) << 24) | (m(16) << 16) | (m(8) << 8) | 255) >>> 0;
}

export function drawFace(buf: PixelBuffer, anchor: [number, number], f: FaceSpec): void {
  const [ox, oy] = headOrigin(anchor);
  const L = faceLayout(f.side);
  const eye = hexToRgba(f.eyeColor);
  const base = EYE_SHAPES[f.eyeShape] ?? EYE_SHAPES.round!;
  const exprL = f.eyes === 'open' || f.eyes === 'sad' || f.eyes === 'wink' ? base : (EXPR_EYES[f.eyes] ?? base);
  const exprR = f.eyes === 'wink' ? EXPR_EYES.happy! : exprL;
  const lash = !f.masculine;
  stampEye(buf, ox + L.eyeL[0], oy + L.eyeL[1], exprL, false, eye, lash);
  // Pose samping (3/4): mata jauh lebih sempit.
  stampEye(buf, ox + L.eyeR[0], oy + L.eyeR[1], exprR, true, eye, lash && !f.side);
  // rona pipi lembut khas chibi (lebih jelas pada karakter perempuan)
  const blush = mixBlush(hexToRgba(f.skin), f.masculine ? 0.12 : 0.3);
  buf.set(ox + L.cheekL[0], oy + L.cheekL[1], blush, Tag.Skin);
  if (!f.side) buf.set(ox + L.cheekR[0], oy + L.cheekR[1], blush, Tag.Skin);
  if (!f.masculine) {
    buf.set(ox + L.cheekL[0] + 1, oy + L.cheekL[1], blush, Tag.Skin);
    if (!f.side) buf.set(ox + L.cheekR[0] - 1, oy + L.cheekR[1], blush, Tag.Skin);
  }

  // mulut
  const [mx, my] = [ox + L.mouth[0], oy + L.mouth[1]];
  const m = f.masculine ? darken(hexToRgba(f.skin), 0.5) : hexToRgba('#B0485B');
  const dark = f.masculine ? darken(hexToRgba(f.skin), 0.6) : hexToRgba('#5A2333');
  const white = hexToRgba('#FFFFFF');
  switch (f.mouth) {
    case 'smile':
      // pria: senyum kecil 1 px; wanita: bibir 2 px merah muda
      buf.set(mx, my, m, Tag.Other);
      if (!f.masculine) buf.set(mx + 1, my, m, Tag.Other);
      break;
    case 'open':
      buf.set(mx, my - 1, dark, Tag.Other);
      buf.set(mx + 1, my - 1, dark, Tag.Other);
      buf.set(mx, my, m, Tag.Other);
      buf.set(mx + 1, my, m, Tag.Other);
      break;
    case 'o':
      buf.set(mx, my - 1, dark, Tag.Other);
      buf.set(mx, my, dark, Tag.Other);
      break;
    case 'flat':
      buf.set(mx, my, dark, Tag.Other);
      buf.set(mx + 1, my, dark, Tag.Other);
      break;
    case 'sad':
      buf.set(mx, my - 1, dark, Tag.Other);
      buf.set(mx + 1, my - 1, dark, Tag.Other);
      buf.set(mx - 1, my, dark, Tag.Other);
      buf.set(mx + 2, my, dark, Tag.Other);
      break;
    case 'grin':
      for (let i = -1; i <= 2; i++) buf.set(mx + i, my - 1, white, Tag.Other);
      buf.set(mx, my, m, Tag.Other);
      buf.set(mx + 1, my, m, Tag.Other);
      break;
    case 'eat':
      buf.set(mx, my - 1, m, Tag.Other);
      buf.set(mx + 1, my - 1, m, Tag.Other);
      buf.set(mx, my, m, Tag.Other);
      buf.set(mx + 1, my, m, Tag.Other);
      buf.set(ox + L.cheekR[0], oy + L.cheekR[1], lighten(hexToRgba(f.skin), 0.2), Tag.Skin);
      break;
  }
  if (f.tear) {
    const tear = hexToRgba('#8FD3FF');
    buf.set(ox + L.eyeL[0] + 1, oy + L.eyeL[1] + 3, tear, Tag.Other);
    buf.set(ox + L.eyeL[0] + 1, oy + L.eyeL[1] + 4, tear, Tag.Other);
  }
}

/** Alis; gaya dari makeup (brow-*). Tertutup poni bila poni panjang. */
export function drawBrows(buf: PixelBuffer, anchor: [number, number], f: FaceSpec): void {
  const [ox, oy] = headOrigin(anchor);
  const L = faceLayout(f.side);
  const c = darken(hexToRgba(f.browColor), 0.15);
  const y = oy + L.browY;
  const style = f.browStyle ?? 'straight';
  const sad = f.eyes === 'sad' || f.sad;
  for (const [ex, mirror] of [
    [L.eyeL[0], false],
    [L.eyeR[0], true],
  ] as const) {
    const x = ox + ex;
    // inner = sisi dekat hidung
    const inner = mirror ? x : x + 2;
    const outer = mirror ? x + 2 : x;
    const mid = x + 1;
    if (sad) {
      buf.set(inner, y - 1, c, Tag.Other);
      buf.set(mid, y, c, Tag.Other);
      buf.set(outer, y, c, Tag.Other);
      continue;
    }
    if (f.masculine && style === 'straight') {
      // alis tebal & lurus
      buf.set(inner, y, c, Tag.Other);
      buf.set(mid, y, c, Tag.Other);
      buf.set(outer, y, c, Tag.Other);
      buf.set(mid, y - 1, c, Tag.Other);
      buf.set(outer, y - 1, c, Tag.Other);
      continue;
    }
    switch (style) {
      case 'arched':
        buf.set(inner, y, c, Tag.Other);
        buf.set(mid, y - 1, c, Tag.Other);
        buf.set(outer, y, c, Tag.Other);
        break;
      case 'feathered':
        buf.set(inner, y, c, Tag.Other);
        buf.set(inner, y - 1, c, Tag.Other);
        buf.set(mid, y, c, Tag.Other);
        buf.set(outer, y, c, Tag.Other);
        break;
      case 'soft-angle':
        buf.set(inner, y, c, Tag.Other);
        buf.set(mid, y, c, Tag.Other);
        buf.set(outer, y + 1, c, Tag.Other);
        break;
      default:
        buf.set(inner, y, c, Tag.Other);
        buf.set(mid, y, c, Tag.Other);
        buf.set(outer, y, c, Tag.Other);
    }
  }
}
