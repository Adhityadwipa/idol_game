import { addMoney, balance } from './core';
import { groupFans } from './idol';
import { hasUnlock } from './levels';
import { GameError } from './recruit';
import type { Agency, GameState, ID, WeekReport } from './types';

const cfg = () => balance.invest;
export const STAKE_STEPS = [0.1, 0.25, 0.51] as const;

/** Nilai agensi: kas + kekuatan fandom grupnya + reputasi. */
export function valuation(state: GameState, id: ID): number {
  const a = state.agencies[id];
  if (!a) return 0;
  const fans = Object.values(state.groups).filter((g) => g.agency_id === id && g.status !== 'disbanded').reduce((s, g) => s + groupFans(g), 0);
  return Math.round(Math.max(0, a.money) * 0.5 + fans * cfg().per_fan + a.reputation * cfg().per_rep);
}

/** Agensi NPC domestik yang bisa dibeli sahamnya. */
export function investable(state: GameState): Agency[] {
  return Object.values(state.agencies).filter((a) => !a.is_player && !a.bankrupt && ['big', 'mid', 'small', 'foreign'].includes(a.tier) && a.name !== 'Next Debut Project');
}

/** Beli saham: manajemen artis tetap di agensi itu, pemain hanya investor yang menerima dividen. */
export function buyStake(state: GameState, id: ID, step: number): void {
  if (!hasUnlock(state, 'acquisition')) throw new GameError('err.locked');
  if (!investable(state).some((a) => a.id === id)) throw new GameError('err.notFound');
  const h = (state.holdings ??= {});
  const add = Math.min(step, 1 - (h[id] ?? 0));
  if (add <= 0.001) throw new GameError('err.inv.full');
  const price = Math.round(valuation(state, id) * add);
  const me = state.agencies[state.player_agency_id]!;
  if (me.money < price) throw new GameError('err.money');
  addMoney(state, me.id, -price, 'invest');
  state.agencies[id]!.money += price; // modal masuk ke agensi itu
  h[id] = Math.round(((h[id] ?? 0) + add) * 100) / 100;
  if (state.label && !state.label.members.includes(id)) state.label.members.push(id);
}

export function foundLabel(state: GameState, name: string, color: string, logo: number): void {
  if (!hasUnlock(state, 'investor')) throw new GameError('err.locked');
  if (state.label) throw new GameError('err.inv.hasLabel');
  const me = state.agencies[state.player_agency_id]!;
  if (me.money < cfg().label_cost) throw new GameError('err.money');
  addMoney(state, me.id, -cfg().label_cost, 'invest');
  state.label = { name, color, logo, founded_week: state.week, members: Object.keys(state.holdings ?? {}) };
}

/** Ajak agensi rekanan (relasi baik) bernaung di label tanpa membeli saham. */
export function inviteToLabel(state: GameState, id: ID): void {
  const l = state.label;
  if (!l) throw new GameError('err.notFound');
  const a = state.agencies[id];
  if (!a || !investable(state).includes(a) || l.members.includes(id)) throw new GameError('err.notFound');
  if (!(state.holdings?.[id]) && a.relation < cfg().partner_relation) throw new GameError('err.inv.relation', { n: cfg().partner_relation });
  l.members.push(id);
  a.relation = Math.min(100, a.relation + 5);
}

/** Mingguan: dividen saham (+bonus label) dan biaya naungan dari rekanan label. */
export function payHoldings(state: GameState, report: WeekReport): void {
  let total = 0;
  for (const [id, share] of Object.entries(state.holdings ?? {})) {
    if (state.agencies[id]?.bankrupt) continue;
    total += valuation(state, id) * share * cfg().dividend_rate * (state.label?.members.includes(id) ? cfg().label_bonus : 1);
  }
  for (const id of state.label?.members ?? []) if (!state.holdings?.[id] && !state.agencies[id]?.bankrupt) total += valuation(state, id) * cfg().label_fee;
  if (total < 1) return;
  addMoney(state, state.player_agency_id, total, 'invest');
  report.lines.push({ key: 'rep.dividend', vars: { amount: Math.round(total * balance.economy.player_income_mult) } });
}
