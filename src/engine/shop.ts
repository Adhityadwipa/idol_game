// Toko merchandise di lantai 1 agensi & waktu sosial di lobi (mingguan).
import { addMoney, clamp, player } from './core';
import { changeRelation } from './group';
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

export function runShop(state: GameState, report: WeekReport): void {
  const units = shopUnits(state);
  const revenue = Math.round(units * MERCH_PRICE * MARGIN);
  addMoney(state, state.player_agency_id, revenue, 'merch');
  state.shop_sales = [...(state.shop_sales ?? []), units].slice(-8);
  if (units >= 200) report.lines.push({ key: 'rep.shop', vars: { n: units, rev: revenue } });
}

/** Waktu sosial di lobi: stres turun sedikit, mood naik, relasi antar anggota menguat. */
export function socialTime(state: GameState): void {
  const a = player(state);
  const bonus = 1 + a.facilities.building * 0.2;
  const idols = Object.values(state.idols).filter((i) => i.agency_id === a.id && (i.status === 'trainee' || i.status === 'active'));
  for (const i of idols) {
    if (i.activity === 'rest') continue;
    i.condition.stress = clamp(i.condition.stress - 1 * bonus, 0, 100);
    i.condition.mood = clamp(i.condition.mood + 1, 0, 100);
  }
  for (const g of Object.values(state.groups).filter((x) => x.agency_id === a.id && x.status !== 'disbanded'))
    for (let x = 0; x < g.member_ids.length; x++) for (let y = x + 1; y < g.member_ids.length; y++) changeRelation(g, g.member_ids[x]!, g.member_ids[y]!, 0.4);
}
