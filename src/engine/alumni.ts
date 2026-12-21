// Kehidupan setelah idol: alumni punya karier baru dan masih bisa ditemui; grup yang bubar bisa reuni semalam.
import { hubData, npcNames } from '@/data/catalog';
import { addMoney, avg, balance, clamp, player, rngFor, uid } from './core';
import { exitGroup, releaseIdol } from './agency';
import { addFans } from './fans';
import { groupFans, isAvailable } from './idol';
import { publish } from './news';
import { GameError } from './recruit';
import { createNpcGroup, newAgency } from './world';
import { GENRES, type GameState, type Group, type ID, type Idol, type StatKey, type Week, type WeekReport } from './types';

export const CAREERS = ['trainer', 'actor', 'producer', 'mc', 'ceo'] as const;
export type Career = (typeof CAREERS)[number];
export interface Alumnus { idol_id: ID; career: Career; since: Week; bond: number; next: Week; hired?: boolean; agency_id?: ID; last?: { week: Week; key: string } }
export const REUNION_WAYS = ['money', 'memory', 'promise'] as const;
export interface Reunion {
  group_id: ID;
  asks: Record<ID, { status: 'wait' | 'yes' | 'no'; tries: number }>;
  result?: { attendance: number; profit: number; cast: ID[]; week: Week };
}
const cfg = () => balance.hub;

export const hasDebuted = (state: GameState, i: Idol): boolean =>
  !!i.past_groups?.length || (!!i.contract && i.contract.type !== 'trainee') || i.group_ids.some((id) => (state.groups[id]?.debut_week ?? null) !== null);

export function careerFit(i: Idol, c: Career): number {
  return Math.round(avg(hubData().careers.find((x) => x.id === c)!.stats.map((k) => i.stats[k] ?? 0)));
}

/** Dipanggil saat idol yang pernah debut meninggalkan agensi. */
export function addAlumnus(state: GameState, i: Idol, career?: Career): void {
  const list = ((state.hub ??= {}).alumni ??= []);
  if (list.some((a) => a.idol_id === i.id)) return;
  i.status = 'retired';
  i.past_groups ??= [];
  const best = career ?? [...CAREERS].filter((c) => c !== 'ceo').sort((a, b) => careerFit(i, b) - careerFit(i, a))[0]!;
  const a: Alumnus = { idol_id: i.id, career: best, since: state.week, bond: clamp(Math.round(i.loyalty * 0.6), 5, 80), next: state.week + 2 };
  if (best === 'ceo') {
    const rng = rngFor(state, state.week, `ceo|${i.id}`);
    const ag = newAgency(state, rng, { name: `${i.stage_name} Entertainment`, tier: 'small', reputation: clamp(20 + Math.round(careerFit(i, 'ceo') / 3), 20, 55), relation: a.bond - 30 });
    const used = new Set(Object.values(state.groups).map((g) => g.name));
    const g = createNpcGroup(state, rng, ag, npcNames().group_names.find((n) => !used.has(n)) ?? `${i.stage_name} 1`, 0.45, 0);
    g.status = 'predebut';
    g.debut_week = state.week + rng.int(6, 12);
    a.agency_id = ag.id;
  }
  list.push(a);
}

const mainGroup = (state: GameState, i: Idol) => state.groups[(i.group_ids[0] ?? i.past_groups?.[0]) as ID];

/** Perpisahan resmi: pemain memilih karier berikutnya bersama idol. */
export function retireIdol(state: GameState, idolId: ID, career: Career): void {
  const i = state.idols[idolId];
  if (!i || i.agency_id !== state.player_agency_id || i.loan_from || !hasDebuted(state, i)) throw new GameError('err.invalid');
  // tidak boleh di tengah produksi, konser, atau kontrak grup proyek
  for (const id of i.group_ids) if (state.groups[id] && state.groups[id]!.status !== 'disbanded') exitGroup(state, id);
  const g = mainGroup(state, i);
  publish(state, 'retire', { vars: { name: i.stage_name, group: g?.name ?? '', fandom: g?.fandom_name ?? '', agency: player(state).name, career }, group_id: g?.id, idol_id: i.id, views: 20000 + i.personal_fame });
  releaseIdol(state, idolId);
  // releaseIdol sudah mencatat alumni; terapkan karier pilihan pemain
  state.hub!.alumni = (state.hub!.alumni ?? []).filter((x) => x.idol_id !== idolId);
  addAlumnus(state, i, career);
  const a = state.hub!.alumni!.find((x) => x.idol_id === idolId)!;
  a.bond = clamp(a.bond + 20, 0, 100);
}

export function meetAlumnus(state: GameState, idolId: ID): void {
  const a = state.hub?.alumni?.find((x) => x.idol_id === idolId);
  const i = state.idols[idolId];
  if (!a || !i) throw new GameError('err.notFound');
  if (a.next > state.week) throw new GameError('err.hub.wait', { n: a.next - state.week });
  a.next = state.week + cfg().alumni_gap;
  a.bond = clamp(a.bond + 10, 0, 100);
  const mine = Object.values(state.groups).filter((g) => g.agency_id === state.player_agency_id && g.status === 'active').sort((x, y) => groupFans(y) - groupFans(x));
  let key = `alu.meet.${a.career}`;
  if (a.career === 'actor') {
    player(state).reputation = clamp(player(state).reputation + 0.5, 0, 100);
    if (mine[0]) mine[0].buzz = clamp(mine[0].buzz + 8, 0, 100);
  } else if (a.career === 'mc') {
    for (const g of mine.slice(0, 2)) { g.buzz = clamp(g.buzz + 5, 0, 100); g.fans.mood = clamp(g.fans.mood + 4, 0, 100); }
  } else if (a.career === 'producer') {
    if (a.bond >= 40 && (state.demo_library ?? []).length < 12) {
      const rng = rngFor(state, state.week, `alumni-demo|${i.id}`);
      const q = clamp(Math.round(careerFit(i, 'producer') * 0.6 + 25 + rng.int(-5, 10)), 30, 90);
      (state.demo_library ??= []).push({ id: uid(state, 'dm'), genre: rng.pick(GENRES), quality: q, hook: clamp(q + rng.int(-8, 8), 20, 95), composer: i.stage_name, price: 5_000_000, week: state.week });
    } else key = 'alu.meet.none';
  } else if (a.career === 'ceo') {
    const ag = state.agencies[a.agency_id ?? ''];
    if (ag) ag.relation = clamp(ag.relation + 10, -100, 100);
  } else for (const t of Object.values(state.idols)) if (t.agency_id === state.player_agency_id && t.status !== 'candidate') t.condition.mood = clamp(t.condition.mood + 4, 0, 100);
  a.last = { week: state.week, key };
}

export function hireAlumnus(state: GameState, idolId: ID, on: boolean): void {
  const list = state.hub?.alumni ?? [];
  const a = list.find((x) => x.idol_id === idolId);
  if (!a || a.career !== 'trainer') throw new GameError('err.notFound');
  if (on && a.bond < 30) throw new GameError('err.alu.bond', { n: 30 });
  if (on && !a.hired && list.filter((x) => x.hired).length >= cfg().trainer_max) throw new GameError('err.alu.full', { n: cfg().trainer_max });
  a.hired = on;
}

export function runAlumni(state: GameState, report: WeekReport): void {
  const list = state.hub?.alumni ?? [];
  const team = Object.values(state.idols).filter((i) => i.agency_id === state.player_agency_id && isAvailable(i));
  for (const a of list.filter((x) => x.hired)) {
    const i = state.idols[a.idol_id];
    if (!i) continue;
    addMoney(state, state.player_agency_id, -cfg().trainer_salary, 'staff');
    const k: StatKey = i.stats.vocal >= i.stats.dance ? 'vocal' : 'dance';
    for (const t of team) t.stats[k] = Math.min(Math.max(t.stats[k], t.potential[k]), t.stats[k] + cfg().trainer_gain * (0.5 + i.stats[k] / 100));
  }
  const rng = rngFor(state, state.week, 'alumni');
  if (!list.length || !rng.chance(0.12)) return;
  const a = rng.pick(list);
  const i = state.idols[a.idol_id];
  if (!i) return;
  publish(state, `alumni_${a.career}`, { vars: { name: i.stage_name, group: mainGroup(state, i)?.name ?? '', agency: player(state).name }, group_id: mainGroup(state, i)?.id, idol_id: i.id, views: 5000 + i.personal_fame * 0.5 });
  report.lines.push({ key: 'rep.alumni', vars: { name: i.stage_name } });
}

// ---------- Reuni ----------
export function reunionCast(state: GameState, g: Group): Idol[] {
  return Object.values(state.idols).filter((i) => g.member_ids.includes(i.id) || i.past_groups?.includes(g.id));
}
export function reunionGroups(state: GameState): { g: Group; wait: number }[] {
  return Object.values(state.groups)
    .filter((g) => g.status === 'disbanded' && g.agency_id === state.player_agency_id && g.debut_week !== null && reunionCast(state, g).length > 0)
    .map((g) => ({ g, wait: Math.max(0, (g.disband_week ?? -999) + cfg().reunion_wait - state.week, (g.reunion_week ?? -999) + 48 - state.week) }));
}
export function startReunion(state: GameState, groupId: ID): void {
  const x = reunionGroups(state).find((r) => r.g.id === groupId);
  const cur = state.hub?.reunion;
  if (!x || (cur && !cur.result)) throw new GameError('err.invalid');
  if (x.wait) throw new GameError('err.hub.wait', { n: x.wait });
  (state.hub ??= {}).reunion = { group_id: groupId, asks: Object.fromEntries(reunionCast(state, x.g).map((i) => [i.id, { status: 'wait' as const, tries: 0 }])) };
}
export function askFee(state: GameState, id: ID): number {
  return Math.round((3_000_000 + (state.idols[id]?.personal_fame ?? 0) * 20) / 1e6) * 1e6;
}
export function askChance(state: GameState, id: ID, way: (typeof REUNION_WAYS)[number]): number {
  const i = state.idols[id]!;
  const bond = state.hub?.alumni?.find((a) => a.idol_id === id)?.bond ?? i.loyalty;
  const base = i.agency_id === state.player_agency_id ? 0.25 : 0;
  return clamp(base + (way === 'money' ? 0.55 + bond / 500 : way === 'memory' ? bond / 100 : 0.35 + bond / 250), 0.05, 0.95);
}
export function askReunion(state: GameState, id: ID, way: (typeof REUNION_WAYS)[number]): void {
  const r = state.hub?.reunion;
  const a = r?.asks[id];
  if (!r || r.result || !a || a.status !== 'wait') throw new GameError('err.invalid');
  if (way === 'money') {
    if (player(state).money < askFee(state, id)) throw new GameError('err.money');
  }
  a.tries++;
  if (rngFor(state, state.week, `reunion|${id}|${a.tries}`).chance(askChance(state, id, way))) {
    a.status = 'yes';
    // honor hanya dibayar kepada yang setuju
    if (way === 'money') addMoney(state, player(state).id, -askFee(state, id), 'concert');
  } else if (a.tries >= 2) a.status = 'no';
}
export const reunionNeed = (r: Reunion): number => Math.max(1, Math.ceil(Object.keys(r.asks).length / 2));
export function holdReunion(state: GameState): void {
  const r = state.hub?.reunion;
  const g = r && state.groups[r.group_id];
  if (!r || !g || r.result) throw new GameError('err.invalid');
  const cast = Object.keys(r.asks).filter((id) => r.asks[id]!.status === 'yes' && state.idols[id]);
  if (cast.length < reunionNeed(r)) throw new GameError('err.reu.need', { n: reunionNeed(r) });
  if (player(state).money < cfg().reunion_cost) throw new GameError('err.money');
  const rng = rngFor(state, state.week, `reunion-show|${g.id}`);
  const share = cast.length / Object.keys(r.asks).length;
  const attendance = Math.round(clamp((g.fans.core * 0.25 + g.fans.casual * 0.05) * (0.5 + share * 0.5) * rng.range(0.8, 1.2), 200, 45_000));
  const gross = attendance * cfg().reunion_ticket * cfg().reunion_margin;
  addMoney(state, player(state).id, -cfg().reunion_cost, 'concert');
  addMoney(state, player(state).id, gross, 'concert');
  for (const id of cast) {
    const i = state.idols[id]!;
    i.personal_fame = Math.round(i.personal_fame * 1.1 + 500);
    const al = state.hub!.alumni?.find((a) => a.idol_id === id);
    if (al) al.bond = clamp(al.bond + 15, 0, 100);
    for (const gid of i.group_ids) { const o = state.groups[gid]; if (o?.status === 'active') addFans(o.fans, 'core', Math.min(5000, attendance * 0.1)); }
  }
  player(state).reputation = clamp(player(state).reputation + 3, 0, 100);
  g.reunion_week = state.week;
  r.result = { attendance, profit: Math.round(gross * balance.economy.player_income_mult - cfg().reunion_cost), cast, week: state.week };
  publish(state, 'reunion', { vars: { group: g.name, fandom: g.fandom_name, agency: player(state).name, n: attendance }, group_id: g.id, views: 50000 + attendance * 5 }, cast);
}
export function cancelReunion(state: GameState): void {
  if (state.hub) state.hub.reunion = null;
}
