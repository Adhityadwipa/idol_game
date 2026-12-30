// Komposisi karakter paper-doll 24×32 (VISUAL_SPEC §3.2): tubuh per bagian, pakaian
// mengikuti tabel anchor tiap frame, outline otomatis per kelompok bagian.
import { drawHeadAccessories } from './headwear';
import { ANIMATIONS, buildPose, type AnimationId, type Pose, type Pt } from './body/anchors';
import { drawBrows, drawFace, drawHead, EYE_COLORS, headOrigin, SKIN_TONES } from './body/head';
import { PixelBuffer, Tag } from './buffer';
import { ACCESSORIES, type AccLayer } from './clothing/accessories';
import { BOTTOMS, paintBottomHips, paintBottomLeg, paintBottomOverTop } from './clothing/bottoms';
import { applySleeveTrim, applyTrim, Garment, type GarmentStyle, type TopGeom } from './clothing/garment';
import { paintShoe, SHOES } from './clothing/shoes';
import { paintSleeve, paintTopTorso, TOPS } from './clothing/tops';
import { darken, hashString, hexToRgba, lighten, luminance, mix, OUTLINE_DARK, parseHairColor, type RGBA } from './color';
import { hairTemplates } from './hair';
import { browStyleFrom, drawMakeup, type MakeupLayer } from './makeup';
import { rasterizeTemplate } from './template';
import type { OutfitSprite } from '@/data/schemas';
import { pngCharacter } from './pngChar';
import { withAddons, type AddonLook } from './atelier';

/** Baris puncak kepala di grid template rambut. */
const HEAD_TOP = 3;
export const FRAME_W = 24;
export const FRAME_H = 32;

export interface Appearance {
  skin: number; // 0–7
  height: 0 | 1 | 2;
  eyeShape: string;
  eyeColor: number; // indeks EYE_COLORS
  hairStyle: string;
  /** '#RRGGBB', dua tone '#atas/#bawah', atau dengan teknik '#a/#b@money' (lihat parseHairColor). */
  hairColor: string;
  /** Warna rambut asli selama rambut hukuman, supaya baju bawaannya tidak ikut berganti. */
  baseHair?: string;
  feminine: boolean;
  makeup?: MakeupLayer[];
  /** Hiasan atelier (data/atelier.json). */
  headAddon?: AddonLook;
  backAddon?: AddonLook;
}

export interface RenderOptions {
  injured?: boolean;
  /** Override sprite pakaian dari artist (layer 24×32 per frame). */
  overrideLayer?: (piece: 'top' | 'bottom' | 'shoes' | 'accessory', id: string, anim: AnimationId, frame: number) => PixelBuffer | null;
}

export const DEFAULT_OUTFIT: OutfitSprite = {
  top: 'graphic-tee',
  bottom: 'jogger-pants',
  shoes: 'dance-sneakers',
  accessory: 'none',
  primary: '#F4EEFF',
  secondary: '#4B3A6B',
  material: 'jersey',
  motif: 'minimal',
  motif_render: 'trim',
};


const PRACTICE_TOPS = ['graphic-tee', 'graphic-tee', 'hoodie', 'track-jacket', 'sleeveless-vest'];
const PRACTICE_TOPS_F = [...PRACTICE_TOPS, 'cropped-hoodie'];
const PRACTICE_BOTTOMS = ['jogger-pants', 'track-pants', 'cargo-pants'];
const PRACTICE_BOTTOMS_F = [...PRACTICE_BOTTOMS, 'biker-shorts'];
const PRACTICE_COLORS: [string, string][] = [
  ['#F4EEFF', '#4B3A6B'], ['#2E2E3A', '#2B5FD9'], ['#FF7EB0', '#2E2E3A'], ['#5FD3A0', '#1F2E4A'],
  ['#FFC857', '#3B2A5A'], ['#8EC9FF', '#2E2E3A'], ['#B9A6E0', '#F4EEFF'], ['#E04F5F', '#1b1429'],
];

/** Baju latihan default yang berbeda tiap idol (deterministik dari penampilan) agar trainee tidak kembar. */
export function practiceOutfit(app: Appearance): OutfitSprite {
  const h = hashString(`${app.hairStyle}|${app.baseHair ?? app.hairColor}|${app.skin}|${app.eyeShape}|${app.eyeColor}|${app.height}`);
  const pick = <T,>(a: T[], k: number) => a[Math.floor(h / k) % a.length]!;
  const [primary, secondary] = pick(PRACTICE_COLORS, 1);
  return { ...DEFAULT_OUTFIT, top: pick(app.feminine ? PRACTICE_TOPS_F : PRACTICE_TOPS, 8), bottom: pick(app.feminine ? PRACTICE_BOTTOMS_F : PRACTICE_BOTTOMS, 64), primary, secondary };
}

export const DEFAULT_APPEARANCE: Appearance = {
  skin: 1,
  height: 1,
  eyeShape: 'round',
  eyeColor: 1,
  hairStyle: 'bob',
  hairColor: '#3B2A2A',
  feminine: true,
};

function outlineColor(neighbor: RGBA, tag: Tag): RGBA {
  if (tag === Tag.Outline) return OUTLINE_DARK;
  if (tag === Tag.Skin || tag === Tag.Hair) return mix(darken(neighbor, 0.62), OUTLINE_DARK, 0.45);
  const d = darken(neighbor, 0.55);
  return luminance(d) > 0.35 ? mix(d, OUTLINE_DARK, 0.5) : d;
}

/** Gambar grup ke kanvas utama dengan outline. */
function layer(main: PixelBuffer, draw: (b: PixelBuffer) => void): void {
  const b = new PixelBuffer(FRAME_W, FRAME_H);
  draw(b);
  b.outline(outlineColor);
  main.draw(b, 0, 0);
}

function drawHair(main: PixelBuffer, which: 'front' | 'back', app: Appearance, pose: Pose): void {
  const t = hairTemplates(app.hairStyle)[which];
  const { a: c1, b: c2, mode } = parseHairColor(app.hairColor);
  const top = rasterizeTemplate(t, { hair: c1 });
  const bottom = c1 === c2 ? top : rasterizeTemplate(t, { hair: c2 });
  const [hx, hy] = pose.anchors.head;
  const dx = hx - t.anchor[0];
  const dy = hy - t.anchor[1];
  // Dua tone: bagian atas warna pertama, mulai sejajar mata warna kedua.
  const split = 9;
  const second = (x: number, y: number): boolean => {
    switch (mode) {
      case 'money': return which === 'front' && (y > 8 || (x >= 7 && x <= 8) || (x >= 15 && x <= 16));
      case 'inner': return which === 'back' ? y > 7 : y > 11;
      case 'split': return x >= 12;
      case 'tips': return y > 5 && (top.get(x, y + 4) & 255) === 0;
      case 'streak': return x % 4 === 2;
      default: return y >= split;
    }
  };
  for (let y = 0; y < t.h; y++)
    for (let x = 0; x < t.w; x++) {
      const src = second(x, y) ? bottom : top;
      const c = src.get(x, y);
      if ((c & 255) === 0) continue;
      const ol = src.getTag(x, y) === Tag.Outline;
      const below = y + 1 < t.h && (src.get(x, y + 1) & 255) && src.getTag(x, y + 1) !== Tag.Outline;
      // cahaya dari kiri atas: pita kilau melengkung di mahkota, helai gelap di poni, sisi kanan & ujung lebih gelap
      const ring = HEAD_TOP + 2 + (x < 8 || x > 15 ? 1 : 0);
      const shade = ol ? c
        : which === 'back' ? darken(c, x % 3 === 0 || !below ? 0.24 : 0.12)
        : y === ring && x >= 6 && x <= 16 && x !== 13 ? lighten(c, 0.42)
        : y === ring + 1 && x >= 7 && x <= 11 ? lighten(c, 0.2)
        : !below || x >= 18 ? darken(c, 0.2)
        : y > ring + 1 && x % 4 === 1 ? darken(c, 0.14)
        : y < ring && x < 14 ? lighten(c, 0.1)
        : c;
      main.set(x + dx, y + dy, shade, ol ? Tag.Outline : Tag.Hair);
    }
}

function drawSkinArm(b: PixelBuffer, pose: Pose, side: 'L' | 'R', K: RGBA): void {
  const sh = side === 'L' ? pose.shoulderL : pose.shoulderR;
  const el = side === 'L' ? pose.elbowL : pose.elbowR;
  const hand = side === 'L' ? pose.anchors.handL : pose.anchors.handR;
  b.line(sh[0], sh[1], el[0], el[1], 2, K, Tag.Skin);
  b.line(el[0], el[1], hand[0], hand[1], 2, K, Tag.Skin);
}

function drawSkinLeg(b: PixelBuffer, pose: Pose, side: 'L' | 'R', K: RGBA): void {
  const hip = side === 'L' ? pose.hipL : pose.hipR;
  const knee = side === 'L' ? pose.kneeL : pose.kneeR;
  const foot = side === 'L' ? pose.anchors.footL : pose.anchors.footR;
  b.line(hip[0], hip[1], knee[0], knee[1], 3, K, Tag.Skin);
  b.line(knee[0], knee[1], foot[0], foot[1], 3, K, Tag.Skin);
  b.rect(foot[0] - 1, foot[1], foot[0] + 1, foot[1] + 1, K, Tag.Skin);
}

function drawProps(main: PixelBuffer, pose: Pose, where: 'behind' | 'front'): void {
  const grey = hexToRgba('#4A4458');
  const metal = hexToRgba('#C9C6D6');
  const wood = hexToRgba('#9A6B47');
  for (const p of pose.props) {
    if (where === 'behind' && p === 'chair') {
      const [cx, hy] = pose.anchors.hips;
      const tt = pose.anchors.torso[1];
      layer(main, (b) => {
        b.rect(cx - 6, tt + 2, cx + 5, hy, darken(wood, 0.15), Tag.Other);
        b.rect(cx - 6, hy + 1, cx + 5, hy + 2, wood, Tag.Other);
        b.rect(cx - 6, hy + 3, cx - 6, 30, darken(wood, 0.3), Tag.Other);
        b.rect(cx + 5, hy + 3, cx + 5, 30, darken(wood, 0.3), Tag.Other);
      });
    }
    if (where !== 'front') continue;
    const [hx, hy] = pose.anchors.handL;
    const [rx, ry] = pose.anchors.handR;
    if (p === 'mic') {
      main.set(hx + 1, hy - 1, grey, Tag.Other);
      main.set(hx + 1, hy - 2, metal, Tag.Other);
      main.set(hx + 2, hy - 2, grey, Tag.Other);
      main.set(hx + 2, hy - 3, metal, Tag.Other);
    }
    if (p === 'dumbbell') {
      for (const [x, y] of [
        [hx, hy],
        [rx, ry],
      ] as Pt[]) {
        main.rect(x - 1, y + 1, x + 2, y + 1, metal, Tag.Other);
        main.rect(x - 2, y, x - 2, y + 2, grey, Tag.Other);
        main.rect(x + 3, y, x + 3, y + 2, grey, Tag.Other);
      }
    }
    if (p === 'spoon') {
      main.set(hx + 2, hy, metal, Tag.Other);
      main.set(hx + 3, hy - 1, metal, Tag.Other);
    }
  }
}

function accStyle(o: OutfitSprite, skin: string): GarmentStyle {
  return { primary: o.acc_color ?? o.secondary, secondary: o.primary, skin, material: 'jersey' };
}

/** Render satu frame karakter. */
export function composeCharacter(
  app: Appearance,
  outfitIn: OutfitSprite | null,
  anim: AnimationId,
  frameIndex: number,
  opts: RenderOptions = {},
): PixelBuffer {
  // PNG buatan pemilik bila sudah dimuat; prosedural hanya cadangan
  const png = pngCharacter(app, outfitIn, anim, frameIndex);
  if (png) return png;
  const def = ANIMATIONS[anim];
  const frame = ((frameIndex % def.frames.length) + def.frames.length) % def.frames.length;
  const pose = buildPose(def.frames[frame]!, app.height);
  const o = outfitIn ?? practiceOutfit(app);
  const skinHex = SKIN_TONES[app.skin] ?? SKIN_TONES[1];
  const K = hexToRgba(skinHex);
  const eyeHex = EYE_COLORS[app.eyeColor]?.hex ?? EYE_COLORS[1].hex;
  const topDef = TOPS[o.top] ?? TOPS['graphic-tee']!;
  const botDef = BOTTOMS[o.bottom] ?? BOTTOMS['jogger-pants']!;
  const shoeDef = SHOES[o.shoes] ?? SHOES['dance-sneakers']!;
  const accs = [o.accessory, ...(o.extra ?? [])].map((k) => ACCESSORIES[k]).filter((a) => !!a);
  const phase = frame;
  const pattern = o.motif_render === 'pattern' ? o.motif : undefined;
  const trim = o.motif_render === 'trim' ? o.motif : undefined;
  const topStyle: GarmentStyle = { primary: o.primary, secondary: o.secondary, skin: skinHex, material: o.material, pattern, phase, seed: 1 };
  const botStyle: GarmentStyle = {
    primary: o.secondary,
    secondary: o.primary,
    skin: skinHex,
    material: botDef.material ?? o.material,
    pattern: botDef.kind === 'skirt' ? pattern : undefined,
    phase,
    seed: 2,
  };
  const shoeColor = luminance(hexToRgba(o.secondary)) > 0.85 ? o.secondary : darkenHex(o.secondary, 0.3);
  const shoeStyle: GarmentStyle = { primary: shoeColor, secondary: '#F7F4EE', skin: skinHex, material: 'leather', phase };
  const ov = opts.overrideLayer;
  const pieceOverride = (piece: 'top' | 'bottom' | 'shoes' | 'accessory', id: string) => ov?.(piece, id, anim, frame) ?? null;
  const ovTop = pieceOverride('top', o.top);
  const ovBottom = pieceOverride('bottom', o.bottom);
  const ovShoes = pieceOverride('shoes', o.shoes);
  const ovAcc = pieceOverride('accessory', o.accessory);

  const accOn = (l: AccLayer, b: PixelBuffer, side?: 'L' | 'R') => {
    if (ovAcc) return;
    for (const acc of accs) {
      if (acc.layer !== l) continue;
      const g = new Garment();
      acc.paint(g, { pose, side });
      g.render(b, accStyle(o, skinHex));
    }
  };

  const main = new PixelBuffer(FRAME_W, FRAME_H);
  // 1. bayangan elips
  const shadow = hexToRgba('#1B1429', 70);
  for (let x = 6; x <= 17; x++) main.set(x, 31, shadow, Tag.Other);
  for (let x = 8; x <= 15; x++) main.set(x, 30, hexToRgba('#1B1429', 40), Tag.Other);
  drawProps(main, pose, 'behind');
  // 2. rambut belakang
  drawHair(main, 'back', app, pose);

  // geometri atasan (untuk trim) dihitung sekali
  const topGeomG = new Garment();
  const geom: TopGeom = paintTopTorso(topGeomG, pose, topDef, app.feminine);

  const drawArm = (side: 'L' | 'R') =>
    layer(main, (b) => {
      drawSkinArm(b, pose, side, K);
      if (!ovTop) {
        const g = new Garment();
        paintSleeve(g, pose, topDef, side, geom);
        const end = geom.sleeveEnds[geom.sleeveEnds.length - 1];
        if (trim && end) applySleeveTrim(trim, g, end);
        g.render(b, topStyle);
      }
      accOn('arm', b, side);
    });

  // lengan di belakang badan (pose samping)
  for (const s of pose.armsBehind) drawArm(s);

  // 3–5. kaki: kulit → bawahan → sepatu
  for (const side of ['L', 'R'] as const) {
    layer(main, (b) => {
      drawSkinLeg(b, pose, side, K);
      if (!ovBottom) {
        const g = new Garment();
        paintBottomLeg(g, pose, botDef, side);
        g.render(b, botStyle);
      }
      accOn('leg', b, side);
      if (!ovShoes) {
        const s = new Garment();
        paintShoe(s, pose, shoeDef, side);
        s.render(b, shoeStyle);
      }
    });
  }
  // pinggul + rok
  layer(main, (b) => {
    const [cx, hy] = pose.anchors.hips;
    b.rect(cx - 3, hy - 1, cx + 2, hy, K, Tag.Skin);
    if (!ovBottom) {
      const g = new Garment();
      paintBottomHips(g, pose, botDef);
      g.render(b, botStyle);
    }
  });
  // torso + atasan (6) + aksesori leher/badan (7)
  layer(main, (b) => {
    const [cx, tt] = pose.anchors.torso;
    const hy = pose.anchors.hips[1];
    b.rect(cx - 1, tt - 1, cx, tt - 1, K, Tag.Skin); // leher
    for (let y = tt; y <= hy - 2; y++) {
      const waist = app.feminine && y >= hy - 3 ? 1 : 0;
      b.rect(cx - 4 + waist, y, cx + 3 - waist, y, y >= hy - 3 ? darken(K, 0.08) : K, Tag.Skin);
    }
    if (!ovTop) {
      const g = new Garment();
      paintTopTorso(g, pose, topDef, app.feminine);
      if (trim) applyTrim(trim, g, geom, phase);
      g.render(b, topStyle);
    }
    if (!ovBottom) {
      const g = new Garment();
      paintBottomOverTop(g, pose, botDef);
      g.render(b, botStyle);
    }
    accOn('neck', b);
    accOn('torso', b);
  });
  // lengan depan
  for (const s of ['L', 'R'] as const) if (!pose.armsBehind.includes(s)) drawArm(s);

  // override artist: layer pakaian utuh
  for (const ovl of [ovBottom, ovShoes, ovTop]) if (ovl) main.draw(ovl, 0, 0);

  // 8–11. kepala, mata, makeup, alis
  const makeup = app.makeup ?? [];
  layer(main, (b) => {
    drawHead(b, pose.anchors.head, skinHex, pose.facing === 'side', !app.feminine);
    const face = {
      skin: skinHex,
      eyeShape: app.eyeShape,
      eyeColor: eyeHex,
      eyes: pose.eyes,
      mouth: pose.mouth,
      tear: pose.tear,
      side: pose.facing === 'side',
      browColor: parseHairColor(app.hairColor).a,
      browStyle: browStyleFrom(makeup),
      masculine: !app.feminine,
    };
    drawFace(b, pose.anchors.head, face);
    drawMakeup(b, pose.anchors.head, face.side, makeup.filter((m) => !m.overlay.startsWith('brow-')), phase);
    drawBrows(b, pose.anchors.head, face);
    accOn('ear', b);
  });
  // 12. rambut depan
  drawHair(main, 'front', app, pose);
  // 13. aksesori kepala & wajah
  layer(main, (b) => {
    accOn('face', b);
    accOn('head', b);
    drawHeadAccessories(b, pose.anchors.head, pose.facing === 'side', makeup);
    if (trim === 'angel') {
      const [ox, oy] = headOrigin(pose.anchors.head);
      for (let x = ox + 4; x <= ox + 9; x++) b.set(x, oy - 3, hexToRgba('#FFE680'), Tag.Other);
    }
  });
  if (ovAcc) main.draw(ovAcc, 0, 0);
  if (opts.injured) drawBandage(main, pose);
  drawProps(main, pose, 'front');
  const full = withAddons(main, app.headAddon, app.backAddon, pose.anchors.head, pose.anchors.torso);
  return pose.flip ? full.flipped() : full;
}

function drawBandage(main: PixelBuffer, pose: Pose): void {
  const [ox, oy] = headOrigin(pose.anchors.head);
  const white = hexToRgba('#F7F4EE');
  for (let x = ox + 7; x <= ox + 12; x++) main.set(x, oy + 2, white, Tag.Other);
  main.set(ox + 10, oy + 3, white, Tag.Other);
  main.set(ox + 10, oy + 2, hexToRgba("#E0475B"), Tag.Other);
  const [hx, hy] = pose.anchors.handR;
  main.rect(hx, hy - 1, hx + 1, hy - 1, white, Tag.Other);
}

function darkenHex(hex: string, amt: number): string {
  const c = darken(hexToRgba(hex), amt);
  return '#' + (c >>> 8).toString(16).padStart(6, '0');
}


