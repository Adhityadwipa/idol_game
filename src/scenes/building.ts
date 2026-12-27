// Adegan utama: gedung agensi potongan samping (VISUAL_SPEC §4, §4.1).
import { AnimatedSprite, Container, Graphics, Rectangle, Sprite, type Application, type Texture } from 'pixi.js';
import type { Activity, FacilityId, GameState, Idol } from '@/engine';
import { isUnfocusedIdol } from '@/engine/focus';
import { bond } from '@/engine/romance';
import { outfitSprite } from '@/engine/style';
import { ANIMATIONS, type AnimationId } from '@/sprites/body/anchors';
import { EMOTES, type EmoteId } from '@/sprites/emotes';
import { bufferTexture, characterTexture, renderTemplate } from '@/sprites/render';
import { drawText, textWidth } from '@/sprites/assets';
import { PixelBuffer } from '@/sprites/buffer';
import { isDay } from '@/ui/daytime';
import { darken, hexToRgba, mix, toHex } from '@/sprites/color';
import { roomBonusPct } from '@/engine/training';
import { makeAppearance } from '@/engine/idol';
import { makeRng } from '@/engine/core';
import { brush, DECOR_ROOMS, paintRoom, paintSlab, type DecorRoom } from './rooms';
const darkenHexTag = (h: string) => darken(hexToRgba(h), 0.35);

/** Label nama kecil di atas kepala idol (label dekoratif, VISUAL_SPEC §2). */
function nameTagTexture(name: string, debuted: boolean) {
  return bufferTexture(`tag|${name}|${debuted}`, () => {
    const text = name.slice(0, 9);
    const w = textWidth(text) + 6;
    const b = new PixelBuffer(w, 11);
    const [top, bot] = debuted ? ['#FFA3C8', '#FF3E7F'] : ['#9C84C8', '#5A4680'];
    const edge = hexToRgba('#1b1429');
    b.rect(1, 0, w - 2, 11, edge);
    b.rect(0, 1, w, 9, edge);
    // gradasi vertikal + garis kilap di atas
    for (let y = 1; y < 10; y++) b.rect(y === 1 || y === 9 ? 2 : 1, y, y === 1 || y === 9 ? w - 4 : w - 2, 1, mix(hexToRgba(top), hexToRgba(bot), (y - 1) / 8));
    b.rect(2, 1, w - 4, 1, mix(hexToRgba(top), hexToRgba('#FFFFFF'), 0.5));
    drawText(b, text, 3, 2, hexToRgba('#FFFFFF'), 1, darkenHexTag(bot));
    return b;
  });
}

export type RoomId = 'lobby' | 'office' | 'shop' | FacilityId | DecorRoom;

const FLOOR_H = 50;
/** Tebal pelat lantai di bawah tiap ruangan. */
const SLAB = 6;
const SHAFT_W = 17;
const EDGE = 4;
/** Tinggi halaman & jalan di bawah gedung. */
const STREET_H = 58;

/** Ruangan yang ada: dasar (lvl 0) + fasilitas yang sudah dibuka. */
export function roomsFor(state: GameState): RoomId[] {
  const a = state.agencies[state.player_agency_id]!;
  const f = a.facilities;
  // lantai 1: lobi + toko; lalu ruang CEO, ruang latihan, fasilitas, asrama paling atas
  const extra = (['rap', 'studio', 'gym', 'cafeteria', 'counseling', 'content'] as const).filter((r) => f[r] > 0);
  const decor = (Object.keys(DECOR_ROOMS) as DecorRoom[]).filter((r) => a.level >= DECOR_ROOMS[r]);
  return ['lobby', 'shop', 'office', 'vocal', 'dance', ...extra, ...decor, 'dorm'];
}

/** Ruangan tujuan & animasi untuk aktivitas mingguan. */
export function activityTarget(state: GameState, i: Idol): { room: RoomId; anim: AnimationId; emote?: EmoteId } {
  const has = new Set(roomsFor(state));
  const pick = (r: RoomId, fb: RoomId) => (has.has(r) ? r : fb);
  if (i.condition.injury_weeks > 0) return { room: 'dorm', anim: 'sit', emote: 'sweat' };
  if (i.status === 'hiatus' || i.status === 'military') return { room: 'dorm', anim: 'sleep', emote: 'zzz' };
  const stressed = i.condition.stress > 70;
  const level = Math.max(1, Math.min(5, Math.ceil(i.stats.dance / 20))) as 1 | 2 | 3 | 4 | 5;
  const map: Record<Activity, { room: RoomId; anim: AnimationId; emote?: EmoteId }> = {
    rest: { room: 'dorm', anim: 'sleep', emote: 'zzz' },
    vocal: { room: 'vocal', anim: 'sing', emote: 'music' },
    dance: { room: 'dance', anim: `dance-${level}` },
    stage: { room: 'dance', anim: `dance-${level}` },
    rap: { room: pick('rap', 'vocal'), anim: 'rap' },
    songwriting: { room: pick('studio', 'office'), anim: 'sit', emote: 'music' },
    producing: { room: pick('studio', 'office'), anim: 'sit' },
    guitar: { room: 'studio', anim: 'sit', emote: 'music' },
    keyboard: { room: 'studio', anim: 'sit', emote: 'music' },
    drum: { room: 'studio', anim: 'sit', emote: 'music' },
    bass: { room: 'studio', anim: 'sit', emote: 'music' },
    variety: { room: pick('content', 'office'), anim: 'wave' },
    acting: { room: pick('content', 'office'), anim: 'wave' },
    mc: { room: pick('content', 'office'), anim: 'wave' },
    lang_ja: { room: 'office', anim: 'sit' },
    lang_en: { room: 'office', anim: 'sit' },
    lang_zh: { room: 'office', anim: 'sit' },
    styling: { room: 'lobby', anim: 'idle', emote: 'star' },
    gym: { room: pick('gym', 'dance'), anim: 'workout', emote: 'sweat' },
    counseling: { room: pick('counseling', 'dorm'), anim: 'sit' },
    promo: { room: 'lobby', anim: 'wave' },
  };
  const t = map[i.activity];
  return stressed ? { ...t, anim: t.anim === 'sleep' ? 'sleep' : 'sad', emote: 'raincloud' } : t;
}

interface Layout {
  room: RoomId;
  x: number;
  y: number; // atas ruangan
  w: number;
  h: number;
  floor: number;
}

interface Agent {
  id: string;
  sprite: AnimatedSprite;
  slot?: 'daily' | 'practice';
  floor: number;
  x: number;
  target: { room: RoomId; x: number; floor: number };
  anim: AnimationId;
  mode: 'walk' | 'act' | 'elevator' | 'chat';
  timer: number;
  wait: number;
  look: string;
  emote?: Sprite;
  emoteTimer: number;
  dirty: boolean;
  tag?: Sprite;
  /** Rutinitas: kerja (aktivitas), istirahat/sosialisasi, atau sesi latihan langsung. */
  phase: 'work' | 'break' | 'session';
  breakAnim: AnimationId;
  session?: { room: RoomId; started: number | null };
  bar?: Graphics;
}

const SESSION_ANIM: Partial<Record<RoomId, AnimationId>> = { vocal: 'sing', dance: 'dance-3', rap: 'rap', studio: 'sit', gym: 'workout', content: 'wave' };
const SESSION_MS = 10_000;

function gainTexture(text: string, color: string) {
  return bufferTexture(`gain|${text}|${color}`, () => {
    const w = textWidth(text) + 4;
    const b = new PixelBuffer(w, 10);
    drawText(b, text, 2, 1, hexToRgba(color), 1, hexToRgba('#1B1429'));
    return b;
  });
}

/** Chip kecil di sudut ruangan: teks pixel di atas latar gelap transparan. */
function chipTexture(text: string, color: string, person = false) {
  return bufferTexture(`chip|${text}|${color}`, () => {
    const pad = person ? 7 : 0;
    const w = textWidth(text) + 3 + pad;
    const b = new PixelBuffer(w, 9);
    b.rect(0, 0, w, 9, hexToRgba('#1f1a3d', 205));
    if (person) { b.rect(3, 1, 4, 2, hexToRgba(color)); b.rect(2, 4, 5, 7, hexToRgba(color)); }
    drawText(b, text, 2 + pad, 1, hexToRgba(color));
    return b;
  });
}
const lighter = (hex: string) => toHex(mix(hexToRgba(hex), hexToRgba('#ffffff'), 0.4));

/** Staf per ruangan: [ruangan, animasi, posisi 0–1]. */
const STAFF: [RoomId, AnimationId, number][] = [
  ['lobby', 'wave', 0.16], ['office', 'idle', 0.42], ['managers', 'sit', 0.2], ['managers', 'sit', 0.78], ['cafeteria', 'idle', 0.18], ['studio', 'sit', 0.22], ['salon', 'idle', 0.52], ['content', 'idle', 0.82], ['shop', 'wave', 0.85],
];
const CARS: { w: number; h: number; v: number; bus?: boolean; color?: string }[] = [
  { w: 62, h: 19, v: 0.45, bus: true }, { w: 26, h: 12, v: -0.6, color: '#ff9d3c' }, { w: 30, h: 14, v: -0.5, color: '#ffffff' }, { w: 26, h: 12, v: 0.7, color: '#43c95a' },
];

export interface BuildingCallbacks {
  onIdol: (id: string) => void;
  onRoom: (room: RoomId) => void;
  /** Sesi latihan 10 dtk selesai (idol sudah di ruangan selama 10 dtk). */
  onSessionDone?: (id: string) => void;
  /** Dua idol mengobrol saat istirahat (paling sering tiap 15 dtk). */
  onChat?: (a: string, b: string, rel: number) => void;
  /** Jumlah trainee yang tetap berlatih tapi tidak digambar (batas tampilan). */
  onHidden?: (n: number) => void;
  reduceMotion: boolean;
}

/** Maksimal trainee yang digambar di gedung; sisanya tetap berlatih (dihitung engine) tanpa tampil. */
export const MAX_VISIBLE_TRAINEES = 10;
const PRACTICE_ROOMS = new Set<string>(['vocal', 'dance', 'rap', 'studio', 'gym', 'content']);

/** Pilih idol yang ditampilkan: semua idol debut + maks. 10 trainee (yang sedang sesi latihan diutamakan). */
export function visibleRoster(state: GameState, sessions: Record<string, unknown> = {}): { shown: Idol[]; hidden: Idol[] } {
  // hanya anggota grup fokus (maks 2) + trainee yang tampil; grup lain diam
  const mine = Object.values(state.idols).filter((i) => i.agency_id === state.player_agency_id && ['trainee', 'active', 'hiatus', 'military'].includes(i.status) && !isUnfocusedIdol(state, i));
  const trainees = mine.filter((i) => i.status === 'trainee').sort((a, b) => Number(!!sessions[b.id]) - Number(!!sessions[a.id]) || a.id.localeCompare(b.id));
  const shownT = new Set(trainees.slice(0, MAX_VISIBLE_TRAINEES).map((i) => i.id));
  return { shown: mine.filter((i) => i.status !== 'trainee' || shownT.has(i.id)), hidden: trainees.filter((i) => !shownT.has(i.id)) };
}

/** Posisi terdekat dari x dengan jarak ≥ gap dari semua `taken`; bila penuh, yang paling longgar. */
export function nearestFree(x: number, min: number, max: number, taken: number[], gap = 22): number {
  let best = Math.max(min, Math.min(max, x));
  let bestScore = -Infinity;
  for (let c = min; c <= max; c += 2) {
    const room = Math.min(gap, ...taken.map((t) => Math.abs(t - c)));
    const score = room * 1000 - Math.abs(c - x);
    if (score > bestScore) [best, bestScore] = [c, score];
  }
  return best;
}

/** Gedung agensi di PixiJS. `update(state)` dipanggil tiap state berubah. */
export class BuildingScene {
  readonly root = new Container();
  private world = new Container();
  private roomLayer = new Container();
  private agentLayer = new Container();
  private layouts: Layout[] = [];
  private agents = new Map<string, Agent>();
  private roomsKey = '';
  private scrollY = 0;
  private scrollX = 0;
  private maxScrollX = 0;
  private worldW = 0;
  private dragged = false;
  private firstBuild = true;
  private progress = 0;
  private popups: { s: Sprite; life: number; delay: number }[] = [];
  private staff: AnimatedSprite[] = [];
  private cars: { g: Graphics; v: number; w: number }[] = [];
  private counts: { s: Sprite; room: RoomId; n: number }[] = [];
  private named: { room: RoomId; until: number } | null = null;
  private lastChat = 0;
  private shoppers: { g: AnimatedSprite; x: number; v: number; min: number; max: number; pause: number }[] = [];
  private floorHeights: number[] = [];
  private top = 0;
  private bars: { g: Graphics; x: number; y: number; w: number; room: RoomId }[] = [];
  private maxScroll = 0;
  private state: GameState | null = null;
  private activeSessions: Record<string, RoomId> = {};
  private tick = (t: { deltaTime: number }) => this.step(t.deltaTime);

  constructor(
    private app: Application,
    private w: number,
    private h: number,
    private cb: BuildingCallbacks,
  ) {
    this.world.addChild(this.roomLayer, this.agentLayer);
    this.root.addChild(this.world);
    app.stage.addChild(this.root);
    app.stage.eventMode = 'static';
    app.stage.hitArea = new Rectangle(0, 0, w, h);
    app.ticker.add(this.tick);
    // geser ke segala arah (seret / roda mouse); seretan tidak dihitung sebagai ketukan
    let drag: { x: number; y: number; moved: number } | null = null;
    app.stage.on('pointerdown', (e) => {
      drag = { x: e.global.x, y: e.global.y, moved: 0 };
      this.dragged = false;
    });
    app.stage.on('pointerup', () => (drag = null));
    app.stage.on('pointerupoutside', () => (drag = null));
    app.stage.on('pointermove', (e) => {
      if (!drag) return;
      const dx = drag.x - e.global.x;
      const dy = drag.y - e.global.y;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      if (drag.moved > 6) this.dragged = true;
      this.scroll(dy, dx);
      drag.x = e.global.x;
      drag.y = e.global.y;
    });
    app.canvas.addEventListener('wheel', this.onWheel, { passive: false });
  }

  private onWheel = (e: WheelEvent) => {
    if (this.maxScroll <= 0 && this.maxScrollX <= 0) return;
    e.preventDefault();
    const horiz = e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY);
    if (horiz) this.scroll(0, Math.sign(e.deltaX || e.deltaY) * 16);
    else this.scroll(Math.sign(e.deltaY) * 16, 0);
  };

  private scroll(dy: number, dx = 0) {
    this.scrollY = Math.max(0, Math.min(this.maxScroll, this.scrollY + dy));
    this.scrollX = Math.max(0, Math.min(this.maxScrollX, this.scrollX + dx));
    this.world.y = -Math.round(this.scrollY);
    this.world.x = -Math.round(this.scrollX);
  }

  /** Apakah gedung lebih lebar dari layar (untuk petunjuk geser). */
  get canPanX(): boolean {
    return this.maxScrollX > 0;
  }

  /** Mulai/akhiri sesi latihan langsung: idol berjalan ke ruangan lalu berlatih 10 dtk. */
  /** Apakah idol sedang digambar di gedung (sesi idol yang tidak tampil diselesaikan di luar layar). */
  isShown(id: string): boolean {
    return this.agents.has(id);
  }

  setSessions(active: Record<string, RoomId>) {
    this.activeSessions = active;
    if (this.state && this.layouts.length) this.syncAgents(this.state);
    for (const ag of this.agents.values()) {
      const room = active[ag.id];
      if (room && (!ag.session || ag.session.room !== room)) {
        const L = this.layoutOf(room);
        ag.session = { room, started: null };
        ag.phase = 'session';
        ag.mode = ag.mode === 'elevator' ? 'elevator' : 'walk';
        ag.target = { room, x: this.spot(ag.id, room, L.x + 18 + ((ag.id.charCodeAt(1) * 29) % Math.max(10, L.w - 36))), floor: L.floor };
      } else if (!room && ag.session) {
        ag.session = undefined;
        ag.bar?.clear();
        if (ag.phase === 'session') ag.phase = 'work';
        ag.wait = 0;
      }
    }
  }

  /** Popup poin skill yang naik di atas kepala idol. */
  showGains(id: string, lines: { text: string; color: string }[]) {
    const ag = this.agents.get(id);
    if (!ag) return;
    lines.forEach((l, k) => {
      const sp = new Sprite(gainTexture(l.text, l.color));
      sp.anchor.set(0.5, 1);
      sp.x = ag.sprite.x;
      sp.y = ag.sprite.y - 34 - k * 10;
      sp.zIndex = 30_000;
      this.agentLayer.addChild(sp);
      this.popups.push({ s: sp, life: 150 + k * 20, delay: k * 12 });
    });
  }

  /** Kemajuan minggu berjalan (0–1) untuk bar aktivitas di tiap ruangan. */
  setProgress(p: number) {
    this.progress = Math.max(0, Math.min(1, p));
  }

  destroy() {
    this.app.ticker.remove(this.tick);
    this.bars = [];
    this.layouts = [];
    this.app.canvas.removeEventListener('wheel', this.onWheel);
    this.root.destroy({ children: true });
  }

  update(state: GameState) {
    this.state = state;
    const rooms = roomsFor(state);
    const a = state.agencies[state.player_agency_id]!;
    const key = rooms.map((r) => `${r}${a.facilities[r as FacilityId] ?? a.facilities.building}`).join(',') + `|${Math.min(10, state.counters.trophies_total)}|${a.color}|${Math.floor(a.level / 2)}|${state.shop_sales?.[state.shop_sales.length - 1] ?? 0}`;
    if (key !== this.roomsKey) {
      this.roomsKey = key;
      this.buildRooms(state, rooms);
    }
    this.syncAgents(state);
  }

  private buildRooms(state: GameState, rooms: RoomId[]) {
    this.roomLayer.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.bars = [];
    this.counts = [];
    // HP: 2 ruangan per lantai selebar layar; layar lebar: 3 ruangan
    const perFloor = this.w > 330 ? 3 : 2;
    const W = this.w;
    const innerW = W - SHAFT_W - EDGE * 2;
    this.worldW = W;
    this.maxScrollX = Math.max(0, W - this.w);
    this.scrollX = Math.min(this.scrollX, this.maxScrollX);
    this.world.x = -this.scrollX;
    // susun lantai: lantai 0 = lobi + toko, sisanya perFloor ruangan per lantai
    const upper = rooms.filter((r) => r !== 'lobby' && r !== 'shop');
    const floorRooms: RoomId[][] = [['lobby', 'shop']];
    for (let k = 0; k < upper.length; k += perFloor) floorRooms.push(upper.slice(k, k + perFloor));
    const floors = floorRooms.length;
    // layar tinggi (tablet/desktop): ruangan ikut meninggi, maks ×1,3
    const k = Math.max(1, Math.min(1.3, (this.h - 56 - STREET_H) / (floors * FLOOR_H)));
    const heights = floorRooms.map(() => Math.round(FLOOR_H * k));
    const bodyH = heights.reduce((a, b) => a + b, 0);
    const totalH = 72 + bodyH + STREET_H;
    this.floorHeights = heights;
    this.maxScroll = Math.max(0, totalH - this.h);
    // pertama kali dibuka: tampilkan lantai dasar (lobi & toko)
    this.scrollY = this.firstBuild ? this.maxScroll : Math.min(this.scrollY, this.maxScroll);
    this.firstBuild = false;
    this.world.y = -this.scrollY;
    // langit & atap
    const sky = new Graphics();
    const skyH = Math.max(totalH, this.h);
    const roofY = Math.max(0, this.h - totalH) + 50; // ruang langit di balik deretan ikon atas
    // pemandangan senja: langit bergradasi → bulan & awan → dua lapis pegunungan → siluet kota berlampu
    const horizon = Math.max(60, Math.min(skyH - 30, roofY + 10));
    const day = isDay();
    // siang: langit biru cerah + matahari; malam: senja ungu (lebih terang dari sebelumnya) + bulan & bintang
    const P = day
      ? { sky: [0x4f9fea, 0x60aaf0, 0x72b6f4, 0x86c2f6, 0x9acdf8, 0xaed8fa, 0xc2e2fb, 0xd6ecfc, 0xffe6c0], cloud: 0xffffff, cloudA: 0.75, r1: 0x7fc49a, r2: 0x5ea67f, b1: 0x6f86b0, b2: 0x8197bf, win: 0xd8ecff, ground: 0x4f6e5c }
      : { sky: [0x2a3a7a, 0x34408a, 0x40489a, 0x5a52a8, 0x7a5aae, 0xa064a8, 0xcc6e9a, 0xf08a8a, 0xffb07a], cloud: 0xffd6e8, cloudA: 0.2, r1: 0x5b4a8a, r2: 0x46397a, b1: 0x30285a, b2: 0x3a3068, win: 0xffc857, ground: 0x2a2448 };
    const SKY = P.sky;
    SKY.forEach((c, k) => sky.rect(0, Math.floor((horizon * k) / SKY.length), W, Math.ceil(horizon / SKY.length) + 1).fill(c));
    if (!day) for (let i = 0; i < 60; i++) sky.rect((i * 97 + 13) % W, (i * 53) % Math.max(20, horizon * 0.45), 1, 1).fill({ color: 0xffffff, alpha: 0.4 + (i % 3) * 0.2 });
    const mx = W * 0.82;
    const my = Math.max(14, horizon * 0.22);
    if (day) sky.circle(mx, my, 24).fill({ color: 0xfff6b0, alpha: 0.25 }).circle(mx, my, 16).fill({ color: 0xffe680, alpha: 0.4 }).circle(mx, my, 11).fill(0xffd84a);
    else sky.circle(mx, my, 22).fill({ color: 0xfff1c7, alpha: 0.12 }).circle(mx, my, 15).fill({ color: 0xfff1c7, alpha: 0.18 }).circle(mx, my, 9).fill(0xfff4d6).circle(mx + 3, my - 2, 2).fill(0xf0dcb0);
    for (let k = 0; k < 6; k++) {
      const cx = ((k * 211 + 40) % (W + 80)) - 40;
      const cy = horizon * (0.3 + (k % 3) * 0.12);
      for (let j = 0; j < 4; j++) sky.rect(cx + j * 9 - (j % 2) * 4, cy - (j % 2) * 4, 22 - (j % 2) * 6, 6 + (j % 2) * 3).fill({ color: P.cloud, alpha: P.cloudA });
    }
    const ridge = (base: number, amp: number, freq: number, phase: number, color: number) => {
      for (let x = 0; x < W; x += 2) {
        const h = Math.round(amp * (0.55 + 0.3 * Math.sin(x * freq + phase) + 0.15 * Math.sin(x * freq * 3.1 + phase * 2)));
        sky.rect(x, base - h, 2, skyH - base + h).fill(color);
      }
    };
    ridge(horizon, 46, 0.018, 1.3, P.r1);
    ridge(horizon + 10, 30, 0.031, 4.1, P.r2);
    for (let bx = 0, k = 0; bx < W; k++) {
      const bw = 14 + ((k * 37) % 22);
      const bh = 16 + ((k * 53) % 46);
      sky.rect(bx, horizon + 22 - bh, bw, skyH).fill(k % 2 ? P.b1 : P.b2);
      for (let wy = horizon + 26 - bh; wy < horizon + 18; wy += 6)
        for (let wx = bx + 2; wx < bx + bw - 2; wx += 4) if ((wx * 7 + wy * 3 + k) % 4 === 0) sky.rect(wx, wy, 2, 2).fill({ color: (wx + wy) % 3 ? P.win : 0x8ec9ff, alpha: day ? 0.5 : 0.75 });
      bx += bw + 1;
    }
    sky.rect(0, horizon + 22, W, skyH).fill(P.ground);
    this.roomLayer.addChild(sky);
    const tier = Math.floor(state.agencies[state.player_agency_id]!.level / 2);
    const accent = state.agencies[state.player_agency_id]!.color;
    const top = roofY + 22;
    const X0 = EDGE;
    const X1 = W - EDGE;
    const body = new Graphics();
    const b = brush(body, day);
    // atap: pagar, tanaman, papan nama berwarna agensi; makin ramai tiap 2 level
    b.R(X0 - 3, top - 6, X1 - X0 + 6, 6, '#aab4c4');
    b.R(X0 - 3, top - 6, X1 - X0 + 6, 1, '#e6ecf4');
    for (let i = X0; i < X1; i += 9) b.R(i, top - 13, 1, 7, '#ffffff');
    b.R(X0, top - 14, X1 - X0, 1, '#ffffff');
    b.B(W / 2 - 30, top - 26, 60, 14, accent);
    for (let i = 0; i < 5; i++) { const a = W / 2 - 24 + i * 11; b.R(a, top - 20, 6, 2, '#ffe08a'); b.R(a + 2, top - 22, 2, 6, '#ffe08a'); }
    if (tier >= 1) { b.plant(X0 + 10, top - 6); b.plant(X1 - 18, top - 6); }
    if (tier >= 2) { const u = Math.round(W * 0.78); b.R(u, top - 30, 1, 24, '#1f1a3d'); for (let i = 0; i < 5; i++) b.R(u - 3 - i * 3, top - 30 + i, 7 + i * 6, 1, i % 2 ? '#ffffff' : '#ff4f8b'); b.B(u - 13, top - 11, 26, 3, '#57b8ff'); }
    if (tier >= 3) { b.B(W * 0.2 - 12, top - 20, 24, 13, '#e6ecf4'); b.R(W * 0.2 - 9, top - 17, 18, 8, '#37b6ea'); b.R(W * 0.2 - 6, top - 15, 6, 1, '#b9f0ff'); }
    if (tier >= 4) for (let i = X0; i < X1; i += 7) b.R(i, top - 12 + ((i / 7) % 2), 2, 2, ['#ffe08a', '#ff8fb1', '#8fd8ff'][Math.floor(i / 7) % 3]!);
    b.R(X0 - 2, top, X1 - X0 + 4, bodyH, '#27306b');
    this.top = top;
    this.layouts = [];
    // y tiap lantai (lantai 0 paling bawah)
    const yOf = (f: number) => top + heights.slice(f + 1).reduce((a, b) => a + b, 0);
    const ROOM_X = X0 + SHAFT_W;
    this.roomLayer.addChild(body);
    floorRooms.forEach((list, f) => {
      const y = yOf(f);
      const H = heights[f]!;
      // lebar ruangan berselang-seling supaya tiap lantai berbeda
      const parts = f === 0 ? [0.6, 0.4] : perFloor === 3 ? [[0.3, 0.38, 0.32], [0.38, 0.3, 0.32]][f % 2]! : [[0.45, 0.55], [0.56, 0.44]][f % 2]!;
      let x = ROOM_X;
      const slots = f === 0 ? 2 : perFloor;
      for (let k = 0; k < slots; k++) {
        const w = k === slots - 1 ? X1 - x : Math.round((X1 - ROOM_X) * parts[k]!);
        const r = list[k];
        if (r) {
          this.layouts.push({ room: r, x: x + 1, y, w: w - 2, h: H, floor: f });
          this.roomLayer.addChild(this.drawRoom(state, r, x + 1, y, w - 2, H));
          const bar = new Graphics();
          this.roomLayer.addChild(bar);
          this.bars.push({ g: bar, x: x + 2, y: y + H - SLAB + 1, w: w - 4, room: r });
        } else {
          // lahan kosong: ruang yang bisa dibangun (fasilitas baru)
          b.R(x + 1, y, w - 2, H - SLAB, '#c9d1de');
          for (let i = 0; i < w - 2; i += 12) b.R(x + 1 + i, y + H - SLAB - 6, Math.min(6, w - 2 - i), 6, '#ffc53d');
          b.R(x + w / 2 - 1, y + H / 2 - 12, 3, 15, '#8792a6');
          b.R(x + w / 2 - 7, y + H / 2 - 6, 15, 3, '#8792a6');
        }
        x += w;
      }
      paintSlab(body, X0 - 3, y + H - SLAB, X1 - X0 + 6);
      // lift
      b.R(X0, y, SHAFT_W - 1, H - SLAB, '#4a5596');
      b.B(X0 + 2, y + 9, SHAFT_W - 5, H - SLAB - 10, '#c3cbd9');
      b.R(X0 + 1 + SHAFT_W / 2 - 2, y + 9, 1, H - SLAB - 10, '#1f1a3d');
      b.R(X0 + SHAFT_W / 2 - 3, y + 3, 4, 3, '#ffc53d');
    });
    // staf: menghidupkan ruangan tanpa ikut dihitung sebagai idol
    for (const m of this.staff) m.destroy();
    this.staff = [];
    STAFF.forEach(([room, anim, at], k) => {
      const L = this.layouts.find((l) => l.room === room);
      if (!L) return;
      const app = this.staffLook(state.seed, k);
      const spr = new AnimatedSprite(ANIMATIONS[anim].frames.map((_, f) => characterTexture(app, null, anim, f)));
      spr.anchor.set(0.5, 1);
      spr.x = Math.round(L.x + L.w * at);
      spr.y = this.feetY(L) - 2;
      spr.zIndex = spr.y - 1;
      spr.animationSpeed = ANIMATIONS[anim].fps / 60;
      if (!this.cb.reduceMotion) spr.gotoAndPlay(k % spr.totalFrames);
      this.agentLayer.addChild(spr);
      this.staff.push(spr);
    });
    // pembeli di toko merch (jumlah mengikuti penjualan minggu lalu)
    for (const sh of this.shoppers) sh.g.destroy();
    this.shoppers = [];
    const shopL = this.layouts.find((l) => l.room === 'shop');
    if (shopL) {
      const units = state.shop_sales?.[state.shop_sales.length - 1] ?? 0;
      const n = Math.min(3, Math.max(units > 0 ? 1 : 0, Math.round(Math.log10(Math.max(1, units)))));
      for (let k = 0; k < n; k++) {
        const app = this.staffLook(state.seed, 40 + k);
        const g = new AnimatedSprite(ANIMATIONS.walk.frames.map((_, f) => characterTexture(app, null, 'walk', f)));
        g.anchor.set(0.5, 1);
        g.animationSpeed = ANIMATIONS.walk.fps / 60;
        const min = shopL.x + 12;
        const max = shopL.x + shopL.w - 12;
        g.x = min + ((k * 23) % Math.max(4, max - min));
        g.y = this.feetY(shopL) - 1;
        g.zIndex = g.y - 1;
        this.agentLayer.addChild(g);
        this.shoppers.push({ g, x: g.x, v: k % 2 ? 0.25 : -0.25, min, max, pause: k * 40 });
      }
    }
    // halaman: rumput, semak, trotoar, lalu jalan raya
    const gy = top + bodyH;
    const street = new Graphics();
    const q = brush(street, day);
    q.R(0, gy, W, 14, day ? '#6fd16a' : '#3c8a5c');
    for (let x = 3; x < W; x += 9) q.R(x, gy + 3 + ((x * 5) % 8), 3, 1, day ? '#a4ec8c' : '#56a870');
    for (let x = 14; x < W - 8; x += 34) { if (Math.abs(x - W * 0.3) < 16) continue; q.R(x - 7, gy - 3, 15, 8, '#1f7a45'); q.R(x - 5, gy - 6, 11, 5, '#2fa35b'); q.R(x - 3, gy - 6, 5, 2, '#7fdc85'); q.R(x + 3, gy - 2, 2, 2, '#ff8fb1'); }
    q.R(W * 0.3 - 11, gy, 22, 14, '#f3e3c8');
    q.R(0, gy + 14, W, 9, '#dfe4ef');
    for (let x = 0; x < W; x += 12) q.R(x, gy + 14, 1, 9, '#b7c0d0');
    q.R(0, gy + 22, W, 2, '#8792a6');
    q.R(0, gy + 24, W, skyH, '#565c74');
    for (let x = 4; x < W; x += 18) q.R(x, gy + 41, 9, 2, '#ffffff');
    this.roomLayer.addChild(street);
    this.cars = [];
    CARS.forEach((c, i) => {
      const g = new Graphics();
      const d = brush(g, day);
      const col = c.color ?? accent;
      d.B(0, -c.h, c.w, c.h - 3, col);
      if (c.bus) { d.R(0, -8, c.w, 2, '#ffffff'); for (let x = 3; x < c.w - 6; x += 8) d.R(x, -c.h + 3, 6, 5, day ? '#d5f1fd' : '#ffe08a'); }
      else { d.R(4, -c.h, c.w - 9, 1, lighter(col)); d.R(4, -c.h + 2, 6, 4, '#d5f1fd'); d.R(12, -c.h + 2, 6, 4, '#d5f1fd'); }
      for (const x of [4, c.w - 9]) { d.R(x, -4, 6, 5, '#1f1a3d'); d.R(x + 2, -2, 2, 2, '#c3cbd9'); }
      d.R(c.v > 0 ? c.w - 1 : 0, -6, 1, 2, '#ffe08a');
      g.y = gy + (c.v > 0 ? 52 : 37);
      g.x = (i * W * 0.6) % W;
      this.roomLayer.addChild(g);
      this.cars.push({ g, v: c.v, w: c.w });
    });
    // agen yang ruangannya hilang dipindah
    for (const ag of this.agents.values()) ag.wait = 0;
  }

  private drawRoom(state: GameState, room: RoomId, x: number, y: number, w: number, roomH: number): Container {
    const a = state.agencies[state.player_agency_id]!;
    const decor = room in DECOR_ROOMS;
    const lvl = a.facilities[room as FacilityId] ?? a.facilities.building;
    const c = new Container();
    const g = new Graphics();
    const H = roomH - SLAB;
    paintRoom(g, room, x, y, w, H, lvl, a.color, isDay());
    c.addChild(g);
    // info kecil di sudut: level & bonus latihan (jumlah orang diisi di step)
    if (a.facilities[room as FacilityId] !== undefined) {
      const fac = (a.facilities[room as FacilityId] === undefined ? 'building' : room) as FacilityId;
      const pct = roomBonusPct(a, fac);
      const lv = new Sprite(chipTexture(`LV${lvl}`, '#FFFFFF'));
      lv.x = x + 2;
      lv.y = y + 2;
      c.addChild(lv);
      if (pct > 0 && w > 84 && fac !== 'building') {
        const bonus = new Sprite(chipTexture(`+${pct}%`, '#FFE08A'));
        bonus.x = lv.x + lv.width + 1;
        bonus.y = y + 2;
        c.addChild(bonus);
      }
    }
    const count = new Sprite();
    count.anchor.set(1, 0);
    count.x = x + w - 2;
    count.y = y + 2;
    c.addChild(count);
    this.counts.push({ s: count, room, n: -1 });
    c.eventMode = 'static';
    c.cursor = 'pointer';
    c.hitArea = new Rectangle(x, y, w, H);
    c.on('pointertap', () => {
      if (this.dragged) return;
      // nama hanya muncul di ruangan yang baru diketuk
      this.named = { room, until: performance.now() + 6000 };
      if (!decor) this.cb.onRoom(room);
    });
    return c;
  }

  private layoutOf(room: RoomId): Layout {
    return this.layouts.find((l) => l.room === room) ?? this.layouts[0]!;
  }

  private texturesFor(i: Idol, anim: AnimationId, slot: 'daily' | 'practice' = 'daily'): Texture[] {
    const look = outfitSprite(i, slot);
    return ANIMATIONS[anim].frames.map((_, f) => characterTexture(i.appearance, look, anim, f, { injured: i.condition.injury_weeks > 0 }));
  }

  private setAnim(ag: Agent, i: Idol, anim: AnimationId) {
    // outfit latihan saat sesi/latihan di ruang latihan, outfit harian di tempat lain
    const slot = ag.session || (ag.phase === 'work' && PRACTICE_ROOMS.has(ag.target.room)) ? 'practice' : 'daily';
    if (ag.anim === anim && !ag.dirty && ag.slot === slot) return;
    ag.anim = anim;
    ag.slot = slot;
    ag.dirty = false;
    ag.sprite.textures = this.texturesFor(i, anim, slot);
    ag.sprite.animationSpeed = ANIMATIONS[anim].fps / 60;
    if (!this.cb.reduceMotion) ag.sprite.play();
    else ag.sprite.gotoAndStop(0);
  }

  private syncAgents(state: GameState) {
    const { shown: idols, hidden } = visibleRoster(state, this.activeSessions);
    this.cb.onHidden?.(hidden.length);
    const alive = new Set(idols.map((i) => i.id));
    for (const [id, ag] of this.agents)
      if (!alive.has(id)) {
        ag.sprite.destroy();
        ag.emote?.destroy();
        ag.tag?.destroy();
        ag.bar?.destroy();
        this.agents.delete(id);
      }
    idols.forEach((i, k) => {
      const t = activityTarget(state, i);
      const L = this.layoutOf(t.room);
      const tx = this.spot(i.id, t.room, L.x + 18 + ((k * 37) % Math.max(10, L.w - 36)));
      const look = JSON.stringify([i.appearance, i.equipped_outfit_id, i.custom_outfit, i.style_slots?.practice, i.condition.injury_weeks > 0]);
      let ag = this.agents.get(i.id);
      if (!ag) {
        const lobby = this.layoutOf('lobby');
        const spr = new AnimatedSprite(this.texturesFor(i, 'idle'));
        spr.anchor.set(0.5, 1);
        spr.eventMode = 'static';
        spr.cursor = 'pointer';
        spr.hitArea = new Rectangle(-8, -28, 16, 28);
        spr.on('pointertap', (e) => {
          e.stopPropagation();
          if (this.dragged) return;
          this.cb.onIdol(i.id);
        });
        this.agentLayer.addChild(spr);
        const tag = new Sprite(nameTagTexture(i.stage_name, i.status === 'active'));
        tag.anchor.set(0.5, 1);
        this.agentLayer.addChild(tag);
        const bar = new Graphics();
        this.agentLayer.addChild(bar);
        ag = { id: i.id, sprite: spr, floor: lobby.floor, x: lobby.x + 20 + k * 6, target: { room: t.room, x: tx, floor: L.floor }, anim: 'idle', mode: 'walk', timer: 0, wait: 0, look: '', emoteTimer: 0, dirty: false, tag, phase: 'work', breakAnim: 'idle', bar };
        this.agents.set(i.id, ag);
      }
      if (ag.look !== look) {
        ag.look = look;
        ag.dirty = true;
      }
      if (ag.phase === 'work' && (ag.target.room !== t.room || ag.wait === 0)) {
        ag.target = { room: t.room, x: tx, floor: L.floor };
        ag.mode = 'walk';
        ag.wait = 1;
      }
    });
  }

  /** Pilih ruangan istirahat sesuai kebutuhan: lelah → asrama, lapar/biasa → lobi/kantin, stres → CEO/konseling, kadang ke toko. */
  private breakRoom(state: GameState, i: Idol, ag: Agent): { room: RoomId; anim: AnimationId } {
    const has = new Set(this.layouts.map((l) => l.room));
    const r = ((ag.id.charCodeAt(1) * 31 + Math.floor(performance.now() / 7000)) % 100) / 100;
    if (i.condition.stamina < 35) return { room: 'dorm', anim: 'sleep' };
    if (i.condition.stress > 60) return has.has('counseling') && r < 0.5 ? { room: 'counseling', anim: 'sit' } : { room: 'office', anim: 'idle' };
    if (has.has('cafeteria') && r < 0.25) return { room: 'cafeteria', anim: 'eat' };
    if (r < 0.37) return { room: 'shop', anim: 'idle' };
    if (has.has('stage') && r < 0.52) return { room: 'stage', anim: 'dance-2' };
    if (has.has('lounge') && r < 0.66) return { room: 'lounge', anim: 'sit' };
    if (has.has('salon') && r < 0.76) return { room: 'salon', anim: 'wave' };
    return { room: 'lobby', anim: r < 0.88 ? 'idle' : 'sit' };
  }

  private feetY(L: Layout): number {
    return L.y + L.h - SLAB - 1;
  }

  /** Titik berdiri terdekat dari x yang berjarak dari tujuan idol lain di ruangan yang sama. */
  private spot(id: string, room: RoomId, x: number): number {
    const L = this.layoutOf(room);
    const taken = [...this.agents.values()].filter((o) => o.id !== id && o.target.room === room).map((o) => o.target.x);
    return nearestFree(x, L.x + 14, L.x + L.w - 14, taken);
  }

  private floorY(floor: number): number {
    return this.feetY(this.layouts.find((l) => l.floor === floor) ?? this.layouts[0]!);
  }

  private staffLook(seed: number, k: number) {
    return makeAppearance(makeRng((seed ^ (k * 7919 + 131)) >>> 0), k % 2 ? 'male' : 'female', 'KR');
  }

  private roomAt(ag: Agent): RoomId | undefined {
    return this.layouts.find((l) => l.floor === ag.floor && ag.x >= l.x - 1 && ag.x <= l.x + l.w + 1)?.room;
  }

  private showEmote(ag: Agent, id: EmoteId) {
    if (this.cb.reduceMotion) return;
    ag.emote?.destroy();
    const e = EMOTES[id];
    const s = new Sprite(renderTemplate(e.template, { primary: e.primary, secondary: '#8FD3FF' }));
    s.anchor.set(0.5, 1);
    this.agentLayer.addChild(s);
    ag.emote = s;
    ag.emoteTimer = 120;
  }

  private step(dt: number) {
    const state = this.state;
    if (!state || !this.layouts.length) return;
    const speed = this.cb.reduceMotion ? 3 : 0.6;
    for (const ag of this.agents.values()) {
      const i = state.idols[ag.id];
      if (!i) continue;
      const target = activityTarget(state, i);
      if (ag.mode === 'elevator') {
        ag.timer -= dt;
        ag.sprite.visible = false;
        if (ag.timer <= 0) {
          ag.floor = ag.target.floor;
          ag.sprite.visible = true;
          ag.mode = 'walk';
        }
      } else if (ag.mode === 'walk') {
        const shaftX = EDGE + SHAFT_W / 2;
        const goalX = ag.floor === ag.target.floor ? ag.target.x : shaftX;
        const dx = goalX - ag.x;
        if (Math.abs(dx) <= speed * dt + 0.5) {
          ag.x = goalX;
          if (ag.floor !== ag.target.floor) {
            ag.mode = 'elevator';
            ag.timer = 40 + Math.abs(ag.floor - ag.target.floor) * 15;
          } else {
            ag.mode = 'act';
            if (ag.phase === 'session' && ag.session) {
              ag.session.started = performance.now();
              this.setAnim(ag, i, SESSION_ANIM[ag.session.room] ?? 'sing');
              this.showEmote(ag, 'exclaim');
            } else if (ag.phase === 'break') {
              ag.timer = 300 + ((ag.id.charCodeAt(1) * 23) % 240);
              this.setAnim(ag, i, ag.breakAnim);
              // sosialisasi: ngobrol dengan idol/trainee lain yang sedang istirahat di dekatnya
              if (['lobby', 'cafeteria', 'shop', 'lounge', 'salon'].includes(ag.target.room)) {
                const mate = [...this.agents.values()].find((o) => o !== ag && o.phase === 'break' && o.mode === 'act' && o.floor === ag.floor && Math.abs(o.x - ag.x) < 36);
                if (mate) {
                  const bd = bond(state, ag.id, mate.id);
                  const rel = bd.dating ? 100 : bd.rel;
                  ag.mode = 'chat';
                  mate.mode = 'chat';
                  ag.sprite.scale.x = mate.x < ag.x ? -1 : 1;
                  mate.sprite.scale.x = -ag.sprite.scale.x;
                  this.setAnim(ag, i, 'idle');
                  this.showEmote(ag, rel >= 60 ? 'heart' : rel < -40 ? 'lightning' : rel < 0 ? 'sweat' : ag.id < mate.id ? 'music' : 'star');
                  if (performance.now() - this.lastChat > 15_000) {
                    this.lastChat = performance.now();
                    this.cb.onChat?.(ag.id, mate.id, rel);
                  }
                  const mi = state.idols[mate.id];
                  if (mi) this.setAnim(mate, mi, 'wave');
                }
              }
            } else {
              ag.timer = 300 + ((ag.id.charCodeAt(1) * 37) % 360);
              this.setAnim(ag, i, target.anim);
              if (target.emote) this.showEmote(ag, target.emote);
            }
          }
        } else {
          ag.x += Math.sign(dx) * speed * dt;
          this.setAnim(ag, i, 'walk');
          ag.sprite.scale.x = dx < 0 ? -1 : 1;
        }
      } else if (ag.mode === 'act' || ag.mode === 'chat') {
        if (ag.phase === 'session' && ag.session) {
          // sesi latihan: bar 10 dtk di atas kepala
          const p = ag.session.started === null ? 0 : Math.min(1, (performance.now() - ag.session.started) / SESSION_MS);
          ag.bar?.clear().rect(Math.round(ag.x) - 10, this.floorY(ag.floor) - 47, 20, 4).fill(0x1b1429).rect(Math.round(ag.x) - 9, this.floorY(ag.floor) - 46, Math.max(1, Math.round(18 * p)), 2).fill(0xffc857);
          if (p >= 1) {
            ag.session = undefined;
            ag.phase = 'work';
            ag.bar?.clear();
            ag.wait = 0;
            ag.mode = 'walk';
            this.cb.onSessionDone?.(ag.id);
          }
        } else {
          ag.timer -= dt;
          const want = ag.phase === 'break' ? (ag.mode === 'chat' ? ag.anim : ag.breakAnim) : target.anim;
          if ((ag.anim !== want || ag.dirty) && ag.mode === 'act') this.setAnim(ag, i, want);
          if (ag.timer <= 0) {
            if (ag.phase === 'work' && i.activity !== 'rest') {
              // waktu istirahat: pindah ruangan sendiri sesuai kebutuhan
              const dest = this.breakRoom(state, i, ag);
              const L = this.layoutOf(dest.room);
              ag.phase = 'break';
              ag.breakAnim = dest.anim;
              ag.mode = 'walk';
              ag.target = { room: dest.room, x: this.spot(ag.id, dest.room, L.x + 14 + ((ag.id.charCodeAt(1) * 41 + Math.round(ag.x)) % Math.max(10, L.w - 28))), floor: L.floor };
            } else {
              const L = this.layoutOf(target.room);
              ag.phase = 'work';
              ag.mode = 'walk';
              ag.target = { room: target.room, x: this.spot(ag.id, target.room, L.x + 18 + Math.floor(((ag.x * 13 + dt * 7) % Math.max(10, L.w - 36)))), floor: L.floor };
            }
          }
        }
      }
      ag.sprite.x = Math.round(ag.x);
      ag.sprite.y = this.floorY(ag.floor);
      if (ag.tag) {
        ag.tag.x = ag.sprite.x;
        ag.tag.y = ag.sprite.y - 31;
        ag.tag.visible = ag.sprite.visible && !!this.named && performance.now() < this.named.until && (ag.phase === 'session' || this.roomAt(ag) === this.named.room);
      }
      if (ag.emote) {
        ag.emote.x = ag.sprite.x + 8;
        ag.emote.y = ag.sprite.y - 30;
        ag.emote.visible = ag.sprite.visible;
        ag.emoteTimer -= dt;
        if (ag.emoteTimer <= 0) {
          ag.emote.destroy();
          ag.emote = undefined;
        }
      }
    }
    // pembeli toko berjalan bolak-balik & berhenti melihat rak
    for (const sh of this.shoppers) {
      if (this.cb.reduceMotion) break;
      if (sh.pause > 0) {
        sh.pause -= dt;
        continue;
      }
      sh.x += sh.v * dt;
      if (sh.x < sh.min || sh.x > sh.max) {
        sh.v = -sh.v;
        sh.pause = 60 + ((Math.round(sh.x) * 7) % 120);
      }
      sh.g.x = Math.round(sh.x);
      sh.g.scale.x = sh.v < 0 ? -1 : 1;
    }
    // popup poin skill naik & memudar
    for (let k = this.popups.length - 1; k >= 0; k--) {
      const p = this.popups[k]!;
      if (p.delay > 0) {
        p.delay -= dt;
        p.s.visible = false;
        continue;
      }
      p.s.visible = true;
      p.life -= dt;
      p.s.y -= 0.15 * dt;
      p.s.alpha = Math.min(1, p.life / 40);
      if (p.life <= 0) {
        p.s.destroy();
        this.popups.splice(k, 1);
      }
    }
    // lalu lintas di depan gedung
    if (!this.cb.reduceMotion)
      for (const c of this.cars) {
        const x = c.g.x + c.v * dt;
        c.g.x = x > this.worldW + 60 ? -c.w - 40 : x < -c.w - 60 ? this.worldW + 40 : x;
      }
    // jumlah orang & bar aktivitas tiap ruangan
    const busy = new Set<RoomId | undefined>();
    const people: Partial<Record<RoomId, number>> = {};
    for (const a of this.agents.values()) {
      const room = a.sprite.visible ? this.roomAt(a) : undefined;
      if (!room) continue;
      people[room] = (people[room] ?? 0) + 1;
      if (a.mode === 'act') busy.add(room);
    }
    for (const c of this.counts) {
      const n = people[c.room] ?? 0;
      if (n === c.n) continue;
      c.n = n;
      c.s.visible = n > 0;
      if (n > 0) c.s.texture = chipTexture(`${n}`, '#8DFFAE', true);
    }
    for (const b of this.bars) {
      if (b.g.destroyed) continue;
      b.g.clear();
      if (!busy.has(b.room)) continue;
      b.g.rect(b.x, b.y, b.w, 3).fill(0x1f1a3d).rect(b.x, b.y, Math.max(1, Math.round(b.w * this.progress)), 3).fill(0x43c95a);
    }
    // urutan gambar: yang lebih bawah di depan
    // label nama yang bertumpuk dinaikkan bergantian agar tetap terbaca
    const tagged = [...this.agents.values()].filter((a) => a.tag?.visible).sort((a, b) => a.floor - b.floor || a.sprite.x - b.sprite.x);
    let prevFloor = -1;
    let rights = [-999, -999, -999];
    for (const ag of tagged) {
      const tag = ag.tag!;
      if (ag.floor !== prevFloor) {
        rights = [-999, -999, -999];
        prevFloor = ag.floor;
      }
      const half = tag.width / 2;
      const lvl = rights.findIndex((r) => tag.x - half > r + 1);
      // lebih dari 3 label bertumpuk: sembunyikan sisanya agar tidak jadi tumpukan tak terbaca
      if (lvl < 0) { tag.visible = false; continue; }
      rights[lvl] = tag.x + half;
      tag.y -= lvl * 11;
    }
    for (const ag of this.agents.values()) {
      ag.sprite.zIndex = ag.sprite.y;
      if (ag.tag) ag.tag.zIndex = 10_000 + ag.tag.y;
      if (ag.emote) ag.emote.zIndex = 20_000;
      if (ag.bar) ag.bar.zIndex = 25_000;
    }
    this.agentLayer.sortableChildren = true;
  }
}
