// Interior ruangan gedung agensi (V3.5): dinding terang bermotif, perabot, jendela. Murni gambar, tanpa state.
import type { Graphics } from 'pixi.js';
import { hexToRgba, mix as mixRgba, toHex } from '@/sprites/color';

type Motif = 'stripe' | 'dot' | 'panel' | 'brick' | 'tile' | 'plain';
interface Look { wall: string; alt: string; motif: Motif; floor: string }

/** Ruangan hias: hanya pemanis, terbuka saat agensi mencapai level tertentu. */
export const DECOR_ROOMS = { salon: 2, managers: 3, lounge: 4, stage: 6 } as const;
export type DecorRoom = keyof typeof DECOR_ROOMS;

export const LOOKS: Record<string, Look> = {
  dorm: { wall: '#ffe9a8', alt: '#ffdc82', motif: 'stripe', floor: '#c98a55' },
  lounge: { wall: '#a9e2fb', alt: '#c4edfd', motif: 'plain', floor: '#e8d2ae' },
  counseling: { wall: '#c9f0dc', alt: '#b4e6cd', motif: 'dot', floor: '#d3a878' },
  vocal: { wall: '#ffc9dc', alt: '#ffb6cf', motif: 'stripe', floor: '#b9744c' },
  studio: { wall: '#e6c9a0', alt: '#d9b98b', motif: 'panel', floor: '#8f5f3f' },
  dance: { wall: '#d6ecff', alt: '#c3e1fb', motif: 'panel', floor: '#e0a565' },
  gym: { wall: '#c8f0c0', alt: '#b5e6ac', motif: 'stripe', floor: '#7d8794' },
  salon: { wall: '#f6d5ff', alt: '#edc3fb', motif: 'dot', floor: '#d9a7c0' },
  content: { wall: '#ffd7b3', alt: '#ffc999', motif: 'brick', floor: '#a8785a' },
  rap: { wall: '#ffb59c', alt: '#f7a488', motif: 'brick', floor: '#6d6a80' },
  cafeteria: { wall: '#ffeccd', alt: '#ffdfb0', motif: 'tile', floor: '#d98f5c' },
  office: { wall: '#dcd3f7', alt: '#cfc3f1', motif: 'panel', floor: '#8a5a44' },
  managers: { wall: '#e3e8ee', alt: '#d5dce5', motif: 'plain', floor: '#a4aebb' },
  stage: { wall: '#7a4fd0', alt: '#6a40bf', motif: 'plain', floor: '#4b2c93' },
  lobby: { wall: '#fff3dc', alt: '#ffe9c2', motif: 'panel', floor: '#cfd6e2' },
  shop: { wall: '#ffd0e3', alt: '#ffbfd8', motif: 'dot', floor: '#f3e2f2' },
};

const O = '#1f1a3d';
const mix = (a: string, b: string, k: number) => toHex(mixRgba(hexToRgba(a), hexToRgba(b), k));
const dk = (a: string, k = 0.25) => mix(a, O, k);
const lt = (a: string, k = 0.4) => mix(a, '#ffffff', k);

/** Kuas pixel di atas Graphics: semua koordinat dibulatkan. */
export function brush(g: Graphics, day: boolean) {
  const R = (x: number, y: number, w: number, h: number, c: string) => { if (w > 0 && h > 0) g.rect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))).fill(c); };
  const B = (x: number, y: number, w: number, h: number, c: string) => { R(x - 1, y - 1, w + 2, h + 2, O); R(x, y, w, h, c); R(x, y, w, 1, lt(c)); R(x, y + h - 1, w, 1, dk(c)); };
  const plant = (x: number, f: number) => {
    B(x, f - 6, 7, 6, '#e0703f');
    R(x + 3, f - 13, 1, 7, '#2c7a48');
    for (const [a, b, w] of [[-2, -14, 5], [4, -15, 5], [0, -19, 6], [-3, -10, 4], [6, -11, 4]] as const) { R(x + a, f + b, w, 4, '#2fa35b'); R(x + a, f + b, w - 1, 1, '#7fdc85'); }
  };
  return {
    R, B, plant,
    sofa: (x: number, f: number, w: number, c: string) => { B(x, f - 13, w, 8, c); B(x - 2, f - 9, 4, 9, dk(c, 0.12)); B(x + w - 2, f - 9, 4, 9, dk(c, 0.12)); B(x + 2, f - 6, w - 4, 5, lt(c, 0.2)); R(x + w / 2, f - 6, 1, 4, dk(c)); },
    pic: (x: number, y: number, w: number, h: number, c: string) => { B(x, y, w, h, '#fff6e0'); R(x + 1, y + 1, w - 2, h - 2, c); R(x + 2, y + h / 2, w - 4, h / 2 - 1, dk(c, 0.3)); R(x + w - 5, y + 2, 2, 2, '#fff3a8'); },
    lamp: (x: number, y: number) => { R(x, y, 1, 4, O); R(x - 3, y + 4, 7, 2, O); R(x - 2, y + 4, 5, 1, '#ffc53d'); R(x - 2, y + 6, 5, 1, '#fffbd0'); },
    win: (x: number, y: number, w: number, h: number) => {
      B(x, y, w, h, day ? '#7fd3fa' : '#28306b');
      for (let i = 0; i < w - 5; i += 5) { const q = 3 + ((i * 7) % 6); R(x + i + 1, y + h - q - 1, 4, q, day ? '#b8e6f8' : '#161b45'); if (!day) R(x + i + 2, y + h - q + 1, 1, 1, '#ffd76a'); }
      if (day) R(x + 3, y + 3, 7, 2, '#ffffff');
      R(x + w / 2, y, 1, h, '#ffffff');
      R(x - 2, y + h + 1, w + 4, 2, '#ffffff');
    },
    desk: (x: number, f: number, w: number, c = '#c98a55') => { B(x, f - 10, w, 3, c); R(x, f - 6, 2, 6, O); R(x + w - 2, f - 6, 2, 6, O); B(x + w - 9, f - 6, 6, 5, dk(c, 0.15)); },
    mon: (x: number, y: number, c = '#6be0ff') => { B(x, y, 11, 7, '#2b2550'); R(x + 1, y + 1, 9, 5, c); R(x + 2, y + 2, 4, 1, '#ffffff'); R(x + 5, y + 8, 2, 2, O); },
    shelf: (x: number, f: number, w: number, h: number) => {
      B(x, f - h, w, h, '#a8683e');
      for (let y = f - h + 1; y < f - 6; y += 8) { R(x + 1, y, w - 2, 6, '#6e4028'); for (let i = 0; i < w - 3; i += 2) R(x + 1 + i, y + (i % 4 ? 1 : 0), 2, 6 - (i % 4 ? 1 : 0), ['#ff6a8f', '#ffd15c', '#57b8ff', '#63d68b', '#ffffff'][Math.floor(i / 2 + y) % 5]!); }
    },
    spk: (x: number, f: number, h = 20) => { B(x, f - h, 11, h, '#3a3358'); R(x + 3, f - h + 3, 5, 4, '#8d83c4'); R(x + 2, f - 9, 7, 6, '#171233'); R(x + 4, f - 7, 3, 2, '#b9aef0'); },
    mic: (x: number, f: number) => { R(x, f - 18, 1, 17, O); R(x - 3, f - 1, 7, 1, O); B(x - 1, f - 21, 3, 4, '#c8cfe6'); },
    table: (x: number, f: number, w: number) => { B(x, f - 9, w, 2, '#ffffff'); R(x + w / 2 - 1, f - 6, 2, 6, O); R(x + w / 2 - 4, f - 1, 8, 1, O); },
    clock: (x: number, y: number) => { B(x, y, 7, 7, '#ffffff'); R(x + 3, y + 1, 1, 3, O); R(x + 3, y + 3, 3, 1, O); },
  };
}
type Brush = ReturnType<typeof brush>;

/** Perabot tiap ruangan. x,y = pojok kiri atas; f = garis lantai; accent = warna agensi. */
const FURNITURE: Record<string, (b: Brush, x: number, y: number, w: number, f: number, accent: string) => void> = {
  dorm: (b, x, y, w, f) => {
    b.win(x + w - 30, y + 11, 22, 14); b.pic(x + 34, y + 12, 10, 9, '#ff8fb1');
    b.R(x + 5, f - 29, 2, 29, '#8a5030'); b.R(x + 29, f - 29, 2, 29, '#8a5030');
    b.B(x + 6, f - 25, 23, 4, '#ff8fb1'); b.R(x + 7, f - 28, 6, 3, '#ffffff'); b.B(x + 6, f - 9, 23, 5, '#63b8ff'); b.R(x + 7, f - 12, 6, 3, '#ffffff');
    b.plant(x + w - 10, f);
    if (w > 140) { b.sofa(x + w / 2, f, 30, '#63b8ff'); b.shelf(x + w / 2 - 20, f, 14, 24); } else b.B(x + w - 27, f - 9, 12, 9, '#c98a55');
  },
  lounge: (b, x, y, w, f) => { for (let i = 0; i < 2; i++) b.win(x + 8 + i * (w / 2 - 4), y + 11, w / 2 - 13, 17); b.sofa(x + 10, f, 26, '#ff9d5c'); b.table(x + w - 32, f, 14); b.plant(x + w - 12, f); },
  counseling: (b, x, y, w, f) => { b.pic(x + w / 2 - 4, y + 12, 14, 10, '#8fd3a6'); b.sofa(x + 8, f, 22, '#57c1a1'); b.plant(x + w - 12, f); b.clock(x + 9, y + 14); },
  vocal: (b, x, y, w, f) => {
    b.B(x + w - 29, f - 14, 22, 14, '#2b2550'); b.R(x + w - 29, f - 9, 22, 3, '#ffffff'); for (let i = 2; i < 22; i += 3) b.R(x + w - 29 + i, f - 9, 1, 2, O);
    b.pic(x + w / 2 - 2, y + 12, 12, 10, '#b88cff'); b.mic(x + 20, f); b.mic(x + 38, f);
  },
  studio: (b, x, y, w, f) => {
    b.B(x + w * 0.54, y + 11, w * 0.4, 18, '#8fd8ef'); b.R(x + w * 0.54 + 3, y + 13, 1, 14, '#dff7ff'); b.desk(x + 8, f, 38, '#5b4a7c'); b.mon(x + 11, f - 20); b.mon(x + 26, f - 20, '#ff8fb1');
    for (let i = 0; i < 11; i++) b.R(x + 10 + i * 3, f - 9, 1, 1, ['#7dffa0', '#ffd15c', '#ff6a8f'][i % 3]!);
    b.mic(x + w * 0.74, f); b.spk(x + w - 14, f, 16);
  },
  dance: (b, x, y, w, f) => {
    b.B(x + 6, y + 11, w - 28, f - y - 13, '#e9f8ff'); for (let i = 20; i < w - 28; i += 26) b.R(x + 6 + i, y + 11, 1, f - y - 13, '#9cc6dd');
    for (let i = 4; i < w - 36; i += 26) { b.R(x + 7 + i, y + 14, 2, 9, '#ffffff'); b.R(x + 10 + i, y + 13, 1, 6, '#ffffff'); }
    b.R(x + 6, f - 9, w - 28, 1, '#b5763d'); b.spk(x + w - 15, f, 22);
  },
  gym: (b, x, y, w, f) => {
    b.win(x + w / 2 - 10, y + 11, 20, 11); b.B(x + 7, f - 5, 20, 4, '#4a4f63'); b.R(x + 25, f - 17, 2, 13, O); b.B(x + 21, f - 19, 6, 3, '#6be0ff');
    for (let i = 0; i < 3; i++) { b.R(x + w - 23 + i * 6, f - 6, 5, 1, O); b.B(x + w - 23 + i * 6, f - 8, 1, 4, '#e8264f'); b.B(x + w - 19 + i * 6, f - 8, 1, 4, '#e8264f'); }
    b.R(x + w - 25, f - 3, 20, 3, '#5b6478');
  },
  salon: (b, x, y, w, f) => {
    b.B(x + 8, y + 12, 22, 16, '#dff5ff'); for (let i = 0; i < 24; i += 5) { b.R(x + 7 + i, y + 11, 2, 2, '#fff2a0'); b.R(x + 7 + i, y + 27, 2, 2, '#fff2a0'); }
    b.desk(x + 6, f, 27, '#ffffff'); b.R(x + w - 34, y + 14, 28, 1, O); b.R(x + w - 34, y + 14, 1, f - y - 14, O); b.R(x + w - 7, y + 14, 1, f - y - 14, O);
    ['#ff4f8b', '#ffd15c', '#57b8ff', '#ffffff', '#b06cff'].forEach((k, i) => b.B(x + w - 31 + i * 5, y + 16, 3, 13, k));
  },
  content: (b, x, y, w, f) => {
    b.B(x + 8, y + 11, 36, f - y - 15, '#5fd6c4'); b.R(x + 12, y + 15, 8, 3, '#a5f2e5'); b.R(x + 29, y + 19, 9, 3, '#a5f2e5');
    b.R(x + w - 24, f - 14, 1, 14, O); b.R(x + w - 28, f - 2, 9, 1, O); b.B(x + w - 30, f - 23, 13, 8, '#3a3358'); b.R(x + w - 32, f - 21, 3, 4, '#8fd8ef');
    b.R(x + w - 8, f - 26, 1, 26, O); b.B(x + w - 13, f - 29, 9, 5, '#fffbd0');
  },
  rap: (b, x, y, w, f, a) => { b.spk(x + 7, f, 18); b.spk(x + w - 17, f, 24); b.B(x + 24, y + 13, 24, 10, a); b.R(x + 27, y + 16, 18, 1, '#ffe08a'); b.R(x + 27, y + 19, 12, 1, '#ffe08a'); b.mic(x + w / 2, f); },
  cafeteria: (b, x, y, w, f) => {
    b.B(x + 6, f - 12, 28, 12, '#ff9d5c'); b.B(x + 5, f - 14, 30, 2, '#ffffff'); b.B(x + 9, y + 12, 24, 10, '#3d6b52'); b.R(x + 11, y + 14, 12, 1, '#ffffff'); b.R(x + 11, y + 17, 17, 1, '#ffe08a'); b.B(x + 9, f - 20, 6, 5, '#dfe4ef');
    for (const k of w > 110 ? [0.44, 0.72] : [0.52]) { b.table(x + w * k, f, 20); b.R(x + w * k + 3, f - 12, 4, 2, '#ff6a8f'); b.R(x + w * k + 12, f - 13, 3, 3, '#ffffff'); }
    b.win(x + w * 0.55, y + 11, 24, 11); b.plant(x + w - 11, f);
  },
  office: (b, x, y, w, f) => { b.win(x + w - 30, y + 11, 22, 14); b.shelf(x + 7, f, 15, 29); b.desk(x + w - 42, f, 30, '#a8683e'); b.mon(x + w - 34, f - 20, '#ffd15c'); b.B(x + 28, y + 13, 11, 9, '#ffc53d'); b.R(x + 31, y + 15, 5, 3, '#fff6c8'); b.R(x + 33, y + 18, 1, 3, '#a86f12'); b.plant(x + w - 9, f); },
  managers: (b, x, y, w, f) => {
    b.desk(x + 7, f, 26); b.mon(x + 13, f - 20); b.desk(x + w - 34, f, 26); b.mon(x + w - 29, f - 20, '#8dffae'); b.B(x + w / 2 + 2, y + 12, 18, 11, '#ffffff');
    ['#ff6a8f', '#ffd15c', '#57b8ff', '#63d68b'].forEach((k, i) => b.R(x + w / 2 + 4 + i * 4, y + 14 + (i % 2) * 4, 3, 3, k)); b.clock(x + w / 2 - 12, y + 13);
  },
  stage: (b, x, y, w, f) => { for (let i = 0; i < w; i += 7) b.R(x + i, y + 9, Math.min(5, w - i), f - y - 14, i % 2 ? '#8c5fe6' : '#6335b8'); b.spk(x + 6, f, 24); b.spk(x + w - 17, f, 24); b.B(x + 19, f - 4, w - 38, 4, '#b06cff'); for (let i = 2; i < w - 40; i += 6) b.R(x + 19 + i, f - 3, 3, 1, '#fff2a0'); },
  lobby: (b, x, y, w, f, a) => {
    b.B(x + 8, f - 13, 30, 13, '#ffffff'); b.B(x + 7, f - 15, 32, 2, a); b.R(x + 19, f - 9, 8, 5, '#ffc53d'); b.B(x + w / 2 - 15, y + 11, 34, 11, a);
    for (let i = 0; i < 4; i++) b.R(x + w / 2 - 11 + i * 7, y + 14, 5, 5, i % 2 ? '#ffe08a' : '#ffffff'); b.sofa(x + w - 42, f, 25, '#57b8ff');
    // kertas pesan fans di dinding lobi
    ['#ffe08a', '#ffb3d1', '#b9f2d0', '#cfe3ff', '#ffe08a', '#ffb3d1'].forEach((k, i) => { b.R(x + w - 34 + (i % 3) * 6, y + 13 + (i > 2 ? 6 : 0) + (i % 2), 4, 4, k); b.R(x + w - 33 + (i % 3) * 6, y + 14 + (i > 2 ? 6 : 0) + (i % 2), 2, 1, '#8d7f9e'); });
    b.plant(x + w - 12, f); b.plant(x + 43, f);
  },
  shop: (b, x, y, w, f, a) => { for (let r = 0; r < 2; r++) { b.B(x + 7, y + 15 + r * 10, w * 0.45, 2, '#ffffff'); for (let i = 0; i < w * 0.45 - 5; i += 6) b.B(x + 9 + i, y + 11 + r * 10, 3, 3, [a, '#57b8ff', '#ffc53d'][(i / 6 + r) % 3]!); } b.B(x + w - 28, f - 11, 21, 11, '#b06cff'); b.B(x + w - 29, f - 13, 23, 2, '#ffffff'); b.B(x + w - 24, f - 19, 8, 5, '#3a3358'); },
};

/** Gambar satu ruangan lengkap; h tidak termasuk pelat lantai. Level memperindah hiasan plafon & lantai. */
export function paintRoom(g: Graphics, id: string, x: number, y: number, w: number, h: number, lvl: number, accent: string, day: boolean): void {
  const L = LOOKS[id] ?? LOOKS.lobby!;
  const b = brush(g, day);
  const { R } = b;
  R(x, y, w, h, L.wall);
  if (L.motif === 'stripe') for (let i = 3; i < w; i += 8) R(x + i, y, Math.min(4, w - i), h, L.alt);
  if (L.motif === 'dot') for (let j = 0; j < h; j += 6) for (let i = j % 12 ? 2 : 5; i < w - 1; i += 7) R(x + i, y + j, 2, 2, L.alt);
  if (L.motif === 'panel') { R(x, y + h - 16, w, 1, dk(L.wall, 0.18)); for (let i = 4; i < w - 8; i += 14) R(x + i, y + 9, Math.min(9, w - i - 2), h - 28, L.alt); }
  if (L.motif === 'brick') for (let j = 0; j < h; j += 4) { R(x, y + j, w, 1, L.alt); for (let i = j % 8 ? 3 : 7; i < w; i += 8) R(x + i, y + j, 1, Math.min(4, h - j), L.alt); }
  if (L.motif === 'tile') for (let j = h - 20; j < h; j += 5) for (let i = j % 2 ? 0 : 5; i < w; i += 10) R(x + i, y + j, Math.min(5, w - i), Math.min(5, h - j), L.alt);
  R(x, y + h - 6, w, 6, L.floor);
  R(x, y + h - 6, w, 1, lt(L.floor));
  for (let i = 6; i < w; i += 11) R(x + i, y + h - 5, 1, 5, dk(L.floor, 0.18));
  // renda plafon: krem → emas mulai level 3
  const [t1, t2, t3] = lvl >= 3 ? ['#ffe08a', '#ffc53d', '#d99a2b'] : ['#ffffff', '#f3e3c8', '#cdb48e'];
  R(x, y, w, 2, t3); R(x, y, w, 1, t1);
  for (let i = 0; i < w - 3; i += 6) { R(x + i, y + 2, Math.min(5, w - i), 2, t2); R(x + i + 1, y + 4, Math.min(3, w - i - 1), 1, t3); }
  if (lvl >= 5) { R(x + w * 0.25, y + h - 6, w * 0.5, 2, dk(accent, 0.1)); R(x + w * 0.25, y + h - 4, w * 0.5, 1, '#ffe08a'); }
  FURNITURE[id]?.(b, x, y, w, y + h - 5, accent);
  b.lamp(x + Math.floor(w / 2), y + 4);
  if (lvl >= 8) for (const k of [0.3, 0.7]) b.lamp(x + Math.floor(w * k), y + 4);
  if (lvl >= 10) for (let k = 0; k < 7; k++) R(x + 5 + ((k * 37) % (w - 10)), y + 9 + ((k * 13) % 14), 2, 2, k % 2 ? '#ffffff' : '#ffe08a');
}

/** Pelat beton antar lantai. */
export function paintSlab(g: Graphics, x: number, y: number, w: number): void {
  const { R } = brush(g, true);
  R(x, y, w, 6, '#aab4c4'); R(x, y, w, 1, '#e6ecf4'); R(x, y + 4, w, 2, '#6a7488');
  for (let i = 10; i < w; i += 24) R(x + i, y + 2, 1, 2, '#8792a6');
}
