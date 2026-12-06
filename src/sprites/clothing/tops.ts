// 30 atasan, didefinisikan dengan parameter agar mengikuti semua pose secara otomatis.
import type { Pose, Pt } from '../body/anchors';
import { Garment, type TopGeom } from './garment';

export type Sleeve = 'none' | 'short' | 'elbow' | 'long' | 'off';
export type TopLength = 'crop' | 'waist' | 'hip' | 'thigh' | 'knee';
export type Neck = 'crew' | 'v' | 'turtle' | 'halter' | 'off' | 'strapless' | 'collar' | 'hood' | 'lapel';
export type TopDetail =
  | 'zip' | 'buttons' | 'pockets' | 'ribbing' | 'harness' | 'laces' | 'ruffle' | 'graphic' | 'stripes'
  | 'belt' | 'colorblock' | 'boning' | 'cuffs';

export interface TopDef {
  sleeve: Sleeve;
  sleeveW?: 2 | 3;
  length: TopLength;
  neck: Neck;
  wide?: boolean;
  open?: boolean; // jaket terbuka: kemeja dalam (sekunder) terlihat di tengah
  sleeveTone?: 's'; // lengan berwarna sekunder (kemeja di bawah rompi, varsity)
  details?: TopDetail[];
}

export const TOPS: Record<string, TopDef> = {
  'bomber-jacket': { sleeve: 'long', sleeveW: 3, length: 'hip', neck: 'crew', wide: true, details: ['zip', 'ribbing', 'cuffs'] },
  'bustier-top': { sleeve: 'none', length: 'crop', neck: 'strapless', details: ['boning'] },
  'button-shirt': { sleeve: 'long', length: 'waist', neck: 'collar', details: ['buttons'] },
  'corset-vest': { sleeve: 'long', length: 'waist', neck: 'collar', sleeveTone: 's', details: ['laces', 'boning'] },
  'crop-jacket': { sleeve: 'long', length: 'crop', neck: 'collar', open: true, details: ['cuffs'] },
  'cropped-cardigan': { sleeve: 'long', length: 'crop', neck: 'v', details: ['buttons', 'ribbing'] },
  'cropped-hoodie': { sleeve: 'long', length: 'crop', neck: 'hood', details: ['cuffs'] },
  'denim-jacket': { sleeve: 'long', length: 'hip', neck: 'collar', open: true, details: ['buttons', 'pockets'] },
  'graphic-tee': { sleeve: 'short', length: 'waist', neck: 'crew', details: ['graphic'] },
  'halter-top': { sleeve: 'none', length: 'crop', neck: 'halter' },
  'harness-shirt': { sleeve: 'short', length: 'waist', neck: 'crew', details: ['harness'] },
  hoodie: { sleeve: 'long', sleeveW: 3, length: 'hip', neck: 'hood', wide: true, details: ['pockets', 'cuffs'] },
  'knit-sweater': { sleeve: 'long', sleeveW: 3, length: 'hip', neck: 'crew', wide: true, details: ['ribbing', 'cuffs'] },
  'lace-up-top': { sleeve: 'none', length: 'waist', neck: 'v', details: ['laces'] },
  'leather-jacket': { sleeve: 'long', length: 'hip', neck: 'lapel', open: true, details: ['zip', 'belt'] },
  'long-coat': { sleeve: 'long', length: 'knee', neck: 'lapel', open: true, wide: true, details: ['buttons'] },
  'mini-blazer': { sleeve: 'long', length: 'waist', neck: 'lapel', open: true, details: ['buttons'] },
  'off-shoulder-top': { sleeve: 'off', length: 'waist', neck: 'off', details: ['ruffle'] },
  'oversized-blazer': { sleeve: 'long', sleeveW: 3, length: 'thigh', neck: 'lapel', open: true, wide: true, details: ['pockets'] },
  'puff-sleeve-blouse': { sleeve: 'short', sleeveW: 3, length: 'waist', neck: 'crew', details: ['ruffle'] },
  'ruffle-blouse': { sleeve: 'long', length: 'waist', neck: 'collar', details: ['ruffle', 'buttons'] },
  'shirt-and-vest': { sleeve: 'long', length: 'waist', neck: 'collar', sleeveTone: 's', details: ['buttons'] },
  'sleeveless-vest': { sleeve: 'none', length: 'hip', neck: 'v', details: ['buttons'] },
  'tailored-suit-jacket': { sleeve: 'long', length: 'hip', neck: 'lapel', details: ['buttons'] },
  'track-jacket': { sleeve: 'long', length: 'hip', neck: 'collar', details: ['zip', 'stripes', 'cuffs'] },
  'trench-coat': { sleeve: 'long', length: 'knee', neck: 'lapel', wide: true, details: ['belt', 'buttons'] },
  turtleneck: { sleeve: 'long', length: 'hip', neck: 'turtle', details: ['ribbing'] },
  'utility-jacket': { sleeve: 'long', length: 'hip', neck: 'collar', open: true, details: ['pockets', 'zip'] },
  'varsity-jacket': { sleeve: 'long', sleeveW: 3, length: 'hip', neck: 'crew', sleeveTone: 's', details: ['ribbing', 'cuffs', 'graphic'] },
  windbreaker: { sleeve: 'long', sleeveW: 3, length: 'hip', neck: 'hood', wide: true, details: ['zip', 'colorblock'] },
  'sailor-blouse': { sleeve: 'short', length: 'waist', neck: 'collar', details: ['stripes', 'ruffle'] },
  'tube-top': { sleeve: 'none', length: 'crop', neck: 'strapless' },
  'peplum-top': { sleeve: 'elbow', length: 'hip', neck: 'v', details: ['ruffle', 'belt'] },
  'cami-top': { sleeve: 'none', length: 'waist', neck: 'halter', details: ['laces'] },
  'tweed-jacket': { sleeve: 'long', length: 'waist', neck: 'crew', details: ['buttons', 'pockets', 'cuffs'] },
  'cropped-knit': { sleeve: 'long', sleeveW: 3, length: 'crop', neck: 'crew', details: ['ribbing'] },
  'oversized-tee': { sleeve: 'elbow', sleeveW: 3, length: 'thigh', neck: 'crew', wide: true, details: ['graphic'] },
  'mandarin-shirt': { sleeve: 'long', length: 'hip', neck: 'turtle', details: ['buttons'] },
  'military-jacket': { sleeve: 'long', length: 'hip', neck: 'collar', details: ['buttons', 'pockets', 'belt'] },
  'tank-top': { sleeve: 'none', length: 'hip', neck: 'crew' },
  'suit-vest': { sleeve: 'long', length: 'waist', neck: 'v', sleeveTone: 's', details: ['buttons', 'belt'] },
  'school-blazer': { sleeve: 'long', length: 'hip', neck: 'lapel', open: true, details: ['pockets', 'buttons'] },
  'puffer-jacket': { sleeve: 'long', sleeveW: 3, length: 'hip', neck: 'turtle', wide: true, details: ['zip', 'stripes'] },
  'flannel-shirt': { sleeve: 'long', length: 'hip', neck: 'collar', open: true, details: ['stripes', 'buttons'] },
};

/** Satu langkah dari `to` menuju `from` (agar lengan panjang berhenti sebelum tangan). */
function stepBack(from: Pt, to: Pt): Pt {
  return [to[0] - Math.sign(to[0] - from[0]), to[1] - Math.sign(to[1] - from[1])];
}

export function topBottomRow(def: TopDef, hipY: number): number {
  return { crop: hipY - 3, waist: hipY - 1, hip: hipY, thigh: hipY + 3, knee: hipY + 6 }[def.length];
}

/** Gambar torso atasan. Mengembalikan geometri untuk trim. */
export function paintTopTorso(g: Garment, pose: Pose, def: TopDef, feminine: boolean): TopGeom {
  const [ax, tt] = pose.anchors.torso;
  const hipY = pose.anchors.hips[1];
  const x0 = ax - 4 - (def.wide ? 1 : 0);
  const x1 = ax + 3 + (def.wide ? 1 : 0);
  const cx = ax - 1;
  const bottom = topBottomRow(def, hipY);
  for (let y = tt; y <= bottom; y++) {
    // pinggang ramping untuk siluet feminin; mantel melebar di bawah pinggul
    const waist = feminine && !def.wide && y >= hipY - 3 && y <= hipY - 1 && y > tt + 2 ? 1 : 0;
    const flare = y > hipY ? Math.min(2, Math.floor((y - hipY) / 2)) : 0;
    // bahu lebih lebar untuk siluet maskulin
    const broad = !feminine && y <= tt + 2 ? 1 : 0;
    for (let x = x0 + waist - flare - broad; x <= x1 - waist + flare + broad; x++) g.set(x, y, 'p');
  }
  // garis leher
  const skin = (x: number, y: number) => g.set(x, y, 'k');
  switch (def.neck) {
    case 'crew':
    case 'hood':
    case 'collar':
      skin(cx, tt);
      skin(cx + 1, tt);
      break;
    case 'v':
    case 'lapel':
      for (let x = cx - 1; x <= cx + 2; x++) skin(x, tt);
      skin(cx, tt + 1);
      skin(cx + 1, tt + 1);
      break;
    case 'turtle':
      g.rect(cx - 1, tt - 1, cx + 2, tt - 1, 'p');
      break;
    case 'halter':
      for (let y = tt; y <= tt + 1; y++) {
        for (let x = x0; x < cx - 1; x++) skin(x, y);
        for (let x = cx + 3; x <= x1; x++) skin(x, y);
      }
      break;
    case 'off':
    case 'strapless':
      for (let y = tt; y <= tt + 1; y++) for (let x = x0; x <= x1; x++) skin(x, y);
      if (def.neck === 'off') for (let x = x0 - 1; x <= x1 + 1; x++) g.set(x, tt + 2, 'w');
      break;
  }
  // jaket terbuka: kemeja dalam di tengah
  if (def.open) {
    for (let y = tt + (def.neck === 'lapel' ? 2 : 1); y <= Math.min(bottom, hipY); y++) {
      g.set(cx, y, 's');
      g.set(cx + 1, y, 's');
    }
    if (def.neck === 'lapel') {
      g.set(cx - 1, tt + 1, 'q');
      g.set(cx + 2, tt + 1, 'q');
      g.set(cx - 1, tt + 2, 'q');
      g.set(cx + 2, tt + 2, 'q');
    }
  }
  if (def.neck === 'collar') {
    g.set(cx - 1, tt, 'w');
    g.set(cx + 2, tt, 'w');
    g.set(cx - 1, tt + 1, 'w');
    g.set(cx + 2, tt + 1, 'w');
  }
  if (def.neck === 'hood') {
    g.rect(x0, tt - 1, cx - 1, tt - 1, 'q');
    g.rect(cx + 2, tt - 1, x1, tt - 1, 'q');
    g.set(cx, tt + 1, 'w');
    g.set(cx + 1, tt + 2, 'w');
  }
  const d = new Set(def.details ?? []);
  const mid = Math.min(bottom, hipY) - 1;
  if (d.has('zip') && !def.open) for (let y = tt + 1; y <= Math.min(bottom, hipY + 1); y++) g.mark(cx + 1, y, 'q');
  if (d.has('buttons') && !def.open) for (let y = tt + 2; y <= bottom - 1; y += 2) g.mark(cx, y, 'w');
  if (d.has('buttons') && def.open) for (let y = tt + 3; y <= bottom - 1; y += 2) g.mark(cx - 1, y, 'a');
  if (d.has('pockets')) {
    g.mark(x0 + 1, mid, 'q');
    g.mark(x0 + 2, mid, 'q');
    g.mark(x1 - 2, mid, 'q');
    g.mark(x1 - 1, mid, 'q');
  }
  if (d.has('ribbing')) for (let x = x0; x <= x1; x++) g.mark(x, bottom, 's');
  if (d.has('harness')) {
    for (let y = tt; y <= bottom; y++) {
      g.mark(x0 + 1, y, 'd');
      g.mark(x1 - 1, y, 'd');
    }
    for (let x = x0 + 1; x <= x1 - 1; x++) g.mark(x, tt + 3, 'd');
    g.mark(cx, tt + 3, 'a');
  }
  if (d.has('laces')) for (let y = tt + 1; y <= bottom - 1; y++) g.mark(y % 2 ? cx : cx + 1, y, 'w');
  if (d.has('boning')) for (let x = x0 + 1; x <= x1; x += 2) for (let y = tt + 2; y <= bottom; y++) g.mark(x, y, 'q');
  if (d.has('ruffle')) for (let x = x0; x <= x1; x += 2) g.mark(x, bottom, 'w');
  if (d.has('graphic')) {
    g.mark(cx - 1, tt + 2, 's');
    g.mark(cx, tt + 2, 'w');
    g.mark(cx + 1, tt + 3, 's');
    g.mark(cx, tt + 3, 'w');
  }
  if (d.has('belt')) for (let x = x0; x <= x1; x++) g.mark(x, hipY - 1, 'd');
  if (d.has('belt')) g.mark(cx, hipY - 1, 'a');
  if (d.has('colorblock')) for (let x = x0; x <= x1; x++) for (let y = tt + 2; y <= tt + 3; y++) g.mark(x, y, 's');

  return {
    x0,
    x1,
    top: tt,
    bottom,
    cx,
    sleeveEnds: [],
    shoulders: [
      [x0, tt],
      [x1 - 1, tt],
    ],
  };
}

/** Gambar satu lengan baju mengikuti segmen lengan pose. */
export function paintSleeve(g: Garment, pose: Pose, def: TopDef, side: 'L' | 'R', geom: TopGeom): void {
  if (def.sleeve === 'none') return;
  const sh = side === 'L' ? pose.shoulderL : pose.shoulderR;
  const el = side === 'L' ? pose.elbowL : pose.elbowR;
  const hand = side === 'L' ? pose.anchors.handL : pose.anchors.handR;
  const w = def.sleeveW ?? 2;
  const tone = def.sleeveTone ?? 'p';
  // kuas 2px menutup x..x+1; kuas 3px menutup x-1..x+1 → geser agar tetap menempel badan
  const off = w === 3 ? (side === 'L' ? 0 : 1) : 0;
  const L = (a: Pt, b: Pt) => g.line(a[0] + off, a[1] + off * 0, b[0] + off, b[1], w, tone);
  let end: Pt = el;
  switch (def.sleeve) {
    case 'short':
      L(sh, [Math.round((sh[0] + el[0]) / 2), Math.round((sh[1] + el[1]) / 2)]);
      end = [Math.round((sh[0] + el[0]) / 2), Math.round((sh[1] + el[1]) / 2)];
      break;
    case 'elbow':
      L(sh, el);
      break;
    case 'long': {
      L(sh, el);
      const wrist = stepBack(el, hand);
      L(el, wrist);
      end = wrist;
      if (def.details?.includes('cuffs')) g.line(wrist[0] + off, wrist[1], wrist[0] + off, wrist[1], w, 's');
      if (def.details?.includes('stripes')) {
        g.line(sh[0] + off, sh[1] + 1, el[0] + off, el[1], 1, 'w');
      }
      break;
    }
    case 'off': {
      const m: Pt = [Math.round((sh[0] + el[0]) / 2), Math.round((sh[1] + el[1]) / 2) + 1];
      const wrist = stepBack(el, hand);
      L(m, el);
      L(el, wrist);
      end = wrist;
      break;
    }
  }
  geom.sleeveEnds.push(end);
}

export const TOP_IDS = Object.keys(TOPS);
