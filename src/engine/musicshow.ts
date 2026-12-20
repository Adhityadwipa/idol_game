// Music show mingguan (SPEC §9.2): pemenang dari skor tertimbang semua grup yang sedang promosi.
import { voteBoost } from './fanlife';
import { addLog, avg, balance, clamp, rngFor } from './core';
import { members, moveSkill } from './group';
import { hasUnlock, achieve, gainExp } from './levels';
import { isAvailable, repFactor } from './idol';
import { stressGain } from './training';
import { SHOWS, type GameState, type ID, type ShowId, type WeekReport } from './types';

export const SHOW_WEIGHTS: Record<ShowId, { digital: number; physical: number; broadcast: number; sns: number; vote: number }> = {
  pop_pulse: { digital: 60, physical: 10, broadcast: 20, sns: 10, vote: 0 },
  show_stage: { digital: 45, physical: 15, broadcast: 10, sns: 0, vote: 30 },
  m_live: { digital: 45, physical: 15, broadcast: 20, sns: 0, vote: 20 },
  sunday_stage: { digital: 55, physical: 5, broadcast: 0, sns: 30, vote: 10 },
  champion_hour: { digital: 40, physical: 20, broadcast: 0, sns: 0, vote: 40 },
  sat_beat: { digital: 50, physical: 15, broadcast: 15, sns: 10, vote: 10 },
};

/** Hari tayang tiap music show (1 = Senin … 7 = Minggu): Selasa–Minggu, satu acara per hari. */
export const SHOW_DAYS: Record<ShowId, number> = { show_stage: 2, champion_hour: 3, m_live: 4, pop_pulse: 5, sat_beat: 6, sunday_stage: 7 };

/** Acara yang boleh dihadiri pemain (level 2: 1 acara, level 3: semua). */
export function availableShows(state: GameState): ShowId[] {
  if (hasUnlock(state, 'all_music_shows')) return [...SHOWS];
  if (hasUnlock(state, 'music_show_1')) return ['show_stage'];
  return [];
}

function promoting(state: GameState): ID[] {
  return Object.values(state.releases)
    .filter((r) => state.week - r.release_week >= 0 && state.week - r.release_week < balance.comeback.promo_weeks && r.format !== 'ost')
    .map((r) => r.id);
}

/** Performa panggung grup (0–100) untuk poin siaran. */
export function stagePerformance(state: GameState, groupId: ID): number {
  const g = state.groups[groupId]!;
  const ms = members(state, g).filter(isAvailable);
  if (!ms.length) return 0;
  const base = avg(ms.map((m) => (moveSkill(g, m) + m.stats.vocal + m.stats.stage) / 3));
  const stamina = avg(ms.map((m) => (m.condition.stamina < 20 ? 0.7 : 1)));
  return clamp(base * stamina * (0.9 + avg(ms.map((m) => m.condition.mood)) / 500), 0, 100);
}

export function runMusicShows(state: GameState, report: WeekReport): void {
  const ids = promoting(state);
  if (!ids.length) return;
  const rels = ids.map((id) => state.releases[id]!);
  const lastStreams = (rid: ID) => {
    const r = state.releases[rid]!;
    return r.weekly_streams[r.weekly_streams.length - 1] ?? 0;
  };
  const lastSales = (rid: ID) => {
    const r = state.releases[rid]!;
    return r.weekly_sales[r.weekly_sales.length - 1] ?? 0;
  };
  const max = (f: (id: ID) => number) => Math.max(1, ...ids.map(f));
  const mD = max(lastStreams);
  const mP = max(lastSales);
  const mV = max((id) => state.groups[state.releases[id]!.group_id]!.fans.core);
  const isPlayer = (id: ID) => state.releases[id]!.agency_id === state.player_agency_id;
  for (const show of SHOWS) {
    const w = SHOW_WEIGHTS[show];
    const rng = rngFor(state, state.week, `show|${show}`);
    const scores = rels.map((r) => {
      const g = state.groups[r.group_id]!;
      const attends = isPlayer(r.id) ? (state.show_attendance[g.id] ?? []).includes(show) : rng.chance(0.85);
      const broadcast = attends ? stagePerformance(state, g.id) : 0;
      // akar kuadrat: hasil menurun (diminishing) agar siaran & SNS tetap berarti bagi grup menengah
      const s =
        w.digital * Math.sqrt(lastStreams(r.id) / mD) +
        w.physical * Math.sqrt(lastSales(r.id) / mP) +
        (w.broadcast * broadcast) / 100 +
        (w.sns * g.buzz) / 100 +
        w.vote * Math.sqrt(g.fans.core / mV) * voteBoost(state, g);
      const sRep = s * repFactor(state, g);
      return { release_id: r.id, score: Math.round(sRep * 100), attends };
    });
    scores.sort((a, b) => b.score - a.score);
    const win = scores[0]!;
    state.show_results.push({ week: state.week, show, winner_release: win.release_id, scores: scores.slice(0, 5).map(({ release_id, score }) => ({ release_id, score })) });
    const r = state.releases[win.release_id]!;
    const g = state.groups[r.group_id]!;
    r.wins++;
    r.show_wins[show] = (r.show_wins[show] ?? 0) + 1;
    g.trophies++;
    g.year_points += 30;
    g.buzz = clamp(g.buzz + 4, 0, 100);
    if (isPlayer(r.id)) {
      state.counters.trophies_total++;
      state.agencies[state.player_agency_id]!.reputation = clamp(state.agencies[state.player_agency_id]!.reputation + 2, 0, 100);
      report.lines.push({ key: 'rep.showWin', vars: { show, title: r.title }, group_id: r.group_id });
      addLog(state, 'log.showWin', { show, title: r.title, group: g.name });
      gainExp(state, 40, report);
      achieve(state, 'first_win', report);
      if (!state.unlocked_themes.includes('fans')) state.unlocked_themes.push('fans');
      if ((r.show_wins[show] ?? 0) >= 3) {
        achieve(state, 'triple_crown', report, 80);
        if (!state.unlocked_themes.includes('crown')) state.unlocked_themes.push('crown');
      }
      // encore stage
      if (rng.chance(balance.show.encore_viral)) {
        g.buzz = clamp(g.buzz + 15, 0, 100);
        report.lines.push({ key: 'rep.encoreViral', vars: { group: g.name }, group_id: g.id });
      } else if (rng.chance(balance.show.encore_blunder)) {
        state.agencies[g.agency_id]!.reputation = clamp(state.agencies[g.agency_id]!.reputation - 2, 0, 100);
        report.lines.push({ key: 'rep.encoreBlunder', vars: { group: g.name }, group_id: g.id });
      }
    }
  }
  if (state.show_results.length > 300) state.show_results.splice(0, state.show_results.length - 300);
  // stamina & paparan dari acara yang dihadiri pemain
  for (const [gid, shows] of Object.entries(state.show_attendance)) {
    const g = state.groups[gid];
    if (!g || !shows.length) continue;
    for (const m of members(state, g).filter(isAvailable)) {
      m.condition.stamina -= balance.show.stamina * shows.length;
      m.condition.stress += stressGain(m, 2 * shows.length);
      m.stats.stage = Math.min(m.potential.stage, m.stats.stage + 0.3 * shows.length);
      m.stats.charisma = Math.min(m.potential.charisma, m.stats.charisma + 0.15 * shows.length);
    }
    g.fans.general += Math.round(shows.length * 3000 * (stagePerformance(state, gid) / 100));
    g.buzz = clamp(g.buzz + shows.length, 0, 100);
  }
}
