// Tabel pose & anchor tubuh per frame (VISUAL_SPEC §3.2–3.3).
// Koordinat untuk frame 24×32 (anchor kaki 12,31) pada tinggi "pendek".
// Tinggi sedang/tinggi menggeser tubuh bagian atas 1/2 px ke atas (kaki tetap di tanah).

export type Pt = [number, number];

export interface Anchors {
  head: Pt; // tengah bawah kepala (dagu/leher)
  torso: Pt; // tengah atas torso (pangkal leher)
  hips: Pt; // tengah pinggul
  footL: Pt;
  footR: Pt;
  handL: Pt;
  handR: Pt;
}

export type Eyes = 'open' | 'closed' | 'happy' | 'sad' | 'wink' | 'focus';
export type Mouth = 'smile' | 'open' | 'o' | 'flat' | 'sad' | 'grin' | 'eat';
export type Prop = 'mic' | 'dumbbell' | 'spoon' | 'chair' | 'pillow' | 'cap-rap';

export interface Pose {
  anchors: Anchors;
  shoulderL: Pt;
  shoulderR: Pt;
  elbowL: Pt;
  elbowR: Pt;
  hipL: Pt;
  hipR: Pt;
  kneeL: Pt;
  kneeR: Pt;
  facing: 'front' | 'side';
  eyes: Eyes;
  mouth: Mouth;
  tear: boolean;
  /** Lengan yang digambar di belakang torso (pose samping). */
  armsBehind: ('L' | 'R')[];
  props: Prop[];
  /** Kepala menunduk 1px (sedih/tidur). */
  headDown: number;
  /** Cerminkan seluruh frame (putaran). */
  flip: boolean;
}

// ---- Preset lengan (relatif ke bahu kiri; lengan kanan dicerminkan) ----
type ArmSpec = [number, number, number, number]; // elbow dx,dy · hand dx,dy
const ARM: Record<string, ArmSpec> = {
  down: [0, 3, 0, 6],
  out: [-3, 1, -6, 1],
  up: [-1, -3, -1, -7],
  vee: [-3, -2, -5, -5],
  hip: [-2, 2, 0, 4],
  mouth: [-1, 2, 3, -2],
  chest: [-1, 3, 4, 3],
  point: [-2, -1, -5, -4],
  clap: [-1, 3, 3, 5],
  wave1: [-2, -1, -3, -5],
  wave2: [-2, -1, -1, -6],
  lowout: [-1, 3, -3, 5],
  curlUp: [0, 3, 2, 1],
  curlDown: [0, 3, 1, 5],
  swingF: [1, 3, 2, 5],
  swingB: [-1, 3, -2, 5],
  face: [-1, 2, 3, -3],
  head: [-2, -2, 2, -6],
  rest: [0, 3, 1, 5],
  lap: [0, 3, 3, 4],
};

// ---- Preset kaki (relatif ke pinggul) ----
type LegSpec = { knee: Pt; foot: Pt; ground: boolean };
const LEG: Record<string, LegSpec> = {
  stand: { knee: [0, 3], foot: [0, 6], ground: true },
  apart: { knee: [-1, 3], foot: [-2, 6], ground: true },
  bend: { knee: [-1, 2], foot: [-1, 5], ground: true },
  squat: { knee: [-2, 1], foot: [-1, 4], ground: true },
  kick: { knee: [-2, 2], foot: [-4, 3], ground: false },
  lift: { knee: [-2, 1], foot: [-2, 4], ground: false },
  cross: { knee: [1, 3], foot: [2, 6], ground: true },
  back: { knee: [1, 3], foot: [2, 6], ground: true },
  fwd: { knee: [-1, 3], foot: [-2, 6], ground: true },
  sit: { knee: [0, 1], foot: [0, 3], ground: true },
  tuck: { knee: [-1, 2], foot: [0, 4], ground: false },
};

export interface FrameSpec {
  bob?: number; // + turun, - lompat
  dx?: number;
  armL?: keyof typeof ARM;
  armR?: keyof typeof ARM;
  legL?: keyof typeof LEG;
  legR?: keyof typeof LEG;
  eyes?: Eyes;
  mouth?: Mouth;
  tear?: boolean;
  facing?: 'front' | 'side';
  flip?: boolean;
  headDown?: number;
  props?: Prop[];
  armsBehind?: ('L' | 'R')[];
  /** Frame antara: titik tubuh di tengah-tengah menuju pose ini. */
  to?: FrameSpec;
}

const GROUND_Y = 29; // baris pergelangan kaki
const BASE = { hipY: 24, shoulderY: 18, torsoTop: 17, neckY: 16 }; // kepala chibi 14×12, kaki pendek

/** Sisipkan frame antara di setiap langkah agar gerakan mengalir, kecuali saat tubuh berbalik arah. */
function smooth(frames: FrameSpec[]): FrameSpec[] {
  return frames.flatMap((f, i) => {
    const next = frames[(i + 1) % frames.length]!;
    const turns = (f.facing ?? 'front') !== (next.facing ?? 'front') || !!f.flip !== !!next.flip;
    return [f, turns ? f : { ...f, to: next }];
  });
}

function midPose(a: Pose, b: Pose): Pose {
  const mid = (p: Pt, q: Pt): Pt => [Math.round((p[0] + q[0]) / 2), Math.round((p[1] + q[1]) / 2)];
  const { head, torso, hips, footL, footR, handL, handR } = a.anchors;
  const n = b.anchors;
  return {
    ...a,
    anchors: { head: mid(head, n.head), torso: mid(torso, n.torso), hips: mid(hips, n.hips), footL: mid(footL, n.footL), footR: mid(footR, n.footR), handL: mid(handL, n.handL), handR: mid(handR, n.handR) },
    shoulderL: mid(a.shoulderL, b.shoulderL), shoulderR: mid(a.shoulderR, b.shoulderR), elbowL: mid(a.elbowL, b.elbowL), elbowR: mid(a.elbowR, b.elbowR),
    hipL: mid(a.hipL, b.hipL), hipR: mid(a.hipR, b.hipR), kneeL: mid(a.kneeL, b.kneeL), kneeR: mid(a.kneeR, b.kneeR),
  };
}

export function buildPose(spec: FrameSpec, height: 0 | 1 | 2): Pose {
  if (spec.to) return midPose(buildPose({ ...spec, to: undefined }, height), buildPose(spec.to, height));
  const bob = spec.bob ?? 0;
  const dx = spec.dx ?? 0;
  const lift = height; // tubuh atas naik sesuai tinggi
  const hipY = BASE.hipY - lift + bob;
  const shY = BASE.shoulderY - lift + bob;
  const shoulderL: Pt = [6 + dx, shY];
  const shoulderR: Pt = [16 + dx, shY];
  const hipL: Pt = [10 + dx, hipY];
  const hipR: Pt = [13 + dx, hipY];

  const arm = (side: 'L' | 'R', name: keyof typeof ARM): [Pt, Pt] => {
    const a = ARM[name]!;
    const s = side === 'L' ? shoulderL : shoulderR;
    const m = side === 'L' ? 1 : -1;
    // Lengan kanan: cerminkan dx; lebar kuas 2 → offset +0 di kiri, sejajar di kanan.
    // kuas lengan 2px → x maks 22 agar tetap di dalam frame 24px
    const cl = (x: number, y: number): Pt => [Math.max(0, Math.min(22, x)), Math.max(0, Math.min(30, y))];
    return [cl(s[0] + a[0] * m, s[1] + a[1]), cl(s[0] + a[2] * m, s[1] + a[3])];
  };
  const leg = (side: 'L' | 'R', name: keyof typeof LEG): [Pt, Pt] => {
    const l = LEG[name]!;
    const hp = side === 'L' ? hipL : hipR;
    const m = side === 'L' ? 1 : -1;
    const legLen = 6 + lift;
    let footY = Math.min(GROUND_Y, hp[1] + l.foot[1] + lift);
    if (l.ground && bob >= 0) footY = GROUND_Y;
    if (bob < 0) footY = Math.min(hp[1] + l.foot[1] + lift, hp[1] + legLen);
    const kneeY = Math.round((hp[1] + footY) / 2) + (l.knee[1] - Math.round(l.foot[1] / 2));
    return [
      [hp[0] + l.knee[0] * m, Math.min(kneeY, footY - 1)],
      [hp[0] + l.foot[0] * m, footY],
    ];
  };

  const [elbowL, handL] = arm('L', spec.armL ?? 'down');
  const [elbowR, handR] = arm('R', spec.armR ?? 'down');
  const [kneeL, footL] = leg('L', spec.legL ?? 'stand');
  const [kneeR, footR] = leg('R', spec.legR ?? 'stand');
  const headDown = spec.headDown ?? 0;

  return {
    anchors: {
      head: [12 + dx, BASE.neckY - lift + bob + headDown],
      torso: [12 + dx, BASE.torsoTop - lift + bob],
      hips: [12 + dx, hipY],
      footL,
      footR,
      handL,
      handR,
    },
    shoulderL,
    shoulderR,
    elbowL,
    elbowR,
    hipL,
    hipR,
    kneeL,
    kneeR,
    facing: spec.facing ?? 'front',
    eyes: spec.eyes ?? 'open',
    mouth: spec.mouth ?? 'smile',
    tear: spec.tear ?? false,
    armsBehind: spec.armsBehind ?? [],
    props: spec.props ?? [],
    headDown,
    flip: spec.flip ?? false,
  };
}

export interface AnimationDef {
  id: AnimationId;
  fps: number;
  frames: FrameSpec[];
  loop: boolean;
}

export const ANIMATION_IDS = [
  'idle', 'walk', 'sing', 'rap', 'workout', 'sit', 'eat', 'sleep', 'wave', 'celebrate', 'sad',
  'dance-1', 'dance-2', 'dance-3', 'dance-4', 'dance-5',
] as const;
export type AnimationId = (typeof ANIMATION_IDS)[number];

const S = (f: FrameSpec): FrameSpec => f;
const side = (f: FrameSpec): FrameSpec => ({ facing: 'side', armsBehind: ['L'], ...f });

export const ANIMATIONS: Record<AnimationId, AnimationDef> = {
  idle: { id: 'idle', fps: 2, loop: true, frames: [S({}), S({ bob: 1 }), S({}), S({ bob: 1 }), S({}), S({ bob: 1, eyes: 'closed' })] },
  walk: {
    id: 'walk',
    fps: 8,
    loop: true,
    frames: [
      side({ legL: 'back', legR: 'fwd', armL: 'swingF', armR: 'swingB' }),
      side({ bob: -1, legL: 'stand', legR: 'tuck' }),
      side({ legL: 'fwd', legR: 'back', armL: 'swingB', armR: 'swingF' }),
      side({ bob: -1, legL: 'tuck', legR: 'stand' }),
    ],
  },
  sing: {
    id: 'sing',
    fps: 4,
    loop: true,
    frames: [
      S({ armL: 'mouth', mouth: 'open', props: ['mic'] }),
      S({ bob: 1, armL: 'mouth', armR: 'lowout', mouth: 'o', eyes: 'closed', props: ['mic'] }),
    ],
  },
  rap: {
    id: 'rap',
    fps: 14,
    loop: true,
    frames: smooth([
      S({ armL: 'mouth', armR: 'point', mouth: 'open', props: ['mic'] }),
      S({ bob: 1, armL: 'mouth', armR: 'lowout', legR: 'bend', mouth: 'grin', props: ['mic'] }),
      S({ armL: 'mouth', armR: 'out', mouth: 'open', props: ['mic'] }),
      S({ bob: 1, armL: 'mouth', armR: 'point', legL: 'bend', mouth: 'flat', eyes: 'focus', props: ['mic'] }),
    ]),
  },
  workout: {
    id: 'workout',
    fps: 6,
    loop: true,
    frames: [
      S({ armL: 'curlDown', armR: 'curlDown', props: ['dumbbell'], eyes: 'focus', mouth: 'flat' }),
      S({ armL: 'curlUp', armR: 'curlUp', props: ['dumbbell'], eyes: 'focus', mouth: 'grin' }),
      S({ bob: 2, legL: 'squat', legR: 'squat', armL: 'curlUp', armR: 'curlUp', props: ['dumbbell'], eyes: 'closed', mouth: 'o' }),
      S({ armL: 'curlUp', armR: 'curlUp', props: ['dumbbell'], eyes: 'focus', mouth: 'grin' }),
    ],
  },
  sit: {
    id: 'sit',
    fps: 2,
    loop: true,
    frames: [
      S({ bob: 3, legL: 'sit', legR: 'sit', armL: 'lap', armR: 'lap', props: ['chair'] }),
      S({ bob: 3, legL: 'sit', legR: 'sit', armL: 'lap', armR: 'lap', eyes: 'closed', props: ['chair'] }),
    ],
  },
  eat: {
    id: 'eat',
    fps: 2,
    loop: true,
    frames: [
      S({ bob: 3, legL: 'sit', legR: 'sit', armL: 'face', armR: 'lap', mouth: 'eat', props: ['chair', 'spoon'] }),
      S({ bob: 3, legL: 'sit', legR: 'sit', armL: 'chest', armR: 'lap', mouth: 'smile', eyes: 'happy', props: ['chair', 'spoon'] }),
    ],
  },
  sleep: {
    id: 'sleep',
    fps: 2,
    loop: true,
    frames: [
      S({ bob: 3, headDown: 1, legL: 'sit', legR: 'sit', armL: 'lap', armR: 'lap', eyes: 'closed', mouth: 'flat', props: ['chair', 'pillow'] }),
      S({ bob: 4, headDown: 1, legL: 'sit', legR: 'sit', armL: 'lap', armR: 'lap', eyes: 'closed', mouth: 'o', props: ['chair', 'pillow'] }),
    ],
  },
  wave: {
    id: 'wave',
    fps: 10,
    loop: true,
    frames: smooth([
      S({ armR: 'wave1', mouth: 'grin', eyes: 'happy' }),
      S({ armR: 'wave2', mouth: 'grin', eyes: 'happy' }),
      S({ armR: 'up', mouth: 'open', eyes: 'happy' }),
    ]),
  },
  celebrate: {
    id: 'celebrate',
    fps: 14,
    loop: true,
    frames: smooth([
      S({ armL: 'up', armR: 'up', mouth: 'open', eyes: 'happy' }),
      S({ bob: -2, armL: 'vee', armR: 'vee', legL: 'tuck', legR: 'tuck', mouth: 'grin', eyes: 'happy' }),
      S({ bob: -2, armL: 'up', armR: 'up', legL: 'tuck', legR: 'tuck', mouth: 'open', eyes: 'closed' }),
      S({ bob: 1, armL: 'vee', armR: 'vee', legL: 'bend', legR: 'bend', mouth: 'grin', eyes: 'happy' }),
    ]),
  },
  sad: {
    id: 'sad',
    fps: 2,
    loop: true,
    frames: [
      S({ headDown: 1, armL: 'rest', armR: 'rest', eyes: 'sad', mouth: 'sad' }),
      S({ bob: 1, headDown: 1, armL: 'rest', armR: 'face', eyes: 'sad', mouth: 'sad', tear: true }),
    ],
  },
  // Koreografi: tingkat kesulitan naik dari 1 ke 5.
  'dance-1': {
    id: 'dance-1',
    fps: 14,
    loop: true,
    frames: smooth([
      S({}),
      S({ bob: 1, dx: -1, armL: 'clap', armR: 'clap', legL: 'bend', legR: 'bend' }),
      S({ armL: 'out', eyes: 'happy' }),
      S({ bob: 1, dx: 1, armL: 'clap', armR: 'clap', legL: 'bend', legR: 'bend' }),
      S({ armR: 'out', eyes: 'happy' }),
      S({ bob: 1, dx: -1, armL: 'clap', armR: 'clap', legL: 'bend', legR: 'bend' }),
      S({ armL: 'hip', armR: 'hip', mouth: 'grin' }),
      S({ bob: 1, armL: 'hip', armR: 'hip', legL: 'bend', legR: 'bend', mouth: 'grin' }),
    ]),
  },
  'dance-2': {
    id: 'dance-2',
    fps: 14,
    loop: true,
    frames: smooth([
      S({ armL: 'point', legL: 'apart' }),
      S({ bob: 1, armL: 'chest', armR: 'chest', legL: 'bend', legR: 'bend' }),
      S({ armR: 'point', legR: 'apart' }),
      S({ bob: 1, armL: 'chest', armR: 'chest', legL: 'bend', legR: 'bend' }),
      S({ dx: -1, armL: 'out', armR: 'lowout', legL: 'apart', legR: 'cross' }),
      S({ dx: 1, armL: 'lowout', armR: 'out', legL: 'cross', legR: 'apart' }),
      S({ armL: 'up', armR: 'hip', mouth: 'grin' }),
      S({ bob: 1, armL: 'hip', armR: 'up', legL: 'bend', legR: 'bend', mouth: 'grin' }),
    ]),
  },
  'dance-3': {
    id: 'dance-3',
    fps: 15,
    loop: true,
    frames: smooth([
      S({ armL: 'vee', armR: 'vee', legL: 'apart', legR: 'apart', mouth: 'open' }),
      S({ bob: 1, armL: 'clap', armR: 'clap', legL: 'bend', legR: 'bend' }),
      S({ armL: 'out', armR: 'out', legL: 'kick', mouth: 'grin' }),
      S({ bob: 1, armL: 'lowout', armR: 'lowout', legL: 'bend', legR: 'bend' }),
      S({ armL: 'out', armR: 'out', legR: 'kick', mouth: 'grin' }),
      S({ bob: 1, armL: 'chest', armR: 'chest', legL: 'bend', legR: 'bend' }),
      S({ dx: -1, armL: 'point', armR: 'hip', legL: 'apart', eyes: 'wink' }),
      S({ armL: 'up', armR: 'up', legL: 'apart', legR: 'apart', mouth: 'open' }),
    ]),
  },
  'dance-4': {
    id: 'dance-4',
    fps: 17,
    loop: true,
    frames: smooth([
      S({ bob: 2, armL: 'lowout', armR: 'lowout', legL: 'squat', legR: 'squat', eyes: 'focus' }),
      S({ bob: -2, armL: 'vee', armR: 'vee', legL: 'tuck', legR: 'tuck', mouth: 'open' }),
      S({ armL: 'out', armR: 'up', legL: 'lift' }),
      S({ dx: 1, armL: 'up', armR: 'out', legR: 'lift' }),
      side({ dx: 1, armL: 'swingF', armR: 'point', legL: 'back', legR: 'fwd' }),
      side({ dx: 1, bob: 1, armL: 'swingB', armR: 'out', legL: 'bend', legR: 'bend', flip: true }),
      S({ bob: 1, armL: 'clap', armR: 'clap', legL: 'bend', legR: 'bend' }),
      S({ armL: 'point', armR: 'hip', legL: 'apart', legR: 'apart', mouth: 'grin', eyes: 'wink' }),
    ]),
  },
  'dance-5': {
    id: 'dance-5',
    fps: 17,
    loop: true,
    frames: smooth([
      S({ armL: 'up', armR: 'up', legL: 'apart', legR: 'apart', mouth: 'open', eyes: 'focus' }),
      side({ bob: -2, armL: 'swingF', armR: 'up', legL: 'tuck', legR: 'kick', mouth: 'grin' }),
      side({ bob: -2, armL: 'up', armR: 'vee', legL: 'tuck', legR: 'tuck', flip: true }),
      S({ bob: 2, armL: 'out', armR: 'out', legL: 'squat', legR: 'squat', eyes: 'focus', mouth: 'flat' }),
      S({ armL: 'vee', armR: 'lowout', legL: 'kick', mouth: 'open' }),
      S({ armL: 'lowout', armR: 'vee', legR: 'kick', mouth: 'open' }),
      side({ dx: -1, armL: 'point', armR: 'chest', legL: 'fwd', legR: 'back', flip: true }),
      S({ armL: 'head', armR: 'point', legL: 'apart', legR: 'cross', eyes: 'wink', mouth: 'grin' }),
    ]),
  },
};

/** Semua pose untuk satu animasi & tinggi. */
export function posesFor(anim: AnimationId, height: 0 | 1 | 2): Pose[] {
  return ANIMATIONS[anim].frames.map((f) => buildPose(f, height));
}
