// Produksi comeback (SPEC §8): wizard 8 tahap, skor 0–100, panel "Kenapa?".
import { addWork } from './idol';
import { REVEAL_IDS, revealCost, rollReaction } from './reactions';
import { productionStaff, comboFitTable } from '@/data/catalog';
import { outfits } from '@/data/catalog';
import { outfitFits, owns } from './style';
import { canLook, lookBonus, lookFit, productionLook } from './atelier';
import { FLAVORS } from '@/sprites/atelier';
import { titleWords } from '@/data/catalog';
import { addLog, addMoney, avg, balance, clamp, player, rngFor, uid } from './core';
import { chemistry, defaultLines, lineGap, members, moveSkill, positionHarmony } from './group';
import { tuneBonus } from './craft';
import { albumNet, boxPull, eraBonus } from './brand';
import { trendMatch } from './market';
import { addFans } from './fans';
import { GameError } from './recruit';
import { hasUnlock } from './levels';
import {
  CONCEPTS, GENRES, type ComebackScore, type Concept, type GameState, type Genre, type Group, type ID, type Idol, type Production,
  type Release, type ReleaseFocus, type ReleaseFormat, type StatKey, type ReleaseMarket } from './types';

// ---------- Tema & kecocokan konsep (−2..+2) ----------
export const THEMES: { id: string; good: Concept[]; bad: Concept[]; unlock?: string }[] = [
  { id: 'first_love', good: ['Pure', 'Fresh', 'Cute'], bad: ['Dark', 'Hip-hop'] },
  { id: 'farewell', good: ['Elegant', 'Classic', 'Retro'], bad: ['Cute', 'Sporty'] },
  { id: 'confidence', good: ['Girl Crush', 'Boy Crush', 'Hip-hop'], bad: ['Pure'] },
  { id: 'rebellion', good: ['Rock', 'Dark', 'Girl Crush', 'Boy Crush'], bad: ['Pure', 'Cute'] },
  { id: 'friendship', good: ['Fresh', 'Sporty', 'Cute'], bad: ['Dark'] },
  { id: 'dream', good: ['Fantasy', 'Pure', 'Fresh'], bad: [] },
  { id: 'summer', good: ['Fresh', 'Sporty', 'Y2K'], bad: ['Dark', 'Classic'] },
  { id: 'winter', good: ['Elegant', 'Pure', 'Classic'], bad: ['Sporty'] },
  { id: 'longing', good: ['Elegant', 'Retro', 'Classic'], bad: ['Sporty', 'Hip-hop'] },
  { id: 'party', good: ['Y2K', 'Hip-hop', 'Sporty'], bad: ['Classic', 'Elegant'] },
  { id: 'city_night', good: ['Retro', 'Elegant', 'Dark'], bad: ['Cute'] },
  { id: 'journey', good: ['Fresh', 'Fantasy', 'Rock'], bad: [] },
  { id: 'confession', good: ['Cute', 'Pure', 'Fresh'], bad: ['Dark'] },
  { id: 'jealousy', good: ['Dark', 'Girl Crush', 'Boy Crush'], bad: ['Pure'] },
  { id: 'hope', good: ['Pure', 'Fresh', 'Fantasy'], bad: ['Dark'] },
  { id: 'heartbreak', good: ['Elegant', 'Dark', 'Retro'], bad: ['Cute', 'Sporty'] },
  { id: 'self_love', good: ['Girl Crush', 'Y2K', 'Hip-hop'], bad: [] },
  { id: 'youth', good: ['Fresh', 'Sporty', 'Cute'], bad: ['Classic'] },
  { id: 'freedom', good: ['Rock', 'Hip-hop', 'Fresh'], bad: ['Classic'] },
  { id: 'nostalgia', good: ['Retro', 'Classic', 'Y2K'], bad: ['Fantasy'] },
  { id: 'spring', good: ['Pure', 'Fresh', 'Cute'], bad: ['Dark'] },
  { id: 'rain', good: ['Elegant', 'Retro', 'Classic'], bad: ['Sporty'] },
  { id: 'stars', good: ['Fantasy', 'Pure', 'Elegant'], bad: ['Hip-hop'] },
  { id: 'sweet_love', good: ['Cute', 'Pure', 'Y2K'], bad: ['Dark', 'Rock'] },
  { id: 'dark_desire', good: ['Dark', 'Elegant', 'Girl Crush'], bad: ['Cute', 'Pure'] },
  { id: 'growth', good: ['Fresh', 'Pure', 'Rock'], bad: [] },
  { id: 'courage', good: ['Girl Crush', 'Boy Crush', 'Sporty'], bad: [] },
  { id: 'fairy_tale', good: ['Fantasy', 'Cute', 'Pure'], bad: ['Hip-hop', 'Rock'] },
  { id: 'school', good: ['Fresh', 'Cute', 'Sporty'], bad: ['Elegant'] },
  { id: 'dance_floor', good: ['Y2K', 'Hip-hop', 'Retro'], bad: ['Classic'] },
  { id: 'fans', good: ['Pure', 'Cute', 'Fresh'], bad: [], unlock: 'first_win' },
  { id: 'destiny', good: ['Fantasy', 'Dark', 'Elegant'], bad: [], unlock: 'fans_100k' },
  { id: 'luxury', good: ['Elegant', 'Girl Crush', 'Hip-hop'], bad: ['Pure'], unlock: 'million_seller' },
  { id: 'space', good: ['Fantasy', 'Y2K'], bad: ['Classic'], unlock: 'global_entry' },
  { id: 'revenge', good: ['Dark', 'Rock', 'Girl Crush'], bad: ['Cute', 'Pure'], unlock: 'scandal_survived' },
  { id: 'home', good: ['Pure', 'Classic', 'Retro'], bad: [], unlock: 'first_concert' },
  { id: 'tears', good: ['Elegant', 'Classic'], bad: ['Sporty'], unlock: 'sold_out_10' },
  { id: 'new_start', good: ['Fresh', 'Pure', 'Rock'], bad: [], unlock: 'renewal' },
  { id: 'forever', good: ['Elegant', 'Classic', 'Fantasy'], bad: [], unlock: 'daesang' },
  { id: 'crown', good: ['Girl Crush', 'Boy Crush', 'Dark'], bad: [], unlock: 'triple_crown' },
];

export function themeFit(concept: Concept, theme: string): number {
  const t = THEMES.find((x) => x.id === theme);
  if (!t) return 0;
  if (t.good[0] === concept) return 2;
  if (t.good.includes(concept)) return 1;
  if (t.bad.includes(concept)) return -2;
  return 0;
}

/** Perpaduan konsep × genre: −2 buruk, −1 kurang, 0 biasa, +1 bagus, +2 sangat bagus. */
export const REARRANGE_COST = 8_000_000;
export const COMBO_LABELS = ['bad', 'poor', 'ok', 'good', 'great'] as const;
export function comboFit(concept: Concept, genre: Genre): number {
  const f = comboFitTable()[concept];
  if (!f) return 0;
  if (f.great.includes(genre)) return 2;
  if (f.good.includes(genre)) return 1;
  if (f.bad.includes(genre)) return -2;
  if (f.poor.includes(genre)) return -1;
  return 0;
}
export const comboLabel = (v: number): (typeof COMBO_LABELS)[number] => COMBO_LABELS[v + 2]!;

export function availableThemes(state: GameState): string[] {
  return THEMES.filter((t) => !t.unlock || state.unlocked_themes.includes(t.id)).map((t) => t.id);
}

// ---------- Format ----------
export const FORMAT_UNLOCK: Record<ReleaseFormat, string> = {
  digital_single: 'digital_single',
  single: 'digital_single',
  mini: 'mini',
  full: 'full',
  repackage: 'full',
  ost: 'individual',
  japanese: 'japan',
};

export function formatAllowed(state: GameState, g: Group, f: ReleaseFormat): boolean {
  if (!hasUnlock(state, FORMAT_UNLOCK[f])) return false;
  if (f === 'repackage') return g.release_ids.some((r) => state.releases[r]?.format === 'full');
  if (f === 'japanese') return avg(members(state, g).map((m) => m.stats.lang_ja)) >= 40;
  if (f === 'ost') return false; // OST hanya lewat tawaran drama
  return true;
}

export function costMult(f: ReleaseFormat): number {
  return balance.comeback.format[f].cost_mult;
}

/** Jarak minimal sejak rilis sebelumnya terpenuhi? */
export function gapOk(state: GameState, g: Group, f: ReleaseFormat): boolean {
  if (g.last_release_week === null) return true;
  return state.week - g.last_release_week >= balance.comeback.format[f].gap;
}

// ---------- Tahap ----------
export const STAGE_WEEKS = [0, 1, 1, 1, 2, 1, 1, 1, 4];
/** Lama tiap tahap menurut format: single digital paling singkat, full album paling lama (rekaman & koreo banyak lagu). */
const FORMAT_STAGE_WEEKS: Partial<Record<ReleaseFormat, number[]>> = {
  digital_single: [0, 1, 1, 1, 1, 1, 1, 1, 4],
  ost: [0, 1, 1, 1, 1, 1, 1, 1, 4],
  single: [0, 1, 1, 1, 1, 1, 1, 1, 4],
  repackage: [0, 1, 1, 2, 1, 1, 1, 1, 4],
  mini: [0, 1, 1, 2, 2, 1, 1, 1, 4],
  japanese: [0, 1, 1, 3, 2, 1, 1, 1, 4],
  full: [0, 2, 1, 4, 3, 2, 2, 1, 4],
};
export const stageWeeks = (format: ReleaseFormat, stage: number) => (FORMAT_STAGE_WEEKS[format] ?? STAGE_WEEKS)[stage] ?? 1;
/** Total minggu produksi sebelum rilis. */
export const productionWeeks = (format: ReleaseFormat) => [1, 2, 3, 4, 5, 6, 7].reduce((n, st) => n + stageWeeks(format, st), 0);
export const STAGES = ['', 'ar', 'concept', 'recording', 'choreo', 'visual', 'mv', 'prerelease', 'promo'] as const;

export interface DemoOption {
  id: string;
  genre: Genre;
  quality: number;
  hook: number;
  price: number;
  composer: string;
  member_id?: ID;
  /** Berasal dari koleksi pasar demo. */
  library?: boolean;
}

const COMPOSERS = ['Han Studio', 'Blue Note Lab', 'Kim Jaeho', 'Mina Park', 'SOUNDBAY', 'Ryu Beats', 'Lee Haneul', 'Nova Sound', 'Seo Junho', 'Echo Factory', 'Yuna Kang', 'Pixel Tone'];

/** Pilihan demo untuk tahap A&R (deterministik per produksi). */
export function demoOptions(state: GameState, p: Production): DemoOption[] {
  const rng = rngFor(state, p.started_week, `demo|${p.id}`);
  const a = player(state);
  const out: DemoOption[] = [];
  const producer = a.staff.producer * 4;
  for (let k = 0; k < 5; k++) {
    const tier = k; // 0 murah → 4 mahal
    const quality = clamp(Math.round(rng.normal(35 + tier * 12 + producer, 8)), 10, 98);
    const hook = clamp(Math.round(rng.normal(30 + tier * 13 + producer / 2, 12)), 5, 99);
    out.push({
      id: `d${k}`,
      genre: rng.pick(GENRES),
      quality,
      hook,
      price: Math.round(([1, 4, 9, 18, 30][tier]! * 1_000_000 * rng.range(0.8, 1.2)) / 100_000) * 100_000,
      composer: rng.pick(COMPOSERS),
    });
  }
  // demo dari koleksi (sudah dibeli di pasar demo) → gratis saat dipakai
  for (const d of state.demo_library ?? []) out.push({ id: `lib:${d.id}`, genre: d.genre, quality: d.quality, hook: d.hook, price: 0, composer: d.composer, library: true, member_id: d.member_id });
  // artis agensi sendiri bisa langsung jadi produser lagu (penulis terbaik dulu)
  const writers = ourCreators(state).filter((i) => i.stats.songwriting >= 30).sort((x, y) => y.stats.songwriting - x.stats.songwriting).slice(0, 6);
  for (const writer of writers) {
    out.push({
      id: `self:${writer.id}`,
      genre: rng.pick(GENRES),
      quality: clamp(Math.round(writer.stats.songwriting * 0.8 + writer.stats.producing * 0.2 + rng.int(-5, 5)), 10, 98),
      hook: clamp(Math.round(writer.stats.songwriting * 0.7 + rng.int(-10, 10)), 5, 99),
      price: 0,
      composer: writer.stage_name,
      member_id: writer.id,
    });
  }
  return out;
}

/** Pengali hasil per fokus rilis (balance.release_focus). */
export function focusMult(f: ReleaseFocus | undefined) {
  return balance.release_focus[f ?? 'balanced'];
}

/** Syarat rilis di pasar Jepang / global: unlock agensi + rata-rata bahasa anggota. */
export const MARKET_LANG: Record<ReleaseMarket, { unlock?: string; stat?: 'lang_ja' | 'lang_en'; min: number }> = {
  KR: { min: 0 },
  JP: { unlock: 'japan', stat: 'lang_ja', min: 30 },
  GLOBAL: { unlock: 'global_debut', stat: 'lang_en', min: 30 },
};
export function marketAllowed(state: GameState, g: Group, m: ReleaseMarket): string | null {
  const c = MARKET_LANG[m];
  if (c.unlock && !hasUnlock(state, c.unlock)) return 'err.marketLocked';
  if (c.stat && avg(members(state, g).map((x) => x.stats[c.stat!])) < c.min) return 'err.marketLang';
  return null;
}

/** Format yang bisa memakai single pre-release (album & single fisik). */
export const PRE_RELEASE_FORMATS: ReleaseFormat[] = ['single', 'mini', 'full', 'repackage', 'japanese'];
export const PRE_RELEASE_COST = 20_000_000;
/** Opsi promosi pre-rilis (tahap 7): tambahan buzz masing-masing; biaya di balance.comeback.prerelease_cost. */
export const PRE_OPTS = { spoiler: 3, photos: 4, teaser: 5, medley: 5, track_film: 6, mv_teaser: 7, countdown_live: 8, challenge: 10 } as const;
export type PreOpt = keyof typeof PRE_OPTS;
export type Prerelease = Partial<Record<PreOpt, boolean>>;
export const PRE_OPT_IDS = Object.keys(PRE_OPTS) as PreOpt[];
const PRE_BUZZ_CAP = 25; // banyak opsi tetap ada batas hype
/** Tahap produksi saat single pre-release keluar: 3 mgg sebelum → tahap 5, 2 → tahap 6, 1 → tahap 7. */
const PRE_STAGE: Record<number, number> = { 3: 5, 2: 6, 1: 7 };

export function startProduction(state: GameState, groupId: ID, format: ReleaseFormat, title: string, focus: ReleaseFocus = 'balanced', market: ReleaseMarket = 'KR', preWeeks = 0, preTitle = ''): Production {
  const g = state.groups[groupId];
  if (!g || g.agency_id !== state.player_agency_id) throw new GameError('err.notFound');
  if (Object.values(state.productions).some((p) => p.group_id === groupId && p.stage < 8)) throw new GameError('err.productionBusy');
  if (g.status === 'predebut' && !hasUnlock(state, 'debut')) throw new GameError('err.locked', { feature: 'debut' });
  if (!formatAllowed(state, g, format)) throw new GameError('err.formatLocked');
  const mwhy = marketAllowed(state, g, market);
  if (mwhy) throw new GameError(mwhy, { min: MARKET_LANG[market].min });
  const p: Production = {
    id: uid(state, 'p'),
    group_id: groupId,
    format,
    stage: 1,
    weeks_in_stage: 0,
    started_week: state.week,
    title: title.trim().slice(0, 40) || 'Untitled',
    spent: 0,
    focus,
    market: format === 'japanese' ? 'JP' : market,
    pre_weeks: PRE_RELEASE_FORMATS.includes(format) && PRE_STAGE[preWeeks] ? preWeeks : 0,
  };
  if (p.pre_weeks && preTitle.trim()) p.pre_title = preTitle.trim().slice(0, 40);
  state.productions[p.id] = p;
  addLog(state, 'log.productionStart', { group: g.name, title: p.title });
  return p;
}

function pay(state: GameState, p: Production, amount: number): void {
  const a = player(state);
  if (a.money < amount) throw new GameError('err.money');
  addMoney(state, a.id, -amount, 'production');
  p.spent += amount;
}

export const directorById = (id?: string) => (id ? productionStaff().directors.find((x) => x.id === id) : undefined);
/** Artis aktif/trainee agensi pemain yang bisa ikut menggarap produksi. */
export const ourCreators = (state: GameState) => Object.values(state.idols).filter((i) => i.agency_id === state.player_agency_id && (i.status === 'active' || i.status === 'trainee'));
/** Koreografer: staf luar (data) atau artis sendiri (`idol:<id>`, gratis, kualitas dari skill dance & stage). */
export function choreographerById(id: string | undefined, state?: GameState) {
  if (!id) return undefined;
  if (id.startsWith('idol:')) {
    const i = state?.idols[id.slice(5)];
    if (!i || !state || i.agency_id !== state.player_agency_id || (i.status !== 'active' && i.status !== 'trainee')) return undefined;
    const quality = Math.round(i.stats.dance * 0.7 + i.stats.stage * 0.3);
    return { id, name: i.stage_name, tier: Math.max(1, Math.min(5, Math.round(quality / 20))), pop: 0, quality, fee: 0, styles: [] as string[], idol_id: i.id };
  }
  return productionStaff().choreographers.find((x) => x.id === id);
}
export const mvSetById = (id?: string) => (id ? productionStaff().sets.find((x) => x.id === id) : undefined);
/** Staf produksi yang cocok dengan konsep (bonus). */
export const staffFits = (styles: readonly string[], concept?: Concept) => !!concept && styles.includes(concept);

export type StageDecision =
  | { stage: 1; demo_id: string }
  | { stage: 2; concept: Concept; theme: string; genre?: Genre; reveal?: string[] }
  | { stage: 3; lines: Record<ID, number>; feat?: ID | null }
  | { stage: 4; difficulty: number; choreographer?: string }
  | { stage: 5; stylist_tier: number; versions: number; look?: number; outfit_id?: string; outfits?: Record<ID, string> }
  | { stage: 6; tier: number; location: string; director?: string }
  | ({ stage: 7 } & Prerelease);

export function stageDecided(p: Production): boolean {
  switch (p.stage) {
    case 1: return !!p.demo;
    case 2: return !!p.concept && !!p.theme;
    case 3: return !!p.line_distribution;
    case 4: return !!p.choreo_difficulty;
    case 5: return !!p.styling;
    case 6: return !!p.mv;
    case 7: return !!p.prerelease;
    default: return true;
  }
}

export interface SongNeed { stat: StatKey; need: number; reason: string }
const GENRE_NEED: Partial<Record<Genre, { stat: StatKey; add: number }[]>> = {
  'Hip-hop': [{ stat: 'rap', add: 15 }], 'Jersey club': [{ stat: 'rap', add: 5 }, { stat: 'dance', add: 5 }], Afrobeat: [{ stat: 'dance', add: 5 }],
  Ballad: [{ stat: 'vocal', add: 15 }], 'R&B': [{ stat: 'vocal', add: 10 }], Acoustic: [{ stat: 'vocal', add: 10 }], Trot: [{ stat: 'vocal', add: 10 }],
  EDM: [{ stat: 'dance', add: 8 }], House: [{ stat: 'dance', add: 5 }], Moombahton: [{ stat: 'dance', add: 8 }], 'Rock/Band': [{ stat: 'stage', add: 10 }], Funk: [{ stat: 'stage', add: 5 }],
};

/** Skill yang dibutuhkan lagu ini (dari kualitas demo, genre, tingkat koreo, konsep) — panduan untuk pemain. */
export function songNeeds(p: Production): SongNeed[] {
  const q = p.demo?.quality ?? 55;
  const diff = p.choreo_difficulty ?? 2;
  const base: SongNeed[] = [
    { stat: 'vocal', need: Math.round(30 + q * 0.3), reason: 'need.vocal' },
    { stat: 'dance', need: diff * 15, reason: 'need.dance' },
    { stat: 'stage', need: 40 + diff * 3, reason: 'need.stage' },
    { stat: 'visual', need: 45, reason: 'need.visual' },
    { stat: 'charisma', need: 45, reason: 'need.charisma' },
    { stat: 'fashion', need: 35, reason: 'need.fashion' },
  ];
  for (const x of (p.demo ? GENRE_NEED[p.demo.genre] : undefined) ?? []) {
    const n = base.find((b) => b.stat === x.stat);
    if (n) n.need += x.add;
    else base.push({ stat: x.stat, need: 35 + x.add, reason: `need.${x.stat}` });
  }
  return base.map((b) => ({ ...b, need: Math.min(95, b.need) }));
}

export interface FeatOption { idol_id: ID; pop: number; fee: number; bonus: number; own?: boolean }

/** Popularitas artis untuk featuring: ketenaran pribadi + sebagian fans grupnya. */
export function featPopularity(state: GameState, i: Idol): number {
  const g = i.group_ids.map((id) => state.groups[id]).find(Boolean);
  return Math.round(i.personal_fame + (g ? (g.fans.core * 2 + g.fans.casual * 0.5 + g.fans.general * 0.02) * 0.4 : 0));
}

/** Artis lain (agensi NPC) yang bisa diajak featuring; bayaran naik sesuai popularitas. */
export function featOptions(state: GameState, p: Production): FeatOption[] {
  const g = state.groups[p.group_id];
  const used = new Set<ID>();
  // artis agensi sendiri (bukan anggota grup ini) juga bisa featuring: biaya jauh lebih murah
  const own = Object.values(state.idols)
    .filter((i) => i.status === 'active' && i.agency_id === state.player_agency_id && !g?.member_ids.includes(i.id) && Math.max(i.stats.vocal, i.stats.rap) >= 30)
    .map((i) => ({ i, pop: featPopularity(state, i) }))
    .sort((a, b) => b.pop - a.pop)
    .slice(0, 8)
    .map(({ i, pop }) => ({ idol_id: i.id, pop, fee: 1_000_000, bonus: Math.round(Math.min(6, 1 + Math.log10(1 + pop / 10_000) * 2) * 10) / 10, own: true }));
  return [...own, ...Object.values(state.idols)
    .filter((i) => i.status === 'active' && i.agency_id && i.agency_id !== state.player_agency_id && Math.max(i.stats.vocal, i.stats.rap) >= 45 && !g?.member_ids.includes(i.id))
    .map((i) => ({ i, pop: featPopularity(state, i) }))
    .sort((a, b) => b.pop - a.pop)
    .filter(({ i }) => {
      // satu artis per grup agar pilihan beragam
      const key = i.group_ids[0] ?? i.id;
      if (used.has(key)) return false;
      used.add(key);
      return true;
    })
    .slice(0, 12)
    .map(({ i, pop }) => ({
      idol_id: i.id,
      pop,
      fee: Math.round((3_000_000 + pop * 25) / 500_000) * 500_000,
      bonus: Math.round(Math.min(8, 1 + Math.log10(1 + pop / 10_000) * 2.5) * 10) / 10,
    }))];
}

/** Produksi pemain yang sedang menunggu keputusan tahap (dan keputusannya terjangkau) → minggu tidak boleh maju. */
export function pendingProduction(state: GameState): Production | undefined {
  const money = player(state).money;
  const c = balance.comeback;
  const m = (p: Production) => costMult(p.format);
  const cheapest = (p: Production): number => {
    switch (p.stage) {
      case 1: return Math.min(...demoOptions(state, p).map((d) => d.price));
      case 3: return Math.round(c.recording_cost * m(p));
      case 4: return Math.round((c.choreo_cost[0] ?? 0) * m(p) * (1 - 0.1 * player(state).staff.choreographer));
      case 5: return Math.round((c.styling_cost[0] ?? 0) * m(p));
      case 6: return c.mv_cost[0] ?? 0;
      default: return 0;
    }
  };
  return Object.values(state.productions).find((p) => state.groups[p.group_id]?.agency_id === state.player_agency_id && p.stage < 8 && !stageDecided(p) && !(p.managed && state.groups[p.group_id]!.manager_id) && money >= cheapest(p));
}

export function stageCost(state: GameState, p: Production, d: StageDecision): number {
  const m = costMult(p.format);
  const c = balance.comeback;
  switch (d.stage) {
    case 1: return demoOptions(state, p).find((x) => x.id === d.demo_id)?.price ?? 0;
    case 2: return (d.genre && p.demo && d.genre !== p.demo.genre ? REARRANGE_COST : 0) + revealCost(d.reveal);
    case 3: return Math.round(c.recording_cost * m) + (d.feat ? featOptions(state, p).find((f) => f.idol_id === d.feat)?.fee ?? 0 : 0);
    case 4: return Math.round((c.choreo_cost[d.difficulty - 1] ?? 0) * m * (1 - 0.1 * player(state).staff.choreographer)) + Math.round((choreographerById(d.choreographer, state)?.fee ?? 0) * m);
    case 5: return Math.round((c.styling_cost[d.stylist_tier] ?? 0) * m + (d.versions - 1) * 2_000_000);
    case 6: return (directorById(d.director)?.fee ?? c.mv_cost[d.tier - 1] ?? 0) + (mvSetById(d.location)?.cost ?? 0);
    case 7: return PRE_OPT_IDS.reduce((sum, k) => sum + (d[k] ? (c.prerelease_cost as Record<PreOpt, number>)[k] : 0), 0);
  }
}

export function decideStage(state: GameState, productionId: ID, d: StageDecision): void {
  const p = state.productions[productionId];
  if (!p) throw new GameError('err.notFound');
  if (p.stage !== d.stage) throw new GameError('err.wrongStage');
  if (stageDecided(p)) throw new GameError('err.alreadyDecided');
  const g = state.groups[p.group_id]!;
  switch (d.stage) {
    case 1: {
      const demo = demoOptions(state, p).find((x) => x.id === d.demo_id);
      if (!demo) throw new GameError('err.notFound');
      pay(state, p, demo.price);
      if (demo.library) state.demo_library = (state.demo_library ?? []).filter((x) => `lib:${x.id}` !== demo.id);
      p.demo = { genre: demo.genre, quality: demo.quality, hook: demo.hook, composer: demo.composer, cheap: demo.price > 0 && demo.price <= 3_000_000, member_id: demo.member_id };
      break;
    }
    case 2:
      if (!CONCEPTS.includes(d.concept) || !availableThemes(state).includes(d.theme)) throw new GameError('err.invalid');
      p.concept = d.concept;
      p.theme = d.theme;
      // aransemen ulang: ganti genre lagu agar cocok dengan konsep (kualitas demo sedikit turun)
      if (d.genre && p.demo && d.genre !== p.demo.genre) {
        if (!GENRES.includes(d.genre)) throw new GameError('err.invalid');
        p.demo.genre = d.genre;
        p.demo.quality = Math.max(10, p.demo.quality - 3);
      }
      {
        const rev = (d.reveal ?? []).filter((k) => (REVEAL_IDS as string[]).includes(k));
        pay(state, p, revealCost(rev));
        rollReaction(state, p, 2, rev);
      }
      break;
    case 3: {
      const ids = g.member_ids;
      const total = ids.reduce((s, id) => s + (d.lines[id] ?? 0), 0);
      if (Math.round(total) !== 100 || ids.some((id) => (d.lines[id] ?? 0) < 0)) throw new GameError('err.lines');
      const feat = d.feat ? featOptions(state, p).find((f) => f.idol_id === d.feat) : undefined;
      if (d.feat && !feat) throw new GameError('err.notFound');
      pay(state, p, stageCost(state, p, d));
      p.line_distribution = Object.fromEntries(ids.map((id) => [id, d.lines[id] ?? 0]));
      if (feat) p.feat = { idol_id: feat.idol_id, fee: feat.fee, pop: feat.pop };
      break;
    }
    case 4:
      if (d.difficulty < 1 || d.difficulty > 5) throw new GameError('err.invalid');
      pay(state, p, stageCost(state, p, d));
      if (d.choreographer && !choreographerById(d.choreographer, state)) throw new GameError('err.notFound');
      p.choreo_difficulty = Math.round(d.difficulty);
      if (d.choreographer) p.choreographer = d.choreographer;
      break;
    case 5:
      if (d.stylist_tier < 0 || d.stylist_tier > 3 || d.versions < 1 || d.versions > 4) throw new GameError('err.invalid');
      if (d.look !== undefined && !(Number.isInteger(d.look) && d.look >= 0 && d.look < FLAVORS.length)) throw new GameError('err.invalid');
      if (d.look !== undefined && !canLook(state, g, d.look)) throw new GameError('err.atelier.age');
      // styling per anggota: outfit harus dimiliki & sesuai lini anggota
      for (const [mid, oid] of Object.entries(d.outfits ?? {})) {
        const m = state.idols[mid];
        const o = outfits().find((x) => x.id === oid);
        if (!m || !g.member_ids.includes(mid) || !o || !owns(state, oid) || !outfitFits(o, m)) throw new GameError('err.outfitLine');
      }
      pay(state, p, stageCost(state, p, d));
      p.styling = { stylist_tier: d.stylist_tier, versions: p.format === 'digital_single' ? 1 : d.versions, outfit_id: d.outfit_id, ...(d.look !== undefined ? { look: d.look } : {}), ...(d.outfits && Object.keys(d.outfits).length ? { outfits: d.outfits } : {}) };
      break;
    case 6:
      if (d.tier < 1 || d.tier > 5 || !mvSetById(d.location)) throw new GameError('err.invalid');
      if (d.director && !directorById(d.director)) throw new GameError('err.notFound');
      pay(state, p, stageCost(state, p, d));
      p.mv = { tier: directorById(d.director)?.tier ?? d.tier, location: d.location, ...(d.director ? { director: d.director } : {}) };
      break;
    case 7:
      pay(state, p, stageCost(state, p, d));
      p.prerelease = Object.fromEntries(PRE_OPT_IDS.map((k) => [k, !!d[k]]));
      rollReaction(state, p, 7, PRE_OPT_IDS.filter((k) => d[k]));
      break;
  }
}

/** Kemajuan mingguan; mengembalikan rilis bila tahap 7 selesai. */
export function advanceProductions(state: GameState): Release[] {
  const out: Release[] = [];
  for (const p of Object.values(state.productions)) {
    if (p.stage >= 8) {
      p.weeks_in_stage++;
      if (p.weeks_in_stage >= STAGE_WEEKS[8]!) delete state.productions[p.id];
      continue;
    }
    if (!stageDecided(p)) continue; // menunggu keputusan pemain
    p.weeks_in_stage++;
    if (p.weeks_in_stage >= stageWeeks(p.format, p.stage)) {
      if (p.stage === 7) {
        out.push(releaseProduction(state, p));
        p.stage = 8;
      } else p.stage++;
      p.weeks_in_stage = 0;
      // single pre-release keluar N minggu sebelum rilis penuh
      if (p.pre_weeks && !p.pre_release_id && p.stage === PRE_STAGE[p.pre_weeks]) {
        const pre = releasePreSingle(state, p);
        if (pre) out.push(pre);
      }
    }
  }
  return out;
}

// ---------- Skor (SPEC §8.5) ----------
export function gradeOf(score: number): ComebackScore['grade'] {
  if (score >= 93) return 'SSS';
  if (score >= 85) return 'SS';
  if (score >= 75) return 'S';
  if (score >= 65) return 'A';
  if (score >= 55) return 'B';
  if (score >= 40) return 'C';
  return 'D';
}

function voiceScore(i: Idol, g: Group): number {
  const p = g.positions[i.id] ?? [];
  const rapper = p.some((x) => x.includes('rapper'));
  return rapper ? i.stats.vocal * 0.4 + i.stats.rap * 0.6 : i.stats.vocal * 0.75 + i.stats.rap * 0.25;
}

/** Nilai gaya satu anggota (0–100) untuk konsep tertentu dengan outfit tertentu. */
export function memberStyleScore(m: Idol, concept: Concept, outfitId?: string): number {
  const o = outfitId ? outfits().find((x) => x.id === outfitId) : undefined;
  if (!o) return 25 + m.stats.fashion * 0.3;
  const match = o.concept === concept ? o.bonus.concept_points : o.bonus.concept_points * 0.35;
  const usage = o.usage === 'Stage' || o.usage === 'Music Video' ? 4 : 0;
  return clamp(((match + o.bonus.look_points + usage) / 55) * 100, 0, 100) * 0.8 + m.stats.fashion * 0.2;
}

export function stylingScore(state: GameState, g: Group, concept: Concept, stylistTier: number, outfitId?: string, perMember?: Record<ID, string>): number {
  const cat = outfits();
  const ms = members(state, g);
  const vals = ms.map((m) => {
    if (perMember?.[m.id]) return memberStyleScore(m, concept, perMember[m.id]);
    // outfit panggung grup hanya berlaku untuk anggota yang sesuai lininya (girl/boy/unisex)
    const stageO = outfitId ? cat.find((x) => x.id === outfitId) : undefined;
    const o = stageO && outfitFits(stageO, m) ? stageO : cat.find((x) => x.id === m.equipped_outfit_id);
    if (!o) return 25 + m.stats.fashion * 0.3;
    const match = o.concept === concept ? o.bonus.concept_points : o.bonus.concept_points * 0.35;
    const usage = o.usage === 'Stage' || o.usage === 'Music Video' ? 4 : 0;
    return clamp(((match + o.bonus.look_points + usage) / 55) * 100, 0, 100) * 0.8 + m.stats.fashion * 0.2;
  });
  return clamp(avg(vals) + stylistTier * 6 + player(state).staff.stylist * 4, 0, 100);
}

const spriteOf = (id: string) => outfits().find((o) => o.id === id)?.sprite ?? null;
/** Kostum tiap member untuk produksi ini. */
export const lookOf = (perMember?: Record<ID, string>) => (i: Idol) => productionLook(i, spriteOf, perMember?.[i.id]);

export interface ScoreInput {
  demo: { quality: number; hook: number; genre: Genre };
  concept: Concept;
  theme: string;
  lines: Record<ID, number>;
  difficulty: number;
  styling: number;
  /** Konsep visual & tambahan nilainya. */
  look?: { style: number; bonus: number };
  mvTier: number;
  prerelease: Prerelease;
  /** Koreografer, sutradara MV & set MV (opsional). */
  choreographer?: string;
  director?: string;
  mvSet?: string;
}

export function computeScore(state: GameState, g: Group, s: ScoreInput, competition: number): ComebackScore {
  const ms = members(state, g);
  const notes: ComebackScore['notes'] = [];
  const lines = s.lines;
  const voice = ms.reduce((acc, m) => acc + voiceScore(m, g) * ((lines[m.id] ?? 0) / 100), 0);
  const song = 0.55 * s.demo.quality + 0.2 * s.demo.hook + 0.25 * voice;
  const chem = chemistry(state, g);
  const danceAvg = avg(ms.map((m) => (moveSkill(g, m) + m.stats.stage) / 2));
  const diffMult = 0.85 + 0.06 * s.difficulty;
  const tooHard = Math.max(0, s.difficulty * 15 - avg(ms.map((m) => moveSkill(g, m))));
  // posisi yang cocok (main vocal = vokal terbaik, dst.) menambah performa; salah orang mengurangi
  const harmony = positionHarmony(state, g);
  const ch = choreographerById(s.choreographer, state);
  const chFit = ch ? staffFits(ch.styles, s.concept) : false;
  // koreografer bagus membuat koreo sulit lebih mudah dikuasai & tampil lebih rapi
  const choreoBonus = ch ? (ch.quality - 50) / 8 + (chFit ? 3 : 0) : 0;
  if (chFit) notes.push({ key: 'why.choreoFit', vars: { name: ch!.name } });
  const perform = clamp(choreoBonus + danceAvg * diffMult + chem - Math.max(0, tooHard - (ch ? ch.tier * 2 : 0)) * 0.35 + Math.max(-6, harmony.avg * 0.25) + (harmony.avg > -2 ? 2 : 0), 0, 100);
  if (harmony.worst) notes.push({ key: 'why.positionMismatch', vars: { name: state.idols[harmony.worst.idol]?.stage_name ?? '?', pos: harmony.worst.pos, best: state.idols[harmony.worst.best]?.stage_name ?? '?' } });
  if (tooHard > 5) notes.push({ key: 'why.choreoHard', vars: { d: s.difficulty } });
  const gap = lineGap(lines);
  if (gap > 20) notes.push({ key: 'why.lineGap', vars: { gap: Math.round(gap) } });
  if (chem < -2) notes.push({ key: 'why.chemistry', vars: { v: Math.round(chem) } });
  const fit = themeFit(s.concept, s.theme);
  const conceptFit = clamp(35 + 0.3 * avg(ms.map((m) => (m.stats.visual + m.stats.charisma) / 2)) + (g.identity_concept === s.concept ? 15 : 0) + fit * 6, 0, 100);
  const dir = directorById(s.director);
  const set = mvSetById(s.mvSet);
  const dirFit = dir ? staffFits(dir.styles, s.concept) : false;
  const setFit = set ? staffFits(set.fits, s.concept) : false;
  if (dirFit) notes.push({ key: 'why.directorFit', vars: { name: dir!.name } });
  if (setFit) notes.push({ key: 'why.setFit', vars: {} });
  const mvQuality = clamp((dir ? dir.quality : [30, 45, 60, 75, 90][s.mvTier - 1] ?? 20) + (dirFit ? 5 : 0) + (set ? set.bonus : 0) + (setFit ? 4 : 0), 0, 100);
  const visual = 0.35 * conceptFit + 0.35 * s.styling + 0.3 * mvQuality + (s.look?.bonus ?? 0);
  if (s.look) notes.push({ key: s.look.bonus > 0 ? 'why.lookGood' : lookFit(s.concept, s.look.style) === 2 ? 'why.lookClash' : 'why.lookThin', vars: { style: FLAVORS[s.look.style]!, v: s.look.bonus } });
  if (fit <= -2) notes.push({ key: 'why.themeBad', vars: {} });
  const tm = trendMatch(state, s.concept, s.demo.genre, 'KR');
  const combo = comboFit(s.concept, s.demo.genre);
  const trend = clamp(50 + 25 * tm + 10 * (fit / 2) + combo * 4, 0, 100);
  if (combo >= 2) notes.push({ key: 'why.comboGreat', vars: {} });
  if (combo <= -2) notes.push({ key: 'why.comboBad', vars: {} });
  if (tm < 0) notes.push({ key: 'why.trendLow', vars: {} });
  if (tm > 0.5) notes.push({ key: 'why.trendHigh', vars: {} });
  const fandom = 100 * (1 - Math.exp(-g.fans.core / 50_000));
  if (fandom < 20) notes.push({ key: 'why.fandomSmall', vars: {} });
  const pre = Math.min(PRE_BUZZ_CAP, PRE_OPT_IDS.reduce((sum, k) => sum + (s.prerelease[k] ? PRE_OPTS[k] : 0), 0));
  // nama besar (sutradara / koreografer populer) menambah hype
  const buzz = clamp(g.buzz + pre + (dir ? dir.pop * 2 : 0) + (ch ? ch.pop : 0), 0, 100);
  if (!pre) notes.push({ key: 'why.noPrerelease', vars: {} });
  if (competition >= 8) notes.push({ key: 'why.competition', vars: { v: Math.round(competition) } });
  const total = clamp(comboFit(s.concept, s.demo.genre) * 2.5 + 0.25 * song + 0.2 * perform + 0.15 * clamp(visual, 0, 100) + 0.15 * trend + 0.15 * fandom + 0.1 * buzz - competition, 0, 100);
  if (s.demo.quality < 45) notes.push({ key: 'why.demoWeak', vars: {} });
  const r = (v: number) => Math.round(v * 10) / 10;
  return {
    song: r(song), perform: r(perform), visual: r(clamp(visual, 0, 100)), trend: r(trend), fandom: r(fandom), buzz: r(buzz),
    competition: r(competition), total: r(total), grade: gradeOf(total), notes,
  };
}

/** Penalti persaingan 0–15: comeback lain ±1 minggu. */
export function competitionPenalty(state: GameState, week: number, exceptGroup: ID): number {
  // hanya comeback kuat yang terasa: minggu sama penuh, ±1 minggu setengah
  let pen = 0;
  const weight = (w: number) => (w === week ? 1 : Math.abs(w - week) === 1 ? 0.2 : 0);
  for (const r of Object.values(state.releases)) if (r.group_id !== exceptGroup) pen += (weight(r.release_week) * Math.max(0, r.score.total - 55)) / 10;
  for (const plan of state.npc_plans) if (plan.group_id !== exceptGroup) pen += (weight(plan.week) * Math.max(0, plan.quality - 55)) / 10;
  return clamp(pen, 0, 15);
}

type TitleRng = { pick: <T>(a: readonly T[]) => T; chance: (p: number) => boolean; int?: (a: number, b: number) => number };

/**
 * Judul lagu/album acak dari kosakata besar (`data/titles.json`) dengan banyak pola
 * (kata tunggal, sifat + benda, frasa, kata Korea, gaya album "Chapter", "Vol.", dll.).
 * `taken` = judul yang sudah dipakai, dihindari agar tidak ada judul kembar.
 */
export function randomTitle(rng: TitleRng, opts: { album?: boolean; taken?: Set<string> } = {}): string {
  const w = titleWords();
  const num = () => (rng.int ? rng.int(1, 9) : 1 + Math.floor(Math.random() * 9));
  const fill = (pat: string) =>
    pat.replace(/\{(A|N|S|K|V|P|D)\}/g, (_, k: string) =>
      k === 'A' ? rng.pick(w.adj) : k === 'N' ? rng.pick(w.noun) : k === 'S' ? rng.pick(w.single) : k === 'K' ? rng.pick(w.ko) : k === 'V' ? rng.pick(w.verb) : k === 'P' ? rng.pick(w.place) : String(num()),
    ).replace(/-/g, ' ');
  let title = '';
  for (let k = 0; k < 12; k++) {
    const pats = opts.album && rng.chance(0.6) ? w.album_patterns : w.song_patterns;
    title = fill(rng.pick(pats)).slice(0, 40);
    if (!opts.taken?.has(title.toLowerCase())) break;
  }
  return title;
}

/** Judul yang sudah dipakai rilisan mana pun (huruf kecil). */
export function takenTitles(state: GameState): Set<string> {
  return new Set(Object.values(state.releases).map((r) => r.title.toLowerCase()));
}

export function trackCount(state: GameState, f: ReleaseFormat, seed: string): number {
  const [lo, hi] = balance.comeback.format[f].tracks as [number, number];
  return rngFor(state, state.week, seed).int(lo, hi);
}

/** Single pre-release: digital single dari lagu B-side; skor dari demo, vokal anggota & buzz. Menaikkan hype album utama. */
function releasePreSingle(state: GameState, p: Production): Release | null {
  const g = state.groups[p.group_id];
  const a = player(state);
  if (!g || a.money < PRE_RELEASE_COST) return null;
  addMoney(state, a.id, -PRE_RELEASE_COST, 'production');
  p.spent += PRE_RELEASE_COST;
  const rng = rngFor(state, state.week, `pre|${p.id}`);
  const ms = members(state, g);
  const vocal = avg(ms.map((m) => (m.stats.vocal + m.stats.stage) / 2));
  const q = p.demo?.quality ?? 55;
  const total = clamp(Math.round(q * 0.45 + vocal * 0.3 + g.buzz * 0.15 + rng.int(0, 10)), 10, 98);
  const score: ComebackScore = { song: q, perform: Math.round(vocal), visual: 50, trend: 50, fandom: 50, buzz: Math.round(g.buzz), competition: 0, total, grade: gradeOf(total), notes: [] };
  const rel = createRelease(state, g, {
    title: p.pre_title || randomTitle(rng, { taken: takenTitles(state) }), format: 'digital_single', concept: p.concept ?? g.identity_concept, theme: p.theme ?? availableThemes(state)[0] ?? 'love',
    genre: p.demo?.genre ?? 'Dance-pop', score, versions: 1, focus: 'chart',
  });
  rel.market = p.market ?? 'KR';
  rel.pre_release_of = p.id;
  p.pre_release_id = rel.id;
  g.buzz = clamp(g.buzz + 8, 0, 100);
  addLog(state, 'log.preRelease', { group: g.name, title: rel.title, main: p.title });
  return rel;
}

function releaseProduction(state: GameState, p: Production): Release {
  const g = state.groups[p.group_id]!;
  const input: ScoreInput = {
    demo: p.demo!,
    concept: p.concept!,
    theme: p.theme!,
    lines: p.line_distribution ?? defaultLines(state, g),
    difficulty: p.choreo_difficulty ?? 2,
    styling: stylingScore(state, g, p.concept!, p.styling?.stylist_tier ?? 0, p.styling?.outfit_id, p.styling?.outfits),
    ...(p.styling?.look !== undefined && { look: { style: p.styling.look, bonus: lookBonus(state, g, p.concept!, p.styling.look, lookOf(p.styling.outfits)) } }),
    mvTier: p.mv?.tier ?? 1,
    prerelease: p.prerelease ?? {},
    choreographer: p.choreographer,
    director: p.mv?.director,
    mvSet: p.mv?.location,
  };
  const comp = competitionPenalty(state, state.week, g.id);
  const score = computeScore(state, g, input, comp);
  // pre-release yang sukses menaikkan hype album utama
  const pre = p.pre_release_id ? state.releases[p.pre_release_id] : undefined;
  if (pre) {
    const bonus = Math.min(6, 1 + pre.score.total / 25 + Math.log10(1 + pre.streams_total / 100_000));
    score.buzz = Math.min(100, score.buzz + 8);
    score.total = Math.round(Math.min(100, score.total + bonus) * 10) / 10;
    score.grade = gradeOf(score.total);
  }
  // featuring: bonus skor + paparan ke fans artis tamu
  if (p.feat) {
    const bonus = Math.min(8, 1 + Math.log10(1 + p.feat.pop / 10_000) * 2.5);
    score.total = Math.round(Math.min(100, score.total + bonus) * 10) / 10;
    score.grade = gradeOf(score.total);
    g.fans.general += Math.round(p.feat.pop * 0.3);
  }
  if (p.tune) {
    score.total = Math.round(Math.min(100, score.total + tuneBonus(p.tune, input.demo.genre)) * 10) / 10;
    score.grade = gradeOf(score.total);
  }
  if (g.era) {
    score.total = Math.round(Math.min(100, score.total + eraBonus(state, g, input.concept)) * 10) / 10;
    score.grade = gradeOf(score.total);
  }
  const rel = createRelease(state, g, {
    title: p.title,
    format: p.format,
    concept: input.concept,
    theme: input.theme,
    genre: input.demo.genre,
    score,
    versions: p.styling?.versions ?? 1,
    focus: p.focus,
    era: g.era,
    box: g.box,
  });
  if (p.tune) rel.tune = p.tune;
  if (p.feat) rel.feat = { idol_id: p.feat.idol_id, pop: p.feat.pop };
  // lagu ciptaan idol sendiri → dihitung untuk award produser/penulis lagu
  const maker = p.demo?.member_id ? state.idols[p.demo.member_id] : undefined;
  if (maker) {
    rel.producer_id = maker.id;
    addWork(maker, 'produce', 2);
    addWork(maker, 'lyrics');
  }
  const choreoIdol = p.choreographer?.startsWith('idol:') ? state.idols[p.choreographer.slice(5)] : undefined;
  if (choreoIdol) addWork(choreoIdol, 'choreo');
  if (p.feat && state.idols[p.feat.idol_id]) addWork(state.idols[p.feat.idol_id]!, 'collab');
  // debut Jepang: rilisan format Jepang pertama grup → lonjakan fans Jepang
  const market: ReleaseMarket = p.format === 'japanese' ? 'JP' : p.market ?? 'KR';
  rel.market = market;
  if (g.debut_week === state.week) g.debut_market = market;
  // debut Jepang / global: rilisan pertama di pasar itu → lonjakan fans di sana (berlaku juga untuk debut pertama grup)
  if (market === 'JP' && !g.jp_debut_week) {
    g.jp_debut_week = state.week;
    const boost = Math.round(5_000 + g.fans.core * 0.15 + score.total * 300);
    addFans(g.fans, 'casual', boost, 'JP');
    addFans(g.fans, 'core', Math.round(boost * 0.25), 'JP');
    g.buzz = clamp(g.buzz + 10, 0, 100);
    addLog(state, 'log.jpDebut', { group: g.name, title: p.title });
  }
  if (market === 'GLOBAL' && !g.global_debut_week) {
    g.global_debut_week = state.week;
    const boost = Math.round(8_000 + g.fans.core * 0.2 + score.total * 400);
    for (const [m, w] of [['US', 0.45], ['EU', 0.3], ['SEA', 0.15], ['JP', 0.1]] as const) {
      addFans(g.fans, 'casual', Math.round(boost * w), m);
      addFans(g.fans, 'core', Math.round(boost * w * 0.2), m);
    }
    g.buzz = clamp(g.buzz + 12, 0, 100);
    addLog(state, 'log.globalDebut', { group: g.name, title: p.title });
  } else if (market === 'GLOBAL') for (const m of ['US', 'EU'] as const) addFans(g.fans, 'casual', Math.round(2_000 + score.total * 80), m);
  // outfit hasil styling menjadi outfit panggung anggota selama promosi
  for (const [mid, oid] of Object.entries(p.styling?.outfits ?? {})) {
    const m = state.idols[mid];
    if (m) { m.style_slots = { ...m.style_slots, stage: oid }; m.custom_stage = false; }
  }
  // member tanpa pilihan kostum toko tampil dengan racikan ateliernya
  if (p.styling?.look !== undefined) for (const m of members(state, g)) if (m.custom_outfit && !p.styling.outfits?.[m.id]) m.custom_stage = true;
  if (p.demo?.cheap) {
    const rng = rngFor(state, state.week, `plag|${rel.id}`);
    if (trendMatch(state, input.concept, input.demo.genre) > 0.3 && rng.chance(0.25)) rel.plagiarism = true;
    else if (rng.chance(0.06)) rel.plagiarism = true;
  }
  // relasi: anggota dengan line jauh di bawah rata-rata kecewa
  const lines = input.lines;
  const mean = 100 / Math.max(1, g.member_ids.length);
  for (const m of members(state, g)) {
    const l = lines[m.id] ?? 0;
    if (l < mean - 10) {
      m.condition.mood -= 8;
      m.loyalty -= 3;
      if (m.traits.includes('ambitious') && !(g.positions[m.id] ?? []).includes('center')) m.condition.stress += 6;
    }
  }
  return rel;
}

export interface ReleaseInput {
  era?: import('./brand').Era;
  box?: import('./brand').AlbumBox;
  title: string;
  format: ReleaseFormat;
  concept: Concept;
  theme: string;
  genre: Genre;
  score: ComebackScore;
  versions: number;
  focus?: ReleaseFocus;
}

/** Buat rilis (pemain atau NPC) + penjualan minggu pertama (SPEC §9.1). */
export function createRelease(state: GameState, g: Group, r: ReleaseInput): Release {
  const id = uid(state, 'r');
  const rng = rngFor(state, state.week, `rel|${id}`);
  const physical = r.format === 'digital_single' || r.format === 'ost' ? 0 : 1;
  const versionsFactor = 1 + 0.15 * (r.versions - 1);
  const ag = state.agencies[g.agency_id]!;
  // paparan rilis: MV, teaser, artikel → publik umum; debut membawa fans awal (SPEC §7)
  const q = r.score.total / 50;
  g.fans.general += Math.round((25_000 + ag.reputation * 1_500) * q * q);
  if (g.status === 'predebut') {
    addFans(g.fans, 'casual', Math.round(20_000 * q * (1 + ag.reputation / 50)));
    addFans(g.fans, 'core', Math.round(6_000 * q * (1 + ag.reputation / 50)));
  }
  const buyers = g.fans.core * 0.9 + g.fans.casual * 0.04;
  const fm = focusMult(r.focus);
  const firstWeek = Math.round(physical * buyers * versionsFactor * (0.6 + r.score.total / 250) * rng.range(0.9, 1.1) * fm.sales * boxPull(r.box));
  const rel: Release = {
    id,
    group_id: g.id,
    agency_id: g.agency_id,
    title: r.title,
    format: r.format,
    tracks: trackCount(state, r.format, `tracks|${id}`),
    concept: r.concept,
    theme: r.theme,
    genre: r.genre,
    release_week: state.week,
    score: r.score,
    decay: r.score.total >= 75 ? balance.chart.decay_good : balance.chart.decay,
    streams_total: 0,
    physical_total: firstWeek,
    first_week_sales: firstWeek,
    // pre-order: sebagian besar penjualan minggu pertama sudah dipesan sebelum rilis; digital = pre-save
    preorders: physical ? Math.round(firstWeek * rng.range(0.62, 0.8)) : Math.round((g.fans.core * 0.5 + g.fans.casual * 0.05) * (0.6 + r.score.total / 250)),
    weekly_streams: [],
    weekly_sales: [firstWeek],
    peak: {},
    mv_views: 0,
    wins: 0,
    show_wins: {},
    revenue: 0,
    cover_seed: rng.int(0, 1e9),
    ...(r.focus && r.focus !== 'balanced' ? { focus: r.focus } : {}),
    ...(r.era ? { era: r.era } : {}),
    ...(r.box && firstWeek > 0 ? { box: r.box } : {}),
  };
  state.releases[id] = rel;
  g.release_ids.push(id);
  g.last_release_week = state.week;
  if (g.status === 'predebut') {
    g.status = 'active';
    g.debut_week = state.week;
    g.rookie_year = Math.floor((state.week - 1) / 48) + 1;
    for (const m of members(state, g)) {
      m.status = 'active';
      if (m.contract?.type === 'trainee') m.contract = { ...m.contract, type: 'standard', start_week: state.week, agency_share: balance.contract.agency_share, salary: balance.economy.idol_salary_per_month };
    }
    addLog(state, 'log.debut', { group: g.name, title: r.title });
  }
  const sales = firstWeek * albumNet(rel);
  if (sales > 0) {
    addMoney(state, g.agency_id, sales, 'album');
    rel.revenue += sales;
    payDebt(state, g, sales);
  }
  return rel;
}

/** Penghasilan setelah debut melunasi utang trainee dulu (SPEC §6.1, §14.4). */
export function payDebt(state: GameState, g: Group, revenue: number): void {
  const ms = members(state, g);
  if (!ms.length) return;
  const share = (revenue * 0.3) / ms.length; // porsi artis
  for (const m of ms) if (m.contract && m.contract.debt > 0) m.contract.debt = Math.max(0, m.contract.debt - share);
}
