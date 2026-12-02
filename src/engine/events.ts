// Event acak berbasis kondisi + skandal & respons krisis (SPEC §4.2 langkah 3, §10.4).
import { addLog, addMoney, balance, clamp, player, rngFor, uid } from './core';
import { addFans } from './fans';
import { changeRelation, members, relation } from './group';
import { groupFans, hasTrait, idolTag } from './idol';
import { achieve } from './levels';
import { crisisChoices, pushScandal } from './fandom';
import { rewardOutfit } from './style';
import { resolveRomance } from './romance';
import { GameError } from './recruit';
import { storyEvents } from '@/data/catalog';
import type { StoryFxT } from '@/data/schemas';
import type { GameEvent, GameState, Group, ID, WeekReport } from './types';

function playerGroups(state: GameState): Group[] {
  return Object.values(state.groups).filter((g) => g.agency_id === state.player_agency_id && g.status !== 'disbanded');
}

/** Buat event acak minggu ini (maks 1 skandal + 1 event lain). */
export function rollEvents(state: GameState, report: WeekReport): void {
  const rng = rngFor(state, state.week, 'events');
  const groups = playerGroups(state).filter((g) => g.status === 'active');
  const add = (e: Omit<GameEvent, 'id' | 'week' | 'deadline'> & { deadline?: number }) => {
    const ev: GameEvent = { id: uid(state, 'e'), week: state.week, deadline: e.deadline ?? state.week + 1, ...e };
    state.events.push(ev);
    report.new_events.push(ev.id);
  };
  // plagiarisme dari demo murah, 1–3 minggu setelah rilis
  for (const r of Object.values(state.releases))
    if (r.plagiarism && r.agency_id === state.player_agency_id && state.week - r.release_week === 2) {
      pushScandal(state, 'plagiarism', undefined, r.group_id, 2);
      r.plagiarism = false;
      report.new_events.push(state.events[state.events.length - 1]!.id);
    }
  // konflik internal bila relasi sangat buruk
  for (const g of groups) {
    const ms = g.member_ids;
    for (let i = 0; i < ms.length; i++)
      for (let j = i + 1; j < ms.length; j++)
        if (relation(g, ms[i]!, ms[j]!) < -40 && rng.chance(0.15)) {
          add({ type: 'conflict', key: 'event.conflict', vars: { a: state.idols[ms[i]!]!.stage_name, b: state.idols[ms[j]!]!.stage_name, group: g.name }, choices: [{ id: 'mediate', key: 'choice.mediate' }, { id: 'separate', key: 'choice.separate' }, { id: 'ignore', key: 'choice.ignore' }], group_id: g.id, idol_id: ms[i] });
          return;
        }
  }
  if (!rng.chance(balance.events.weekly_chance)) return;
  const roster = Object.values(state.idols).filter((i) => i.agency_id === state.player_agency_id && (i.status === 'active' || i.status === 'trainee'));
  if (!roster.length) return;
  const g = groups.length ? rng.pick(groups) : undefined;
  const actives = g ? members(state, g) : [];
  const fame = g ? groupFans(g) : 0;
  const pool: { w: number; run: () => void }[] = [];
  if (g && actives.length) {
    const m = rng.pick(actives);
    pool.push({ w: 2 + fame / 200_000 + (hasTrait(m, 'rebel') ? 2 : 0), run: () => pushScandal(state, 'dating', m.id, g.id, 1) });
    pool.push({ w: 0.6, run: () => pushScandal(state, 'old_post', m.id, g.id, 2) });
    if (fame > 500_000) pool.push({ w: 1.5, run: () => pushScandal(state, 'sasaeng', m.id, g.id, 1) });
    if (player(state).staff.legal === 0) pool.push({ w: 0.5, run: () => pushScandal(state, 'leak', undefined, g.id, 1) });
    pool.push({ w: 0.15, run: () => pushScandal(state, 'bullying', m.id, g.id, 3) });
    pool.push({ w: 3, run: () => add({ type: 'fancam', key: 'event.fancam', vars: { name: idolTag(state, m), group: g.name }, choices: [{ id: 'promote', key: 'choice.promote' }, { id: 'thanks', key: 'choice.thanks' }], idol_id: m.id, group_id: g.id }) });
    pool.push({ w: 2, run: () => add({ type: 'fan_request', key: 'event.fanRequest', vars: { group: g.name, fandom: g.fandom_name }, choices: [{ id: 'accept', key: 'choice.fulfill' }, { id: 'decline', key: 'choice.decline' }], group_id: g.id }) });
    pool.push({ w: 1.5, run: () => add({ type: 'brand', key: 'event.brand', vars: { name: idolTag(state, m) }, choices: [{ id: 'accept', key: 'choice.accept' }, { id: 'decline', key: 'choice.decline' }], idol_id: m.id, group_id: g.id }) });
  }
  // kejadian cerita (data/story_events.json) dengan konsekuensi per pilihan
  if (g && actives.length) {
    const promoting = g.last_release_week !== null && state.week - g.last_release_week < 4;
    for (const d of storyEvents()) {
      if (d.need === 'promoting' && !promoting) continue;
      const m = rng.pick(actives);
      pool.push({ w: d.weight, run: () => add({ type: `story:${d.id}`, key: `sev.${d.id}`, vars: { name: idolTag(state, m), group: g.name, fandom: g.fandom_name }, choices: d.choices.map((c) => ({ id: c.id, key: `sev.${d.id}.${c.id}` })), group_id: g.id, idol_id: d.scope === 'idol' ? m.id : undefined }) });
    }
  }
  const t = rng.pick(roster);
  pool.push({ w: 2, run: () => add({ type: 'homesick', key: 'event.homesick', vars: { name: idolTag(state, t) }, choices: [{ id: 'vacation', key: 'choice.vacation' }, { id: 'call', key: 'choice.call' }, { id: 'ignore', key: 'choice.ignore' }], idol_id: t.id }) });
  if (t.condition.stress > 50) pool.push({ w: 2, run: () => add({ type: 'stress_talk', key: 'event.stressTalk', vars: { name: idolTag(state, t) }, choices: [{ id: 'counsel', key: 'choice.counsel' }, { id: 'push', key: 'choice.push' }], idol_id: t.id }) });
  pool.push({ w: 1.5, run: () => add({ type: 'composer', key: 'event.composer', vars: {}, choices: [{ id: 'accept', key: 'choice.accept' }, { id: 'decline', key: 'choice.decline' }] }) });
  pool.push({ w: 1, run: () => add({ type: 'sponsor', key: 'event.sponsor', vars: {}, choices: [{ id: 'accept', key: 'choice.accept' }, { id: 'decline', key: 'choice.decline' }] }) });
  const total = pool.reduce((s, p) => s + p.w, 0);
  let x = rng() * total;
  for (const p of pool) {
    x -= p.w;
    if (x <= 0) {
      p.run();
      const last = state.events[state.events.length - 1];
      if (last && !report.new_events.includes(last.id)) report.new_events.push(last.id);
      return;
    }
  }
}

/** Dampak skandal per respons; respons terlambat ×1.5. */
function resolveScandal(state: GameState, e: GameEvent, choice: string, late: boolean, report?: WeekReport): void {
  const g = e.group_id ? state.groups[e.group_id] : undefined;
  const idol = e.idol_id ? state.idols[e.idol_id] : undefined;
  const a = player(state);
  const sev = e.severity ?? 1;
  const mult = (late ? 1.5 : 1) * (1 - a.staff.pr * 0.1);
  const truth = e.truth ?? false;
  let coreLoss = 0;
  let rep = 0;
  let buzz = 0;
  const base = { dating: [0.06, 2], live_blunder: [0.02, 10], old_post: [0.04, 18], plagiarism: [0.05, 12], leak: [0.0, 2], sasaeng: [0, 0], bullying: [0.1, 25] }[e.type] ?? [0.03, 5];
  switch (choice) {
    case 'deny':
      if (truth) {
        coreLoss = base[0]! * 1.6;
        rep = -base[1]! * 1.5;
      } else {
        coreLoss = base[0]! * 0.2;
        rep = 2;
      }
      break;
    case 'apologize':
      coreLoss = base[0]! * (truth ? 0.6 : 0.9);
      rep = -base[1]! * (truth ? 0.4 : 0.6);
      break;
    case 'silent':
      coreLoss = base[0]!;
      rep = -base[1]!;
      buzz = 5;
      break;
    case 'sue':
      if (a.staff.legal <= 0) throw new GameError('err.needLegal');
      addMoney(state, a.id, -15_000_000, 'legal');
      coreLoss = truth ? base[0]! * 1.2 : 0;
      rep = truth ? -base[1]! : 4;
      break;
    case 'hiatus':
      coreLoss = base[0]! * 0.4;
      rep = -base[1]! * 0.3;
      if (idol) {
        idol.hiatus_weeks = 4 + sev * 2;
        idol.status = 'hiatus';
      }
      break;
  }
  if (e.type === 'sasaeng') {
    addMoney(state, a.id, -8_000_000, 'security');
    if (idol) idol.condition.stress += 15;
  }
  if (e.type === 'leak' && g) buzz += 10;
  if (e.type === 'plagiarism' && g && choice !== 'deny') {
    const r = state.releases[g.release_ids[g.release_ids.length - 1]!];
    if (r) r.score.song = Math.round(r.score.song * 0.7);
  }
  if (g) {
    addFans(g.fans, 'core', -g.fans.core * coreLoss * mult * sev);
    g.fans.mood = clamp(g.fans.mood - 10 * sev * mult, 0, 100);
    g.buzz = clamp(g.buzz + buzz + 4, 0, 100);
  }
  a.reputation = clamp(a.reputation + rep * mult, 0, 100);
  if (idol) {
    idol.condition.stress += 10 * sev;
    idol.public_reputation = clamp(idol.public_reputation + rep * 2, -100, 100);
  }
  if (choice === 'bullying' && idol) idol.hiatus_weeks = Math.max(idol.hiatus_weeks, 6);
  achieve(state, 'scandal_survived', report, 20);
  if (!state.unlocked_themes.includes('revenge')) state.unlocked_themes.push('revenge');
}

/** Terapkan konsekuensi pilihan kejadian cerita; pilihan berisiko bisa berhasil atau gagal. Terlambat menjawab = efek buruk ×1,5. */
function resolveStory(state: GameState, e: GameEvent, choice: string, rng: ReturnType<typeof rngFor>, late: boolean): void {
  const def = storyEvents().find((d) => `story:${d.id}` === e.type);
  const c = def?.choices.find((x) => x.id === choice);
  if (!def || !c) return;
  let fx: StoryFxT = c;
  let ok: boolean | undefined;
  if (c.risk !== undefined) {
    ok = rng.chance(c.risk);
    fx = { ...c, ...(ok ? c.ok : c.fail) };
  }
  const a = player(state);
  const g = e.group_id ? state.groups[e.group_id] : undefined;
  const idol = e.idol_id ? state.idols[e.idol_id] : undefined;
  const bad = (v: number) => (late && v < 0 ? v * 1.5 : v);
  let fansDelta = 0;
  if (g && fx.fans) {
    const f = bad(fx.fans);
    for (const k of ['core', 'casual', 'general'] as const) {
      const d = Math.round(g.fans[k] * f * (k === 'core' ? 0.5 : 1));
      g.fans[k] = Math.max(0, g.fans[k] + d);
      fansDelta += d;
    }
  }
  if (fx.money) addMoney(state, a.id, fx.money, fx.money > 0 ? 'sponsor' : 'promotion');
  if (g) {
    if (fx.buzz) g.buzz = clamp(g.buzz + bad(fx.buzz), 0, 100);
    if (fx.loyalty) g.fans.loyalty = clamp(g.fans.loyalty + bad(fx.loyalty), 0, 100);
    if (fx.fan_mood) g.fans.mood = clamp(g.fans.mood + bad(fx.fan_mood), 0, 100);
  }
  const who = idol ? [idol] : g ? members(state, g) : [];
  for (const i of who) {
    if (fx.mood) i.condition.mood = clamp(i.condition.mood + bad(fx.mood), 0, 100);
    if (fx.stress) i.condition.stress = clamp(i.condition.stress + fx.stress, 0, 100);
    if (fx.fame) i.personal_fame = Math.max(0, i.personal_fame + fx.fame);
  }
  if (fx.reputation) a.reputation = clamp(a.reputation + bad(fx.reputation), 0, 100);
  e.outcome = { fans: fansDelta, money: fx.money ?? 0, buzz: fx.buzz ?? 0, ok };
  addLog(state, fansDelta < 0 ? 'log.storyLoss' : 'log.storyGain', { group: g?.name ?? '-', n: Math.abs(fansDelta) });
}

export function respondEvent(state: GameState, eventId: ID, choice: string, report?: WeekReport, late = false): void {
  const e = state.events.find((x) => x.id === eventId);
  if (!e || e.resolved) throw new GameError('err.notFound');
  if (!e.choices.some((c) => c.id === choice)) throw new GameError('err.invalid');
  const a = player(state);
  const g = e.group_id ? state.groups[e.group_id] : undefined;
  const idol = e.idol_id ? state.idols[e.idol_id] : undefined;
  const rng = rngFor(state, state.week, `resp|${e.id}`);
  const SCANDALS = ['dating', 'live_blunder', 'old_post', 'plagiarism', 'leak', 'sasaeng', 'bullying'];
  if (e.type.startsWith('story:')) resolveStory(state, e, choice, rng, late);
  else if (SCANDALS.includes(e.type)) resolveScandal(state, e, choice, late, report);
  else if (resolveRomance(state, e, choice)) void 0;
  else
    switch (e.type) {
      case 'fancam':
        if (g && idol) {
          const viral = choice === 'promote' ? 2 : 1;
          g.fans.general += 30_000 * viral;
          g.buzz = clamp(g.buzz + 8 * viral, 0, 100);
          idol.personal_fame += 5_000 * viral;
          if (choice === 'promote') addMoney(state, a.id, -3_000_000, 'promotion');
        }
        break;
      case 'fan_request':
        if (g) {
          if (choice === 'accept') {
            g.fans.loyalty = clamp(g.fans.loyalty + 5, 0, 100);
            g.fans.mood = clamp(g.fans.mood + 6, 0, 100);
            addMoney(state, a.id, -2_000_000, 'promotion');
          } else g.fans.mood = clamp(g.fans.mood - 3, 0, 100);
        }
        break;
      case 'brand':
        if (idol && choice === 'accept') {
          addMoney(state, a.id, 20_000_000 + idol.personal_fame * 50, 'endorsement');
          idol.condition.stamina -= 15;
          idol.personal_fame += 2000;
        }
        break;
      case 'homesick':
        if (idol) {
          if (choice === 'vacation') {
            idol.hiatus_weeks = 1;
            idol.condition.mood += 20;
            idol.loyalty += 5;
            addMoney(state, a.id, -1_500_000, 'welfare');
          } else if (choice === 'call') idol.condition.mood += 8;
          else {
            idol.condition.mood -= 10;
            idol.loyalty -= 4;
          }
        }
        break;
      case 'stress_talk':
        if (idol) {
          if (choice === 'counsel') {
            idol.condition.stress -= 20;
            idol.loyalty += 4;
          } else {
            idol.condition.stress += 10;
            idol.loyalty -= 6;
            if (rng.chance(0.3)) idol.hiatus_weeks = 2;
          }
        }
        break;
      case 'composer':
        if (choice === 'accept') {
          addMoney(state, a.id, -8_000_000, 'production');
          for (const p of Object.values(state.productions)) if (p.demo && p.stage <= 3) p.demo.quality = Math.min(98, p.demo.quality + 8);
        }
        break;
      case 'sponsor':
        if (choice === 'accept') {
          addMoney(state, a.id, 30_000_000, 'sponsor');
          a.reputation = clamp(a.reputation - 1, 0, 100);
        }
        break;
      case 'conflict':
        if (g) {
          const ms = g.member_ids;
          const x = e.idol_id!;
          if (choice === 'mediate') {
            addMoney(state, a.id, -3_000_000, 'welfare');
            for (const y of ms) if (y !== x) changeRelation(g, x, y, 25);
          } else if (choice === 'separate') for (const y of ms) if (y !== x) changeRelation(g, x, y, 10);
          else for (const m of members(state, g)) m.condition.mood -= 6;
        }
        break;
      case 'renewal':
        // ditangani contracts.ts
        break;
      case 'award_outfit':
        rewardOutfit(state, 'event', report);
        break;
    }
  e.resolved = choice;
  addLog(state, 'log.eventResolved', { type: e.type, choice });
}

/** Event tanpa respons sampai tenggat: pilihan default (diam), dampak ×1.5. */
export function expireEvents(state: GameState, report: WeekReport): void {
  for (const e of state.events) {
    if (e.resolved || e.deadline > state.week) continue;
    const fallback = e.choices.find((c) => c.id === 'silent' || c.id === 'ignore' || c.id === 'decline') ?? e.choices[0];
    if (fallback) respondEvent(state, e.id, fallback.id, report, true);
  }
  state.events = state.events.filter((e) => !e.resolved || state.week - e.week < 8);
}

export { crisisChoices };
