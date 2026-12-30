// Fandom berlapis, promosi grup, feed SNS, event fans, tawaran individu (SPEC §9.3–9.4, §10.1–10.3).
import { addLog, addMoney, avg, balance, calendar, clamp, player, rngFor, uid } from './core';
import { GRADE_MULT, recordWork } from './works';
import { addFans, GENERAL_CAP, saturation } from './fans';
import { members } from './group';
import { addWork, groupFans, hasTrait, isAvailable, idolTag } from './idol';
import { achieve, gainExp, hasUnlock } from './levels';
import { publish, publishScandal } from './news';
import { topTrends } from './market';
import { stressGain } from './training';
import { GameError } from './recruit';
import type { FeedPost, GameState, Group, ID, Offer, StatKey, WeekReport } from './types';

function hadContent(state: GameState, g: Group): boolean {
  if (g.last_release_week !== null && state.week - g.last_release_week <= 6) return true;
  return (state.group_promo[g.id]?.length ?? 0) > 0 || (state.show_attendance[g.id]?.length ?? 0) > 0;
}

/** Bagi kenaikan fans ke anggota (bias) & popularitas pribadi. */
function spreadToMembers(state: GameState, g: Group, gain: number): void {
  const ms = members(state, g);
  const w = ms.map((m) => 1 + m.stats.visual / 50 + m.stats.charisma / 60 + (hasTrait(m, 'fanfriendly') ? 0.3 : 0));
  const tot = w.reduce((s, x) => s + x, 0) || 1;
  ms.forEach((m, k) => {
    const share = (gain * w[k]!) / tot;
    g.fans.by_member[m.id] = (g.fans.by_member[m.id] ?? 0) + share;
    m.personal_fame += share * (hasTrait(m, 'fanfriendly') ? 1.2 : 1);
  });
}

/** Konversi & churn mingguan untuk semua grup (pemain & NPC). */
export function updateFandom(state: GameState, report: WeekReport): void {
  const f = balance.fans;
  for (const g of Object.values(state.groups)) {
    if (g.status === 'disbanded') continue;
    const before = groupFans(g);
    const sat = saturation(g.fans);
    g.fans.general = Math.min(GENERAL_CAP, g.fans.general);
    const toCasual = g.fans.general * f.general_to_casual * (g.buzz / 100) * sat;
    const toCore = g.fans.casual * f.casual_to_core * (g.fans.mood / 100) * (0.5 + sat / 2);
    g.fans.general = Math.max(0, g.fans.general - toCasual);
    addFans(g.fans, 'casual', toCasual - toCore);
    addFans(g.fans, 'core', toCore);
    if (!hadContent(state, g) && g.status === 'active') addFans(g.fans, 'core', -g.fans.core * f.core_churn_idle);
    g.fans.mood += (60 - g.fans.mood) * 0.08;
    g.buzz = clamp(g.buzz + (12 - g.buzz) * 0.1, 0, 100);
    // pra-debut
    if (g.predebut && g.predebut.weeks_left > 0) {
      g.predebut.weeks_left--;
      const gain = (500 + g.predebut.quality * 200) / 4;
      addFans(g.fans, 'casual', gain * 0.7);
      addFans(g.fans, 'core', gain * 0.3);
      g.fans.general += gain * 3;
      g.buzz = clamp(g.buzz + 2, 0, 100);
      if (g.predebut.weeks_left === 0 && g.agency_id === state.player_agency_id) report.lines.push({ key: 'rep.predebutDone', vars: { group: g.name }, group_id: g.id });
    }
    const gain = groupFans(g) - before;
    if (gain > 0) spreadToMembers(state, g, gain);
    if (g.agency_id === state.player_agency_id) report.fans_delta += gain;
  }
  const total = Object.values(state.groups).filter((g) => g.agency_id === state.player_agency_id).reduce((s, g) => s + g.fans.core + g.fans.casual, 0);
  if (total >= 100_000) {
    achieve(state, 'fans_100k', report, 60);
    if (!state.unlocked_themes.includes('destiny')) state.unlocked_themes.push('destiny');
  }
  if (total >= 1_000_000) achieve(state, 'fans_1m', report, 150);
}

export const PROMO_KINDS = ['busking', 'live', 'challenge', 'radio', 'content', 'magazine', 'variety', 'fansign', 'festival', 'fanmeeting'] as const;
export type PromoKind = (typeof PROMO_KINDS)[number];
/** 5 promosi utama yang selalu bisa dipilih; sisanya hanya muncul lewat tawaran. */
export const MAIN_PROMOS: PromoKind[] = ['busking', 'live', 'radio', 'variety', 'fansign'];
export const OFFER_PROMOS: PromoKind[] = ['challenge', 'content', 'magazine', 'festival', 'fanmeeting'];
export const PROMO_UNLOCK: Record<PromoKind, string> = {
  busking: 'debut', live: 'sns', challenge: 'sns', radio: 'variety', content: 'sns', magazine: 'variety', variety: 'variety', fansign: 'fansign', festival: 'concert', fanmeeting: 'concert',
};
/** Biaya (negatif) atau honor perkiraan per kegiatan untuk tampilan; angka sebenarnya dihitung di applyGroupPromo. */
export const PROMO_COST: Record<PromoKind, number> = { busking: 1_000_000, live: 0, challenge: 2_000_000, radio: 0, content: 4_000_000, magazine: 0, variety: 0, fansign: 0, festival: 0, fanmeeting: 15_000_000 };

/** Kegiatan promosi grup pemain minggu ini (SPEC §9.3, §10.3). */
/** Satu kegiatan promosi menambah paling banyak `promo_max_gain` fans (skala proporsional per lapisan). */
export function capPromoGain(g: Group, before: Group['fans']): void {
  const gain = groupFans(g) - groupFans({ ...g, fans: before });
  const cap = balance.fans.promo_max_gain;
  if (gain <= cap) return;
  const k = cap / gain;
  for (const l of ['general', 'casual', 'core'] as const) if (g.fans[l] > before[l]) g.fans[l] = before[l] + (g.fans[l] - before[l]) * k;
  for (const [m, v] of Object.entries(g.fans.by_country) as [keyof typeof before.by_country, number][]) {
    const b = before.by_country[m] ?? 0;
    if (v > b) g.fans.by_country[m] = b + (v - b) * k;
  }
}

export function applyGroupPromo(state: GameState, report: WeekReport): void {
  for (const [gid, kinds] of Object.entries(state.group_promo)) {
    const g = state.groups[gid];
    if (!g || g.agency_id !== state.player_agency_id || !kinds.length) continue;
    const ms = members(state, g).filter(isAvailable);
    if (!ms.length) continue;
    const rng = rngFor(state, state.week, `promo|${gid}`);
    let boost = 0;
    for (const k of kinds) {
      if (!MAIN_PROMOS.includes(k) && !(state.promo_extra?.[gid] ?? []).includes(k)) continue;
      boost += MAIN_PROMOS.includes(k) ? balance.levels.promo_exp : balance.levels.promo_extra_exp;
      const before = { ...g.fans, by_country: { ...g.fans.by_country } };
      switch (k) {
        case 'variety': {
          const v = avg(ms.map((m) => m.stats.variety * (hasTrait(m, 'cheerful') ? 1.1 : 1) * (hasTrait(m, 'introvert') ? 0.85 : 1)));
          const star = ms.filter((m) => m.stats.variety >= 70).length;
          g.fans.general += Math.round(v * 400 * (1 + star * 0.3));
          addFans(g.fans, 'casual', v * 25);
          g.buzz = clamp(g.buzz + v / 12, 0, 100);
          addMoney(state, g.agency_id, 5_000_000 * ms.length * (1 + player(state).reputation / 100), 'variety');
          for (const m of ms) {
            m.condition.stamina -= 10;
            m.stats.variety = Math.min(m.potential.variety, m.stats.variety + 0.4);
          }
          report.lines.push({ key: 'rep.variety', vars: { group: g.name }, group_id: g.id });
          break;
        }
        case 'fansign': {
          if (g.last_release_week === null) break;
          const sold = Math.round(g.fans.core * 0.08 + g.fans.casual * 0.005);
          addMoney(state, g.agency_id, sold * balance.economy.album_price * balance.economy.album_agency_cut, 'album');
          g.fans.loyalty = clamp(g.fans.loyalty + 4, 0, 100);
          g.fans.mood = clamp(g.fans.mood + 5, 0, 100);
          addFans(g.fans, 'core', g.fans.casual * 0.01);
          for (const m of ms) {
            m.condition.stamina -= 6;
            m.condition.stress -= 3;
            m.condition.mood += 4;
          }
          report.lines.push({ key: 'rep.fansign', vars: { group: g.name, sold }, group_id: g.id });
          break;
        }
        case 'live': {
          addFans(g.fans, 'casual', 200 + g.fans.casual * 0.004);
          g.buzz = clamp(g.buzz + 2, 0, 100);
          for (const m of ms) m.condition.stamina -= 2;
          const careless = ms.find((m) => hasTrait(m, 'careless_sns'));
          if (careless && rng.chance(0.03)) {
            pushScandal(state, 'live_blunder', careless.id, g.id, 1);
            report.lines.push({ key: 'rep.liveBlunder', vars: { name: idolTag(state, careless) } });
          }
          break;
        }
        case 'busking': {
          // tampil di jalan: penonton lewat jadi fans kasual
          addMoney(state, g.agency_id, -PROMO_COST.busking, 'promotion');
          const perf = avg(ms.map((m) => (m.stats.vocal + m.stats.stage) / 2));
          addFans(g.fans, 'casual', 80 + perf * 6);
          g.fans.general += Math.round(perf * 120);
          g.buzz = clamp(g.buzz + 2, 0, 100);
          for (const m of ms) {
            m.condition.stamina -= 6;
            m.stats.stage = Math.min(m.potential.stage, m.stats.stage + 0.3);
          }
          report.lines.push({ key: 'rep.busking', vars: { group: g.name }, group_id: g.id });
          break;
        }
        case 'challenge': {
          // dance challenge di SNS: viral bila dance tinggi
          addMoney(state, g.agency_id, -PROMO_COST.challenge, 'promotion');
          const dance = avg(ms.map((m) => m.stats.dance));
          const viral = rng.chance(Math.min(0.35, dance / 250));
          addFans(g.fans, 'casual', 150 + dance * 8 * (viral ? 4 : 1));
          g.buzz = clamp(g.buzz + (viral ? 10 : 3), 0, 100);
          for (const m of ms) m.condition.stamina -= 3;
          report.lines.push({ key: viral ? 'rep.challengeViral' : 'rep.challenge', vars: { group: g.name }, group_id: g.id });
          break;
        }
        case 'radio': {
          const v = avg(ms.map((m) => (m.stats.vocal + m.stats.variety) / 2));
          addFans(g.fans, 'casual', 60 + v * 5);
          addMoney(state, g.agency_id, 2_000_000 * ms.length, 'variety');
          for (const m of ms) {
            m.condition.stamina -= 4;
            m.stats.variety = Math.min(m.potential.variety, m.stats.variety + 0.2);
          }
          report.lines.push({ key: 'rep.radio', vars: { group: g.name }, group_id: g.id });
          break;
        }
        case 'magazine': {
          const vis = avg(ms.map((m) => (m.stats.visual + m.stats.fashion) / 2));
          g.fans.general += Math.round(vis * 200);
          g.buzz = clamp(g.buzz + vis / 20, 0, 100);
          addMoney(state, g.agency_id, 8_000_000 * (1 + player(state).reputation / 100), 'variety');
          for (const m of ms) {
            m.condition.stamina -= 5;
            m.stats.fashion = Math.min(m.potential.fashion, m.stats.fashion + 0.3);
          }
          report.lines.push({ key: 'rep.magazine', vars: { group: g.name }, group_id: g.id });
          break;
        }
        case 'festival': {
          // festival kampus/outdoor: honor tampil + banyak penonton umum
          const fee = Math.round((10_000_000 + groupFans(g) * 40) * (1 + player(state).reputation / 200));
          addMoney(state, g.agency_id, Math.min(fee, 120_000_000), 'variety');
          g.fans.general += Math.round(5000 + groupFans(g) * 0.02);
          addFans(g.fans, 'casual', 300 + g.fans.casual * 0.01);
          for (const m of ms) {
            m.condition.stamina -= 10;
            m.stats.stage = Math.min(m.potential.stage, m.stats.stage + 0.4);
          }
          report.lines.push({ key: 'rep.festival', vars: { group: g.name }, group_id: g.id });
          break;
        }
        case 'fanmeeting': {
          addMoney(state, g.agency_id, -PROMO_COST.fanmeeting, 'promotion');
          const tickets = Math.round(Math.min(5000, g.fans.core * 0.03));
          addMoney(state, g.agency_id, tickets * 40_000 * 0.6, 'concert');
          g.fans.loyalty = clamp(g.fans.loyalty + 6, 0, 100);
          g.fans.mood = clamp(g.fans.mood + 6, 0, 100);
          addFans(g.fans, 'core', g.fans.casual * 0.012);
          for (const m of ms) {
            m.condition.stamina -= 8;
            m.condition.mood += 5;
          }
          report.lines.push({ key: 'rep.fanmeeting', vars: { group: g.name, n: tickets }, group_id: g.id });
          break;
        }
        case 'content': {
          const cost = 4_000_000;
          addMoney(state, g.agency_id, -cost, 'promotion');
          g.fans.general += 3000 * (1 + player(state).facilities.content * 0.3);
          g.buzz = clamp(g.buzz + 3 + player(state).facilities.content, 0, 100);
          for (const m of ms) m.condition.stamina -= 4;
          break;
        }
      }
      capPromoGain(g, before);
    }
    // boost level agensi dari promosi (+ sedikit mood member: tampil di depan fans menyenangkan)
    if (boost > 0) {
      gainExp(state, boost, report);
      for (const m of ms) m.condition.mood = clamp(m.condition.mood + 2, 0, 100);
      report.lines.push({ key: 'rep.promoExp', vars: { group: g.name, exp: boost }, group_id: g.id });
    }
  }
}

// ---------- Pra-debut (SPEC §7) ----------
export function startPredebut(state: GameState, groupId: ID, kind: 'cover' | 'reality' | 'showcase'): void {
  const g = state.groups[groupId];
  if (!g || g.agency_id !== state.player_agency_id || g.status !== 'predebut') throw new GameError('err.invalid');
  if (g.predebut && g.predebut.weeks_left > 0) throw new GameError('err.busy');
  const cfg = { cover: { cost: 5_000_000, weeks: 4 }, reality: { cost: 40_000_000, weeks: 8 }, showcase: { cost: 20_000_000, weeks: 4 } }[kind];
  const a = player(state);
  if (a.money < cfg.cost) throw new GameError('err.money');
  addMoney(state, a.id, -cfg.cost, 'promotion');
  const ms = members(state, g);
  const skill = avg(ms.map((m) => (m.stats.vocal + m.stats.dance + m.stats.visual + m.stats.variety) / 4));
  const quality = clamp(skill * (kind === 'reality' ? 1.4 : kind === 'showcase' ? 1.2 : 1), 0, 100);
  g.predebut = { kind, weeks_left: cfg.weeks, quality };
  addLog(state, 'log.predebut', { group: g.name, kind });
}

// ---------- Feed SNS (SPEC §10.2) ----------
const FAN_POSTS = ['feed.fan.love', 'feed.fan.stream', 'feed.fan.bias', 'feed.fan.waiting', 'feed.fan.outfit', 'feed.fan.vocal', 'feed.fan.dance', 'feed.fan.proud'];
const NETIZEN = ['feed.net.good', 'feed.net.meh', 'feed.net.catchy', 'feed.net.overrated', 'feed.net.visual', 'feed.net.live'];

export function post(state: GameState, p: Omit<FeedPost, 'id' | 'week' | 'seed'> & { seed?: number }): void {
  state.feed.unshift({ id: uid(state, 'f'), week: state.week, seed: p.seed ?? state.counters.uid, ...p });
  if (state.feed.length > 120) state.feed.length = 120;
  if (p.kind === 'news') publish(state, p.key.replace('feed.news.', ''), { vars: { ...p.vars, agency: p.vars.agency ?? state.agencies[state.groups[p.group_id ?? '']?.agency_id ?? '']?.name ?? '', fandom: state.groups[p.group_id ?? '']?.fandom_name ?? '' }, group_id: p.group_id, idol_id: p.idol_id, views: 3000 + p.likes * 3 });
}

export function generateFeed(state: GameState): void {
  const rng = rngFor(state, state.week, 'feed');
  const mine = Object.values(state.groups).filter((g) => g.agency_id === state.player_agency_id && g.status !== 'disbanded');
  for (const g of mine) {
    const fans = groupFans(g);
    const n = Math.min(4, 1 + Math.floor(Math.log10(1 + fans) / 2));
    for (let k = 0; k < n; k++) {
      const m = rng.pick(members(state, g));
      post(state, { kind: 'fan', key: rng.pick(FAN_POSTS), vars: { group: g.name, name: m?.stage_name ?? g.name, fandom: g.fandom_name }, group_id: g.id, idol_id: m?.id, likes: Math.round(rng.range(0.001, 0.02) * (fans + 50)) });
      if (m?.nickname && k === 0 && rng.chance(0.5)) post(state, { kind: 'fan', key: rng.pick(['feed.fan.nick1', 'feed.fan.nick2']), vars: { group: g.name, name: m.stage_name, nick: m.nickname.id }, group_id: g.id, idol_id: m.id, likes: Math.round(rng.range(0.005, 0.02) * (fans + 50)) });
    }
    const rel = g.last_release_week !== null && state.week - g.last_release_week <= 3 ? state.releases[g.release_ids[g.release_ids.length - 1]!] : undefined;
    if (rel) {
      const key = rel.score.total >= 70 ? rng.pick(['feed.net.good', 'feed.net.catchy', 'feed.net.visual']) : rng.pick(NETIZEN);
      post(state, { kind: 'netizen', key, vars: { group: g.name, title: rel.title }, group_id: g.id, likes: rng.int(5, 900) });
    }
    // event fans: ulang tahun anggota & anniversary
    const { weekOfYear } = calendar(state.week);
    for (const m of members(state, g))
      if (m.birthday_week === weekOfYear) {
        post(state, { kind: 'fan', key: 'feed.fan.birthday', vars: { name: idolTag(state, m), fandom: g.fandom_name }, group_id: g.id, idol_id: m.id, likes: Math.round(fans * 0.05) + 10 });
        g.fans.loyalty = clamp(g.fans.loyalty + 2, 0, 100);
        m.condition.mood += 10;
      }
    if (g.debut_week !== null && g.debut_week > 0 && state.week > g.debut_week && (state.week - g.debut_week) % 48 === 0)
      post(state, { kind: 'official', key: 'feed.official.anniversary', vars: { group: g.name, years: (state.week - g.debut_week) / 48 }, group_id: g.id, likes: Math.round(fans * 0.1) });
  }
  // berita industri & tren
  const winners = state.show_results.filter((s) => s.week === state.week);
  if (winners.length) {
    const s = rng.pick(winners);
    const r = state.releases[s.winner_release]!;
    post(state, { kind: 'news', key: 'feed.news.win', vars: { group: state.groups[r.group_id]!.name, title: r.title, show: s.show }, group_id: r.group_id, likes: rng.int(100, 5000) });
  }
  const top = state.charts.melodyon?.entries[0];
  if (top && rng.chance(0.5)) {
    const r = state.releases[top.release_id]!;
    post(state, { kind: 'news', key: 'feed.news.chart', vars: { group: state.groups[r.group_id]!.name, title: r.title }, group_id: r.group_id, likes: rng.int(100, 8000) });
  }
  if (rng.chance(0.4)) {
    const t = topTrends(state);
    post(state, { kind: 'trend', key: 'feed.trend', vars: { concept: t.concepts[0]!, genre: t.genres[0]! }, likes: rng.int(500, 20000) });
  }
}

/** Posting resmi dari pemain (SPEC §10.2). */
export function officialPost(state: GameState, groupId: ID, kind: 'selca' | 'teaser' | 'thanks' | 'live'): void {
  const g = state.groups[groupId];
  if (!g || g.agency_id !== state.player_agency_id) throw new GameError('err.notFound');
  if (!hasUnlock(state, 'sns')) throw new GameError('err.locked', { feature: 'sns' });
  const posted = state.feed.filter((f) => f.week === state.week && f.kind === 'official' && f.group_id === groupId).length;
  if (posted >= 3) throw new GameError('err.postLimit');
  post(state, { kind: 'official', key: `feed.official.${kind}`, vars: { group: g.name }, group_id: g.id, likes: Math.round(groupFans(g) * 0.08) + 20 });
  g.buzz = clamp(g.buzz + 1.5, 0, 100);
  g.fans.mood = clamp(g.fans.mood + 2, 0, 100);
  addFans(g.fans, 'casual', 50 + g.fans.casual * 0.002);
}

// ---------- Tawaran individu (SPEC §9.4, solusi K12: semua anggota bisa dapat) ----------
const OFFER_RULES: { kind: Offer['kind']; stat: 'acting' | 'vocal' | 'mc' | 'visual' | 'variety' | 'fashion'; min: number; fee: number; weeks: number; unlock: string }[] = [
  { kind: 'movie', stat: 'acting', min: 55, fee: 90_000_000, weeks: 10, unlock: 'individual' },
  { kind: 'fashion_week', stat: 'fashion', min: 50, fee: 35_000_000, weeks: 1, unlock: 'variety' },
  { kind: 'web_drama', stat: 'acting', min: 30, fee: 12_000_000, weeks: 4, unlock: 'variety' },
  { kind: 'reality', stat: 'variety', min: 35, fee: 15_000_000, weeks: 4, unlock: 'variety' },
  { kind: 'dj', stat: 'mc', min: 40, fee: 6_000_000, weeks: 8, unlock: 'variety' },
  { kind: 'voice', stat: 'acting', min: 35, fee: 8_000_000, weeks: 2, unlock: 'variety' },
  { kind: 'magazine', stat: 'visual', min: 40, fee: 10_000_000, weeks: 1, unlock: 'debut' },
  { kind: 'drama', stat: 'acting', min: 40, fee: 40_000_000, weeks: 8, unlock: 'individual' },
  { kind: 'ost', stat: 'vocal', min: 50, fee: 15_000_000, weeks: 2, unlock: 'individual' },
  { kind: 'mc', stat: 'mc', min: 60, fee: 8_000_000, weeks: 6, unlock: 'individual' },
  { kind: 'model', stat: 'visual', min: 55, fee: 25_000_000, weeks: 2, unlock: 'variety' },
  { kind: 'cf', stat: 'visual', min: 45, fee: 60_000_000, weeks: 1, unlock: 'variety' },
  { kind: 'musical', stat: 'vocal', min: 55, fee: 30_000_000, weeks: 6, unlock: 'individual' },
  { kind: 'variety', stat: 'variety', min: 45, fee: 6_000_000, weeks: 1, unlock: 'variety' },
  { kind: 'radio', stat: 'variety', min: 30, fee: 2_000_000, weeks: 1, unlock: 'variety' },
];

export function generateOffers(state: GameState, report: WeekReport): void {
  state.offers = state.offers.filter((o) => o.active_until !== undefined || o.expires_week >= state.week);
  const rng = rngFor(state, state.week, 'offers');
  const a = player(state);
  for (const i of Object.values(state.idols)) {
    if (i.agency_id !== a.id || i.status !== 'active') continue;
    if (state.offers.some((o) => o.idol_id === i.id)) continue;
    for (const r of OFFER_RULES) {
      if (!hasUnlock(state, r.unlock) || i.stats[r.stat] < r.min) continue;
      const fameBoost = Math.min(1, Math.log10(1 + i.personal_fame) / 6);
      const p = 0.004 + fameBoost ** 2 * 0.07 + (i.stats[r.stat] - r.min) / 900 + a.staff.manager * 0.005;
      if (!rng.chance(p)) continue;
      const fee = Math.round((r.fee * (0.6 + fameBoost * 2) * (0.8 + a.reputation / 250)) / 100_000) * 100_000;
      state.offers.push({ id: uid(state, 'o'), idol_id: i.id, kind: r.kind, fee, weeks: r.weeks, fame: Math.round(fee / 2000), expires_week: state.week + 2, created: state.week });
      report.lines.push({ key: 'rep.offer', vars: { name: idolTag(state, i), kind: r.kind } });
      break;
    }
  }
}

export function acceptOffer(state: GameState, offerId: ID): void {
  const o = state.offers.find((x) => x.id === offerId);
  if (!o || o.active_until !== undefined) throw new GameError('err.notFound');
  const i = state.idols[o.idol_id];
  if (!i || !isAvailable(i)) throw new GameError('err.unavailable');
  o.active_until = state.week + o.weeks;
  addLog(state, 'log.offerAccepted', { name: idolTag(state, i), kind: o.kind });
}

export function declineOffer(state: GameState, offerId: ID): void {
  state.offers = state.offers.filter((o) => o.id !== offerId);
}

/** Tawaran berjalan: stamina turun tiap minggu, bayaran & fame saat selesai. */
export function progressOffers(state: GameState, report: WeekReport): void {
  for (const o of [...state.offers]) {
    if (o.active_until === undefined) continue;
    const i = state.idols[o.idol_id];
    if (!i) {
      state.offers = state.offers.filter((x) => x !== o);
      continue;
    }
    i.condition.stamina -= 6;
    i.condition.stress += stressGain(i, 2);
    if (state.week >= o.active_until) {
      addMoney(state, state.player_agency_id, o.fee, 'individual');
      // hasil kegiatan (rating, penonton, eksemplar…) menentukan seberapa besar fame yang didapat
      const rule = OFFER_RULES.find((r) => r.kind === o.kind);
      const work = recordWork(state, report, { kind: o.kind, idols: [i], stat: (rule?.stat ?? 'visual') as StatKey, fee: o.fee });
      const fame = Math.round(o.fame * (work ? GRADE_MULT[work.grade] : 1));
      i.personal_fame += fame;
      const g = i.group_ids.map((id) => state.groups[id]).find(Boolean);
      if (g) {
        g.fans.general += fame * 4;
        addFans(g.fans, 'casual', fame * 0.3);
      }
      // karya untuk award: film & web drama dihitung sebagai drama, DJ radio sebagai radio, majalah/fashion week sebagai model
      const workKind = ({ movie: 'drama', web_drama: 'drama', dj: 'radio', magazine: 'model', fashion_week: 'model', reality: 'variety', voice: 'ost' } as Partial<Record<Offer['kind'], Offer['kind']>>)[o.kind] ?? o.kind;
      addWork(i, workKind);
      if (o.kind === 'drama' || o.kind === 'musical' || o.kind === 'movie' || o.kind === 'web_drama' || o.kind === 'voice') i.stats.acting = Math.min(i.potential.acting, i.stats.acting + (o.kind === 'movie' ? 5 : 3));
      if (o.kind === 'mc' || o.kind === 'dj') i.stats.mc = Math.min(i.potential.mc, i.stats.mc + 3);
      if (o.kind === 'model' || o.kind === 'cf' || o.kind === 'magazine' || o.kind === 'fashion_week') i.stats.fashion = Math.min(i.potential.fashion, i.stats.fashion + 2);
      if (o.kind === 'reality') i.stats.variety = Math.min(i.potential.variety, i.stats.variety + 3);
      gainExp(state, 10, report);
      report.lines.push({ key: 'rep.offerDone', vars: { name: idolTag(state, i), kind: o.kind, fee: o.fee } });
      state.offers = state.offers.filter((x) => x !== o);
    }
  }
}

// ---------- Skandal (dipakai events.ts) ----------
export function pushScandal(state: GameState, type: string, idolId: ID | undefined, groupId: ID | undefined, severity: number): void {
  const rng = rngFor(state, state.week, `scandal|${type}|${idolId ?? groupId}`);
  const idol = idolId ? state.idols[idolId] : undefined;
  state.events.push({
    id: uid(state, 'e'),
    week: state.week,
    type,
    key: `event.${type}`,
    vars: { name: idol?.stage_name ?? '', group: groupId ? (state.groups[groupId]?.name ?? '') : '' },
    choices: crisisChoices(state),
    deadline: state.week + 1,
    idol_id: idolId,
    group_id: groupId,
    severity,
    truth: rng.chance(type === 'dating' ? 0.5 : type === 'old_post' ? 0.6 : 0.35),
  });
  publishScandal(state, state.events[state.events.length - 1]!);
}

export function crisisChoices(state: GameState) {
  const c = [
    { id: 'deny', key: 'choice.deny' },
    { id: 'apologize', key: 'choice.apologize' },
    { id: 'silent', key: 'choice.silent' },
    { id: 'hiatus', key: 'choice.hiatus' },
  ];
  if (player(state).staff.legal > 0) c.splice(3, 0, { id: 'sue', key: 'choice.sue' });
  return c;
}
