// Kehidupan di sekitar agensi: bagaimana jika, kapsul waktu, radio, kota yang mengingat, hantu studio, kedai, kelas anak.
import { hubData } from '@/data/catalog';
import type { Appearance } from '@/sprites/character';
import { comboFit, themeFit } from './comeback';
import { addMoney, avg, balance, calendar, clamp, player, rngFor, uid } from './core';
import { addFans } from './fans';
import { members } from './group';
import { generateIdol, groupFans, isAvailable } from './idol';
import { gainExp } from './levels';
import { remember } from './memories';
import { GameError } from './recruit';
import { CONCEPTS, STAT_KEYS, type GameState, type Group, type ID, type Idol, type StatKey, type Week, type WeekReport } from './types';

export const WHATIF_KINDS = ['disband', 'retire', 'rival', 'concept'] as const;
export type WhatIfKind = (typeof WHATIF_KINDS)[number];
export interface WhatIf { year: number; kind: WhatIfKind; ref: ID; name: string; other: string; better: boolean; real: number; alt: number; cast: ID[]; outcome: number }
export interface Capsule { group_id: ID; group: string; week: Week; open: Week; opened?: Week; note?: string; msgs: { idol_id: ID; n: string; a: Appearance; k: string; ok?: boolean }[] }
export interface RadioCall { id: string; week: Week; host?: ID; choice?: number; ok?: boolean; follow: Week }
export interface GhostRun { idol_id: ID; step: number; right: number; steps: { clue: string; options: string[]; pick?: string }[] }
export interface Gossip { agency_id: ID; week: Week; kind: 'comeback' | 'trainee' | 'trend'; vars: Record<string, string | number>; truth: boolean; share: string; caught?: boolean }
export interface Kid { id: string; n: string; a: Appearance; g: 'female' | 'male'; age: number; skill: number; grad: Week }
export interface TownState {
  whatif?: WhatIf; capsules?: Capsule[]; radio?: { calls: RadioCall[]; next: Week };
  ghost?: { chapter: number; next: Week; run?: GhostRun; last?: { won: boolean; right: number; week: Week } };
  diner?: { next: Week; guests: ID[]; gossip: Gossip[] };
  kids?: { list: Kid[]; teacher?: ID; next: Week; grads: string[] };
}
const cfg = () => balance.hub;
const hub = (state: GameState): TownState => (state.hub ??= {});
const pay = (state: GameState, n: number, cat: string) => {
  if (player(state).money < n) throw new GameError('err.money');
  addMoney(state, player(state).id, -n, cat);
};
const active = (state: GameState): Group[] => Object.values(state.groups).filter((g) => g.agency_id === state.player_agency_id && g.status === 'active');
const myIdol = (state: GameState, id: ID): Idol => {
  const i = state.idols[id];
  if (!i || i.agency_id !== state.player_agency_id || !isAvailable(i)) throw new GameError('err.notActive');
  return i;
};

// ---------- Bagaimana jika ----------
export function whatIfChoices(state: GameState): { kind: WhatIfKind; ref: ID; name: string }[] {
  const own = Object.values(state.groups).filter((g) => g.agency_id === state.player_agency_id && g.debut_week !== null);
  return [
    ...own.filter((g) => g.status === 'disbanded').map((g) => ({ kind: 'disband' as const, ref: g.id, name: g.name })),
    ...(state.hub?.alumni ?? []).flatMap((a) => (state.idols[a.idol_id] ? [{ kind: 'retire' as const, ref: a.idol_id, name: state.idols[a.idol_id]!.stage_name }] : [])),
    ...own.filter((g) => g.status === 'active').flatMap((g) => { const r = state.releases[g.release_ids.at(-1) ?? '']; return r && !r.collab_id ? [{ kind: 'concept' as const, ref: r.id, name: r.title }] : []; }),
    ...own.filter((g) => g.status === 'active').map((g) => ({ kind: 'rival' as const, ref: g.id, name: g.name })),
  ];
}
export function peekWhatIf(state: GameState, kind: WhatIfKind, ref: ID): void {
  const year = calendar(state.week).year;
  const c = whatIfChoices(state).find((x) => x.kind === kind && x.ref === ref);
  if (!c) throw new GameError('err.notFound');
  if (hub(state).whatif?.year === year) throw new GameError('err.hub.year');
  const rng = rngFor(state, state.week, `whatif|${kind}|${ref}`);
  let real = 0, alt = 0, other = '', cast: ID[] = [];
  if (kind === 'concept') {
    const r = state.releases[ref]!;
    const best = rng.shuffle([...CONCEPTS]).filter((x) => x !== r.concept).slice(0, 4)
      .map((x) => ({ x, d: (comboFit(x, r.genre) - comboFit(r.concept, r.genre)) * 3 + (themeFit(x, r.theme) - themeFit(r.concept, r.theme)) * 2 })).sort((a, b) => b.d - a.d)[0]!;
    real = Math.round(r.score.total); alt = Math.round(clamp(r.score.total + best.d + rng.range(-2, 2), 1, 100)); other = best.x;
    cast = state.groups[r.group_id]?.member_ids ?? [];
  } else if (kind === 'retire') {
    const i = state.idols[ref]!;
    real = Math.round(i.personal_fame); alt = Math.round(i.personal_fame * rng.range(0.6, 1.7) + 500); cast = [ref];
  } else {
    const g = state.groups[ref]!;
    // hubungan antar-member menentukan nasib grup yang bertahan
    const bond = clamp(avg(Object.values(g.relations)) / 100, -0.4, 0.4);
    if (kind === 'disband') { real = g.trophies; alt = Math.round(g.trophies * rng.range(0.9, 1.3 + Math.max(0, bond)) + (bond >= 0 ? rng.int(1, 4) : 0)); cast = Object.values(state.idols).filter((i) => i.past_groups?.includes(g.id) || g.member_ids.includes(i.id)).map((i) => i.id); }
    else { const a = rng.pick(Object.values(state.agencies).filter((x) => !x.is_player && !x.bankrupt && ['big', 'mid'].includes(x.tier))); real = Math.round(groupFans(g)); alt = Math.round(real * rng.range(0.4, 1.35 + (a?.reputation ?? 0) / 400)); other = a?.name ?? ''; cast = g.member_ids; }
  }
  const better = alt > real;
  hub(state).whatif = { year, kind, ref, name: c.name, other, better, real, alt, cast: cast.slice(0, 5), outcome: rng.int(1, 2) };
  if (better) gainExp(state, 30);
  else for (const g of active(state)) for (const m of members(state, g)) m.condition.mood = clamp(m.condition.mood + 4, 0, 100);
}

// ---------- Kapsul waktu ----------
export const CAPSULE_WISHES = ['song', 'rich', 'together', 'star', 'concert', 'rest'] as const;
function buryCapsules(state: GameState): void {
  const list = (hub(state).capsules ??= []);
  for (const g of active(state)) {
    if (g.type === 'project' || g.debut_week === null || list.some((c) => c.group_id === g.id)) continue;
    const rng = rngFor(state, 0, `capsule|${g.id}`);
    const k = rng.shuffle([...CAPSULE_WISHES]);
    list.push({ group_id: g.id, group: g.name, week: g.debut_week, open: g.debut_week + cfg().capsule_weeks, msgs: members(state, g).slice(0, 13).map((m, n) => ({ idol_id: m.id, n: m.stage_name, a: m.appearance, k: k[n % k.length]! })) });
  }
}
export function noteCapsule(state: GameState, groupId: ID, note: string): void {
  const c = hub(state).capsules?.find((x) => x.group_id === groupId);
  if (!c || c.opened) throw new GameError('err.notFound');
  c.note = note.trim();
}
export function openCapsule(state: GameState, groupId: ID): void {
  const c = hub(state).capsules?.find((x) => x.group_id === groupId);
  if (!c || c.opened) throw new GameError('err.notFound');
  if (state.week < c.open) throw new GameError('err.hub.wait', { n: c.open - state.week });
  const g = state.groups[c.group_id];
  const now = c.msgs.map((m) => state.idols[m.idol_id]);
  const fame = avg(now.map((i) => i?.personal_fame ?? 0));
  const whole = !!g && g.status !== 'disbanded' && c.msgs.every((m) => g.member_ids.includes(m.idol_id));
  c.msgs.forEach((m, n) => {
    const i = now[n];
    m.ok = m.k === 'song' ? !!((i?.career_works?.produce ?? 0) + (i?.career_works?.lyrics ?? 0)) : m.k === 'rich' ? player(state).money >= 1e9 : m.k === 'together' ? whole : m.k === 'star' ? (i?.personal_fame ?? 0) >= fame && fame > 0
      : m.k === 'concert' ? state.concerts.some((x) => x.result && (x.group_ids ?? [x.group_id]).includes(c.group_id)) : (i?.condition.stress ?? 100) < 45;
    if (i && i.agency_id === state.player_agency_id) { i.loyalty = clamp(i.loyalty + (m.ok ? 6 : 2), 0, 100); i.condition.mood = clamp(i.condition.mood + (m.ok ? 10 : 3), 0, 100); }
  });
  c.opened = state.week;
  if (g && g.status === 'active') { g.buzz = clamp(g.buzz + 8, 0, 100); g.fans.loyalty = clamp(g.fans.loyalty + 3, 0, 100); }
  gainExp(state, 25);
  remember(state, 'capsule', g, undefined, { group: c.group }, c.msgs.map((m) => m.idol_id));
}

// ---------- Radio tengah malam ----------
export const RADIO_STYLES: { id: string; stat: StatKey }[] = [{ id: 'warm', stat: 'mc' }, { id: 'funny', stat: 'variety' }, { id: 'honest', stat: 'charisma' }];
export const FOLLOW_WEEKS = 4;
export const pendingCall = (state: GameState): RadioCall | undefined => state.hub?.radio?.calls.find((c) => c.choice === undefined);
function rollRadio(state: GameState): void {
  const r = (hub(state).radio ??= { calls: [], next: state.week });
  // telepon yang tidak dijawab dalam 4 minggu ditutup
  r.calls = r.calls.filter((c) => c.choice !== undefined || state.week - c.week < 4).slice(0, 12);
  if (pendingCall(state) || state.week < r.next || !active(state).length) return;
  const rng = rngFor(state, state.week, 'radio');
  if (!rng.chance(0.35)) return;
  const recent = r.calls.slice(0, 6).map((c) => c.id);
  r.calls.unshift({ id: rng.pick(hubData().calls.filter((c) => !recent.includes(c.id))).id, week: state.week, follow: 0 });
}
export function answerCall(state: GameState, hostId: ID, choice: number): void {
  const c = pendingCall(state);
  const i = myIdol(state, hostId);
  const g = active(state).find((x) => x.member_ids.includes(i.id));
  const style = RADIO_STYLES[choice];
  if (!c || !g || !style) throw new GameError('err.invalid');
  const fits = hubData().calls.find((x) => x.id === c.id)!.good.includes(choice);
  c.ok = fits && (i.stats[style.stat] >= 25 || rngFor(state, state.week, `call|${c.id}`).chance(0.6));
  c.host = i.id;
  c.choice = choice;
  c.follow = state.week + FOLLOW_WEEKS;
  hub(state).radio!.next = state.week + 3;
  i.stats[style.stat] = Math.min(i.potential[style.stat], i.stats[style.stat] + 1);
  i.condition.stamina = clamp(i.condition.stamina - 5, 0, 100);
  i.public_reputation = clamp(i.public_reputation + (c.ok ? 4 : -1), -100, 100);
  i.personal_fame += c.ok ? 300 : 100;
  g.fans.mood = clamp(g.fans.mood + (c.ok ? 4 : -1), 0, 100);
  addFans(g.fans, 'casual', Math.min(1500, 200 + groupFans(g) * 0.003) * (c.ok ? 1 : 0.4));
}

// ---------- Hantu studio ----------
export const GHOST_ROOMS = ['studio', 'stairs', 'pantry', 'dance', 'roof', 'archive'] as const;
export const GHOST_CHAPTERS = 5;
export function startGhost(state: GameState, idolId: ID): void {
  const h = (hub(state).ghost ??= { chapter: 0, next: 0 });
  const i = myIdol(state, idolId);
  if (h.run || h.chapter >= GHOST_CHAPTERS) throw new GameError('err.invalid');
  if (state.week < h.next) throw new GameError('err.hub.wait', { n: h.next - state.week });
  if (i.condition.stamina < 15) throw new GameError('err.hub.stamina');
  i.condition.stamina -= 8;
  const rng = rngFor(state, state.week, `ghost|${i.id}`);
  const clues = rng.shuffle([...GHOST_ROOMS]).slice(0, 3);
  h.run = { idol_id: i.id, step: 0, right: 0, steps: clues.map((clue) => ({ clue, options: rng.shuffle([clue, ...rng.shuffle(GHOST_ROOMS.filter((r) => r !== clue)).slice(0, 2)]) })) };
  delete h.last;
}
export function stepGhost(state: GameState, room: string): void {
  const h = hub(state).ghost;
  const r = h?.run;
  const s = r?.steps[r.step];
  if (!h || !r || !s || !s.options.includes(room)) throw new GameError('err.invalid');
  s.pick = room;
  if (room === s.clue) r.right++;
  if (++r.step < r.steps.length) return;
  const won = r.right >= 2;
  const i = state.idols[r.idol_id];
  h.last = { won, right: r.right, week: state.week };
  h.next = state.week + (won ? cfg().ghost_gap : 2);
  if (i) {
    i.condition.stress = clamp(i.condition.stress + (won ? -4 : 6), 0, 100);
    if (won) i.condition.mood = clamp(i.condition.mood + 6, 0, 100);
    for (const g of active(state).filter((x) => x.member_ids.includes(i.id))) g.buzz = clamp(g.buzz + (won ? 6 : 1), 0, 100);
  }
  if (won) {
    h.chapter++;
    gainExp(state, 15);
    // akhir cerita: hantu meninggalkan lagu terakhirnya
    if (h.chapter === GHOST_CHAPTERS) (state.demo_library ??= []).push({ id: uid(state, 'dm'), genre: 'City pop', quality: 93, hook: 94, composer: 'Miss Moon', price: 0, week: state.week });
  }
  delete h.run;
}

// ---------- Kedai tengah malam ----------
export const DINER_SHARES = ['truth', 'lie', 'none'] as const;
function rollDiner(state: GameState): void {
  const d = (hub(state).diner ??= { next: state.week, guests: [], gossip: [] });
  if (d.guests.length || state.week < d.next) return;
  const rng = rngFor(state, state.week, 'diner');
  d.guests = rng.shuffle(Object.values(state.agencies).filter((a) => !a.is_player && !a.bankrupt && ['big', 'mid', 'small'].includes(a.tier)).map((a) => a.id)).slice(0, 3);
}
export function talkDiner(state: GameState, agencyId: ID, share: (typeof DINER_SHARES)[number]): void {
  const d = hub(state).diner;
  const a = state.agencies[agencyId];
  if (!d || !a || !d.guests.includes(agencyId)) throw new GameError('err.invalid');
  pay(state, cfg().diner_cost, 'other');
  const rng = rngFor(state, state.week, `diner|${agencyId}|${share}`);
  const caught = share === 'lie' && rng.chance(0.4);
  a.relation = clamp(a.relation + (share === 'truth' ? 8 : caught ? -12 : 3), -100, 100);
  const truth = rng.chance(clamp(0.55 + a.relation / 250 + (share === 'truth' ? 0.25 : 0) - (caught ? 0.3 : 0), 0.15, 0.95));
  const plan = state.npc_plans.filter((p) => p.agency_id === a.id && p.week > state.week && state.groups[p.group_id]).sort((x, y) => x.week - y.week)[0];
  const talent = Object.values(state.idols).filter((i) => i.agency_id === a.id && i.status === 'trainee');
  const kinds: Gossip['kind'][] = [...(plan ? ['comeback' as const, 'comeback' as const] : []), ...(talent.length ? ['trainee' as const] : []), 'trend'];
  const kind = rng.pick(kinds);
  let vars: Gossip['vars'];
  if (kind === 'comeback') vars = { group: state.groups[plan!.group_id]!.name, n: Math.max(1, plan!.week - state.week + (truth ? 0 : rng.int(3, 8))), concept: truth ? plan!.concept : rng.pick(CONCEPTS.filter((c) => c !== plan!.concept)) };
  else if (kind === 'trainee') {
    const top = [...talent].sort((x, y) => Math.max(...STAT_KEYS.map((k) => y.potential[k])) - Math.max(...STAT_KEYS.map((k) => x.potential[k])));
    const i = truth ? top[0]! : top.at(-1)!;
    const main = (['vocal', 'dance', 'rap', 'acting', 'songwriting'] as const).slice().sort((x, y) => i.potential[y] - i.potential[x]);
    vars = { name: i.stage_name, stat: truth ? main[0]! : main.at(-1)! };
  } else {
    const list = Object.entries(state.trends.KR.concepts).sort((x, y) => y[1] - x[1]).map((x) => x[0]);
    vars = { concept: truth ? list[0] ?? CONCEPTS[0] : list.at(-1) ?? CONCEPTS[1], n: Math.max(1, state.trends.KR.next_shift - state.week) };
  }
  // kabar bohong yang dipercaya membuat lawan menunda jadwalnya
  if (share === 'lie' && !caught && plan) plan.week += 2;
  if (share === 'truth') for (const p of Object.values(state.productions).filter((x) => x.stage < 8)) { const g = state.groups[p.group_id]; if (g?.agency_id === state.player_agency_id) g.buzz = clamp(g.buzz - 2, 0, 100); }
  d.gossip = [{ agency_id: a.id, week: state.week, kind, vars, truth, share, ...(caught ? { caught } : {}) }, ...d.gossip].slice(0, 8);
  d.guests = [];
  d.next = state.week + cfg().diner_gap;
}

// ---------- Kelas bintang kecil ----------
export const KIDS_MAX = 5;
export function openKids(state: GameState): void {
  if (hub(state).kids) throw new GameError('err.invalid');
  pay(state, cfg().kids_cost, 'facility');
  hub(state).kids = { list: [], next: state.week, grads: [] };
  enrolKid(state);
}
export function setKidsTeacher(state: GameState, idolId: ID | null): void {
  const k = hub(state).kids;
  if (!k) throw new GameError('err.invalid');
  if (idolId) k.teacher = myIdol(state, idolId).id; else delete k.teacher;
}
function enrolKid(state: GameState): void {
  const k = hub(state).kids!;
  if (k.list.length >= KIDS_MAX || state.week < k.next) return;
  const rng = rngFor(state, state.week, 'kid');
  // hanya nama & wajahnya yang dipakai sampai ia cukup umur untuk ikut audisi
  const x = generateIdol(state, rng, { quality: 0.2, ageRange: [14, 14] });
  k.list.push({ id: x.id, n: x.stage_name, a: x.appearance, g: x.gender, age: rng.int(10, 13), skill: rng.int(5, 20), grad: state.week + rng.int(...(cfg().kids_weeks as [number, number])) });
  k.next = state.week + cfg().kids_gap;
}
function runKids(state: GameState, report: WeekReport): void {
  const k = state.hub?.kids;
  if (!k) return;
  const x = state.idols[k.teacher ?? ''];
  if (k.teacher && x?.agency_id !== state.player_agency_id) delete k.teacher;
  const t = x && k.teacher && isAvailable(x) ? x : undefined;
  if (t && k.list.length) { t.condition.stamina = clamp(t.condition.stamina - 3, 0, 100); t.condition.mood = clamp(t.condition.mood + 2, 0, 100); }
  for (const c of k.list) c.skill = Math.min(100, c.skill + (t ? 0.6 + avg([t.stats.vocal, t.stats.dance]) / 60 : 0.4));
  for (const c of k.list.filter((c) => state.week >= c.grad)) {
    const rng = rngFor(state, state.week, `grad|${c.id}`);
    const i = generateIdol(state, rng, { quality: 0.2 + c.skill / 130, profile: 'trained', gender: c.g, nationality: 'KR', ageRange: [14, 15] });
    Object.assign(i, { appearance: c.a, stage_name: c.n, loyalty: 95 });
    (i as { expires?: number }).expires = state.week + balance.recruit.candidate_expiry_weeks + 4;
    state.idols[i.id] = i;
    state.candidates.push(i.id);
    k.grads = [c.n, ...k.grads].slice(0, 12);
    report.lines.push({ key: 'rep.kidGrad', vars: { name: c.n } });
  }
  k.list = k.list.filter((c) => state.week < c.grad);
  enrolKid(state);
}

// ---------- Kota yang mengingat ----------
export interface Landmark { kind: 'poster' | 'mural' | 'billboard' | 'bench' | 'statue' | 'street' | 'cafe'; group_id?: ID; vars: Record<string, string | number> }
/** Jejak prestasi di jalan depan agensi, dihitung dari keadaan sebenarnya. */
export function landmarks(state: GameState): Landmark[] {
  const own = Object.values(state.groups).filter((g) => g.agency_id === state.player_agency_id && g.debut_week !== null).sort((a, b) => b.trophies - a.trophies || groupFans(b) - groupFans(a));
  const out: Landmark[] = [];
  for (const g of own) {
    const rs = g.release_ids.map((id) => state.releases[id]).filter((r) => !!r);
    const add = (kind: Landmark['kind'], vars: Landmark['vars'] = {}) => out.push({ kind, group_id: g.id, vars: { group: g.name, fandom: g.fandom_name, ...vars } });
    const no1 = rs.find((r) => r.peak.melodyon === 1);
    if (g.trophies >= 10 || no1) add('street', { n: g.trophies });
    if (state.hub?.posters?.[g.id]) add('poster');
    if (g.trophies >= 1) add('mural', { n: g.trophies });
    const big = rs.find((r) => r.physical_total >= 1_000_000);
    if (big) add('statue', { title: big.title });
    if (groupFans(g) >= 30_000) add('billboard', { n: Math.round(groupFans(g)) });
    const show = state.concerts.find((c) => c.result && (c.group_ids ?? [c.group_id]).includes(g.id));
    if (show) add('bench', { venue: show.venue });
  }
  if (state.hub?.cafe) out.push({ kind: 'cafe', vars: { n: state.hub.cafe.level } });
  return out;
}
export const LANDMARK_KINDS = ['mural', 'billboard', 'bench', 'poster', 'statue', 'street', 'cafe'] as const;

export function runTown(state: GameState, report: WeekReport): void {
  buryCapsules(state);
  rollRadio(state);
  rollDiner(state);
  runKids(state, report);
}
