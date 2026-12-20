// Pembuatan idol & trainee, rank skill/fame (SPEC §6).
import { hair as hairCatalog, npcNames } from '@/data/catalog';
import { EYE_COLORS, EYE_SHAPE_IDS } from '@/sprites/body/head';
import { HAIR_STYLE_IDS, hairForGirl } from '@/sprites/hair';
import { clamp, makeRng, type Rng, uid } from './core';
import { hashString } from '@/sprites/color';
import {
  INSTRUMENTS, STAT_KEYS, TRAITS, type Idol, type ID, type Market, type StatKey, type Stats, type TraitId, type GameState, type Group,
} from './types';

export type Profile = 'balanced' | 'visual' | 'vocal' | 'dance' | 'rap' | 'global' | 'trained';

export const FEMALE_STYLES = HAIR_STYLE_IDS.filter(hairForGirl);
export const MALE_STYLES = HAIR_STYLE_IDS.filter((s) => !hairForGirl(s));

/** Gaya rambut cocok untuk gender idol (gaya unisex muncul di keduanya). */
export function hairFits(style: string, feminine: boolean): boolean {
  return (feminine ? FEMALE_STYLES : MALE_STYLES).includes(style);
}

export function emptyStats(v = 0): Stats {
  return Object.fromEntries(STAT_KEYS.map((k) => [k, v])) as Stats;
}

const eyeIdx = (r: number) => (r < 12 ? r % 3 : r - 12);

export function makeAppearance(rng: Rng, gender: 'female' | 'male', nationality: Market) {
  const styles = gender === 'female' ? FEMALE_STYLES : MALE_STYLES;
  const style = rng.pick(styles);
  const options = hairCatalog().filter((h) => h.sprite.style === style);
  const natural = ['#2B1D16', '#1C1C2E', '#3B2A2A', '#4A2F23'];
  const color = rng.chance(0.55) ? rng.pick(natural) : (options.length ? rng.pick(options).sprite.color : rng.pick(natural));
  const skinBias = nationality === 'SEA' ? [2, 5] : nationality === 'US' || nationality === 'EU' ? [0, 7] : [0, 3];
  return {
    skin: rng.int(skinBias[0]!, skinBias[1]!),
    height: rng.int(0, 2) as 0 | 1 | 2,
    eyeShape: rng.pick(EYE_SHAPE_IDS),
    eyeColor: eyeIdx(rng.int(0, EYE_COLORS.length + 11)), // satu tarikan RNG; 12/30 ekstra ke warna gelap alami
    hairStyle: style,
    hairColor: color,
    feminine: gender === 'female',
  };
}

function nameFor(rng: Rng, nationality: Market, gender: 'female' | 'male') {
  const n = npcNames();
  const intl = nationality !== 'KR';
  const f = gender === 'female';
  const pool = intl ? (f ? n.given_names_intl_f : n.given_names_intl_m) ?? n.given_names_intl : (f ? n.given_names_ko_f : n.given_names_ko_m) ?? n.given_names_ko;
  const given = rng.pick(pool);
  const family = intl ? '' : rng.pick(n.family_names);
  return { name: family ? `${family} ${given}` : given, stage: given.toUpperCase() };
}

const STAT_FOCUS: Record<Profile, StatKey[]> = {
  balanced: ['vocal', 'dance', 'stage'],
  visual: ['visual', 'fashion', 'charisma'],
  vocal: ['vocal', 'songwriting', 'stage'],
  dance: ['dance', 'stage', 'charisma'],
  rap: ['rap', 'songwriting', 'charisma'],
  global: ['lang_en', 'lang_ja', 'lang_zh'],
  trained: ['vocal', 'dance', 'stage', 'rap'],
};

export interface IdolGenOptions {
  agencyId?: ID | null;
  gender?: 'female' | 'male';
  nationality?: Market;
  /** Kualitas umum 0–1 (dipengaruhi reputasi agensi/kanal). */
  quality: number;
  profile?: Profile;
  status?: Idol['status'];
  ageRange?: [number, number];
}

export function generateIdol(state: GameState, rng: Rng, o: IdolGenOptions): Idol {
  const gender = o.gender ?? (rng.chance(0.5) ? 'female' : 'male');
  const nationality = o.nationality ?? (rng.chance(0.8) ? 'KR' : rng.pick(['JP', 'CN', 'SEA', 'US'] as const));
  const profile = o.profile ?? 'balanced';
  const q = clamp(o.quality, 0, 1);
  const stats = emptyStats();
  const potential = emptyStats();
  const focus = new Set(STAT_FOCUS[profile]);
  for (const k of STAT_KEYS) {
    if ((INSTRUMENTS as readonly string[]).includes(k)) continue;
    const boost = focus.has(k) ? 12 : 0;
    stats[k] = clamp(Math.round(rng.normal(12 + q * 25 + boost, 7)), 1, 80);
    potential[k] = clamp(Math.round(rng.normal(45 + q * 30 + boost * 0.8, 12)), stats[k] + 8, 100);
  }
  if (nationality === 'KR') stats.lang_ko = clamp(rng.int(70, 95), 0, 100);
  else stats.lang_ko = rng.int(10, 45);
  if (nationality === 'JP') stats.lang_ja = rng.int(80, 98);
  if (nationality === 'CN') stats.lang_zh = rng.int(80, 98);
  if (nationality === 'US') stats.lang_en = rng.int(80, 98);
  if (nationality === 'SEA') stats.lang_en = rng.int(40, 75);
  for (const k of ['lang_ko', 'lang_ja', 'lang_zh', 'lang_en'] as const) potential[k] = Math.max(potential[k], stats[k]);
  const traitCount = rng.chance(0.4) ? 3 : 2;
  const traits = rng.shuffle([...TRAITS]).slice(0, traitCount) as TraitId[];
  if (traits.includes('multitalent')) for (const k of STAT_KEYS) potential[k] = Math.min(100, potential[k] + 5);
  // unik di dalam agensi yang sama (kandidat dibandingkan dengan agensi pemain)
  const scope = o.agencyId ?? state.player_agency_id;
  const used = new Set(Object.values(state.idols).filter((x) => x.agency_id === scope || (!x.agency_id && x.status === 'candidate')).map((x) => x.stage_name));
  let { name, stage } = nameFor(rng, nationality, gender);
  for (let k = 0; k < 6 && used.has(stage); k++) ({ name, stage } = nameFor(rng, nationality, gender));
  if (used.has(stage)) stage = `${stage}${rng.int(2, 9)}`;
  const id = uid(state, 'i');
  const seen = Object.fromEntries(
    STAT_KEYS.filter((k) => !(INSTRUMENTS as readonly string[]).includes(k)).map((k) => {
      const w = rng.int(12, 22);
      const lo = clamp(potential[k] - rng.int(0, w), stats[k], 100);
      return [k, [lo, clamp(lo + w, potential[k], 100)]];
    }),
  ) as Record<StatKey, [number, number]>;
  const age = rng.int(...(o.ageRange ?? [14, 21]));
  const idol: Idol = {
    id,
    agency_id: o.agencyId ?? null,
    group_ids: [],
    name,
    stage_name: stage,
    age,
    birthday_week: rng.int(1, 48),
    nationality,
    gender,
    status: o.status ?? 'candidate',
    stats,
    potential,
    potential_seen: seen,
    talent: Math.round(rng.range(0.6, 1.0 + q * 0.6) * 100) / 100,
    traits,
    condition: { stamina: 100, stress: rng.int(5, 25), mood: rng.int(55, 80), health: 100, injury_weeks: 0 },
    loyalty: rng.int(55, 80),
    personal_fame: 0,
    public_reputation: 0,
    positions: [],
    contract: null,
    appearance: makeAppearance(rng, gender, nationality),
    activity: 'vocal',
    eval_history: [],
    low_rank_streak: 0,
    joined_week: state.week,
    visual_base: stats.visual,
    hiatus_weeks: 0,
    military_done: false,
  };
  fillInstruments(idol, q);
  return idol;
}

const MUSIC: StatKey[] = ['vocal', 'rap', 'dance', 'stage', 'songwriting', 'producing', ...INSTRUMENTS];
const MEDIA: StatKey[] = ['variety', 'acting', 'mc', 'visual', 'charisma', 'fashion'];

/** Skill Rank: rata-rata stat musik + media (SPEC §6.6). */
export function skillScore(i: Idol): number {
  const best = [...MUSIC].map((k) => i.stats[k]).sort((a, b) => b - a);
  const music = (best[0]! + best[1]! + best[2]!) / 3;
  const media = MEDIA.reduce((s, k) => s + i.stats[k], 0) / MEDIA.length;
  return music * 0.65 + media * 0.35;
}
export const SKILL_RANKS = ['F', 'E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'] as const;
export type SkillRank = (typeof SKILL_RANKS)[number];
const RANK_CUTS = [15, 25, 35, 45, 55, 65, 75, 85];
/** Rank F–SSS dari nilai 0–100 (dipakai untuk rank keseluruhan & per skill). */
export function rankOf(v: number): SkillRank {
  let r = 0;
  for (const c of RANK_CUTS) if (v >= c) r++;
  return SKILL_RANKS[r]!;
}

/** Level karakter 1–100 (dari skor skill gabungan) — ditampilkan di kartu & form grup. */
export function idolLevel(i: Idol): number {
  return Math.max(1, Math.min(100, Math.round(skillScore(i))));
}

export function skillRank(i: Idol): SkillRank {
  return rankOf(skillScore(i));
}

export const FAME_RANKS = ['Rookie', 'Rising', 'Popular', 'Top', 'Legend'] as const;
export function groupFans(g: Group): number {
  return g.fans.general * 0.05 + g.fans.casual + g.fans.core;
}
/** Reputasi grup 0–100: prestasi sendiri (fans, trofi) + 30% dari reputasi agensinya. */
export function groupReputation(state: GameState, g: Group): number {
  const own = Math.min(100, 12 * Math.log10(1 + groupFans(g) / 1_000) + 3 * g.trophies);
  return Math.round(0.7 * own + 0.3 * (state.agencies[g.agency_id ?? '']?.reputation ?? 30));
}
/** Pengaruh kecil reputasi pada peringkat (music show, award): ×0,95–1,05. */
export const repFactor = (state: GameState, g: Group) => 0.95 + groupReputation(state, g) / 1000;
export function fameRank(fans: number, reputation: number): (typeof FAME_RANKS)[number] {
  const s = fans * (0.7 + reputation / 200);
  if (s >= 3_000_000) return 'Legend';
  if (s >= 800_000) return 'Top';
  if (s >= 150_000) return 'Popular';
  if (s >= 20_000) return 'Rising';
  return 'Rookie';
}

export function hasTrait(i: Idol, t: TraitId): boolean {
  return i.traits.includes(t);
}

export function isAvailable(i: Idol): boolean {
  return (i.status === 'trainee' || i.status === 'active') && i.condition.injury_weeks <= 0 && i.hiatus_weeks <= 0 && i.condition.health >= 40;
}

/** Nama tampilan idol + grupnya, mis. "JIWOO (LUMINA)" — dipakai di laporan, berita, tawaran (kegiatan solo pun jelas grupnya). */
export function idolTag(state: GameState, i: Idol): string {
  const gs = i.group_ids.map((id) => state.groups[id]).filter((g): g is Group => !!g && g.status !== 'disbanded' && g.type !== 'solo');
  const g = gs.find((x) => x.type === 'group') ?? gs[0];
  return g ? `${i.stage_name} (${g.name})` : i.stage_name;
}

/** Catat karya idol (untuk nominasi award tahun ini & riwayat karier). */
export function addWork(i: Idol, kind: string, n = 1): void {
  i.year_works = { ...i.year_works, [kind]: (i.year_works?.[kind] ?? 0) + n };
  i.career_works = { ...i.career_works, [kind]: (i.career_works?.[kind] ?? 0) + n };
}

/** Skill instrumen dari stream RNG terpisah (per id idol) agar RNG dunia tidak bergeser; juga mengisi save lama. */
export function fillInstruments(i: Idol, quality = 0.4): void {
  if (i.potential_seen?.guitar) return;
  const r = makeRng(hashString(`inst|${i.id}`));
  const main = r.pick(INSTRUMENTS);
  for (const k of INSTRUMENTS) {
    const boost = k === main && r.chance(0.35) ? 18 : 0;
    i.stats[k] = clamp(Math.round(r.normal(6 + quality * 18 + boost, 6)), 1, 70);
    i.potential[k] = clamp(Math.round(r.normal(35 + quality * 30 + boost, 14)), i.stats[k] + 8, 100);
    (i.potential_seen ??= {} as Idol['potential_seen'])[k] = [clamp(i.potential[k] - 15, i.stats[k], 100), clamp(i.potential[k] + 5, i.potential[k], 100)];
  }
}

/** Migrasi state lama: idol tanpa skill instrumen. */
export function migrateState(state: GameState): GameState {
  for (const i of Object.values(state.idols)) fillInstruments(i);
  return state;
}
