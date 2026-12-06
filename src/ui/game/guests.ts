import type { GameState, ID, Idol } from '@/engine';
import { outfitSprite } from '@/engine/style';

/** Artis lain yang sedang promosi (rilis ≤ 4 minggu): satu perwakilan per grup, untuk tamu di sisi panggung. */
export function lineupGuests(s: GameState, exclude: ID[], n = 4) {
  return Object.values(s.groups)
    .filter((g) => g.status === 'active' && !exclude.includes(g.id) && g.last_release_week !== null && s.week - (g.last_release_week ?? -99) <= 4)
    .sort((a, b) => b.fans.core + b.fans.casual - (a.fans.core + a.fans.casual))
    .slice(0, n)
    .map((g) => s.idols[g.member_ids[0] ?? ''])
    .filter((i): i is Idol => !!i)
    .map((i) => ({ id: i.id, app: i.appearance, outfit: outfitSprite(i, 'stage') }));
}
