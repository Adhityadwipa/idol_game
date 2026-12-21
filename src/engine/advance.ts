// advanceWeek: urutan resolusi tiap minggu (SPEC §4.2).
import { weeklyAgency } from './agency';
import { isAllKill, rollChartEvents, updateCharts } from './chart';
import { advanceProductions } from './comeback';
import { rollIdolWishes } from './wishes';
import { rollFanMoments, runStarchat } from './fanlife';
import { autoRefillStamina, planAutoTraining } from './training';
import { returnFromHiatus } from './hiatus';
import { ensureRegionalArtists, npcCollabs, progressCollabs, rollCollabOffers } from './collab';
import { ensureCnWorld } from './world';
import { balance, calendar, player } from './core';
import { expireEvents, rollEvents } from './events';
import { monthlyEvaluation } from './evaluation';
import { payHoldings } from './holdings';
import { runLabel } from './label';
import { runHub } from './hub';
import { runNews } from './news';
import { runManagers } from './managers';
import { applyGroupPromo, generateFeed, generateOffers, progressOffers, updateFandom, post } from './fandom';
import { checkBankruptcy, closeMonth } from './finance';
import { achieve, gainExp } from './levels';
import { shiftTrends } from './market';
import { runMusicShows } from './musicshow';
import { simulateNpcs } from './npc';
import { expireCandidates, finishAudition } from './recruit';
import { rollProjectRenewals } from './renewal';
import { expireProjectGroups, rollAwardInvite, rollSurvivalInvite, runAwards, runConcerts, runSurvival } from './stage';
import { rewardOutfit } from './style';
import { applyTraining, updateConditions } from './training';
import { runShop, socialTime } from './shop';
import { weeklyBonds } from './romance';
import { rollBrandOffers, runBrands } from './brands';
import { rollPromoOffers, runGigs } from './gigs';
import { computeBrandRep } from './reputation';
import { rollDemoOffers } from './demos';
import { rollCreationOffers } from './creations';
import type { GameState, WeekReport } from './types';

export function advanceWeek(state: GameState): WeekReport {
  const a = player(state);
  const moneyBefore = a.money;
  // pertumbuhan fans grup pemain dalam seminggu diredam (NPC tidak) agar persaingan lebih ketat
  const fanSnap = Object.values(state.groups).filter((g) => g.agency_id === a.id).map((g) => ({ g, general: g.fans.general, core: g.fans.core, casual: g.fans.casual, bc: { ...g.fans.by_country } }));
  const report: WeekReport = { week: state.week, money_delta: 0, fans_delta: 0, lines: [], new_events: [] };
  ensureRegionalArtists(state);
  ensureCnWorld(state);

  // 1. aktivitas pemain: latihan, tawaran, promosi, produksi, konser, kolab
  applyTraining(state, report);
  progressOffers(state, report);
  applyGroupPromo(state, report);
  runShop(state, report);
  runGigs(state, report);
  runBrands(state, report);
  rollBrandOffers(state, report);
  rollPromoOffers(state, report);
  socialTime(state);
  weeklyBonds(state, report);
  for (const r of advanceProductions(state)) {
    report.lines.push({ key: 'rep.release', vars: { title: r.title, grade: r.score.grade, score: r.score.total }, group_id: r.group_id });
    // reputasi agensi tumbuh dari rilis yang bagus (memperbaiki kualitas audisi & tawaran)
    a.reputation = Math.min(100, a.reputation + Math.max(0.5, Math.min(4, (r.score.total - 30) / 8)));
    gainExp(state, 50 + r.score.total, report);
    const g = state.groups[r.group_id]!;
    if (g.debut_week === state.week) {
      achieve(state, 'debut', report, 80);
      post(state, { kind: 'news', key: 'feed.news.debut', vars: { group: g.name, title: r.title }, group_id: g.id, likes: 300 });
    } else post(state, { kind: 'news', key: 'feed.news.comeback', vars: { group: g.name, title: r.title }, group_id: g.id, likes: 300 });
  }
  runConcerts(state, report);
  progressCollabs(state, report);

  // 2. kondisi idol
  updateConditions(state, report);

  // 3. event acak berbasis kondisi
  expireEvents(state, report);
  rollEvents(state, report);

  // 4. agensi NPC
  simulateNpcs(state, report);
  npcCollabs(state, report);
  rollCollabOffers(state, report);
  rollIdolWishes(state, report);

  // 5. chart
  rollChartEvents(state, report);
  rollDemoOffers(state, report);
  rollCreationOffers(state, report);
  for (const e of (state.chart_events ?? []).filter((x) => x.start === state.week)) {
    const r = state.releases[e.release_id];
    const g = r ? state.groups[r.group_id] : undefined;
    if (r && g) post(state, { kind: 'news', key: e.sign > 0 ? 'feed.news.chartSurge' : 'feed.news.chartDrop', vars: { title: r.title, group: g.name, ev: e.kind }, group_id: g.id, likes: Math.round(2000 + g.buzz * 300) });
  }
  updateCharts(state, report);

  // 6. music show
  runMusicShows(state, report);

  // 7. fans, feed SNS, berita, tawaran
  updateFandom(state, report);
  generateFeed(state);
  generateOffers(state, report);

  // kalender industri tahunan
  runSurvival(state, report);
  runAwards(state, report);
  expireProjectGroups(state);
  rollProjectRenewals(state);
  weeklyAgency(state, report);
  payHoldings(state, report);
  for (const m of shiftTrends(state)) report.lines.push({ key: 'rep.trendShift', vars: { market: m } });

  // 8. keuangan; tutup bulan di minggu ke-4
  const { weekOfMonth } = calendar(state.week);
  if (weekOfMonth === 4) {
    monthlyEvaluation(state, report);
    if (report.evaluation?.length) gainExp(state, 20, report);
    closeMonth(state, report);
  }
  checkBankruptcy(state, report);

  runStarchat(state, report);

  // stamina otomatis penuh bila ada yang < 50% dan uang cukup
  autoRefillStamina(state, report);

  // 9. pencapaian & unlock
  checkAchievements(state, report);

  // 10. simpan
  expireCandidates(state);
  const gm = balance.fans.player_gain_mult;
  for (const { g, general, core, casual, bc } of fanSnap) {
    if (g.fans.general > general) g.fans.general = general + (g.fans.general - general) * gm;
    if (g.fans.core > core) g.fans.core = core + (g.fans.core - core) * gm;
    if (g.fans.casual > casual) g.fans.casual = casual + (g.fans.casual - casual) * gm;
    for (const [m, v] of Object.entries(g.fans.by_country) as [keyof typeof bc, number][]) if (v > (bc[m] ?? 0)) g.fans.by_country[m] = (bc[m] ?? 0) + (v - (bc[m] ?? 0)) * gm;
  }
  report.money_delta = player(state).money - moneyBefore;
  state.week += 1;
  finishAudition(state);
  const hadPromo = Object.entries(state.group_promo).some(([gid, k]) => state.groups[gid]?.agency_id === state.player_agency_id && k.length) ||
    Object.entries(state.show_attendance).some(([gid, k]) => state.groups[gid]?.agency_id === state.player_agency_id && k.length);
  state.group_promo = {};
  state.promo_extra = {};
  state.show_attendance = {};
  if (hadPromo) report.lines.push({ key: 'rep.promoReset', vars: {} });
  rollAwardInvite(state, report);
  rollFanMoments(state);
  returnFromHiatus(state);
  planAutoTraining(state);
  rollSurvivalInvite(state, report);
  runManagers(state, report);
  runLabel(state, report);
  runNews(state);
  runHub(state, report);
  if (calendar(state.week).weekOfMonth === 1) {
    const rep = computeBrandRep(state);
    const top = rep.groups[0] ? state.groups[rep.groups[0].id]?.name : undefined;
    if (top) report.lines.push({ key: 'rep.brandRep', vars: { group: top } });
  }
  // pilihan acara musik hanya berlaku untuk grup yang masih promosi
  for (const gid of Object.keys(state.show_attendance)) {
    const g = state.groups[gid];
    if (!g || g.last_release_week === null || state.week - g.last_release_week >= 4) delete state.show_attendance[gid];
  }
  state.last_report = report;
  compact(state);
  return report;
}

/** Ringkas data lama agar ukuran save tetap kecil. */
function compact(state: GameState): void {
  for (const r of Object.values(state.releases))
    if (r.agency_id !== state.player_agency_id && state.week - r.release_week > 30 && r.weekly_streams.length) {
      r.weekly_streams = [];
      r.weekly_sales = [];
    }
  // rilis NPC lebih dari 3 tahun dihapus (pemain disimpan untuk diskografi)
  for (const r of Object.values(state.releases))
    if (r.agency_id !== state.player_agency_id && state.week - r.release_week > 144) {
      const g = state.groups[r.group_id];
      if (g) g.release_ids = g.release_ids.filter((x) => x !== r.id);
      delete state.releases[r.id];
    }
  for (const i of Object.values(state.idols)) if (i.status === 'left' && i.agency_id === null && !i.group_ids.length && !i.past_groups?.length) delete state.idols[i.id];
}

function checkAchievements(state: GameState, report: WeekReport): void {
  const a = player(state);
  for (const e of state.charts.melodyon?.entries.slice(0, 20) ?? [])
    if (state.releases[e.release_id]?.agency_id === a.id) a.reputation = Math.min(100, a.reputation + (e.rank <= 10 ? 0.4 : 0.15));
  for (const r of Object.values(state.releases)) {
    if (r.agency_id !== state.player_agency_id) continue;
    if (r.peak.melodyon === 1) achieve(state, 'chart_no1', report, 80);
    if ((r.peak.melodyon ?? 999) <= 10) achieve(state, 'chart_top10', report, 40);
    if (r.physical_total >= 1_000_000 && achieve(state, 'million_seller', report, 200)) {
      if (!state.unlocked_themes.includes('luxury')) state.unlocked_themes.push('luxury');
      rewardOutfit(state, 'trophy', report);
    }
    if (isAllKill(state, r.id)) achieve(state, 'all_kill', report, 150);
    const age = state.week - r.release_week;
    if (age >= 8 && (state.charts.melodyon?.entries.find((e) => e.release_id === r.id)?.rank ?? 999) <= 10) achieve(state, 'chart_reverse', report, 120);
  }
  if (state.counters.trophies_total >= 10 && achieve(state, 'trophies_10', report, 100)) rewardOutfit(state, 'trophy', report);
  if (Object.keys(state.achievements).length >= 5 && achieve(state, 'achiever', report, 30)) rewardOutfit(state, 'achievement', report);
  if (Object.values(state.idols).filter((i) => i.agency_id === state.player_agency_id && i.status === 'trainee').length >= 3)
    achieve(state, 'three_trainees', report, 20);
}
