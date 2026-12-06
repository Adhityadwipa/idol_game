// 30 bawahan: celana/short mengikuti segmen kaki; rok digambar dari pinggang.
import type { Pose, Pt } from '../body/anchors';
import type { Garment } from './garment';

export type BottomKind = 'pants' | 'shorts' | 'skirt';

export interface BottomDef {
  kind: BottomKind;
  /** pants: 'ankle' | 'calf'; shorts: proporsi paha→lutut (0–1.4); skirt: baris di bawah pinggul */
  length: number | 'ankle' | 'calf';
  width?: 3 | 4 | 5;
  flare?: number; // tambahan lebar di bawah lutut / tepi rok
  material?: string; // memaksa material (mis. jeans = denim)
  details?: ('pockets' | 'rips' | 'stripe' | 'pleats' | 'belt' | 'split' | 'bib' | 'tights' | 'ruffle' | 'cuff' | 'tulle' | 'drawstring')[];
}

export const BOTTOMS: Record<string, BottomDef> = {
  'a-line-skirt': { kind: 'skirt', length: 5, flare: 2 },
  'baggy-trousers': { kind: 'pants', length: 'ankle', width: 5 },
  'bermuda-shorts': { kind: 'shorts', length: 1.1, width: 4 },
  'biker-shorts': { kind: 'shorts', length: 0.9, width: 3 },
  'bootcut-pants': { kind: 'pants', length: 'ankle', width: 3, flare: 1 },
  'cargo-pants': { kind: 'pants', length: 'ankle', width: 4, details: ['pockets'] },
  'cargo-shorts': { kind: 'shorts', length: 1, width: 4, details: ['pockets'] },
  culottes: { kind: 'pants', length: 'calf', width: 5 },
  'flare-pants': { kind: 'pants', length: 'ankle', width: 3, flare: 2 },
  'hot-pants': { kind: 'shorts', length: 0.3, width: 3 },
  'jogger-pants': { kind: 'pants', length: 'ankle', width: 4, details: ['cuff', 'drawstring'] },
  'leather-pants': { kind: 'pants', length: 'ankle', width: 3, material: 'leather' },
  'mermaid-skirt': { kind: 'skirt', length: 7, flare: -1, details: ['ruffle'] },
  'midi-slip-skirt': { kind: 'skirt', length: 6, flare: 1, material: 'satin' },
  'mini-dress-layer': { kind: 'skirt', length: 3, flare: 2, details: ['ruffle'] },
  'overall-pants': { kind: 'pants', length: 'ankle', width: 4, details: ['bib'] },
  'parachute-pants': { kind: 'pants', length: 'ankle', width: 5, details: ['drawstring', 'pockets'] },
  'pleated-mini-skirt': { kind: 'skirt', length: 3, flare: 2, material: 'pleated' },
  'pleated-trousers': { kind: 'pants', length: 'ankle', width: 4, details: ['pleats'] },
  'ripped-jeans': { kind: 'pants', length: 'ankle', width: 3, material: 'denim', details: ['rips'] },
  'shorts-and-tights': { kind: 'shorts', length: 0.5, width: 3, details: ['tights'] },
  skort: { kind: 'skirt', length: 3, flare: 1 },
  'split-hem-pants': { kind: 'pants', length: 'ankle', width: 4, details: ['split'] },
  'straight-jeans': { kind: 'pants', length: 'ankle', width: 4, material: 'denim' },
  'suit-trousers': { kind: 'pants', length: 'ankle', width: 3, details: ['pleats', 'belt'] },
  'tennis-skirt': { kind: 'skirt', length: 3, flare: 2, material: 'pleated', details: ['stripe'] },
  'track-pants': { kind: 'pants', length: 'ankle', width: 4, details: ['stripe'] },
  'tulle-skirt': { kind: 'skirt', length: 5, flare: 3, material: 'organza', details: ['tulle'] },
  'wide-jeans': { kind: 'pants', length: 'ankle', width: 5, material: 'denim' },
  'wide-slacks': { kind: 'pants', length: 'ankle', width: 5, details: ['belt'] },
  'tiered-skirt': { kind: 'skirt', length: 5, flare: 2, details: ['ruffle'] },
  'pencil-skirt': { kind: 'skirt', length: 5, flare: -1, details: ['split'] },
  'bubble-skirt': { kind: 'skirt', length: 3, flare: 3 },
  'denim-mini-skirt': { kind: 'skirt', length: 3, flare: 1, material: 'denim', details: ['pockets'] },
  'plaid-skirt': { kind: 'skirt', length: 4, flare: 2, material: 'pleated', details: ['belt'] },
  'slim-chinos': { kind: 'pants', length: 'ankle', width: 3, details: ['pockets'] },
  'carpenter-pants': { kind: 'pants', length: 'ankle', width: 4, material: 'denim', details: ['pockets', 'stripe'] },
  'tapered-slacks': { kind: 'pants', length: 'ankle', width: 3, details: ['pleats'] },
  'sweatpants': { kind: 'pants', length: 'ankle', width: 4, details: ['drawstring', 'cuff'] },
  'denim-shorts': { kind: 'shorts', length: 0.8, width: 4, material: 'denim', details: ['rips'] },
  'wide-cargo-pants': { kind: 'pants', length: 'ankle', width: 5, details: ['pockets', 'belt'] },
  'cropped-trousers': { kind: 'pants', length: 'calf', width: 4, details: ['pleats'] },
};

const lerp = (a: Pt, b: Pt, t: number): Pt => [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t)];

/** Kaki celana/short di satu kaki. */
export function paintBottomLeg(g: Garment, pose: Pose, def: BottomDef, side: 'L' | 'R'): void {
  if (def.kind === 'skirt') {
    if (def.details?.includes('tights')) paintTights(g, pose, side);
    return;
  }
  const hip = side === 'L' ? pose.hipL : pose.hipR;
  const knee = side === 'L' ? pose.kneeL : pose.kneeR;
  const foot = side === 'L' ? pose.anchors.footL : pose.anchors.footR;
  const w = def.width ?? 3;
  // geser kuas lebar ke arah luar agar dua kaki tidak menyatu
  const out = side === 'L' ? -1 : 1;
  const shift = w >= 4 ? out * Math.floor((w - 3) / 2 + 0.5) : 0;
  const sh = (p: Pt): Pt => [p[0] + shift, p[1]];
  if (def.kind === 'shorts') {
    const t = typeof def.length === 'number' ? def.length : 1;
    const end = t <= 1 ? lerp(hip, knee, t) : lerp(knee, foot, t - 1);
    g.line(...sh(hip), ...sh(t <= 1 ? end : knee), w, 'p');
    if (t > 1) g.line(...sh(knee), ...sh(end), w, 'p');
    if (def.details?.includes('pockets')) g.mark(end[0] + shift, end[1] - 1, 'q');
    if (def.details?.includes('tights')) paintTights(g, pose, side, end);
    return;
  }
  const ankle: Pt = def.length === 'calf' ? lerp(knee, foot, 0.6) : [foot[0], foot[1] - 1];
  g.line(...sh(hip), ...sh(knee), w, 'p');
  g.line(...sh(knee), ...sh(ankle), w, 'p');
  const flare = def.flare ?? 0;
  if (flare > 0) {
    const low = lerp(knee, ankle, 0.5);
    g.line(...sh(low), ...sh(ankle), w + flare, 'p');
  }
  const d = new Set(def.details ?? []);
  if (d.has('pockets')) {
    const p = lerp(hip, knee, 0.8);
    g.mark(p[0] + out * 2 + shift, p[1], 'q');
    g.mark(p[0] + out * 2 + shift, p[1] + 1, 'q');
  }
  if (d.has('stripe')) g.line(hip[0] + out * Math.floor(w / 2) + shift, hip[1] + 1, ankle[0] + out * Math.floor(w / 2) + shift, ankle[1], 1, 'w');
  if (d.has('rips')) {
    g.mark(knee[0], knee[1], 'k');
    g.mark(knee[0] + 1, knee[1], 'k');
    const p = lerp(hip, knee, 0.4);
    g.mark(p[0], p[1], 'k');
  }
  if (d.has('pleats')) g.line(hip[0] + shift, hip[1] + 1, ankle[0] + shift, ankle[1] - 1, 1, 'q');
  if (d.has('cuff')) g.line(ankle[0] - 1 + shift, ankle[1], ankle[0] + 1 + shift, ankle[1], 1, 's');
  if (d.has('split')) g.mark(ankle[0] + out + shift, ankle[1], 'k');
}

function paintTights(g: Garment, pose: Pose, side: 'L' | 'R', from?: Pt): void {
  const hip = from ?? (side === 'L' ? pose.hipL : pose.hipR);
  const knee = side === 'L' ? pose.kneeL : pose.kneeR;
  const foot = side === 'L' ? pose.anchors.footL : pose.anchors.footR;
  if (hip[1] < knee[1]) g.line(...hip, ...knee, 3, 'd');
  g.line(...knee, foot[0], foot[1] - 1, 3, 'd');
}

/** Pinggang (semua jenis) + rok. Digambar di grup pinggul, di atas kaki. */
export function paintBottomHips(g: Garment, pose: Pose, def: BottomDef): void {
  const [cx, hipY] = pose.anchors.hips;
  const x0 = cx - 3;
  const x1 = cx + 2;
  g.rect(x0, hipY - 1, x1, hipY, 'p');
  const d = new Set(def.details ?? []);
  if (d.has('belt')) {
    g.rect(x0 - 1, hipY - 1, x1 + 1, hipY - 1, 'd');
    g.set(cx - 1, hipY - 1, 'a');
  }
  if (d.has('drawstring')) {
    g.set(cx - 1, hipY, 'w');
    g.set(cx, hipY + 1, 'w');
  }
  if (def.kind !== 'skirt') return;
  const len = typeof def.length === 'number' ? def.length : 6;
  const flare = def.flare ?? 1;
  for (let i = 0; i <= len; i++) {
    const y = hipY - 1 + i;
    // mermaid: sempit lalu mekar di ujung
    const spread = flare >= 0 ? Math.round((flare * i) / Math.max(1, len)) + (i > 0 ? 1 : 0) : i >= len - 1 ? 2 : 0;
    for (let x = x0 - spread; x <= x1 + spread; x++) g.set(x, y, 'p');
  }
  const hem = hipY - 1 + len;
  if (d.has('ruffle')) for (let x = x0 - 3; x <= x1 + 3; x += 2) g.mark(x, hem, 'w');
  if (d.has('stripe')) for (let x = x0 - 3; x <= x1 + 3; x++) g.mark(x, hem - 1, 'w');
  if (d.has('tulle')) for (let x = x0 - 4; x <= x1 + 4; x += 2) g.set(x, hem + 1, 'p');
}

/** Bib overall di atas atasan. */
export function paintBottomOverTop(g: Garment, pose: Pose, def: BottomDef): void {
  if (!def.details?.includes('bib')) return;
  const [cx, tt] = pose.anchors.torso;
  const hipY = pose.anchors.hips[1];
  g.rect(cx - 2, tt + 3, cx + 1, hipY - 1, 'p');
  g.line(cx - 3, tt, cx - 2, tt + 3, 1, 'p');
  g.line(cx + 2, tt, cx + 1, tt + 3, 1, 'p');
  g.set(cx - 2, tt + 3, 'a');
  g.set(cx + 1, tt + 3, 'a');
}

export const BOTTOM_IDS = Object.keys(BOTTOMS);
