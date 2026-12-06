// Karakter dari PNG buatan pemilik (docs/VISUAL_ASSET_SPEC.md): sprite 48×64 (= 24×32 logis, res 2)
// di public/sprites/overrides/{girl,boy}/{base,full}. PNG dipakai apa adanya; hanya warna rambut &
// kulit yang dipetakan ke penampilan idol, dan animasi berupa geser/lompat/balik seluruh sprite.
// Bila PNG belum dimuat (test, server), composeCharacter memakai sprite prosedural.
import { ANIMATIONS, type AnimationId } from './body/anchors';
import { SKIN_TONES } from './body/head';
import { PixelBuffer } from './buffer';
import { channels, darken, hashString, hexToRgba, lighten, luminance, OUTLINE_DARK, type RGBA } from './color';
import { getOverride, overrideIds } from './overrides';
import type { OutfitSprite } from '@/data/schemas';

export const PNG_W = 48;
export const PNG_H = 64;

interface Info {
  top: number;
  bottom: number;
  hair: Uint8Array; // 1 = piksel rambut
  skin: Set<RGBA>;
  hairMid: number;
  skinMid: number;
  cloth: RGBA;
}
const infoCache = new Map<string, Info>();

const dist = (a: RGBA, b: RGBA) => {
  const [r1, g1, b1] = channels(a);
  const [r2, g2, b2] = channels(b);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
};
const isSkinish = (c: RGBA) => {
  const [r, g, b] = channels(c);
  return luminance(c) > 0.55 && r >= g && g >= b && r - b > 20 && r - b < 110;
};

/** Kenali piksel rambut, warna kulit, dan warna pakaian dominan satu sprite. */
export function analyze(buf: PixelBuffer): Info {
  let top = buf.h, bottom = 0;
  for (let y = 0; y < buf.h; y++) for (let x = 0; x < buf.w; x++) if (buf.opaque(x, y)) { top = Math.min(top, y); bottom = Math.max(bottom, y); }
  const H = bottom - top + 1;
  // warna rambut: diambil dari pita teratas (puncak kepala), bukan outline
  const count = new Map<RGBA, number>();
  for (let y = top; y < top + H * 0.16; y++)
    for (let x = 0; x < buf.w; x++) {
      const c = buf.get(x, y);
      if (!buf.opaque(x, y) || dist(c, OUTLINE_DARK) < 18 || isSkinish(c)) continue;
      count.set(c, (count.get(c) ?? 0) + 1);
    }
  const freq = [...count].filter(([, n]) => n >= 2).sort((x, y) => y[1] - x[1]);
  // warna jauh lebih gelap dari warna rambut utama (gaun hitam yang menyambung ke rambut) bukan rambut
  const mainLum = freq.length ? luminance(freq[0]![0]) : 0;
  const hairCols = new Set(freq.filter(([c]) => luminance(c) >= mainLum * 0.4).map(([c]) => c));
  const hair = new Uint8Array(buf.w * buf.h);
  const seen = new Uint8Array(buf.w * buf.h);
  // hanya massa yang tersambung ke puncak kepala (celana/jaket gelap sewarna tidak ikut)
  const seedEnd = Math.round(top + H * 0.16) * buf.w;
  for (let i = 0; i < seedEnd; i++) {
    if (seen[i] || !hairCols.has(buf.data[i]!)) continue;
    const comp: number[] = [];
    const stack = [i];
    seen[i] = 1;
    while (stack.length) {
      const j = stack.pop()!;
      comp.push(j);
      const x = j % buf.w, y = (j / buf.w) | 0;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
        const k = ny * buf.w + nx;
        if (buf.inside(nx, ny) && !seen[k] && hairCols.has(buf.data[k]!)) { seen[k] = 1; stack.push(k); }
      }
    }
    if (comp.length >= 25) for (const j of comp) hair[j] = 1;
  }
  // mata: piksel "rambut" di dalam kotak wajah (rentang kulit gabungan, pita mata) bukan rambut
  const skinRows: [number, number, number][] = [];
  for (let y = top; y < top + H * 0.7; y++) {
    let x0 = buf.w, x1 = -1, n = 0;
    for (let x = 0; x < buf.w; x++) if (buf.opaque(x, y) && isSkinish(buf.get(x, y))) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); n++; }
    if (n >= 4) skinRows.push([y, x0, x1]);
  }
  if (skinRows.length) {
    const y0 = skinRows[0]![0];
    const span = skinRows.filter(([y]) => y < y0 + 14);
    const fx0 = Math.min(...span.map((r) => r[1])), fx1 = Math.max(...span.map((r) => r[2]));
    for (let y = y0; y < y0 + 10; y++) for (let x = fx0 + 1; x < fx1; x++) hair[y * buf.w + x] = 0;
  }
  // helai gelap di dalam massa rambut ikut rambut (bukan outline tepi)
  const add: number[] = [];
  for (let i = 0; i < hair.length; i++) {
    if (hair[i] || !buf.data[i] || isSkinish(buf.data[i]!)) continue;
    const x = i % buf.w, y = (i / buf.w) | 0;
    let n = 0;
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) if (buf.inside(nx, ny) && hair[ny * buf.w + nx]) n++;
    if (n >= 3) add.push(i);
  }
  for (const i of add) hair[i] = 1;
  // warna kulit: semua warna mirip kulit di kotak wajah (bayangan pipi & leher ikut)
  const skin = new Set<RGBA>();
  if (skinRows.length) {
    const y0 = skinRows[0]![0];
    for (const [y, x0, x1] of skinRows.filter(([y]) => y < y0 + 18))
      for (let x = x0; x <= x1; x++) {
        const c = buf.get(x, y);
        if (buf.opaque(x, y) && !hair[y * buf.w + x] && isSkinish(c)) skin.add(c);
      }
  }
  const avg = (cs: RGBA[]) => (cs.length ? cs.reduce((s, c) => s + luminance(c), 0) / cs.length : 0.5);
  const hairList: RGBA[] = [];
  hair.forEach((v, i) => v && hairList.push(buf.data[i]!));
  // warna pakaian dominan: badan bawah kepala, selain rambut/kulit/outline
  const cloth = new Map<RGBA, number>();
  for (let y = Math.round(top + H * 0.55); y < top + H * 0.9; y++)
    for (let x = 0; x < buf.w; x++) {
      const c = buf.get(x, y);
      if (!buf.opaque(x, y) || hair[y * buf.w + x] || skin.has(c) || dist(c, OUTLINE_DARK) < 30) continue;
      cloth.set(c, (cloth.get(c) ?? 0) + 1);
    }
  const clothTop = [...cloth].sort((a, b) => b[1] - a[1])[0]?.[0] ?? OUTLINE_DARK;
  return { top, bottom, hair, skin, hairMid: avg(hairList), skinMid: avg([...skin]), cloth: clothTop };
}

function info(id: string): Info | null {
  const hit = infoCache.get(id);
  if (hit) return hit;
  const b = getOverride(id);
  if (!b) return null;
  const i = analyze(b);
  infoCache.set(id, i);
  return i;
}

/** Geser terang-gelap warna target mengikuti selisih luminans piksel sumber dari median. */
function shade(target: RGBA, d: number): RGBA {
  return d >= 0 ? lighten(target, Math.min(0.6, d * 1.5)) : darken(target, Math.min(0.75, -d * 1.6));
}

export interface PngLook {
  feminine: boolean;
  skin: number;
  hairColor: string;
}

/** Id PNG yang dipakai untuk penampilan + outfit ini. Outfit katalog → sprite dengan warna pakaian terdekat. */
export function pickSprite(look: PngLook, outfit: OutfitSprite | null): string | null {
  const g = look.feminine ? 'girl' : 'boy';
  const base = `${g}/base/${g}-base-front`;
  if (!outfit) return getOverride(base) ? base : null;
  const pool = overrideIds().filter((id) => id.startsWith(`${g}/full/`)).sort();
  if (!pool.length) return getOverride(base) ? base : null;
  const want = hexToRgba(outfit.primary);
  const ranked = pool.map((id) => ({ id, d: dist(info(id)!.cloth, want) })).sort((a, b) => a.d - b.d);
  // 3 terdekat, dipilih stabil per outfit agar outfit berwarna sama tetap bervariasi
  const near = ranked.slice(0, 3);
  return near[hashString(JSON.stringify(outfit)) % near.length]!.id;
}

/** Sprite PNG yang sudah diwarnai ulang (rambut & kulit), belum dianimasikan. */
export function recolored(id: string, look: PngLook): PixelBuffer | null {
  const src = getOverride(id);
  const inf = info(id);
  if (!src || !inf) return null;
  const out = src.clone();
  out.res = 2;
  const [h1, h2] = look.hairColor.split('/');
  const hairA = hexToRgba(h1!);
  const hairB = hexToRgba(h2 ?? h1!);
  const split = inf.top + (inf.bottom - inf.top) * 0.3;
  const skinT = hexToRgba(SKIN_TONES[look.skin] ?? SKIN_TONES[1]);
  for (let y = 0; y < out.h; y++)
    for (let x = 0; x < out.w; x++) {
      const i = y * out.w + x;
      const c = src.data[i]!;
      if (inf.hair[i]) out.data[i] = shade(y < split ? hairA : hairB, luminance(c) - inf.hairMid);
      else if (inf.skin.has(c)) out.data[i] = shade(skinT, luminance(c) - inf.skinMid);
    }
  return out;
}

/** Gerak per animasi: [dx, dy, balik] dalam piksel detail, per frame. */
function motion(anim: AnimationId, f: number): [number, number, boolean] {
  const n = ANIMATIONS[anim].frames.length;
  const k = ((f % n) + n) % n;
  if (anim === 'celebrate') return [0, [0, -6, -10, -4][k % 4]!, false];
  if (anim.startsWith('dance')) return [[0, 2, 0, -2][k % 4]!, k % 2 ? -2 : 0, k % 4 >= 2];
  if (anim === 'walk') return [0, k % 2 ? -1 : 0, false];
  if (anim === 'wave') return [k % 2 ? 1 : -1, 0, false];
  if (anim === 'sit') return [0, 6, false];
  if (anim === 'sad') return [0, 1, false];
  return [0, k % 2, false];
}

/** Satu frame karakter dari PNG, atau null bila PNG belum tersedia. */
export function pngCharacter(look: PngLook, outfit: OutfitSprite | null, anim: AnimationId, frame: number): PixelBuffer | null {
  const id = pickSprite(look, outfit);
  const spr = id ? recolored(id, look) : null;
  if (!spr) return null;
  const out = new PixelBuffer(PNG_W, PNG_H);
  out.res = 2;
  if (anim === 'sleep') {
    // berbaring: putar 90° dan letakkan di dasar bingkai
    for (let y = 0; y < spr.h; y++)
      for (let x = 0; x < spr.w; x++) {
        const c = spr.get(x, y);
        if ((c & 255) === 0) continue;
        const nx = spr.h - 1 - y - (spr.h - PNG_W) / 2;
        const ny = PNG_H - (spr.w - x) + 6;
        out.set(nx, ny, c);
      }
    return out;
  }
  const [dx, dy, flip] = motion(anim, frame);
  out.draw(flip ? spr.flipped() : spr, dx, dy);
  return out;
}
