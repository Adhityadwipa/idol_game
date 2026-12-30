// Identitas era: pola 8×8 dan simbol 7×7 yang sama dipakai di sampul, tiket, panggung, kotak, dan menu grup.
import type { Era } from '@/engine/brand';

const ON: Record<string, (x: number, y: number) => boolean> = {
  stripes: (x, y) => (x + y) % 8 < 4,
  dots: (x, y) => x > 1 && x < 6 && y > 1 && y < 6 && !((x === 2 || x === 5) && (y === 2 || y === 5)),
  checks: (x, y) => x < 4 !== y < 4,
  waves: (x, y) => (y + [0, 0, 1, 2, 3, 3, 2, 1][x]!) % 8 < 3,
  zigzag: (x, y) => (y + (x < 4 ? x : 7 - x)) % 8 < 4,
  diamonds: (x, y) => Math.abs(x - 3.5) + Math.abs(y - 3.5) < 4,
};
export const eraOn = (pattern: string, x: number, y: number): boolean => ON[pattern]?.(x & 7, y & 7) ?? false;

export const ERA_SYMBOLS: Record<string, string[]> = {
  star: ['...#...', '..###..', '#######', '.#####.', '..###..', '.##.##.', '.#...#.'],
  heart: ['.##.##.', '#######', '#######', '#######', '.#####.', '..###..', '...#...'],
  moon: ['..###..', '.##....', '##.....', '##.....', '##.....', '.##...#', '..####.'],
  crown: ['.......', '#..#..#', '##.#.##', '#######', '#######', '#######', '.......'],
  bolt: ['...###.', '..###..', '.###...', '######.', '...###.', '..##...', '.##....'],
  flower: ['..###..', '..###..', '###.###', '##...##', '###.###', '..###..', '..###..'],
  drop: ['...#...', '...#...', '..###..', '.#####.', '.##.##.', '.#####.', '..###..'],
  key: ['.###...', '##.##..', '##.##..', '.###...', '..#....', '..###..', '..##...'],
};
/** Ubin pola sebagai latar CSS (untuk panel, tiket, kotak). */
export const eraCss = (e: Pick<Era, 'pattern' | 'colors'>, size = 24): React.CSSProperties => {
  let d = '';
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (eraOn(e.pattern, x, y)) d += `M${x} ${y}h1v1h-1z`;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='8' height='8' shape-rendering='crispEdges'><path d='${d}' fill='${e.colors[1]}'/></svg>`;
  return { backgroundColor: e.colors[0], backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`, backgroundSize: `${size}px ${size}px`, imageRendering: 'pixelated' };
};
