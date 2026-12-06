// Kerja berbayar mingguan: job promosi yang dipilih pemain untuk grup atau idol solo.
import { gigs } from '@/data/catalog';
import type { Gig } from '@/data/schemas';
import { addMoney, balance, clamp, rngFor, uid } from './core';
import { gainExp } from './levels';
import { OFFER_PROMOS, type PromoKind } from './fandom';
import { addFans } from './fans';
import { members } from './group';
import { groupFans, isAvailable } from './idol';
import { GameError } from './recruit';
import { stressGain } from './training';
import type { GameState, ID, Idol, StatKey, WeekReport } from './types';
import { GRADE_MULT, recordWork } from './works';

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
  if (gigPopularity(state, kind, id) < gig.min_pop * 0.5) return 'err.gigFame';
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
  const current = state.gig_plan?.[kind]?.[id] ?? [];
  for (const gid of uniq) {
    const gig = gigById(gid);
    if (!gig) throw new GameError('err.notFound');
    // job hanya bisa didapat lewat tawaran; aksi ini dipakai untuk membatalkan
    if (!current.includes(gid)) throw new GameError('err.gigNotOffered');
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
          p.condition.stress = clamp(p.condition.stress + stressGain(p, gig.stamina * 0.25), 0, 100);
          p.personal_fame += Math.round(gig.fans * (kind === 'solo' ? 1 : 0.4));
          const k = gig.stat as StatKey;
          p.stats[k] = Math.min(p.potential[k], p.stats[k] + 0.15);
        }
        const work = recordWork(state, report, { kind: gid, idols: ps, group_id: kind === 'group' ? id : undefined, stat: gig.stat as StatKey, fee });
        const wm = work ? GRADE_MULT[work.grade] : 1;
        const g = kind === 'group' ? state.groups[id] : state.idols[id]!.group_ids.map((x) => state.groups[x]).find(Boolean);
        if (g) addFans(g.fans, 'casual', gig.fans * (great ? 1.5 : 1) * wm);
        const name = kind === 'group' ? state.groups[id]!.name : state.idols[id]!.stage_name;
        report.lines.push({ key: great ? 'rep.gigGreat' : 'rep.gig', vars: { name, gig: gid, fee } });
        log.push({ week: state.week, kind, id, gig: gid, fee, great });
        gainExp(state, balance.levels.gig_exp + (great ? 6 : 0), report);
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

// ---------- Tawaran promosi & kerja (muncul acak sesuai popularitas, bukan level) ----------
export function rollPromoOffers(state: GameState, report: WeekReport): void {
  const me = state.player_agency_id;
  state.promo_offers = (state.promo_offers ?? []).filter((o) => o.expires > state.week);
  if (state.promo_offers.length >= 5) return;
  const rng = rngFor(state, state.week, 'promo-offers');
  const groups = Object.values(state.groups).filter((g) => g.agency_id === me && g.status === 'active');
  const idols = Object.values(state.idols).filter((i) => i.agency_id === me && (i.status === 'active' || i.status === 'trainee') && isAvailable(i));
  // frekuensi tawaran mengikuti popularitas grup/idol terpopuler
  const topFans = Math.max(0, ...groups.map((g) => g.fans.core + g.fans.casual), ...idols.map((i) => i.personal_fame));
  const pOffer = Math.min(0.75, 0.12 + Math.log10(1 + topFans / 5000) * 0.22);
  const n = rng.chance(pOffer) ? (rng.chance(pOffer * 0.5) ? 2 : 1) : 0;
  for (let k = 0; k < n; k++) {
    const options: { kind: 'promo' | 'gig'; ref: string; target: 'group' | 'solo'; id: ID; w: number }[] = [];
    for (const g of groups) {
      for (const p of OFFER_PROMOS) options.push({ kind: 'promo', ref: p, target: 'group', id: g.id, w: 1 });
      for (const gig of gigs()) if (gig.mode !== 'solo' && gigPopularity(state, 'group', g.id) >= gig.min_pop * 0.5) options.push({ kind: 'gig', ref: gig.id, target: 'group', id: g.id, w: 1.5 });
    }
    for (const i of idols)
      for (const gig of gigs()) if (gig.mode !== 'group' && gigPopularity(state, 'solo', i.id) >= gig.min_pop * 0.5) options.push({ kind: 'gig', ref: gig.id, target: 'solo', id: i.id, w: 1 });
    const free = options.filter((o) => !state.promo_offers!.some((x) => x.ref === o.ref && x.target_id === o.id));
    if (!free.length) return;
    let roll = rng.range(0, free.reduce((s, o) => s + o.w, 0));
    const pick = free.find((o) => (roll -= o.w) <= 0) ?? free[0]!;
    const gig = pick.kind === 'gig' ? gigById(pick.ref) : undefined;
    state.promo_offers.push({ id: uid(state, 'po'), kind: pick.kind, ref: pick.ref, target: pick.target, target_id: pick.id, fee: gig ? gigFee(state, pick.target, pick.id, gig) : 0, expires: state.week + 2, created: state.week });
    const name = pick.target === 'group' ? state.groups[pick.id]!.name : state.idols[pick.id]!.stage_name;
    report.lines.push({ key: 'rep.promoOffer', vars: { name, gig: pick.kind === 'gig' ? pick.ref : `promo:${pick.ref}` } });
  }
}

export function acceptPromoOffer(state: GameState, offerId: ID): void {
  const o = (state.promo_offers ?? []).find((x) => x.id === offerId);
  if (!o) throw new GameError('err.notFound');
  if (o.kind === 'promo') {
    const g = state.groups[o.target_id];
    if (!g || g.agency_id !== state.player_agency_id) throw new GameError('err.notFound');
    state.promo_extra ??= {};
    state.promo_extra[g.id] = [...new Set([...(state.promo_extra[g.id] ?? []), o.ref])];
    state.group_promo[g.id] = [...new Set([...(state.group_promo[g.id] ?? []), o.ref as PromoKind])];
  } else {
    const gig = gigById(o.ref);
    if (!gig) throw new GameError('err.notFound');
    const why = gigAllowed(state, o.target, o.target_id, gig);
    if (why) throw new GameError(why);
    state.gig_plan ??= { group: {}, solo: {} };
    const cur = state.gig_plan[o.target][o.target_id] ?? [];
    if (cur.length >= (o.target === 'group' ? MAX_GROUP_GIGS : MAX_SOLO_GIGS)) throw new GameError('err.gigMax');
    state.gig_plan[o.target][o.target_id] = [...cur, gig.id];
  }
  state.promo_offers = state.promo_offers!.filter((x) => x !== o);
}

export function declinePromoOffer(state: GameState, offerId: ID): void {
  state.promo_offers = (state.promo_offers ?? []).filter((x) => x.id !== offerId);
}
