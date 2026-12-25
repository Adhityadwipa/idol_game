// Atelier: hiasan kepala/punggung di luar bingkai 24×32 dan lightstick rakitan. Bentuknya ada di data/atelier.json.
import raw from '@data/atelier.json';
import { PixelBuffer, Tag } from './buffer';
import { darken, hashString, hexToRgba, lighten, mix, OUTLINE_DARK, toHex, withAlpha, type RGBA } from './color';

export const ATELIER = raw;
/** dy = jarak dari pangkal; tiap baris berisi rentang dari sumbu tengah "a-b:warna" (p utama, s kedua, w putih, d gelap, y emas; * = satu sisi). */
interface Addon { dy: number; rows: string[] }
const HEADS: Record<string, Addon> = raw.heads;
const BACKS: Record<string, Addon> = raw.backs;
export const HEAD_ADDONS = Object.keys(HEADS);
export const BACK_ADDONS = Object.keys(BACKS);
export interface AddonLook { id: string; color: string }

/** Ruang tambahan kiri-kanan dan atas untuk hiasan; dasar kaki dan sumbu tengah tetap. */
export const PAD_X = 9;
export const PAD_TOP = 12;

function paintAddon(def: Addon, w: number, h: number, cx: number, y0: number, color: string): PixelBuffer {
  const b = new PixelBuffer(w, h);
  const p = hexToRgba(color);
  const tone: Record<string, RGBA> = { p, s: lighten(p, 0.55), w: hexToRgba('#ffffff'), d: hexToRgba('#3a3358'), y: hexToRgba('#ffd24a') };
  def.rows.forEach((row, j) =>
    row.split(',').forEach((seg) => {
      const one = seg.startsWith('*');
      const [range, key] = seg.replace('*', '').split(':') as [string, string];
      const [from, to] = range.split('-').map(Number) as [number, number];
      const c = j === 0 ? lighten(tone[key]!, 0.35) : j === def.rows.length - 1 ? darken(tone[key]!, 0.15) : tone[key]!;
      for (let d = from; d <= to; d++) {
        b.set(cx + d, y0 + def.dy + j, c, Tag.Other);
        if (!one) b.set(cx - 1 - d, y0 + def.dy + j, c, Tag.Other);
      }
    }),
  );
  b.outline(() => OUTLINE_DARK);
  return b;
}

/** Bungkus karakter dengan hiasan punggung (di belakang) dan kepala (di depan). */
export function withAddons(main: PixelBuffer, head: AddonLook | undefined, back: AddonLook | undefined, headAt: readonly [number, number], torsoAt: readonly [number, number]): PixelBuffer {
  const h = head && HEADS[head.id];
  const k = back && BACKS[back.id];
  if (!h && !k) return main;
  const out = new PixelBuffer(main.w + PAD_X * 2, main.h + PAD_TOP);
  out.pad = [PAD_X, PAD_TOP];
  if (k) out.draw(paintAddon(k, out.w, out.h, PAD_X + torsoAt[0], PAD_TOP + torsoAt[1] - 10, back.color), 0, 0);
  out.draw(main, PAD_X, PAD_TOP);
  if (h) out.draw(paintAddon(h, out.w, out.h, PAD_X + headAt[0], PAD_TOP + headAt[1] - 12, head.color), 0, 0);
  return out;
}

export const FLAVORS = ['cool', 'cute', 'pure', 'sexy'] as const;
export const SEXY = 3;
/** Ciri gaya dari nama potongan (urutan FLAVORS); null bila netral. */
export function flavorOf(id: string): number | null {
  const parts = id.split('-');
  const hits = raw.flavors.map((ws) => ws.filter((w) => (w.includes('-') ? id.includes(w) : parts.includes(w) || id.startsWith(w))).length);
  if (hits[SEXY]) return SEXY;
  const best = Math.max(...hits);
  return best ? hits.indexOf(best) : null;
}

// ---------- Lightstick rakitan 46×78 ----------
export const STICK = {
  emblem: Object.keys(raw.stick.emblems),
  dome: raw.stick.domes,
  grip: raw.stick.grips,
  motif: raw.stick.motifs,
  deco: raw.stick.decos,
  fx: ['steady', 'pulse', 'heartbeat', 'tricolor', 'wave', 'rainbow', 'twinkle', 'flash'],
} as const;
export type StickPart = keyof typeof STICK;
export const FINISHES = ['plain', 'pearl', 'metal', 'neon', 'pastel'] as const;
export type Finish = (typeof FINISHES)[number];
export type StickDesign = Record<StickPart, string> & { finish: Finish };
export const DEFAULT_STICK: StickDesign = { emblem: 'heart', dome: 'orb', grip: 'lurus', motif: 'cincin', deco: 'pita', fx: 'pulse', finish: 'pearl' };
export const STICK_COMBOS = Object.values(STICK).reduce((n, l) => n * l.length, 1);

const WHITE = hexToRgba('#ffffff');
export function finishColor(hex: string, finish: Finish): string {
  const c = hexToRgba(hex);
  if (finish === 'pastel') return toHex(mix(c, WHITE, 0.42));
  if (finish === 'metal') return toHex(mix(c, hexToRgba('#8d92a6'), 0.28));
  if (finish === 'pearl') return toHex(mix(c, hexToRgba('#fff2fb'), 0.16));
  if (finish === 'plain') return hex;
  const a = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const lo = Math.min(...a);
  const hi = Math.max(...a);
  return hi === lo ? hex : '#' + a.map((v) => Math.round(((v - lo) / (hi - lo)) * 225 + 30).toString(16).padStart(2, '0')).join('');
}

const threeColors = (c: string[]): [string, string, string] => [c[0]!, c[1] ?? c[0]!, c[2] ?? c[1] ?? c[0]!];
const RAINBOW = ['#ff4f5f', '#ff9d3c', '#ffd84a', '#4fd07a', '#4fa8ff', '#a06cff'];
/** Nyala lightstick pada detik `t` untuk penonton ke-`i` di posisi mendatar `xr` (0–1). */
export function stickLight(d: StickDesign, colors: string[], t: number, i = 0, xr = 0): { on: number; colors: string[] } {
  const c = threeColors(colors);
  const wrap = (v: number, n: number) => ((Math.floor(v) % n) + n) % n;
  switch (d.fx) {
    case 'pulse': return { on: 0.5 + 0.5 * Math.sin(t * 4), colors: c };
    case 'heartbeat': { const k = t % 1.1; return { on: k < 0.12 || (k > 0.25 && k < 0.4) ? 1 : 0.15, colors: c }; }
    case 'tricolor': return { on: 1, colors: [c[wrap(t * 1.2 + i, 3)]!, c[1], c[2]] };
    case 'wave': return { on: 1, colors: [c[wrap(t * 0.6 - xr * 2, 3)]!, c[1], c[2]] };
    case 'rainbow': return { on: 1, colors: [RAINBOW[wrap(t * 3 + xr * 6, 6)]!, c[1], c[2]] };
    case 'twinkle': return { on: (hashString(`${i}|${Math.floor(t * 5)}`) % 10) / 10, colors: c };
    case 'flash': return { on: t % 1 < 0.12 || (t % 1 > 0.2 && t % 1 < 0.28) ? 1 : 0.1, colors: c };
    default: return { on: 1, colors: c };
  }
}

/** Setengah lebar gagang pada baris ke-y (0–36). */
function gripWidth(grip: string, y: number): number {
  const k = y / 36;
  switch (grip) {
    case 'ramping': return 3;
    case 'tebal': return 6;
    case 'lonceng': return 3 + Math.round(k * k * 4);
    case 'gelombang': return 4 + Math.round(Math.sin(k * 13));
    case 'bertingkat': return k < 0.3 ? 6 : k < 0.65 ? 4 : 5;
    case 'kerucut': return 6 - Math.round(k * 3);
    case 'tulang': return k < 0.12 || k > 0.86 ? 6 : 3;
    case 'segi': return 5;
    case 'pedang': return k < 0.12 ? 9 : k > 0.88 ? 5 : 3;
    case 'ulir': return 4 + (y % 4 < 2 ? 1 : 0);
    case 'pena': return k > 0.8 ? Math.max(1, Math.round((1 - k) * 20)) : 4;
    default: return 4;
  }
}
/** Setengah lebar wadah pada jarak t (−1..1) dari tengah. */
function domeWidth(dome: string, t: number, y: number): number {
  const round = Math.sqrt(1 - t * t);
  switch (dome) {
    case 'orb': case 'cincin': return round * 16;
    case 'kubus': return 14;
    case 'tabung': return Math.abs(t) > 0.92 ? 9 : 11;
    case 'kristal': return t < -0.55 ? (t + 1) * 32 : t > 0.65 ? (1 - t) * 34 + 2 : 14.5;
    case 'lentera': return Math.abs(t) > 0.85 ? 8 : Math.sqrt(1 - t * t * 0.55) * 14;
    case 'telur': return round * (13 + t * 2.5);
    case 'tameng': return t < 0.1 ? 15 : Math.sqrt(1 - ((t - 0.1) / 0.9) ** 2) * 15;
    case 'menara': return t < -0.4 ? (t + 1) * 20 : 12 + ((y >> 2) % 2 ? 1 : 0);
    case 'bintang': return Math.max(0, t < -0.35 ? (t + 1) * 7 : t < 0 ? 17 - (t + 0.35) * 22 : t < 0.35 ? 9 + t * 4 : 10 + t * 5);
    case 'hati': return t < -0.55 ? 15 : t < -0.1 ? 16 : (1 - t) * 15.5 + 1;
    default: return -1;
  }
}

export function composeStick(d: StickDesign, colors: string[], on = 1): PixelBuffer {
  const b = new PixelBuffer(46, 78);
  const [a, body, trim] = threeColors(colors).map((c) => hexToRgba(finishColor(c, d.finish))) as [RGBA, RGBA, RGBA];
  const O = hexToRgba('#22163f');
  const GOLD = hexToRgba('#ffc94a');
  const P = (x: number, y: number, w: number, h: number, c: RGBA, alpha = 1) => { if (w > 0 && h > 0) b.rect(x, y, x + w - 1, y + h - 1, alpha < 1 ? withAlpha(c, Math.round(alpha * 255)) : c); };
  const clear = (x: number, y: number, w: number) => { for (let i = x; i < x + w; i++) if (b.inside(i, y)) b.data[y * b.w + i] = 0; };
  const dk = (c: RGBA, k = 0.3) => mix(c, hexToRgba('#1b1039'), k);
  const lt = (c: RGBA, k = 0.45) => mix(c, WHITE, k);
  const glow = lt(a, 0.25 + on * 0.35);
  const cx = 23;
  const top = 39;
  // gagang
  for (let y = 0; y < 37; y++) { const w = gripWidth(d.grip, y); P(cx - w - 1, top + y, w * 2 + 2, 1, O); }
  P(cx - gripWidth(d.grip, 36), 76, gripWidth(d.grip, 36) * 2, 1, O);
  const painted = (i: number, y: number): RGBA => {
    switch (d.motif) {
      case 'cincin': return y % 9 < 2 ? a : body;
      case 'garis': return i === -1 || i === 0 ? a : body;
      case 'spiral': return (y + i + 80) % 8 < 3 ? a : body;
      case 'titik': return y % 6 < 2 && (i + (y % 12 < 6 ? 0 : 3) + 60) % 6 < 2 ? a : body;
      case 'catur': return ((y >> 2) + ((i + 20) >> 2)) % 2 ? a : body;
      case 'degradasi': return mix(body, a, y / 36);
      case 'kulit': return y > 8 && y < 30 ? hexToRgba((y + i + 80) % 4 === 0 ? '#5b3a2a' : '#7d5239') : body;
      default: return body;
    }
  };
  for (let y = 0; y < 36; y++) {
    const w = gripWidth(d.grip, y);
    for (let i = -w; i < w; i++) { const c = painted(i, y); P(cx + i, top + y, 1, 1, i === -w ? lt(c, 0.5) : i >= w - 2 ? dk(c, 0.28) : c); }
  }
  if (d.motif === 'permata') for (const y of [8, 17, 26]) { P(cx - 2, top + y, 4, 4, O); P(cx - 1, top + y + 1, 2, 2, glow); }
  if (d.motif === 'tombol') { P(cx - 3, top + 9, 6, 6, O); P(cx - 2, top + 10, 4, 4, on > 0.5 ? glow : trim); P(cx - 1, top + 20, 2, 9, a); }
  P(cx - 5, 73, 10, 3, O); P(cx - 4, 73, 8, 2, trim);
  // wadah
  const cy = 19;
  const hollow = d.dome === 'cincin' || d.dome === 'bintang' || d.dome === 'hati';
  if (d.dome !== 'tanpa') {
    for (let y = 2; y < 37; y++) {
      const t = (y - cy) / 16;
      const w = Math.abs(t) > 1 ? -1 : Math.round(domeWidth(d.dome, t, y));
      if (w < 0) continue;
      P(cx - w - 1, y, 2 * w + 2, 1, O);
      if (!w) continue;
      if (hollow) {
        P(cx - w, y, 2 * w, 1, glow);
        const inner = w - 4;
        if (inner > 0 && Math.abs(y - cy) < 13) { P(cx - inner - 1, y, 2 * inner + 2, 1, O); clear(cx - inner, y, 2 * inner); P(cx - inner, y, 2 * inner, 1, a, 0.16 + on * 0.16); }
      } else {
        clear(cx - w, y, 2 * w);
        P(cx - w, y, 2 * w, 1, lt(a, 0.55), 0.34 + on * 0.22);
        P(cx - w, y, 1, 1, WHITE, 0.9);
        P(cx + w - 1, y, 1, 1, dk(a, 0.2), 0.7);
      }
    }
    if (!hollow) {
      P(cx - 10, 8, 2, 7, WHITE, 0.85); P(cx - 8, 6, 3, 2, WHITE, 0.85);
      if (['kubus', 'lentera', 'menara'].includes(d.dome)) { P(cx - 15, 2, 30, 2, O); P(cx - 13, 3, 26, 1, trim); P(cx - 14, 34, 28, 2, trim); }
    }
  }
  // lambang
  const rows = (raw.stick.emblems as Record<string, string[]>)[d.emblem] ?? raw.stick.emblems.heart;
  const z = d.dome === 'tanpa' ? 2 : 1;
  const x0 = Math.round(cx - (rows[0]!.length * z) / 2);
  const y0 = Math.round(cy - (rows.length * z) / 2) + (z > 1 ? 2 : 0);
  const at = (i: number, j: number) => rows[j]?.[i] === '#';
  const each = (fn: (i: number, j: number) => void) => rows.forEach((r, j) => [...r].forEach((q, i) => q === '#' && fn(i, j)));
  each((i, j) => P(x0 + i * z - 1, y0 + j * z - 1, z + 2, z + 2, O));
  each((i, j) => P(x0 + i * z, y0 + j * z, z, z, !at(i, j - 1) || !at(i - 1, j) ? lt(glow, 0.65) : !at(i + 1, j) || !at(i, j + 1) ? a : glow));
  // hiasan leher (N = sepasang kiri-kanan)
  const N = (s: number, w: number, h: number, c: RGBA, y: number) => {
    const xs = [cx - s - w, cx + s];
    for (const x of xs) P(x - 1, y - 1, w + 2, h + 2, O);
    for (const x of xs) { P(x, y, w, h, c); P(x, y, w, 1, lt(c, 0.5)); }
  };
  const hx = hexToRgba;
  P(cx - 7, 36, 14, 5, O); P(cx - 6, 37, 12, 3, trim); P(cx - 6, 37, 12, 1, lt(trim, 0.5));
  const deco: Record<string, () => void> = {
    pita() { N(2, 8, 6, a, 39); N(4, 4, 2, dk(a, 0.2), 41); N(3, 3, 9, a, 45); P(cx - 3, 39, 6, 6, O); P(cx - 2, 40, 4, 4, body); },
    sayap() { N(5, 5, 4, WHITE, 38); N(9, 6, 4, WHITE, 35); N(14, 4, 5, WHITE, 31); N(5, 8, 3, lt(a, 0.6), 41); },
    mahkota() { N(1, 8, 4, GOLD, 35); N(6, 3, 4, GOLD, 31); N(0, 2, 5, GOLD, 30); },
    rumbai() { N(4, 3, 3, GOLD, 40); N(6, 2, 12, a, 43); N(5, 4, 6, body, 54); },
    kerah() { N(0, 10, 4, body, 38); N(9, 3, 3, a, 41); },
    bintang() { N(8, 5, 2, GOLD, 40); P(cx - 12, 37, 2, 8, GOLD); P(cx + 10, 37, 2, 8, GOLD); },
    rantai() { for (let i = 0; i < 5; i++) { P(cx + 6 + (i % 2) * 2, 41 + i * 5, 4, 5, O); P(cx + 7 + (i % 2) * 2, 42 + i * 5, 2, 3, hx('#d6dbe8')); } },
    daun() { N(5, 8, 3, hx('#43c06d'), 39); N(8, 7, 3, hx('#2f9a55'), 35); },
    duri() { N(6, 3, 2, hx('#c8cfe6'), 38); N(9, 3, 2, hx('#c8cfe6'), 36); N(6, 4, 2, hx('#c8cfe6'), 42); },
    lonceng() { P(cx - 4, 41, 8, 8, O); P(cx - 3, 42, 6, 5, GOLD); P(cx - 1, 47, 2, 2, WHITE); },
    'cincin-orbit'() { for (let i = -19; i < 19; i++) { const y = 30 + Math.round(Math.sqrt(Math.max(0, 1 - (i / 19) ** 2)) * 6); P(cx + i, y, 1, 3, O); P(cx + i, y + 1, 1, 1, i % 7 === 0 ? WHITE : trim); } },
    telinga() { N(7, 6, 5, a, 1); N(9, 2, 2, body, 3); },
    renda() { for (let i = -10; i < 10; i += 4) { P(cx + i, 39, 5, 5, O); P(cx + i + 1, 39, 3, 4, WHITE); } },
    bunga() { for (const [i, y] of [[-9, 38], [-2, 40], [5, 38]] as const) { P(cx + i - 1, y - 1, 6, 6, O); P(cx + i, y, 4, 4, a); P(cx + i + 1, y + 1, 2, 2, GOLD); } },
    gerigi() { for (let i = -11; i < 11; i += 5) { P(cx + i, 35, 4, 7, O); P(cx + i + 1, 36, 2, 5, hx('#aab4c4')); } },
    mutiara() { for (let i = -10; i < 10; i += 4) { P(cx + i, 39, 4, 4, O); P(cx + i + 1, 40, 2, 2, hx('#fff6f0')); } },
    api() { N(6, 3, 6, hx('#ff8c42'), 34); N(9, 3, 5, GOLD, 38); N(3, 3, 4, hx('#e0384f'), 41); },
  };
  deco[d.deco]?.();
  return b;
}
