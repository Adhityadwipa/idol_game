// Hiatus sukarela (grup atau idol) + pop-up berita pengumuman resmi.
import { addLog, clamp, uid } from './core';
import { members } from './group';
import { idolTag } from './idol';
import { post } from './fandom';
import { publish } from './news';
import { GameError } from './recruit';
import type { GameState, ID } from './types';

export const HIATUS_WEEKS = [2, 4, 8, 12] as const;

export function pushNews(state: GameState, n: Omit<NonNullable<GameState['news_popups']>[number], 'id' | 'week'>): void {
  (state.news_popups ??= []).push({ ...n, id: uid(state, 'nw'), week: state.week });
  publish(state, n.kind, { vars: n.vars, group_id: n.group_id, idol_id: n.idol_id, views: 20000 + (state.groups[n.group_id ?? '']?.fans.core ?? 0) });
}

/** Umumkan hiatus: grup (semua anggota beristirahat) atau satu idol. Stres turun tiap minggu, fans sedikit sedih. */
export function startHiatus(state: GameState, kind: 'group' | 'idol', id: ID, weeks: number): void {
  if (!(HIATUS_WEEKS as readonly number[]).includes(weeks)) throw new GameError('err.invalid');
  if (kind === 'group') {
    const g = state.groups[id];
    if (!g || g.agency_id !== state.player_agency_id || g.status !== 'active') throw new GameError('err.notActive');
    if (Object.values(state.productions).some((p) => p.group_id === id && p.stage < 8)) throw new GameError('err.productionBusy');
    g.status = 'hiatus';
    g.hiatus_until = state.week + weeks;
    g.fans.mood = clamp(g.fans.mood - 4, 0, 100);
    for (const m of members(state, g)) {
      if (m.status !== 'active') continue;
      m.status = 'hiatus';
      m.hiatus_weeks = Math.max(m.hiatus_weeks, weeks);
      m.hiatus_voluntary = true;
    }
    pushNews(state, { kind: 'hiatus_start', vars: { name: g.name, weeks, fandom: g.fandom_name }, group_id: g.id });
    post(state, { kind: 'official', key: 'feed.official.hiatus', vars: { name: g.name, weeks }, group_id: g.id, likes: Math.round(g.fans.core * 0.2) + 50 });
    addLog(state, 'log.hiatusGroup', { group: g.name, weeks });
  } else {
    const i = state.idols[id];
    if (!i || i.agency_id !== state.player_agency_id || (i.status !== 'active' && i.status !== 'trainee')) throw new GameError('err.invalid');
    i.status = 'hiatus';
    i.hiatus_weeks = weeks;
    i.hiatus_voluntary = true;
    const g = i.group_ids.map((x) => state.groups[x]).find((x) => x && x.status !== 'disbanded');
    if (g) g.fans.mood = clamp(g.fans.mood - 2, 0, 100);
    pushNews(state, { kind: 'hiatus_start', vars: { name: idolTag(state, i), weeks, fandom: g?.fandom_name ?? '' }, idol_id: i.id, group_id: g?.id });
    post(state, { kind: 'official', key: 'feed.official.hiatus', vars: { name: idolTag(state, i), weeks }, group_id: g?.id, idol_id: i.id, likes: 200 });
    addLog(state, 'log.hiatusIdol', { name: idolTag(state, i), weeks });
  }
}

/** Akhiri hiatus lebih cepat. */
export function endHiatus(state: GameState, kind: 'group' | 'idol', id: ID): void {
  if (kind === 'group') {
    const g = state.groups[id];
    if (!g || g.agency_id !== state.player_agency_id || g.status !== 'hiatus') throw new GameError('err.notFound');
    g.hiatus_until = state.week;
    for (const m of members(state, g)) if (m.hiatus_voluntary) m.hiatus_weeks = 0;
  } else {
    const i = state.idols[id];
    if (!i || i.agency_id !== state.player_agency_id || !i.hiatus_voluntary) throw new GameError('err.notFound');
    i.hiatus_weeks = 0;
  }
  returnFromHiatus(state);
}

/** Tiap minggu: grup/idol yang selesai hiatus kembali aktif + berita kembalinya. */
export function returnFromHiatus(state: GameState): void {
  for (const g of Object.values(state.groups)) {
    if (g.agency_id !== state.player_agency_id || g.status !== 'hiatus' || g.hiatus_until === undefined || state.week < g.hiatus_until) continue;
    g.status = 'active';
    delete g.hiatus_until;
    g.buzz = clamp(g.buzz + 10, 0, 100);
    g.fans.mood = clamp(g.fans.mood + 8, 0, 100);
    for (const m of members(state, g)) {
      if (m.hiatus_voluntary) { m.hiatus_weeks = 0; m.status = 'active'; delete m.hiatus_voluntary; }
      m.condition.mood = clamp(m.condition.mood + 10, 0, 100);
    }
    pushNews(state, { kind: 'hiatus_end', vars: { name: g.name, fandom: g.fandom_name }, group_id: g.id });
  }
  for (const i of Object.values(state.idols)) {
    if (i.agency_id !== state.player_agency_id || !i.hiatus_voluntary || i.hiatus_weeks > 0) continue;
    delete i.hiatus_voluntary;
    if (i.status === 'hiatus') i.status = i.group_ids.some((x) => state.groups[x]?.status === 'active') ? 'active' : 'trainee';
    const g = i.group_ids.map((x) => state.groups[x]).find((x) => x && x.status !== 'disbanded');
    pushNews(state, { kind: 'hiatus_end', vars: { name: idolTag(state, i), fandom: g?.fandom_name ?? '' }, idol_id: i.id, group_id: g?.id });
  }
}

export function dismissNews(state: GameState, id: ID): void {
  state.news_popups = (state.news_popups ?? []).filter((n) => n.id !== id);
}
