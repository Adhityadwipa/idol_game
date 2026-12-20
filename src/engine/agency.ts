// Staf, kontrak & wajib militer, umur, pembentukan grup, relasi asrama (SPEC §6.5, §7, §14).
import { addLog, avg, balance, calendar, clamp, player, rngFor, uid } from './core';
import { addFans, emptyFans } from './fans';
import { autoPositions, changeRelation, groupType, members, UNIQUE_POSITIONS } from './group';
import { rollMemberReaction } from './reactions';
import { hasTrait, idolTag } from './idol';
import { achieve, hasUnlock } from './levels';
import { post } from './fandom';
import { GameError } from './recruit';
import { survivalBusy } from './stage';
import { CONCEPTS, type Concept, type GroupFocus, type GameState, type Group, type ID, type StaffRole, type WeekReport, type Position } from './types';

// ---------- Staf ----------
const STAFF_UNLOCK: Partial<Record<StaffRole, string>> = { ar: 'staff_ar_pr', pr: 'staff_ar_pr', marketing: 'japan', legal: 'staff_ar_pr' };

export function setStaff(state: GameState, role: StaffRole, level: number): void {
  if (level < 0 || level > 5) throw new GameError('err.invalid');
  const feat = STAFF_UNLOCK[role];
  if (level > 0 && feat && !hasUnlock(state, feat)) throw new GameError('err.locked', { feature: feat });
  const a = player(state);
  const hiringFee = level > a.staff[role] ? (level - a.staff[role]) * 2_000_000 : 0;
  if (a.money < hiringFee) throw new GameError('err.money');
  a.money -= hiringFee;
  state.month_expense.staff = (state.month_expense.staff ?? 0) + hiringFee;
  a.staff[role] = level;
  addLog(state, 'log.staff', { role, level });
}

// ---------- Grup pemain ----------
export interface GroupInput {
  name: string;
  member_ids: ID[];
  fandom_name: string;
  colors: string[];
  concept: Concept;
  logo_style: number;
  lightstick: Group['lightstick'];
  type?: 'group' | 'unit' | 'solo';
  band?: boolean;
  focus?: GroupFocus;
}

export function createGroup(state: GameState, input: GroupInput): Group {
  const name = input.name.trim().slice(0, 24);
  if (!name) throw new GameError('err.name');
  if (!input.member_ids.length || input.member_ids.length > 13) throw new GameError('err.groupSize');
  if (!CONCEPTS.includes(input.concept)) throw new GameError('err.invalid');
  if (Object.values(state.groups).some((g) => g.name.toLowerCase() === name.toLowerCase() && g.status !== 'disbanded')) throw new GameError('err.nameTaken');
  const type = input.type ?? (input.member_ids.length === 1 ? 'solo' : 'group');
  if (type === 'unit' && !hasUnlock(state, 'unit')) throw new GameError('err.locked', { feature: 'unit' });
  // debut solo: tepat 1 idol; boleh anggota grup lain (aktivitas solo di samping grup)
  const soloDebut = input.type === 'solo';
  if (soloDebut && input.member_ids.length !== 1) throw new GameError('err.groupSize');
  for (const id of input.member_ids) {
    const i = state.idols[id];
    if (!i || i.agency_id !== state.player_agency_id || (i.status !== 'trainee' && i.status !== 'active')) throw new GameError('err.invalid');
    if (survivalBusy(state, i)) throw new GameError('err.survivalBusy', { name: i.stage_name });
    if (type !== 'unit' && !soloDebut && i.group_ids.some((gid) => state.groups[gid]?.type !== 'unit' && state.groups[gid]?.status !== 'disbanded' && state.groups[gid]?.type !== 'project')) throw new GameError('err.inGroup', { name: i.stage_name });
  }
  const debuted = input.member_ids.every((id) => state.idols[id]!.status === 'active');
  const g: Group = {
    id: uid(state, 'g'),
    agency_id: state.player_agency_id,
    name,
    type,
    ...(input.band && type !== 'solo' ? { style: 'band' as const } : {}),
    member_ids: [...input.member_ids],
    fandom_name: input.fandom_name.trim().slice(0, 24) || `${name}ies`,
    official_colors: input.colors.slice(0, 2),
    identity_concept: input.concept,
    logo_style: input.logo_style,
    lightstick: input.lightstick,
    debut_week: null,
    status: type === 'unit' && debuted ? 'active' : 'predebut',
    fans: { ...emptyFans(), ...(input.focus && input.focus !== 'KR' ? { focus: input.focus } : {}) },
    buzz: 5,
    trophies: 0,
    release_ids: [],
    positions: {},
    relations: {},
    last_release_week: null,
    rival_ids: [],
    contract_end_week: null,
    year_points: 0,
    rookie_year: null,
  };
  if (g.status === 'active') g.debut_week = state.week;
  // unit & solo dari anggota grup mewarisi sebagian fans grup induk
  if (type === 'unit' || soloDebut) {
    const parent = state.groups[state.idols[input.member_ids[0]!]!.group_ids[0]!];
    if (parent) {
      const k = type === 'unit' ? 0.3 : 0.2;
      addFans(g.fans, 'core', parent.fans.core * k);
      addFans(g.fans, 'casual', parent.fans.casual * k);
    }
  }
  state.groups[g.id] = g;
  for (const id of g.member_ids) state.idols[id]!.group_ids.push(g.id);
  autoPositions(state, g);
  // rival resmi: grup NPC dengan konsep sama
  g.rival_ids = Object.values(state.groups)
    .filter((x) => x.agency_id !== state.player_agency_id && x.identity_concept === g.identity_concept && x.status !== 'disbanded')
    .slice(0, 2)
    .map((x) => x.id);
  addLog(state, 'log.groupCreated', { group: g.name, n: g.member_ids.length });
  return g;
}

export function setPositions(state: GameState, groupId: ID, positions: Record<ID, Position[]>): void {
  const g = state.groups[groupId];
  if (!g || g.agency_id !== state.player_agency_id) throw new GameError('err.notFound');
  const next: Record<ID, Position[]> = Object.fromEntries(g.member_ids.map((id) => [id, [...new Set(positions[id] ?? g.positions[id] ?? [])]]));
  for (const p of UNIQUE_POSITIONS) if (Object.values(next).filter((l) => l.includes(p)).length > 1) throw new GameError('err.positionTaken', { pos: p });
  for (const id of g.member_ids) {
    g.positions[id] = next[id]!;
    state.idols[id]!.positions = g.positions[id]!;
  }
  // anggota ambisius yang tidak jadi center iri
  for (const m of members(state, g)) if (hasTrait(m, 'ambitious') && !g.positions[m.id]!.includes('center')) m.condition.mood -= 5;
}

export function updateGroupInfo(state: GameState, groupId: ID, info: Partial<Pick<Group, 'fandom_name' | 'official_colors' | 'logo_style' | 'lightstick'>>): void {
  const g = state.groups[groupId];
  if (!g || g.agency_id !== state.player_agency_id) throw new GameError('err.notFound');
  Object.assign(g, info);
}

/** Lepas idol dari agensi (atau keluarkan dari grup). */
export function releaseIdol(state: GameState, idolId: ID): void {
  const i = state.idols[idolId];
  if (!i || i.agency_id !== state.player_agency_id) throw new GameError('err.notFound');
  for (const gid of i.group_ids) {
    const g = state.groups[gid];
    if (!g) continue;
    g.member_ids = g.member_ids.filter((x) => x !== idolId);
    addFans(g.fans, 'core', -(g.fans.by_member[idolId] ?? 0) * 0.5);
    delete g.fans.by_member[idolId];
    if (!g.member_ids.length) g.status = 'disbanded';
    else autoPositions(state, g);
  }
  i.group_ids = [];
  i.agency_id = null;
  i.status = 'left';
  addLog(state, 'log.released', { name: idolTag(state, i) });
}

// ---------- Mingguan: umur, relasi asrama, kontrak, militer ----------
export function weeklyAgency(state: GameState, report: WeekReport): void {
  const { weekOfYear } = calendar(state.week);
  const a = player(state);
  for (const i of Object.values(state.idols)) if (i.birthday_week === weekOfYear && i.status !== 'candidate') i.age++;
  // relasi asrama: anggota satu grup tinggal bersama (+2/minggu bila cocok; asrama lebih besar = lebih baik)
  for (const g of Object.values(state.groups)) {
    if (g.agency_id !== a.id || g.status === 'disbanded') continue;
    const rng = rngFor(state, state.week, `dorm|${g.id}`);
    const ms = g.member_ids;
    for (let x = 0; x < ms.length; x++)
      for (let y = x + 1; y < ms.length; y++) {
        const ix = state.idols[ms[x]!]!;
        const iy = state.idols[ms[y]!]!;
        const compat = (hasTrait(ix, 'rebel') && hasTrait(iy, 'perfectionist')) || (hasTrait(iy, 'rebel') && hasTrait(ix, 'perfectionist')) ? -2 : 2;
        const stress = (ix.condition.stress + iy.condition.stress) / 2 > 70 ? -2 : 0;
        changeRelation(g, ms[x]!, ms[y]!, (rng.chance(0.5) ? compat : 0) + stress + (a.facilities.dorm >= 2 ? 0.5 : 0));
      }
    if (members(state, g).some((m) => hasTrait(m, 'natural_leader') && (g.positions[m.id] ?? []).includes('leader')))
      for (const m of members(state, g)) m.condition.stress *= 0.98;
  }
  contracts(state, report);
  military(state, report);
}

function contracts(state: GameState, report: WeekReport): void {
  const a = player(state);
  for (const g of Object.values(state.groups)) {
    if (g.agency_id !== a.id || g.status !== 'active' || g.debut_week === null) continue;
    const end = g.debut_week + balance.contract.length_weeks;
    if (state.week === end - 4 && !state.events.some((e) => e.type === 'renewal' && e.group_id === g.id))
      state.events.push({
        id: uid(state, 'e'), week: state.week, type: 'renewal', key: 'event.renewal', vars: { group: g.name },
        choices: [{ id: 'standard', key: 'choice.renewStandard' }, { id: 'generous', key: 'choice.renewGenerous' }],
        deadline: state.week + 4, group_id: g.id,
      });
    if (state.week === end) renegotiate(state, g, report);
  }
}

/** Tahun ke-7: tiap anggota memutuskan perpanjang/pindah (SPEC §14.4). */
function renegotiate(state: GameState, g: Group, report: WeekReport): void {
  const ev = state.events.find((e) => e.type === 'renewal' && e.group_id === g.id);
  const generous = ev?.resolved === 'generous';
  const rng = rngFor(state, state.week, `renew|${g.id}`);
  const stay: ID[] = [];
  for (const m of members(state, g)) {
    const relations = avg(g.member_ids.filter((x) => x !== m.id).map((x) => g.relations[[m.id, x].sort().join('|')] ?? 0));
    const score = m.loyalty * 0.5 + relations * 0.2 + (m.contract?.debt ? -10 : 10) + (generous ? 20 : 0) - Math.log10(1 + m.personal_fame) * 3 + rng.int(-10, 10);
    if (score >= 30) {
      stay.push(m.id);
      if (m.contract) m.contract = { ...m.contract, type: 'renewal', start_week: state.week, length_weeks: 48 * 3, agency_share: generous ? 0.5 : 0.6, salary: m.contract.salary * (generous ? 2 : 1.4) };
    } else releaseIdol(state, m.id);
  }
  g.debut_week = g.debut_week !== null ? g.debut_week : state.week;
  if (!stay.length) {
    g.status = 'disbanded';
    report.lines.push({ key: 'rep.disband', vars: { group: g.name }, group_id: g.id });
  } else {
    g.contract_end_week = state.week + 48 * 3;
    report.lines.push({ key: 'rep.renewal', vars: { group: g.name, n: stay.length }, group_id: g.id });
    achieve(state, 'renewal', report, 100);
    if (!state.unlocked_themes.includes('new_start')) state.unlocked_themes.push('new_start');
  }
}

function military(state: GameState, report: WeekReport): void {
  if (!state.options.realism_military) return;
  const { weekOfYear } = calendar(state.week);
  for (const i of Object.values(state.idols)) {
    if (i.gender !== 'male' || i.military_done || i.status === 'military' || i.status === 'left' || i.status === 'candidate') continue;
    if (i.agency_id !== state.player_agency_id) continue;
    // usia 28 sebelum akhir tahun: berangkat di minggu 40; bisa ditunda 1x dengan daesang
    if (i.age >= balance.contract.military_age && weekOfYear === 40) {
      if (state.achievements.daesang && !(i as { deferred?: boolean }).deferred) {
        (i as { deferred?: boolean }).deferred = true;
        report.lines.push({ key: 'rep.militaryDeferred', vars: { name: idolTag(state, i) } });
        continue;
      }
      const rng = rngFor(state, state.week, `mil|${i.id}`);
      i.status = 'military';
      i.hiatus_weeks = rng.int(...(balance.contract.military_weeks as [number, number]));
      i.military_done = true;
      report.lines.push({ key: 'rep.military', vars: { name: idolTag(state, i), weeks: i.hiatus_weeks } });
      post(state, { kind: 'news', key: 'feed.news.military', vars: { name: idolTag(state, i) }, idol_id: i.id, likes: Math.round(i.personal_fame * 0.1) + 100 });
    }
  }
  for (const i of Object.values(state.idols))
    if (i.status === 'military' && i.hiatus_weeks <= 1) {
      i.status = i.group_ids.length ? 'active' : 'trainee';
      i.hiatus_weeks = 0;
    }
  void clamp;
}

/** Tambah member ke grup yang sudah debut → pengumuman publik + pop-up reaksi. */
export function addMember(state: GameState, groupId: ID, idolId: ID): void {
  const g = state.groups[groupId];
  const i = state.idols[idolId];
  if (!g || g.agency_id !== state.player_agency_id || g.type !== 'group' || (g.status !== 'active' && g.status !== 'hiatus')) throw new GameError('err.invalid');
  if (!i || i.agency_id !== state.player_agency_id || (i.status !== 'trainee' && i.status !== 'active') || g.member_ids.includes(idolId)) throw new GameError('err.invalid');
  if (g.member_ids.length >= 13) throw new GameError('err.groupSize');
  if (survivalBusy(state, i)) throw new GameError('err.survivalBusy', { name: i.stage_name });
  if (i.group_ids.some((gid) => state.groups[gid]?.type === 'group' && state.groups[gid]?.status !== 'disbanded')) throw new GameError('err.inGroup', { name: i.stage_name });
  const gt = groupType(state, g);
  if (gt !== 'coed' && (gt === 'girl') !== (i.gender === 'female')) throw new GameError('err.mem.gender');
  g.member_ids.push(idolId);
  i.group_ids.push(groupId);
  if (i.status === 'trainee') {
    i.status = 'active';
    if (i.contract?.type === 'trainee') i.contract = { ...i.contract, type: 'standard', start_week: state.week, agency_share: balance.contract.agency_share, salary: balance.economy.idol_salary_per_month };
  }
  autoPositions(state, g);
  addLog(state, 'log.newMember', { group: g.name, name: i.stage_name });
  post(state, { kind: 'news', key: 'feed.news.newMember', vars: { group: g.name, name: i.stage_name }, group_id: g.id, likes: 20000 + g.fans.core });
  rollMemberReaction(state, groupId, idolId);
}
