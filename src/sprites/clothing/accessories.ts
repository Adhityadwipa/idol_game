// 25 aksesori, masing-masing digambar di lapisan & anchor yang sesuai.
import type { Pose, Pt } from '../body/anchors';
import { headOrigin } from '../body/head';
import type { Garment } from './garment';

export type AccLayer = 'head' | 'face' | 'ear' | 'neck' | 'torso' | 'arm' | 'leg';

interface Ctx {
  pose: Pose;
  side?: 'L' | 'R';
}

export interface AccessoryDef {
  layer: AccLayer;
  paint: (g: Garment, c: Ctx) => void;
}

const lerp = (a: Pt, b: Pt, t: number): Pt => [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t)];
const H = (c: Ctx) => headOrigin(c.pose.anchors.head);
const T = (c: Ctx) => c.pose.anchors.torso;

export const ACCESSORIES: Record<string, AccessoryDef> = {
  beret: {
    layer: 'head',
    paint: (g, c) => {
      const [ox, oy] = H(c);
      g.rect(ox, oy - 1, ox + 14, oy, 'p');
      g.rect(ox + 2, oy - 2, ox + 13, oy - 2, 'p');
      g.set(ox + 7, oy - 3, 'q');
    },
  },
  'bucket-hat': {
    layer: 'head',
    paint: (g, c) => {
      const [ox, oy] = H(c);
      g.rect(ox + 1, oy - 2, ox + 12, oy + 1, 'p');
      g.rect(ox - 1, oy + 2, ox + 14, oy + 2, 'q');
    },
  },
  cap: {
    layer: 'head',
    paint: (g, c) => {
      const [ox, oy] = H(c);
      g.rect(ox, oy - 2, ox + 13, oy + 1, 'p');
      g.rect(ox + 1, oy - 3, ox + 12, oy - 3, 'p');
      g.rect(ox + 6, oy + 2, ox + 16, oy + 2, 'q');
      g.set(ox + 6, oy - 1, 's');
    },
  },
  tiara: {
    layer: 'head',
    paint: (g, c) => {
      const [ox, oy] = H(c);
      g.rect(ox + 2, oy - 1, ox + 11, oy - 1, 'a');
      for (const x of [ox + 4, ox + 7, ox + 9]) g.set(x, oy - 2, 'a');
      g.set(ox + 6, oy - 2, 'w');
      g.set(ox + 6, oy - 3, 'a');
    },
  },
  'hair-ribbon': {
    layer: 'head',
    paint: (g, c) => {
      const [ox, oy] = H(c);
      const x = ox + 11;
      g.set(x, oy - 1, 'p');
      g.set(x + 2, oy - 1, 'p');
      g.rect(x, oy, x + 2, oy, 'p');
      g.set(x + 1, oy, 'q');
      g.set(x, oy + 1, 'p');
      g.set(x + 2, oy + 1, 'p');
    },
  },
  'hairpin-set': {
    layer: 'head',
    paint: (g, c) => {
      const [ox, oy] = H(c);
      g.rect(ox + 1, oy + 2, ox + 4, oy + 2, 'a');
      g.rect(ox + 2, oy + 3, ox + 5, oy + 3, 's');
    },
  },
  headphones: {
    layer: 'head',
    paint: (g, c) => {
      const [ox, oy] = H(c);
      g.rect(ox, oy - 2, ox + 13, oy - 2, 'd');
      g.rect(ox - 2, oy + 4, ox - 1, oy + 8, 'p');
      g.rect(ox + 14, oy + 4, ox + 15, oy + 8, 'p');
      g.set(ox - 1, oy - 1, 'd');
      g.set(ox + 14, oy - 1, 'd');
    },
  },
  bandana: {
    layer: 'head',
    paint: (g, c) => {
      const [ox, oy] = H(c);
      g.rect(ox - 1, oy + 2, ox + 14, oy + 3, 'p');
      for (let x = ox; x <= ox + 13; x += 3) g.set(x, oy + 2, 'w');
      g.set(ox + 15, oy + 3, 'p');
      g.set(ox + 15, oy + 4, 'q');
    },
  },
  sunglasses: {
    layer: 'face',
    paint: (g, c) => {
      const [ox, oy] = H(c);
      const s = c.pose.facing === 'side' ? 1 : 0;
      g.rect(ox + 1 + s, oy + 5, ox + 5 + s, oy + 8, 'd');
      g.rect(ox + 8 + s, oy + 5, ox + 12 + s, oy + 8, 'd');
      g.rect(ox + 6 + s, oy + 5, ox + 7 + s, oy + 5, 'd');
      g.set(ox + 2 + s, oy + 5, 'w');
      g.set(ox + 9 + s, oy + 5, 'w');
    },
  },
  'mask-chain': {
    layer: 'face',
    paint: (g, c) => {
      const [ox, oy] = H(c);
      for (let i = 0; i < 4; i++) {
        g.set(ox - 1 + Math.floor(i / 2), oy + 7 + i * 2, 'a');
        g.set(ox + 14 - Math.floor(i / 2), oy + 7 + i * 2, 'a');
      }
    },
  },
  earcuffs: {
    layer: 'ear',
    paint: (g, c) => {
      const [ox, oy] = H(c);
      g.set(ox - 1, oy + 4, 'a');
      g.set(ox + 14, oy + 4, 'a');
      g.set(ox + 14, oy + 7, 'a');
    },
  },
  'statement-earrings': {
    layer: 'ear',
    paint: (g, c) => {
      const [ox, oy] = H(c);
      for (const x of [ox - 1, ox + 14]) {
        g.set(x, oy + 8, 'a');
        g.set(x, oy + 9, 'p');
        g.set(x, oy + 10, 'a');
      }
    },
  },
  choker: {
    layer: 'neck',
    paint: (g, c) => {
      const [cx, tt] = T(c);
      g.set(cx - 1, tt - 1, 'd');
      g.set(cx, tt - 1, 'a');
    },
  },
  'layered-necklaces': {
    layer: 'neck',
    paint: (g, c) => {
      const [cx, tt] = T(c);
      for (const [x, y] of [[-2, 1], [-1, 2], [0, 2], [1, 1], [-3, 1], [-2, 3], [-1, 4], [0, 4], [1, 3], [2, 1]] as const) g.set(cx + x, tt + y, 'a');
    },
  },
  scarf: {
    layer: 'neck',
    paint: (g, c) => {
      const [cx, tt] = T(c);
      g.rect(cx - 3, tt - 1, cx + 2, tt, 'p');
      g.rect(cx + 1, tt + 1, cx + 2, tt + 4, 'p');
      g.set(cx + 1, tt + 5, 'q');
      g.set(cx + 2, tt + 5, 'q');
    },
  },
  'bow-tie': {
    layer: 'neck',
    paint: (g, c) => {
      const [cx, tt] = T(c);
      g.rect(cx - 2, tt, cx + 1, tt, 'p');
      g.set(cx - 2, tt + 1, 'p');
      g.set(cx + 1, tt + 1, 'p');
      g.set(cx - 1, tt, 'q');
      g.set(cx, tt, 'q');
    },
  },
  brooch: {
    layer: 'neck',
    paint: (g, c) => {
      const [cx, tt] = T(c);
      g.set(cx - 3, tt + 2, 'a');
      g.set(cx - 2, tt + 2, 'w');
      g.set(cx - 3, tt + 3, 'a');
    },
  },
  'crossbody-bag': {
    layer: 'torso',
    paint: (g, c) => {
      const [cx, tt] = T(c);
      const hy = c.pose.anchors.hips[1];
      g.line(cx - 3, tt, cx + 3, hy - 1, 1, 'd');
      g.rect(cx + 3, hy - 1, cx + 5, hy + 1, 'p');
      g.set(cx + 4, hy - 1, 'a');
    },
  },
  'harness-belt': {
    layer: 'torso',
    paint: (g, c) => {
      const [cx, tt] = T(c);
      const hy = c.pose.anchors.hips[1];
      g.rect(cx - 4, hy - 2, cx + 3, hy - 2, 'd');
      g.line(cx - 3, tt, cx - 3, hy - 2, 1, 'd');
      g.line(cx + 2, tt, cx + 2, hy - 2, 1, 'd');
      g.set(cx - 1, hy - 2, 'a');
    },
  },
  'belt-chain': {
    layer: 'torso',
    paint: (g, c) => {
      const [cx] = T(c);
      const hy = c.pose.anchors.hips[1];
      for (let x = cx - 4; x <= cx + 3; x += 2) g.set(x, hy, 'a');
      g.set(cx + 3, hy + 1, 'a');
      g.set(cx + 2, hy + 2, 'a');
    },
  },
  'arm-warmers': {
    layer: 'arm',
    paint: (g, c) => {
      const el = c.side === 'L' ? c.pose.elbowL : c.pose.elbowR;
      const hand = c.side === 'L' ? c.pose.anchors.handL : c.pose.anchors.handR;
      const w = lerp(el, hand, 0.8);
      g.line(...el, ...w, 2, 'p');
      g.set(el[0], el[1], 'q');
    },
  },
  gloves: {
    layer: 'arm',
    paint: (g, c) => {
      const hand = c.side === 'L' ? c.pose.anchors.handL : c.pose.anchors.handR;
      g.rect(hand[0], hand[1], hand[0] + 1, hand[1] + 1, 'd');
    },
  },
  'wrist-cuffs': {
    layer: 'arm',
    paint: (g, c) => {
      const el = c.side === 'L' ? c.pose.elbowL : c.pose.elbowR;
      const hand = c.side === 'L' ? c.pose.anchors.handL : c.pose.anchors.handR;
      const w = lerp(el, hand, 0.75);
      g.line(...w, w[0], w[1], 2, 'a');
    },
  },
  'garter-strap': {
    layer: 'leg',
    paint: (g, c) => {
      const hip = c.side === 'L' ? c.pose.hipL : c.pose.hipR;
      const knee = c.side === 'L' ? c.pose.kneeL : c.pose.kneeR;
      const p = lerp(hip, knee, 0.7);
      g.rect(p[0] - 1, p[1], p[0] + 1, p[1], 'd');
      g.set(p[0], p[1] - 1, 'd');
    },
  },
  'leg-warmers': {
    layer: 'leg',
    paint: (g, c) => {
      const knee = c.side === 'L' ? c.pose.kneeL : c.pose.kneeR;
      const foot = c.side === 'L' ? c.pose.anchors.footL : c.pose.anchors.footR;
      const top = lerp(knee, foot, 0.25);
      g.line(top[0], top[1], foot[0], foot[1] - 1, 4, 'p');
      for (let y = top[1]; y < foot[1]; y += 2) g.mark(foot[0], y, 'q');
    },
  },
};

export const ACCESSORY_IDS = Object.keys(ACCESSORIES);
