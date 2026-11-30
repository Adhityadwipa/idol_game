// Adegan utama: gedung agensi potongan samping (VISUAL_SPEC §4, §4.1).
import { AnimatedSprite, Container, Graphics, Rectangle, Sprite, type Application, type Texture } from 'pixi.js';
import type { Activity, FacilityId, GameState, Idol } from '@/engine';
import { relation } from '@/engine/group';
import { outfitSprite } from '@/engine/style';
import { ANIMATIONS, type AnimationId } from '@/sprites/body/anchors';
import { EMOTES, type EmoteId } from '@/sprites/emotes';
import { iconColors, iconTemplate } from '@/sprites/icons';
import { bufferTexture, characterTexture, renderTemplate } from '@/sprites/render';
import { drawText, textWidth } from '@/sprites/assets';
import { PixelBuffer } from '@/sprites/buffer';
import { hexToRgba } from '@/sprites/color';

/** Label nama kecil di atas kepala idol (label dekoratif, VISUAL_SPEC §2). */
function nameTagTexture(name: string, debuted: boolean) {
  return bufferTexture(`tag|${name}|${debuted}`, () => {
    const text = name.slice(0, 9);
    const w = textWidth(text) + 4;
    const b = new PixelBuffer(w, 10);
    const bg = hexToRgba(debuted ? '#FF3E7F' : '#4B3A6B', 220);
    b.rect(1, 0, w - 2, 9, bg);
    b.rect(0, 1, w - 1, 8, bg);
    drawText(b, text, 2, 1, hexToRgba('#FFFFFF'));
    return b;
  });
}

export type RoomId = 'lobby' | 'office' | FacilityId;

interface RoomDef {
  id: RoomId;
  wall: number;
  wall2: number;
  floor: number;
  icon: string;
}

const ROOMS: Record<string, RoomDef> = {
  lobby: { id: 'lobby', wall: 0x4b3a6b, wall2: 0x5a4880, floor: 0x9a6b47, icon: 'home' },
  office: { id: 'office', wall: 0x2e4a6b, wall2: 0x355878, floor: 0x6b4a2f, icon: 'contract' },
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
const SHAFT_W = 26;

/** Ruangan yang ada: dasar (lvl 0) + fasilitas yang sudah dibuka. */
export function roomsFor(state: GameState): RoomId[] {
  const f = state.agencies[state.player_agency_id]!.facilities;
  const base: RoomId[] = ['lobby', 'office', 'dance', 'vocal', 'dorm'];
  const extra = (['rap', 'studio', 'gym', 'cafeteria', 'counseling', 'content'] as const).filter((r) => f[r] > 0);
  return [...base, ...extra];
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
  y: number; // atas lantai
  w: number;
  floor: number;
}

interface Agent {
  id: string;
  sprite: AnimatedSprite;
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
}

export interface BuildingCallbacks {
  onIdol: (id: string) => void;
  onRoom: (room: RoomId) => void;
  reduceMotion: boolean;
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
  private progress = 0;
  private bars: { g: Graphics; x: number; y: number; w: number; room: RoomId }[] = [];
  private maxScroll = 0;
  private state: GameState | null = null;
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
    // gulir vertikal (roda mouse / seret)
    let dragY: number | null = null;
    app.stage.on('pointerdown', (e) => (dragY = e.global.y));
    app.stage.on('pointerup', () => (dragY = null));
    app.stage.on('pointerupoutside', () => (dragY = null));
    app.stage.on('pointermove', (e) => {
      if (dragY === null) return;
      this.scroll(dragY - e.global.y);
      dragY = e.global.y;
    });
    app.canvas.addEventListener('wheel', this.onWheel, { passive: false });
  }

  private onWheel = (e: WheelEvent) => {
    if (this.maxScroll <= 0) return;
    e.preventDefault();
    this.scroll(Math.sign(e.deltaY) * 16);
  };

  private scroll(d: number) {
    this.scrollY = Math.max(0, Math.min(this.maxScroll, this.scrollY + d));
    this.world.y = -Math.round(this.scrollY);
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
    const key = rooms.map((r) => `${r}${r === 'lobby' || r === 'office' ? a.facilities.building : a.facilities[r as FacilityId]}`).join(',') + `|${Math.min(10, state.counters.trophies_total)}|${a.color}`;
    if (key !== this.roomsKey) {
      this.roomsKey = key;
      this.buildRooms(state, rooms);
    }
    this.syncAgents(state);
  }

  private buildRooms(state: GameState, rooms: RoomId[]) {
    this.roomLayer.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.bars = [];
    const perFloor = this.w >= 400 ? 2 : 1;
    const floors = Math.ceil(rooms.length / perFloor);
    const totalH = floors * FLOOR_H + 56;
    this.maxScroll = Math.max(0, totalH - this.h);
    this.scrollY = Math.min(this.scrollY, this.maxScroll);
    this.world.y = -this.scrollY;
    // langit & atap
    const sky = new Graphics();
    sky.rect(0, 0, this.w, Math.max(totalH, this.h)).fill(0x1b1429);
    for (let i = 0; i < 40; i++) sky.rect((i * 97) % this.w, (i * 53) % 24, 1, 1).fill(0xb39ddb);
    // siluet kota di kejauhan
    const skyH = Math.max(totalH, this.h);
    for (let bx = 0, k = 0; bx < this.w; k++) {
      const bw = 18 + ((k * 37) % 26);
      const bh = 40 + ((k * 53) % 90);
      sky.rect(bx, skyH - bh, bw, bh).fill(k % 2 ? 0x241a36 : 0x2a1f3f);
      for (let wy = skyH - bh + 6; wy < skyH - 6; wy += 9)
        for (let wx = bx + 3; wx < bx + bw - 3; wx += 6) if ((wx * 7 + wy * 3 + k) % 5 === 0) sky.rect(wx, wy, 2, 3).fill({ color: 0xffc857, alpha: 0.5 });
      bx += bw + 2;
    }
    this.roomLayer.addChild(sky);
    const roofY = Math.max(0, this.h - totalH) + 4;
    const roof = new Graphics();
    roof.rect(8, roofY + 8, this.w - 16, 14).fill(0x2e2244);
    roof.rect(8, roofY + 8, this.w - 16, 2).fill(0x7a5fa3);
    const accent = parseInt(state.agencies[state.player_agency_id]!.color.slice(1), 16);
    roof.rect(this.w / 2 - 40, roofY, 80, 10).fill(accent);
    roof.rect(this.w / 2 - 38, roofY + 2, 76, 6).fill(0xf4eeff);
    roof.rect(this.w / 2 - 30, roofY + 4, 60, 2).fill(accent);
    this.roomLayer.addChild(roof);
    const top = roofY + 22;
    const roomW = Math.floor((this.w - SHAFT_W - 16) / perFloor);
    this.layouts = [];
    // lantai 0 = paling bawah (lobi)
    rooms.forEach((r, idx) => {
      const floor = Math.floor(idx / perFloor);
      const col = idx % perFloor;
      const y = top + (floors - 1 - floor) * FLOOR_H;
      const x = 8 + SHAFT_W + col * roomW;
      this.layouts.push({ room: r, x, y, w: roomW, floor });
      this.roomLayer.addChild(this.drawRoom(state, r, x, y, roomW));
      const bar = new Graphics();
      this.roomLayer.addChild(bar);
      this.bars.push({ g: bar, x: x + roomW - 34, y: y + 4, w: 30, room: r });
    });
    // lift
    const shaft = new Graphics();
    shaft.rect(8, top, SHAFT_W, floors * FLOOR_H).fill(0x2a2038);
    for (let f = 0; f < floors; f++) {
      const y = top + (floors - 1 - f) * FLOOR_H;
      shaft.rect(12, y + 18, SHAFT_W - 8, 34).fill(0x7a7890);
      shaft.rect(12 + (SHAFT_W - 8) / 2, y + 18, 1, 34).fill(0x4a4858);
      shaft.rect(14, y + 12, 4, 3).fill(0xffc857);
      shaft.rect(8, y + FLOOR_H - 4, SHAFT_W, 4).fill(0x4b3a6b);
    }
    this.roomLayer.addChild(shaft);
    // tanah
    const ground = new Graphics();
    ground.rect(0, top + floors * FLOOR_H, this.w, 40).fill(0x2fa8a0);
    ground.rect(0, top + floors * FLOOR_H, this.w, 2).fill(0x5ed6a0);
    const gy = top + floors * FLOOR_H;
    ground.rect(0, gy + 14, this.w, 12).fill(0x4a4458);
    for (let x = 4; x < this.w; x += 14) ground.rect(x, gy + 19, 7, 2).fill(0xf4eeff);
    for (let x = 18; x < this.w; x += 46) {
      ground.rect(x + 5, gy - 2, 2, 8).fill(0x6b4a2f);
      ground.circle(x + 6, gy - 6, 7).fill(0x2fa8a0);
      ground.circle(x + 4, gy - 8, 4).fill(0x5ed6a0);
    }
    this.roomLayer.addChild(ground);
    // agen yang ruangannya hilang dipindah
    for (const ag of this.agents.values()) ag.wait = 0;
  }

  private drawRoom(state: GameState, room: RoomId, x: number, y: number, w: number): Container {
    const d = ROOMS[room]!;
    const a = state.agencies[state.player_agency_id]!;
    const lvl = room === 'lobby' || room === 'office' ? a.facilities.building : a.facilities[room as FacilityId];
    const c = new Container();
    const g = new Graphics();
    const H = FLOOR_H - 4;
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
      case 'lobby':
        P(10, fy - 14, 34, 14, 0x9a6b47);
        P(10, fy - 16, 34, 3, 0xc08a52);
        P(w - 46, fy - 9, 30, 9, 0xff6fa8);
        P(w - 46, fy - 13, 6, 4, 0xff6fa8);
        P(w / 2 - 18, y + 8, 36, 12, parseInt(a.color.slice(1), 16));
        P(w / 2 - 16, y + 10, 32, 8, 0xf4eeff);
        for (let t = 0; t < Math.min(10, state.counters.trophies_total); t++) {
          P(52 + t * 7, fy - 22, 5, 4, 0xffc857);
          P(53 + t * 7, fy - 18, 3, 4, 0xd4af37);
        }
        P(52, fy - 17, Math.max(0, Math.min(10, state.counters.trophies_total)) * 7, 1, 0x6b4a2f);
        break;
      case 'office':
        P(14, fy - 12, 40, 4, 0x6b4a2f);
        P(16, fy - 8, 2, 8, 0x4a3020);
        P(50, fy - 8, 2, 8, 0x4a3020);
        P(28, fy - 22, 14, 10, 0x2b2b3a);
        P(29, fy - 21, 12, 7, 0x4fa3ff);
        P(w - 40, y + 8, 28, 18, 0xf4eeff);
        for (let r = 0; r < 4; r++) P(w - 37, y + 11 + r * 4, 20 - r * 3, 1, 0x7a5fa3);
        P(w - 14, fy - 14, 6, 14, 0x2fa8a0);
        P(w - 16, fy - 18, 10, 6, 0x5ed6a0);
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
    // dekor per level (0–5)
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
    c.addChild(g);
    // ikon ruangan + level
    const ic = new Sprite(renderTemplate(iconTemplate(d.icon), iconColors(d.icon)));
    ic.x = x + 3;
    ic.y = y + 3;
    c.addChild(ic);
    for (let k = 0; k < 5; k++) {
      const dot = new Graphics().rect(x + 20 + k * 4, y + 5, 3, 3).fill(k < lvl ? 0xffc857 : 0x1b1429);
      c.addChild(dot);
    }
    c.eventMode = 'static';
    c.cursor = 'pointer';
    c.hitArea = new Rectangle(x, y, w, H);
    c.on('pointertap', () => this.cb.onRoom(room));
    return c;
  }

  private layoutOf(room: RoomId): Layout {
    return this.layouts.find((l) => l.room === room) ?? this.layouts[0]!;
  }

  private texturesFor(i: Idol, anim: AnimationId): Texture[] {
    const look = outfitSprite(i);
    return ANIMATIONS[anim].frames.map((_, f) => characterTexture(i.appearance, look, anim, f, { injured: i.condition.injury_weeks > 0 }));
  }

  private setAnim(ag: Agent, i: Idol, anim: AnimationId) {
    if (ag.anim === anim && !ag.dirty) return;
    ag.anim = anim;
    ag.dirty = false;
    ag.sprite.textures = this.texturesFor(i, anim);
    ag.sprite.animationSpeed = ANIMATIONS[anim].fps / 60;
    if (!this.cb.reduceMotion) ag.sprite.play();
    else ag.sprite.gotoAndStop(0);
  }

  private syncAgents(state: GameState) {
    const idols = Object.values(state.idols).filter(
      (i) => i.agency_id === state.player_agency_id && ['trainee', 'active', 'hiatus', 'military'].includes(i.status),
    );
    const alive = new Set(idols.map((i) => i.id));
    for (const [id, ag] of this.agents)
      if (!alive.has(id)) {
        ag.sprite.destroy();
        ag.emote?.destroy();
        ag.tag?.destroy();
        this.agents.delete(id);
      }
    idols.forEach((i, k) => {
      const t = activityTarget(state, i);
      const L = this.layoutOf(t.room);
      const tx = L.x + 18 + ((k * 37) % Math.max(10, L.w - 36));
      const look = JSON.stringify([i.appearance, i.equipped_outfit_id, i.condition.injury_weeks > 0]);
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
          this.cb.onIdol(i.id);
        });
        this.agentLayer.addChild(spr);
        const tag = new Sprite(nameTagTexture(i.stage_name, i.status === 'active'));
        tag.anchor.set(0.5, 1);
        this.agentLayer.addChild(tag);
        ag = { id: i.id, sprite: spr, floor: lobby.floor, x: lobby.x + 20 + k * 6, target: { room: t.room, x: tx, floor: L.floor }, anim: 'idle', mode: 'walk', timer: 0, wait: 0, look: '', emoteTimer: 0, dirty: false, tag };
        this.agents.set(i.id, ag);
      }
      if (ag.look !== look) {
        ag.look = look;
        ag.dirty = true;
      }
      if (ag.target.room !== t.room || ag.wait === 0) {
        ag.target = { room: t.room, x: tx, floor: L.floor };
        ag.mode = 'walk';
        ag.wait = 1;
      }
    });
  }

  private floorY(floor: number): number {
    const L = this.layouts.find((l) => l.floor === floor) ?? this.layouts[0]!;
    return L.y + FLOOR_H - 4 - 7;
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
            ag.timer = 400 + ((ag.id.charCodeAt(1) * 37) % 600);
            this.setAnim(ag, i, target.anim);
            if (target.emote) this.showEmote(ag, target.emote);
          }
        } else {
          ag.x += Math.sign(dx) * speed * dt;
          this.setAnim(ag, i, 'walk');
          ag.sprite.scale.x = dx < 0 ? -1 : 1;
        }
      } else if (ag.mode === 'act' || ag.mode === 'chat') {
        ag.timer -= dt;
        if ((ag.anim !== target.anim || ag.dirty) && ag.mode === 'act') this.setAnim(ag, i, target.anim);
        if (ag.timer <= 0) {
          // waktu luang: geser sedikit atau ngobrol dengan teman sekamar
          const L = this.layoutOf(target.room);
          const mate = [...this.agents.values()].find((o) => o !== ag && o.mode === 'act' && o.floor === ag.floor && Math.abs(o.x - ag.x) < 40);
          if (mate && ag.mode !== 'chat' && i.group_ids[0]) {
            const g = state.groups[i.group_ids[0]];
            const rel = g ? relation(g, ag.id, mate.id) : 0;
            ag.mode = 'chat';
            ag.timer = 150;
            this.setAnim(ag, i, 'idle');
            ag.sprite.scale.x = mate.x < ag.x ? -1 : 1;
            this.showEmote(ag, rel > 30 ? 'heart' : rel < -40 ? 'lightning' : 'music');
          } else {
            ag.mode = 'walk';
            ag.target = { room: target.room, x: L.x + 18 + Math.floor(((ag.x * 13 + dt * 7) % Math.max(10, L.w - 36))), floor: L.floor };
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
      let lvl = rights.findIndex((r) => tag.x - half > r + 1);
      if (lvl < 0) lvl = 2;
      rights[lvl] = tag.x + half;
      tag.y -= lvl * 10;
    }
    for (const ag of this.agents.values()) {
      ag.sprite.zIndex = ag.sprite.y;
      if (ag.tag) ag.tag.zIndex = 10_000 + ag.tag.y;
      if (ag.emote) ag.emote.zIndex = 20_000;
    }
    this.agentLayer.sortableChildren = true;
  }
}
