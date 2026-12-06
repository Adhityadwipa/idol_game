// Karakter dari PNG buatan pemilik (docs/VISUAL_ASSET_SPEC.md): sprite 48×64 (= 24×32 logis, res 2)
// di public/sprites/overrides/{girl,boy}/{base,full}. PNG dipakai apa adanya; hanya warna rambut &
// kulit yang dipetakan ke penampilan idol, dan animasi berupa geser/lompat/balik seluruh sprite.
// Bila PNG belum dimuat (test, server), composeCharacter memakai sprite prosedural.
import { ANIMATIONS, type AnimationId } from './body/anchors';
import { SKIN_TONES } from './body/head';
import { PixelBuffer } from './buffer';
import { channels, darken, hashString, hexToRgba, lighten, luminance, mix, OUTLINE_DARK, type RGBA } from './color';
import { getOverride, overrideIds } from './overrides';
import type { OutfitSprite } from '@/data/schemas';

export const PNG_W = 48;
export const PNG_H = 64;

interface Info {
  top: number;
  bottom: number;
  hair: Uint8Array; // 1 = piksel rambut
  skin: Uint8Array; // 1 = piksel kulit
  blush: Uint8Array; // 1 = pipi/mulut merah muda di wajah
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
  // r-b > 12: highlight kulit paling terang (#FAEEE7) ikut; kaus putih netral (r≈b) tidak
  return luminance(c) > 0.55 && r >= g && g >= b && r - b > 12 && r - b < 110;
};

const N4 = (x: number, y: number) => [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const;

/** Komponen tersambung (4-arah) piksel yang lolos `ok`, mulai dari indeks i. */
function flood(buf: PixelBuffer, i: number, ok: (k: number) => boolean, seen: Uint8Array): number[] {
  const comp: number[] = [];
  const stack = [i];
  seen[i] = 1;
  while (stack.length) {
    const j = stack.pop()!;
    comp.push(j);
    for (const [nx, ny] of N4(j % buf.w, (j / buf.w) | 0)) {
      const k = ny * buf.w + nx;
      if (buf.inside(nx, ny) && !seen[k] && ok(k)) { seen[k] = 1; stack.push(k); }
    }
  }
  return comp;
}

/** Kenali piksel rambut, warna kulit, dan warna pakaian dominan satu sprite.
 *  loose (sprite base tanpa outfit): helai rambut yang terpotong lengan ikut, asal di atas celana. */
export function analyze(buf: PixelBuffer, loose = false): Info {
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
  // sprite base (satu palet marun dari sheet pemilik): marun gelap di dalam massa rambut = garis helai
  const maroon = (c: RGBA) => {
    const [r, g, b] = channels(c);
    return r > g + 8 && r >= b - 6 && luminance(c) < 0.5 && !isSkinish(c);
  };
  const isHairCol = (k: number) => hairCols.has(buf.data[k]!);
  const hair = new Uint8Array(buf.w * buf.h);
  const seen = new Uint8Array(buf.w * buf.h);
  // massa yang tersambung ke puncak kepala (celana/jaket gelap sewarna tidak ikut)
  const seedEnd = Math.round(top + H * 0.16) * buf.w;
  for (let i = 0; i < buf.data.length; i++) {
    if (seen[i] || !isHairCol(i)) continue;
    const comp = flood(buf, i, isHairCol, seen);
    const fromTop = i < seedEnd && comp.length >= 25;
    // helai terpisah harus didominasi warna rambut gelap (abu hoodie = highlight rambut, jangan ikut)
    const strand = loose && comp.length >= 6 && ((i / buf.w) | 0) < top + H * 0.6 && comp.filter((j) => luminance(buf.data[j]!) <= mainLum * 1.2).length * 2 >= comp.length;
    if (fromTop || strand) for (const j of comp) hair[j] = 1;
  }
  // kulit: piksel mirip kulit, tidak merah muda (mulut/pipi tetap)
  const skinish = (k: number) => buf.data[k] !== 0 && isSkinish(buf.data[k]!) && channels(buf.data[k]!)[0] - channels(buf.data[k]!)[1] < 55;
  let y0 = -1;
  for (let y = top; y < top + H * 0.7 && y0 < 0; y++) {
    let n = 0;
    for (let x = 0; x < buf.w; x++) if (skinish(y * buf.w + x)) n++;
    if (n >= 4) y0 = y;
  }
  const skinPx = new Uint8Array(buf.w * buf.h);
  const eye = new Uint8Array(buf.w * buf.h);
  const blush = new Uint8Array(buf.w * buf.h);
  const skin = new Set<RGBA>();
  if (y0 >= 0) {
    // wajah = komponen kulit terbesar yang menyentuh baris kulit pertama
    const sSeen = new Uint8Array(buf.w * buf.h);
    const comps: number[][] = [];
    for (let i = 0; i < buf.data.length; i++) if (!sSeen[i] && skinish(i)) comps.push(flood(buf, i, skinish, sSeen));
    const face = comps.filter((c) => c.some((j) => ((j / buf.w) | 0) === y0)).sort((a, b) => b.length - a.length)[0] ?? [];
    const tally = new Map<RGBA, number>();
    for (const j of face) tally.set(buf.data[j]!, (tally.get(buf.data[j]!) ?? 0) + 1);
    const mainSkin = [...tally].sort((a, b) => b[1] - a[1])[0]?.[0];
    // tangan/kaki: komponen lain yang memuat warna kulit utama; kaus putih (hanya highlight) tidak
    // leher yang menyambung ke kaus putih dipotong di dagu (kira-kira setengah tinggi sprite)
    const chin = top + H * 0.52;
    for (const j of face) if (((j / buf.w) | 0) < chin) { skinPx[j] = 1; skin.add(buf.data[j]!); }
    for (const c of comps)
      if (c !== face && c.filter((j) => buf.data[j] === mainSkin).length >= Math.max(2, c.length * 0.3))
        for (const j of c) { skinPx[j] = 1; skin.add(buf.data[j]!); }
    // pipi/mulut merah muda yang menempel ke wajah: ikut gelap-terang kulit agar tidak jadi bercak terang
    for (let i = 0; i < buf.data.length; i++) {
      const c = buf.data[i]!;
      if (!c || skinPx[i]) continue;
      const [r, g, b] = channels(c);
      if (luminance(c) > 0.45 && r - g >= 55 && r > b && N4(i % buf.w, (i / buf.w) | 0).some(([nx, ny]) => buf.inside(nx, ny) && skinPx[ny * buf.w + nx])) blush[i] = 1;
    }
    const xs = face.map((j) => j % buf.w);
    const fx0 = Math.min(...xs), fx1 = Math.max(...xs);
    if (loose) {
      // mata: kotak di bawah garis bulu mata (deret >=3 piksel outline di dalam wajah); iris sewarna rambut
      for (let y = y0; y < y0 + 12; y++)
        for (let x = fx0; x <= fx1; x++) {
          let e = x;
          while (e <= fx1 && dist(buf.get(e, y), OUTLINE_DARK) < 18 && buf.opaque(e, y - 1) && buf.opaque(e, y + 1)) e++;
          // mata asli punya kilau putih (spec: highlight 1–2 px) di bawah garis bulu mata
          const shine = () => {
            for (let yy = y + 1; yy < y + 6; yy++)
              for (let xx = x - 1; xx <= e; xx++) {
                const [r, g, b] = channels(buf.get(xx, yy));
                if (buf.opaque(xx, yy) && Math.min(r, g, b) > 215 && Math.max(r, g, b) - Math.min(r, g, b) < 20) return true;
              }
            return false;
          };
          if (e - x >= 3 && shine()) {
            for (let yy = y; yy < y + 6; yy++) for (let xx = x - 1; xx <= e; xx++) if (buf.inside(xx, yy)) eye[yy * buf.w + xx] = 1;
            x = e;
          }
        }
    } else {
      // mata: warna rambut tergelap di pita mata
      for (let y = y0; y < y0 + 10; y++)
        for (let x = fx0 + 1; x < fx1; x++) if (luminance(buf.get(x, y)) < mainLum * 0.75) eye[y * buf.w + x] = 1;
    }
  }
  // helai gelap di dalam massa rambut ikut rambut (outline tepi tidak)
  for (let pass = 0; pass < (loose ? 5 : 3); pass++) {
    const add: number[] = [];
    for (let i = 0; i < hair.length; i++) {
      if (hair[i] || eye[i] || !buf.data[i] || skinPx[i]) continue;
      const x = i % buf.w, y = (i / buf.w) | 0;
      // garis outline di dalam rambut (dikelilingi piksel) = garis helai; outline tepi tetap
      const line = dist(buf.data[i]!, OUTLINE_DARK) < 18;
      if (line && !(loose && N4(x, y).every(([nx, ny]) => buf.opaque(nx, ny)))) continue;
      let n = 0;
      for (const [nx, ny] of N4(i % buf.w, (i / buf.w) | 0)) if (buf.inside(nx, ny) && hair[ny * buf.w + nx]) n++;
      // helai marun/garis: cukup 2 tetangga rambut; warna lain (titik kulit di sela poni) butuh 3 agar tidak merembet ke pakaian
      if (loose && (line || maroon(buf.data[i]!)) ? n >= 2 : n >= (loose ? 3 : pass ? 2 : 3)) add.push(i);
    }
    for (const i of add) hair[i] = 1;
  }
  for (let i = 0; i < hair.length; i++) if (eye[i]) hair[i] = 0;
  const avg = (cs: RGBA[]) => (cs.length ? cs.reduce((s, c) => s + luminance(c), 0) / cs.length : 0.5);
  const hairList: RGBA[] = [];
  hair.forEach((v, i) => v && hairList.push(buf.data[i]!));
  // warna pakaian dominan: badan bawah kepala, selain rambut/kulit/outline
  const cloth = new Map<RGBA, number>();
  for (let y = Math.round(top + H * 0.55); y < top + H * 0.9; y++)
    for (let x = 0; x < buf.w; x++) {
      const c = buf.get(x, y);
      if (!buf.opaque(x, y) || hair[y * buf.w + x] || skinPx[y * buf.w + x] || dist(c, OUTLINE_DARK) < 30) continue;
      cloth.set(c, (cloth.get(c) ?? 0) + 1);
    }
  const clothTop = [...cloth].sort((a, b) => b[1] - a[1])[0]?.[0] ?? OUTLINE_DARK;
  return { top, bottom, hair, skin: skinPx, blush, hairMid: avg(hairList), skinMid: avg([...skin]), cloth: clothTop };
}

function info(id: string): Info | null {
  const hit = infoCache.get(id);
  if (hit) return hit;
  const b = getOverride(id);
  if (!b) return null;
  const i = analyze(b, id.includes('/base/'));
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

// pose base per animasi (sheet karakter pemilik); sisanya tampak depan
const POSE: Partial<Record<AnimationId, string>> = { walk: 'side-right', wave: 'wave', celebrate: 'wave', sad: 'front-alt', rap: 'think' };

/** Id PNG yang dipakai untuk penampilan + outfit ini. Outfit katalog → sprite dengan warna pakaian terdekat. */
export function pickSprite(look: PngLook, outfit: OutfitSprite | null, anim: AnimationId = 'idle'): string | null {
  const g = look.feminine ? 'girl' : 'boy';
  const base = `${g}/base/${g}-base-front`;
  if (!outfit) {
    const pose = `${g}/base/${g}-base-${POSE[anim] ?? 'front'}`;
    return getOverride(pose) ? pose : getOverride(base) ? base : null;
  }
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
      else if (inf.skin[i]) out.data[i] = shade(skinT, luminance(c) - inf.skinMid);
      else if (inf.blush[i]) out.data[i] = mix(shade(skinT, luminance(c) - inf.skinMid), c, 0.45);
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
  const id = pickSprite(look, outfit, anim);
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
