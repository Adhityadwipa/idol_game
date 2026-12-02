// Peta kota fiktif (VISUAL_SPEC §4): gedung agensi pemain & NPC, stasiun TV, venue, bandara, kafe fansign.
import { Container, Graphics, Rectangle, Sprite, type Application } from 'pixi.js';
import type { GameState } from '@/engine';
import { iconColors, iconTemplate } from '@/sprites/icons';
import { renderTemplate } from '@/sprites/render';

export type CitySpot = { kind: 'agency'; id: string } | { kind: 'place'; id: 'tv' | 'venue' | 'airport' | 'cafe' | 'award' };

export function buildCity(app: Application, w: number, h: number, state: GameState, onPick: (s: CitySpot) => void): () => void {
  const root = new Container();
  app.stage.addChild(root);
  const g = new Graphics();
  g.rect(0, 0, w, h).fill(0x2fa8a0);
  // jalan
  for (let y = 40; y < h; y += 90) g.rect(0, y, w, 14).fill(0x4a4458);
  for (let x = 60; x < w; x += 140) g.rect(x, 0, 14, h).fill(0x4a4458);
  for (let y = 46; y < h; y += 90) for (let x = 0; x < w; x += 16) g.rect(x, y, 8, 2).fill(0xf4eeff);
  // sungai
  g.rect(0, h - 22, w, 22).fill(0x4fa3ff);
  for (let x = 0; x < w; x += 12) g.rect(x + ((x / 12) % 2) * 4, h - 16, 6, 2).fill(0x9be7ff);
  // pohon
  for (let k = 0; k < 40; k++) {
    const x = (k * 71) % w;
    const y = 20 + ((k * 37) % (h - 50));
    g.circle(x, y, 4).fill(0x5ed6a0);
  }
  root.addChild(g);
  const agencies = Object.values(state.agencies).filter((a) => !a.bankrupt && a.tier !== 'overseas' && a.tier !== 'jp');
  const spots: { x: number; y: number; w: number; h: number; color: number; spot: CitySpot; icon?: string; tall: number }[] = [];
  const cols = Math.max(4, Math.floor((w - 20) / 52));
  agencies.forEach((a, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const tall = a.is_player ? 34 : a.tier === 'big' ? 40 : a.tier === 'mid' ? 28 : a.tier === 'foreign' ? 30 : 18;
    spots.push({ x: 14 + col * 52, y: 60 + row * 70, w: 30, h: tall, color: parseInt(a.color.slice(1), 16), spot: { kind: 'agency', id: a.id }, tall });
  });
  const places: [CitySpot, string, number][] = [
    [{ kind: 'place', id: 'tv' }, 'camera', 0x7a5fa3],
    [{ kind: 'place', id: 'venue' }, 'concert', 0xff6fa8],
    [{ kind: 'place', id: 'airport' }, 'plane', 0xc0c0c8],
    [{ kind: 'place', id: 'cafe' }, 'heart', 0xffc857],
    [{ kind: 'place', id: 'award' }, 'trophy', 0xd4af37],
  ];
  const py = Math.min(h - 70, 60 + (Math.ceil(agencies.length / cols)) * 70);
  places.forEach(([spot, icon, color], k) => spots.push({ x: 20 + k * Math.floor((w - 40) / places.length), y: py, w: 40, h: 24, color, spot, icon, tall: 24 }));
  for (const s of spots) {
    const c = new Container();
    const b = new Graphics();
    const base = s.y + 40;
    b.rect(s.x + 2, base - s.tall + 2, s.w, s.tall).fill({ color: 0x000000, alpha: 0.25 });
    b.rect(s.x, base - s.tall, s.w, s.tall).fill(s.color);
    b.rect(s.x, base - s.tall, s.w, 3).fill(0xffffff);
    for (let wy = base - s.tall + 6; wy < base - 4; wy += 7) for (let wx = s.x + 4; wx < s.x + s.w - 4; wx += 7) b.rect(wx, wy, 3, 3).fill({ color: 0xfff3b0, alpha: 0.8 });
    if (s.spot.kind === 'agency' && state.agencies[s.spot.id]!.is_player) {
      b.rect(s.x + s.w / 2 - 1, base - s.tall - 10, 2, 10).fill(0xf4eeff);
      b.rect(s.x + s.w / 2 + 1, base - s.tall - 10, 8, 5).fill(0xff3e7f);
    }
    c.addChild(b);
    if (s.icon) {
      const ic = new Sprite(renderTemplate(iconTemplate(s.icon), iconColors(s.icon)));
      ic.x = s.x + s.w / 2 - 8;
      ic.y = base - s.tall - 18;
      c.addChild(ic);
    }
    c.eventMode = 'static';
    c.cursor = 'pointer';
    c.hitArea = new Rectangle(s.x - 2, base - s.tall - 18, s.w + 4, s.tall + 18);
    c.on('pointertap', () => onPick(s.spot));
    root.addChild(c);
  }
  return () => root.destroy({ children: true });
}
