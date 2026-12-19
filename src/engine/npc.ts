// AI agensi NPC mingguan (SPEC §11.3) + kalender comeback industri.
import { npcNames } from '@/data/catalog';
import { addLog, addMoney, avg, balance, calendar, clamp, rngFor } from './core';
import { computeScore, createRelease, randomTitle, takenTitles, competitionPenalty, availableThemes, themeFit } from './comeback';
import { createNpcGroup } from './world';
import { defaultLines, members } from './group';
import { generateIdol, idolTag } from './idol';
import { shiftTrends, topTrends, trendMatch } from './market';
import { post } from './fandom';
import { saturation } from './fans';
import { CONCEPTS, GENRES, type Agency, type Concept, type GameState, type Genre, type Group, type WeekReport } from './types';

const GAP: Record<NonNullable<Agency['personality']>, number> = { aggressive: 13, perfectionist: 22, opportunist: 15, specialist: 18 };

function quality(state: GameState, a: Agency, rngv: number): number {
  const staff = Object.values(a.staff).reduce((s, x) => s + x, 0) / 12;
  const money = Math.log10(Math.max(1, a.money)) - 8; // 0.5 M ≈ 0.7
  return clamp(30 + a.reputation * 0.35 + staff * 4 + money * 4 + rngv, 20, 95);
}

function planComebacks(state: GameState, a: Agency): void {
  const rng = rngFor(state, state.week, `npcplan|${a.id}`);
  const groups = Object.values(state.groups).filter((g) => g.agency_id === a.id && (g.status === 'active' || (g.status === 'predebut' && g.debut_week !== null)));
  for (const g of groups) {
    if (state.npc_plans.some((p) => p.group_id === g.id)) continue;
    const gap = GAP[a.personality ?? 'specialist'] + rng.int(-3, 6);
    const since = g.last_release_week === null ? 999 : state.week - g.last_release_week;
    const debutDue = g.status === 'predebut' && g.debut_week !== null && g.debut_week <= state.week + 4;
    if (since < gap && !debutDue) continue;
    // pilih minggu 4–8 ke depan
    let best = state.week + 4 + rng.int(0, 4);
    if (a.personality === 'perfectionist') {
      let bestLoad = Infinity;
      for (let w = state.week + 4; w <= state.week + 8; w++) {
        const load = state.npc_plans.filter((p) => Math.abs(p.week - w) <= 1).reduce((s, p) => s + p.quality, 0);
        if (load < bestLoad) {
          bestLoad = load;
          best = w;
        }
      }
    }
    const trends = topTrends(state);
    const concept: Concept = a.personality === 'opportunist' ? trends.concepts[0]! : rng.chance(0.6) ? g.identity_concept : rng.pick(CONCEPTS);
    const genre: Genre = a.personality === 'opportunist' ? trends.genres[0]! : rng.pick(GENRES);
    state.npc_plans.push({ agency_id: a.id, group_id: g.id, week: best, quality: Math.round(quality(state, a, rng.range(-8, 8))), concept, genre });
  }
}

function releaseNpc(state: GameState, plan: GameState['npc_plans'][number], report: WeekReport): void {
  const g = state.groups[plan.group_id];
  const a = state.agencies[plan.agency_id];
  if (!g || !a || g.status === 'disbanded') return;
  const rng = rngFor(state, state.week, `npcrel|${g.id}`);
  const ms = members(state, g);
  const themes = availableThemes(state);
  const theme = themes.reduce((best, t) => (themeFit(plan.concept, t) > themeFit(plan.concept, best) ? t : best), rng.pick(themes));
  const score = computeScore(
    state,
    g,
    {
      demo: { quality: plan.quality, hook: clamp(plan.quality + rng.int(-15, 10), 5, 99), genre: plan.genre },
      concept: plan.concept,
      theme,
      lines: defaultLines(state, g),
      difficulty: clamp(Math.round(avg(ms.map((m) => m.stats.dance)) / 18), 1, 5),
      styling: clamp(plan.quality + rng.int(-10, 5), 0, 100),
      mvTier: a.tier === 'big' ? 5 : a.tier === 'small' ? 2 : 3,
      prerelease: { teaser: true, medley: a.tier !== 'small', challenge: a.tier === 'big' },
    },
    competitionPenalty(state, state.week, g.id),
  );
  const format = rng.pick(g.release_ids.length % 3 === 2 ? (['full', 'mini'] as const) : (['mini', 'single', 'digital_single'] as const));
  const r = createRelease(state, g, { title: plan.title ?? randomTitle(rng, { album: format === 'mini' || format === 'full', taken: takenTitles(state) }), format, concept: plan.concept, theme, genre: plan.genre, score, versions: a.tier === 'big' ? 3 : 1 });
  // lagu dari karya yang dibeli dari member agensi pemain → kredit penciptanya
  const cr = plan.creation_id ? (state.creations ?? []).find((c) => c.id === plan.creation_id) : undefined;
  if (cr) { cr.release_id = r.id; if (cr.kind !== 'choreo') r.producer_id = cr.idol_id; }
  // agensi asing & besar sesekali rilis untuk pasar Jepang / global
  const roll = rng();
  r.market = a.home === 'CN' ? (roll < 0.85 ? 'CN' : 'KR') : a.tier === 'jp' ? 'JP' : a.tier === 'overseas' ? 'GLOBAL' : a.tier === 'foreign' ? (roll < 0.35 ? 'JP' : roll < 0.6 ? 'GLOBAL' : 'KR') : a.tier === 'big' ? (roll < 0.12 ? 'JP' : roll < 0.24 ? 'GLOBAL' : 'KR') : roll < 0.05 ? 'JP' : 'KR';
  const cost = (a.tier === 'big' ? 800 : a.tier === 'small' ? 60 : 250) * 1_000_000;
  addMoney(state, a.id, -cost, 'production');
  g.buzz = clamp(g.buzz + 15, 0, 100);
  post(state, { kind: 'news', key: 'feed.news.comeback', vars: { group: g.name, title: r.title }, group_id: g.id, likes: Math.round(g.fans.core * 0.05) + 50 });
  // grup besar dengan skor tinggi bisa memicu tren
  if (a.tier === 'big' && score.total >= 80) {
    for (const m of ['KR', 'SEA'] as const) state.trends[m].next_shift = Math.min(state.trends[m].next_shift, state.week + 1);
    shiftTrends(state, { concept: plan.concept, genre: plan.genre });
  }
  void report;
}

/** Simulasi semua agensi NPC satu minggu. */
export function simulateNpcs(state: GameState, report: WeekReport): void {
  // rilis yang jatuh minggu ini
  for (const plan of state.npc_plans.filter((p) => p.week === state.week)) releaseNpc(state, plan, report);
  state.npc_plans = state.npc_plans.filter((p) => p.week > state.week);
  const { weekOfYear, weekOfMonth } = calendar(state.week);
  for (const a of Object.values(state.agencies)) {
    if (a.is_player || a.bankrupt) continue;
    const rng = rngFor(state, state.week, `npc|${a.id}`);
    planComebacks(state, a);
    // latihan & promosi otomatis grup NPC
    for (const g of Object.values(state.groups).filter((x) => x.agency_id === a.id && x.status !== 'disbanded')) {
      for (const m of members(state, g))
        for (const k of ['vocal', 'dance', 'rap', 'stage', 'variety'] as const) m.stats[k] = Math.min(m.potential[k], m.stats[k] + rng.range(0, 0.25));
      if (g.status === 'active' && g.last_release_week !== null && state.week - g.last_release_week < 4) g.fans.general += Math.round(Math.min(groupScale(g) * 0.02, 40_000) * saturation(g.fans));
    }
    // keuangan bulanan sederhana
    if (weekOfMonth === 4) {
      const roster = Object.values(state.idols).filter((i) => i.agency_id === a.id).length;
      addMoney(state, a.id, -(roster * 1_500_000 + (a.tier === 'big' ? 400e6 : a.tier === 'mid' ? 80e6 : 15e6)), 'opex');
    }
    a.negative_weeks = a.money < 0 ? a.negative_weeks + 1 : 0;
    if (a.negative_weeks >= 12) {
      a.bankrupt = true;
      for (const g of Object.values(state.groups)) if (g.agency_id === a.id) g.status = 'disbanded';
      addLog(state, 'log.npcBankrupt', { agency: a.name });
      post(state, { kind: 'news', key: 'feed.news.bankrupt', vars: { agency: a.name }, likes: rng.int(500, 5000) });
      continue;
    }
    // rekrut trainee (bersaing dengan pemain untuk kandidat)
    const trainees = Object.values(state.idols).filter((i) => i.agency_id === a.id && i.status === 'trainee');
    if (trainees.length < a.trainee_target && rng.chance(0.08)) {
      const stolen = state.candidates.length && rng.chance(0.15) ? state.candidates[0] : undefined;
      if (stolen) {
        const i = state.idols[stolen]!;
        i.agency_id = a.id;
        i.status = 'trainee';
        state.candidates = state.candidates.filter((c) => c !== stolen);
        report.lines.push({ key: 'rep.candidateStolen', vars: { name: idolTag(state, i), agency: a.name } });
      } else {
        const i = generateIdol(state, rng, { agencyId: a.id, quality: a.reputation / 120, status: 'trainee' });
        state.idols[i.id] = i;
      }
    }
    // debut grup baru (2–4 per tahun di seluruh industri)
    if (weekOfYear % 12 === 6 && rng.chance(a.tier === 'big' ? 0.35 : a.tier === 'mid' ? 0.2 : 0.08)) {
      const used = new Set(Object.values(state.groups).map((g) => g.name));
      const name = npcNames().group_names.find((n) => !used.has(n)) ?? `${rng.pick(npcNames().group_names)} ${calendar(state.week).year}`;
      const g = createNpcGroup(state, rng, a, name, a.tier === 'big' ? 0.75 : a.tier === 'mid' ? 0.5 : 0.3, 0);
      g.status = 'predebut';
      g.debut_week = state.week + rng.int(4, 8);
      g.fans.core = Math.round(g.fans.core * 0.2);
      g.fans.casual = Math.round(g.fans.casual * 0.2);
      addLog(state, 'log.npcNewGroup', { agency: a.name, group: g.name });
    }
    // kontrak 7 tahun berakhir → perpanjang atau bubar
    for (const g of Object.values(state.groups).filter((x) => x.agency_id === a.id && x.status === 'active'))
      if (g.contract_end_week !== null && state.week >= g.contract_end_week) {
        if (rng.chance(0.55)) g.contract_end_week = state.week + 48 * 3;
        else {
          g.status = 'disbanded';
          post(state, { kind: 'news', key: 'feed.news.disband', vars: { group: g.name }, group_id: g.id, likes: Math.round(g.fans.core * 0.2) });
          addLog(state, 'log.npcDisband', { group: g.name });
        }
      }
  }
  void balance;
  void trendMatch;
}

function groupScale(g: Group): number {
  return g.fans.casual + g.fans.core;
}

/** Comeback NPC yang diumumkan (≤ 4 minggu ke depan) untuk Kalender Industri. */
export function industryCalendar(state: GameState) {
  return state.npc_plans
    .filter((p) => p.week - state.week <= 4)
    .sort((a, b) => a.week - b.week)
    .map((p) => ({ ...p, group: state.groups[p.group_id]?.name ?? '?', agency: state.agencies[p.agency_id]?.name ?? '?' }));
}
