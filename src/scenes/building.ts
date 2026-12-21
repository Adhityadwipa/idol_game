// Adegan utama: gedung agensi potongan samping (VISUAL_SPEC §4, §4.1).
import { AnimatedSprite, Container, Graphics, Rectangle, Sprite, type Application, type Texture } from 'pixi.js';
import type { Activity, FacilityId, GameState, Idol } from '@/engine';
import { isUnfocusedIdol } from '@/engine/focus';
import { bond } from '@/engine/romance';
import { outfitSprite } from '@/engine/style';
import { ANIMATIONS, type AnimationId } from '@/sprites/body/anchors';
import { EMOTES, type EmoteId } from '@/sprites/emotes';
import { iconColors, iconTemplate } from '@/sprites/icons';
import { bufferTexture, characterTexture, renderTemplate } from '@/sprites/render';
import { drawText, textWidth } from '@/sprites/assets';
import { PixelBuffer } from '@/sprites/buffer';
import { isDay } from '@/ui/daytime';
import { darken, hexToRgba, mix } from '@/sprites/color';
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

export type RoomId = 'lobby' | 'office' | 'shop' | FacilityId;

interface RoomDef {
  id: RoomId;
  wall: number;
  wall2: number;
  floor: number;
  icon: string;
}

const ROOMS: Record<string, RoomDef> = {
  lobby: { id: 'lobby', wall: 0x4b3a6b, wall2: 0x5a4880, floor: 0x9a6b47, icon: 'home' },
  office: { id: 'office', wall: 0x2e4a6b, wall2: 0x355878, floor: 0x6b4a2f, icon: 'crown' },
  shop: { id: 'shop', wall: 0xf4d9e6, wall2: 0xfbe6ef, floor: 0xd8c8ee, icon: 'gift' },
  dance: { id: 'dance', wall: 0x3a5d7a, wall2: 0x44698a, floor: 0xc08a52, icon: 'dance-shoe' },
  vocal: { id: 'vocal', wall: 0x6b3a5a, wall2: 0x7a4569, floor: 0x7a5236, icon: 'mic' },
  dorm: { id: 'dorm', wall: 0x5a4a7a, wall2: 0x66568a, floor: 0x8a6a8a, icon: 'heart' },
  rap: { id: 'rap', wall: 0x3a3a48, wall2: 0x454556, floor: 0x55555f, icon: 'music' },
  studio: { id: 'studio', wall: 0x2f3e5a, wall2: 0x384a6b, floor: 0x4a3a2f, icon: 'album' },
  gym: { id: 'gym', wall: 0x3a6b5a, wall2: 0x45796a, floor: 0x4a4a55, icon: 'stamina' },
  cafeteria: { id: 'cafeteria', wall: 0x7a5a3a, wall2: 0x8a6a45, floor: 0xb89a6a, icon: 'star' },
  counseling: { id: 'counseling', wall: 0x4a6b6b, wall2: 0x557a7a, floor: 0x8a7a6a, icon: 'mood' },
  content: { id: 'content', wall: 0x6b4a3a, wall2: 0x7a5545, floor: 0x5a4a5a, icon: 'camera' },
};

export const FLOOR_H = 56;
/** Lantai dasar (lobi utama + toko) lebih tinggi: ruangan terbesar. */
export const GROUND_H = 78;
const SHAFT_W = 26;

/** Ruangan yang ada: dasar (lvl 0) + fasilitas yang sudah dibuka. */
export function roomsFor(state: GameState): RoomId[] {
  const f = state.agencies[state.player_agency_id]!.facilities;
  // lantai 1: lobi + toko; lalu ruang CEO, ruang latihan, fasilitas, asrama paling atas
  const extra = (['rap', 'studio', 'gym', 'cafeteria', 'counseling', 'content'] as const).filter((r) => f[r] > 0);
  return ['lobby', 'shop', 'office', 'vocal', 'dance', ...extra, 'dorm'];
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

export interface BuildingCallbacks {
  onIdol: (id: string) => void;
  onRoom: (room: RoomId) => void;
  /** Sesi latihan 10 dtk selesai (idol sudah di ruangan selama 10 dtk). */
  onSessionDone?: (id: string) => void;
  /** Jumlah trainee yang tetap berlatih tapi tidak digambar (batas tampilan). */
  onHidden?: (n: number) => void;
  reduceMotion: boolean;
}

/** Maksimal trainee yang digambar di gedung; sisanya tetap berlatih (dihitung engine) tanpa tampil. */
export const MAX_VISIBLE_TRAINEES = 5;
const PRACTICE_ROOMS = new Set<string>(['vocal', 'dance', 'rap', 'studio', 'gym', 'content']);

/** Pilih idol yang ditampilkan: semua idol debut + maks. 5 trainee (yang sedang sesi latihan diutamakan). */
export function visibleRoster(state: GameState, sessions: Record<string, unknown> = {}): { shown: Idol[]; hidden: Idol[] } {
  // hanya anggota grup fokus (maks 2) + trainee yang tampil; grup lain diam
  const mine = Object.values(state.idols).filter((i) => i.agency_id === state.player_agency_id && ['trainee', 'active', 'hiatus', 'military'].includes(i.status) && !isUnfocusedIdol(state, i));
  const trainees = mine.filter((i) => i.status === 'trainee').sort((a, b) => Number(!!sessions[b.id]) - Number(!!sessions[a.id]) || a.id.localeCompare(b.id));
  const shownT = new Set(trainees.slice(0, MAX_VISIBLE_TRAINEES).map((i) => i.id));
  return { shown: mine.filter((i) => i.status !== 'trainee' || shownT.has(i.id)), hidden: trainees.filter((i) => !shownT.has(i.id)) };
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
  private shoppers: { g: Graphics; x: number; v: number; min: number; max: number; pause: number }[] = [];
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
        ag.target = { room, x: L.x + 18 + ((ag.id.charCodeAt(1) * 29) % Math.max(10, L.w - 36)), floor: L.floor };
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
    const key = rooms.map((r) => `${r}${r === 'lobby' || r === 'office' ? a.facilities.building : a.facilities[r as FacilityId]}`).join(',') + `|${Math.min(10, state.counters.trophies_total)}|${a.color}|${Math.floor(a.level / 2)}|${state.shop_sales?.[state.shop_sales.length - 1] ?? 0}`;
    if (key !== this.roomsKey) {
      this.roomsKey = key;
      this.buildRooms(state, rooms);
    }
    this.syncAgents(state);
  }

  private buildRooms(state: GameState, rooms: RoomId[]) {
    this.roomLayer.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.shoppers = [];
    this.bars = [];
    // gedung melebar: 3 ruangan per lantai (lebar tetap), digeser bila lebih lebar dari layar
    const perFloor = 3;
    const ROOM_W = 120;
    const innerW = Math.max(this.w - SHAFT_W - 16, perFloor * ROOM_W);
    const W = innerW + SHAFT_W + 16;
    this.worldW = W;
    this.maxScrollX = Math.max(0, W - this.w);
    this.scrollX = Math.min(this.scrollX, this.maxScrollX);
    this.world.x = -this.scrollX;
    // susun lantai: lantai 0 = lobi + toko, sisanya perFloor ruangan per lantai
    const upper = rooms.filter((r) => r !== 'lobby' && r !== 'shop');
    const floorRooms: RoomId[][] = [['lobby', 'shop']];
    for (let k = 0; k < upper.length; k += perFloor) floorRooms.push(upper.slice(k, k + perFloor));
    const floors = floorRooms.length;
    const baseH = floorRooms.map((_, f) => (f === 0 ? GROUND_H : FLOOR_H));
    // layar tinggi (tablet/desktop): ruangan ikut meninggi agar gedung mengisi layar, maks ×1,6
    const k = Math.max(1, Math.min(1.6, (this.h - 56 - 30) / baseH.reduce((a, b) => a + b, 0)));
    const heights = baseH.map((v) => Math.round(v * k));
    const bodyH = heights.reduce((a, b) => a + b, 0);
    const totalH = bodyH + 56;
    this.floorHeights = heights;
    this.maxScroll = Math.max(0, totalH - this.h);
    // pertama kali dibuka: tampilkan lantai dasar (lobi & toko)
    this.scrollY = this.firstBuild ? this.maxScroll : Math.min(this.scrollY, this.maxScroll);
    this.firstBuild = false;
    this.world.y = -this.scrollY;
    // langit & atap
    const sky = new Graphics();
    const skyH = Math.max(totalH, this.h);
    const roofY = Math.max(0, this.h - totalH) + 4;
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
    const roof = new Graphics();
    roof.rect(8, roofY + 8, W - 16, 14).fill(0x2e2244);
    roof.rect(8, roofY + 8, W - 16, 2).fill(0x7a5fa3);
    const accent = parseInt(state.agencies[state.player_agency_id]!.color.slice(1), 16);
    roof.rect(W / 2 - 40, roofY, 80, 10).fill(accent);
    roof.rect(W / 2 - 38, roofY + 2, 76, 6).fill(0xf4eeff);
    roof.rect(W / 2 - 30, roofY + 4, 60, 2).fill(accent);
    // atap naik kelas tiap 2 level: lampu atap → taman atap → neon → lampu sorot
    if (tier >= 1) for (let lx = 16; lx < W - 16; lx += 24) roof.rect(lx, roofY + 8, 2, 2).fill(0xffe8a0);
    if (tier >= 2) for (let px = 24; px < W - 24; px += 52) roof.rect(px, roofY + 2, 10, 6).fill(0x3fa86a).rect(px + 2, roofY - 2, 6, 4).fill(0x5ed6a0);
    if (tier >= 3) roof.rect(W / 2 - 44, roofY - 2, 88, 14).stroke({ color: accent, width: 2, alpha: 0.9 });
    if (tier >= 4) roof.rect(8, roofY + 8, W - 16, 1).fill({ color: 0xffc857, alpha: 0.9 });
    if (tier >= 5)
      for (const sx of [W * 0.2, W * 0.8]) roof.poly([sx - 2, roofY + 8, sx + 2, roofY + 8, sx + 40, Math.max(0, roofY - 90), sx - 40, Math.max(0, roofY - 90)]).fill({ color: 0xfff1c7, alpha: 0.08 });
    this.roomLayer.addChild(roof);
    const top = roofY + 22;
    this.top = top;
    this.layouts = [];
    // y tiap lantai (lantai 0 paling bawah)
    const yOf = (f: number) => top + heights.slice(f + 1).reduce((a, b) => a + b, 0);
    floorRooms.forEach((list, f) => {
      const y = yOf(f);
      const H = heights[f]!;
      // lantai dasar: lobi 64% lebar, toko 36%
      const widths = f === 0 ? [Math.round(innerW * 0.64), innerW - Math.round(innerW * 0.64)] : list.map(() => Math.floor(innerW / perFloor));
      let x = 8 + SHAFT_W;
      list.forEach((r, k) => {
        const w = widths[k]!;
        this.layouts.push({ room: r, x, y, w, h: H, floor: f });
        this.roomLayer.addChild(this.drawRoom(state, r, x, y, w, H));
        // pencahayaan ruangan: sorot lampu hangat dari plafon + bayangan lembut di lantai
        const light = new Graphics();
        for (let k = 0; k < 6; k++) light.rect(x + w * (0.2 - k * 0.03), y + 2 + k * 6, w * (0.6 + k * 0.06), 6).fill({ color: 0xfff1c7, alpha: 0.07 - k * 0.01 });
        light.rect(x, y, w, 1).fill({ color: 0xffffff, alpha: 0.25 });
        for (let k = 0; k < 4; k++) light.rect(x, y + H - 14 + k * 3, w, 3).fill({ color: 0x000000, alpha: 0.05 + k * 0.04 });
        light.rect(x, y, 3, H).fill({ color: 0x000000, alpha: 0.18 });
        // tampilan interior naik kelas tiap 2 level agensi
        const fy = y + H - 12;
        if (tier >= 1) light.rect(x, fy - 3, w, 3).fill({ color: 0x1b1429, alpha: 0.35 }).rect(x, fy - 3, w, 1).fill({ color: 0xffffff, alpha: 0.2 });
        if (tier >= 2) {
          light.rect(x, y + 1, w, 3).fill({ color: 0xffffff, alpha: 0.12 });
          for (let px = x + 10; px < x + w - 14; px += 26) light.rect(px, y + 14, 18, fy - y - 22).stroke({ color: 0xffffff, alpha: 0.08, width: 1 });
        }
        if (tier >= 3) for (let px = x; px < x + w; px += 8) light.rect(px, fy, 4, 4).fill({ color: 0xffffff, alpha: ((px - x) / 8) % 2 ? 0.05 : 0.14 });
        if (tier >= 4) light.rect(x, y + 4, w, 1).fill({ color: 0xffc857, alpha: 0.6 }).rect(x, fy - 4, w, 1).fill({ color: 0xffc857, alpha: 0.5 });
        if (tier >= 5)
          for (let px = x + 24; px < x + w - 8; px += 64) light.circle(px, y + 18, 6).fill({ color: 0xfff1c7, alpha: 0.12 }).rect(px - 1, y + 16, 3, 4).fill(0xffe8a0);
        this.roomLayer.addChild(light);
        const bar = new Graphics();
        this.roomLayer.addChild(bar);
        this.bars.push({ g: bar, x: x + w - 34, y: y + 4, w: 30, room: r });
        x += w;
      });
      // slot kosong di lantai atas: ruang yang bisa dibangun (fasilitas baru)
      if (f > 0)
        for (let k = list.length; k < perFloor; k++) {
          const w = widths[0]!;
          const g = new Graphics();
          g.rect(x, y, w, H - 4).fill({ color: 0x241a36, alpha: 0.6 });
          for (let dx = 0; dx < w; dx += 8) g.rect(x + dx, y, 4, 2).fill(0x4b3a6b).rect(x + dx, y + H - 6, 4, 2).fill(0x4b3a6b);
          g.rect(x, y + H - 4, w, 4).fill(0x2e2244);
          g.rect(x + w / 2 - 1, y + H / 2 - 9, 2, 14).fill(0x7a5fa3).rect(x + w / 2 - 7, y + H / 2 - 3, 14, 2).fill(0x7a5fa3);
          g.rect(x - 1, y, 1, H).fill(0x1b1429);
          this.roomLayer.addChild(g);
          x += w;
        }
    });
    // pembeli di toko merch (jumlah mengikuti penjualan minggu lalu)
    for (const sh of this.shoppers) sh.g.destroy();
    this.shoppers = [];
    const shopL = this.layouts.find((l) => l.room === 'shop');
    if (shopL) {
      const units = state.shop_sales?.[state.shop_sales.length - 1] ?? 0;
      const n = Math.min(5, Math.max(units > 0 ? 1 : 0, Math.round(Math.log10(Math.max(1, units)) * 1.6)));
      const fy = shopL.y + shopL.h - 4 - 7;
      for (let k = 0; k < n; k++) {
        const col = [0xff6fa8, 0x4fa3ff, 0x5ed6a0, 0xffc857, 0xa06cff][k % 5]!;
        const g = new Graphics()
          .rect(-3, -10, 7, 8).fill(col)
          .circle(0, -14, 3.5).fill(0xf2c9a0)
          .rect(-3, -18, 7, 3).fill([0x3b2a2a, 0x2b1d16, 0x6b4226, 0xb39ddb][k % 4]!)
          .rect(-3, -2, 2, 3).fill(0x2e2244).rect(1, -2, 2, 3).fill(0x2e2244)
          .rect(3, -9, 3, 4).fill(0xffffff);
        g.y = fy + 7;
        const min = shopL.x + 8;
        const max = shopL.x + shopL.w - 34;
        g.x = min + ((k * 23) % Math.max(4, max - min));
        this.roomLayer.addChild(g);
        this.shoppers.push({ g, x: g.x, v: k % 2 ? 0.25 : -0.25, min, max, pause: k * 40 });
      }
    }
    // lift
    const shaft = new Graphics();
    shaft.rect(8, top, SHAFT_W, bodyH).fill(0x2a2038);
    for (let f = 0; f < floors; f++) {
      const y = yOf(f);
      const H = heights[f]!;
      shaft.rect(12, y + H - 38, SHAFT_W - 8, 34).fill(0x7a7890);
      shaft.rect(12 + (SHAFT_W - 8) / 2, y + H - 38, 1, 34).fill(0x4a4858);
      shaft.rect(14, y + H - 44, 4, 3).fill(0xffc857);
      shaft.rect(8, y + H - 4, SHAFT_W, 4).fill(0x4b3a6b);
    }
    this.roomLayer.addChild(shaft);
    // tanah
    const ground = new Graphics();
    ground.rect(0, top + bodyH, W, 40).fill(0x2fa8a0);
    ground.rect(0, top + bodyH, W, 2).fill(0x5ed6a0);
    const gy = top + bodyH;
    ground.rect(0, gy + 14, W, 12).fill(0x4a4458);
    for (let x = 4; x < W; x += 14) ground.rect(x, gy + 19, 7, 2).fill(0xf4eeff);
    for (let x = 18; x < W; x += 46) {
      ground.rect(x + 5, gy - 2, 2, 8).fill(0x6b4a2f);
      ground.circle(x + 6, gy - 6, 7).fill(0x2fa8a0);
      ground.circle(x + 4, gy - 8, 4).fill(0x5ed6a0);
    }
    this.roomLayer.addChild(ground);
    // agen yang ruangannya hilang dipindah
    for (const ag of this.agents.values()) ag.wait = 0;
  }

  private drawRoom(state: GameState, room: RoomId, x: number, y: number, w: number, roomH: number): Container {
    const d = ROOMS[room]!;
    const a = state.agencies[state.player_agency_id]!;
    const lvl = room === 'lobby' || room === 'office' || room === 'shop' ? a.facilities.building : a.facilities[room as FacilityId];
    const c = new Container();
    const g = new Graphics();
    const H = roomH - 4;
    g.rect(x, y, w, H).fill(d.wall);
    for (let sx = x + 4; sx < x + w; sx += 12) g.rect(sx, y, 6, H - 10).fill(d.wall2);
    g.rect(x, y + H - 8, w, 8).fill(d.floor);
    for (let sx = x; sx < x + w; sx += 10) g.rect(sx, y + H - 8, 1, 8).fill({ color: 0x000000, alpha: 0.12 });
    g.rect(x, y + H - 9, w, 1).fill({ color: 0xffffff, alpha: 0.15 });
    g.rect(x - 1, y, 1, H).fill(0x1b1429);
    g.rect(x + w - 1, y, 2, H).fill(0x1b1429);
    g.rect(x, y + H, w, 4).fill(0x2e2244);
    // lampu plafon
    g.rect(x + w / 2 - 6, y, 12, 2).fill(0xfff3b0);
    g.poly([x + w / 2 - 6, y + 2, x + w / 2 + 6, y + 2, x + w / 2 + 22, y + H - 8, x + w / 2 - 22, y + H - 8]).fill({ color: 0xfff3b0, alpha: 0.05 + lvl * 0.01 });
    const fy = y + H - 8; // garis lantai
    const P = (px: number, py: number, pw: number, ph: number, col: number, al = 1) => g.rect(x + px, py, pw, ph).fill({ color: col, alpha: al });
    switch (room) {
      case 'lobby': {
        // lobi utama: logo besar, lampu gantung, resepsionis, sofa, rak trofi, tanaman, layar promosi
        const acc = parseInt(a.color.slice(1), 16);
        P(w / 2 - 26, y + 6, 52, 14, acc);
        P(w / 2 - 24, y + 8, 48, 10, 0xf4eeff);
        P(w / 2 - 16, y + 11, 32, 4, acc);
        P(w / 2 - 1, y, 2, 6, 0xd4af37);
        P(w / 2 - 9, y + 22, 18, 3, 0xffe680);
        for (let k = 0; k < 4; k++) P(w / 2 - 8 + k * 5, y + 25, 2, 3, 0xfff6a8);
        // meja resepsionis + staf
        P(10, fy - 16, 34, 16, 0xf4eeff);
        P(10, fy - 18, 34, 3, acc);
        P(24, fy - 26, 6, 6, 0xf2c9a0);
        P(23, fy - 28, 8, 3, 0x3b2a2a);
        P(22, fy - 20, 10, 4, 0x2b5fd9);
        // layar promosi grup
        P(52, y + 26, 30, 18, 0x1b1429);
        P(54, y + 28, 26, 14, 0x4fa3ff);
        P(58, y + 31, 10, 8, 0xff6fa8);
        // sofa tamu & meja kecil
        P(w - 70, fy - 9, 40, 9, 0xff6fa8);
        P(w - 70, fy - 14, 40, 5, 0xe0475b);
        P(w - 74, fy - 12, 4, 12, 0xe0475b);
        P(w - 30, fy - 12, 4, 12, 0xe0475b);
        P(w - 22, fy - 6, 12, 6, 0x9a6b47);
        // tanaman pot
        P(w - 8, fy - 8, 6, 8, 0x8a5a2b);
        P(w - 10, fy - 18, 10, 10, 0x2fa8a0);
        // rak trofi
        const tr = Math.min(10, state.counters.trophies_total);
        P(88, fy - 26, Math.max(30, tr * 7 + 4), 2, 0x6b4a2f);
        for (let t = 0; t < tr; t++) {
          P(90 + t * 7, fy - 32, 5, 4, 0xffc857);
          P(91 + t * 7, fy - 28, 3, 2, 0xd4af37);
        }
        break;
      }
      case 'shop': {
        // toko merchandise: etalase kaca, rak album & lightstick, boneka, kasir
        const acc = parseInt(a.color.slice(1), 16);
        P(4, y + 4, w - 8, 10, acc);
        P(6, y + 6, w - 12, 6, 0xffffff);
        for (let k = 0; k < 3; k++) P(10 + k * 8, y + 8, 5, 2, acc);
        // rak dinding
        for (let r = 0; r < 3; r++) {
          const ry = y + 20 + r * 12;
          P(6, ry + 8, w * 0.55, 2, 0x9a6b47);
          for (let k = 0; k < Math.floor((w * 0.55) / 7); k++) {
            const col = [0xff6fa8, 0x4fa3ff, 0xffc857, 0x5ed6a0, 0xa06cff][(k + r) % 5]!;
            if (r === 1) {
              P(8 + k * 7, ry + 1, 2, 7, 0xf4eeff);
              P(7 + k * 7, ry - 1, 4, 3, col); // lightstick
            } else P(8 + k * 7, ry + 1, 5, 7, col); // album
          }
        }
        // boneka & kaus
        P(w * 0.62, fy - 10, 8, 10, 0xffd6e8);
        P(w * 0.62 + 1, fy - 13, 6, 4, 0xffd6e8);
        P(w * 0.62 + 2, fy - 7, 1, 1, 0x1b1429);
        P(w * 0.62 + 5, fy - 7, 1, 1, 0x1b1429);
        P(w * 0.62, y + 22, 12, 12, acc);
        P(w * 0.62 + 4, y + 22, 4, 3, 0xffffff);
        // kasir
        P(w - 30, fy - 14, 26, 14, 0x9a6b47);
        P(w - 30, fy - 16, 26, 3, 0xf4eeff);
        P(w - 24, fy - 22, 8, 6, 0x2b2b3a);
        P(w - 23, fy - 21, 6, 3, 0x5ed6a0);
        break;
      }
      case 'office':
        // ruang CEO: jendela kota, meja besar, kursi eksekutif, papan nama, rak buku, sofa rapat
        P(8, y + 6, 46, 22, 0x1c2a4a);
        for (let k = 0; k < 6; k++) P(10 + k * 7, y + 14 + (k % 3) * 3, 5, 14 - (k % 3) * 3, 0x2b5fd9);
        for (let k = 0; k < 8; k++) P(11 + k * 5, y + 18 + (k % 2) * 4, 1, 1, 0xffe680);
        P(8, y + 6, 46, 1, 0xffffff, 0.4);
        P(w / 2 - 22, fy - 12, 44, 4, 0x4a3020);
        P(w / 2 - 20, fy - 8, 3, 8, 0x3a2418);
        P(w / 2 + 17, fy - 8, 3, 8, 0x3a2418);
        P(w / 2 - 6, fy - 22, 12, 10, 0x2b2b3a);
        P(w / 2 - 5, fy - 21, 10, 6, 0x4fa3ff);
        P(w / 2 - 20, fy - 16, 12, 4, 0xffc857); // papan nama CEO
        P(w / 2 + 8, fy - 26, 10, 14, 0x1b1429); // kursi
        P(w - 42, y + 8, 30, 26, 0x6b4a2f);
        for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) P(w - 40 + k * 5, y + 10 + r * 8, 3, 6, [0xe0475b, 0x4fa3ff, 0xffc857, 0x5ed6a0][(k + r) % 4]!);
        P(w - 46, fy - 8, 30, 8, 0x7a5fa3);
        break;
      case 'dance':
        P(6, y + 6, w - 12, H - 22, 0x9ad5f0, 0.35);
        for (let m = 0; m < w - 12; m += 30) P(6 + m, y + 6, 1, H - 22, 0xffffff, 0.5);
        P(6, fy - 14, w - 12, 1, 0xd4af37);
        break;
      case 'vocal':
        P(10, fy - 16, 30, 16, 0x1e1a24);
        for (let k = 0; k < 7; k++) P(11 + k * 4, fy - 12, 3, 5, 0xf4eeff);
        P(w - 30, fy - 24, 1, 24, 0x8a8aa0);
        P(w - 32, fy - 26, 5, 4, 0x4a4458);
        P(w - 60, y + 8, 22, 14, 0x3b2a3a);
        break;
      case 'dorm':
        for (const bx of [10, w - 46]) {
          P(bx, fy - 26, 36, 3, 0x6b4a2f);
          P(bx, fy - 10, 36, 3, 0x6b4a2f);
          P(bx + 2, fy - 29, 30, 3, 0xf4a6c6);
          P(bx + 2, fy - 13, 30, 3, 0xb39ddb);
          P(bx, fy - 30, 2, 30, 0x4a3020);
          P(bx + 34, fy - 30, 2, 30, 0x4a3020);
        }
        P(w / 2 - 8, y + 8, 16, 12, 0x1b1440);
        P(w / 2 - 6, y + 10, 2, 2, 0xffffff);
        break;
      case 'rap':
        P(8, y + 8, w - 16, 18, 0x2b2b3a);
        for (let k = 0; k < 6; k++) P(12 + k * 18, y + 12 + (k % 2) * 4, 12, 4, [0xff6fa8, 0x5ed6a0, 0xffc857, 0x4fa3ff][k % 4]!);
        P(w - 24, fy - 20, 14, 20, 0x1e1a24);
        P(w - 20, fy - 16, 6, 6, 0x4a4458);
        break;
      case 'studio':
        P(8, y + 6, 50, 24, 0x88c8e8, 0.4);
        P(8, y + 6, 50, 1, 0xffffff, 0.5);
        P(w - 60, fy - 12, 50, 12, 0x2b2b3a);
        for (let k = 0; k < 8; k++) P(w - 56 + k * 6, fy - 10, 2, 3 + (k % 3), 0x5ed6a0);
        break;
      case 'gym':
        P(10, fy - 8, 30, 8, 0x2b2b3a);
        P(36, fy - 22, 3, 14, 0x4a4458);
        P(w - 30, fy - 20, 20, 2, 0x8a8aa0);
        for (let k = 0; k < 4; k++) P(w - 30 + k * 5, fy - 18, 4, 4, 0x4a4458);
        break;
      case 'cafeteria':
        for (const tx of [14, w - 50]) {
          P(tx, fy - 12, 34, 3, 0xf4eeff);
          P(tx + 15, fy - 9, 3, 9, 0x8a6a45);
        }
        P(w / 2 - 15, y + 8, 30, 10, 0xff8c42);
        break;
      case 'counseling':
        P(14, fy - 12, 40, 12, 0x7a5fa3);
        P(14, fy - 18, 40, 6, 0x8a6bd3);
        P(w - 20, fy - 16, 6, 16, 0x2fa8a0);
        P(w - 22, fy - 22, 10, 7, 0x5ed6a0);
        break;
      case 'content':
        P(16, fy - 24, 1, 24, 0x8a8aa0);
        P(12, fy - 28, 10, 6, 0x1e1a24);
        P(w - 34, fy - 30, 18, 18, 0xffffff, 0.15);
        P(w - 30, fy - 26, 10, 10, 0xfff3b0, 0.6);
        P(w - 26, fy - 12, 2, 12, 0x8a8aa0);
        break;
    }
    // dekor per level (0–10)
    if (lvl >= 1) P(w - 12, y + 6, 6, 8, 0xff6fa8);
    if (lvl >= 2) P(4, y + 4, 10, 12, 0x5ed6a0);
    if (lvl >= 3) P(0, y, w, 2, 0x4fa3ff, 0.8);
    if (lvl >= 4) {
      P(0, y + H - 10, w, 1, 0xd4af37);
      P(0, y + 2, w, 1, 0xd4af37);
    }
    if (lvl >= 5) {
      P(w / 2 - 10, y + 2, 20, 3, 0xffc857);
      for (let k = 0; k < 5; k++) P(w / 2 - 9 + k * 4, y + 5, 2, 3, 0xfff3b0);
    }
    // level tinggi (6–10): karpet, panel kaca, lampu sorot emas, trofi & bintang
    if (lvl >= 6) P(w * 0.3, fy, w * 0.4, 2, 0xb3203f);
    if (lvl >= 7) for (let k = 0; k < 3; k++) P(w * 0.2 + k * w * 0.25, y + 8, 10, 14, 0x9ad5f0, 0.35);
    if (lvl >= 8) {
      P(0, y + H - 10, w, 2, 0xffc857);
      P(2, y + 2, 2, H - 12, 0xd4af37);
      P(w - 4, y + 2, 2, H - 12, 0xd4af37);
    }
    if (lvl >= 9) {
      P(w - 22, fy - 9, 6, 7, 0xffc857);
      P(w - 21, fy - 2, 4, 2, 0xd4af37);
    }
    if (lvl >= 10) for (let k = 0; k < 6; k++) P(((k * 37) % (w - 10)) + 5, y + 4 + ((k * 13) % 10), 2, 2, 0xffffff, 0.9);
    c.addChild(g);
    // ikon ruangan + level
    const ic = new Sprite(renderTemplate(iconTemplate(d.icon), iconColors(d.icon)));
    ic.x = x + 3;
    ic.y = y + 3;
    c.addChild(ic);
    for (let k = 0; k < 10; k++) {
      const dot = new Graphics().rect(x + 20 + k * 3, y + 5, 2, 3).fill(k < lvl ? (k >= 5 ? 0xff6fa8 : 0xffc857) : 0x1b1429);
      c.addChild(dot);
    }
    c.eventMode = 'static';
    c.cursor = 'pointer';
    c.hitArea = new Rectangle(x, y, w, H);
    c.on('pointertap', () => {
      if (!this.dragged) this.cb.onRoom(room);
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
      const tx = L.x + 18 + ((k * 37) % Math.max(10, L.w - 36));
      const look = JSON.stringify([i.appearance, i.equipped_outfit_id, i.style_slots?.practice, i.condition.injury_weeks > 0]);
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
    return { room: 'lobby', anim: r < 0.6 ? 'idle' : 'sit' };
  }

  private floorY(floor: number): number {
    const L = this.layouts.find((l) => l.floor === floor) ?? this.layouts[0]!;
    return L.y + L.h - 4 - 7;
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
        const shaftX = 8 + SHAFT_W / 2;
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
              if (ag.target.room === 'lobby' || ag.target.room === 'cafeteria' || ag.target.room === 'shop') {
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
              ag.target = { room: dest.room, x: L.x + 14 + ((ag.id.charCodeAt(1) * 41 + Math.round(ag.x)) % Math.max(10, L.w - 28)), floor: L.floor };
            } else {
              const L = this.layoutOf(target.room);
              ag.phase = 'work';
              ag.mode = 'walk';
              ag.target = { room: target.room, x: L.x + 18 + Math.floor(((ag.x * 13 + dt * 7) % Math.max(10, L.w - 36))), floor: L.floor };
            }
          }
        }
      }
      ag.sprite.x = Math.round(ag.x);
      ag.sprite.y = this.floorY(ag.floor);
      if (ag.tag) {
        ag.tag.x = ag.sprite.x;
        ag.tag.y = ag.sprite.y - 31;
        ag.tag.visible = ag.sprite.visible && !ag.emote;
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
    // bar aktivitas: hanya ruangan yang sedang dipakai
    const busy = new Set([...this.agents.values()].filter((a) => a.mode === 'act').map((a) => this.layouts.find((l) => l.floor === a.floor && a.x >= l.x && a.x <= l.x + l.w)?.room));
    for (const b of this.bars) {
      if (b.g.destroyed) continue;
      b.g.clear();
      if (!busy.has(b.room)) continue;
      b.g.rect(b.x, b.y, b.w, 5).fill(0x1b1429).rect(b.x + 1, b.y + 1, Math.max(1, Math.round((b.w - 2) * this.progress)), 3).fill(0x5ed6a0);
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
