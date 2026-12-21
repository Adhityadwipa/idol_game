// Relasi antar idol/trainee satu agensi, rasa suka, pacaran, dan rumor pacaran.
import { clamp, rngFor, uid } from './core';
import { addFans } from './fans';
import { changeRelation } from './group';
import { publishScandal } from './news';
import { groupFans, hasTrait } from './idol';
import type { GameEvent, GameState, ID, Idol, WeekReport } from './types';

export interface Bond {
  rel: number; // −100..100
  dating?: boolean;
  since?: number;
  public?: boolean;
}

export const bondKey = (a: ID, b: ID) => (a < b ? `${a}|${b}` : `${b}|${a}`);

export function bond(state: GameState, a: ID, b: ID): Bond {
  return state.bonds?.[bondKey(a, b)] ?? { rel: 0 };
}

export function changeBond(state: GameState, a: ID, b: ID, d: number): void {
  if (a === b) return;
  state.bonds ??= {};
  const k = bondKey(a, b);
  const cur = state.bonds[k] ?? { rel: 0 };
  cur.rel = Math.round(clamp(cur.rel + d, -100, 100) * 10) / 10;
  state.bonds[k] = cur;
  // anggota satu grup: chemistry grup ikut berubah
  for (const g of Object.values(state.groups)) if (g.member_ids.includes(a) && g.member_ids.includes(b)) changeRelation(g, a, b, d * 0.5);
}

export type BondLabel = 'enemy' | 'awkward' | 'acquaint' | 'friend' | 'best' | 'close' | 'dating';
export function bondLabel(b: Bond): BondLabel {
  if (b.dating) return 'dating';
  return b.rel <= -40 ? 'enemy' : b.rel < 0 ? 'awkward' : b.rel < 30 ? 'acquaint' : b.rel < 60 ? 'friend' : b.rel < 80 ? 'best' : 'close';
}

function roster(state: GameState): Idol[] {
  return Object.values(state.idols).filter((i) => i.agency_id === state.player_agency_id && (i.status === 'trainee' || i.status === 'active'));
}

/** Kecocokan sifat dua idol (−3..+3). */
function compat(a: Idol, b: Idol): number {
  let c = 0;
  for (const i of [a, b]) {
    if (hasTrait(i, 'cheerful') || hasTrait(i, 'moodmaker')) c += 1;
    if (hasTrait(i, 'rebel')) c -= 0.7;
    if (hasTrait(i, 'introvert')) c -= 0.4;
  }
  if (a.nationality === b.nationality) c += 0.5;
  if (a.group_ids.some((g) => b.group_ids.includes(g))) c += 0.8;
  if (a.activity === b.activity && a.activity !== 'rest') c += 0.6; // latihan di ruangan yang sama
  return c;
}

/** Bersosialisasi tiap minggu: tiap idol ngobrol dengan 1–2 orang di lobi. */
export function weeklyBonds(state: GameState, report: WeekReport): void {
  const ids = roster(state);
  if (ids.length < 2) return;
  const rng = rngFor(state, state.week, 'bonds');
  // tanpa interaksi relasi pelan-pelan kembali netral
  for (const b of Object.values(state.bonds ?? {})) if (!b.dating) b.rel = Math.round(b.rel * 0.99 * 10) / 10;
  for (const a of ids) {
    const n = rng.chance(0.5) ? 2 : 1;
    for (let k = 0; k < n; k++) {
      const b = rng.pick(ids.filter((x) => x.id !== a.id));
      const cur = bond(state, a.id, b.id).rel;
      let d = rng.range(-2.3, 2.8) + compat(a, b) * 0.5 + (a.condition.stress > 70 ? -1.5 : 0);
      if (d > 0 && cur > 60) d *= 0.6; // makin dekat makin lambat naik
      changeBond(state, a.id, b.id, d);
    }
  }
  romanceEvents(state, report, ids);
}

function addEvent(state: GameState, report: WeekReport, e: Omit<GameEvent, 'id' | 'week' | 'deadline'>) {
  const ev: GameEvent = { id: uid(state, 'e'), week: state.week, deadline: state.week + 1, ...e };
  state.events.push(ev);
  report.new_events.push(ev.id);
  if (ev.type === 'dating_rumor') publishScandal(state, ev);
}

function romanceEvents(state: GameState, report: WeekReport, ids: Idol[]): void {
  const rng = rngFor(state, state.week, 'romance');
  const open = new Set(state.events.filter((e) => !e.resolved).map((e) => e.vars.pair as string).filter(Boolean));
  for (const [k, b] of Object.entries(state.bonds ?? {})) {
    if (open.has(k)) continue;
    const [x, y] = k.split('|') as [ID, ID];
    const a = state.idols[x];
    const c = state.idols[y];
    if (!a || !c || !ids.includes(a) || !ids.includes(c)) continue;
    const names = { a: a.stage_name, b: c.stage_name, pair: k };
    if (b.dating) {
      // pasangan bahagia; rumor bisa bocor (lebih besar bila terkenal)
      for (const i of [a, c]) {
        i.condition.mood = clamp(i.condition.mood + 2, 0, 100);
        i.condition.stress = clamp(i.condition.stress - 1, 0, 100);
      }
      const fame = (a.personal_fame + c.personal_fame) / 2 + (a.group_ids[0] ? groupFans(state.groups[a.group_ids[0]]!) * 0.05 : 0);
      if (!b.public && rng.chance(Math.min(0.15, 0.03 + fame / 2_000_000))) {
        addEvent(state, report, { type: 'dating_rumor', key: 'event.datingRumor', vars: names, idol_id: a.id, choices: [{ id: 'admit', key: 'choice.admit' }, { id: 'silent', key: 'choice.denyRumor' }, { id: 'breakup', key: 'choice.breakup' }] });
        return;
      }
    } else if (b.rel >= 70 && a.age >= 18 && c.age >= 18 && rng.chance(0.12)) {
      addEvent(state, report, { type: 'crush', key: 'event.crush', vars: names, idol_id: a.id, choices: [{ id: 'allow', key: 'choice.allowDating' }, { id: 'ignore', key: 'choice.letBe' }, { id: 'forbid', key: 'choice.forbidDating' }] });
      return;
    }
  }
}

/** Respons event romansa. Mengembalikan true bila event ditangani. */
export function resolveRomance(state: GameState, e: GameEvent, choice: string): boolean {
  if (e.type !== 'crush' && e.type !== 'dating_rumor') return false;
  const [x, y] = String(e.vars.pair).split('|') as [ID, ID];
  const a = state.idols[x];
  const c = state.idols[y];
  if (!a || !c) return true;
  state.bonds ??= {};
  const k = bondKey(x, y);
  const b = (state.bonds[k] ??= { rel: 0 });
  const both = (f: (i: Idol) => void) => [a, c].forEach(f);
  const groups = [...new Set([...a.group_ids, ...c.group_ids])].map((g) => state.groups[g]).filter(Boolean);
  if (e.type === 'crush') {
    if (choice === 'allow') {
      b.dating = true;
      b.since = state.week;
      both((i) => {
        i.condition.mood = clamp(i.condition.mood + 15, 0, 100);
        i.loyalty = clamp(i.loyalty + 4, 0, 100);
      });
    } else if (choice === 'forbid') {
      changeBond(state, x, y, -15);
      both((i) => {
        i.condition.mood = clamp(i.condition.mood - 12, 0, 100);
        i.condition.stress = clamp(i.condition.stress + 8, 0, 100);
        i.loyalty = clamp(i.loyalty - 4, 0, 100);
      });
    }
    return true;
  }
  // rumor pacaran
  if (choice === 'admit') {
    b.public = true;
    for (const g of groups) {
      g!.fans.core = Math.round(g!.fans.core * 0.96);
      addFans(g!.fans, 'casual', g!.fans.casual * 0.01);
      g!.buzz = clamp(g!.buzz + 6, 0, 100);
    }
    both((i) => (i.public_reputation = clamp(i.public_reputation + 4, -100, 100)));
  } else if (choice === 'silent') {
    for (const g of groups) g!.fans.mood = clamp(g!.fans.mood - 4, 0, 100);
    both((i) => (i.condition.stress = clamp(i.condition.stress + 6, 0, 100)));
  } else if (choice === 'breakup') {
    b.dating = false;
    b.public = false;
    changeBond(state, x, y, -30);
    both((i) => {
      i.condition.mood = clamp(i.condition.mood - 25, 0, 100);
      i.condition.stress = clamp(i.condition.stress + 15, 0, 100);
    });
    for (const g of groups) g!.fans.mood = clamp(g!.fans.mood + 2, 0, 100);
  }
  return true;
}

/** Daftar relasi seorang idol dengan rekan agensi, terbaik dulu. */
export function bondsOf(state: GameState, id: ID): { other: Idol; bond: Bond }[] {
  return roster(state)
    .filter((o) => o.id !== id)
    .map((o) => ({ other: o, bond: bond(state, id, o.id) }))
    .sort((p, q) => Number(!!q.bond.dating) - Number(!!p.bond.dating) || q.bond.rel - p.bond.rel);
}
