// Perpanjangan kontrak grup proyek survival: pop-up penawaran (pilih lama perpanjangan) lalu
// negosiasi dengan tiap agensi asal trainee (setuju, minta biaya, minta bagi hasil, hanya mau
// kontrak pendek, atau menolak). Pemain bisa menerima, menawar balik, membujuk, atau melepas anggota.
import { addLog, addMoney, clamp, player, rngFor } from './core';
import { artistGradeInfo } from './grade';
import { pushNews } from './hiatus';
import { GameError } from './recruit';
import type { GameState, Group, ID, RenewalStance, RenewalTalk } from './types';

export const RENEW_YEARS = [1, 2, 3, 5] as const;
export const RENEW_NOTICE_WEEKS = 4;
export const MAX_COUNTERS = 2;

const origin = (state: GameState, id: ID) => { const i = state.idols[id]; return i ? (i.loan_from ?? i.agency_id) : null; };

/** Grup proyek yang melibatkan pemain (dikelola sendiri atau berisi trainee kita). */
export function playerInvolved(state: GameState, g: Group): boolean {
  return g.agency_id === state.player_agency_id || g.member_ids.some((id) => origin(state, id) === state.player_agency_id);
}

/** Biaya dasar perpanjangan untuk anggota satu agensi. */
export function baseRenewFee(state: GameState, ids: ID[], years: number): number {
  const fame = ids.reduce((s, id) => s + (state.idols[id]?.personal_fame ?? 0), 0) / Math.max(1, ids.length);
  return Math.round((12_000_000 * years * ids.length * (1 + Math.log10(1 + fame / 10_000))) / 1_000_000) * 1_000_000;
}

/** Tiap minggu: 4 minggu sebelum kontrak habis, tawarkan perpanjangan (sekali per akhir kontrak). */
export function rollProjectRenewals(state: GameState): void {
  if (state.project_renewal) {
    const g = state.groups[state.project_renewal.group_id];
    if (!g || g.status === 'disbanded' || g.contract_end_week === null || state.week >= g.contract_end_week) state.project_renewal = null;
    else return;
  }
  for (const g of Object.values(state.groups)) {
    if (g.type !== 'project' || g.status === 'disbanded' || g.contract_end_week === null) continue;
    const left = g.contract_end_week - state.week;
    if (left <= 0 || left > RENEW_NOTICE_WEEKS || g.renewal_asked === g.contract_end_week || !playerInvolved(state, g)) continue;
    g.renewal_asked = g.contract_end_week;
    state.project_renewal = { group_id: g.id, status: 'offer', years: 2, talks: [] };
    return;
  }
}

function stanceFor(state: GameState, g: Group, agencyId: ID, ids: ID[], years: number): RenewalTalk {
  const rng = rngFor(state, state.week, `renew|${g.id}|${agencyId}|${years}`);
  const success = artistGradeInfo(state, g).score;
  const ag = state.agencies[agencyId];
  const fame = Math.max(...ids.map((id) => state.idols[id]?.personal_fame ?? 0));
  const w: Record<RenewalStance, number> = {
    agree: 0.12 + success / 250 + (ag ? ag.relation / 400 : 0),
    fee: 0.3,
    share: 0.16 + success / 500,
    shorter: years >= 3 ? 0.25 : 0.05,
    refuse: Math.max(0.03, 0.1 + Math.log10(1 + fame / 50_000) * 0.08 + (ag?.tier === 'big' ? 0.1 : 0) - success / 500),
  };
  let roll = rng.range(0, Object.values(w).reduce((a, b) => a + b, 0));
  const stance = (Object.keys(w) as RenewalStance[]).find((k) => (roll -= w[k]) <= 0) ?? 'fee';
  const base = baseRenewFee(state, ids, years);
  return {
    agency_id: agencyId,
    idol_ids: ids,
    stance,
    fee: stance === 'fee' ? Math.round((base * rng.range(1.6, 2.2)) / 1e6) * 1e6 : stance === 'refuse' ? Math.round((base * 2.5) / 1e6) * 1e6 : base,
    share_bonus: stance === 'share' ? Math.round(rng.range(0.05, 0.12) * 100) / 100 : 0,
    max_years: stance === 'shorter' ? (years >= 3 ? rng.pick([1, 2]) : 1) : undefined,
    counters: 0,
    result: 'pending',
  };
}

/** Pemain memilih lama perpanjangan → negosiasi dengan tiap agensi asal trainee dimulai. */
export function startRenewal(state: GameState, years: number): void {
  const r = state.project_renewal;
  const g = r ? state.groups[r.group_id] : undefined;
  if (!r || !g || r.status !== 'offer') throw new GameError('err.notFound');
  if (!(RENEW_YEARS as readonly number[]).includes(years)) throw new GameError('err.invalid');
  const by: Record<ID, ID[]> = {};
  for (const id of g.member_ids) {
    const a = origin(state, id);
    if (a && a !== state.player_agency_id) (by[a] ??= []).push(id);
  }
  r.years = years;
  r.status = 'talks';
  r.talks = Object.entries(by).map(([aid, ids]) => stanceFor(state, g, aid, ids, years));
}

/** Respons pemain terhadap satu agensi. */
export function respondRenewal(state: GameState, agencyId: ID, choice: 'accept' | 'counter' | 'persuade' | 'release'): void {
  const r = state.project_renewal;
  const t = r?.talks.find((x) => x.agency_id === agencyId);
  const g = r ? state.groups[r.group_id] : undefined;
  if (!r || !t || !g || r.status !== 'talks' || t.result !== 'pending') throw new GameError('err.notFound');
  const rng = rngFor(state, state.week, `renew-talk|${g.id}|${agencyId}|${t.counters}|${choice}`);
  const success = artistGradeInfo(state, g).score;
  const rep = player(state).reputation;
  switch (choice) {
    case 'release':
      t.result = 'left';
      return;
    case 'accept':
      if (t.stance === 'refuse') throw new GameError('err.invalid');
      if (t.stance === 'shorter' && t.max_years) r.years = Math.min(r.years, t.max_years);
      t.result = 'agreed';
      return;
    case 'counter': {
      if (t.stance === 'refuse' || t.stance === 'agree' || t.counters >= MAX_COUNTERS) throw new GameError('err.invalid');
      t.counters += 1;
      const p = clamp(0.3 + rep / 250 + success / 300 - t.counters * 0.08, 0.1, 0.85);
      if (rng.chance(p)) {
        // tawaran balik diterima: biaya turun / tuntutan dilepas
        if (t.stance === 'fee') t.fee = Math.round((t.fee * 0.6) / 1e6) * 1e6;
        if (t.stance === 'share') { t.fee = Math.round((t.fee * 1.2) / 1e6) * 1e6; t.share_bonus = 0; }
        if (t.stance === 'shorter') { t.fee = Math.round((t.fee * 1.5) / 1e6) * 1e6; t.max_years = undefined; }
        t.stance = 'agree';
        t.last = 'counter_ok';
      } else if (rng.chance(0.35)) {
        // agensi tersinggung: menolak memperpanjang
        t.stance = 'refuse';
        t.fee = Math.round((t.fee * 2) / 1e6) * 1e6;
        t.last = 'counter_angry';
      } else {
        if (t.stance === 'fee') t.fee = Math.round((t.fee * 1.1) / 1e6) * 1e6;
        if (t.stance === 'share') t.share_bonus = Math.min(0.15, t.share_bonus + 0.02);
        t.last = 'counter_fail';
      }
      return;
    }
    case 'persuade': {
      if (t.stance !== 'refuse') throw new GameError('err.invalid');
      if (t.counters >= MAX_COUNTERS) throw new GameError('err.invalid');
      t.counters += 1;
      const p = clamp(0.25 + rep / 300 + success / 300, 0.1, 0.75);
      if (rng.chance(p)) { t.stance = 'agree'; t.last = 'persuade_ok'; }
      else { t.last = 'persuade_fail'; if (t.counters >= MAX_COUNTERS) t.result = 'left'; }
      return;
    }
  }
}

export function renewalTotal(state: GameState): number {
  const r = state.project_renewal;
  return r ? r.talks.filter((t) => t.result === 'agreed').reduce((s, t) => s + t.fee, 0) : 0;
}

/** Tanda tangani: bayar biaya, perpanjang kontrak, anggota yang dilepas kembali ke agensinya. */
export function finalizeRenewal(state: GameState): void {
  const r = state.project_renewal;
  const g = r ? state.groups[r.group_id] : undefined;
  if (!r || !g || r.status !== 'talks') throw new GameError('err.notFound');
  if (r.talks.some((t) => t.result === 'pending')) throw new GameError('err.renewPending');
  const total = renewalTotal(state);
  if (player(state).money < total) throw new GameError('err.money');
  const leaving = r.talks.filter((t) => t.result === 'left').flatMap((t) => t.idol_ids);
  if (leaving.length >= g.member_ids.length) throw new GameError('err.renewEmpty');
  addMoney(state, state.player_agency_id, -total, 'recruit');
  for (const t of r.talks) if (t.result === 'agreed') addMoney(state, t.agency_id, t.fee, 'recruit');
  // anggota yang dilepas kembali ke agensi asalnya
  for (const id of leaving) {
    const i = state.idols[id];
    if (!i) continue;
    i.group_ids = i.group_ids.filter((x) => x !== g.id);
    if (i.loan_from) { i.agency_id = i.loan_from; delete i.loan_from; }
    delete g.positions[id];
  }
  g.member_ids = g.member_ids.filter((id) => !leaving.includes(id));
  // bagi hasil: agensi yang pergi dihapus, tuntutan bagi hasil ditambahkan, lalu dinormalkan
  if (g.project_shares) {
    const sh = { ...g.project_shares };
    for (const t of r.talks) {
      if (t.result === 'left') delete sh[t.agency_id];
      else if (t.share_bonus) sh[t.agency_id] = (sh[t.agency_id] ?? 0) + t.share_bonus;
    }
    const sum = Object.values(sh).reduce((a, b) => a + b, 0) || 1;
    g.project_shares = Object.fromEntries(Object.entries(sh).map(([k, v]) => [k, v / sum]));
  }
  if (leaving.length) {
    // anggota keluar: sebagian fans kecewa, tapi jadi bahan berita
    const frac = leaving.length / (g.member_ids.length + leaving.length);
    g.fans.core *= 1 - frac * 0.25;
    g.fans.casual *= 1 - frac * 0.2;
    g.buzz = clamp(g.buzz + 6, 0, 100);
  } else {
    g.fans.mood = clamp(g.fans.mood + 10, 0, 100);
    g.buzz = clamp(g.buzz + 4, 0, 100);
  }
  g.contract_end_week = (g.contract_end_week ?? state.week) + r.years * 48;
  g.renewal_asked = undefined;
  pushNews(state, { kind: 'project_renew', vars: { name: g.name, years: r.years, left: leaving.map((id) => state.idols[id]?.stage_name ?? '').join(', '), n: leaving.length }, group_id: g.id });
  addLog(state, 'log.projectRenewed', { group: g.name, years: r.years });
  state.project_renewal = null;
}

/** Tidak memperpanjang: grup bubar sesuai jadwal kontrak. */
export function declineRenewal(state: GameState): void {
  if (!state.project_renewal) throw new GameError('err.notFound');
  state.project_renewal = null;
}

/** Tunda pop-up sampai minggu depan. */
export function snoozeRenewal(state: GameState, on: boolean): void {
  const r = state.project_renewal;
  if (!r) throw new GameError('err.notFound');
  if (on) r.snoozed_week = state.week;
  else delete r.snoozed_week;
}
