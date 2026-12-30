// Adegan panggung serbaguna (VISUAL_SPEC §4, §4.2): studio, ruang dance, set MV per konsep,
// music show, konser (laut lightstick), award, fansign, variety, survival, bandara.
import type { Era } from '@/engine/brand';
import { ERA_SYMBOLS, eraOn } from '@/sprites/era';
import { composeStick, stickLight, type StickDesign } from '@/sprites/atelier';
import { AnimatedSprite, Container, Graphics, Sprite, type Application, type Texture } from 'pixi.js';
import type { OutfitSprite } from '@/data/schemas';
import { ANIMATIONS, type AnimationId } from '@/sprites/body/anchors';
import { composeLightstick, type LightstickShape } from '@/sprites/assets';
import type { Appearance } from '@/sprites/character';
import { bufferTexture, characterTexture } from '@/sprites/render';

export type Backdrop =
  | 'studio' | 'dance' | 'music_show' | 'concert' | 'award' | 'fansign' | 'variety' | 'survival' | 'airport'
  | 'drama' | 'photo' | 'radio' | 'theater' | 'tv_desk' | 'street' | 'festival' | 'fanmeeting' | 'sns'
  | 'red_carpet' | 'award_hall' | 'rooftop_party'
  | `mv:${string}`;

export interface PerfMember {
  id: string;
  app: Appearance;
  outfit: OutfitSprite | null;
  anim?: AnimationId;
}

export interface PerfOptions {
  backdrop: Backdrop;
  members: PerfMember[];
  anim: AnimationId;
  crowd?: number; // 0–1 kepadatan penonton
  lightstick?: CrowdStick;
  accent?: string;
  /** Identitas era grup: panji berpola di kedua sisi panggung. */
  era?: Era;
  /** Urutan id anggota yang sedang menyanyi (maju & disorot), berganti tiap beberapa detik. */
  lines?: string[];
  closeups?: boolean;
  confetti?: boolean;
  reduceMotion?: boolean;
  speed?: number;
  /** Anggota berjalan masuk dari kiri ke posisinya (karpet merah). */
  walkIn?: boolean;
  /** Venue konser: desain panggung & jumlah baris penonton berbeda. */
  venue?: string;
  /** Artis lain di sisi panggung (menonton / melambai), mis. lineup music show lain. */
  guests?: PerfMember[];
}

const INK = 0x2b1e2f;

const MV_SETS: Record<string, [number, number, number]> = {
  'Girl Crush': [0x1b1429, 0xff3e7f, 0x4fa3ff], // gudang neon
  'Boy Crush': [0x141a2e, 0x2b5fd9, 0xe0475b],
  Fresh: [0x9be7c4, 0xfff6a8, 0x5ed6a0],
  Pure: [0xf4eeff, 0xffd6e8, 0xb39ddb], // taman bunga
  Cute: [0xffc0dc, 0xfff0f6, 0xff6fa8],
  Elegant: [0x2e2244, 0xd4af37, 0x7a5fa3],
  Dark: [0x0e0a16, 0x4b3a6b, 0xe0475b],
  Retro: [0xff8c42, 0x2fa8a0, 0xffc857],
  Y2K: [0xb9f2ff, 0xff6fa8, 0xc0c0c8],
  'Hip-hop': [0x2b2b3a, 0xffc857, 0x5ed6a0],
  Fantasy: [0x8a6bd3, 0x9be7ff, 0xfff6a8], // istana awan
  Sporty: [0x4fa3ff, 0xffffff, 0xe0475b],
  Classic: [0x6b4a2f, 0xf7f4ee, 0xd4af37],
  Trot: [0xe0475b, 0xffc857, 0xffffff],
  Rock: [0x1e1a24, 0xff3e7f, 0xc0c0c8],
};

/** Formasi otomatis 1–13 anggota, center di depan tengah. */
/** Lightstick penonton; `stick` = rakitan atelier dengan warna resmi grup. */
export interface CrowdStick { shape: LightstickShape; color: string; stick?: StickDesign; colors?: string[] }
export const crowdStick = (g: { lightstick: LightstickShape; official_colors: string[]; stick?: StickDesign }): CrowdStick => ({ shape: g.lightstick, color: g.official_colors[0]!, ...(g.stick ? { stick: g.stick, colors: g.official_colors } : {}) });
/** Warna & panji panggung mengikuti identitas era yang sedang dipakai grup. */
export const stageEra = (g: { official_colors: string[]; era?: Era }): { accent: string; era?: Era } => ({ accent: g.era?.colors[0] ?? g.official_colors[0]!, ...(g.era ? { era: g.era } : {}) });
function stickTexture(l: CrowdStick, t: number, i: number, xr: number): Texture {
  const lit = stickLight(l.stick!, l.colors ?? [l.color], t, i, xr);
  const on = Math.round(lit.on * 2) / 2;
  return bufferTexture(`st|${JSON.stringify([l.stick, lit.colors, on])}`, () => composeStick(l.stick!, lit.colors, on));
}

export function formation(n: number, w: number, floorY: number): { x: number; y: number }[] {
  const rows = n <= 5 ? [n] : n <= 9 ? [n - Math.floor(n / 2), Math.floor(n / 2)] : [n - 2 * Math.floor(n / 3), Math.floor(n / 3), Math.floor(n / 3)];
  const out: { x: number; y: number }[] = [];
  rows.forEach((count, r) => {
    const gap = Math.min(44, (w - 80) / Math.max(1, count));
    for (let k = 0; k < count; k++) out.push({ x: Math.round(w / 2 + (k - (count - 1) / 2) * gap + (r % 2) * (gap / 2) * (count % 2 ? 0 : 1)), y: floorY - r * 12 });
  });
  // urutkan: tengah depan lebih dulu (index 0 = center)
  return out.sort((a, b) => b.y - a.y || Math.abs(a.x - w / 2) - Math.abs(b.x - w / 2));
}

/** Variasi formasi saat tampil: V, garis menyerong, dan kembali ke formasi dasar (indeks 0 = center). */
export function formationShape(base: { x: number; y: number }[], shape: number, w: number, floorY: number): { x: number; y: number }[] {
  if (shape === 0 || base.length < 3) return base;
  const n = base.length;
  const gap = Math.min(40, (w - 60) / n);
  return base.map((_, i) => {
    const side = i % 2 ? 1 : -1;
    const step = Math.ceil(i / 2);
    if (shape === 1) return { x: Math.round(w / 2 + side * step * gap), y: floorY - Math.min(26, step * 7) };
    const k = i - (n - 1) / 2;
    return { x: Math.round(w / 2 + k * gap), y: floorY - Math.round((k + (n - 1) / 2) * Math.min(5, 24 / n)) };
  });
}

const HEART = [[1, 0], [3, 0], [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [1, 2], [2, 2], [3, 2], [2, 3]] as const;

export function buildPerformance(app: Application, w: number, h: number, o: PerfOptions): { destroy: () => void; setSpeed: (s: number) => void } {
  const root = new Container();
  const world = new Container();
  root.addChild(world);
  app.stage.addChild(root);
  const bg = new Graphics();
  const fx = new Graphics();
  const accent = parseInt((o.accent ?? '#FF6FA8').slice(1), 16);
  const floorY = Math.round(h * (o.backdrop === 'concert' || o.backdrop === 'music_show' || o.backdrop === 'festival' || o.backdrop === 'fanmeeting' ? 0.66 : o.backdrop === 'street' ? 0.74 : 0.84));
  drawBackdrop(bg, o.backdrop, w, h, floorY, accent);
  if (o.backdrop === 'concert' && o.venue) drawVenue(bg, o.venue, w, h, floorY, accent, o.lightstick ? parseInt(o.lightstick.color.slice(1), 16) : accent, o.crowd ?? 0.8);
  // panggung berangka lampu; venue kecil punya panggungnya sendiri
  const rigged = o.backdrop === 'music_show' || (o.backdrop === 'concert' && !['cafe_live', 'rooftop', 'online'].includes(o.venue ?? ''));
  const led = rigged && o.backdrop !== 'music_show' && (!o.venue || venueSize(o.venue).rows >= 6) && o.venue !== 'open_air';
  if (rigged) drawStageRig(bg, w, h, floorY, accent);
  if (o.era) drawEraBanners(bg, w, floorY, o.era);
  const rig = new Graphics();
  if (rigged) drawRigLights(rig, w, floorY, accent, 0, led);
  world.addChild(bg, rig);

  // penonton: kursi diisi dari depan sesuai kepadatan (konser = penonton/kapasitas),
  // datang perlahan, membawa lightstick / banner / HP / tanda hati / handuk slogan.
  const crowd = new Container();
  const fans: { c: Container; at: number; base: number; bob: boolean }[] = [];
  const sticks: { s: Sprite; i: number; xr: number }[] = [];
  let stickTick = -1;
  if (o.crowd !== undefined && (['concert', 'music_show', 'fansign', 'survival', 'street', 'festival', 'fanmeeting'] as Backdrop[]).includes(o.backdrop)) {
    const tex = o.lightstick ? bufferTexture(`ls|${o.lightstick.shape}|${o.lightstick.color}`, () => composeLightstick(o.lightstick!.shape, o.lightstick!.color)) : null;
    const design = o.lightstick?.stick;
    const lsColor = o.lightstick ? parseInt(o.lightstick.color.slice(1), 16) : accent;
    const vs = o.backdrop === 'concert' && o.venue ? venueSize(o.venue) : null;
    const rows = o.backdrop === 'fansign' ? 1 : vs ? vs.rows : o.backdrop === 'concert' ? 6 : 4;
    const gap = (vs ? vs.gap : o.backdrop === 'concert' ? 9 : 11) + 3;
    const rowH = (vs ? vs.rowH : o.backdrop === 'concert' ? 9 : 12) + 1;
    const density = Math.max(0, Math.min(1, o.crowd));
    const seats: { x: number; y: number; r: number; k: number }[] = [];
    for (let r = 0; r < rows; r++) for (let x = 5 + (r % 2) * Math.floor(gap / 2); x < w - 2; x += gap) seats.push({ x, y: h - 6 - r * rowH, r, k: (x * 37 + r * 101) % 97 });
    // depan dulu, lalu acak tetap di dalam baris
    const order = [...seats].sort((a, b) => a.r - b.r || a.k - b.k);
    const filled = Math.round(order.length * density);
    const seatG = new Graphics();
    if (o.backdrop === 'concert') for (const st of seats) seatG.rect(st.x - 3, st.y + 2, 7, 6).fill(0x3a2d55).rect(st.x - 3, st.y + 2, 7, 2).fill(0x6b5a8f);
    crowd.addChild(seatG);
    const hairs = [0x5a3b34, 0x47302a, 0x8a5a3a, 0x9a86c8, 0x3a3658, 0xc9a86a, 0xc05a86];
    const shirts = [0x4a3d78, 0x6a5796, 0xb9b0d8, 0x3f66b8, 0x4a9a80, 0xa84f7a];
    const back = [...order.slice(0, filled)].sort((a, b) => b.r - a.r); // belakang digambar dulu
    back.forEach((st) => {
      const v = (st.x * 13 + st.r * 7) % 100;
      const c = new Container();
      // dilihat dari belakang: rambut penuh, bukan wajah
      const hair = hairs[v % hairs.length]!;
      const long = v % 3 === 0;
      const body = new Graphics()
        .rect(-7, 3, 14, 12).fill(INK).rect(-6, 4, 12, 11).fill(shirts[v % shirts.length]!)
        .rect(-5, -6, 10, 10).fill(INK).rect(-6, -5, 12, long ? 13 : 8).fill(INK)
        .rect(-4, -5, 8, 8).fill(hair).rect(-5, -4, 10, long ? 11 : 6).fill(hair)
        .rect(-3, -4, 4, 1).fill({ color: 0xffffff, alpha: 0.35 });
      const held = new Container();
      held.position.set(1, -4);
      c.addChild(held, body);
      const pick = o.backdrop === 'fansign' ? (v < 35 ? 'phone' : v < 65 ? 'heart' : v < 80 ? 'banner' : 'none') : o.backdrop === 'concert' ? (v < 58 ? 'stick' : v < 68 ? 'banner' : v < 78 ? 'phone' : v < 86 ? 'heart' : v < 92 ? 'towel' : 'none') : v < 38 ? 'stick' : v < 52 ? 'banner' : v < 70 ? 'phone' : v < 78 ? 'heart' : 'none';
      let bob = false;
      if (pick === 'stick') {
        bob = true;
        if (tex && v % 3 !== 0) {
          const ls = new Sprite(design ? stickTexture(o.lightstick!, 0, st.k, st.x / w) : tex);
          ls.anchor.set(0.5, 1);
          ls.scale.set(design ? 0.32 : 0.5);
          ls.x = 5;
          ls.y = design ? 2 : -2;
          held.addChild(ls);
          if (design) sticks.push({ s: ls, i: st.k, xr: st.x / w });
        } else held.addChild(new Graphics().rect(4, -7, 1, 6).fill(0xf4eeff).rect(3, -10, 3, 3).fill(lsColor).rect(2, -11, 5, 5).fill({ color: lsColor, alpha: 0.35 }));
      } else if (pick === 'banner') {
        held.addChild(new Graphics().rect(-7, -11, 14, 6).fill(v % 2 ? accent : 0xffc857).rect(-5, -9, 10, 1).fill(0xffffff).rect(-5, -7, 6, 1).fill(0xffffff));
      } else if (pick === 'phone') {
        held.addChild(new Graphics().rect(3, -6, 3, 4).fill(0x1b1429).rect(4, -5, 1, 2).fill(0xbfe8ff).rect(2, -8, 5, 8).fill({ color: 0xffffff, alpha: 0.12 }));
      } else if (pick === 'heart') {
        held.addChild(new Graphics().circle(-1, -8, 1.6).fill(0xff3e7f).circle(2, -8, 1.6).fill(0xff3e7f).poly([-3, -7.5, 4, -7.5, 0.5, -4]).fill(0xff3e7f));
        bob = true;
      } else if (pick === 'towel') {
        held.addChild(new Graphics().rect(-8, -6, 17, 4).fill(lsColor).rect(-6, -5, 13, 1).fill(0xffffff));
      }
      c.x = st.x;
      c.y = st.y;
      c.alpha = o.reduceMotion ? 1 : 0;
      crowd.addChild(c);
      // waktu datang: depan sedikit lebih dulu, menyebar ±5 detik
      fans.push({ c, at: o.reduceMotion ? 0 : st.r * 25 + ((st.k * 7) % 220), base: st.y, bob });
    });
  }

  // anggota
  const perf = new Container();
  const pos = formation(o.members.length, w, floorY);
  const dancing = ['music_show', 'concert', 'survival', 'festival'].includes(o.backdrop) && o.anim.startsWith('dance') && !o.walkIn;
  const shapes = dancing ? [0, 1, 2].map((k) => formationShape(pos, k, w, floorY)) : [pos];
  const lines = o.lines ?? (o.backdrop === 'survival' && dancing ? o.members.map((m) => m.id) : undefined);
  const sprites: { s: AnimatedSprite; home: { x: number; y: number }; id: string }[] = [];
  o.members.forEach((m, i) => {
    const a = m.anim ?? o.anim;
    const tex: Texture[] = ANIMATIONS[a].frames.map((_, f) => characterTexture(m.app, m.outfit, a, f));
    const s = new AnimatedSprite(tex);
    s.anchor.set(0.5, 1);
    s.animationSpeed = (ANIMATIONS[a].fps / 60) * (o.speed ?? 1);
    s.scale.set(o.members.length > 9 ? 1 : 2);
    const p = pos[i]!;
    s.x = o.walkIn && !o.reduceMotion ? -30 - i * 26 : p.x;
    s.y = p.y;
    // koreografi kompak: semua anggota menari di hitungan yang sama
    if (!o.reduceMotion) s.gotoAndPlay(a.startsWith('dance') ? 0 : (i * 2) % tex.length);
    perf.addChild(s);
    sprites.push({ s, home: p, id: m.id });
  });
  // tamu: berdiri di kiri & kanan panggung, sedikit di belakang
  (o.guests ?? []).slice(0, 6).forEach((m, i) => {
    const a: AnimationId = i % 2 ? 'wave' : 'idle';
    const s = new AnimatedSprite(ANIMATIONS[a].frames.map((_, f) => characterTexture(m.app, m.outfit, a, f)));
    s.anchor.set(0.5, 1);
    s.animationSpeed = ANIMATIONS[a].fps / 60;
    s.scale.set(1);
    const side = i % 2 ? 1 : -1;
    s.x = w / 2 + side * (w / 2 - 14 - Math.floor(i / 2) * 16);
    s.y = floorY - 6;
    s.alpha = 0.9;
    if (!o.reduceMotion) s.gotoAndPlay(i % s.totalFrames);
    perf.addChild(s);
  });
  perf.children.sort((a, b) => a.y - b.y);
  const spot = new Graphics();
  // panel LED di belakang penampil & permata berputar di atas penyanyi
  const panel = new Graphics();
  const gem = new Graphics();
  const showPanel = o.backdrop === 'survival' || o.backdrop === 'music_show';
  const drawPanel = (k: number) => {
    const c = [0x8a4fe0, 0xff5fa2, 0x3f8cff][k % 3]!;
    panel.clear();
    for (let i = 0; i < 7; i++) {
      const ph = Math.round((floorY - 30) * (0.55 + 0.45 * Math.abs(Math.sin(i * 1.3 + k))));
      const px = Math.round(w * 0.12 + (i * w * 0.76) / 7);
      panel.rect(px, floorY - 6 - ph, Math.round((w * 0.76) / 7) - 3, ph).fill({ color: c, alpha: 0.35 }).rect(px, floorY - 6 - ph, Math.round((w * 0.76) / 7) - 3, 2).fill({ color: 0xffffff, alpha: 0.7 });
    }
    for (let i = 0; i < w; i += 12) panel.rect(i, floorY + 8, 10, 4).fill({ color: (i / 12 + k) % 2 ? c : 0xffffff, alpha: 0.5 });
  };
  if (showPanel) drawPanel(0);
  let panelK = 0;
  const hearts: { x: number; y: number; big: boolean }[] = [];
  const sky: { x: number; y: number; age: number; c: number }[] = [];
  world.addChild(panel, spot, perf, gem, fx);
  root.addChild(crowd);

  let t = 0;
  let rigFrame = 0;
  let speed = o.speed ?? 1;
  const particles: { x: number; y: number; vx: number; vy: number; c: number }[] = [];
  const tick = (tk: { deltaTime: number }) => {
    const dt = tk.deltaTime * speed;
    t += dt;
    if (o.reduceMotion) return;
    // karpet merah: berjalan masuk satu per satu, lalu berhenti & berpose
    if (o.walkIn) for (const sp of sprites) if (sp.s.x < sp.home.x) sp.s.x = Math.min(sp.home.x, sp.s.x + 0.9 * dt);
    // kilatan kamera wartawan di sisi karpet merah / aula
    if (o.backdrop === 'red_carpet' || o.backdrop === 'award_hall') {
      fx.clear();
      if (Math.random() < (o.backdrop === 'red_carpet' ? 0.35 : 0.08)) {
        const fx0 = Math.random() < 0.5 ? Math.random() * w * 0.18 : w - Math.random() * w * 0.18;
        fx.circle(fx0, floorY - 10 - Math.random() * 30, 3 + Math.random() * 4).fill({ color: 0xffffff, alpha: 0.9 });
      }
    }
    // line aktif: maju satu langkah + sorot
    const lineIdx = lines?.length ? Math.floor(t / 150) % lines.length : -1;
    const active = lineIdx >= 0 ? lines![lineIdx] : undefined;
    spot.clear();
    gem.clear();
    const form = shapes[Math.floor(t / 150) % shapes.length]!;
    if (showPanel && Math.floor(t / 150) !== panelK) drawPanel((panelK = Math.floor(t / 150)));
    if (dancing) sprites.forEach((sp, i) => {
      sp.home = form[i]!;
      sp.s.x += (sp.home.x - sp.s.x) * Math.min(1, 0.06 * dt);
    });
    for (const sp of sprites) {
      const on = sp.id === active;
      if (on) {
        const gy = sp.s.y - sp.s.height - 8 + Math.round(Math.sin(t / 12) * 2);
        const gw = 1 + Math.round(Math.abs(Math.cos(t / 14)) * 4);
        gem.poly([sp.s.x, gy - 6, sp.s.x + gw, gy, sp.s.x, gy + 6, sp.s.x - gw, gy]).fill(0xff3558).rect(sp.s.x - Math.ceil(gw / 2), gy - 2, 1, 3).fill(0xffffff);
      }
      sp.s.y += ((on ? sp.home.y + 6 : sp.home.y) - sp.s.y) * 0.1;
      if (on) spot.poly([sp.s.x - 4, 0, sp.s.x + 4, 0, sp.s.x + 20, sp.s.y, sp.s.x - 20, sp.s.y]).fill({ color: 0xfff6a8, alpha: 0.18 });
    }
    // shot kamera: zoom ×2 ke anggota aktif sesekali
    if (o.closeups && active && Math.floor(t / 150) % 3 === 1) {
      const sp = sprites.find((x) => x.id === active)!;
      world.scale.set(2);
      world.x = Math.round(w / 2 - sp.s.x * 2);
      world.y = Math.round(h * 0.75 - (sp.s.y - 30) * 2);
    } else {
      world.scale.set(1);
      world.x = 0;
      world.y = 0;
    }
    // nyala lightstick rakitan, 6× per detik
    if (sticks.length && Math.floor(t / 10) !== stickTick) {
      stickTick = Math.floor(t / 10);
      for (const k of sticks) k.s.texture = stickTexture(o.lightstick!, t / 60, k.i, k.xr);
    }
    // penonton datang perlahan (naik & muncul), lalu lightstick bergoyang
    for (const f of fans) {
      const k = Math.min(1, Math.max(0, (t - f.at) / 20));
      f.c.alpha = k;
      f.c.y = f.base + Math.round((1 - k) * 8) + (k >= 1 && f.bob ? Math.round(Math.sin(t / 10 + f.c.x) * 1.5) : 0);
    }
    // lampu & layar berganti ±7 frame per detik, seperti sprite
    const rf = Math.floor(t / 9);
    if (rigged && rf !== rigFrame) drawRigLights(rig, w, floorY, accent, (rigFrame = rf), led);
    // efek: confetti, flash, bintang
    if (o.confetti && particles.length < 90 && Math.floor(t) % 3 === 0)
      particles.push({ x: Math.random() * w, y: -4, vx: (Math.random() - 0.5) * 0.6, vy: 0.6 + Math.random() * 0.8, c: [0xff6fa8, 0xffc857, 0x5ed6a0, 0x4fa3ff, 0xffffff][Math.floor(Math.random() * 5)]! });
    if (o.backdrop !== 'red_carpet' && o.backdrop !== 'award_hall') fx.clear();
    // hati dari penonton & kembang api pesta atap
    if (fans.length && Math.random() < 0.07 * dt) hearts.push({ x: Math.random() * w, y: h - 20, big: Math.random() < 0.3 });
    for (const q of hearts) {
      q.y -= 0.7 * dt;
      const z = q.big ? 2 : 1;
      for (const [a, b] of HEART) fx.rect(Math.round(q.x + Math.sin(q.y / 9) * 2) + a * z, Math.round(q.y) + b * z, z, z).fill({ color: 0xff5f95, alpha: Math.max(0, Math.min(1, (q.y - floorY * 0.25) / 40)) });
    }
    for (let k = hearts.length - 1; k >= 0; k--) if (hearts[k]!.y < floorY * 0.25) hearts.splice(k, 1);
    if (o.backdrop === 'rooftop_party') {
      if (Math.random() < 0.03 * dt && sky.length < 4) sky.push({ x: w * (0.12 + Math.random() * 0.76), y: h * (0.1 + Math.random() * 0.25), age: 0, c: [0xff6fa8, 0xffd15c, 0x6be0ff, 0x8dffae][Math.floor(Math.random() * 4)]! });
      for (const q of sky) {
        q.age += dt / 60;
        for (let k = 0; k < 18; k++) {
          const a = (k / 18) * Math.PI * 2;
          const rad = Math.min(1, q.age * 1.6) * 24;
          // selang-seling: bulat & bentuk hati
          const hx = q.c === 0xff6fa8 ? Math.sin(a) ** 3 * rad : Math.cos(a) * rad;
          const hy = q.c === 0xff6fa8 ? (-(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16) * rad : Math.sin(a) * rad;
          fx.rect(Math.round(q.x + hx), Math.round(q.y + hy), 2, 2).fill({ color: q.c, alpha: Math.max(0, 1 - q.age / 1.6) });
        }
      }
      for (let k = sky.length - 1; k >= 0; k--) if (sky[k]!.age > 1.6) sky.splice(k, 1);
    }
    for (const p of particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      fx.rect(Math.round(p.x), Math.round(p.y), 2, 2).fill(p.c);
    }
    for (let k = particles.length - 1; k >= 0; k--) if (particles[k]!.y > h) particles.splice(k, 1);
    if ((o.backdrop === 'music_show' || o.backdrop === 'concert') && Math.floor(t / 60) % 4 === 0 && Math.floor(t) % 60 < 4) fx.rect(0, 0, w, h).fill({ color: 0xffffff, alpha: 0.12 });
  };
  app.ticker.add(tick);
  return {
    destroy: () => {
      app.ticker.remove(tick);
      root.destroy({ children: true });
    },
    setSpeed: (s: number) => {
      speed = s;
      for (const sp of sprites) sp.s.animationSpeed = (ANIMATIONS[o.anim].fps / 60) * s;
    },
  };
}

/** Lantai panggung, bibir panggung, tumpukan speaker, dan rangka lampu. */
function drawEraBanners(g: Graphics, w: number, floorY: number, era: Era): void {
  const px = Math.max(2, Math.round(w / 170));
  const [a, b] = era.colors.map((c) => parseInt(c.slice(1), 16)) as [number, number];
  const top = 16;
  const rows = Math.min(24, Math.floor((floorY - 34 - top) / px));
  for (const x0 of [Math.round(w * 0.14), Math.round(w * 0.86) - 13 * px]) {
    g.rect(x0 - 2, top - 2, 13 * px + 4, rows * px + 4).fill(INK).rect(x0, top, 13 * px, rows * px).fill(a);
    for (let y = 0; y < rows; y++) for (let x = 0; x < 13; x++) if (eraOn(era.pattern, x, y)) g.rect(x0 + x * px, top + y * px, px, px).fill(b);
    const y0 = top + Math.max(0, Math.floor(rows / 2) - 5) * px;
    g.rect(x0 + px, y0, 11 * px, 11 * px).fill(INK).rect(x0 + 2 * px, y0 + px, 9 * px, 9 * px).fill(0xffffff);
    ERA_SYMBOLS[era.symbol]?.forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') g.rect(x0 + (3 + x) * px, y0 + (2 + y) * px, px, px).fill(INK); }));
  }
}

function drawStageRig(g: Graphics, w: number, h: number, floorY: number, accent: number): void {
  const top = floorY - 32;
  const lip = floorY + 10;
  g.rect(0, lip, w, h - lip).fill(0x1f1838); // area penonton
  g.poly([w * 0.1, top - 1, w * 0.9, top - 1, w * 0.97, lip, w * 0.03, lip]).fill(INK);
  for (let k = 0; k < 6; k++) {
    const y0 = top + (k * (lip - top)) / 6;
    const y1 = top + ((k + 1) * (lip - top)) / 6;
    const inset = (y: number) => w * (0.1 - (0.07 * (y - top)) / (lip - top)) + 1;
    g.poly([inset(y0), y0, w - inset(y0), y0, w - inset(y1), y1, inset(y1), y1]).fill(k % 2 ? 0xe9c79a : 0xf3d8b0);
  }
  g.rect(w * 0.03, lip, w * 0.94, 13).fill(INK).rect(w * 0.03 + 1, lip + 1, w * 0.94 - 2, 11).fill(accent).rect(w * 0.03 + 1, lip + 1, w * 0.94 - 2, 2).fill({ color: 0xffffff, alpha: 0.5 }).rect(w * 0.03 + 1, lip + 9, w * 0.94 - 2, 3).fill({ color: INK, alpha: 0.25 });
  for (const sx of [Math.round(w * 0.03), Math.round(w * 0.97) - 24])
    for (let k = 0; k < 3; k++) {
      const y = floorY - 28 - k * 25;
      g.rect(sx, y, 24, 26).fill(INK).rect(sx + 1, y + 1, 22, 24).fill(0x5a4f86).rect(sx + 1, y + 1, 22, 2).fill(0x8a7fc0);
      g.rect(sx + 5, y + 6, 14, 14).fill(INK).rect(sx + 7, y + 8, 10, 10).fill(0x8a7fc0).rect(sx + 10, y + 11, 4, 4).fill(INK);
    }
  g.rect(0, 3, w, 12).fill(INK).rect(0, 4, w, 2).fill(0xa9a3bd).rect(0, 12, w, 2).fill(0xa9a3bd);
  for (let x = 0; x < w; x += 12) g.poly([x, 12, x + 2, 12, x + 8, 6, x + 6, 6]).fill(0x8a84a8).poly([x + 6, 6, x + 8, 6, x + 14, 12, x + 12, 12]).fill(0x8a84a8);
}

/** Bagian panggung yang bergerak: lampu sorot menyapu, bohlam bibir panggung, equalizer LED. */
function drawRigLights(g: Graphics, w: number, floorY: number, accent: number, f: number, led: boolean): void {
  g.clear();
  if (led) {
    const n = Math.floor((w * 0.6) / 14);
    for (let k = 0; k < n; k++) {
      const bars = 2 + Math.round(2.5 + 2.5 * Math.sin(f * 0.7 + k * 1.3) * Math.cos(f * 0.23 + k));
      for (let b = 0; b < bars; b++) g.rect(Math.round(w * 0.2) + k * 14, floorY - 44 - b * 7, 10, 5).fill({ color: b > 4 ? 0xffffff : b > 2 ? 0xffe08a : 0xffffff, alpha: 0.75 - b * 0.06 });
    }
  }
  const COLORS = [0xfff1b8, accent, 0x8fd8ff, 0xfff1b8];
  const n = Math.max(4, Math.round(w / 68));
  for (let k = 0; k < n; k++) {
    const x = Math.round(((k + 0.5) * w) / n);
    const on = (Math.floor(f / 5) + k) % 3 !== 0;
    const col = COLORS[k % 4]!;
    if (on) {
      const to = x + Math.round(Math.sin(f * 0.12 + k * 1.1) * 46);
      g.poly([x - 4, 24, x + 4, 24, to + 26, floorY + 8, to - 26, floorY + 8]).fill({ color: col, alpha: 0.13 }).poly([x - 2, 24, x + 2, 24, to + 13, floorY + 8, to - 13, floorY + 8]).fill({ color: col, alpha: 0.14 });
    }
    g.rect(x - 7, 13, 14, 12).fill(INK).rect(x - 6, 14, 12, 6).fill(0x6a5f98).rect(x - 5, 20, 10, 4).fill(on ? col : 0x4a4270);
  }
  for (let k = 0, x = w * 0.03 + 7; x < w * 0.97 - 5; k++, x += 13) g.rect(Math.round(x), floorY + 14, 4, 4).fill((k + (f >> 2)) % 2 ? 0xffffff : 0xffe08a);
}

function drawBackdrop(g: Graphics, b: Backdrop, w: number, h: number, floorY: number, accent: number): void {
  const floor = (c: number) => g.rect(0, floorY, w, h - floorY).fill(c);
  switch (true) {
    case b === 'studio': {
      g.rect(0, 0, w, h).fill(0x2f3e5a);
      g.rect(20, 20, w * 0.45, h * 0.5).fill({ color: 0x88c8e8, alpha: 0.35 });
      g.rect(20, 20, w * 0.45, 2).fill(0xffffff);
      g.rect(w * 0.55, h * 0.45, w * 0.4, 30).fill(0x2b2b3a);
      for (let k = 0; k < 14; k++) g.rect(w * 0.57 + k * 8, h * 0.45 + 6, 3, 6 + (k % 4) * 3).fill(0x5ed6a0);
      for (let k = 0; k < 6; k++) g.rect(30 + k * 26, h * 0.62, 1, floorY - h * 0.62).fill(0x8a8aa0);
      floor(0x4a3a2f);
      break;
    }
    case b === 'dance': {
      g.rect(0, 0, w, h).fill(0x3a5d7a);
      g.rect(10, 10, w - 20, floorY - 30).fill({ color: 0x9ad5f0, alpha: 0.3 });
      for (let x = 10; x < w - 10; x += 60) g.rect(x, 10, 1, floorY - 30).fill({ color: 0xffffff, alpha: 0.5 });
      g.rect(10, floorY - 30, w - 20, 2).fill(0xd4af37);
      floor(0xc08a52);
      for (let x = 0; x < w; x += 16) g.rect(x, floorY, 1, h - floorY).fill({ color: 0x000000, alpha: 0.15 });
      break;
    }
    case b === 'music_show':
    case b === 'concert': {
      // aula + layar LED berbingkai; panggung & lampu ada di drawStageRig
      g.rect(0, 0, w, h).fill(0x2a2052);
      for (let x = 0; x < w; x += 24) g.rect(x, 0, 12, floorY).fill(0x32275f);
      const [lx, ly, lw, lh] = [Math.round(w * 0.16), 24, Math.round(w * 0.68), floorY - 58];
      g.rect(lx - 4, ly - 4, lw + 8, lh + 8).fill(INK).rect(lx - 3, ly - 3, lw + 6, lh + 6).fill(0x8a7fc0).rect(lx - 1, ly - 1, lw + 2, lh + 2).fill(INK);
      for (let y = 0; y < lh; y += 8) for (let x = 0; x < lw; x += 8) g.rect(lx + x, ly + y, Math.min(7, lw - x), Math.min(7, lh - y)).fill({ color: ((x + y) / 8) % 6 < 1 ? 0xffffff : accent, alpha: 0.28 + (y / lh) * 0.4 });
      break;
    }
    case b === 'award': {
      g.rect(0, 0, w, h).fill(0x1b1429);
      for (let k = 0; k < 30; k++) g.circle((k * 53) % w, (k * 31) % (h / 2), 1).fill(0xffc857);
      g.rect(w / 2 - 60, 10, 120, floorY - 20).fill({ color: 0xd4af37, alpha: 0.25 });
      g.rect(0, floorY, w, h - floorY).fill(0xb3203f); // karpet merah
      for (let x = 0; x < w; x += 20) g.rect(x, floorY, 10, 2).fill(0xd4af37);
      break;
    }
    case b === 'red_carpet': {
      // dinding step-and-repeat berlogo, karpet merah memanjang, tali pembatas & wartawan
      g.rect(0, 0, w, h).fill(0x141022);
      g.rect(w * 0.12, 8, w * 0.76, floorY - 14).fill(0xf4eeff);
      for (let y = 14; y < floorY - 14; y += 16)
        for (let x = w * 0.14 + ((y / 16) % 2) * 14; x < w * 0.86 - 10; x += 28) g.rect(x, y, 12, 6).fill(accent).rect(x + 2, y + 2, 8, 2).fill(0xffffff);
      g.rect(0, floorY - 4, w, h - floorY + 4).fill(0x2a1a26);
      g.rect(0, floorY - 2, w, 14).fill(0xb3203f).rect(0, floorY - 2, w, 2).fill(0xe0475b);
      for (let x = 6; x < w; x += 34) g.rect(x, floorY + 12, 2, 14).fill(0xd4af37).circle(x + 1, floorY + 12, 2).fill(0xd4af37);
      g.rect(0, floorY + 16, w, 2).fill(0x8c1c2e);
      // wartawan & kamera di kedua sisi
      for (const sx of [4, w - 40]) for (let k = 0; k < 3; k++) {
        const x = sx + k * 12, y = floorY - 22 - (k % 2) * 4;
        g.circle(x + 4, y, 3).fill(0x2b1d16).rect(x, y + 3, 9, 12).fill(0x2e2244).rect(x + (sx < w / 2 ? 6 : -4), y + 2, 7, 5).fill(0x1b1429).rect(x + (sx < w / 2 ? 11 : -3), y + 3, 2, 3).fill(0x88c8e8);
      }
      break;
    }
    case b === 'award_hall': {
      // aula upacara: layar besar bertrofi, podium MC, meja-meja artis dengan lampu
      g.rect(0, 0, w, h).fill(0x120c1e);
      for (let k = 0; k < 40; k++) g.circle((k * 37) % w, (k * 19) % (h * 0.4), 1).fill({ color: 0xffc857, alpha: 0.6 });
      g.rect(w * 0.25, 10, w * 0.5, h * 0.42).fill(0x1b1429).rect(w * 0.25 + 3, 13, w * 0.5 - 6, h * 0.42 - 6).fill(accent);
      g.rect(w / 2 - 6, h * 0.15, 12, 14).fill(0xffc857).rect(w / 2 - 10, h * 0.15, 20, 4).fill(0xffc857).rect(w / 2 - 2, h * 0.15 + 14, 4, 6).fill(0xd4af37).rect(w / 2 - 6, h * 0.15 + 20, 12, 3).fill(0xd4af37);
      g.rect(w * 0.1, floorY - 30, w * 0.8, 6).fill(0x2e2244).rect(w * 0.1, floorY - 30, w * 0.8, 2).fill(0xd4af37);
      g.rect(w * 0.82, floorY - 46, 16, 22).fill(0x4b3a6b).rect(w * 0.82, floorY - 46, 16, 3).fill(0xd4af37).rect(w * 0.82 + 7, floorY - 56, 2, 10).fill(0x8a8aa0);
      floor(0x2a1a2e);
      for (let x = 14; x < w; x += 46) g.rect(x, floorY + 6, 30, 6).fill(0xf4eeff).rect(x + 4, floorY + 2, 4, 4).fill(0xffc857).rect(x + 20, floorY + 3, 3, 3).fill(0xff6fa8);
      break;
    }
    case b === 'fansign': {
      g.rect(0, 0, w, h).fill(0xf4a6c6);
      for (let x = 0; x < w; x += 24) g.circle(x, 20, 6).fill(0xffffff);
      g.rect(0, floorY - 14, w, 12).fill(0xf7f4ee); // meja panjang
      g.rect(0, floorY - 2, w, 2).fill(0x8a6a45);
      floor(0x9a6b47);
      break;
    }
    case b === 'variety': {
      g.rect(0, 0, w, h).fill(0xffc857);
      for (let x = 0; x < w; x += 30) g.rect(x, 0, 15, h * 0.4).fill(0xff8c42);
      g.rect(w - 70, 20, 60, 30).fill(0x2b2b3a); // papan skor
      g.rect(w - 64, 26, 20, 18).fill(0xe0475b);
      g.rect(w - 38, 26, 20, 18).fill(0x4fa3ff);
      floor(0x2fa8a0);
      break;
    }
    case b === 'drama': {
      // set syuting drama: dinding ruang tamu, kamera di tripod, boom mic, lampu
      g.rect(0, 0, w, h).fill(0x3b2f4a);
      g.rect(w * 0.15, h * 0.12, w * 0.7, floorY - h * 0.12).fill(0xc9a27e);
      g.rect(w * 0.3, h * 0.2, w * 0.18, h * 0.22).fill(0x88c8e8).rect(w * 0.3, h * 0.2, w * 0.18, 2).fill(0xffffff);
      g.rect(w * 0.6, h * 0.25, w * 0.15, floorY - h * 0.25).fill(0x6b4a2f);
      floor(0x6b4226);
      g.rect(8, floorY - 40, 22, 14).fill(0x1b1429).rect(28, floorY - 36, 6, 6).fill(0x2b2b3a).rect(18, floorY - 26, 2, 26).fill(0x4b3a6b).rect(10, floorY - 1, 18, 2).fill(0x4b3a6b);
      g.rect(w - 60, 6, 54, 3).fill(0x4b3a6b).rect(w - 10, 9, 6, 6).fill(0x2b2b3a);
      g.rect(w - 24, floorY - 46, 14, 10).fill(0xfff6a8).rect(w - 18, floorY - 36, 2, 36).fill(0x4b3a6b);
      g.rect(36, floorY - 14, 14, 10).fill(0x1b1429).rect(36, floorY - 18, 14, 4).fill(0xf4eeff).rect(38, floorY - 18, 3, 4).fill(0x1b1429).rect(44, floorY - 18, 3, 4).fill(0x1b1429);
      break;
    }
    case b === 'photo': {
      // studio foto iklan/model: latar putih melengkung, softbox
      g.rect(0, 0, w, h).fill(0x2e2244);
      g.rect(w * 0.18, 8, w * 0.64, floorY + 6).fill(0xf4eeff);
      g.rect(w * 0.18, floorY - 6, w * 0.64, 12).fill(0xe6dcf5);
      floor(0x4b3a6b);
      for (const x of [w * 0.08, w * 0.86]) g.rect(x - 10, floorY - 60, 20, 16).fill(0xffffff).rect(x - 1, floorY - 44, 2, 44).fill(0x7a5fa3);
      g.rect(w * 0.5 - 20, 12, 40, 10).fill(accent).rect(w * 0.5 - 16, 15, 32, 4).fill(0xffffff);
      break;
    }
    case b === 'radio': {
      // bilik radio: kaca, papan ON AIR merah, mikrofon berlengan, meja mixer
      g.rect(0, 0, w, h).fill(0x23324a);
      for (let x = 0; x < w; x += 16) g.rect(x, 0, 8, h * 0.6).fill({ color: 0x1b2638, alpha: 0.6 });
      g.rect(w * 0.55, 18, w * 0.35, h * 0.35).fill({ color: 0x88c8e8, alpha: 0.3 }).rect(w * 0.55, 18, w * 0.35, 2).fill(0xffffff);
      g.rect(14, 12, 44, 14).fill(0xe0475b).rect(18, 16, 36, 6).fill(0xffd6dc);
      floor(0x2b2b3a);
      g.rect(0, floorY - 18, w, 10).fill(0x4b3a6b);
      for (let x = 20; x < w - 20; x += 10) g.rect(x, floorY - 16, 4, 3).fill([0x5ed6a0, 0xffc857, 0xe0475b][(x / 10) % 3]!);
      break;
    }
    case b === 'theater': {
      // panggung musikal: tirai merah, lampu sorot, lantai kayu
      g.rect(0, 0, w, h).fill(0x2a0e18);
      for (let x = 0; x < w; x += 12) g.rect(x, 0, 6, floorY).fill(0x8c1c2e);
      g.rect(0, 0, w, 14).fill(0xb0242f).rect(0, 14, w, 3).fill(0xffc857);
      g.rect(w * 0.12, 17, w * 0.76, floorY - 17).fill({ color: 0x1b1429, alpha: 0.55 });
      floor(0x8a5a2b);
      for (let x = 0; x < w; x += 18) g.rect(x, floorY, 1, h - floorY).fill(0x6b4226);
      break;
    }
    case b === 'tv_desk': {
      // studio talk show / MC: layar besar & meja pembawa acara
      g.rect(0, 0, w, h).fill(0x1c2a4a);
      g.rect(w * 0.2, 12, w * 0.6, h * 0.4).fill(0x2b5fd9).rect(w * 0.2 + 4, 16, w * 0.6 - 8, h * 0.4 - 8).fill(accent);
      for (let x = 0; x < w; x += 24) g.rect(x, h * 0.55, 12, 4).fill(0x4fa3ff);
      floor(0x2e2244);
      g.rect(w * 0.25, floorY - 14, w * 0.5, 14).fill(0xf4eeff).rect(w * 0.25, floorY - 14, w * 0.5, 3).fill(accent);
      break;
    }
    case b === 'street': {
      // jalan malam: deretan toko berlampu, lampu jalan, trotoar
      g.rect(0, 0, w, h).fill(0x1c1830);
      for (let x = 0, k = 0; x < w; k++) {
        const bw = 40 + ((k * 23) % 30);
        g.rect(x, floorY - 70 - ((k * 17) % 20), bw - 2, 70 + ((k * 17) % 20)).fill(k % 2 ? 0x3a2d55 : 0x2e2244);
        g.rect(x + 4, floorY - 26, bw - 10, 18).fill([0xffc857, 0xff6fa8, 0x5ed6a0, 0x4fa3ff][k % 4]!);
        g.rect(x + 4, floorY - 30, bw - 10, 4).fill(0xe0475b);
        for (let wy = floorY - 60; wy < floorY - 36; wy += 10) g.rect(x + 6, wy, 6, 5).fill({ color: 0xfff6a8, alpha: 0.6 });
        x += bw;
      }
      floor(0x4a4458);
      g.rect(0, floorY, w, 3).fill(0x7a7890);
      for (const lx of [w * 0.15, w * 0.85]) g.rect(lx, floorY - 56, 2, 56).fill(0x2b2b3a).rect(lx - 4, floorY - 60, 10, 4).fill(0xfff6a8).poly([lx - 4, floorY - 56, lx + 6, floorY - 56, lx + 20, floorY, lx - 18, floorY]).fill({ color: 0xfff6a8, alpha: 0.08 });
      g.rect(w * 0.5 - 14, floorY - 10, 6, 10).fill(0x2b2b3a).rect(w * 0.5 + 8, floorY - 10, 6, 10).fill(0x2b2b3a); // speaker
      break;
    }
    case b === 'festival': {
      // panggung luar ruang sore hari: langit gradasi, rangka panggung, bendera
      for (let y = 0; y < floorY; y += 4) g.rect(0, y, w, 4).fill([0xff8c42, 0xff6fa8, 0xa06cff, 0x4b3a6b][Math.min(3, Math.floor((y / floorY) * 4))]!);
      g.circle(w * 0.78, floorY * 0.35, 14).fill(0xffe680);
      g.rect(w * 0.1, 10, w * 0.8, 6).fill(0x2b2b3a);
      for (const x of [w * 0.1, w * 0.9 - 6]) g.rect(x, 10, 6, floorY - 10).fill(0x2b2b3a);
      for (let x = w * 0.12; x < w * 0.88; x += 14) g.poly([x, 16, x + 10, 16, x + 5, 24]).fill([0xffc857, 0x5ed6a0, 0x4fa3ff, 0xff3e7f][Math.round(x) % 4]!);
      g.rect(w * 0.3, 26, w * 0.4, 10).fill(0xf4eeff).rect(w * 0.32, 29, w * 0.36, 4).fill(accent);
      floor(0x3a2d55);
      g.rect(0, floorY, w, 3).fill(0xffc857);
      break;
    }
    case b === 'fanmeeting': {
      // aula fan meeting: layar besar, balon, spanduk warna fandom
      g.rect(0, 0, w, h).fill(0x2e2244);
      g.rect(w * 0.2, 10, w * 0.6, floorY * 0.45).fill(0x1b1429).rect(w * 0.2 + 3, 13, w * 0.6 - 6, floorY * 0.45 - 6).fill(accent);
      for (let x = 8; x < w; x += 26) {
        g.circle(x, 16, 6).fill([0xff6fa8, 0xffc857, 0x5ed6a0, 0x4fa3ff][(x / 26) % 4 | 0]!);
        g.rect(x, 22, 1, 12).fill(0xf4eeff);
      }
      g.rect(10, floorY - 20, w - 20, 8).fill(0xf4eeff).rect(12, floorY - 18, w - 24, 4).fill(accent);
      floor(0x7a5fa3);
      break;
    }
    case b === 'sns': {
      // bingkai ponsel vertikal: rekaman challenge / live, ikon hati & komentar
      g.rect(0, 0, w, h).fill(0x1b1429);
      const pw = Math.min(w * 0.5, h * 0.6);
      const px = w / 2 - pw / 2;
      g.rect(px - 4, 4, pw + 8, h - 8).fill(0x2b2b3a).rect(px, 10, pw, h - 20).fill(0xffd6e8);
      g.rect(px, 10, pw, 10).fill(0xff3e7f).rect(px + 4, 13, 18, 4).fill(0xffffff);
      for (let k = 0; k < 4; k++) g.circle(px + pw - 8, h * 0.35 + k * 14, 4).fill([0xff3e7f, 0xffffff, 0xffc857, 0x4fa3ff][k]!);
      for (let k = 0; k < 3; k++) g.rect(px + 4, h - 40 + k * 7, pw * (0.4 + k * 0.15), 4).fill({ color: 0xffffff, alpha: 0.7 });
      g.rect(px, floorY, pw, h - floorY - 10).fill(0xe6b8cf);
      break;
    }
    case b === 'survival': {
      // studio gelap: rangka lampu, layar peringkat di samping, panggung bertingkat bercahaya
      g.rect(0, 0, w, h).fill(0x120d26);
      g.rect(0, 6, w, 7).fill(0x3a3358).rect(0, 6, w, 1).fill(0x8d83c4);
      for (let x = 0; x < w; x += 10) g.rect(x, 7, 1, 6).fill(0x1f1a3d);
      for (let x = 14, k = 0; x < w - 8; x += 34, k++) g.rect(x, 13, 8, 5).fill(0x8d83c4).rect(x + 2, 18, 4, 2).fill(0xfff6a8).poly([x + 2, 20, x + 6, 20, x + 22, floorY, x - 14, floorY]).fill({ color: k % 2 ? 0xff6fa8 : 0x6be0ff, alpha: 0.09 });
      for (const x of [4, w - 30]) {
        g.rect(x, 26, 26, 34).fill(0x3a3358).rect(x + 2, 28, 22, 30).fill(accent);
        for (let k = 0; k < 4; k++) g.rect(x + 4, 31 + k * 7, 18 - k * 4, 3).fill(0xffffff);
      }
      floor(0x2a1f52);
      g.rect(0, floorY, w, 3).fill(0xffd15c);
      g.rect(0, floorY + 14, w, 3).fill(accent).rect(0, floorY + 17, w, h - floorY - 17).fill(0x1a1338);
      break;
    }
    case b === 'rooftop_party': {
      // pesta atap agensi: kota malam, lampu untai, kolam, payung, meja kue
      for (let y = 0; y < floorY; y += 4) g.rect(0, y, w, 4).fill(y < floorY * 0.35 ? 0x1b1b52 : y < floorY * 0.7 ? 0x37307e : 0x6a4aa8);
      for (let k = 0; k < 26; k++) g.rect((k * 47) % w, (k * 23) % (floorY * 0.5), 1, 1).fill(0xffffff);
      for (let x = 0, k = 0; x < w; k++) {
        const bw = 16 + ((k * 13) % 14);
        const bh = 26 + ((k * 29) % 34);
        g.rect(x, floorY - bh, bw - 1, bh).fill(k % 2 ? 0x232058 : 0x2c2868);
        for (let wy = floorY - bh + 4; wy < floorY - 8; wy += 7) for (let wx = x + 3; wx < x + bw - 4; wx += 6) if ((wx * wy + k) % 3) g.rect(wx, wy, 2, 3).fill(0xffd76a);
        x += bw;
      }
      for (let x = 0, k = 0; x < w; x += 8, k++) {
        const ly = Math.round(12 + Math.abs(Math.sin((x / w) * Math.PI * 2)) * 12);
        g.rect(x, ly, 8, 1).fill(0x1f1a3d).rect(x + 3, ly + 1, 3, 4).fill([0xffe08a, 0xff8fb1, 0x8fd8ff, 0x8dffae][k % 4]!);
      }
      g.rect(0, floorY - 13, w, 2).fill(0xffffff);
      for (let x = 2; x < w; x += 10) g.rect(x, floorY - 13, 1, 13).fill(0xffffff);
      floor(0xd9a066);
      for (let y = floorY; y < h; y += 6) g.rect(0, y, w, 1).fill(0xb87f4a);
      g.rect(w * 0.05, floorY - 34, 2, 34).fill(0x1f1a3d);
      for (let k = 0; k < 6; k++) g.rect(w * 0.05 - 3 - k * 3, floorY - 36 + k, 8 + k * 6, 1).fill(k % 2 ? 0xffffff : 0xff4f8b);
      g.rect(w - 34, floorY - 12, 28, 3).fill(0xffffff).rect(w - 30, floorY - 9, 2, 9).fill(0x1f1a3d).rect(w - 12, floorY - 9, 2, 9).fill(0x1f1a3d);
      g.rect(w - 28, floorY - 18, 16, 6).fill(0xff8fb1).rect(w - 25, floorY - 22, 10, 4).fill(0xfff6e0).rect(w - 21, floorY - 26, 2, 4).fill(0xffd15c);
      break;
    }
    case b === 'airport': {
      g.rect(0, 0, w, h).fill(0xdff3ff);
      for (let x = 0; x < w; x += 60) g.rect(x, 10, 50, floorY - 40).fill({ color: 0x88c8e8, alpha: 0.5 });
      floor(0xc0c0c8);
      break;
    }
    case b.startsWith('mv:'): {
      const [c1, c2, c3] = MV_SETS[b.slice(3)] ?? [0x2e2244, 0xff6fa8, 0x4fa3ff];
      g.rect(0, 0, w, h).fill(c1);
      const concept = b.slice(3);
      if (concept === 'Pure' || concept === 'Fresh' || concept === 'Cute') for (let k = 0; k < 40; k++) g.circle((k * 47) % w, floorY - 4 - ((k * 13) % 20), 3).fill(k % 2 ? c2 : c3);
      else if (concept === 'Fantasy') for (let k = 0; k < 8; k++) g.circle((k * 70) % w, 40 + (k % 3) * 20, 24).fill({ color: 0xffffff, alpha: 0.5 });
      else if (concept === 'Girl Crush' || concept === 'Dark' || concept === 'Rock') for (let k = 0; k < 6; k++) g.rect(20 + k * (w / 6), 20, 4, floorY - 30).fill(k % 2 ? c2 : c3);
      else for (let k = 0; k < 12; k++) g.rect((k * 41) % w, 20 + ((k * 23) % 60), 30, 10).fill({ color: k % 2 ? c2 : c3, alpha: 0.6 });
      floor(c3);
      g.rect(0, floorY, w, 2).fill(c2);
      break;
    }
  }
}

/** Ukuran penonton per venue: kecil = sedikit baris & renggang, besar = banyak baris rapat. */
export function venueSize(venue: string): { rows: number; gap: number; rowH: number } {
  if (venue === 'online') return { rows: 0, gap: 12, rowH: 12 };
  if (['cafe_live', 'rooftop', 'club'].includes(venue)) return { rows: 2, gap: 13, rowH: 12 };
  if (['hall', 'theater', 'univ_festival', 'jp_hall', 'eu_hall', 'us_theater'].includes(venue)) return { rows: 4, gap: 10, rowH: 10 };
  if (['gymnasium', 'open_air', 'arena', 'us_arena', 'cn_arena', 'eu_arena', 'asia_tour', 'world_tour'].includes(venue)) return { rows: 6, gap: 9, rowH: 9 };
  return { rows: 7, gap: 8, rowH: 8 }; // dome, stadion
}

/** Desain panggung khusus tiap venue, digambar di atas latar konser dasar. */
function drawVenue(g: Graphics, venue: string, w: number, h: number, floorY: number, accent: number, ls: number, crowd: number): void {
  const floor = (c: number) => g.rect(0, floorY, w, h - floorY).fill(c);
  switch (venue) {
    case 'cafe_live': {
      // dinding bata hangat, lampu untai, panggung kecil
      g.rect(0, 0, w, floorY).fill(0x5a2f24);
      for (let y = 0; y < floorY; y += 6) for (let x = (y / 6) % 2 ? 0 : 6; x < w; x += 12) g.rect(x, y, 11, 5).fill(0x7a3f2f);
      for (let x = 6; x < w; x += 14) g.circle(x, 10 + Math.sin(x / 20) * 4, 2).fill(0xfff3b0);
      g.rect(w * 0.2, floorY - 4, w * 0.6, 4).fill(0x8a5a2b);
      floor(0x3a2418);
      break;
    }
    case 'rooftop': {
      // langit malam & siluet kota
      for (let y = 0; y < floorY; y += 4) g.rect(0, y, w, 4).fill(y < floorY / 2 ? 0x1c1838 : 0x2e2a55);
      for (let x = 0, k = 0; x < w; k++) { const bw = 18 + ((k * 13) % 16); const bh = 20 + ((k * 29) % 40); g.rect(x, floorY - bh, bw - 2, bh).fill(0x141022); for (let wy = floorY - bh + 4; wy < floorY - 4; wy += 7) g.rect(x + 3, wy, 3, 3).fill({ color: 0xfff6a8, alpha: 0.6 }); x += bw; }
      g.rect(0, floorY - 3, w, 3).fill(0xb3b3c8);
      floor(0x4a4458);
      break;
    }
    case 'club': {
      // klub gelap, bar neon, bola disko
      g.rect(0, 0, w, floorY).fill(0x0b0712);
      for (let k = 0; k < 6; k++) g.rect(0, 12 + k * 10, w, 2).fill({ color: [0xff3e7f, 0x4fa3ff, 0x5ed6a0][k % 3]!, alpha: 0.5 });
      g.circle(w / 2, 14, 8).fill(0xc0c0c8);
      for (let k = 0; k < 8; k++) g.rect(w / 2 - 6 + (k % 4) * 3, 8 + Math.floor(k / 4) * 6, 2, 2).fill(0xffffff);
      floor(0x1b1429);
      break;
    }
    case 'theater':
    case 'jp_hall':
    case 'eu_hall':
    case 'us_theater': {
      // gedung teater: tirai merah besar, balkon
      for (let x = 0; x < w; x += 10) g.rect(x, 0, 5, floorY).fill(venue === 'jp_hall' ? 0x7a1828 : 0x8c1c2e);
      g.rect(0, 0, w, 10).fill(0xb0242f);
      g.rect(0, 10, w, 2).fill(0xffc857);
      g.rect(w * 0.18, 14, w * 0.64, floorY - 16).fill({ color: 0x1b1429, alpha: 0.6 });
      for (let x = 0; x < w; x += 8) g.rect(x, floorY + 18, 6, 2).fill({ color: 0xd4af37, alpha: 0.5 }); // pagar balkon
      break;
    }
    case 'univ_festival': {
      // panggung kampus: spanduk & bendera, langit sore
      for (let y = 0; y < floorY; y += 4) g.rect(0, y, w, 4).fill([0xff8c42, 0xff6fa8, 0x7a5fa3][Math.min(2, Math.floor((y / floorY) * 3))]!);
      g.rect(w * 0.15, 8, w * 0.7, 12).fill(0xf4eeff);
      g.rect(w * 0.17, 11, w * 0.66, 6).fill(accent);
      for (let x = 4; x < w; x += 12) g.poly([x, 22, x + 8, 22, x + 4, 30]).fill([0xffc857, 0x5ed6a0, 0x4fa3ff][(x / 12) % 3 | 0]!);
      break;
    }
    case 'open_air': {
      // taman terbuka: langit, rangka truss, pepohonan
      for (let y = 0; y < floorY; y += 4) g.rect(0, y, w, 4).fill(y < floorY * 0.5 ? 0x4b3a8f : 0xa06cff);
      for (const x of [w * 0.12, w * 0.88 - 6]) g.rect(x, 6, 6, floorY - 6).fill(0x3a3d42);
      g.rect(w * 0.12, 6, w * 0.76, 6).fill(0x3a3d42);
      for (let x = 0; x < w; x += 22) g.circle(x, floorY - 6, 9).fill(0x2f5d3a);
      floor(0x3a5a2f);
      break;
    }
    case 'online': {
      // studio virtual: lantai grid, layar komentar & hati melayang
      g.rect(0, 0, w, h).fill(0x101a2e);
      for (let x = 0; x < w; x += 12) g.rect(x, floorY, 1, h - floorY).fill({ color: 0x38e8d0, alpha: 0.4 });
      for (let y = floorY; y < h; y += 8) g.rect(0, y, w, 1).fill({ color: 0x38e8d0, alpha: 0.4 });
      g.rect(w * 0.2, 8, w * 0.6, floorY * 0.45).fill(0x1b1429).rect(w * 0.2 + 3, 11, w * 0.6 - 6, floorY * 0.45 - 6).fill(accent);
      for (let k = 0; k < 10; k++) g.rect(6 + ((k * 41) % (w - 40)), floorY + 6 + ((k * 17) % (h - floorY - 12)), 26, 5).fill({ color: 0xf4eeff, alpha: 0.7 });
      for (let k = 0; k < 8; k++) g.circle(w - 14 - (k % 3) * 6, floorY - 10 - k * 6, 2).fill(0xff3e7f);
      break;
    }
    case 'arena':
    case 'us_arena':
    case 'cn_arena':
    case 'eu_arena':
    case 'gymnasium':
    case 'asia_tour':
    case 'world_tour': {
      // arena: layar samping besar & tribun berlapis dengan titik lightstick
      for (const x of [4, w - 34]) g.rect(x, 56, 30, 24).fill(INK).rect(x + 1, 57, 28, 22).fill(accent).rect(x + 1, 57, 28, 2).fill({ color: 0xffffff, alpha: 0.5 });
      for (let r = 0; r < 3; r++) for (let x = 0; x < w; x += 4) if ((x < w * 0.14 || x > w * 0.85) && (x + r * 7) % 9 < crowd * 9) g.rect(x, 36 + r * 5, 2, 2).fill({ color: ls, alpha: 0.7 });
      break;
    }
    case 'dome':
    case 'jp_dome':
    case 'cn_stadium':
    case 'sea_stadium':
    case 'eu_stadium':
    case 'stadium': {
      // stadion/dome: atap atau langit, tribun raksasa penuh lautan lightstick
      if (venue === 'stadium') for (let k = 0; k < 30; k++) g.circle((k * 53) % w, (k * 23) % 20, 1).fill(0xffffff);
      else g.rect(0, 0, w, 8).fill(0x2e2244).rect(0, 8, w, 2).fill(0x4b3a6b);
      for (let r = 0; r < 6; r++) {
        g.rect(0, 12 + r * 6, w, 5).fill(0x1b1429);
        for (let x = (r % 2) * 2; x < w; x += 3) if (((x * 7 + r * 13) % 100) / 100 < crowd) g.rect(x, 13 + r * 6, 1, 2).fill({ color: ls, alpha: 0.85 });
      }
      for (const x of [w * 0.06, w * 0.8]) g.rect(x, 50, w * 0.14, 20).fill(0x1b1429).rect(x + 2, 52, w * 0.14 - 4, 16).fill(accent);
      break;
    }
  }
}
