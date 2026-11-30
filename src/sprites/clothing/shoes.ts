// 15 sepatu: blok kaki di pergelangan + batang sepatu bot di tulang kering.
import type { Pose } from '../body/anchors';
import type { Garment } from './garment';

export interface ShoeDef {
  shaft: number; // tinggi batang (0 = sepatu rendah)
  chunky?: boolean;
  sole: 'w' | 'd' | 'p' | 'a';
  platform?: boolean;
  strap?: boolean;
  toe?: 'w' | 'a'; // warna ujung
  laces?: boolean;
  slim?: boolean;
}

export const SHOES: Record<string, ShoeDef> = {
  'ankle-heels': { shaft: 1, sole: 'd', slim: true },
  'ballet-flats': { shaft: 0, sole: 'p', slim: true, toe: 'w' },
  'chelsea-boots': { shaft: 2, sole: 'd' },
  'chunky-sneakers': { shaft: 0, sole: 'w', chunky: true, laces: true },
  'combat-boots': { shaft: 3, sole: 'd', chunky: true, laces: true },
  'cowboy-boots': { shaft: 3, sole: 'd', toe: 'a' },
  'dance-sneakers': { shaft: 0, sole: 'w', laces: true },
  'derby-shoes': { shaft: 0, sole: 'd', laces: true },
  'high-top-sneakers': { shaft: 2, sole: 'w', laces: true },
  'knee-high-boots': { shaft: 6, sole: 'd', slim: true },
  loafers: { shaft: 0, sole: 'd', toe: 'a' },
  'mary-janes': { shaft: 0, sole: 'd', strap: true },
  'mule-heels': { shaft: 0, sole: 'd', slim: true, toe: 'w' },
  'platform-boots': { shaft: 3, sole: 'd', platform: true, chunky: true },
  'running-shoes': { shaft: 0, sole: 'w', toe: 'w' },
};

export function paintShoe(g: Garment, pose: Pose, def: ShoeDef, side: 'L' | 'R'): void {
  const foot = side === 'L' ? pose.anchors.footL : pose.anchors.footR;
  const knee = side === 'L' ? pose.kneeL : pose.kneeR;
  const sideView = pose.facing === 'side';
  const out = sideView ? 1 : side === 'L' ? -1 : 1;
  const [fx, fy] = foot;
  const w = def.chunky ? 4 : 3;
  // batang sepatu bot
  if (def.shaft > 0) {
    const top = Math.max(knee[1], fy - def.shaft);
    for (let y = top; y < fy; y++) g.rect(fx - 1, y, fx + 1 + (def.chunky ? (out > 0 ? 1 : 0) : 0) - (def.chunky && out < 0 ? 0 : 0), y, 'p');
    if (def.laces) for (let y = top; y < fy; y += 2) g.set(fx, y, 'w');
  }
  // blok kaki: 2 baris, ujung menonjol ke luar
  const xa = Math.min(fx - 1, fx - 1 + (out < 0 ? -1 : 0) - (w > 3 && out < 0 ? 1 : 0));
  const xb = Math.max(fx + 1, fx + 1 + (out > 0 ? 1 : 0) + (w > 3 && out > 0 ? 1 : 0));
  g.rect(def.slim ? xa + (out < 0 ? 1 : 0) : xa, fy, def.slim ? xb - (out > 0 ? 1 : 0) : xb, fy, 'p');
  g.rect(xa, fy + 1, xb, fy + 1, def.sole === 'p' ? 'p' : def.sole);
  if (def.platform) g.rect(xa, fy + 2, xb, fy + 2, 'd');
  if (def.toe) g.set(out > 0 ? xb : xa, fy, def.toe);
  if (def.strap) g.set(fx, fy, 'd');
  if (def.laces && def.shaft === 0) g.set(fx, fy, 'w');
}

export const SHOE_IDS = Object.keys(SHOES);
