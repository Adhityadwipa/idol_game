// Konser & tur, musim award, survival show (SPEC §9.5–9.6, Fase 11).
import { addLog, addMoney, avg, balance, calendar, clamp, player, rngFor, uid } from './core';
import { addFans } from './fans';
import { autoPositions, members } from './group';
import { generateIdol, groupFans, hasTrait, isAvailable, skillScore } from './idol';
import { achieve, gainExp, hasUnlock } from './levels';
import { emptyFans } from './fans';
import { GameError } from './recruit';
import { rewardOutfit } from './style';
import { post } from './fandom';
import { MARKETS, type AwardResult, type Concert, type GameState, type Group, type ID, type Market, type VenueId, type WeekReport } from './types';

// ---------- Konser ----------
type VenueCfg = { seats: number; cost: number; ticket: number; shows: number; level: number; markets: string[] };
export const VENUES = balance.venues as Record<VenueId, VenueCfg>;
export const VENUE_IDS = Object.keys(VENUES) as VenueId[];

/** Pengali harga tiket yang boleh dipilih pemain (0.6×–1.6× harga standar). */
export const TICKET_MULTS = [0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6] as const;

function concertDemand(state: GameState, g: Group, venue: VenueId, market: Market, ticketMult: number): number {
  const v = VENUES[venue];
  const marketFans = venue.includes('tour') ? v.markets.reduce((s, m) => s + (g.fans.by_country[m as Market] ?? 0), 0) : g.fans.by_country[market] ?? 0;
  const base = marketFans * 0.35 + g.fans.casual * 0.03 * (market === 'KR' ? 1 : 0.3) + g.fans.core * 0.1;
  // fans inti tidak terlalu peka harga; penonton kasual sangat peka
  return base * Math.pow(1 / ticketMult, 1.4);
}

/** Perkiraan transparan untuk layar konser (tanpa acak). */
export function concertForecast(state: GameState, groupId: ID, venue: VenueId, market: Market, ticketMult = 1) {
  const g = state.groups[groupId];
  const v = VENUES[venue];
  if (!g) return null;
  const capacity = v.seats * v.shows;
  const attendance = Math.round(Math.min(capacity, concertDemand(state, g, venue, market, ticketMult)));
  const price = Math.round(v.ticket * ticketMult);
  const revenue = Math.round(attendance * price * 0.6);
  return { capacity, attendance, price, revenue, rental: v.cost, profit: revenue - v.cost, fill: attendance / capacity };
}

export function planConcert(state: GameState, groupId: ID, venue: VenueId, market: Market, ticketMult = 1): Concert {
  if (!(TICKET_MULTS as readonly number[]).includes(ticketMult)) throw new GameError('err.invalid');
  const v = VENUES[venue];
  const g = state.groups[groupId];
  if (!g || g.agency_id !== state.player_agency_id || g.status !== 'active') throw new GameError('err.invalid');
  if (!hasUnlock(state, venue === 'asia_tour' ? 'asia_tour' : venue === 'world_tour' ? 'world_tour' : 'concert') || player(state).level < v.level)
    throw new GameError('err.locked', { feature: venue });
  if (!v.markets.includes(market)) throw new GameError('err.invalid');
  if (g.release_ids.length < (venue === 'hall' ? 1 : 3)) throw new GameError('err.needSongs');
  if (state.concerts.some((c) => c.group_id === groupId && !c.result)) throw new GameError('err.busy');
  const a = player(state);
  if (a.money < v.cost) throw new GameError('err.money');
  addMoney(state, a.id, -v.cost, 'concert');
  const c: Concert = { id: uid(state, 'k'), group_id: groupId, venue, market, week: state.week + (venue.includes('tour') ? 4 : 3), shows: v.shows, ticket_price: Math.round(v.ticket * ticketMult) };
  state.concerts.push(c);
  addLog(state, 'log.concertPlanned', { group: g.name, venue, market });
  return c;
}

export function runConcerts(state: GameState, report: WeekReport): void {
  for (const c of state.concerts) {
    if (c.result || c.week !== state.week) continue;
    const g = state.groups[c.group_id];
    if (!g) continue;
    const v = VENUES[c.venue];
    const rng = rngFor(state, state.week, `concert|${c.id}`);
    const ms = members(state, g).filter(isAvailable);
    const perf = clamp(avg(ms.map((m) => (m.stats.vocal + m.stats.dance + m.stats.stage) / 3 + (hasTrait(m, 'stage_star') ? 10 : 0))) * (avg(ms.map((m) => m.condition.stamina)) < 30 ? 0.8 : 1), 0, 100);
    const mult = c.ticket_price / v.ticket;
    const demand = concertDemand(state, g, c.venue, c.market, mult);
    const capacity = v.seats * c.shows;
    const attendance = Math.round(Math.min(capacity, demand * rng.range(0.85, 1.1)));
    const revenue = attendance * c.ticket_price * 0.6;
    const merch = attendance * balance.economy.merch_per_attendee * (hasUnlock(state, 'merch') ? 1 : 0.3);
    const fansGain = Math.round(attendance * (perf / 100) * 0.4);
    addMoney(state, g.agency_id, revenue + merch, 'concert');
    addFans(g.fans, 'core', fansGain * 0.5, c.market);
    addFans(g.fans, 'casual', fansGain * 0.5, c.market);
    // tiket mahal membuat fans kurang puas, tiket murah menambah loyalitas
    g.fans.loyalty = clamp(g.fans.loyalty + 5 - (mult - 1) * 10, 0, 100);
    g.buzz = clamp(g.buzz + 6, 0, 100);
    for (const m of ms) {
      m.condition.stamina -= 15;
      m.stats.stage = Math.min(m.potential.stage, m.stats.stage + 1);
      m.stats.charisma = Math.min(m.potential.charisma, m.stats.charisma + 0.8);
    }
    c.result = { attendance, capacity, revenue: Math.round(revenue), merch: Math.round(merch), fans_gain: fansGain, perf: Math.round(perf) };
    const sold = attendance >= capacity;
    if (sold) state.counters.sold_out++;
    gainExp(state, 60 + (sold ? 40 : 0) + (c.venue.includes('tour') ? 80 : 0), report);
    achieve(state, 'first_concert', report);
    if (!state.unlocked_themes.includes('home')) state.unlocked_themes.push('home');
    if (state.counters.sold_out >= 10) {
      achieve(state, 'sold_out_10', report, 100);
      if (!state.unlocked_themes.includes('tears')) state.unlocked_themes.push('tears');
    }
    if (c.venue === 'stadium') achieve(state, 'stadium', report, 120);
    if (c.venue === 'world_tour') achieve(state, 'world_tour', report, 200);
    report.lines.push({ key: 'rep.concert', vars: { group: g.name, venue: c.venue, att: attendance, cap: capacity, rev: Math.round(revenue + merch) } });
    addLog(state, 'log.concert', { group: g.name, venue: c.venue, att: attendance });
  }
}

// ---------- Musim award (minggu 41–48) ----------
export const CEREMONIES = [
  { id: 'golden_wave', week: 44 },
  { id: 'seoul_star', week: 46 },
  { id: 'asia_pop', week: 48 },
] as const;

export function prepareAwardStage(state: GameState, groupId: ID): void {
  const g = state.groups[groupId];
  if (!g || g.agency_id !== state.player_agency_id) throw new GameError('err.notFound');
  const { weekOfYear } = calendar(state.week);
  if (weekOfYear < 41) throw new GameError('err.notAwardSeason');
  const cost = 25_000_000;
  if (player(state).money < cost) throw new GameError('err.money');
  addMoney(state, state.player_agency_id, -cost, 'award');
  state.award_stage[groupId] = true;
  for (const m of members(state, g)) m.condition.stamina -= 10;
}

export function runAwards(state: GameState, report: WeekReport): void {
  const { weekOfYear, year } = calendar(state.week);
  const cer = CEREMONIES.find((c) => c.week === weekOfYear);
  if (!cer) return;
  const rng = rngFor(state, state.week, `award|${cer.id}`);
  const groups = Object.values(state.groups).filter((g) => g.status === 'active' && g.release_ids.length);
  const yearReleases = Object.values(state.releases).filter((r) => calendar(Math.max(1, r.release_week)).year === year && r.release_week >= 1);
  const playerBig = hasUnlock(state, 'big_awards');
  const eligible = (g: Group, daesang: boolean) => g.agency_id !== state.player_agency_id || !daesang || playerBig;
  const bonus = (g: Group) => (state.award_stage[g.id] ? 1.08 : 1) * rng.range(0.93, 1.07);
  const results: AwardResult[] = [];
  const pickGroup = (cat: string, score: (g: Group) => number, daesang = false, filter: (g: Group) => boolean = () => true) => {
    const cands = groups.filter((g) => filter(g) && eligible(g, daesang)).map((g) => ({ g, s: score(g) * bonus(g) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
    if (!cands.length) return;
    results.push({ year, ceremony: cer.id, category: cat, winner_group: cands[0]!.g.id, nominees: cands.slice(0, 5).map((c) => c.g.id) });
  };
  pickGroup('rookie', (g) => g.year_points + groupFans(g) / 1000, false, (g) => g.rookie_year === year);
  pickGroup('best_group', (g) => g.year_points, false, (g) => g.member_ids.length > 1);
  pickGroup('best_solo', (g) => g.year_points, false, (g) => g.member_ids.length === 1);
  pickGroup('best_dance', (g) => avg(members(state, g).map((m) => m.stats.dance)) * 10 + g.year_points / 50);
  pickGroup('best_vocal', (g) => avg(members(state, g).map((m) => m.stats.vocal)) * 10 + g.year_points / 50);
  pickGroup('popularity', (g) => g.fans.core);
  pickGroup('artist_of_year', (g) => g.year_points + g.trophies * 5, true);
  const song = yearReleases
    .filter((r) => state.groups[r.group_id] && eligible(state.groups[r.group_id]!, true))
    .sort((a, b) => b.streams_total * b.score.total - a.streams_total * a.score.total)[0];
  if (song) results.push({ year, ceremony: cer.id, category: 'song_of_year', winner_group: song.group_id, winner_release: song.id, nominees: [] });
  const album = yearReleases
    .filter((r) => (r.format === 'full' || r.format === 'mini') && state.groups[r.group_id] && eligible(state.groups[r.group_id]!, true))
    .sort((a, b) => b.physical_total * (b.format === 'full' ? 1.3 : 1) - a.physical_total * (a.format === 'full' ? 1.3 : 1))[0];
  if (album) results.push({ year, ceremony: cer.id, category: 'album_of_year', winner_group: album.group_id, winner_release: album.id, nominees: [] });
  state.awards.push(...results);
  for (const r of results) {
    const g = state.groups[r.winner_group]!;
    g.buzz = clamp(g.buzz + 5, 0, 100);
    g.fans.general += 50_000;
    if (g.agency_id === state.player_agency_id) {
      const daesang = ['artist_of_year', 'song_of_year', 'album_of_year'].includes(r.category);
      report.lines.push({ key: 'rep.award', vars: { ceremony: cer.id, category: r.category, group: g.name } });
      addLog(state, 'log.award', { ceremony: cer.id, category: r.category, group: g.name });
      player(state).reputation = clamp(player(state).reputation + (daesang ? 8 : 3), 0, 100);
      gainExp(state, daesang ? 300 : 100, report);
      rewardOutfit(state, daesang ? 'grand_award' : 'award', report);
      if (r.category === 'rookie') achieve(state, 'rookie_award', report, 80);
      if (daesang) {
        achieve(state, 'daesang', report, 300);
        if (!state.unlocked_themes.includes('forever')) state.unlocked_themes.push('forever');
      }
    }
  }
  post(state, { kind: 'news', key: 'feed.news.award', vars: { ceremony: cer.id, group: state.groups[results.find((r) => r.category === 'artist_of_year')?.winner_group ?? '']?.name ?? '-' }, likes: rng.int(5000, 50000) });
  if (weekOfYear === 48) {
    for (const g of Object.values(state.groups)) g.year_points = 0;
    state.award_stage = {};
  }
}

// ---------- Survival show "Next Debut" ----------
export function registerSurvival(state: GameState, idolIds: ID[]): void {
  const { weekOfYear, year } = calendar(state.week);
  if (!hasUnlock(state, 'survival')) throw new GameError('err.locked', { feature: 'survival' });
  if (weekOfYear < 13 || weekOfYear > 16) throw new GameError('err.notRegistration');
  if (idolIds.length > 3) throw new GameError('err.max3');
  for (const id of idolIds) {
    const i = state.idols[id];
    if (!i || i.agency_id !== state.player_agency_id || i.status !== 'trainee') throw new GameError('err.invalid');
  }
  if (!state.survival || state.survival.year !== year) state.survival = { year, registered: [], contestants: [], round: 0, strategy: 'balanced' };
  state.survival.registered = idolIds;
}

export function setSurvivalStrategy(state: GameState, strategy: 'balanced' | 'screen_time' | 'skill'): void {
  if (!state.survival) throw new GameError('err.notFound');
  state.survival.strategy = strategy;
}

const CUTS = [0, 0.6, 0.6, 0.6, 0.5];

export function runSurvival(state: GameState, report: WeekReport): void {
  const { weekOfYear, year } = calendar(state.week);
  const s = state.survival;
  if (weekOfYear === 17 && (!s || s.year !== year || s.round === 0)) {
    // mulai: kumpulkan peserta dari agensi NPC (+ pemain)
    const rng = rngFor(state, state.week, 'survival|start');
    const show = s && s.year === year ? s : { year, registered: [], contestants: [], round: 0, strategy: 'balanced' as const };
    const ids = [...show.registered];
    const npcTrainees = Object.values(state.idols).filter((i) => i.status === 'trainee' && i.agency_id && i.agency_id !== state.player_agency_id);
    rng.shuffle(npcTrainees);
    for (const i of npcTrainees.slice(0, 70)) ids.push(i.id);
    while (ids.length < 60) {
      const ag = rng.pick(Object.values(state.agencies).filter((a) => !a.is_player && !a.bankrupt));
      const i = generateIdol(state, rng, { agencyId: ag.id, quality: ag.reputation / 110, status: 'trainee' });
      state.idols[i.id] = i;
      ids.push(i.id);
    }
    show.contestants = ids.map((id) => ({ idol_id: id, agency_id: state.idols[id]!.agency_id!, score: 0, eliminated_round: null, rank: 0 }));
    show.round = 1;
    state.survival = show;
    post(state, { kind: 'news', key: 'feed.news.survivalStart', vars: { n: ids.length }, likes: rng.int(10000, 90000) });
    if (show.registered.length) report.lines.push({ key: 'rep.survivalStart', vars: { n: ids.length } });
    return;
  }
  if (!s || s.year !== year || s.round < 1 || s.round > 4) return;
  if (![18, 20, 22, 24].includes(weekOfYear)) return;
  const rng = rngFor(state, state.week, `survival|r${s.round}`);
  const alive = s.contestants.filter((c) => c.eliminated_round === null);
  for (const c of alive) {
    const i = state.idols[c.idol_id];
    if (!i) continue;
    const mine = c.agency_id === state.player_agency_id;
    const strat = mine ? s.strategy : 'balanced';
    const skill = skillScore(i);
    const screen = i.stats.variety * 0.6 + (hasTrait(i, 'cheerful') || hasTrait(i, 'moodmaker') ? 20 : 0) + (hasTrait(i, 'introvert') ? -10 : 0) + (strat === 'screen_time' ? 15 : 0);
    const strategy = (state.agencies[c.agency_id]?.reputation ?? 30) * 0.6 + (strat === 'skill' ? 10 : 0);
    const mission = (i.stats.vocal + i.stats.dance) / 2 + rng.int(-15, 15);
    c.score = Math.round((skill * 0.5 + screen * 0.2 + strategy * 0.15 + mission * 0.15 + rng.int(-3, 3)) * 10) / 10;
    i.personal_fame += Math.round(2000 + c.score * 100);
    i.stats.stage = Math.min(i.potential.stage, i.stats.stage + 1.5);
  }
  alive.sort((a, b) => b.score - a.score);
  alive.forEach((c, k) => (c.rank = k + 1));
  const keep = s.round === 4 ? 11 : Math.ceil(alive.length * CUTS[s.round]!);
  for (const c of alive.slice(keep)) c.eliminated_round = s.round;
  const mineAlive = alive.filter((c) => c.agency_id === state.player_agency_id);
  for (const c of mineAlive) report.lines.push({ key: c.rank <= keep ? 'rep.survivalPass' : 'rep.survivalOut', vars: { name: state.idols[c.idol_id]!.stage_name, rank: c.rank, round: s.round } });
  if (s.round === 4) formProjectGroup(state, alive.slice(0, 11).map((c) => c.idol_id), report);
  s.round++;
}

function formProjectGroup(state: GameState, ids: ID[], report: WeekReport): void {
  const { year } = calendar(state.week);
  let host = Object.values(state.agencies).find((a) => a.name === 'Next Debut Project');
  if (!host) {
    const id = uid(state, 'a');
    host = { ...Object.values(state.agencies).find((a) => a.tier === 'mid')!, id, name: 'Next Debut Project', tier: 'mid', money: 5e9, relation: 30, trainee_target: 0 };
    state.agencies[id] = host;
  }
  const shares: Record<ID, number> = {};
  for (const id of ids) {
    const ag = state.idols[id]!.agency_id!;
    shares[ag] = (shares[ag] ?? 0) + 1 / ids.length;
  }
  const gid = uid(state, 'g');
  const fans = emptyFans();
  fans.core = 150_000;
  fans.casual = 600_000;
  fans.general = 3_000_000;
  for (const m of MARKETS) fans.by_country[m] = m === 'KR' ? 500_000 : 50_000;
  const g: Group = {
    id: gid, agency_id: host.id, name: `NEXT:${year}`, type: 'project', member_ids: ids, fandom_name: 'Nexters', official_colors: ['#FFC857'],
    identity_concept: 'Fresh', logo_style: 0, lightstick: 'star', debut_week: state.week + 2, status: 'predebut', fans, buzz: 70, trophies: 0,
    release_ids: [], positions: {}, relations: {}, last_release_week: null, rival_ids: [], contract_end_week: state.week + 48, project_shares: shares,
    year_points: 0, rookie_year: year,
  };
  state.groups[gid] = g;
  for (const id of ids) state.idols[id]!.group_ids.push(gid);
  autoPositions(state, g);
  state.survival!.project_group_id = gid;
  const mine = ids.filter((id) => state.idols[id]!.agency_id === state.player_agency_id).length;
  report.lines.push({ key: 'rep.projectGroup', vars: { group: g.name, mine } });
  if (mine) {
    achieve(state, 'survival_debut', report, 120);
    rewardOutfit(state, 'season', report);
  }
  post(state, { kind: 'news', key: 'feed.news.projectGroup', vars: { group: g.name }, group_id: gid, likes: 120000 });
}

/** Project group bubar setelah 1 tahun; anggota kembali ke agensi asal. */
export function expireProjectGroups(state: GameState): void {
  for (const g of Object.values(state.groups))
    if (g.type === 'project' && g.status !== 'disbanded' && g.contract_end_week !== null && state.week >= g.contract_end_week) {
      g.status = 'disbanded';
      for (const id of g.member_ids) {
        const i = state.idols[id];
        if (i) i.group_ids = i.group_ids.filter((x) => x !== g.id);
      }
      addLog(state, 'log.projectEnd', { group: g.name });
    }
  void gainExp;
}
