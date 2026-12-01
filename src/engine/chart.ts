// Chart fiktif (SPEC §9.1): streaming domestik, global, fisik mingguan, penjualan minggu pertama.
import { addMoney, balance, clamp, rngFor } from './core';
import { payDebt } from './comeback';
import { trendMatch } from './market';
import { GENERAL_CAP, saturation } from './fans';
import { MARKETS, type ChartEntry, type ChartId, type GameState, type Release, type WeekReport } from './types';

const ACTIVE_WEEKS = 24;

function marketFactor(state: GameState, r: Release): { domestic: number; global: number } {
  const g = state.groups[r.group_id]!;
  let globalFans = 0;
  for (const m of MARKETS) if (m !== 'KR') globalFans += (g.fans.by_country[m] ?? 0) * (1 + Math.max(0, trendMatch(state, r.concept, r.genre, m)));
  return { domestic: 1 + Math.max(-0.3, trendMatch(state, r.concept, r.genre, 'KR') * 0.4), global: globalFans };
}

/** Stream satu minggu = Σ7 hari, decay(day) = decay^day sejak rilis. */
export function weeklyStreams(state: GameState, r: Release): { domestic: number; global: number } {
  const g = state.groups[r.group_id];
  if (!g) return { domestic: 0, global: 0 };
  const age = state.week - r.release_week;
  if (age < 0 || age > ACTIVE_WEEKS) return { domestic: 0, global: 0 };
  const fans = g.fans.casual + g.fans.core;
  const publicPool = g.fans.general + balance.chart.general_public * 0.02;
  const daily = (fans * 0.6 + (publicPool * g.buzz) / 100) * (r.score.total / 100);
  let dec = 0;
  for (let d = 0; d < 7; d++) dec += r.decay ** (age * 7 + d);
  const mf = marketFactor(state, r);
  const rng = rngFor(state, state.week, `stream|${r.id}`);
  const noise = rng.range(0.92, 1.08);
  const fs = balance.release_focus[r.focus ?? 'balanced'].streams * (r.feat ? 1 + Math.min(0.35, r.feat.pop / 2_000_000) : 1);
  return { domestic: Math.round(daily * dec * mf.domestic * noise * fs), global: Math.round(((mf.global * 0.6 + publicPool * 0.05) * (r.score.total / 100)) * dec * noise * fs) };
}

function rank(state: GameState, chart: ChartId, values: { release_id: string; value: number }[]): void {
  const prev = state.charts[chart];
  const prevRank = new Map(prev?.entries.map((e) => [e.release_id, e.rank]));
  const entries: ChartEntry[] = values
    .filter((v) => v.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, balance.chart.chart_size)
    .map((v, i) => ({ ...v, rank: i + 1, prev_rank: prevRank.get(v.release_id) ?? null }));
  state.charts[chart] = { week: state.week, entries };
  for (const e of entries) {
    const r = state.releases[e.release_id]!;
    r.peak[chart] = Math.min(r.peak[chart] ?? 999, e.rank);
  }
}

/** Hitung semua chart minggu ini + pendapatan streaming. */
export function updateCharts(state: GameState, report: WeekReport): void {
  const dom: { release_id: string; value: number }[] = [];
  const glob: { release_id: string; value: number }[] = [];
  const phys: { release_id: string; value: number }[] = [];
  const first: { release_id: string; value: number }[] = [];
  for (const r of Object.values(state.releases)) {
    const age = state.week - r.release_week;
    if (age < 0 || age > ACTIVE_WEEKS) continue;
    const s = weeklyStreams(state, r);
    r.weekly_streams.push(s.domestic + s.global);
    r.streams_total += s.domestic + s.global;
    const fm = balance.release_focus[r.focus ?? 'balanced'];
    r.mv_views += Math.round(((s.domestic + s.global) * 0.4 * fm.mv) / fm.streams);
    dom.push({ release_id: r.id, value: s.domestic });
    glob.push({ release_id: r.id, value: s.global });
    const g = state.groups[r.group_id]!;
    if (age === 0) first.push({ release_id: r.id, value: r.first_week_sales });
    else if (r.format !== 'digital_single' && r.format !== 'ost') {
      const sales = Math.round((g.fans.core * 0.05 + g.fans.casual * 0.004) * Math.exp(-age / 3) * (0.5 + r.score.total / 100) * fm.sales);
      r.weekly_sales.push(sales);
      r.physical_total += sales;
      const rev = sales * balance.economy.album_price * balance.economy.album_agency_cut;
      addMoney(state, g.agency_id, rev, 'album');
      r.revenue += rev;
    }
    phys.push({ release_id: r.id, value: r.weekly_sales[r.weekly_sales.length - 1] ?? 0 });
    const streamRev = (s.domestic + s.global) * balance.economy.stream_value;
    const share = g.project_shares;
    if (share) for (const [aid, p] of Object.entries(share)) addMoney(state, aid, streamRev * p, 'streaming');
    else addMoney(state, g.agency_id, streamRev, 'streaming');
    r.revenue += streamRev;
    payDebt(state, g, streamRev);
  }
  rank(state, 'melodyon', dom);
  rank(state, 'global', glob);
  rank(state, 'cirque', phys);
  rank(state, 'hansales', first);
  // poin tahunan untuk award: peringkat MelodyOn & Global
  for (const c of ['melodyon', 'global'] as const)
    for (const e of state.charts[c]!.entries) {
      const g = state.groups[state.releases[e.release_id]!.group_id];
      if (g) g.year_points += (balance.chart.chart_size + 1 - e.rank) * (c === 'melodyon' ? 1 : 0.5);
    }
  // paparan chart: lagu di Top 50 menarik pendengar baru
  for (const e of state.charts.melodyon!.entries) {
    const g = state.groups[state.releases[e.release_id]!.group_id];
    if (!g) continue;
    const sat = saturation(g.fans);
    g.fans.general = Math.min(GENERAL_CAP, g.fans.general + Math.round(Math.min(e.value * 0.03, 60_000) * sat));
    g.fans.casual += Math.round((balance.chart.chart_size + 1 - e.rank) * 12 * sat);
  }
  // riwayat mingguan rilis pemain (dashboard hasil)
  const rankOf = (c: 'melodyon' | 'global', id: string) => state.charts[c]!.entries.find((e) => e.release_id === id)?.rank ?? 0;
  for (const r of Object.values(state.releases)) {
    const age = state.week - r.release_week;
    if (r.agency_id !== state.player_agency_id || age < 0 || age > ACTIVE_WEEKS) continue;
    (r.weekly_rank ??= []).push(rankOf('melodyon', r.id));
    (r.weekly_global_rank ??= []).push(rankOf('global', r.id));
    (r.weekly_mv ??= []).push(r.mv_views);
  }
  // laporan untuk pemain
  for (const e of state.charts.melodyon!.entries) {
    const r = state.releases[e.release_id]!;
    if (r.agency_id === state.player_agency_id)
      report.lines.push({ key: 'rep.chart', vars: { title: r.title, rank: e.rank, prev: e.prev_rank ?? 0 } });
  }
}

/** Perfect All-Kill: #1 di semua chart streaming & penjualan sekaligus. */
export function isAllKill(state: GameState, releaseId: string): boolean {
  return (['melodyon', 'global', 'cirque'] as const).every((c) => state.charts[c]?.entries[0]?.release_id === releaseId);
}

export function clampRank(n: number) {
  return clamp(n, 1, 999);
}
