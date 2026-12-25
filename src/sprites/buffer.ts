import { channels, pack, type RGBA } from './color';

/** Tag material per pixel: menentukan warna outline dan efek. */
export const Tag = { None: 0, Skin: 1, Hair: 2, Cloth: 3, Outline: 4, Other: 5 } as const;
export type Tag = (typeof Tag)[keyof typeof Tag];

/** Bitmap RGBA kecil, murni (tanpa DOM) agar bisa diuji di Node. */
export class PixelBuffer {
  readonly data: Uint32Array;
  readonly tag: Uint8Array;
  /** Piksel per unit logis (2 = sprite PNG detail; ukuran tampil = w / res). */
  res = 1;
  /** Ruang ekstra [kiri & kanan, atas] di luar bingkai standar 24×32 (hiasan atelier). */
  pad: [number, number] = [0, 0];

  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.data = new Uint32Array(w * h);
    this.tag = new Uint8Array(w * h);
  }

  inside(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  get(x: number, y: number): RGBA {
    return this.inside(x, y) ? this.data[y * this.w + x]! : 0;
  }

  getTag(x: number, y: number): Tag {
    return this.inside(x, y) ? (this.tag[y * this.w + x]! as Tag) : Tag.None;
  }

  opaque(x: number, y: number): boolean {
    return (this.get(x, y) & 255) > 0;
  }

  set(x: number, y: number, c: RGBA, tag: Tag = Tag.Other): void {
    if (!this.inside(x, y)) return;
    const i = y * this.w + x;
    if ((c & 255) === 255 || (this.data[i]! & 255) === 0) {
      this.data[i] = c;
      this.tag[i] = tag;
    } else if ((c & 255) > 0) {
      this.data[i] = over(c, this.data[i]!);
      this.tag[i] = tag;
    }
  }

  /** Isi persegi panjang (inklusif). */
  rect(x0: number, y0: number, x1: number, y1: number, c: RGBA, tag: Tag = Tag.Other): void {
    for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++)
      for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) this.set(x, y, c, tag);
  }

  /** Garis tebal antara dua titik (Bresenham + kuas persegi). */
  line(x0: number, y0: number, x1: number, y1: number, thick: number, c: RGBA, tag: Tag = Tag.Other): void {
    const pts = linePoints(x0, y0, x1, y1);
    const lo = -Math.floor((thick - 1) / 2);
    const hi = lo + thick - 1;
    for (const [px, py] of pts) for (let dy = lo; dy <= hi; dy++) for (let dx = lo; dx <= hi; dx++) this.set(px + dx, py + dy, c, tag);
  }

  /** Tempel buffer lain dengan alpha-over. */
  draw(src: PixelBuffer, dx: number, dy: number, flipX = false): void {
    for (let y = 0; y < src.h; y++)
      for (let x = 0; x < src.w; x++) {
        const sx = flipX ? src.w - 1 - x : x;
        const c = src.data[y * src.w + sx]!;
        if ((c & 255) === 0) continue;
        this.set(dx + x, dy + y, c, src.tag[y * src.w + sx]! as Tag);
      }
  }

  /** Tambah cincin outline 4-arah di pixel transparan yang bersebelahan dengan isi. */
  outline(colorFor: (neighbor: RGBA, tag: Tag) => RGBA): void {
    const add: [number, number, RGBA][] = [];
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (this.opaque(x, y)) continue;
        for (const [nx, ny] of [[x, y - 1], [x - 1, y], [x + 1, y], [x, y + 1]] as const) {
          if (this.opaque(nx, ny) && this.getTag(nx, ny) !== Tag.Outline) {
            add.push([x, y, colorFor(this.get(nx, ny), this.getTag(nx, ny))]);
            break;
          }
        }
      }
    for (const [x, y, c] of add) this.set(x, y, c, Tag.Outline);
  }

  clone(): PixelBuffer {
    const b = new PixelBuffer(this.w, this.h);
    b.data.set(this.data);
    b.tag.set(this.tag);
    b.res = this.res;
    b.pad = this.pad;
    return b;
  }

  flipped(): PixelBuffer {
    const b = new PixelBuffer(this.w, this.h);
    b.draw(this, 0, 0, true);
    b.res = this.res;
    b.pad = this.pad;
    return b;
  }

  crop(x0: number, y0: number, w: number, h: number): PixelBuffer {
    const b = new PixelBuffer(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) b.set(x, y, this.get(x0 + x, y0 + y), this.getTag(x0 + x, y0 + y));
    b.res = this.res;
    return b;
  }

  /** Crop dengan koordinat logis (dikali res). */
  cropLogical(x0: number, y0: number, w: number, h: number): PixelBuffer {
    return this.crop(x0 * this.res, y0 * this.res, w * this.res, h * this.res);
  }

  /** Versi 1 piksel per unit logis (untuk komposisi kecil seperti cover album). */
  toLogical(): PixelBuffer {
    if (this.res === 1) return this;
    const r = this.res;
    const b = new PixelBuffer(Math.floor(this.w / r), Math.floor(this.h / r));
    for (let y = 0; y < b.h; y++)
      for (let x = 0; x < b.w; x++)
        for (let k = 0; k < r * r; k++) {
          const sx = x * r + (k % r), sy = y * r + Math.floor(k / r);
          if (this.opaque(sx, sy)) {
            b.set(x, y, this.get(sx, sy), this.getTag(sx, sy));
            break;
          }
        }
    return b;
  }

  /** RGBA bytes untuk ImageData / tekstur. */
  toBytes(): Uint8ClampedArray {
    const out = new Uint8ClampedArray(this.w * this.h * 4);
    for (let i = 0; i < this.data.length; i++) {
      const [r, g, b, a] = channels(this.data[i]!);
      out[i * 4] = r;
      out[i * 4 + 1] = g;
      out[i * 4 + 2] = b;
      out[i * 4 + 3] = a;
    }
    return out;
  }

  /** Sidik jari isi (untuk test determinisme). */
  checksum(): number {
    let h = 0x811c9dc5;
    for (const v of this.data) h = Math.imul(h ^ v, 0x01000193);
    return h >>> 0;
  }

  countOpaque(): number {
    let n = 0;
    for (const v of this.data) if ((v & 255) > 0) n++;
    return n;
  }
}

function over(top: RGBA, bottom: RGBA): RGBA {
  const [tr, tg, tb, ta] = channels(top);
  const [br, bg, bb, ba] = channels(bottom);
  const a = ta / 255;
  const outA = ta + ba * (1 - a);
  if (outA === 0) return 0;
  const f = (t: number, b: number) => (t * ta + b * ba * (1 - a)) / outA;
  return pack(f(tr, br), f(tg, bg), f(tb, bb), outA);
}

export function linePoints(x0: number, y0: number, x1: number, y1: number): [number, number][] {
  const pts: [number, number][] = [];
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    pts.push([x, y]);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
  return pts;
}
