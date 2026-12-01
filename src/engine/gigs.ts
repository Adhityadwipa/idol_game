// Kerja berbayar mingguan: job promosi yang dipilih pemain untuk grup atau idol solo.
import { gigs } from '@/data/catalog';
import type { Gig } from '@/data/schemas';
import { addMoney, clamp, player, rngFor } from './core';
import { addFans } from './fans';
import { members } from './group';
import { groupFans, isAvailable } from './idol';
import { GameError } from './recruit';
import type { GameState, ID, Idol, StatKey, WeekReport } from './types';

export const MAX_GROUP_GIGS = 2;
export const MAX_SOLO_GIGS = 1;

export const gigById = (id: string): Gig | undefined => gigs().find((g) => g.id === id);

/** Popularitas untuk syarat & honor: grup = total fans, solo = fans pribadi (+ sebagian fans grup). */
export function gigPopularity(state: GameState, kind: 'group' | 'solo', id: ID): number {
  if (kind === 'group') {
    const g = state.groups[id];
    return g ? groupFans(g) : 0;
  }
  const i = state.idols[id];
  if (!i) return 0;
  const g = i.group_ids.map((x) => state.groups[x]).find(Boolean);
  return i.personal_fame + (g ? groupFans(g) * 0.15 : 0);
}

function performers(state: GameState, kind: 'group' | 'solo', id: ID): Idol[] {
  if (kind === 'group') {
    const g = state.groups[id];
    return g ? members(state, g).filter(isAvailable) : [];
  }
  const i = state.idols[id];
  return i && isAvailable(i) ? [i] : [];
}

/** Perkiraan honor (tanpa acak): dasar × popularitas × skill × ukuran grup. */
export function gigFee(state: GameState, kind: 'group' | 'solo', id: ID, gig: Gig): number {
  const ps = performers(state, kind, id);
  if (!ps.length) return 0;
  const stat = ps.reduce((s, p) => s + p.stats[gig.stat as StatKey], 0) / ps.length;
  const pop = gigPopularity(state, kind, id);
  const popMult = 1 + Math.min(1.5, Math.log10(1 + pop / 10_000));
  const skill = 0.7 + stat / 150;
  const size = kind === 'group' ? 1 + (ps.length - 1) * 0.08 : 1;
  return Math.round((gig.base_fee * popMult * skill * size) / 100_000) * 100_000;
}

export function gigAllowed(state: GameState, kind: 'group' | 'solo', id: ID, gig: Gig): string | null {
  if (gig.mode !== 'both' && gig.mode !== kind) return 'err.gigMode';
  if (player(state).level < gig.level) return 'err.locked';
  if (gigPopularity(state, kind, id) < gig.min_pop) return 'err.gigFame';
  const ps = performers(state, kind, id);
  if (!ps.length) return 'err.unavailable';
  if (ps.some((p) => p.condition.stamina < gig.stamina + 5)) return 'err.tired';
  return null;
}

export function setGigs(state: GameState, kind: 'group' | 'solo', id: ID, list: string[]): void {
  const owner = kind === 'group' ? state.groups[id]?.agency_id : state.idols[id]?.agency_id;
  if (owner !== state.player_agency_id) throw new GameError('err.notFound');
  if (kind === 'group' && state.groups[id]!.status !== 'active') throw new GameError('err.invalid');
  const uniq = [...new Set(list)];
  if (uniq.length > (kind === 'group' ? MAX_GROUP_GIGS : MAX_SOLO_GIGS)) throw new GameError('err.gigMax');
  for (const gid of uniq) {
    const gig = gigById(gid);
    if (!gig) throw new GameError('err.notFound');
    const why = gigAllowed(state, kind, id, gig);
    if (why) throw new GameError(why, { feature: gid });
  }
  state.gig_plan ??= { group: {}, solo: {} };
  state.gig_plan[kind][id] = uniq;
}

/** Jalankan job minggu ini lalu kosongkan rencana (diatur ulang tiap minggu). */
export function runGigs(state: GameState, report: WeekReport): void {
  const plan = state.gig_plan;
  if (!plan) return;
  const log: NonNullable<GameState['gig_log']> = [];
  for (const kind of ['group', 'solo'] as const)
    for (const [id, list] of Object.entries(plan[kind])) {
      for (const gid of list) {
        const gig = gigById(gid);
        if (!gig || gigAllowed(state, kind, id, gig)) continue;
        const rng = rngFor(state, state.week, `gig|${kind}|${id}|${gid}`);
        const ps = performers(state, kind, id);
        const stat = ps.reduce((s, p) => s + p.stats[gig.stat as StatKey], 0) / ps.length;
        const great = rng.chance(Math.min(0.5, stat / 160));
        const fee = Math.round(gigFee(state, kind, id, gig) * (great ? 1.3 : rng.range(0.9, 1.05)));
        addMoney(state, state.player_agency_id, fee, kind === 'group' ? 'variety' : 'individual');
        for (const p of ps) {
          p.condition.stamina = clamp(p.condition.stamina - gig.stamina, 0, 100);
          p.condition.stress = clamp(p.condition.stress + gig.stamina * 0.25, 0, 100);
          p.personal_fame += Math.round(gig.fans * (kind === 'solo' ? 1 : 0.4));
          const k = gig.stat as StatKey;
          p.stats[k] = Math.min(p.potential[k], p.stats[k] + 0.15);
        }
        const g = kind === 'group' ? state.groups[id] : state.idols[id]!.group_ids.map((x) => state.groups[x]).find(Boolean);
        if (g) addFans(g.fans, 'casual', gig.fans * (great ? 1.5 : 1));
        const name = kind === 'group' ? state.groups[id]!.name : state.idols[id]!.stage_name;
        report.lines.push({ key: great ? 'rep.gigGreat' : 'rep.gig', vars: { name, gig: gid, fee } });
        log.push({ week: state.week, kind, id, gig: gid, fee, great });
      }
    }
  state.gig_log = [...log, ...(state.gig_log ?? [])].slice(0, 30);
  state.gig_plan = { group: {}, solo: {} };
}

/** Total honor perkiraan dari rencana minggu ini. */
export function plannedIncome(state: GameState): number {
  const plan = state.gig_plan;
  if (!plan) return 0;
  let sum = 0;
  for (const kind of ['group', 'solo'] as const)
    for (const [id, list] of Object.entries(plan[kind])) for (const gid of list) {
      const gig = gigById(gid);
      if (gig) sum += gigFee(state, kind, id, gig);
    }
  return sum;
}
