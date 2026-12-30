// Aset grafis prosedural (VISUAL_SPEC §5): font pixel, logo grup, lightstick, cover album, photocard.
import type { Era } from '@/engine/brand';
import { ERA_SYMBOLS, eraOn } from './era';
import { PixelBuffer, Tag } from './buffer';
import { darken, hashString, hexToRgba, lighten, mix, OUTLINE_DARK, rng, type RGBA } from './color';
import { composeCharacter, type Appearance } from './character';
import type { OutfitSprite } from '@/data/schemas';


// ---------- Font pixel 5×7 (huruf besar, angka, beberapa tanda baca) ----------
const G: Record<string, string> = {
  A: '01110100011000111111100011000110001', B: '11110100011000111110100011000111110', C: '01110100011000010000100001000101110',
  D: '11110100011000110001100011000111110', E: '11111100001000011110100001000011111', F: '11111100001000011110100001000010000',
  G: '01110100011000010111100011000101111', H: '10001100011000111111100011000110001', I: '01110001000010000100001000010001110',
  J: '00111000100001000010000101001001100', K: '10001100101010011000101001001010001', L: '10000100001000010000100001000011111',
  M: '10001110111010110101100011000110001', N: '10001110011010110011100011000110001', O: '01110100011000110001100011000101110',
  P: '11110100011000111110100001000010000', Q: '01110100011000110001101011001001101', R: '11110100011000111110101001001010001',
  S: '01111100001000001110000010000111110', T: '11111001000010000100001000010000100', U: '10001100011000110001100011000101110',
  V: '10001100011000110001100010101000100', W: '10001100011000110101101011010101010', X: '10001100010101000100010101000110001',
  Y: '10001100010101000100001000010000100', Z: '11111000010001000100010001000011111', '0': '01110100011001110101110011000101110',
  '1': '00100011000010000100001000010001110', '2': '01110100010000100010001000100011111', '3': '11111000100010000010000011000101110',
  '4': '00010001100101010010111110001000010', '5': '11111100001111000001000011000101110', '6': '00110010001000011110100011000101110',
  '7': '11111000010001000100010000100001000', '8': '01110100011000101110100011000101110', '9': '01110100011000101111000010001001100',
  ' ': '00000000000000000000000000000000000', '-': '00000000000000011111000000000000000', ':': '00000001100110000000011000110000000',
  '%': '11001110010001000100010001001110011', '!': '00100001000010000100001000000000100', '?': '01110100010000100010001000000000100', '.': '00000000000000000000000000110001100',
  '&': '01100100101010001000101011001001101', '+': '00000001000010011111001000010000000', '*': '00000101010111001110101010000000000',
  "'": '00100001000100000000000000000000000', '/': '00001000010001000100010001000010000',
};

export function textWidth(s: string, scale = 1): number {
  return Math.max(0, s.length * 6 - 1) * scale;
}

/** Tulis teks 5×7 (skala integer) dengan outline opsional. */
export function drawText(buf: PixelBuffer, text: string, x: number, y: number, color: RGBA, scale = 1, outline?: RGBA): void {
  const s = text.toUpperCase();
  const plot = (px: number, py: number, c: RGBA) => {
    for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) buf.set(px + dx, py + dy, c, Tag.Other);
  };
  if (outline)
    for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const)
      [...s].forEach((ch, i) => {
        const g = G[ch] ?? G['?']!;
        for (let k = 0; k < 35; k++) if (g[k] === '1') plot(x + (i * 6 + (k % 5)) * scale + ox, y + Math.floor(k / 5) * scale + oy, outline);
      });
  [...s].forEach((ch, i) => {
    const g = G[ch] ?? G['?']!;
    for (let k = 0; k < 35; k++) if (g[k] === '1') plot(x + (i * 6 + (k % 5)) * scale, y + Math.floor(k / 5) * scale, color);
  });
}

// ---------- Logo grup 64×24 ----------
export const LOGO_STYLES = 14;
export function composeLogo(name: string, color: string, style: number): PixelBuffer {
  const b = new PixelBuffer(64, 24);
  const C = hexToRgba(color);
  const text = name.slice(0, 10);
  const scale = textWidth(text) <= 54 && text.length <= 5 ? 2 : 1;
  const w = textWidth(text, scale);
  const x = Math.max(1, Math.floor((64 - w) / 2));
  const y = scale === 2 ? 5 : 8;
  const r = rng(hashString(name));
  switch (style % LOGO_STYLES) {
    case 0: // bingkai persegi
      b.rect(0, 0, 63, 0, C);
      b.rect(0, 23, 63, 23, C);
      b.rect(0, 0, 0, 23, C);
      b.rect(63, 0, 63, 23, C);
      break;
    case 1: // bintang di sisi
      for (const sx of [3, 58]) {
        b.rect(sx, 11, sx + 2, 11, lighten(C, 0.3));
        b.rect(sx + 1, 10, sx + 1, 12, lighten(C, 0.3));
      }
      break;
    case 2: // garis bawah tebal
      b.rect(x - 2, y + 7 * scale + 2, x + w + 1, y + 7 * scale + 3, C);
      break;
    case 3: // pita latar
      b.rect(0, 4, 63, 19, darken(C, 0.4));
      break;
    case 4: // mahkota kecil
      for (const k of [0, 3, 6]) b.rect(28 + k, 0, 28 + k, 2, hexToRgba('#FFC857'));
      b.rect(28, 2, 34, 3, hexToRgba('#FFC857'));
      break;
    case 5: // glitch
      for (let k = 0; k < 8; k++) {
        const gy = r() * 22;
        b.rect(Math.floor(r() * 50), Math.floor(gy), Math.floor(r() * 50) + 8, Math.floor(gy), mix(C, hexToRgba('#4FA3FF'), 0.5));
      }
      break;
    case 6: // bingkai ganda + titik sudut
      b.rect(1, 1, 62, 1, C); b.rect(1, 22, 62, 22, C); b.rect(1, 1, 1, 22, C); b.rect(62, 1, 62, 22, C);
      b.rect(3, 3, 60, 3, darken(C, 0.3)); b.rect(3, 20, 60, 20, darken(C, 0.3));
      for (const [px, py] of [[0, 0], [63, 0], [0, 23], [63, 23]] as const) b.set(px, py, hexToRgba('#FFC857'));
      break;
    case 7: // sayap di kedua sisi
      for (let k = 0; k < 5; k++) {
        b.rect(1 + k, 8 + k, 6, 8 + k, lighten(C, 0.2 + k * 0.05));
        b.rect(57, 8 + k, 62 - k, 8 + k, lighten(C, 0.2 + k * 0.05));
      }
      break;
    case 8: // lencana bulat di belakang
      for (let yy = 0; yy < 24; yy++)
        for (let xx = 0; xx < 64; xx++) if ((xx - 31.5) ** 2 / (31 * 31) + (yy - 11.5) ** 2 / (11.5 * 11.5) <= 1) b.set(xx, yy, darken(C, 0.55));
      break;
    case 9: // neon: cahaya warna di sekeliling teks (digambar di bawah)
      drawText(b, text, x - 1, y, hexToRgba(color, 110), scale);
      drawText(b, text, x + 1, y, hexToRgba(color, 110), scale);
      drawText(b, text, x, y - 1, hexToRgba(color, 110), scale);
      drawText(b, text, x, y + 1, hexToRgba(color, 110), scale);
      break;
    case 10: // bayangan 3D
      drawText(b, text, x + 2, y + 2, darken(C, 0.6), scale);
      break;
    case 11: // deret berlian atas & bawah
      for (let xx = 4; xx < 62; xx += 8) {
        b.set(xx, 1, C); b.set(xx - 1, 2, C); b.set(xx + 1, 2, C); b.set(xx, 3, C);
        b.set(xx, 20, C); b.set(xx - 1, 21, C); b.set(xx + 1, 21, C); b.set(xx, 22, C);
      }
      break;
    case 12: // kurung siku
      b.rect(2, 2, 2, 21, C); b.rect(2, 2, 6, 2, C); b.rect(2, 21, 6, 21, C);
      b.rect(61, 2, 61, 21, C); b.rect(57, 2, 61, 2, C); b.rect(57, 21, 61, 21, C);
      break;
    case 13: // garis miring sporty
      for (let k = 0; k < 4; k++) b.rect(k * 3, 19 - k, 63 - k * 3, 19 - k, k % 2 ? darken(C, 0.3) : lighten(C, 0.2));
      break;
  }
  const ink = style % LOGO_STYLES === 3 || style % LOGO_STYLES === 8 ? hexToRgba('#FFFFFF') : style % LOGO_STYLES === 9 ? lighten(C, 0.5) : C;
  drawText(b, text, x, y, ink, scale, OUTLINE_DARK);
  return b;
}

// ---------- Lightstick 16×32 ----------
export const LIGHTSTICK_SHAPES = ['star', 'heart', 'round', 'crown', 'moon', 'gem', 'bolt', 'flower', 'cat', 'note', 'butterfly', 'planet', 'cube', 'wing'] as const;
export type LightstickShape = (typeof LIGHTSTICK_SHAPES)[number];
const LS: Record<LightstickShape, string[]> = {
  star: ['.......x........', '......xxx.......', '......xxx.......', '..xxxxxxxxxxx...', '...xxxxxxxxx....', '....xxxxxxx.....', '....xxx.xxx.....', '...xx.....xx....'],
  heart: ['................', '..xxx...xxx.....', '.xxxxx.xxxxx....', '.xxxxxxxxxxx....', '..xxxxxxxxx.....', '...xxxxxxx......', '....xxxxx.......', '......x.........'],
  round: ['.....xxxxx......', '...xxxxxxxxx....', '..xxxxxxxxxxx...', '..xxxxxxxxxxx...', '..xxxxxxxxxxx...', '..xxxxxxxxxxx...', '...xxxxxxxxx....', '.....xxxxx......'],
  crown: ['................', '..x...x...x.....', '..xx.xxx.xx.....', '..xxxxxxxxx.....', '..xxxxxxxxx.....', '..xxxxxxxxx.....', '..xxxxxxxxx.....', '................'],
  moon: ['......xxxx......', '....xxx.........', '...xxx..........', '...xxx..........', '...xxx..........', '...xxx..........', '....xxx.........', '......xxxx......'],
  gem: ['................', '....xxxxxxx.....', '...xxxxxxxxx....', '..xxxxxxxxxxx...', '...xxxxxxxxx....', '....xxxxxxx.....', '.....xxxxx......', '.......x........'],
  bolt: ['.......xxxx.....', '......xxxx......', '.....xxxx.......', '....xxxxxxxx....', '.......xxxx.....', '......xxxx......', '.....xxx........', '....xx..........'],
  flower: ['.....xx.xx......', '....xxxxxxx.....', '.xx.xxxxxxx.xx..', '.xxxxxxxxxxxxx..', '..xxxxxxxxxxx...', '.xx.xxxxxxx.xx..', '....xxxxxxx.....', '.....xx.xx......'],
  cat: ['..x.......x.....', '..xx.....xx.....', '..xxxxxxxxx.....', '.xxxxxxxxxxx....', '.xxx.xxx.xxx....', '.xxxxxxxxxxx....', '..xxxxxxxxx.....', '....xxxxx.......'],
  note: ['......xxxxxx....', '......xxxxxx....', '......x....x....', '......x....x....', '....xxx..xxx....', '...xxxx.xxxx....', '...xxxx.xxxx....', '....xx...xx.....'],
  butterfly: ['.xxx.....xxx....', 'xxxxx...xxxxx...', 'xxxxxx.xxxxxx...', '.xxxxxxxxxxx....', '..xxxxxxxxx.....', '.xxxxx.xxxxx....', '.xxxx...xxxx....', '..xx.....xx.....'],
  planet: ['......xxx.......', '....xxxxxxx.....', 'xx.xxxxxxxxx.xx.', '.xxxxxxxxxxxxx..', '..xxxxxxxxxxx...', '...xxxxxxxxx....', '....xxxxxxx.....', '......xxx.......'],
  cube: ['....xxxxxxx.....', '...xxxxxxxxx....', '..xxxxxxxxxxx...', '..xxxxxxxxxxx...', '..xxxxxxxxxxx...', '..xxxxxxxxxxx...', '..xxxxxxxxxxx...', '..xxxxxxxxxxx...'],
  wing: ['x.............x.', 'xx...xxxx...xx..', 'xxx.xxxxxx.xxx..', '.xxxxxxxxxxxxx..', '..xxxxxxxxxxx...', '...xxxxxxxxx....', '.....xxxxx......', '......xxx.......'],
};

export function composeLightstick(shape: LightstickShape, color: string, glow = true): PixelBuffer {
  const b = new PixelBuffer(16, 32);
  const C = hexToRgba(color);
  const head = LS[shape];
  head.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch !== 'x') return;
      const edge = row[x + 1] !== 'x' || head[y + 1]?.[x] !== 'x';
      b.set(x, y + 3, edge ? darken(C, 0.2) : lighten(C, glow ? 0.45 : 0.1), Tag.Other);
    }),
  );
  if (glow) for (let y = 1; y < 13; y++) for (let x = 0; x < 15; x++) if (!b.opaque(x, y) && (b.opaque(x - 1, y) || b.opaque(x + 1, y) || b.opaque(x, y - 1) || b.opaque(x, y + 1))) b.set(x, y, hexToRgba(color, 90), Tag.Other);
  b.rect(6, 12, 9, 13, hexToRgba('#C9C6D6'));
  b.rect(6, 14, 9, 29, hexToRgba('#2E2638'));
  b.rect(7, 14, 7, 29, hexToRgba('#4A4458'));
  b.rect(6, 18, 9, 18, C);
  b.rect(6, 30, 9, 31, hexToRgba('#C9C6D6'));
  b.outline(() => OUTLINE_DARK);
  return b;
}

// ---------- Cover album 64×64 ----------
const CONCEPT_BG: Record<string, [string, string]> = {
  'Girl Crush': ['#1B1429', '#E0475B'], 'Boy Crush': ['#1B1429', '#2B5FD9'], Fresh: ['#5ED6A0', '#FFF6A8'], Pure: ['#F4EEFF', '#B39DDB'],
  Cute: ['#FF9CC5', '#FFF0F6'], Elegant: ['#2E2244', '#D4AF37'], Dark: ['#0E0A16', '#4B3A6B'], Retro: ['#FF8C42', '#2FA8A0'],
  Y2K: ['#B9F2FF', '#FF6FA8'], 'Hip-hop': ['#2B2B3A', '#FFC857'], Fantasy: ['#8A6BD3', '#9BE7FF'], Sporty: ['#4FA3FF', '#FFFFFF'],
  Classic: ['#6B4A2F', '#F7F4EE'], Trot: ['#E0475B', '#FFC857'], Rock: ['#1E1A24', '#FF3E7F'],
  Dreamy: ['#C9B6FF', '#FFF0F6'], Summer: ['#2FA8A0', '#FFD166'], Sexy: ['#1B1429', '#B0122B'], Futuristic: ['#0E1A3A', '#9BE7FF'],
  Horror: ['#0E0A16', '#B0122B'], Street: ['#3A3D42', '#C6FF3D'], Royal: ['#2A0E3A', '#D4AF37'], Vintage: ['#C08A5B', '#F7F4EE'],
  Mystic: ['#1B1429', '#8A2BE2'], Healing: ['#A8E6CF', '#FFFFFF'], Cyberpunk: ['#0B0712', '#FF3E7F'], Teen: ['#FF9CC5', '#4FA3FF'],
};

export function composeAlbumCover(o: { title: string; group: string; concept: string; seed: number; era?: Era; members: { app: Appearance; outfit: OutfitSprite | null }[] }): PixelBuffer {
  const b = new PixelBuffer(64, 64);
  const [c1, c2] = o.era?.colors ?? CONCEPT_BG[o.concept] ?? ['#2E2244', '#FF6FA8'];
  const A = hexToRgba(c1);
  const B = hexToRgba(c2);
  const r = rng(o.seed);
  const layout = Math.floor(r() * 3);
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 64; x++) {
      const t = layout === 0 ? y / 63 : layout === 1 ? Math.hypot(x - 32, y - 28) / 45 : (x + y) / 126;
      const dither = (x + y) % 2 === 0 ? 0.04 : -0.04;
      b.set(x, y, o.era ? (eraOn(o.era.pattern, x, y) ? B : A) : mix(A, B, Math.max(0, Math.min(1, t + dither))), Tag.Other);
    }
  // dekor sesuai konsep
  for (let k = 0; k < (o.era ? 0 : 18); k++) {
    const x = Math.floor(r() * 64);
    const y = Math.floor(r() * 40);
    b.set(x, y, lighten(B, 0.5), Tag.Other);
    if (o.concept === 'Fantasy' || o.concept === 'Pure') b.set(x + 1, y, lighten(B, 0.5), Tag.Other);
  }
  // siluet anggota
  const ms = o.members.slice(0, 5);
  ms.forEach((m, i) => {
    const body = composeCharacter(m.app, m.outfit, 'idle', 0).toLogical();
    const spread = ms.length === 1 ? 0 : (i - (ms.length - 1) / 2) * Math.min(12, 48 / ms.length);
    const sil = false;
    const [px, py] = body.pad;
    for (let y = -py; y < 32; y++)
      for (let x = -px; x < 24 + px; x++) {
        const c = body.get(x + px, y + py);
        if ((c & 255) < 200) continue;
        b.set(20 + x + Math.round(spread), 26 + y + (i % 2), sil ? darken(A, 0.4) : c, Tag.Other);
      }
  });
  // judul & nama grup
  const words = o.title.toUpperCase().split(' ');
  const lines: string[] = [];
  for (const w of words) {
    const last = lines[lines.length - 1];
    if (last !== undefined && (last + ' ' + w).length <= 10) lines[lines.length - 1] = last + ' ' + w;
    else lines.push(w.slice(0, 10));
  }
  lines.slice(0, 2).forEach((ln, k) => drawText(b, ln, Math.max(1, Math.floor((64 - textWidth(ln)) / 2)), 3 + k * 9, hexToRgba('#FFFFFF'), 1, OUTLINE_DARK));
  const g = o.group.slice(0, 10);
  drawText(b, g, Math.max(1, Math.floor((64 - textWidth(g)) / 2)), 55, lighten(B, 0.3), 1, OUTLINE_DARK);
  if (o.era) {
    b.rect(53, 53, 63, 63, hexToRgba('#1B1429'));
    b.rect(54, 54, 62, 62, hexToRgba('#FFFFFF'));
    ERA_SYMBOLS[o.era.symbol]?.forEach((row, y) => [...row].forEach((c, x) => c === '#' && b.set(55 + x, 55 + y, hexToRgba('#1B1429'), Tag.Other)));
  }
  return b;
}

// ---------- Photocard 32×48 ----------
export function composePhotocard(app: Appearance, outfit: OutfitSprite | null, color: string, seed: number): PixelBuffer {
  const b = new PixelBuffer(32, 48);
  const C = hexToRgba(color);
  const r = rng(seed);
  for (let y = 0; y < 48; y++) for (let x = 0; x < 32; x++) b.set(x, y, mix(lighten(C, 0.4), C, y / 47 + ((x + y) % 2 ? 0.03 : 0)), Tag.Other);
  for (let k = 0; k < 10; k++) b.set(Math.floor(r() * 32), Math.floor(r() * 20), hexToRgba('#FFFFFF'), Tag.Other);
  const pose = r() < 0.5 ? 'wave' : 'idle';
  const body = composeCharacter(app, outfit, pose, 1).toLogical();
  b.draw(body.crop(0, 0, body.w, body.h - 2), 4 - body.pad[0], 16 - body.pad[1]);
  b.rect(0, 0, 31, 0, hexToRgba('#FFFFFF'));
  b.rect(0, 47, 31, 47, hexToRgba('#FFFFFF'));
  b.rect(0, 0, 0, 47, hexToRgba('#FFFFFF'));
  b.rect(31, 0, 31, 47, hexToRgba('#FFFFFF'));
  return b;
}

// ---------- Avatar fans SNS 16×16 ----------
export function composeFanAvatar(seed: number): PixelBuffer {
  const r = rng(seed);
  const b = new PixelBuffer(16, 16);
  const bg = hexToRgba(['#FF6FA8', '#4FA3FF', '#5ED6A0', '#FFC857', '#B39DDB', '#FF8C42'][Math.floor(r() * 6)]!);
  const skin = hexToRgba(['#FFE0C7', '#F6CBA6', '#E8B48A', '#D19A6A', '#8D5A3B'][Math.floor(r() * 5)]!);
  const hair = hexToRgba(['#2B1D16', '#1C1C2E', '#6B4226', '#E8C07A', '#8A6BD3', '#D36B8A'][Math.floor(r() * 6)]!);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (Math.hypot(x - 7.5, y - 7.5) <= 7.6) b.set(x, y, bg, Tag.Other);
  for (let y = 4; y < 12; y++) for (let x = 4; x < 12; x++) if (Math.hypot(x - 7.5, y - 8) <= 4) b.set(x, y, skin, Tag.Skin);
  for (let x = 3; x < 13; x++) for (let y = 2; y < 6 + (r() < 0.5 ? 0 : 1); y++) if (Math.hypot(x - 7.5, y - 7) <= 5.6) b.set(x, y, hair, Tag.Hair);
  if (r() < 0.5) for (let y = 6; y < 12; y++) { b.set(3, y, hair, Tag.Hair); b.set(12, y, hair, Tag.Hair); }
  b.set(6, 8, OUTLINE_DARK, Tag.Other);
  b.set(9, 8, OUTLINE_DARK, Tag.Other);
  b.set(7, 10, hexToRgba('#B0485B'), Tag.Other);
  b.set(8, 10, hexToRgba('#B0485B'), Tag.Other);
  b.rect(4, 13, 11, 15, darken(bg, 0.35));
  return b;
}

// ---------- Logo brand fiktif (36×36): bentuk khas + monogram ----------
export interface BrandLogoSpec { shape: string; bg: string; fg: string; mono: string }

export function composeBrandLogo(spec: BrandLogoSpec): PixelBuffer {
  const S = 36;
  const b = new PixelBuffer(S, S);
  const BG = hexToRgba(spec.bg);
  const FG = hexToRgba(spec.fg);
  const ED = darken(BG, 0.35);
  const inside = (fn: (x: number, y: number) => boolean, c: RGBA) => {
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (fn(x + 0.5, y + 0.5)) b.set(x, y, c);
  };
  const c = S / 2;
  const disc = (r: number) => (x: number, y: number) => (x - c) ** 2 + (y - c) ** 2 <= r * r;
  // latar kotak membulat tipis agar semua logo seragam di grid
  // latar ubin: brand berwarna gelap diberi ubin lebih terang agar bentuknya terlihat
  const lum = (((BG >>> 24) & 255) * 0.3 + ((BG >>> 16) & 255) * 0.59 + ((BG >>> 8) & 255) * 0.11) / 255;
  const tile = lum < 0.22 ? lighten(BG, 0.32) : mix(BG, hexToRgba('#1B1429'), 0.55);
  inside((x, y) => x > 1 && y > 1 && x < S - 1 && y < S - 1 && !((x < 3 || x > S - 3) && (y < 3 || y > S - 3)), tile);
  let textDy = 0;
  switch (spec.shape) {
    case 'circle':
      inside(disc(15), ED);
      inside(disc(14), BG);
      inside((x, y) => disc(12)(x, y) && !disc(11)(x, y), FG);
      break;
    case 'diamond':
      inside((x, y) => Math.abs(x - c) + Math.abs(y - c) * 1.15 <= 16, ED);
      inside((x, y) => Math.abs(x - c) + Math.abs(y - c) * 1.15 <= 15, BG);
      for (let x = 8; x < 28; x++) b.set(x, 11, FG);
      break;
    case 'star': {
      // bintang lima sudut terisi (uji titik-dalam-poligon)
      const pts: [number, number][] = [];
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + (k * Math.PI) / 5;
        const r = k % 2 ? 7.5 : 17;
        pts.push([c + Math.cos(a) * r, c + 1 + Math.sin(a) * r]);
      }
      const inPoly = (x: number, y: number) => {
        let ins = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const [xi, yi] = pts[i]!;
          const [xj, yj] = pts[j]!;
          if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ins = !ins;
        }
        return ins;
      };
      inside(inPoly, BG);
      textDy = 2;
      break;
    }
    case 'heart':
      inside((x, y) => {
        const u = (x - c) / 13;
        const v = -(y - c - 2) / 13;
        return (u * u + v * v - 1) ** 3 - u * u * v * v * v <= 0;
      }, BG);
      break;
    case 'monogram':
      inside((x, y) => x > 3 && y > 3 && x < S - 3 && y < S - 3, BG);
      inside((x, y) => (x > 5 && y > 5 && x < S - 5 && y < S - 5) && !(x > 6 && y > 6 && x < S - 6 && y < S - 6), FG);
      break;
    case 'shield':
      inside((x, y) => y > 4 && y < 31 && Math.abs(x - c) < (y < 20 ? 14 : 14 - (y - 20) * 1.2), ED);
      inside((x, y) => y > 5 && y < 30 && Math.abs(x - c) < (y < 20 ? 13 : 13 - (y - 20) * 1.2), BG);
      break;
    case 'bolt':
      inside((x, y) => x > 3 && y > 3 && x < S - 3 && y < S - 3, BG);
      inside((x, y) => (y < 18 && x > 16 - (y - 4) * 0.2 && x < 24 - (y - 4) * 0.6) || (y >= 17 && x > 12 + (y - 17) * 0.1 && x < 20 + (17 - y) * 0.6 && y < 32), mix(BG, FG, 0.35));
      break;
    case 'wing':
      inside(disc(15), BG);
      // sayap kecil di bawah monogram
      for (let k = 0; k < 3; k++) {
        for (let x = 6 + k * 2; x < 17; x++) b.set(x, 26 + k * 2 - Math.round((17 - x) * 0.35), FG);
        for (let x = 19; x < 30 - k * 2; x++) b.set(x, 26 + k * 2 - Math.round((x - 19) * 0.35), FG);
      }
      textDy = -4;
      break;
    case 'leaf':
      inside(disc(15), BG);
      inside((x, y) => ((x - 26) ** 2) / 16 + ((y - 9) ** 2) / 9 <= 1, FG);
      break;
    case 'drop':
      inside((x, y) => (y > 18 ? (x - c) ** 2 + (y - 21) ** 2 <= 121 : Math.abs(x - c) <= (y - 3) * 0.65), BG);
      break;
    case 'crown':
      inside((x, y) => x > 3 && y > 3 && x < S - 3 && y < S - 3, BG);
      // mahkota kecil di atas, monogram di bawahnya
      for (const [x0, h] of [[10, 3], [16, 5], [22, 3]] as const) for (let y = 0; y < h; y++) for (let x = x0; x < x0 + 4; x++) b.set(x, 5 + (5 - h) + y, FG);
      for (let x = 10; x < 26; x++) b.set(x, 10, FG);
      break;
    case 'wave':
      inside((x, y) => x > 3 && y > 3 && x < S - 3 && y < S - 3, BG);
      for (let x = 4; x < S - 4; x++) b.set(x, 28 + Math.round(Math.sin(x / 3) * 2), FG);
      textDy = -3;
      break;
    case 'ring':
      inside((x, y) => disc(15)(x, y) && !disc(10)(x, y), BG);
      inside((x, y) => disc(15)(x, y) && !disc(14)(x, y), lighten(BG, 0.3));
      inside((x, y) => (x - c) ** 2 + (y - 4) ** 2 <= 9, FG); // permata kecil di atas
      break;
    case 'moon':
      inside((x, y) => disc(15)(x, y) && !((x - c - 7) ** 2 + (y - c + 3) ** 2 <= 140), BG);
      inside((x, y) => (x - 28) ** 2 + (y - 7) ** 2 <= 3, FG);
      textDy = 0;
      break;
    case 'hexagon':
      inside((x, y) => {
        const dx = Math.abs(x - c);
        const dy = Math.abs(y - c);
        return dy <= 14 && dx <= 15 - dy * 0.55;
      }, BG);
      break;
    case 'triangle':
      inside((x, y) => y > 4 && y < 32 && Math.abs(x - c) <= (y - 4) * 0.58, BG);
      textDy = 5;
      break;
    case 'square':
      inside((x, y) => x > 5 && y > 5 && x < S - 5 && y < S - 5, BG);
      inside((x, y) => x > 5 && x < S - 5 && y > S - 9 && y < S - 5, FG);
      textDy = -2;
      break;
    case 'cloud':
      inside((x, y) => (x - 12) ** 2 + (y - 20) ** 2 <= 64 || (x - 20) ** 2 + (y - 15) ** 2 <= 90 || (x - 26) ** 2 + (y - 21) ** 2 <= 49 || (x > 10 && x < 28 && y > 18 && y < 28), BG);
      textDy = 2;
      break;
    case 'cup':
      inside((x, y) => x > 7 && x < 25 && y > 10 && y < 29 && !(y > 24 && (x < 9 + (y - 24) || x > 23 - (y - 24))), BG);
      inside((x, y) => ((x - 27) ** 2 + (y - 18) ** 2 <= 20) && !((x - 27) ** 2 + (y - 18) ** 2 <= 6), BG);
      for (const sx of [12, 17, 22]) for (let y = 4; y < 9; y++) b.set(sx + (y % 2), y, lighten(BG, 0.4)); // uap
      textDy = 2;
      break;
    case 'bag':
      inside((x, y) => x > 6 && x < 30 && y > 13 && y < 31, BG);
      inside((x, y) => ((x - c) ** 2 + (y - 13) ** 2 <= 49) && !((x - c) ** 2 + (y - 13) ** 2 <= 25) && y < 13, FG);
      textDy = 4;
      break;
    case 'wordmark':
    default:
      inside((x, y) => x > 3 && y > 9 && x < S - 3 && y < S - 9, BG);
      for (let x = 5; x < S - 5; x++) {
        b.set(x, 11, FG);
        b.set(x, 24, FG);
      }
  }
  // monogram di tengah
  const text = spec.mono.toUpperCase();
  const scale = textWidth(text, 2) <= 26 ? 2 : 1;
  const w = textWidth(text, scale);
  drawText(b, text, Math.round(c - w / 2), Math.round(c - (7 * scale) / 2) + (spec.shape === 'crown' ? 5 : 0) + textDy, FG, scale);
  return b;
}
