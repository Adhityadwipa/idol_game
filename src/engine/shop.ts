// Toko merchandise di lantai 1 agensi & waktu sosial di lobi (mingguan).
import { merchItems } from '@/data/catalog';
import { addMoney, clamp, player } from './core';
import { GameError } from './recruit';
import { hasUnlock } from './levels';
import type { GameState, WeekReport } from './types';

export const MERCH_PRICE = 25_000;
const MARGIN = 0.4;

/** Unit merch terjual minggu ini di toko agensi (deterministik, dari ukuran fandom). */
export function shopUnits(state: GameState): number {
  const a = player(state);
  const groups = Object.values(state.groups).filter((g) => g.agency_id === a.id && g.status === 'active');
  const fanUnits = groups.reduce((s, g) => s + g.fans.core * 0.0035 + g.fans.casual * 0.0004, 0);
  const base = 10 + a.facilities.building * 6; // barang agensi & trainee tetap laku sedikit
  return Math.round((base + fanUnits) * (hasUnlock(state, 'merch') ? 1 : 0.5) * (1 + a.reputation / 200));
}

/** Jumlah jenis barang yang boleh dijual per grup (naik dengan level gedung). */
export function merchSlots(state: GameState): number {
  return 2 + Math.floor(player(state).facilities.building / 2);
}

export const DEFAULT_MERCH = ['photocard', 'poster'];
export function merchLinesOf(state: GameState, groupId: string): string[] {
  return state.merch_lines?.[groupId] ?? DEFAULT_MERCH;
}

export function setMerchLines(state: GameState, groupId: string, items: string[]): void {
  const g = state.groups[groupId];
  if (!g || g.agency_id !== state.player_agency_id) throw new GameError('err.notFound');
  const ok = new Set(merchItems().map((m) => m.id));
  const list = [...new Set(items)].filter((x) => ok.has(x));
  if (list.length > merchSlots(state)) throw new GameError('err.merchSlots', { n: merchSlots(state) });
  (state.merch_lines ??= {})[groupId] = list;
}

/** Perkiraan penjualan satu barang per minggu untuk satu grup (deterministik). */
export function merchUnits(state: GameState, groupId: string, itemId: string): number {
  const g = state.groups[groupId];
  const m = merchItems().find((x) => x.id === itemId);
  if (!g || !m || g.status !== 'active') return 0;
  const a = player(state);
  const buyers = g.fans.core * (0.004 * m.core + 0.0015) + g.fans.casual * 0.0004 * (1.2 - m.core);
  const hot = g.last_release_week !== null && state.week - g.last_release_week <= 4 ? 1.3 : 1;
  return Math.round(buyers * m.appeal * hot * (hasUnlock(state, 'merch') ? 1 : 0.5) * (1 + a.reputation / 200));
}

export function runShop(state: GameState, report: WeekReport): void {
  // barang umum agensi (selalu ada)
  const base = shopUnits(state) - Math.round(Object.values(state.groups).filter((g) => g.agency_id === state.player_agency_id && g.status === 'active').reduce((s, g) => s + g.fans.core * 0.0035 + g.fans.casual * 0.0004, 0));
  let units = Math.max(0, base);
  let revenue = Math.round(units * MERCH_PRICE * MARGIN);
  const last: NonNullable<GameState['merch_last']> = [];
  for (const g of Object.values(state.groups).filter((x) => x.agency_id === state.player_agency_id && x.status === 'active'))
    for (const id of merchLinesOf(state, g.id)) {
      const m = merchItems().find((x) => x.id === id);
      if (!m) continue;
      const u = merchUnits(state, g.id, id);
      const profit = Math.round(u * (m.price - m.cost));
      units += u;
      revenue += profit;
      if (u > 0) last.push({ group_id: g.id, item: id, units: u, profit });
    }
  addMoney(state, state.player_agency_id, revenue, 'merch');
  state.merch_last = last;
  state.shop_sales = [...(state.shop_sales ?? []), units].slice(-8);
  if (units >= 200) report.lines.push({ key: 'rep.shop', vars: { n: units, rev: revenue } });
}

/** Waktu sosial di lobi: stres turun sedikit, mood naik (relasi dihitung di romance.ts). */
export function socialTime(state: GameState): void {
  const a = player(state);
  const bonus = 1 + a.facilities.building * 0.2;
  const idols = Object.values(state.idols).filter((i) => i.agency_id === a.id && (i.status === 'trainee' || i.status === 'active'));
  for (const i of idols) {
    if (i.activity === 'rest') continue;
    i.condition.stress = clamp(i.condition.stress - 1 * bonus, 0, 100);
    i.condition.mood = clamp(i.condition.mood + 1, 0, 100);
  }
}
