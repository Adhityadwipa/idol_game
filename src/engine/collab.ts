// Kolaborasi (SPEC §12): proposal → terima/counter/tolak → produksi → hasil.
import { addLog, addMoney, balance, clamp, player, rngFor, uid } from './core';
import { addFans } from './fans';
import { groupFans } from './idol';
import { achieve, gainExp, hasUnlock } from './levels';
import { GameError } from './recruit';
import { rewardOutfit } from './style';
import { GENRES, type Collab, type CollabType, type ComebackScore, type GameState, type Group, type ID, type Idol, type Release, type WeekReport } from './types';
import { post } from './fandom';
import { availableThemes, createRelease, gradeOf, randomTitle, takenTitles } from './comeback';
import { members } from './group';

export const COLLAB_INFO: Record<CollabType, { weeks: number; cost: number; unlock: string; buzz: number; fans: number }> = {
  dance_challenge: { weeks: 1, cost: 5_000_000, unlock: 'collab_challenge', buzz: 12, fans: 0.6 },
  special_stage: { weeks: 1, cost: 15_000_000, unlock: 'collab_challenge', buzz: 15, fans: 0.8 },
  variety: { weeks: 1, cost: 8_000_000, unlock: 'variety', buzz: 8, fans: 0.7 },
  feat: { weeks: 2, cost: 30_000_000, unlock: 'collab_feat', buzz: 18, fans: 1.2 },
  producer: { weeks: 3, cost: 20_000_000, unlock: 'collab_feat', buzz: 6, fans: 0.5 },
  joint_concert: { weeks: 4, cost: 120_000_000, unlock: 'concert', buzz: 10, fans: 1.0 },
  unit: { weeks: 8, cost: 150_000_000, unlock: 'unit', buzz: 25, fans: 1.5 },
  overseas: { weeks: 4, cost: 200_000_000, unlock: 'collab_overseas', buzz: 20, fans: 1.3 },
};

/** Rumus penerimaan NPC (SPEC §12). */
export function acceptScore(state: GameState, myGroup: ID, theirGroup: ID, profitSplit: number): number {
  const mine = state.groups[myGroup]!;
  const theirs = state.groups[theirGroup]!;
  const ag = state.agencies[theirs.agency_id]!;
  const conceptFit = mine.identity_concept === theirs.identity_concept ? 1 : 0.4;
  const theirGainRatio = (1 - profitSplit) / 0.5; // 50:50 = 1
  const fameRatio = groupFans(theirs) / Math.max(1, groupFans(mine));
  const busy = state.npc_plans.some((p) => p.group_id === theirGroup && Math.abs(p.week - state.week) <= 3) ? 1 : 0;
  return 40 + 0.3 * ag.relation + 25 * conceptFit + 20 * (theirGainRatio - 1) - 30 * Math.max(0, fameRatio - 2) - 20 * busy;
}

export function proposeCollab(state: GameState, type: CollabType, myGroup: ID, theirGroup: ID, profitSplit: number): Collab {
  const info = COLLAB_INFO[type];
  if (!hasUnlock(state, info.unlock)) throw new GameError('err.locked', { feature: info.unlock });
  const mine = state.groups[myGroup];
  const theirs = state.groups[theirGroup];
  if (!mine || mine.agency_id !== state.player_agency_id || !theirs || theirs.agency_id === state.player_agency_id) throw new GameError('err.invalid');
  if (mine.status !== 'active' || theirs.status !== 'active') throw new GameError('err.notActive');
  if (Object.values(state.collabs).some((c) => c.group_ids.includes(myGroup) && (c.status === 'in_production' || c.status === 'proposed' || c.status === 'countered'))) throw new GameError('err.busy');
  const split = clamp(profitSplit, 0.1, 0.9);
  const score = acceptScore(state, myGroup, theirGroup, split);
  const c: Collab = {
    id: uid(state, 'c'),
    type,
    proposer_agency: state.player_agency_id,
    partner_agency: theirs.agency_id,
    group_ids: [myGroup, theirGroup],
    profit_split: split,
    cost_split: split,
    status: 'proposed',
    week: state.week,
  };
  if (score >= balance.collab.accept) startCollab(state, c);
  else if (score >= balance.collab.counter) {
    c.status = 'countered';
    c.counter = { profit_split: clamp(split - (balance.collab.accept - score) / 100, 0.1, 0.9) };
  } else c.status = 'rejected';
  state.collabs[c.id] = c;
  addLog(state, 'log.collab', { status: c.status, group: theirs.name, type });
  return c;
}

function startCollab(state: GameState, c: Collab): void {
  const info = COLLAB_INFO[c.type];
  const cost = Math.round(info.cost * c.cost_split);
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

/** Selesaikan kolab yang siap minggu ini. */
export function progressCollabs(state: GameState, report: WeekReport): void {
  for (const c of Object.values(state.collabs)) {
    if (c.status !== 'in_production' || (c.ready_week ?? 0) > state.week) continue;
    const [a, b] = c.group_ids.map((id) => state.groups[id]!);
    if (!a || !b) continue;
    const info = COLLAB_INFO[c.type];
    const rng = rngFor(state, state.week, `collab|${c.id}`);
    const small = groupFans(a) <= groupFans(b) ? a : b;
    const big = small === a ? b : a;
    const transfer = Math.round(balance.collab.fan_transfer * Math.min(groupFans(a), groupFans(b)) * info.fans);
    addFans(small.fans, 'casual', transfer);
    addFans(big.fans, 'casual', transfer * 0.3);
    for (const g of [a, b]) {
      g.buzz = clamp(g.buzz + info.buzz, 0, 100);
      g.fans.general += transfer * 3;
    }
    const revenue = Math.round((groupFans(a) + groupFans(b)) * 40 * info.fans * c.profit_split);
    addMoney(state, state.player_agency_id, revenue, 'collab');
    const partner = state.agencies[c.partner_agency];
    if (partner) partner.relation = clamp(partner.relation + 15, -100, 100);
    const fanWar = rng.chance(balance.collab.fan_war * (c.type === 'feat' || c.type === 'unit' ? 1 : 0.3));
    if (fanWar) {
      a.fans.mood -= 8;
      b.fans.mood -= 8;
    }
    c.result = { fans_gain: transfer, buzz: info.buzz, revenue, fan_war: fanWar };
    c.status = 'released';
    // kolab lagu (feat, unit, overseas) dirilis sebagai lagu sungguhan → masuk chart & pop-up hasil rilis
    const mine = [a, b].find((g) => g.agency_id === state.player_agency_id);
    if (mine && (c.type === 'feat' || c.type === 'unit' || c.type === 'overseas')) {
      const ms = [...members(state, a), ...members(state, b)];
      const avgOf = (f: (i: (typeof ms)[number]) => number) => (ms.length ? ms.reduce((n, i) => n + f(i), 0) / ms.length : 50);
      const song = clamp(Math.round(rng.range(55, 85)), 0, 100);
      const perform = clamp(Math.round(avgOf((i) => (i.stats.vocal + i.stats.dance + i.stats.stage) / 3) + 8), 0, 100);
      const visual = clamp(Math.round(avgOf((i) => (i.stats.visual + i.stats.charisma) / 2) + 6), 0, 100);
      const fandom = clamp(Math.round(100 * (1 - Math.exp(-(a.fans.core + b.fans.core) / 60_000))), 0, 100);
      const buzz = clamp(Math.round((a.buzz + b.buzz) / 2), 0, 100);
      const total = Math.round(song * 0.3 + perform * 0.25 + visual * 0.15 + 60 * 0.1 + fandom * 0.12 + buzz * 0.08);
      const score: ComebackScore = { song, perform, visual, trend: 60, fandom, buzz, competition: 0, total, grade: gradeOf(total), notes: [] };
      const rel = createRelease(state, mine, {
        title: randomTitle(rng, { taken: takenTitles(state) }), format: 'digital_single', concept: mine.identity_concept, theme: availableThemes(state)[0] ?? 'love',
        genre: rng.pick(GENRES), score, versions: 1,
      });
      rel.collab_id = c.id;
      rel.partner_group_ids = [a, b].filter((x) => x.id !== mine.id).map((x) => x.id);
      c.release_id = rel.id;
    }
    gainExp(state, 35, report);
    achieve(state, 'first_collab', report);
    if (c.type === 'unit' || c.type === 'overseas' || c.type === 'feat') rewardOutfit(state, 'collab', report);
    if (c.type === 'overseas') {
      achieve(state, 'global_entry', report);
      if (!state.unlocked_themes.includes('space')) state.unlocked_themes.push('space');
      const mine = state.groups[c.group_ids[0]!]!;
      mine.fans.by_country.US += transfer * 0.5;
      mine.fans.by_country.EU += transfer * 0.3;
    }
    report.lines.push({ key: 'rep.collabDone', vars: { a: a.name, b: b.name, type: c.type, fans: transfer } });
  }
}

/** Semua grup yang tampil di sebuah rilis: grup utama + partner kolaborasi. */
export function releaseGroups(state: GameState, r: Release): Group[] {
  return [r.group_id, ...(r.partner_group_ids ?? [])].map((id) => state.groups[id]).filter((g): g is Group => !!g);
}

/** Nama artis rilis, mis. "AURORA × NOVA". */
export function releaseArtist(state: GameState, r: Release): string {
  return releaseGroups(state, r).map((g) => g.name).join(' × ') || '?';
}

/** Penampil lagu: anggota semua grup yang ikut (kolab → campuran kedua grup). */
export function releasePerformers(state: GameState, r: Release, max = 6): Idol[] {
  const gs = releaseGroups(state, r);
  if (gs.length <= 1) return gs[0] ? members(state, gs[0]).slice(0, max) : [];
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
  const pool = Object.values(state.groups).filter((g) => g.status === 'active' && g.agency_id !== state.player_agency_id && g.type !== 'project' && !state.agencies[g.agency_id]?.bankrupt);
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
  for (const g of [a, b]) g.buzz = clamp(g.buzz + 12, 0, 100);
  post(state, { kind: 'news', key: 'feed.news.collabRelease', vars: { a: a.name, b: b.name, title: rel.title }, group_id: a.id, likes: Math.round((a.fans.core + b.fans.core) * 0.05) + 200 });
  void report;
}
