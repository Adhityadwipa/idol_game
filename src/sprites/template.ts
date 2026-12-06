// Template sprite berbentuk grid karakter + palet (VISUAL_SPEC §3.1).
import { PixelBuffer, Tag } from './buffer';
import { darken, hexToRgba, lighten, mix, OUTLINE_DARK, type RGBA } from './color';

export interface SpriteTemplate {
  id: string;
  w: number;
  h: number;
  /** Titik jangkar (x, y) di dalam frame. */
  anchor: [number, number];
  frames: string[][];
  /** 'skin'/'hair' memakai outline #2B1E2F; selain itu primer digelapkan 55%. */
  kind?: 'skin' | 'hair' | 'item' | 'ui';
}

/** Warna masukan untuk kunci karakter template. Semua hex '#RRGGBB'. */
export interface TemplateColors {
  primary?: string;
  secondary?: string;
  skin?: string;
  hair?: string;
  eye?: string;
  accent?: string;
  pattern?: string;
  /** Warna bebas untuk kunci 'l' (lip/makeup) dan 'g' (glow). */
  extra?: string;
  glow?: string;
}

const DEF = {
  primary: '#FF6FA8',
  secondary: '#7A5FA3',
  skin: '#F6CBA6',
  hair: '#3B2A2A',
  eye: '#2B1E2F',
  accent: '#D4AF37',
  pattern: '#FFFFFF',
  extra: '#E0475B',
  glow: '#FFF6A8',
};

/**
 * Kunci: `.` transparan · `o` outline · `p P h` primer/bayangan/sorot · `s S` sekunder ·
 * `k K` kulit · `r R` rambut · `e` mata · `w` putih · `a` aksen emas · `x` pola ·
 * tambahan: `l` warna ekstra (makeup), `g` glow, `n` hitam lembut, `m` mulut.
 */
export function paletteFor(t: Pick<SpriteTemplate, 'kind'>, colors: TemplateColors): Record<string, { c: RGBA; tag: Tag }> {
  const c = { ...DEF, ...colors };
  const P = hexToRgba(c.primary);
  const S = hexToRgba(c.secondary);
  const K = hexToRgba(c.skin);
  const R = hexToRgba(c.hair);
  // garis luar cokelat hangat mengikuti warna dasar (bukan hitam rata)
  const outline = t.kind === 'skin' ? mix(darken(K, 0.62), OUTLINE_DARK, 0.45) : t.kind === 'hair' ? mix(darken(R, 0.6), OUTLINE_DARK, 0.4) : darken(P, 0.55);
  const cloth = t.kind === 'ui' ? Tag.Other : Tag.Cloth;
  return {
    o: { c: outline, tag: Tag.Outline },
    p: { c: P, tag: cloth },
    P: { c: darken(P, 0.2), tag: cloth },
    h: t.kind === 'hair' ? { c: lighten(R, 0.28), tag: Tag.Hair } : { c: lighten(P, 0.25), tag: cloth },
    s: { c: S, tag: cloth },
    S: { c: darken(S, 0.2), tag: cloth },
    k: { c: K, tag: Tag.Skin },
    K: { c: darken(K, 0.18), tag: Tag.Skin },
    r: { c: R, tag: Tag.Hair },
    R: { c: darken(R, 0.22), tag: Tag.Hair },
    e: { c: hexToRgba(c.eye), tag: Tag.Other },
    w: { c: hexToRgba('#FFFFFF'), tag: Tag.Other },
    a: { c: hexToRgba(c.accent), tag: Tag.Other },
    x: { c: hexToRgba(c.pattern), tag: cloth },
    l: { c: hexToRgba(c.extra), tag: Tag.Other },
    g: { c: hexToRgba(c.glow), tag: Tag.Other },
    n: { c: hexToRgba('#2B1E2F'), tag: Tag.Other },
    m: { c: hexToRgba('#B0485B'), tag: Tag.Other },
  };
}

/** Rasterisasi murni satu frame template → PixelBuffer. */
export function rasterizeTemplate(t: SpriteTemplate, colors: TemplateColors = {}, frame = 0): PixelBuffer {
  const rows = t.frames[frame % t.frames.length] ?? [];
  const pal = paletteFor(t, colors);
  const buf = new PixelBuffer(t.w, t.h);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x]!;
      if (ch === '.' || ch === ' ') continue;
      const p = pal[ch];
      if (p) buf.set(x, y, p.c, p.tag);
    }
  });
  return buf;
}

export function validateTemplate(t: SpriteTemplate): string[] {
  const errs: string[] = [];
  const pal = paletteFor(t, {});
  t.frames.forEach((f, i) => {
    if (f.length !== t.h) errs.push(`${t.id} frame ${i}: ${f.length} baris, harus ${t.h}`);
    f.forEach((row, y) => {
      if (row.length !== t.w) errs.push(`${t.id} frame ${i} baris ${y}: lebar ${row.length}, harus ${t.w}`);
      for (const ch of row) if (ch !== '.' && ch !== ' ' && !pal[ch]) errs.push(`${t.id}: karakter tidak dikenal '${ch}'`);
    });
  });
  return errs;
}

/** Bangun template dari fungsi gambar (untuk template prosedural seperti rambut). */
export function templateFromBuffer(id: string, frames: string[][], anchor: [number, number], kind?: SpriteTemplate['kind']): SpriteTemplate {
  const h = frames[0]?.length ?? 0;
  const w = frames[0]?.[0]?.length ?? 0;
  return { id, w, h, anchor, frames, kind };
}

/** Kanvas karakter: grid yang bisa digambari lalu dijadikan baris string. */
export class CharGrid {
  readonly cells: string[];
  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.cells = new Array<string>(w * h).fill('.');
  }
  get(x: number, y: number): string {
    return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.cells[y * this.w + x]! : '.';
  }
  set(x: number, y: number, ch: string): void {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.cells[y * this.w + x] = ch;
  }
  rows(): string[] {
    const out: string[] = [];
    for (let y = 0; y < this.h; y++) out.push(this.cells.slice(y * this.w, (y + 1) * this.w).join(''));
    return out;
  }
  /** Tambah outline 'o' di sekeliling isi. */
  outline(ch = 'o'): void {
    const add: [number, number][] = [];
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (this.get(x, y) !== '.') continue;
        const n = [this.get(x, y - 1), this.get(x - 1, y), this.get(x + 1, y), this.get(x, y + 1)];
        if (n.some((c) => c !== '.' && c !== ch)) add.push([x, y]);
      }
    for (const [x, y] of add) this.set(x, y, ch);
  }
}
