// Keuangan (SPEC §14.3): biaya bulanan, laporan laba-rugi, pinjaman, kebangkrutan.
import { addLog, addMoney, balance, calendar, player } from './core';
import { STAFF_ROLES, type GameState, type MonthReport, type WeekReport, type FacilityId } from './types';
import { managerSalaries } from './managers';
import { GameError } from './recruit';

export function staffSalary(role: (typeof STAFF_ROLES)[number], level: number): number {
  if (level <= 0) return 0;
  const [lo, hi] = balance.staff_salary[role] as [number, number];
  return Math.round(lo + ((hi - lo) * (level - 1)) / 4);
}

export function monthlyCosts(state: GameState): Record<string, number> {
  const a = player(state);
  const roster = Object.values(state.idols).filter((i) => i.agency_id === a.id);
  const trainees = roster.filter((i) => i.status === 'trainee').length;
  const actives = roster.filter((i) => i.status === 'active' || i.status === 'hiatus');
  const staff = STAFF_ROLES.reduce((s, r) => s + staffSalary(r, a.staff[r]), 0) + managerSalaries(state);
  const upkeep = Object.values(a.facilities).reduce((s, l) => s + l, 0) * balance.facility_upkeep;
  const interest = a.loans.reduce((s, l) => s + l.principal * l.rate, 0);
  return {
    trainee: trainees * balance.economy.trainee_cost_per_month,
    salary: actives.reduce((s, i) => s + (i.contract?.salary ?? balance.economy.idol_salary_per_month), 0),
    staff,
    upkeep,
    rent: balance.economy.office_rent_per_month,
    interest: Math.round(interest),
  };
}

/** Tutup bulan: bayar biaya, catat utang trainee, buat laporan. */
export function closeMonth(state: GameState, report: WeekReport): void {
  const a = player(state);
  const costs = monthlyCosts(state);
  for (const [k, v] of Object.entries(costs)) if (v > 0) addMoney(state, a.id, -v, k);
  // biaya trainee dicatat sebagai utang trainee (dibayar dari penghasilan setelah debut)
  for (const i of Object.values(state.idols))
    if (i.agency_id === a.id && i.status === 'trainee' && i.contract) i.contract.debt += balance.economy.trainee_cost_per_month;
  const { year, month } = calendar(state.week);
  const rep: MonthReport = { year, month, income: { ...state.month_income }, expense: { ...state.month_expense }, money_end: a.money };
  state.ledger.push(rep);
  if (state.ledger.length > 60) state.ledger.shift();
  state.month_income = {};
  state.month_expense = {};
  report.month_report = rep;
}

/** Kebangkrutan: uang negatif 12 minggu berturut-turut. */
export function checkBankruptcy(state: GameState, report: WeekReport): void {
  const a = player(state);
  a.negative_weeks = a.money < 0 ? a.negative_weeks + 1 : 0;
  if (a.money < 0 && a.negative_weeks === 4) report.lines.push({ key: 'rep.negativeMoney', vars: {} });
  if (a.negative_weeks >= balance.economy.bankrupt_negative_weeks) {
    a.bankrupt = true;
    addLog(state, 'log.bankrupt', {});
  }
}

export function takeLoan(state: GameState, amount: number): void {
  const a = player(state);
  const owed = a.loans.reduce((s, l) => s + l.principal, 0);
  if (amount <= 0 || owed + amount > balance.economy.loan_max) throw new GameError('err.loanLimit', { max: balance.economy.loan_max });
  a.loans.push({ id: `L${state.week}-${a.loans.length}`, principal: amount, rate: balance.economy.loan_rate_per_month });
  addMoney(state, a.id, amount, 'loan');
  addLog(state, 'log.loan', { amount });
}

export function repayLoan(state: GameState, loanId: string): void {
  const a = player(state);
  const l = a.loans.find((x) => x.id === loanId);
  if (!l) throw new GameError('err.notFound');
  if (a.money < l.principal) throw new GameError('err.money');
  addMoney(state, a.id, -l.principal, 'loan');
  a.loans = a.loans.filter((x) => x.id !== loanId);
}

export function facilityCost(level: number): number {
  return balance.facility_cost[level] ?? Infinity;
}

export function upgradeFacility(state: GameState, f: FacilityId): void {
  const a = player(state);
  const lvl = a.facilities[f];
  if (lvl >= balance.facility_max_level) throw new GameError('err.maxLevel');
  const cost = facilityCost(lvl);
  if (a.money < cost) throw new GameError('err.money');
  addMoney(state, a.id, -cost, 'facility');
  a.facilities[f] = lvl + 1;
  addLog(state, 'log.facility', { facility: f, level: lvl + 1 });
}
