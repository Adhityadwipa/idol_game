// Chart fiktif (SPEC §9.1): streaming domestik, global, fisik mingguan, penjualan minggu pertama.
import { albumNet, boxAgain } from './brand';
import { chartEventDefs } from '@/data/catalog';
import { addMoney, balance, clamp, rngFor, uid } from './core';
import { payDebt } from './comeback';
import { trendMatch } from './market';
import { GENERAL_CAP, saturation } from './fans';
import { MARKETS, type ChartEntry, type ChartId, type GameState, type Release, type WeekReport } from './types';

const ACTIVE_WEEKS = 24;

/** Pengali streaming dari kejadian chart yang sedang aktif untuk lagu ini (1 = tanpa kejadian). */
export function chartEventMult(state: GameState, releaseId: string): number {
  return (state.chart_events ?? []).filter((e) => e.release_id === releaseId).reduce((m, e) => m * e.mult, 1);
}

/**
 * Kejadian chart mingguan: lagu (baru maupun lama) bisa tiba-tiba melonjak/masuk chart lagi karena
 * challenge viral, OST drama, fancam, cover selebritas, meme, dll. — atau jatuh karena skandal, rumor
 * plagiat, penampilan live gagal, gelombang rilisan rival, boikot. Deterministik dari seed.
 */
export function rollChartEvents(state: GameState, report: WeekReport): void {
  const rng = rngFor(state, state.week, 'chart-events');
  // kejadian lama meluruh: pengali kembali menuju 1
  state.chart_events = (state.chart_events ?? [])
    .map((e) => ({ ...e, weeks_left: e.weeks_left - 1, mult: 1 + (e.mult - 1) * 0.7 }))
    .filter((e) => e.weeks_left > 0);
  const defs = chartEventDefs();
  const busy = new Set(state.chart_events.map((e) => e.release_id));
  const releases = Object.values(state.releases).filter((r) => state.week - r.release_week >= 1 && state.week - r.release_week <= 150 && !busy.has(r.id) && state.groups[r.group_id]);
  const charting = new Set((state.charts.melodyon?.entries ?? []).map((e) => e.release_id));
  const pickDef = (sign: 1 | -1, old: boolean) => {
    const pool = defs.filter((d) => d.sign === sign && (!old || d.revive));
    let r = rng.range(0, pool.reduce((s, d) => s + d.weight, 0));
    return pool.find((d) => (r -= d.weight) <= 0) ?? pool[0];
  };
  const fire = (relId: string, sign: 1 | -1) => {
    const r = state.releases[relId]!;
    const old = state.week - r.release_week > ACTIVE_WEEKS;
    const def = pickDef(sign, old);
    if (!def) return;
    const mult = Math.round(rng.range(def.mult[0], def.mult[1]) * 100) / 100;
    const weeks = rng.int(def.weeks[0], def.weeks[1]);
    state.chart_events!.push({ id: uid(state, 'ce'), release_id: relId, kind: def.id, mult, weeks_left: weeks, start: state.week, sign });
    const g = state.groups[r.group_id]!;
    if (sign > 0) g.buzz = clamp(g.buzz + 8, 0, 100);
    if (r.agency_id === state.player_agency_id)
      report.lines.push({ key: sign > 0 ? (old ? 'rep.chartRevive' : 'rep.chartSurge') : 'rep.chartDrop', vars: { title: r.title, group: g.name, ev: def.id }, group_id: g.id });
  };
  // aturan sama untuk semua entitas (pemain & NPC): peluang per lagu kecil, naik sedikit dengan popularitas
  // grup; lagu di chart bisa jatuh, lagu tanpa fans hampir tak pernah viral. Maks 3 kejadian per minggu.
  let fired = 0;
  for (const r of rng.shuffle(releases)) {
    if (fired >= 3) break;
    const g = state.groups[r.group_id]!;
    const pop = Math.log10(1 + (g.fans.core + g.fans.casual) / 20_000);
    if (!rng.chance(clamp(0.004 + pop * 0.006, 0.002, 0.03))) continue;
    fire(r.id, charting.has(r.id) && rng.chance(0.4) ? -1 : 1);
    fired++;
  }
}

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
  const ev = chartEventMult(state, r.id);
  // lagu lama yang viral lagi (역주행): dihitung ulang dengan peluruhan seperti lagu minggu ke-6
  const revived = age > ACTIVE_WEEKS && ev > 1;
  if (age < 0 || (age > ACTIVE_WEEKS && !revived)) return { domestic: 0, global: 0 };
  // lagu kolaborasi: fans grup partner ikut streaming (½ bobot)
  const partners = (r.partner_group_ids ?? []).map((id) => state.groups[id]).filter((x) => !!x);
  const fans = g.fans.casual + g.fans.core + partners.reduce((n, p) => n + (p.fans.casual + p.fans.core) * 0.5, 0);
  const publicPool = g.fans.general + partners.reduce((n, p) => n + p.fans.general * 0.3, 0) + balance.chart.general_public * 0.02;
  // porsi fans di Korea: artis Jepang/global hampir tak diputar di chart Korea, idol Korea mendominasi
  const totalC = Object.values(g.fans.by_country).reduce((n, v) => n + (v ?? 0), 0);
  const krShare = totalC > 0 ? (g.fans.by_country.KR ?? 0) / totalC : 1;
  const daily = (fans * 0.6 + (publicPool * g.buzz) / 100) * (r.score.total / 100) * (0.04 + 0.96 * Math.min(1, krShare * 1.4));
  let dec = 0;
  const effAge = revived ? 6 : age;
  for (let d = 0; d < 7; d++) dec += r.decay ** (effAge * 7 + d);
  dec *= ev;
  const mf = marketFactor(state, r);
  const rng = rngFor(state, state.week, `stream|${r.id}`);
  const noise = rng.range(0.92, 1.08);
  const fs = balance.release_focus[r.focus ?? 'balanced'].streams * (r.feat ? 1 + Math.min(0.35, r.feat.pop / 2_000_000) : 1);
  // pasar rilis: lagu Jepang/global lebih sedikit diputar di Korea, jauh lebih banyak di luar negeri
  const mk = r.market ?? (r.format === 'japanese' ? 'JP' : 'KR');
  const dm = mk === 'KR' ? 1 : mk === 'JP' ? 0.35 : mk === 'CN' ? 0.2 : 0.45;
  // staf marketing pemain: jangkauan pasar luar negeri +10%/level
  const mkt = r.agency_id === state.player_agency_id ? 1 + (state.agencies[r.agency_id]?.staff.marketing ?? 0) * 0.1 : 1;
  const gm = (mk === 'KR' ? 1 : mk === 'JP' ? 1.3 : mk === 'CN' ? 1.2 : 2.2) * mkt;
  // pendengar umum luar negeri hanya ikut bila lagu memang dirilis untuk luar negeri
  const publicAbroad = publicPool * 0.05 * (mk === 'KR' ? 0.15 : 1);
  return { domestic: Math.round(daily * dec * mf.domestic * noise * fs * dm), global: Math.round(((mf.global * 0.6 + publicAbroad) * (r.score.total / 100)) * dec * noise * fs * gm) };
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
  const jp: { release_id: string; value: number }[] = [];
  const ww: { release_id: string; value: number }[] = [];
  const cn: { release_id: string; value: number }[] = [];
  // masuk chart negara lain sulit tanpa basis fans di negara itu (0 → hampir mustahil, ≥ full → normal)
  const gate = (fans: number, full: number) => Math.min(1, fans / full) ** 0.7;
  for (const r of Object.values(state.releases)) {
    const age = state.week - r.release_week;
    if (age < 0 || (age > ACTIVE_WEEKS && chartEventMult(state, r.id) <= 1)) continue;
    const s = weeklyStreams(state, r);
    r.weekly_streams.push(s.domestic + s.global);
    r.streams_total += s.domestic + s.global;
    const fm = balance.release_focus[r.focus ?? 'balanced'];
    const mvAdd = Math.round(((s.domestic + s.global) * 0.4 * fm.mv) / fm.streams);
    r.mv_views += mvAdd;
    dom.push({ release_id: r.id, value: s.domestic });
    glob.push({ release_id: r.id, value: s.global });
    const g = state.groups[r.group_id]!;
    if (age === 0) first.push({ release_id: r.id, value: r.first_week_sales });
    else if (r.format !== 'digital_single' && r.format !== 'ost') {
      const sales = Math.round((g.fans.core * 0.05 + g.fans.casual * 0.004) * Math.exp(-age / 3) * (0.5 + r.score.total / 100) * fm.sales * boxAgain(r.box));
      r.weekly_sales.push(sales);
      r.physical_total += sales;
      const rev = sales * albumNet(r);
      addMoney(state, g.agency_id, rev, 'album');
      r.revenue += rev;
    }
    phys.push({ release_id: r.id, value: r.weekly_sales[r.weekly_sales.length - 1] ?? 0 });
    // chart Jepang (Hoshizora): bagian streaming global dari fans Jepang; rilisan berbahasa Jepang jauh lebih kuat
    const globalFans = MARKETS.filter((m) => m !== 'KR').reduce((n, m) => n + (g.fans.by_country[m] ?? 0), 0);
    const jpShare = (g.fans.by_country.JP ?? 0) / Math.max(1, globalFans);
    const isJp = r.format === 'japanese' || r.market === 'JP';
    const weekSales = r.weekly_sales[r.weekly_sales.length - 1] ?? (age === 0 ? r.first_week_sales : 0);
    const jpVal = (s.global * jpShare * (isJp ? 4 : 0.6) + (isJp ? weekSales * 3 : 0)) * (isJp ? 1 : gate(g.fans.by_country.JP ?? 0, 60_000));
    if (jpVal > 0) jp.push({ release_id: r.id, value: Math.round(jpVal) });
    // chart global gabungan: streaming luar negeri + penjualan album (bagian luar negeri) + views MV
    const abroad = r.market === 'GLOBAL' ? 1 : r.market === 'JP' ? 0.6 : 0.3;
    const isCn = r.market === 'CN';
    const cnShare = (g.fans.by_country.CN ?? 0) / Math.max(1, globalFans);
    const cnVal = (s.global * cnShare * (isCn ? 4 : 0.5) + (isCn ? weekSales * 3 : 0)) * (isCn ? 1 : gate(g.fans.by_country.CN ?? 0, 80_000));
    if (cnVal > 0) cn.push({ release_id: r.id, value: Math.round(cnVal) });
    const wwVal = (s.global + weekSales * 12 * abroad + mvAdd * 0.15 * abroad) * (r.market === 'KR' || !r.market ? gate(globalFans, 250_000) : 1);
    if (wwVal > 0) ww.push({ release_id: r.id, value: Math.round(wwVal) });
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
  rank(state, 'hoshizora', jp);
  rank(state, 'qinyue', cn);
  rank(state, 'worldwide', ww);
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
      report.lines.push({ key: 'rep.chart', vars: { title: r.title, rank: e.rank, prev: e.prev_rank ?? 0 }, group_id: r.group_id });
  }
}

/** Perfect All-Kill: #1 di semua chart streaming & penjualan sekaligus. */
export function isAllKill(state: GameState, releaseId: string): boolean {
  return (['melodyon', 'global', 'cirque'] as const).every((c) => state.charts[c]?.entries[0]?.release_id === releaseId);
}

export function clampRank(n: number) {
  return clamp(n, 1, 999);
}
