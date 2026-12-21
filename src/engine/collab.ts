// Kolaborasi (SPEC §12): proposal → terima/counter/tolak → produksi → hasil.
// Jenis kolab ada di data/collabs.json; partner bisa grup, solo (satu idol), atau artis luar negeri fiktif.
import { addLog, addMoney, balance, clamp, player, rngFor, uid } from './core';
import { collabDefs, jpArtists, overseasArtists } from '@/data/catalog';
import type { OverseasArtist } from '@/data/schemas';
import type { CollabDef } from '@/data/schemas';
import { addFans, emptyFans } from './fans';
import { addWork, generateIdol, groupFans, groupReputation } from './idol';
import { achieve, gainExp, hasUnlock } from './levels';
import { trendMatch } from './market';
import { GameError } from './recruit';
import { rewardOutfit } from './style';
import { isFocusGroup } from './focus';
import { CONCEPTS, GENRES, RELEASE_FOCUS, type Collab, type CollabOffer, type CollabProd, type CollabType, type ComebackScore, type GameState, type Genre, type Group, type ID, type Idol, type Market, type Release, type WeekReport } from './types';
import { post } from './fandom';
import { availableThemes, createRelease, gradeOf, randomTitle, takenTitles } from './comeback';
import { autoPositions, members } from './group';

/** Info jenis kolab (dari data). */
export function collabInfo(type: CollabType): CollabDef {
  const d = collabDefs().find((x) => x.id === type);
  if (!d) throw new GameError('err.invalid');
  return d;
}
export const COLLAB_TYPES = (): CollabDef[] => [...collabDefs()].sort((a, b) => a.cost - b.cost);

/** Biaya tambahan opsi produksi lagu kolab. */
export const MV_TIER_COST = [0, 20_000_000, 60_000_000, 150_000_000];
export function prodCost(prod?: CollabProd): number {
  if (!prod) return 0;
  return (MV_TIER_COST[prod.mv] ?? 0) + (prod.format === 'single' ? 30_000_000 : 0);
}
export function collabCost(type: CollabType, split: number, prod?: CollabProd): number {
  const info = collabInfo(type);
  return Math.round((info.cost + (info.song ? prodCost(prod) : 0)) * split);
}

// ---------- artis luar negeri ----------
export function overseasAgency(state: GameState) {
  let a = Object.values(state.agencies).find((x) => x.tier === 'overseas');
  if (!a) {
    const base = Object.values(state.agencies).find((x) => !x.is_player)!;
    a = { ...base, id: uid(state, 'a'), name: 'Global Partners', tier: 'overseas', money: 1e12, reputation: 70, relation: 20, trainee_target: 0, bankrupt: false, negative_weeks: 0, loans: [] };
    state.agencies[a.id] = a;
  }
  return a;
}

/** Semua artis non-Korea fiktif: global (AS/Eropa/Asia) + Jepang. */
export const foreignArtists = (): OverseasArtist[] => [...overseasArtists(), ...jpArtists()];

/** Agensi penampung artis Jepang (tier 'jp'). */
export function jpAgency(state: GameState) {
  let a = Object.values(state.agencies).find((x) => x.tier === 'jp');
  if (!a) {
    const base = Object.values(state.agencies).find((x) => !x.is_player)!;
    a = { ...base, id: uid(state, 'a'), name: 'Sakura Records', tier: 'jp', money: 1e12, reputation: 75, relation: 10, trainee_target: 0, bankrupt: false, negative_weeks: 0, loans: [] };
    state.agencies[a.id] = a;
  }
  return a;
}

/** Sebaran fans artis per negara: pasar asal dominan, sedikit di Korea. */
function spreadFans(fans: ReturnType<typeof emptyFans>, art: OverseasArtist): void {
  const m = art.market as Market;
  const w: Partial<Record<Market, number>> = m === 'JP' ? { JP: 1, SEA: 0.12, CN: 0.06, US: 0.05, KR: 0.04 }
    : m === 'US' ? { US: 1, EU: 0.45, SEA: 0.2, JP: 0.12, CN: 0.06, KR: 0.04 }
    : m === 'EU' ? { EU: 1, US: 0.4, SEA: 0.12, JP: 0.08, KR: 0.03 }
    : m === 'CN' ? { CN: 1, SEA: 0.3, US: 0.06, KR: 0.04 }
    : { SEA: 1, US: 0.1, JP: 0.06, KR: 0.04 };
  for (const [k, v] of Object.entries(w)) fans.by_country[k as Market] = Math.round(art.fans * (v ?? 0));
}

/** Wujudkan artis non-Korea sebagai grup/solo aktif (merilis lagu di pasarnya, ikut chart & award). */
export function ensureOverseasGroup(state: GameState, artistId: string): Group {
  const found = Object.values(state.groups).find((g) => g.overseas_id === artistId);
  if (found) return found;
  const art = foreignArtists().find((x) => x.id === artistId);
  if (!art) throw new GameError('err.notFound');
  const ag = art.market === 'JP' ? jpAgency(state) : overseasAgency(state);
  const rng = rngFor(state, 0, `overseas|${artistId}`);
  const size = art.kind === 'solo' ? 1 : rng.int(3, 6);
  const ids: ID[] = [];
  for (let k = 0; k < size; k++) {
    const i = generateIdol(state, rng, { agencyId: ag.id, quality: 0.8, status: 'active', gender: art.gender, nationality: art.market, ageRange: [19, 27] });
    if (size === 1) i.stage_name = art.name;
    for (const s of ['vocal', 'dance', 'stage', 'charisma', 'visual'] as const) i.stats[s] = Math.min(i.potential[s], i.stats[s] + 25);
    i.personal_fame = Math.round(art.fans * (size === 1 ? 0.3 : 0.08));
    state.idols[i.id] = i;
    ids.push(i.id);
  }
  const fans = emptyFans();
  fans.core = Math.round(art.fans * 0.08);
  fans.casual = Math.round(art.fans * 0.3);
  fans.general = art.fans;
  spreadFans(fans, art);
  const g: Group = {
    id: uid(state, 'g'), agency_id: ag.id, name: art.name, type: art.kind === 'solo' ? 'solo' : 'group', member_ids: ids, fandom_name: `${art.name.split(' ')[0]} fans`,
    official_colors: [art.market === 'JP' ? '#FF6FA8' : '#9BE7FF'], identity_concept: art.market === 'JP' ? 'Cute' : 'Classic', logo_style: rng.int(0, 13), lightstick: 'star',
    debut_week: -rng.int(48, 48 * 6), status: 'active', fans, buzz: 50, trophies: 0,
    release_ids: [], positions: {}, relations: {}, last_release_week: -rng.int(2, 20), rival_ids: [], contract_end_week: null, year_points: 0, rookie_year: null, overseas_id: art.id,
  };
  for (const id of ids) state.idols[id]!.group_ids.push(g.id);
  state.groups[g.id] = g;
  autoPositions(state, g);
  // lagu katalog terbaru agar langsung tampil di chart wilayahnya
  const total = clamp(Math.round(rng.range(62, 88)), 0, 100);
  const score: ComebackScore = { song: total, perform: total, visual: total, trend: 60, fandom: 70, buzz: 50, competition: 0, total, grade: gradeOf(total), notes: [] };
  const genre = (GENRES as readonly string[]).includes(art.genre) ? (art.genre as Genre) : 'Dance-pop';
  const rel = createRelease(state, g, { title: randomTitle(rng, { taken: takenTitles(state) }), format: 'digital_single', concept: g.identity_concept, theme: availableThemes(state)[0] ?? 'love', genre, score, versions: 1 });
  rel.market = art.market === 'JP' ? 'JP' : 'GLOBAL';
  rel.release_week = state.week - rng.int(0, 5);
  g.last_release_week = rel.release_week;
  return g;
}

/** Pastikan semua artis Jepang & global ada dan aktif (juga untuk save lama: artis hiatus diaktifkan). */
export function ensureRegionalArtists(state: GameState): void {
  if (state.regional_v1) return;
  for (const art of foreignArtists()) {
    const g = ensureOverseasGroup(state, art.id);
    if (g.status === 'hiatus') {
      g.status = 'active';
      spreadFans(g.fans, art);
      for (const id of g.member_ids) if (state.idols[id]?.status === 'hiatus') state.idols[id]!.status = 'active';
    }
  }
  state.regional_v1 = true;
}

/** Rumus penerimaan NPC (SPEC §12). */
export function acceptScore(state: GameState, myGroup: ID, theirGroup: ID, profitSplit: number): number {
  const mine = state.groups[myGroup]!;
  const theirs = state.groups[theirGroup]!;
  const ag = state.agencies[theirs.agency_id]!;
  const conceptFit = mine.identity_concept === theirs.identity_concept ? 1 : 0.4;
  const theirGainRatio = (1 - profitSplit) / 0.5; // 50:50 = 1
  const fameRatio = groupFans(theirs) / Math.max(1, groupFans(mine));
  const busy = state.npc_plans.some((p) => p.group_id === theirGroup && Math.abs(p.week - state.week) <= 3) ? 1 : 0;
  // reputasi grup kita (ikut terangkat reputasi agensi) membuat tawaran lebih dipertimbangkan
  return 40 + 0.3 * ag.relation + 25 * conceptFit + 20 * (theirGainRatio - 1) - Math.min(60, 30 * Math.max(0, fameRatio - 2)) - 20 * busy + 0.25 * (groupReputation(state, mine) - 40);
}

/** Peluang artis luar negeri menerima (tanpa skor relasi agensi; condong ke popularitas global kita). */
export function overseasAcceptScore(state: GameState, myGroup: ID, artistId: string, profitSplit: number): number {
  const mine = state.groups[myGroup]!;
  const art = foreignArtists().find((x) => x.id === artistId);
  if (!art) return 0;
  const global = Object.entries(mine.fans.by_country).filter(([m]) => m !== 'KR').reduce((n, [, v]) => n + (v ?? 0), 0);
  // fans artis = audiens umum; ditimbang ±¼ agar sebanding dengan groupFans
  const fameRatio = (art.fans * 0.25) / Math.max(1, groupFans(mine) + global * 0.5);
  return 55 + 20 * ((1 - profitSplit) / 0.5 - 1) - Math.min(60, 22 * Math.max(0, fameRatio - 1.5)) + Math.min(15, mine.trophies);
}

export interface CollabInput {
  type: CollabType;
  my_group: ID;
  my_idol?: ID;
  their_group?: ID;
  their_idol?: ID;
  overseas_id?: string;
  profit_split: number;
  prod?: CollabProd;
}

export const busyGroup = (state: GameState, gid: ID) => Object.values(state.collabs).some((c) => c.group_ids.includes(gid) && (c.status === 'in_production' || c.status === 'proposed' || c.status === 'countered'));

function checkProd(prod?: CollabProd): CollabProd | undefined {
  if (!prod) return undefined;
  if (!GENRES.includes(prod.genre) || !CONCEPTS.includes(prod.concept) || !RELEASE_FOCUS.includes(prod.focus)) throw new GameError('err.invalid');
  return { ...prod, mv: clamp(Math.round(prod.mv), 0, 3) };
}

export function proposeCollab(state: GameState, input: CollabInput): Collab {
  const info = collabInfo(input.type);
  if (!hasUnlock(state, info.unlock)) throw new GameError('err.locked', { feature: info.unlock });
  if (input.overseas_id && !hasUnlock(state, 'collab_overseas')) throw new GameError('err.locked', { feature: 'collab_overseas' });
  if (info.overseas && !input.overseas_id) throw new GameError('err.needOverseas');
  const mine = state.groups[input.my_group];
  if (!mine || mine.agency_id !== state.player_agency_id || mine.status !== 'active') throw new GameError('err.notActive');
  if (!isFocusGroup(state, mine.id)) throw new GameError('err.notFocus', { max: 2 });
  const theirs = input.overseas_id ? ensureOverseasGroup(state, input.overseas_id) : input.their_group ? state.groups[input.their_group] : undefined;
  if (!theirs || theirs.id === mine.id) throw new GameError('err.invalid');
  const internal = theirs.agency_id === state.player_agency_id;
  if (!theirs.overseas_id && theirs.status !== 'active') throw new GameError('err.notActive');
  if ((input.my_idol || input.their_idol) && !info.solo) throw new GameError('err.collabNoSolo');
  if (input.my_idol && !mine.member_ids.includes(input.my_idol)) throw new GameError('err.invalid');
  if (input.their_idol && !theirs.member_ids.includes(input.their_idol)) throw new GameError('err.invalid');
  if (busyGroup(state, mine.id)) throw new GameError('err.busy');
  const split = clamp(input.profit_split, 0.1, 0.9);
  // kolab internal (sesama agensi kita): selalu diterima, biaya & keuntungan 100% milik kita
  const score = internal ? 100 : theirs.overseas_id ? overseasAcceptScore(state, mine.id, theirs.overseas_id, split) : acceptScore(state, mine.id, theirs.id, split);
  const c: Collab = {
    id: uid(state, 'c'),
    type: input.type,
    proposer_agency: state.player_agency_id,
    partner_agency: theirs.agency_id,
    group_ids: [mine.id, theirs.id],
    sides: [{ group_id: mine.id, idol_id: input.my_idol }, { group_id: theirs.id, idol_id: theirs.overseas_id && theirs.member_ids.length === 1 ? theirs.member_ids[0] : input.their_idol }],
    profit_split: internal ? 1 : split,
    cost_split: internal ? 1 : split,
    status: 'proposed',
    week: state.week,
    prod: info.song ? checkProd(input.prod) : undefined,
  };
  if (score >= balance.collab.accept) startCollab(state, c);
  else if (score >= balance.collab.counter) {
    c.status = 'countered';
    c.counter = { profit_split: clamp(split - (balance.collab.accept - score) / 100, 0.1, 0.9) };
  } else c.status = 'rejected';
  state.collabs[c.id] = c;
  addLog(state, 'log.collab', { status: c.status, group: theirs.name, type: input.type });
  return c;
}

function startCollab(state: GameState, c: Collab): void {
  const info = collabInfo(c.type);
  const cost = collabCost(c.type, c.cost_split, c.prod);
  if (player(state).money < cost) throw new GameError('err.money');
  addMoney(state, state.player_agency_id, -cost, 'collab');
  c.status = 'in_production';
  c.ready_week = state.week + info.weeks;
}

export function answerCounter(state: GameState, collabId: ID, accept: boolean): void {
  const c = state.collabs[collabId];
  if (!c || c.status !== 'countered' || !c.counter) throw new GameError('err.notFound');
  if (!accept) {
    c.status = 'rejected';
    return;
  }
  c.profit_split = c.counter.profit_split;
  c.cost_split = c.counter.profit_split;
  startCollab(state, c);
}

// ---------- tawaran kolab dari NPC ----------
/** Tiap minggu ada peluang grup/idol NPC atau artis luar negeri mengajak grup fokus kita berkolaborasi. */
export function rollCollabOffers(state: GameState, report: WeekReport): void {
  state.collab_offers = (state.collab_offers ?? []).filter((o) => o.expires > state.week);
  if (state.collab_offers.length >= 3) return;
  const rng = rngFor(state, state.week, 'collab-offer');
  if (!rng.chance(balance.collab.offer_weekly)) return;
  const mine = Object.values(state.groups).filter((g) => g.agency_id === state.player_agency_id && g.status === 'active' && (isFocusGroup(state, g.id) || (!!g.manager_id && state.week >= (g.manager_wait?.collab ?? 0))) && !busyGroup(state, g.id));
  if (!mine.length) return;
  const types = collabDefs().filter((d) => hasUnlock(state, d.unlock));
  if (!types.length) return;
  const my = rng.pick(mine);
  const overseas = hasUnlock(state, 'collab_overseas') && rng.chance(0.25);
  let their: Group | undefined;
  if (overseas) their = ensureOverseasGroup(state, rng.pick(overseasArtists()).id);
  else {
    // NPC sebanding (± popularitas) lebih sering mengajak
    const pool = Object.values(state.groups).filter((g) => g.status === 'active' && g.agency_id !== state.player_agency_id && !g.overseas_id && state.agencies[g.agency_id]?.tier !== 'overseas' && g.type !== 'project');
    pool.sort((a, b) => Math.abs(groupFans(a) - groupFans(my)) - Math.abs(groupFans(b) - groupFans(my)));
    their = pool.length ? rng.pick(pool.slice(0, 10)) : undefined;
  }
  if (!their) return;
  const okTypes = types.filter((d) => (overseas ? true : !d.overseas));
  const def = rng.pick(okTypes);
  const solo = def.solo && rng.chance(0.4);
  const offer: CollabOffer = {
    id: uid(state, 'co'), type: def.id, their_group: their.id, my_group: my.id,
    their_idol: solo || their.member_ids.length === 1 ? rng.pick(their.member_ids) : undefined,
    my_idol: solo && my.member_ids.length > 1 && rng.chance(0.5) ? rng.pick(my.member_ids) : undefined,
    profit_split: Math.round(rng.range(0.4, 0.65) * 20) / 20,
    expires: state.week + 3,
  };
  state.collab_offers.push(offer);
  report.lines.push({ key: 'rep.collabOffer', vars: { group: their.name, type: def.id } });
}

/** Terima tawaran kolab NPC: biaya dibagi sesuai porsi keuntungan; produksi langsung jalan. */
export function acceptCollabOffer(state: GameState, offerId: ID, prod?: CollabProd): Collab {
  const o = (state.collab_offers ?? []).find((x) => x.id === offerId);
  if (!o) throw new GameError('err.notFound');
  const mine = state.groups[o.my_group];
  const theirs = state.groups[o.their_group];
  if (!mine || !theirs || mine.status !== 'active') throw new GameError('err.notActive');
  if (busyGroup(state, mine.id)) throw new GameError('err.busy');
  const info = collabInfo(o.type);
  const c: Collab = {
    id: uid(state, 'c'), type: o.type, proposer_agency: theirs.agency_id, partner_agency: theirs.agency_id, group_ids: [mine.id, theirs.id],
    sides: [{ group_id: mine.id, idol_id: o.my_idol }, { group_id: theirs.id, idol_id: o.their_idol }],
    profit_split: o.profit_split, cost_split: o.profit_split * 0.6, status: 'proposed', week: state.week, from_npc: true,
    prod: info.song ? checkProd(prod ?? defaultProd(theirs)) : undefined,
  };
  startCollab(state, c);
  state.collabs[c.id] = c;
  state.collab_offers = (state.collab_offers ?? []).filter((x) => x.id !== offerId);
  addLog(state, 'log.collab', { status: c.status, group: theirs.name, type: o.type });
  return c;
}

export function declineCollabOffer(state: GameState, offerId: ID): void {
  state.collab_offers = (state.collab_offers ?? []).filter((x) => x.id !== offerId);
}

export function defaultProd(g: Group): CollabProd {
  const art = g.overseas_id ? foreignArtists().find((x) => x.id === g.overseas_id) : undefined;
  const genre = (art && GENRES.includes(art.genre as Genre) ? art.genre : 'Dance-pop') as Genre;
  return { genre, concept: g.identity_concept, format: 'digital_single', mv: 1, focus: 'balanced', lang: art ? (art.market === 'JP' ? 'ja' : 'en') : 'ko' };
}

/** Penampil satu sisi kolab: idol solo bila ada, atau anggota grup. */
function sidePerformers(state: GameState, side: { group_id: ID; idol_id?: ID }): Idol[] {
  if (side.idol_id && state.idols[side.idol_id]) return [state.idols[side.idol_id]!];
  const g = state.groups[side.group_id];
  return g ? members(state, g) : [];
}

export function collabSides(c: Collab): { group_id: ID; idol_id?: ID }[] {
  return c.sides ?? c.group_ids.map((group_id) => ({ group_id }));
}

/** Nama satu sisi kolab (idol solo atau grup). */
export function sideName(state: GameState, side: { group_id: ID; idol_id?: ID }): string {
  return (side.idol_id && state.idols[side.idol_id]?.stage_name) || state.groups[side.group_id]?.name || '?';
}

/** Selesaikan kolab yang siap minggu ini. */
export function progressCollabs(state: GameState, report: WeekReport): void {
  for (const c of Object.values(state.collabs)) {
    if (c.status !== 'in_production' || (c.ready_week ?? 0) > state.week) continue;
    const [a, b] = c.group_ids.map((id) => state.groups[id]!);
    if (!a || !b) continue;
    const info = collabInfo(c.type);
    const rng = rngFor(state, state.week, `collab|${c.id}`);
    const sides = collabSides(c);
    const soloMult = sides.some((x) => x.idol_id) ? 0.8 : 1;
    const small = groupFans(a) <= groupFans(b) ? a : b;
    const big = small === a ? b : a;
    const transfer = Math.round(balance.collab.fan_transfer * Math.min(groupFans(a), groupFans(b)) * info.fans * soloMult);
    addFans(small.fans, 'casual', transfer);
    addFans(big.fans, 'casual', transfer * 0.3);
    for (const g of [a, b]) {
      g.buzz = clamp(g.buzz + info.buzz, 0, 100);
      g.fans.general += transfer * 3;
    }
    // artis luar negeri: fans di pasar mereka ikut mengenal grup kita
    const art = b.overseas_id ? foreignArtists().find((x) => x.id === b.overseas_id) : undefined;
    if (art) a.fans.by_country[art.market as Market] = (a.fans.by_country[art.market as Market] ?? 0) + Math.round(transfer * 1.5);
    for (const sd of sides) if (sd.idol_id && state.idols[sd.idol_id]) state.idols[sd.idol_id]!.personal_fame += Math.round(transfer * 0.2);
    // karya kolab untuk award (semua penampil dari pihak pemain)
    for (const sd of sides) for (const m of sidePerformers(state, sd)) if (m.agency_id === state.player_agency_id) { addWork(m, 'collab'); if (art) addWork(m, 'global'); }
    const revenue = Math.round((groupFans(a) + groupFans(b)) * 40 * info.fans * c.profit_split * soloMult);
    addMoney(state, state.player_agency_id, revenue, 'collab');
    const partner = state.agencies[c.partner_agency];
    if (partner) partner.relation = clamp(partner.relation + 15, -100, 100);
    const fanWar = rng.chance(balance.collab.fan_war * (info.song ? 1 : 0.3));
    if (fanWar) {
      a.fans.mood -= 8;
      b.fans.mood -= 8;
    }
    c.result = { fans_gain: transfer, buzz: info.buzz, revenue, fan_war: fanWar };
    c.status = 'released';
    // kolab lagu dirilis sebagai lagu sungguhan → masuk chart & pop-up hasil rilis
    const mine = [a, b].find((g) => g.agency_id === state.player_agency_id);
    if (mine && info.song) {
      const prod = c.prod ?? defaultProd(b);
      const ms = sides.flatMap((sd) => sidePerformers(state, sd));
      const avgOf = (f: (i: Idol) => number) => (ms.length ? ms.reduce((n, i) => n + f(i), 0) / ms.length : 50);
      const fitBonus = art && art.genre === prod.genre ? 5 : 0;
      const song = clamp(Math.round(rng.range(55, 85) + fitBonus), 0, 100);
      const perform = clamp(Math.round(avgOf((i) => (i.stats.vocal + i.stats.dance + i.stats.stage) / 3) + 8), 0, 100);
      const visual = clamp(Math.round(avgOf((i) => (i.stats.visual + i.stats.charisma) / 2) + prod.mv * 4), 0, 100);
      const market: Market = prod.lang === 'ja' ? 'JP' : prod.lang === 'en' ? 'US' : 'KR';
      const trend = clamp(Math.round(55 + trendMatch(state, prod.concept, prod.genre, market) * 30), 0, 100);
      const fandom = clamp(Math.round(100 * (1 - Math.exp(-(a.fans.core + b.fans.core) / 60_000))), 0, 100);
      const buzz = clamp(Math.round((a.buzz + b.buzz) / 2), 0, 100);
      const total = Math.round(song * 0.3 + perform * 0.25 + visual * 0.15 + trend * 0.1 + fandom * 0.12 + buzz * 0.08);
      const score: ComebackScore = { song, perform, visual, trend, fandom, buzz, competition: 0, total, grade: gradeOf(total), notes: [] };
      const rel = createRelease(state, mine, {
        title: randomTitle(rng, { taken: takenTitles(state) }), format: prod.format, concept: prod.concept, theme: availableThemes(state)[0] ?? 'love',
        genre: prod.genre, score, versions: 1, focus: prod.focus,
      });
      rel.collab_id = c.id;
      rel.partner_group_ids = [a, b].filter((x) => x.id !== mine.id).map((x) => x.id);
      const sideIdols = sides.map((sd) => sd.idol_id).filter((x): x is ID => !!x);
      if (sideIdols.length) rel.side_idols = sideIdols;
      // bahasa lagu: lagu Inggris/Jepang menambah pendengar di pasar itu
      if (market !== 'KR') mine.fans.by_country[market] = (mine.fans.by_country[market] ?? 0) + Math.round(transfer * 0.8);
      c.release_id = rel.id;
    }
    gainExp(state, 35, report);
    achieve(state, 'first_collab', report);
    if (info.song || c.type === 'unit') rewardOutfit(state, 'collab', report);
    if (art || info.overseas) {
      achieve(state, 'global_entry', report);
      if (!state.unlocked_themes.includes('space')) state.unlocked_themes.push('space');
      const me = state.groups[c.group_ids[0]!]!;
      me.fans.by_country.US += transfer * 0.5;
      me.fans.by_country.EU += transfer * 0.3;
    }
    report.lines.push({ key: 'rep.collabDone', vars: { a: sideName(state, sides[0]!), b: sideName(state, sides[1]!), type: c.type, fans: transfer } });
  }
}

/** Semua grup yang tampil di sebuah rilis: grup utama + partner kolaborasi. */
export function releaseGroups(state: GameState, r: Release): Group[] {
  return [r.group_id, ...(r.partner_group_ids ?? [])].map((id) => state.groups[id]).filter((g): g is Group => !!g);
}

/** Nama artis rilis, mis. "AURORA × NOVA". */
export function releaseArtist(state: GameState, r: Release): string {
  // sisi solo: pakai nama idol (mis. "JIWOO × Luna Rey")
  const solo = (g: Group) => (r.side_idols ?? []).map((id) => state.idols[id]).find((i) => i && g.member_ids.includes(i.id));
  return releaseGroups(state, r).map((g) => solo(g)?.stage_name ?? g.name).join(' × ') || '?';
}

/** Penampil lagu: anggota semua grup yang ikut (kolab → campuran kedua grup). */
export function releasePerformers(state: GameState, r: Release, max = 6): Idol[] {
  const gs = releaseGroups(state, r);
  if (gs.length <= 1) return gs[0] ? members(state, gs[0]).slice(0, max) : [];
  const soloOf = (g: Group) => (r.side_idols ?? []).map((id) => state.idols[id]).find((i): i is Idol => !!i && g.member_ids.includes(i.id));
  if (r.side_idols?.length) return gs.flatMap((g) => { const so = soloOf(g); return so ? [so] : members(state, g).slice(0, Math.max(2, Math.floor((max - 1) / (gs.length - 1)))); }).slice(0, max);
  const per = Math.max(2, Math.floor(max / gs.length));
  return gs.flatMap((g) => members(state, g).slice(0, per)).slice(0, max);
}

/** Rilis yang sedang dipromosikan grup (≤ 4 minggu), bila ada. */
export function promotedRelease(state: GameState, g: Group): Release | undefined {
  const r = g.release_ids.length ? state.releases[g.release_ids[g.release_ids.length - 1]!] : undefined;
  return r && state.week - r.release_week < 4 && state.week >= r.release_week ? r : undefined;
}

/** Kolaborasi antar grup NPC: sesekali dua grup dari dunia industri merilis lagu bersama. */
export function npcCollabs(state: GameState, report: WeekReport): void {
  const rng = rngFor(state, state.week, 'npc-collab');
  if (!rng.chance(balance.collab.npc_weekly)) return;
  const pool = Object.values(state.groups).filter((g) => g.status === 'active' && g.agency_id !== state.player_agency_id && g.type !== 'project' && !g.overseas_id && !state.agencies[g.agency_id]?.bankrupt);
  if (pool.length < 2) return;
  const a = rng.pick(pool);
  const others = pool.filter((g) => g.id !== a.id && (g.agency_id !== a.agency_id || rng.chance(0.3)));
  if (!others.length) return;
  // partner condong ke grup dengan popularitas sebanding
  others.sort((x, y) => Math.abs(groupFans(x) - groupFans(a)) - Math.abs(groupFans(y) - groupFans(a)));
  const b = rng.pick(others.slice(0, 6));
  const ms = [...members(state, a), ...members(state, b)];
  const avgOf = (f: (i: Idol) => number) => (ms.length ? ms.reduce((n, i) => n + f(i), 0) / ms.length : 50);
  const song = clamp(Math.round(rng.range(50, 85)), 0, 100);
  const perform = clamp(Math.round(avgOf((i) => (i.stats.vocal + i.stats.dance + i.stats.stage) / 3) + 6), 0, 100);
  const visual = clamp(Math.round(avgOf((i) => (i.stats.visual + i.stats.charisma) / 2) + 5), 0, 100);
  const fandom = clamp(Math.round(100 * (1 - Math.exp(-(a.fans.core + b.fans.core) / 60_000))), 0, 100);
  const buzz = clamp(Math.round((a.buzz + b.buzz) / 2) + 10, 0, 100);
  const total = Math.round(song * 0.3 + perform * 0.25 + visual * 0.15 + 60 * 0.1 + fandom * 0.12 + buzz * 0.08);
  const score: ComebackScore = { song, perform, visual, trend: 60, fandom, buzz, competition: 0, total, grade: gradeOf(total), notes: [] };
  const rel = createRelease(state, a, {
    title: randomTitle(rng, { taken: takenTitles(state) }), format: 'digital_single', concept: a.identity_concept, theme: availableThemes(state)[0] ?? 'love',
    genre: rng.pick(GENRES), score, versions: 1,
  });
  rel.partner_group_ids = [b.id];
  // sebagian kolab NPC berupa duet solo (satu member dari tiap grup)
  if (rng.chance(0.35) && a.member_ids.length > 1 && b.member_ids.length > 1) rel.side_idols = [rng.pick(a.member_ids), rng.pick(b.member_ids)];
  for (const g of [a, b]) g.buzz = clamp(g.buzz + 12, 0, 100);
  post(state, { kind: 'news', key: 'feed.news.collabRelease', vars: { a: releaseArtist(state, rel).split(' × ')[0]!, b: releaseArtist(state, rel).split(' × ')[1] ?? b.name, title: rel.title }, group_id: a.id, likes: Math.round((a.fans.core + b.fans.core) * 0.05) + 200 });
  void report;
}
