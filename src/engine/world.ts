// Pembuatan save baru: agensi pemain + dunia NPC (SPEC §11.1).
import { ensureRegionalArtists } from './collab';
import { LIGHTSTICK_SHAPES, LOGO_STYLES } from '@/sprites/assets';
import { cnNames, npcNames } from '@/data/catalog';
import { balance, makeRng, type Rng, uid } from './core';
import { addFans, emptyFans } from './fans';
import { generateIdol } from './idol';
import { autoPositions } from './group';
import { initialTrends } from './market';
import {
  CONCEPTS, FACILITIES, STAFF_ROLES, type Agency, type Concept, type FacilityId, type GameState, type Group, type ID, type StaffRole,
} from './types';

export const GAME_VERSION = 1;

const AGENCY_COLORS = ['#FF6FA8', '#4FA3FF', '#5ED6A0', '#FFC857', '#FF8C42', '#B39DDB', '#E0475B', '#2FA8A0', '#2B5FD9', '#F4A6C6', '#8A6BD3', '#C0C0C8'];
const LIGHTSTICKS = LIGHTSTICK_SHAPES;

function facilities(level: number): Record<FacilityId, number> {
  return Object.fromEntries(FACILITIES.map((f) => [f, level])) as Record<FacilityId, number>;
}
function staff(level: number): Record<StaffRole, number> {
  return Object.fromEntries(STAFF_ROLES.map((r) => [r, level])) as Record<StaffRole, number>;
}

/** Agensi NPC baru di tengah permainan (agensi alumni atau agensi teman). */
export function newAgency(state: GameState, rng: Rng, o: { name: string; tier: 'mid' | 'small'; reputation: number; relation: number; color?: string }): Agency {
  const lvl = o.tier === 'mid' ? 2 : 1;
  const a: Agency = {
    id: uid(state, 'a'), is_player: false, name: o.name, tier: o.tier, personality: 'specialist', specialty_concepts: rng.shuffle([...CONCEPTS]).slice(0, 2) as Concept[],
    money: o.tier === 'mid' ? 10e9 : 2e9, reputation: o.reputation, level: lvl * 4, exp: 0, facilities: facilities(lvl), staff: staff(lvl), color: o.color ?? rng.pick(AGENCY_COLORS),
    bankrupt: false, negative_weeks: 0, founded_week: state.week, loans: [], relation: o.relation, trainee_target: 2,
  };
  state.agencies[a.id] = a;
  return a;
}

export interface NewGameOptions {
  seed: number;
  agencyName: string;
  color?: string;
  realismMilitary?: boolean;
  legacy?: import('./hub').Legacy;
}

export function newGame(o: NewGameOptions): GameState {
  const state: GameState = {
    version: GAME_VERSION,
    seed: o.seed >>> 0,
    week: 1,
    player_agency_id: '',
    agencies: {},
    idols: {},
    groups: {},
    releases: {},
    productions: {},
    npc_plans: [],
    candidates: [],
    charts: {},
    show_results: [],
    show_attendance: {},
    group_promo: {},
    trends: initialTrends(makeRng(o.seed ^ 0x51)),
    feed: [],
    events: [],
    offers: [],
    collabs: {},
    concerts: [],
    awards: [],
    award_stage: {},
    survival: null,
    achievements: {},
    unlocked_themes: [],
    owned_items: {},
    ledger: [],
    month_income: {},
    month_expense: {},
    log: [],
    counters: { uid: 0, sold_out: 0, trophies_total: 0 },
    options: { realism_military: o.realismMilitary ?? true, offline_stamina: true },
  };
  const pid = uid(state, 'a');
  state.player_agency_id = pid;
  state.agencies[pid] = {
    id: pid,
    is_player: true,
    name: o.agencyName.trim() || 'Starlight Entertainment',
    tier: 'player',
    money: balance.economy.starting_money,
    reputation: 10,
    level: 1,
    exp: 0,
    facilities: facilities(0),
    staff: staff(0),
    color: o.color ?? '#FF6FA8',
    bankrupt: false,
    negative_weeks: 0,
    founded_week: 1,
    loans: [],
    relation: 0,
    trainee_target: 0,
  };
  generateNpcWorld(state, makeRng(state.seed ^ 0xa11ce));
  ensureRegionalArtists(state);
  ensureCnWorld(state);
  if (o.legacy) {
    state.hub = { legacy: o.legacy };
    const p = state.agencies[pid]!;
    p.money += o.legacy.money;
    p.reputation += o.legacy.reputation;
  }
  return state;
}

function agencyName(rng: Rng, used: Set<string>): string {
  const n = npcNames();
  for (let i = 0; i < 50; i++) {
    const name = `${rng.pick(n.agency_name_parts.prefix)} ${rng.pick(n.agency_name_parts.suffix)}`;
    if (!used.has(name)) {
      used.add(name);
      return name;
    }
  }
  return `Agency ${used.size}`;
}

/** 15–25 agensi NPC dengan 40–60 grup aktif. */
export function generateNpcWorld(state: GameState, rng: Rng): void {
  const tiers: { tier: Agency['tier']; count: number; groups: [number, number]; money: [number, number]; rep: [number, number]; quality: number }[] = [
    { tier: 'big', count: 5, groups: [5, 7], money: [50e9, 200e9], rep: [80, 95], quality: 0.88 },
    { tier: 'mid', count: rng.int(9, 11), groups: [3, 5], money: [5e9, 30e9], rep: [45, 70], quality: 0.65 },
    { tier: 'small', count: rng.int(9, 12), groups: [1, 3], money: [0.5e9, 3e9], rep: [15, 40], quality: 0.4 },
    { tier: 'foreign', count: rng.int(3, 4), groups: [1, 3], money: [10e9, 50e9], rep: [50, 75], quality: 0.65 },
  ];
  const used = new Set<string>([state.agencies[state.player_agency_id]!.name]);
  const groupNames = rng.shuffle([...npcNames().group_names]);
  let gi = 0;
  const personalities = ['aggressive', 'perfectionist', 'opportunist', 'specialist'] as const;
  for (const t of tiers) {
    for (let k = 0; k < t.count; k++) {
      const id = uid(state, 'a');
      const lvl = t.tier === 'big' ? 4 : t.tier === 'mid' ? 2 : t.tier === 'foreign' ? 3 : 1;
      const a: Agency = {
        id,
        is_player: false,
        name: agencyName(rng, used),
        tier: t.tier,
        personality: rng.pick(personalities),
        specialty_concepts: rng.shuffle([...CONCEPTS]).slice(0, 2) as Concept[],
        money: Math.round(rng.range(...t.money)),
        reputation: rng.int(...t.rep),
        level: t.tier === 'big' ? 14 : t.tier === 'mid' ? 8 : t.tier === 'foreign' ? 9 : 3,
        exp: 0,
        facilities: facilities(lvl),
        staff: staff(lvl),
        color: rng.pick(AGENCY_COLORS),
        bankrupt: false,
        negative_weeks: 0,
        founded_week: -rng.int(48, 48 * 20),
        loans: [],
        relation: rng.int(-10, 20),
        trainee_target: t.tier === 'big' ? 8 : t.tier === 'small' ? 2 : 4,
      };
      state.agencies[id] = a;
      const ng = rng.int(...t.groups);
      const nextName = () => groupNames[gi++ % groupNames.length]! + (gi > groupNames.length ? ` ${Math.ceil(gi / groupNames.length)}` : '');
      for (let g = 0; g < ng; g++) createNpcGroup(state, rng, a, nextName(), t.quality, rng.int(0, 6));
      // agensi besar: grup legenda (8–10 tahun, fandom raksasa) — pesaing berat di chart & award
      if (t.tier === 'big') createNpcGroup(state, rng, a, nextName(), 0.98, rng.int(8, 10));
      // penyanyi solo: besar 2, menengah 1, kecil kadang-kadang
      const solos = t.tier === 'big' ? 2 : t.tier === 'mid' ? 1 : rng.chance(0.4) ? 1 : 0;
      for (let k2 = 0; k2 < solos; k2++) createNpcGroup(state, rng, a, '', t.quality + 0.05, rng.int(1, 7), 1);
      for (let tr = 0; tr < Math.ceil(a.trainee_target / 2); tr++) {
        const idol = generateIdol(state, rng, { agencyId: a.id, quality: t.quality * 0.8, status: 'trainee' });
        idol.contract = { type: 'trainee', start_week: 1, length_weeks: 336, agency_share: 1, debt: 0, salary: 0 };
        state.idols[idol.id] = idol;
      }
    }
  }
}

/** Grup NPC lengkap dengan anggota, fandom, dan umur karier `yearsActive`. */
export function createNpcGroup(state: GameState, rng: Rng, a: Agency, name: string, quality: number, yearsActive: number, fixedSize?: number): Group {
  const gender = rng.chance(0.5) ? 'female' : 'male';
  const size = fixedSize ?? rng.pick([2, 4, 4, 5, 5, 6, 7, 7, 8, 9, 11, 13]);
  const members: ID[] = [];
  for (let m = 0; m < size; m++) {
    const idol = generateIdol(state, rng, {
      agencyId: a.id,
      gender,
      nationality: a.home ?? (a.tier === 'foreign' ? rng.pick(['JP', 'CN', 'US'] as const) : undefined),
      quality: Math.min(1, quality + yearsActive * 0.05),
      profile: rng.pick(['balanced', 'vocal', 'dance', 'rap', 'visual'] as const),
      status: 'active',
      ageRange: [17 + yearsActive, 22 + yearsActive],
    });
    // grup lama sudah terlatih
    for (const k of Object.keys(idol.stats) as (keyof typeof idol.stats)[])
      idol.stats[k] = Math.min(idol.potential[k], idol.stats[k] + yearsActive * 6 + Math.round(quality * 15));
    idol.contract = { type: 'standard', start_week: 1 - yearsActive * 48, length_weeks: 336, agency_share: 0.7, debt: 0, salary: 2_000_000 };
    idol.personal_fame = Math.round(rng.range(0, 1) * 10 ** (2 + quality * 3 + yearsActive * 0.3));
    state.idols[idol.id] = idol;
    members.push(idol.id);
  }
  // penyanyi solo memakai nama panggungnya sendiri
  if (!name) name = state.idols[members[0]!]!.stage_name;
  const id = uid(state, 'g');
  const fans = emptyFans();
  const scale = 10 ** (2.4 + quality * 2.8 + Math.min(yearsActive, 6) * 0.18) * rng.range(0.5, 1.5) * (a.home === 'CN' ? 4 : 1);
  addFans(fans, 'core', Math.round(scale * 0.25));
  addFans(fans, 'casual', Math.round(scale * 0.75));
  fans.general = Math.round(scale * 3);
  if (a.home === 'CN') {
    // grup C-pop: fandom terutama di Tiongkok, sedikit di Korea
    fans.by_country.CN += Math.round(scale * 0.85);
    fans.by_country.KR = Math.round(fans.by_country.KR * 0.15);
  } else if (a.tier === 'foreign') {
    fans.by_country.JP += Math.round(scale * 0.3);
    fans.by_country.US += Math.round(scale * 0.2);
  }
  for (const m of members) fans.by_member[m] = Math.round(scale / members.length);
  const g: Group = {
    id,
    agency_id: a.id,
    name,
    type: size === 1 ? 'solo' : 'group',
    member_ids: members,
    fandom_name: `${name.split(' ')[0]!.slice(0, 5)}${rng.pick(npcNames().fandom_suffix)}`,
    official_colors: [rng.pick(AGENCY_COLORS)],
    identity_concept: rng.pick(a.specialty_concepts ?? CONCEPTS),
    logo_style: rng.int(0, LOGO_STYLES - 1),
    lightstick: rng.pick(LIGHTSTICKS),
    debut_week: yearsActive === 0 ? null : 1 - yearsActive * 48 + rng.int(0, 40),
    status: 'active',
    fans,
    buzz: rng.int(10, 40),
    trophies: Math.round(yearsActive * quality * rng.range(0, 6)),
    release_ids: [],
    positions: {},
    relations: {},
    last_release_week: -rng.int(2, 20),
    rival_ids: [],
    contract_end_week: 1 - yearsActive * 48 + 336,
    year_points: 0,
    rookie_year: yearsActive === 0 ? 1 : null,
  };
  if (yearsActive === 0) g.debut_week = rng.int(4, 40); // akan debut tahun ini
  for (const m of members) state.idols[m]!.group_ids.push(id);
  state.groups[id] = g;
  autoPositions(state, g);
  return g;
}

/** Industri C-pop: 4 agensi Tiongkok dengan banyak grup & solois (juga ditambahkan ke save lama). */
export function ensureCnWorld(state: GameState): void {
  if (state.cn_v1) return;
  state.cn_v1 = true;
  const rng = makeRng(state.seed ^ 0xc4a1);
  const names = cnNames();
  const groups = rng.shuffle([...names.groups]);
  let gi = 0;
  for (const name of rng.shuffle([...names.agencies]).slice(0, 4)) {
    const id = uid(state, 'a');
    const big = gi === 0;
    const a: Agency = {
      id, is_player: false, name, tier: 'foreign', home: 'CN', personality: 'opportunist',
      specialty_concepts: rng.shuffle([...CONCEPTS]).slice(0, 2) as Concept[],
      money: Math.round(rng.range(10e9, 60e9)), reputation: rng.int(55, 80), level: 9, exp: 0,
      facilities: facilities(3), staff: staff(3), color: rng.pick(AGENCY_COLORS), bankrupt: false, negative_weeks: 0,
      founded_week: -rng.int(48 * 3, 48 * 15), loans: [], relation: rng.int(-5, 10), trainee_target: 0,
    };
    state.agencies[id] = a;
    for (let g = 0, n = big ? 5 : rng.int(3, 4); g < n; g++) createNpcGroup(state, rng, a, groups[gi++ % groups.length]!, big ? 0.85 : 0.68, rng.int(0, 6));
    for (let k = 0; k < (big ? 2 : 1); k++) createNpcGroup(state, rng, a, '', 0.72, rng.int(1, 6), 1);
  }
}
