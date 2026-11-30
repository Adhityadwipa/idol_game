// Pelukis pakaian: bentuk ditandai per pixel dengan "tone", lalu dirender dengan
// bayangan, efek material (VISUAL_SPEC §3.4), motif pattern 4×4, dan trim.
import { PixelBuffer, Tag } from '../buffer';
import { darken, hashString, hexToRgba, lighten, luminance, mix, withAlpha, type RGBA } from '../color';
import { linePoints } from '../buffer';

/** p primer · q primer gelap · s sekunder · a emas · w putih · d gelap · c neon · k kulit */
export type Tone = 'p' | 'q' | 's' | 'a' | 'w' | 'd' | 'c' | 'k';

export interface GarmentStyle {
  primary: string;
  secondary: string;
  skin?: string;
  material?: string;
  /** Motif pattern (tile 4×4) di area tone 'p'. */
  pattern?: string;
  /** Fase animasi untuk kilau (sequin, metallic, crystal). */
  phase?: number;
  /** Tepi bergerigi (faux fur). */
  seed?: number;
}

export class Garment {
  readonly tones = new Map<number, Tone>();
  constructor(
    readonly w = 24,
    readonly h = 32,
  ) {}

  private key(x: number, y: number) {
    return y * this.w + x;
  }
  has(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.w && y < this.h && this.tones.has(this.key(x, y));
  }
  get(x: number, y: number): Tone | undefined {
    return this.tones.get(this.key(x, y));
  }
  set(x: number, y: number, t: Tone = 'p'): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.tones.set(this.key(x, y), t);
  }
  /** Ubah tone hanya bila pixel sudah bagian dari pakaian. */
  mark(x: number, y: number, t: Tone): void {
    if (this.has(x, y)) this.set(x, y, t);
  }
  remove(x: number, y: number): void {
    this.tones.delete(this.key(x, y));
  }
  rect(x0: number, y0: number, x1: number, y1: number, t: Tone = 'p'): void {
    for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++)
      for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) this.set(x, y, t);
  }
  line(x0: number, y0: number, x1: number, y1: number, thick: number, t: Tone = 'p'): void {
    const lo = -Math.floor((thick - 1) / 2);
    const hi = lo + thick - 1;
    for (const [px, py] of linePoints(x0, y0, x1, y1))
      for (let dy = lo; dy <= hi; dy++) for (let dx = lo; dx <= hi; dx++) this.set(px + dx, py + dy, t);
  }
  get size(): number {
    return this.tones.size;
  }
  bounds(): { x0: number; y0: number; x1: number; y1: number } | null {
    if (!this.tones.size) return null;
    let x0 = 99, y0 = 99, x1 = -1, y1 = -1;
    for (const k of this.tones.keys()) {
      const x = k % this.w;
      const y = Math.floor(k / this.w);
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
    return { x0, y0, x1, y1 };
  }

  /** Tulis pakaian ke buffer. */
  render(buf: PixelBuffer, st: GarmentStyle): void {
    const P = hexToRgba(st.primary);
    const S = hexToRgba(st.secondary);
    const base: Record<Tone, RGBA> = {
      p: P,
      q: darken(P, 0.3),
      s: S,
      a: hexToRgba('#D4AF37'),
      w: hexToRgba('#F7F4EE'),
      d: hexToRgba('#2E2638'),
      c: hexToRgba('#3EF2FF'),
      k: hexToRgba(st.skin ?? '#F6CBA6'),
    };
    const patColor = patternColor(P, S);
    const tile = st.pattern ? PATTERNS[st.pattern] : undefined;
    const mat = st.material ?? 'jersey';
    const phase = st.phase ?? 0;
    for (const [k, tone] of this.tones) {
      const x = k % this.w;
      const y = Math.floor(k / this.w);
      let c = base[tone];
      if (tone === 'k') {
        buf.set(x, y, c, Tag.Skin);
        continue;
      }
      // motif pattern di area primer
      if (tile && tone === 'p') {
        const ch = tile[y % 4]![x % 4];
        if (ch === 'x') c = st.pattern === 'galaxy' ? hexToRgba('#FFFFFF') : patColor;
        else if (ch === 'a') c = hexToRgba('#D4AF37');
        if (st.pattern === 'galaxy' && ch !== 'x') c = mix(c, hexToRgba('#1B1440'), 0.45);
      }
      // bayangan: sisi kanan dan bawah gelap, kiri-atas terang (cahaya dari kiri atas)
      const edgeR = !this.has(x + 1, y);
      const edgeB = !this.has(x, y + 1);
      const edgeT = !this.has(x, y - 1);
      const edgeL = !this.has(x - 1, y);
      if (edgeR) c = darken(c, 0.2);
      else if (edgeB) c = darken(c, 0.12);
      const out = applyMaterial(mat, c, x, y, { edgeL, edgeR, edgeT, edgeB, phase, tone, secondary: S, seed: st.seed ?? 0 });
      if (out === null) continue;
      buf.set(x, y, out, Tag.Cloth);
    }
  }
}

function patternColor(P: RGBA, S: RGBA): RGBA {
  if (Math.abs(luminance(P) - luminance(S)) > 0.22) return S;
  return luminance(P) > 0.5 ? hexToRgba('#2E2638') : hexToRgba('#FFFFFF');
}

/** 13 motif pattern: tile 4×4. x = warna pola, a = emas. */
export const PATTERNS: Record<string, string[]> = {
  plaid: ['x.x.', 'xxxx', 'x.x.', 'x.x.'],
  pinstripe: ['x...', 'x...', 'x...', 'x...'],
  floral: ['.x..', 'xax.', '.x..', '....'],
  star: ['....', '.x..', 'xxx.', '.x..'],
  heart: ['x.x.', 'xxx.', '.x..', '....'],
  checker: ['xx..', 'xx..', '..xx', '..xx'],
  'polka-dot': ['x...', '....', '..x.', '....'],
  butterfly: ['x.x.', '.a..', 'x.x.', '....'],
  paisley: ['.xx.', 'x..x', '..x.', '....'],
  galaxy: ['....', '.x..', '....', '...x'],
  graffiti: ['xa..', '.x.a', 'a.x.', '..ax'],
  racing: ['xxxx', '....', '....', '....'],
  ocean: ['x...', '.x.x', '..x.', '....'],
};

interface MatCtx {
  edgeL: boolean;
  edgeR: boolean;
  edgeT: boolean;
  edgeB: boolean;
  phase: number;
  tone: Tone;
  secondary: RGBA;
  seed: number;
}

const hash2 = (x: number, y: number, s = 0) => hashString(`${x},${y},${s}`);

/** Efek material per pixel. null = pixel dihilangkan (tepi bulu). */
export function applyMaterial(mat: string, c: RGBA, x: number, y: number, m: MatCtx): RGBA | null {
  if (m.tone === 'a' || m.tone === 'w' || m.tone === 'c') {
    if ((mat === 'sequin' || mat === 'metallic') && (x + y + m.phase) % 4 === 0) return lighten(c, 0.4);
    return c;
  }
  switch (mat) {
    case 'velvet':
      return m.edgeL ? lighten(c, 0.14) : m.edgeR ? darken(c, 0.12) : c;
    case 'knit':
      return x % 2 === 0 ? darken(c, 0.1) : c;
    case 'corduroy':
      return x % 2 === 0 ? darken(c, 0.14) : lighten(c, 0.04);
    case 'leather':
      return m.edgeL || (m.edgeT && x % 3 === 0) ? lighten(c, 0.4) : darken(c, 0.05);
    case 'vinyl':
      return m.edgeL || (x + y) % 7 === 0 ? lighten(c, 0.5) : c;
    case 'satin':
      return (x + y) % 6 === 0 ? lighten(c, 0.28) : c;
    case 'metallic':
      if ((x * 3 + y * 5 + m.phase * 2) % 9 === 0) return hexToRgba('#FFFFFF');
      return m.edgeL ? lighten(c, 0.45) : (x + y) % 3 === 0 ? lighten(c, 0.15) : c;
    case 'sequin':
      if ((x * 7 + y * 3 + m.phase * 3) % 6 === 0) return hexToRgba('#FFFFFF');
      return (x + y) % 2 ? lighten(c, 0.12) : c;
    case 'denim':
      if ((x * 3 + y * 5) % 7 === 0) return lighten(c, 0.18);
      return m.edgeL && y % 2 === 0 ? mix(c, hexToRgba('#D4AF37'), 0.6) : c;
    case 'lace':
      return (x + y) % 2 ? withAlpha(lighten(c, 0.1), 150) : c;
    case 'mesh':
      return x % 2 === 0 && y % 2 === 0 ? withAlpha(c, 90) : c;
    case 'organza':
      return withAlpha(lighten(c, 0.1), 170);
    case 'chiffon':
      return (x + y) % 2 ? withAlpha(c, 175) : withAlpha(lighten(c, 0.12), 215);
    case 'tweed': {
      const h = hash2(x, y, 7) % 5;
      return h === 0 ? lighten(c, 0.3) : h === 1 ? mix(c, m.secondary, 0.5) : c;
    }
    case 'brocade':
      return (x + y * 2) % 5 === 0 ? mix(c, hexToRgba('#D4AF37'), 0.55) : c;
    case 'patchwork':
      return ((x >> 2) + (y >> 2)) % 2 ? mix(c, m.secondary, 0.5) : c;
    case 'pleated':
      return x % 2 === 0 ? darken(c, 0.16) : c;
    case 'linen':
      return y % 3 === 0 ? lighten(c, 0.07) : c;
    case 'faux-fur':
      if ((m.edgeL || m.edgeR || m.edgeB) && hash2(x, y, m.seed) % 2 === 0) return null;
      return hash2(x, y, 3) % 3 === 0 ? lighten(c, 0.15) : c;
    default:
      return c;
  }
}

/** Geometri torso atasan, dipakai trim. */
export interface TopGeom {
  x0: number;
  x1: number;
  top: number;
  bottom: number;
  cx: number; // kolom kiri dari dua kolom tengah
  sleeveEnds: [number, number][];
  shoulders: [number, number][];
}

/** 17 motif trim: detail di tepi/kerah/kancing. */
export function applyTrim(trim: string, g: Garment, t: TopGeom, phase: number): void {
  const { x0, x1, top, bottom, cx } = t;
  switch (trim) {
    case 'chain':
      for (let x = x0; x <= x1; x += 2) g.mark(x, bottom - 1, 'a');
      g.mark(cx - 2, top + 2, 'a');
      g.mark(cx - 1, top + 3, 'a');
      break;
    case 'ribbon':
      g.set(cx - 1, top + 1, 's');
      g.set(cx + 2, top + 1, 's');
      g.set(cx, top + 1, 'q');
      g.set(cx + 1, top + 1, 'q');
      g.set(cx - 1, top + 2, 's');
      g.set(cx + 2, top + 2, 's');
      break;
    case 'cyber':
      for (let y = top + 1; y <= bottom; y++) g.mark(x0 + 1, y, 'c');
      for (const [sx, sy] of t.sleeveEnds) g.mark(sx, sy - 1, 'c');
      break;
    case 'military':
      for (let y = top + 2; y < bottom; y += 2) {
        g.mark(cx - 1, y, 'a');
        g.mark(cx + 2, y, 'a');
      }
      for (const [sx, sy] of t.shoulders) {
        g.set(sx, sy, 'a');
        g.set(sx + 1, sy, 'a');
      }
      break;
    case 'varsity':
      g.mark(x0 + 1, top + 2, 'w');
      g.mark(x0 + 2, top + 2, 'w');
      g.mark(x0 + 1, top + 3, 'w');
      for (let x = x0; x <= x1; x++) g.mark(x, bottom, 's');
      for (const [sx, sy] of t.sleeveEnds) g.mark(sx, sy, 's');
      break;
    case 'sailor':
      for (let x = x0; x <= x1; x++) g.mark(x, top, 'w');
      g.mark(x0, top + 1, 'w');
      g.mark(x1, top + 1, 'w');
      g.set(cx, top + 2, 's');
      g.set(cx + 1, top + 2, 's');
      g.set(cx, top + 3, 's');
      break;
    case 'gothic':
      for (let x = x0; x <= x1; x++) g.mark(x, bottom, x % 2 ? 'd' : 'q');
      for (let x = x0; x <= x1; x += 2) g.set(x, bottom + 1, 'd');
      g.mark(cx, top + 1, 'd');
      g.mark(cx + 1, top + 1, 'd');
      break;
    case 'crystal':
      for (let i = 0; i < 5; i++) {
        const x = x0 + ((i * 3 + phase) % (x1 - x0 + 1));
        const y = top + 1 + ((i * 2 + phase) % Math.max(1, bottom - top));
        g.mark(x, y, 'w');
      }
      break;
    case 'western':
    case 'bohemian':
      for (let x = x0; x <= x1; x += 2) g.set(x, bottom + 1, 's');
      for (const [sx, sy] of t.sleeveEnds) g.set(sx, sy + 1, 's');
      if (trim === 'bohemian') for (let x = x0 + 1; x <= x1; x += 3) g.mark(x, bottom - 1, 'a');
      break;
    case 'preppy':
      g.mark(cx - 1, top, 'w');
      g.mark(cx + 2, top, 'w');
      for (let y = top + 1; y <= Math.min(bottom - 1, top + 4); y++) {
        g.set(cx, y, 's');
        g.set(cx + 1, y, 's');
      }
      break;
    case 'hanbok-modern':
      for (let i = 0; i < 4; i++) g.mark(x0 + 1 + i, top + i, 'w');
      g.set(cx + 2, top + 3, 's');
      g.set(cx + 2, top + 4, 's');
      g.set(cx + 3, top + 4, 's');
      break;
    case 'grunge':
      g.mark(x0 + 2, top + 3, 'd');
      g.mark(x1 - 1, bottom - 2, 'd');
      for (let x = x0; x <= x1; x += 3) g.remove(x, bottom);
      break;
    case 'royal':
      for (let x = x0; x <= x1; x++) g.mark(x, bottom, 'a');
      for (let y = top + 1; y < bottom; y += 2) g.mark(cx, y, 'a');
      g.mark(x0, top, 'a');
      g.mark(x1, top, 'a');
      break;
    case 'angel':
      for (const [sx, sy] of t.shoulders) {
        const dir = sx < cx ? -1 : 1;
        const bx = sx < cx ? x0 - 1 : x1 + 1;
        g.set(bx + dir, sy + 1, 'w');
        g.set(bx + dir * 2, sy, 'w');
        g.set(bx + dir, sy + 2, 'w');
      }
      break;
    case 'garden':
      for (let x = x0 + 1; x <= x1; x += 3) {
        g.mark(x, bottom - 1, 'w');
        g.mark(x, bottom, 'a');
      }
      break;
    case 'minimal':
    default:
      break;
  }
}

/** Bagian trim yang jatuh di ujung lengan baju. */
export function applySleeveTrim(trim: string, g: Garment, end: [number, number]): void {
  const [x, y] = end;
  switch (trim) {
    case 'cyber':
      g.mark(x, y - 1, 'c');
      break;
    case 'varsity':
      g.mark(x, y, 's');
      break;
    case 'royal':
      g.mark(x, y, 'a');
      break;
    case 'western':
    case 'bohemian':
      g.set(x, y + 1, 's');
      break;
    case 'gothic':
      g.set(x, y + 1, 'd');
      break;
  }
}
