// Pemain otomatis sederhana untuk test balancing & snapshot (bukan bagian UI).
import { applyAction, type Action } from './actions';
import { costMult, demoOptions, formatAllowed, gapOk, availableThemes, themeFit } from './comeback';
import { defaultLines } from './group';
import { hasUnlock } from './levels';
import { availableShows } from './musicshow';
import { topTrends } from './market';
import { player } from './core';
import { signingFee } from './recruit';
import type { GameState, ReleaseFormat, WeekReport } from './types';

export interface BotRun {
  state: GameState;
  reports: WeekReport[];
  errors: string[];
}

export function botWeek(state: GameState, errors: string[] = []): { state: GameState; report?: WeekReport } {
  let s = state;
  const act = (a: Action) => {
    const r = applyAction(s, a);
    if (r.error) errors.push(`${s.week}:${a.type}:${r.error.key}`);
    s = r.state;
    return r;
  };
  const me = () => player(s);
  const roster = () => Object.values(s.idols).filter((i) => i.agency_id === me().id && (i.status === 'trainee' || i.status === 'active'));
  // rekrut di awal
  if (roster().length < 5 && me().money > 120_000_000 && s.week % 4 === 1) {
    act({ type: 'recruit', channel: 'open_audition' });
    const best = [...s.candidates].sort((a, b) => sk(s, b) - sk(s, a));
    for (const c of best.slice(0, 5 - roster().length)) if (me().money > signingFee(s.idols[c]!.stats) + 100_000_000) act({ type: 'sign_candidate', idol_id: c });
  }
  // investasi wajar: trainer & ruang latihan
  const debuted = Object.values(s.groups).some((g) => g.agency_id === me().id && g.status === 'active');
  if (debuted) {
    for (const role of ['trainer_vocal', 'trainer_dance'] as const)
      if (me().staff[role] < 3 && me().money > 500_000_000 + me().staff[role] * 300_000_000) act({ type: 'set_staff', role, level: me().staff[role] + 1 });
    for (const f of ['vocal', 'dance', 'dorm'] as const)
      if (me().facilities[f] < 3 && me().money > 300_000_000 + [30e6, 80e6, 200e6][me().facilities[f]]! * 5) act({ type: 'upgrade_facility', facility: f });
  }
  // jadwal latihan
  for (const i of roster()) {
    const tired = i.condition.stamina < 35 || i.condition.stress > 60;
    const want = tired ? 'rest' : i.stats.vocal <= i.stats.dance ? 'vocal' : 'dance';
    if (i.activity !== want) act({ type: 'set_activity', idol_id: i.id, activity: want });
  }
  // bentuk grup
  const myGroups = Object.values(s.groups).filter((g) => g.agency_id === me().id && g.status !== 'disbanded');
  if (!myGroups.length && hasUnlock(s, 'debut') && roster().length >= 4) {
    const ids = roster().slice(0, 4).map((i) => i.id);
    act({ type: 'create_group', name: 'BOTSTAR', member_ids: ids, fandom_name: 'Botties', colors: ['#FF6FA8'], concept: topTrends(s).concepts[0]!, logo_style: 0, lightstick: 'star' });
  }
  for (const g of Object.values(s.groups).filter((x) => x.agency_id === me().id && x.status !== 'disbanded')) {
    const prod = Object.values(s.productions).find((p) => p.group_id === g.id && p.stage < 8);
    const formats: ReleaseFormat[] = ['mini', 'single', 'digital_single'];
    const fmt = formats.find((f) => formatAllowed(s, g, f) && gapOk(s, g, f));
    if (!prod && fmt && me().money > 150_000_000 * costMult(fmt)) act({ type: 'start_production', group_id: g.id, format: fmt, title: `Bot ${s.week}` });
    const p = Object.values(s.productions).find((x) => x.group_id === g.id && x.stage < 8);
    if (p) {
      const t = topTrends(s);
      const decide = (decision: Record<string, unknown>) => act({ type: 'decide_stage', production_id: p.id, decision });
      if (p.stage === 1 && !p.demo) {
        const opts = demoOptions(s, p).filter((d) => d.price < me().money * 0.08);
        const pick = opts.sort((a, b) => b.quality + b.hook - a.quality - a.hook)[0] ?? demoOptions(s, p)[0]!;
        decide({ stage: 1, demo_id: pick.id });
      } else if (p.stage === 2 && !p.concept) {
        const theme = availableThemes(s).sort((a, b) => themeFit(t.concepts[0]!, b) - themeFit(t.concepts[0]!, a))[0]!;
        decide({ stage: 2, concept: t.concepts[0], theme });
      } else if (p.stage === 3 && !p.line_distribution) decide({ stage: 3, lines: defaultLines(s, g) });
      else if (p.stage === 4 && !p.choreo_difficulty) decide({ stage: 4, difficulty: 2 });
      else if (p.stage === 5 && !p.styling) decide({ stage: 5, stylist_tier: 1, versions: 2 });
      else if (p.stage === 6 && !p.mv) decide({ stage: 6, tier: 2, location: 'studio' });
      else if (p.stage === 7 && !p.prerelease) decide({ stage: 7, teaser: true, medley: false, challenge: false });
    }
    if (g.last_release_week !== null && s.week - g.last_release_week < 4) {
      const shows = availableShows(s).slice(0, 2);
      act({ type: 'set_shows', group_id: g.id, shows });
      const promo = (['variety', 'fansign'] as const).filter((k) => hasUnlock(s, k));
      act({ type: 'set_promo', group_id: g.id, kinds: [...promo] });
    } else act({ type: 'set_promo', group_id: g.id, kinds: [] });
  }
  // jawab event
  for (const e of s.events.filter((x) => !x.resolved)) {
    const c = e.choices.find((x) => ['apologize', 'accept', 'counsel', 'mediate', 'thanks', 'call', 'standard'].includes(x.id)) ?? e.choices[0]!;
    act({ type: 'respond_event', event_id: e.id, choice: c.id });
  }
  for (const o of s.offers.filter((x) => x.active_until === undefined)) act({ type: 'accept_offer', offer_id: o.id });
  const r = act({ type: 'advance_week' });
  return { state: s, report: r.report };
}

function sk(s: GameState, id: string): number {
  const i = s.idols[id]!;
  return i.stats.vocal + i.stats.dance + i.stats.rap + i.stats.stage + (i.potential.vocal + i.potential.dance) / 2;
}

export function runBot(state: GameState, weeks: number): BotRun {
  let s = state;
  const reports: WeekReport[] = [];
  const errors: string[] = [];
  for (let w = 0; w < weeks; w++) {
    const r = botWeek(s, errors);
    s = r.state;
    if (r.report) reports.push(r.report);
    if (player(s).bankrupt) break;
  }
  return { state: s, reports, errors };
}
