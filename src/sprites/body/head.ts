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
] as const;

/** Mata kiri 3×3: n = garis/bulu mata, e = iris, w = kilau. Mata kanan dicerminkan. */
export const EYE_SHAPES: Record<string, string[]> = {
  round: ['.nn', 'nwe', 'nee'],
  big: ['nnn', 'nwe', 'eee'],
  almond: ['...', 'nnn', 'nwe'],
  upturned: ['..n', 'nnw', 'nee'],
  droopy: ['n..', 'nnn', 'ewe'],
  monolid: ['...', 'nnn', '.ne'],
  dot: ['...', '.n.', '.e.'],
  sparkle: ['.n.', 'nwn', 'nen'],
};
export const EYE_SHAPE_IDS = Object.keys(EYE_SHAPES);

const EXPR_EYES: Partial<Record<Eyes, string[]>> = {
  closed: ['...', '...', 'nnn'],
  happy: ['...', '.n.', 'n.n'],
  focus: ['...', 'nnn', 'nee'],
};

/** Kotak isi kepala 12×11 (tanpa outline). Kiri-atas relatif ke anchor kepala. */
export const HEAD = { w: 12, h: 11, dx: -6, dy: -11 } as const;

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
  for (let y = 0; y < HEAD.h; y++) {
    // rahang maskulin lebih persegi
    const inset = y === 0 ? 2 : y === HEAD.h - 1 ? (masculine ? 1 : 2) : y === 1 ? 1 : y === HEAD.h - 2 ? (masculine ? 0 : 1) : 0;
    for (let x = inset; x < HEAD.w - inset; x++) {
      const shade = x >= HEAD.w - 1 - inset || y === HEAD.h - 1;
      buf.set(ox + x, oy + y, shade ? Ks : K, Tag.Skin);
    }
  }
  // telinga
  if (!side) {
    buf.set(ox - 1, oy + 5, K, Tag.Skin);
    buf.set(ox - 1, oy + 6, Ks, Tag.Skin);
  }
  buf.set(ox + HEAD.w, oy + 5, K, Tag.Skin);
  buf.set(ox + HEAD.w, oy + 6, Ks, Tag.Skin);
}

/** Koordinat fitur wajah dalam kotak kepala. */
export function faceLayout(side: boolean) {
  const shift = side ? 1 : 0;
  return {
    eyeL: [2 + shift, 5] as [number, number],
    eyeR: [7 + shift, 5] as [number, number],
    mouth: [5 + shift, 9] as [number, number],
    cheekL: [1 + shift, 8] as [number, number],
    cheekR: [9 + shift, 8] as [number, number],
    browY: 4,
  };
}

function stampEye(buf: PixelBuffer, x: number, y: number, rows: string[], mirror: boolean, eye: RGBA): void {
  const dark = hexToRgba('#2B1E2F');
  const white = hexToRgba('#FFFFFF');
  rows.forEach((row, ry) => {
    for (let rx = 0; rx < 3; rx++) {
      const ch = row[mirror ? 2 - rx : rx];
      const c = ch === 'n' ? dark : ch === 'e' ? eye : ch === 'w' ? white : 0;
      if (c) buf.set(x + rx, y + ry, c, Tag.Other);
    }
  });
}

export function drawFace(buf: PixelBuffer, anchor: [number, number], f: FaceSpec): void {
  const [ox, oy] = headOrigin(anchor);
  const L = faceLayout(f.side);
  const eye = hexToRgba(f.eyeColor);
  const base = EYE_SHAPES[f.eyeShape] ?? EYE_SHAPES.round!;
  const exprL = f.eyes === 'open' || f.eyes === 'sad' || f.eyes === 'wink' ? base : (EXPR_EYES[f.eyes] ?? base);
  const exprR = f.eyes === 'wink' ? EXPR_EYES.happy! : exprL;
  stampEye(buf, ox + L.eyeL[0], oy + L.eyeL[1], exprL, false, eye);
  // Pose samping (3/4): mata jauh lebih sempit.
  stampEye(buf, ox + L.eyeR[0], oy + L.eyeR[1], exprR, true, eye);

  // mulut
  const [mx, my] = [ox + L.mouth[0], oy + L.mouth[1]];
  const m = f.masculine ? darken(hexToRgba(f.skin), 0.32) : hexToRgba('#B0485B');
  const dark = f.masculine ? darken(hexToRgba(f.skin), 0.6) : hexToRgba('#5A2333');
  const white = hexToRgba('#FFFFFF');
  switch (f.mouth) {
    case 'smile':
      buf.set(mx, my, m, Tag.Other);
      buf.set(mx + 1, my, m, Tag.Other);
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
