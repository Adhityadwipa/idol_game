// Evaluasi bulanan trainee (SPEC §6.7) + penyempitan rentang potensi (§6.1).
import { addLog, balance, rngFor } from './core';
import { idolTag } from './idol';
import { STAT_KEYS, type GameState, type WeekReport } from './types';

export function monthlyEvaluation(state: GameState, report: WeekReport): void {
  const trainees = Object.values(state.idols).filter((i) => i.agency_id === state.player_agency_id && i.status === 'trainee');
  if (!trainees.length) return;
  const rng = rngFor(state, state.week, 'eval');
  const scored = trainees
    .map((i) => ({ i, score: Math.round(((i.stats.vocal + i.stats.dance + i.stats.rap + i.stats.stage) / 4 + rng.int(-5, 5)) * 10) / 10 }))
    .sort((a, b) => b.score - a.score);
  report.evaluation = scored.map((s, k) => ({ idol_id: s.i.id, score: s.score, rank: k + 1 }));
  const cfg = balance.evaluation;
  scored.forEach((s, k) => {
    s.i.eval_history.push(k + 1);
    if (s.i.eval_history.length > 24) s.i.eval_history.shift();
    const bottom = scored.length >= 3 && k >= scored.length - cfg.bottom_count;
    s.i.low_rank_streak = bottom ? s.i.low_rank_streak + 1 : 0;
    if (s.i.low_rank_streak >= cfg.streak_limit) {
      s.i.loyalty = Math.max(0, s.i.loyalty - cfg.loyalty_loss);
      s.i.low_rank_streak = 0;
      if (rng.chance(cfg.quit_chance)) {
        s.i.status = 'left';
        s.i.agency_id = null;
        report.lines.push({ key: 'rep.traineeQuit', vars: { name: idolTag(state, s.i) } });
        addLog(state, 'log.traineeQuit', { name: idolTag(state, s.i) });
      } else report.lines.push({ key: 'rep.traineeWarn', vars: { name: idolTag(state, s.i) } });
    }
    // rentang potensi menyempit 30% menuju nilai asli
    for (const key of STAT_KEYS) {
      const [lo, hi] = s.i.potential_seen[key];
      const p = s.i.potential[key];
      const nlo = Math.round(lo + (p - lo) * 0.3);
      const nhi = Math.round(hi - (hi - p) * 0.3);
      s.i.potential_seen[key] = [Math.max(Math.round(s.i.stats[key]), Math.min(nlo, p)), Math.max(nhi, p)];
    }
  });
  addLog(state, 'log.evaluation', { top: scored[0]!.i.stage_name });
}
