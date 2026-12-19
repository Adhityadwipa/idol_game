// Budaya fandom: ulang tahun & anniversary, fan club resmi, StarChat (aplikasi pesan berbayar fiktif),
// popularitas member (fancam), dan kampanye voting fans untuk music show.
import { fanCelebrations, fanEventDefs } from '@/data/catalog';
import { addLog, addMoney, calendar, clamp, player, rngFor, uid } from './core';
import { addFans } from './fans';
import { members } from './group';
import { idolTag } from './idol';
import { post } from './fandom';
import { GameError } from './recruit';
import type { GameState, Group, ID, Idol, WeekReport } from './types';

export interface FanMoment { id: ID; kind: 'birthday' | 'anniversary' | 'fan_event'; activity?: string; group_id: ID; idol_id?: ID; years?: number; week: number; status: 'pending' | 'done' | 'skipped'; choice?: string }

const mine = (state: GameState) => Object.values(state.groups).filter((g) => g.agency_id === state.player_agency_id && g.status === 'active');

/** Deteksi ulang tahun anggota & anniversary debut grup kita di minggu yang baru dimulai. */
export function rollFanMoments(state: GameState): void {
  const { weekOfYear } = calendar(state.week);
  const list = (state.fan_moments ??= []);
  // yang tak dijawab 2 minggu dianggap dilewati
  for (const m of list) if (m.status === 'pending' && state.week - m.week >= 2) m.status = 'skipped';
  state.fan_moments = list.filter((m) => state.week - m.week < 48);
  const seen = new Set<string>();
  for (const g of mine(state)) {
    for (const i of members(state, g))
      if (i.birthday_week === weekOfYear && !seen.has(i.id)) {
        seen.add(i.id);
        state.fan_moments.push({ id: uid(state, 'fm'), kind: 'birthday', group_id: g.id, idol_id: i.id, week: state.week, status: 'pending' });
      }
    if (g.debut_week !== null && g.debut_week > 0 && state.week > g.debut_week && (state.week - g.debut_week) % 48 === 0)
      state.fan_moments.push({ id: uid(state, 'fm'), kind: 'anniversary', group_id: g.id, years: (state.week - g.debut_week) / 48, week: state.week, status: 'pending' });
  }
  rollFanEvents(state);
}

/**
 * Fans mengadakan event sendiri: saat ulang tahun/anniversary (sering) atau acak (makin setia makin sering).
 * Efek dasar langsung terjadi; pop-up memberi agensi pilihan menanggapi. Maks 1 per minggu.
 */
function rollFanEvents(state: GameState): void {
  const rng = rngFor(state, state.week, 'fan-events');
  const defs = fanEventDefs();
  const fresh = state.fan_moments!.filter((m) => m.week === state.week && m.kind !== 'fan_event');
  const special = fresh.find(() => rng.chance(0.6));
  const g0 = special ? state.groups[special.group_id] : rng.pick(mine(state).length ? mine(state) : [undefined]);
  if (!g0 || (!special && !rng.chance(0.06 * (0.5 + g0.fans.loyalty / 100)))) return;
  const trigger = special?.kind ?? 'random';
  const def = rng.pick(defs.filter((d) => d.trigger === trigger));
  const ms = members(state, g0);
  // acara acak: kadang untuk satu member, kadang untuk grup
  const idol = special ? (special.idol_id ? state.idols[special.idol_id] : undefined) : ms.length > 1 && rng.chance(0.5) ? rng.pick(ms) : undefined;
  if (idol) idol.personal_fame += def.fame;
  else for (const i of ms) i.personal_fame += Math.round(def.fame / 2);
  g0.buzz = clamp(g0.buzz + def.buzz, 0, 100);
  addFans(g0.fans, 'casual', Math.round(g0.fans.core * def.fans));
  state.fan_moments!.push({ id: uid(state, 'fm'), kind: 'fan_event', activity: def.id, group_id: g0.id, ...(idol ? { idol_id: idol.id } : {}), week: state.week, status: 'pending' });
  post(state, { kind: 'fan', key: 'feed.fan.fanEvent', vars: { name: idol ? idolTag(state, idol) : g0.name, event: def.id, fandom: g0.fandom_name }, group_id: g0.id, idol_id: idol?.id, likes: Math.round(g0.fans.core * 0.1) + 50 });
}

/** Rayakan: biaya, popularitas, loyalitas & mood fans, buzz, fans baru, postingan SNS. */
export function celebrateMoment(state: GameState, momentId: ID, optionId: string, report?: WeekReport): void {
  const m = (state.fan_moments ?? []).find((x) => x.id === momentId);
  const opt = fanCelebrations().find((x) => x.id === optionId);
  const g = m ? state.groups[m.group_id] : undefined;
  if (!m || m.status !== 'pending' || !opt || opt.kind !== m.kind || !g) throw new GameError('err.notFound');
  const a = player(state);
  if (a.money < opt.cost) throw new GameError('err.money');
  addMoney(state, a.id, -opt.cost, 'promotion');
  const idol = m.idol_id ? state.idols[m.idol_id] : undefined;
  const who: Idol[] = idol ? [idol] : members(state, g);
  for (const i of who) {
    i.personal_fame += Math.round(opt.fame / (idol ? 1 : 2));
    i.condition.mood = clamp(i.condition.mood + opt.mood, 0, 100);
  }
  g.fans.loyalty = clamp(g.fans.loyalty + opt.loyalty, 0, 100);
  g.fans.mood = clamp(g.fans.mood + opt.loyalty, 0, 100);
  g.buzz = clamp(g.buzz + opt.buzz, 0, 100);
  addFans(g.fans, 'casual', Math.round(g.fans.core * opt.fans + 500));
  m.status = 'done';
  m.choice = opt.id;
  post(state, {
    kind: 'official', key: m.kind === 'birthday' ? 'feed.official.birthdayEvent' : m.kind === 'anniversary' ? 'feed.official.anniversaryEvent' : 'feed.official.fanEventReply',
    vars: { name: idol ? idolTag(state, idol) : g.name, group: g.name, years: m.years ?? 1, event: opt.id }, group_id: g.id, idol_id: idol?.id, likes: Math.round(g.fans.core * 0.2) + 100,
  });
  addLog(state, 'log.celebrate', { name: idol ? idolTag(state, idol) : g.name, event: opt.id });
  void report;
}

export function skipMoment(state: GameState, momentId: ID): void {
  const m = (state.fan_moments ?? []).find((x) => x.id === momentId);
  if (!m || m.status !== 'pending') throw new GameError('err.notFound');
  const g = state.groups[m.group_id];
  if (g) g.fans.mood = clamp(g.fans.mood - (m.kind === 'fan_event' ? 1 : 3), 0, 100);
  m.status = 'skipped';
}

// ---------- Fan club resmi ----------
export const FANCLUB_TIERS = { basic: { price: 30_000, join: 1, loyalty: 5 }, premium: { price: 60_000, join: 0.6, loyalty: 8 } } as const;
export type FanclubTier = keyof typeof FANCLUB_TIERS;

export function fanclubForecast(g: Group, tier: FanclubTier): number {
  return Math.round(g.fans.core * (0.15 + g.fans.loyalty / 400) * FANCLUB_TIERS[tier].join);
}

/** Rekrutmen fan club angkatan baru (1× per tahun per grup): iuran masuk + loyalitas naik; anggota memperkuat voting. */
export function recruitFanclub(state: GameState, groupId: ID, tier: FanclubTier): number {
  const g = state.groups[groupId];
  if (!g || g.agency_id !== state.player_agency_id || g.status !== 'active') throw new GameError('err.notActive');
  if (g.fanclub && state.week - g.fanclub.week < 48) throw new GameError('err.fanclubYear', { n: 48 - (state.week - g.fanclub.week) });
  if (g.fans.core < 3000) throw new GameError('err.fanclubFans');
  const t = FANCLUB_TIERS[tier];
  const n = fanclubForecast(g, tier);
  const revenue = Math.round(n * t.price * 0.7);
  addMoney(state, state.player_agency_id, revenue, 'merch');
  g.fanclub = { gen: (g.fanclub?.gen ?? 0) + 1, members: n, week: state.week, tier };
  g.fans.loyalty = clamp(g.fans.loyalty + t.loyalty, 0, 100);
  post(state, { kind: 'official', key: 'feed.official.fanclub', vars: { group: g.name, gen: g.fanclub.gen, fandom: g.fandom_name }, group_id: g.id, likes: Math.round(n * 0.3) + 100 });
  addLog(state, 'log.fanclub', { group: g.name, gen: g.fanclub.gen, n });
  return revenue;
}

// ---------- StarChat: aplikasi pesan berbayar (fiktif) ----------
export const STARCHAT_SETUP = 5_000_000;
export const STARCHAT_WEEKLY_PER_SUB = 1_100;

export function openStarchat(state: GameState, idolId: ID): void {
  const i = state.idols[idolId];
  if (!i || i.agency_id !== state.player_agency_id || i.status !== 'active') throw new GameError('err.invalid');
  if (i.starchat) throw new GameError('err.invalid');
  if (player(state).money < STARCHAT_SETUP) throw new GameError('err.money');
  addMoney(state, state.player_agency_id, -STARCHAT_SETUP, 'promotion');
  i.starchat = { subs: 0, since: state.week };
}

export function starchatTarget(state: GameState, i: Idol): number {
  const g = i.group_ids.map((x) => state.groups[x]).find((x) => x && x.status !== 'disbanded');
  const groupCore = g ? g.fans.core / Math.max(1, g.member_ids.length) : 0;
  return Math.round(i.personal_fame * 0.04 + groupCore * 0.35 + i.stats.visual * 20 + i.stats.variety * 15);
}

/** Tiap minggu: pelanggan StarChat bergerak menuju target; pendapatan langganan masuk; idol senang ngobrol dengan fans. */
export function runStarchat(state: GameState, report: WeekReport): void {
  let total = 0;
  for (const i of Object.values(state.idols)) {
    if (!i.starchat || i.agency_id !== state.player_agency_id) continue;
    const target = starchatTarget(state, i);
    i.starchat.subs = Math.max(0, Math.round(i.starchat.subs + (target - i.starchat.subs) * 0.25));
    total += i.starchat.subs * STARCHAT_WEEKLY_PER_SUB;
    i.condition.mood = clamp(i.condition.mood + 0.5, 0, 100);
    i.personal_fame += Math.round(i.starchat.subs * 0.01);
  }
  if (total > 0) {
    addMoney(state, state.player_agency_id, total, 'merch');
    if (calendar(state.week).weekOfMonth === 4) report.lines.push({ key: 'rep.starchat', vars: { rev: total * 4 } });
  }
}

// ---------- Popularitas member (fancam) ----------
/** Views fancam mingguan per member (deterministik): visual, karisma, panggung, popularitas pribadi, fans member. */
export function memberPopularity(state: GameState, g: Group): { id: ID; views: number; share: number }[] {
  const ms = members(state, g);
  const rows = ms.map((i) => {
    const rng = rngFor(state, state.week, `fancam|${i.id}`);
    const base = (i.stats.visual * 2 + i.stats.charisma * 2 + i.stats.stage + i.stats.dance) * 40 + Math.sqrt(i.personal_fame) * 60 + (g.fans.by_member?.[i.id] ?? 0) * 0.5;
    const promoting = g.last_release_week !== null && state.week - g.last_release_week < 4 ? 2.2 : 1;
    return { id: i.id, views: Math.round(base * promoting * rng.range(0.85, 1.15)) };
  });
  const sum = rows.reduce((n, r) => n + r.views, 0) || 1;
  return rows.map((r) => ({ ...r, share: r.views / sum })).sort((a, b) => b.views - a.views);
}

// ---------- Kampanye voting fans ----------
export const VOTE_CAMPAIGN_COST = 8_000_000;
export function startVoteCampaign(state: GameState, groupId: ID): void {
  const g = state.groups[groupId];
  if (!g || g.agency_id !== state.player_agency_id) throw new GameError('err.notFound');
  if (g.last_release_week === null || state.week - g.last_release_week >= 4) throw new GameError('err.notPromoting');
  if (state.vote_campaign?.[groupId] === state.week) throw new GameError('err.busy');
  if (player(state).money < VOTE_CAMPAIGN_COST) throw new GameError('err.money');
  addMoney(state, state.player_agency_id, -VOTE_CAMPAIGN_COST, 'promotion');
  (state.vote_campaign ??= {})[groupId] = state.week;
  g.fans.mood = clamp(g.fans.mood - 2, 0, 100); // fans lelah streaming & voting
}

/** Pengali bobot voting music show (kampanye minggu ini + anggota fan club). */
export function voteBoost(state: GameState, g: Group): number {
  const camp = state.vote_campaign?.[g.id] === state.week ? 1.6 : 1;
  const club = g.fanclub ? 1 + Math.min(0.4, g.fanclub.members / Math.max(1, g.fans.core) * 0.8) : 1;
  return camp * club;
}
