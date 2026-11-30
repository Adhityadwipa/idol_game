// 40 ikon UI 16×16 digambar dengan primitif lalu diberi outline & bayangan.
import { CharGrid, type SpriteTemplate } from './template';

type Draw = (g: CharGrid) => void;
interface IconDef {
  primary: string;
  secondary?: string;
  draw: Draw;
}

const circle = (g: CharGrid, cx: number, cy: number, r: number, ch = 'p') => {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r + 0.3) g.set(x, y, ch);
};
const ring = (g: CharGrid, cx: number, cy: number, r: number, ch = 'p') => {
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const d = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);
      if (d <= r + 0.5 && d >= r - 0.6) g.set(x, y, ch);
    }
};
const rect = (g: CharGrid, x0: number, y0: number, x1: number, y1: number, ch = 'p') => {
  for (let y = Math.round(y0); y <= Math.round(y1); y++) for (let x = Math.round(x0); x <= Math.round(x1); x++) g.set(x, y, ch);
};
const line = (g: CharGrid, x0: number, y0: number, x1: number, y1: number, ch = 'p') => {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= n; i++) g.set(Math.round(x0 + ((x1 - x0) * i) / (n || 1)), Math.round(y0 + ((y1 - y0) * i) / (n || 1)), ch);
};
const heart = (g: CharGrid, ox = 0, oy = 0, ch = 'p') => {
  circle(g, 5 + ox, 6 + oy, 2.6, ch);
  circle(g, 10 + ox, 6 + oy, 2.6, ch);
  for (let y = 7; y <= 13; y++) {
    const w = 13 - y;
    rect(g, 7.5 - w + ox, y + oy, 7.5 + w + ox, y + oy, ch);
  }
};
const star = (g: CharGrid, ch = 'p') => {
  rect(g, 7, 2, 8, 5, ch);
  rect(g, 2, 6, 13, 7, ch);
  rect(g, 4, 8, 11, 9, ch);
  rect(g, 5, 10, 10, 10, ch);
  rect(g, 4, 11, 6, 13, ch);
  rect(g, 9, 11, 11, 13, ch);
  rect(g, 6, 4, 9, 6, ch);
};
const person = (g: CharGrid, ox = 0, ch = 'p') => {
  circle(g, 7.5 + ox, 5, 2.8, ch);
  rect(g, 3 + ox, 10, 12 + ox, 13, ch);
  rect(g, 4 + ox, 9, 11 + ox, 9, ch);
};

export const ICONS: Record<string, IconDef> = {
  money: { primary: '#FFC857', draw: (g) => { circle(g, 7.5, 7.5, 6); rect(g, 7, 4, 8, 11, 'S'); rect(g, 5, 5, 10, 5, 'S'); rect(g, 5, 10, 10, 10, 'S'); } , secondary: '#C98F1F' },
  fans: { primary: '#FF6FA8', draw: (g) => { person(g, -2, 's'); person(g, 2); }, secondary: '#B39DDB' },
  stamina: { primary: '#5ED6A0', draw: (g) => { rect(g, 2, 4, 12, 11); rect(g, 13, 6, 14, 9); rect(g, 3, 5, 9, 10, 's'); }, secondary: '#2FA8A0' },
  stress: { primary: '#E0475B', draw: (g) => { circle(g, 7.5, 8, 6); line(g, 4, 5, 6, 6, 'n'); line(g, 11, 5, 9, 6, 'n'); rect(g, 5, 11, 10, 11, 'n'); } },
  mood: { primary: '#FFC857', draw: (g) => { circle(g, 7.5, 7.5, 6); rect(g, 5, 5, 5, 7, 'n'); rect(g, 10, 5, 10, 7, 'n'); line(g, 4, 9, 6, 11, 'n'); rect(g, 6, 11, 9, 11, 'n'); line(g, 9, 11, 11, 9, 'n'); } },
  trophy: { primary: '#FFC857', draw: (g) => { rect(g, 4, 2, 11, 7); rect(g, 5, 8, 10, 9); rect(g, 7, 10, 8, 11); rect(g, 4, 12, 11, 13, 'S'); ring(g, 3, 5, 1.6); ring(g, 12, 5, 1.6); }, secondary: '#9A6B47' },
  chart: { primary: '#4FA3FF', draw: (g) => { rect(g, 2, 9, 4, 13); rect(g, 6, 6, 8, 13, 's'); rect(g, 10, 2, 12, 13); rect(g, 1, 14, 14, 14, 'n'); }, secondary: '#FF6FA8' },
  calendar: { primary: '#F4EEFF', draw: (g) => { rect(g, 2, 3, 13, 13); rect(g, 2, 3, 13, 5, 's'); rect(g, 4, 1, 4, 3, 'n'); rect(g, 11, 1, 11, 3, 'n'); for (const [x, y] of [[4,7],[7,7],[10,7],[4,10],[7,10],[10,10]]) rect(g, x!, y!, x! + 1, y! + 1, 'S'); }, secondary: '#E0475B' },
  mic: { primary: '#B39DDB', draw: (g) => { circle(g, 7.5, 4.5, 3.2); rect(g, 7, 8, 8, 13, 'n'); rect(g, 5, 14, 10, 14, 'n'); } },
  'dance-shoe': { primary: '#FF6FA8', draw: (g) => { rect(g, 2, 6, 6, 10); rect(g, 2, 9, 13, 11); rect(g, 2, 12, 13, 12, 'w'); rect(g, 6, 7, 8, 8, 'w'); } },
  contract: { primary: '#F4EEFF', draw: (g) => { rect(g, 3, 1, 12, 14); for (let y = 4; y <= 10; y += 2) rect(g, 5, y, 10, y, 'S'); line(g, 6, 12, 10, 12, 's'); }, secondary: '#2B5FD9' },
  news: { primary: '#F4EEFF', draw: (g) => { rect(g, 1, 3, 14, 13); rect(g, 3, 5, 7, 9, 's'); for (let y = 5; y <= 11; y += 2) rect(g, 9, y, 12, y, 'S'); rect(g, 3, 11, 7, 11, 'S'); }, secondary: '#7A5FA3' },
  sns: { primary: '#4FA3FF', draw: (g) => { rect(g, 2, 2, 13, 10); line(g, 4, 11, 4, 13); line(g, 4, 13, 6, 11); rect(g, 4, 4, 11, 4, 'w'); rect(g, 4, 6, 9, 6, 'w'); rect(g, 4, 8, 10, 8, 'w'); } },
  collab: { primary: '#5ED6A0', draw: (g) => { circle(g, 5, 8, 4); circle(g, 10, 8, 4, 's'); rect(g, 7, 6, 8, 10, 'h'); }, secondary: '#FF6FA8' },
  outfit: { primary: '#FF6FA8', draw: (g) => { rect(g, 5, 2, 10, 13); rect(g, 2, 3, 4, 8); rect(g, 11, 3, 13, 8); rect(g, 7, 2, 8, 3, 'n'); } },
  hair: { primary: '#7A5FA3', draw: (g) => { circle(g, 7.5, 7, 6); rect(g, 1, 7, 3, 14); rect(g, 12, 7, 14, 14); rect(g, 4, 7, 11, 14, 'k'); }, secondary: '#7A5FA3' },
  makeup: { primary: '#E0475B', draw: (g) => { rect(g, 6, 2, 9, 7); rect(g, 5, 8, 10, 14, 's'); rect(g, 6, 1, 9, 1, 'h'); }, secondary: '#FFC857' },
  concert: { primary: '#B39DDB', draw: (g) => { line(g, 1, 14, 6, 2, 'g'); line(g, 14, 14, 9, 2, 'g'); rect(g, 1, 12, 14, 14, 'p'); person(g, 0, 's'); }, secondary: '#FF6FA8' },
  ticket: { primary: '#FFC857', draw: (g) => { rect(g, 1, 4, 14, 11); rect(g, 10, 4, 10, 11, 'S'); circle(g, 1, 7.5, 1.2, '.'); circle(g, 14, 7.5, 1.2, '.'); }, secondary: '#C98F1F' },
  plane: { primary: '#F4EEFF', draw: (g) => { rect(g, 1, 7, 14, 8); line(g, 6, 7, 9, 2); line(g, 6, 8, 9, 13); rect(g, 2, 5, 3, 8); rect(g, 13, 7, 14, 8, 's'); }, secondary: '#4FA3FF' },
  settings: { primary: '#B39DDB', draw: (g) => { circle(g, 7.5, 7.5, 5); for (const [x, y] of [[7,0],[7,13],[0,7],[13,7],[2,2],[12,2],[2,12],[12,12]]) rect(g, x!, y!, x! + 1, y! + 1); circle(g, 7.5, 7.5, 2, '.'); } },
  home: { primary: '#FF8C42', draw: (g) => { for (let y = 1; y <= 7; y++) rect(g, 7.5 - y, y, 7.5 + y, y, 's'); rect(g, 2, 8, 13, 14); rect(g, 6, 10, 9, 14, 'S'); }, secondary: '#E0475B' },
  building: { primary: '#7A5FA3', draw: (g) => { rect(g, 3, 1, 12, 14); for (let y = 3; y <= 11; y += 3) for (const x of [5, 9]) rect(g, x, y, x + 1, y + 1, 'g'); } },
  star: { primary: '#FFC857', draw: (g) => star(g) },
  heart: { primary: '#FF3E7F', draw: (g) => heart(g) },
  music: { primary: '#5ED6A0', draw: (g) => { rect(g, 6, 1, 13, 2); rect(g, 6, 1, 7, 11); rect(g, 12, 1, 13, 9); circle(g, 4.5, 11.5, 2.2); circle(g, 10.5, 10, 2.2); } },
  camera: { primary: '#4B3A6B', draw: (g) => { rect(g, 1, 4, 14, 13); rect(g, 4, 2, 7, 3); circle(g, 7.5, 8.5, 3, 's'); circle(g, 7.5, 8.5, 1.4, 'n'); rect(g, 12, 5, 13, 5, 'g'); }, secondary: '#B39DDB' },
  clock: { primary: '#F4EEFF', draw: (g) => { circle(g, 7.5, 7.5, 6.3); rect(g, 7, 3, 8, 8, 'n'); rect(g, 8, 7, 11, 8, 'n'); } },
  lock: { primary: '#FFC857', draw: (g) => { ring(g, 7.5, 5, 3.2, 'S'); rect(g, 2, 7, 13, 14); rect(g, 7, 9, 8, 12, 'n'); }, secondary: '#8A8A9A' },
  check: { primary: '#5ED6A0', draw: (g) => { for (let i = 0; i < 3; i++) { line(g, 2, 7 + i, 6, 11 + i); line(g, 6, 11 + i, 13, 4 + i); } } },
  cross: { primary: '#E0475B', draw: (g) => { for (let i = 0; i < 3; i++) { line(g, 2 + i, 2, 13, 13 - i); line(g, 13 - i, 2, 2, 13 - i); } } },
  plus: { primary: '#5ED6A0', draw: (g) => { rect(g, 6, 2, 9, 13); rect(g, 2, 6, 13, 9); } },
  'arrow-up': { primary: '#5ED6A0', draw: (g) => { for (let y = 2; y <= 8; y++) rect(g, 7.5 - (y - 2), y, 7.5 + (y - 2), y); rect(g, 6, 9, 9, 14); } },
  'arrow-down': { primary: '#E0475B', draw: (g) => { for (let y = 7; y <= 13; y++) rect(g, 7.5 - (13 - y), y, 7.5 + (13 - y), y); rect(g, 6, 1, 9, 6); } },
  alert: { primary: '#FFC857', draw: (g) => { for (let y = 1; y <= 14; y++) rect(g, 7.5 - y / 2, y, 7.5 + y / 2, y); rect(g, 7, 5, 8, 10, 'n'); rect(g, 7, 12, 8, 13, 'n'); } },
  info: { primary: '#4FA3FF', draw: (g) => { circle(g, 7.5, 7.5, 6.3); rect(g, 7, 3, 8, 4, 'w'); rect(g, 7, 6, 8, 12, 'w'); } },
  crown: { primary: '#FFC857', draw: (g) => { rect(g, 2, 7, 13, 13); line(g, 2, 7, 2, 3); line(g, 7, 7, 7, 2); line(g, 8, 7, 8, 2); line(g, 13, 7, 13, 3); line(g, 2, 3, 5, 7); line(g, 13, 3, 10, 7); rect(g, 7, 9, 8, 10, 's'); }, secondary: '#E0475B' },
  album: { primary: '#2B5FD9', draw: (g) => { rect(g, 1, 1, 12, 14); circle(g, 11, 8, 4.5, 'n'); circle(g, 11, 8, 1.2, 's'); rect(g, 1, 1, 9, 14); rect(g, 3, 3, 7, 7, 's'); }, secondary: '#FF6FA8' },
  lightstick: { primary: '#FF6FA8', draw: (g) => { circle(g, 7.5, 4.5, 3.8); rect(g, 7, 8, 8, 14, 'n'); circle(g, 6.5, 3.5, 1, 'h'); } },
  user: { primary: '#B39DDB', draw: (g) => person(g) },
  // --- ikon tambahan: survival, award, media ---
  pyramid: { primary: '#FFC857', secondary: '#FF6FA8', draw: (g) => { for (let y = 3; y <= 13; y++) rect(g, 7.5 - (y - 2) * 0.62, y, 7.5 + (y - 2) * 0.62, y, y < 6 ? 's' : 'p'); rect(g, 1, 14, 14, 14, 'n'); } },
  film: { primary: '#F4EEFF', secondary: '#2B1E2F', draw: (g) => { rect(g, 1, 6, 14, 14); rect(g, 1, 2, 14, 5, 's'); for (const x of [3, 7, 11]) line(g, x, 2, x + 2, 5, 'w'); rect(g, 3, 9, 12, 9, 's'); rect(g, 3, 11, 9, 11, 's'); } },
  tv: { primary: '#4FA3FF', secondary: '#2B1E2F', draw: (g) => { rect(g, 1, 4, 14, 12, 's'); rect(g, 2, 5, 13, 11); line(g, 5, 1, 7, 3, 'n'); line(g, 10, 1, 8, 3, 'n'); rect(g, 4, 13, 11, 13, 'n'); rect(g, 3, 6, 5, 7, 'w'); } },
  radio: { primary: '#FF8C42', secondary: '#2B1E2F', draw: (g) => { rect(g, 1, 5, 14, 13); circle(g, 5, 9, 2.4, 's'); rect(g, 9, 7, 12, 7, 's'); rect(g, 9, 9, 12, 9, 's'); rect(g, 9, 11, 12, 11, 's'); line(g, 3, 4, 11, 1, 'n'); } },
  disc: { primary: '#B39DDB', secondary: '#FFC857', draw: (g) => { circle(g, 7.5, 7.5, 6.6); ring(g, 7.5, 7.5, 4.2, 'w'); circle(g, 7.5, 7.5, 2, 's'); circle(g, 7.5, 7.5, 0.6, 'n'); } },
  vote: { primary: '#5ED6A0', secondary: '#F4EEFF', draw: (g) => { rect(g, 2, 7, 13, 14); rect(g, 5, 1, 10, 6, 's'); line(g, 6, 4, 7, 5, 'p'); line(g, 7, 5, 9, 2, 'p'); rect(g, 4, 7, 11, 7, 'n'); } },
  gift: { primary: '#FF6FA8', secondary: '#FFC857', draw: (g) => { rect(g, 2, 6, 13, 14); rect(g, 1, 4, 14, 6); rect(g, 7, 4, 8, 14, 's'); circle(g, 5, 2.5, 1.6, 's'); circle(g, 10, 2.5, 1.6, 's'); } },
  female: { primary: '#FF6FA8', draw: (g) => { ring(g, 7.5, 5.5, 4); rect(g, 7, 10, 8, 15); rect(g, 5, 12, 10, 13); } },
  male: { primary: '#4FA3FF', draw: (g) => { ring(g, 6, 9.5, 4); line(g, 9, 6, 13, 2); rect(g, 10, 1, 14, 2); rect(g, 13, 1, 14, 5); } },
};

export const ICON_IDS = Object.keys(ICONS);

function shade(g: CharGrid): void {
  const rows = g.rows();
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      if (rows[y]![x] !== 'p') continue;
      const right = rows[y]![x + 1] ?? '.';
      const below = rows[y + 1]?.[x] ?? '.';
      if (right === '.' || below === '.') g.set(x, y, 'P');
      const left = rows[y]![x - 1] ?? '.';
      const above = rows[y - 1]?.[x] ?? '.';
      if (left === '.' && above === '.') g.set(x, y, 'h');
    }
}

const cache = new Map<string, SpriteTemplate>();
export function iconTemplate(id: string): SpriteTemplate {
  const hit = cache.get(id);
  if (hit) return hit;
  const def = ICONS[id] ?? ICONS.info!;
  const g = new CharGrid(16, 16);
  def.draw(g);
  shade(g);
  g.outline();
  const t: SpriteTemplate = { id: `icon-${id}`, w: 16, h: 16, anchor: [8, 8], frames: [g.rows()], kind: 'ui' };
  cache.set(id, t);
  return t;
}
export function iconColors(id: string): { primary: string; secondary: string } {
  const d = ICONS[id] ?? ICONS.info!;
  return { primary: d.primary, secondary: d.secondary ?? d.primary };
}
