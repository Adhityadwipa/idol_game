// Karya ciptaan member (lagu, lirik, koreografi): punya judul & peringkat dari skill,
// bisa dibeli grup lain lewat tawaran yang dinegosiasikan.
import { addLog, addMoney, clamp, player, rngFor, uid } from './core';
import { randomTitle, takenTitles } from './comeback';
import { demoGrade } from './demos';
import { addWork, idolTag } from './idol';
import { GameError } from './recruit';
import { GENRES, type GameState, type ID, type Idol, type WeekReport } from './types';

export type CreationKind = 'song' | 'lyrics' | 'choreo';
export interface Creation { id: ID; idol_id: ID; kind: CreationKind; title: string; quality: number; grade: ReturnType<typeof demoGrade>; week: number; demo_id?: ID; release_id?: ID; sold?: { group_id: ID; price: number } }
export interface CreationOffer { id: ID; creation_id: ID; group_id: ID; price: number; round: number; expires: number; countered?: boolean }

/** Keinginan idol yang menghasilkan karya. */
export const WISH_CREATION: Record<string, CreationKind> = {
  produce_music: 'song', compose_ballad: 'song', rap_mixtape: 'song', instrument: 'song', dj_set: 'song', write_lyrics: 'lyrics', choreograph: 'choreo',
};

const skillFor = (i: Idol, k: CreationKind) => (k === 'song' ? (i.stats.producing + i.stats.songwriting) / 2 : k === 'lyrics' ? i.stats.songwriting : (i.stats.dance + i.stats.stage) / 2);

/** Nilai pasar wajar (tersembunyi dari pemain, dipakai pembeli saat menawar). */
export const creationValue = (c: Creation) => Math.max(1_000_000, Math.round((c.quality * c.quality * 2_000) / 100_000) * 100_000);

export function makeCreation(state: GameState, i: Idol, kind: CreationKind, seed: string, quality?: number, demoId?: ID): Creation {
  const rng = rngFor(state, state.week, `creation|${seed}`);
  const q = quality ?? clamp(Math.round(rng.normal(20 + skillFor(i, kind) * 0.8, 8)), 10, 99);
  const taken = new Set([...takenTitles(state), ...(state.creations ?? []).map((c) => c.title.toLowerCase())]);
  const c: Creation = { id: uid(state, 'cr'), idol_id: i.id, kind, title: randomTitle(rng, { taken }), quality: q, grade: demoGrade({ quality: q, hook: q }), week: state.week, ...(demoId ? { demo_id: demoId } : {}) };
  (state.creations ??= []).push(c);
  return c;
}

/** Tiap minggu: karya grade B+ yang belum terjual bisa dilirik grup NPC (satu tawaran aktif). */
export function rollCreationOffers(state: GameState, report: WeekReport): void {
  const o = state.creation_offer;
  if (o && o.expires > state.week) return;
  state.creation_offer = null;
  const rng = rngFor(state, state.week, 'creation-offer');
  const pool = (state.creations ?? []).filter((c) => !c.sold && c.grade !== 'C' && state.idols[c.idol_id]?.agency_id === state.player_agency_id);
  const buyers = Object.values(state.groups).filter((g) => g.agency_id !== state.player_agency_id && g.status === 'active');
  if (!pool.length || !buyers.length || !rng.chance(Math.min(0.5, 0.12 * pool.length))) return;
  const c = rng.pick(pool);
  const g = rng.pick(buyers);
  state.creation_offer = { id: uid(state, 'co'), creation_id: c.id, group_id: g.id, price: Math.round((creationValue(c) * rng.range(0.7, 1.05)) / 100_000) * 100_000, round: 0, expires: state.week + 2 };
  report.lines.push({ key: 'rep.creationOffer', vars: { group: g.name, title: c.title } });
}

function sell(state: GameState, c: Creation, groupId: ID, price: number): void {
  const i = state.idols[c.idol_id];
  addMoney(state, player(state).id, price, 'production');
  c.sold = { group_id: groupId, price };
  const demo = c.demo_id ? (state.demo_library ?? []).find((d) => d.id === c.demo_id) : undefined;
  if (demo) state.demo_library = state.demo_library!.filter((d) => d !== demo);
  // grup pembeli langsung merilis lagu dari karya ini minggu ini (masuk chart seperti rilisan lain)
  const g = state.groups[groupId];
  if (g?.agency_id) {
    const old = state.npc_plans.find((p) => p.group_id === groupId);
    state.npc_plans = state.npc_plans.filter((p) => p !== old);
    const genre = demo?.genre ?? GENRES[c.quality % GENRES.length]!;
    state.npc_plans.push({ agency_id: g.agency_id, group_id: groupId, week: state.week, quality: Math.max(old?.quality ?? 0, c.quality), concept: old?.concept ?? g.identity_concept, genre, title: c.title, creation_id: c.id });
  }
  if (i) {
    i.personal_fame += Math.round(price / 200_000);
    addWork(i, c.kind === 'choreo' ? 'choreo' : c.kind === 'lyrics' ? 'lyrics' : 'produce');
    addLog(state, 'log.creationSold', { name: idolTag(state, i), title: c.title, group: state.groups[groupId]?.name ?? '' });
  }
  state.creation_offer = null;
}

/**
 * Jawab tawaran: terima, tolak, atau tawar balik (`ask`). Peluang pembeli setuju turun saat harga
 * minta melewati nilai wajar; bila tidak setuju, pembeli menawar di tengah (maks 2 ronde) lalu mundur.
 * Mengembalikan hasil untuk ditampilkan.
 */
export function answerCreationOffer(state: GameState, choice: 'accept' | 'decline' | 'counter', ask = 0): 'sold' | 'declined' | 'countered' | 'walked' {
  const o = state.creation_offer;
  const c = o && (state.creations ?? []).find((x) => x.id === o.creation_id);
  if (!o || !c || c.sold) throw new GameError('err.notFound');
  if (choice === 'decline') { state.creation_offer = null; return 'declined'; }
  if (choice === 'accept') { sell(state, c, o.group_id, o.price); return 'sold'; }
  if (ask <= o.price) { sell(state, c, o.group_id, ask); return 'sold'; }
  const rng = rngFor(state, state.week, `creation-nego|${o.id}|${o.round}`);
  const ratio = ask / creationValue(c);
  if (rng.chance(clamp(1.5 - ratio, 0, 0.95))) { sell(state, c, o.group_id, ask); return 'sold'; }
  if (o.round >= 1 || ratio > 1.8) { state.creation_offer = null; return 'walked'; }
  o.price = Math.round((o.price + ask) / 2 / 100_000) * 100_000;
  o.round += 1;
  o.countered = true;
  return 'countered';
}
