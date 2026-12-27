// Warna disimpan sebagai angka 0xRRGGBBAA (unsigned).
export type RGBA = number;

export const TRANSPARENT: RGBA = 0;

export function hexToRgba(hex: string, alpha = 255): RGBA {
  const h = hex.replace('#', '');
  const v = parseInt(h.length === 3 ? h.replace(/(.)/g, '$1$1') : h.slice(0, 6), 16);
  return ((v << 8) | (alpha & 255)) >>> 0;
}

export function channels(c: RGBA): [number, number, number, number] {
  return [(c >>> 24) & 255, (c >>> 16) & 255, (c >>> 8) & 255, c & 255];
}

export function pack(r: number, g: number, b: number, a = 255): RGBA {
  return (((r & 255) << 24) | ((g & 255) << 16) | ((b & 255) << 8) | (a & 255)) >>> 0;
}

/** Gelapkan sebesar `amount` (0–1) ke arah ungu tua agar bayangan terasa hangat. */
export function darken(c: RGBA, amount: number): RGBA {
  const [r, g, b, a] = channels(c);
  const t = [0x2b, 0x1e, 0x2f];
  return pack(r + (t[0]! - r) * amount, g + (t[1]! - g) * amount, b + (t[2]! - b) * amount, a);
}

export function lighten(c: RGBA, amount: number): RGBA {
  const [r, g, b, a] = channels(c);
  return pack(r + (255 - r) * amount, g + (255 - g) * amount, b + (255 - b) * amount, a);
}

export function mix(c1: RGBA, c2: RGBA, t: number): RGBA {
  const a = channels(c1);
  const b = channels(c2);
  return pack(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t);
}

export function withAlpha(c: RGBA, alpha: number): RGBA {
  return ((c & 0xffffff00) | (alpha & 255)) >>> 0;
}

export function luminance(c: RGBA): number {
  const [r, g, b] = channels(c);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

export function toHex(c: RGBA): string {
  return '#' + (c >>> 8).toString(16).padStart(6, '0');
}

/** Hash string stabil (FNV-1a) untuk kunci cache dan RNG deterministik. */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** RNG kecil deterministik (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const OUTLINE_DARK = hexToRgba('#2B1E2F');

/** Teknik warna kedua: tanpa tanda = ombre; money = helai depan; inner = lapisan dalam; split = kiri/kanan; tips = ujung; streak = garis-garis. */
export const HAIR_COLOR_RE = /^#[0-9A-Fa-f]{6}(\/#[0-9A-Fa-f]{6}(@(money|inner|split|tips|streak))?)?$/;

/** '#a', '#a/#b', atau '#a/#b@teknik'. */
export function parseHairColor(color: string): { a: string; b: string; mode: string } {
  const [hex, mode = 'ombre'] = color.split('@');
  const [a, b] = hex!.split('/');
  return { a: a!, b: b ?? a!, mode };
}
