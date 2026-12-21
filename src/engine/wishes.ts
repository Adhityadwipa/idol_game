// Keinginan idol: pop-up "aku ingin mencoba…" (akting, produksi musik, liburan, dll.) — pemain menerima atau menolak.
import { idolWishDefs } from '@/data/catalog';
import type { IdolWishDef } from '@/data/schemas';
import { addLog, addMoney, balance, clamp, player, rngFor, uid } from './core';
import { isUnfocusedIdol } from './focus';
import { addWork, hasTrait, idolTag } from './idol';
import { GameError } from './recruit';
import { makeCreation, WISH_CREATION } from './creations';
import { GENRES, type GameState, type ID, type StatKey, type WeekReport } from './types';

export interface IdolWish { id: ID; idol_id: ID; wish: string; created: number; expires: number }

/** Keinginan yang dikabulkan dihitung sebagai karya untuk nominasi award. */
const WISH_WORK: Record<string, string> = {
  acting: 'drama', web_drama: 'drama', musical: 'musical', produce_music: 'produce', rap_mixtape: 'produce', compose_ballad: 'produce', producer_mentor: 'produce', dj_set: 'produce',
  write_lyrics: 'lyrics', instrument: 'produce', choreograph: 'choreo', dance_cover: 'choreo', mc_show: 'mc', radio_dj: 'radio', variety_guest: 'variety', cooking_show: 'variety',
  sports_variety: 'variety', model_shoot: 'model', fashion_week: 'model', photo_book: 'model', vlog_channel: 'content', live_stream: 'content', fan_letter: 'content',
  solo_cover: 'cover', busking: 'cover', charity: 'charity', learn_japanese: 'global', learn_english: 'global', learn_chinese: 'global',
};

export const wishDef = (id: string): IdolWishDef | undefined => idolWishDefs().find((w) => w.id === id);

/** Tiap minggu ada peluang 1 idol menyampaikan keinginannya (maks 3 menunggu). */
export function rollIdolWishes(state: GameState, report: WeekReport): void {
  state.idol_wishes = (state.idol_wishes ?? []).filter((w) => w.expires > state.week && state.idols[w.idol_id]?.agency_id === state.player_agency_id);
  if (state.idol_wishes.length >= 3) return;
  const rng = rngFor(state, state.week, 'idol-wish');
  if (!rng.chance(balance.wishes.weekly_chance)) return;
  const roster = Object.values(state.idols).filter((i) => i.agency_id === state.player_agency_id && (i.status === 'active' || i.status === 'trainee') && !isUnfocusedIdol(state, i) && !state.idol_wishes!.some((w) => w.idol_id === i.id));
  if (!roster.length) return;
  const i = rng.pick(roster);
  const recent = new Set((i.wish_history ?? []).slice(-4));
  const pool = idolWishDefs().filter((w) => (w.status === 'any' || w.status === i.status) && !recent.has(w.id));
  if (!pool.length) return;
  // condong ke bakat (potensi tinggi) & kondisi: stres tinggi → ingin liburan/pulang
  const weight = (w: IdolWishDef) => {
    let x = w.weight;
    if (w.prefer) x *= 0.5 + (i.potential[w.prefer as StatKey] ?? 50) / 60;
    if ((w.id === 'vacation' || w.id === 'family_visit') && i.condition.stress > 45) x *= 3;
    if (w.special === 'demo' && hasTrait(i, 'lyricist')) x *= 2;
    if (hasTrait(i, 'ambitious') && w.fame > 0) x *= 1.4;
    return x;
  };
  const total = pool.reduce((n, w) => n + weight(w), 0);
  let r = rng() * total;
  const def = pool.find((w) => (r -= weight(w)) <= 0) ?? pool[0]!;
  state.idol_wishes.push({ id: uid(state, 'w'), idol_id: i.id, wish: def.id, created: state.week, expires: state.week + 3 });
  report.lines.push({ key: 'rep.idolWish', vars: { name: idolTag(state, i), wish: def.id } });
}

/** Terima: biaya dibayar, idol mendapat skill/mood/fame; beberapa keinginan menghasilkan demo lagu buatan sendiri. */
export function acceptWish(state: GameState, wishId: ID): Partial<Record<StatKey, number>> {
  const w = (state.idol_wishes ?? []).find((x) => x.id === wishId);
  const def = w ? wishDef(w.wish) : undefined;
  const i = w ? state.idols[w.idol_id] : undefined;
  if (!w || !def || !i) throw new GameError('err.notFound');
  const a = player(state);
  if (a.money < def.cost) throw new GameError('err.money');
  addMoney(state, a.id, -def.cost, 'staff');
  const gains: Partial<Record<StatKey, number>> = {};
  for (const [k, v] of Object.entries(def.stats) as [StatKey, number][]) {
    const before = i.stats[k];
    i.stats[k] = Math.min(Math.max(i.potential[k], before), before + v);
    const d = Math.round((i.stats[k] - before) * 10) / 10;
    if (d > 0) gains[k] = d;
  }
  i.condition.mood = clamp(i.condition.mood + def.mood, 0, 100);
  i.condition.stress = clamp(i.condition.stress + def.stress, 0, 100);
  i.condition.stamina = clamp(i.condition.stamina + def.stamina, 0, 100);
  i.personal_fame += def.fame;
  for (const gid of i.group_ids) { const g = state.groups[gid]; if (g && g.status !== 'disbanded') g.buzz = clamp(g.buzz + def.buzz, 0, 100); }
  // produksi musik sendiri → demo masuk koleksi (dipakai di tahap 1 produksi)
  let demoId: ID | undefined;
  if (def.special === 'demo' && (state.demo_library ?? []).length < 12) {
    const rng = rngFor(state, state.week, `wish-demo|${w.id}`);
    const skill = (i.stats.producing + i.stats.songwriting) / 2;
    const quality = clamp(Math.round(rng.normal(30 + skill * 0.7, 6)), 15, 95);
    demoId = uid(state, 'dm');
    (state.demo_library ??= []).push({ id: demoId, genre: rng.pick(GENRES), quality, hook: clamp(quality + rng.int(-10, 12), 5, 99), composer: i.stage_name, price: 0, week: state.week, member_id: i.id });
  }
  const kind = WISH_CREATION[def.id];
  const demo = demoId ? state.demo_library!.find((d) => d.id === demoId) : undefined;
  const creation = kind ? makeCreation(state, i, kind, w.id, demo?.quality, demoId) : undefined;
  const work = WISH_WORK[def.id];
  if (work) addWork(i, work);
  (i.wish_history ??= []).push(def.id);
  state.idol_wishes = state.idol_wishes!.filter((x) => x.id !== wishId);
  state.last_wish = { idol_id: i.id, wish: def.id, gains, accepted: true, ...(demoId ? { demo_id: demoId } : {}), ...(creation ? { creation_id: creation.id } : {}) };
  addLog(state, 'log.wishYes', { name: idolTag(state, i), wish: def.id });
  return gains;
}

/** Tolak: idol sedikit kecewa (lebih kecewa bila sifatnya pemberontak/ambisius). */
export function declineWish(state: GameState, wishId: ID): void {
  const w = (state.idol_wishes ?? []).find((x) => x.id === wishId);
  const def = w ? wishDef(w.wish) : undefined;
  const i = w ? state.idols[w.idol_id] : undefined;
  if (!w || !def || !i) throw new GameError('err.notFound');
  const mult = hasTrait(i, 'rebel') ? 1.6 : hasTrait(i, 'ambitious') ? 1.3 : hasTrait(i, 'cheerful') ? 0.6 : 1;
  i.condition.mood = clamp(i.condition.mood + def.decline_mood * mult, 0, 100);
  i.condition.stress = clamp(i.condition.stress + 2 * mult, 0, 100);
  (i.wish_history ??= []).push(def.id);
  state.idol_wishes = state.idol_wishes!.filter((x) => x.id !== wishId);
  state.last_wish = { idol_id: i.id, wish: def.id, gains: {}, accepted: false };
}
