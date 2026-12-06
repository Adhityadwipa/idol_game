// Pasar demo lagu: tawaran demo mingguan dari komposer (kualitas beragam) yang bisa dibeli,
// disimpan di koleksi, lalu dipakai di tahap 1 produksi tanpa biaya tambahan.
import { addLog, addMoney, clamp, player, rngFor, uid } from './core';
import { GameError } from './recruit';
import { topTrends } from './market';
import { GENRES, type GameState, type Genre, type ID, type WeekReport } from './types';

export interface DemoItem { id: ID; genre: Genre; quality: number; hook: number; composer: string; price: number; week: number; expires?: number; member_id?: ID }

const COMPOSERS = ['Han Studio', 'Blue Note Lab', 'Moonlit Works', 'SOUNDBAY', 'Ryu Beats', 'Nova Sound', 'Echo Factory', 'Pixel Tone', 'Velvet Keys', 'Aurora Lab', 'Starfall Music', 'Neon Garden'];

/** Grade demo dari kualitas + hook. */
export function demoGrade(d: { quality: number; hook: number }): 'C' | 'B' | 'A' | 'S' | 'SS' {
  const v = d.quality * 0.7 + d.hook * 0.3;
  return v >= 85 ? 'SS' : v >= 72 ? 'S' : v >= 60 ? 'A' : v >= 45 ? 'B' : 'C';
}

/** Tawaran demo minggu ini: 3–5 demo, kedaluwarsa 4 minggu; kualitas lebih tinggi = lebih mahal. */
export function rollDemoOffers(state: GameState, report: WeekReport): void {
  const rng = rngFor(state, state.week, 'demo-market');
  state.demo_offers = (state.demo_offers ?? []).filter((d) => (d.expires ?? 0) > state.week);
  if (state.demo_offers.length >= 8) return;
  const a = player(state);
  const n = rng.int(1, 3);
  for (let k = 0; k < n; k++) {
    // sesekali muncul demo hit dari komposer top
    const tier = rng.chance(0.08) ? 4 : rng.chance(0.2) ? 3 : rng.int(0, 2);
    const quality = clamp(Math.round(rng.normal(38 + tier * 13 + a.staff.producer * 2, 6)), 15, 99);
    const hook = clamp(Math.round(rng.normal(35 + tier * 13 + a.staff.ar * 2, 10)), 10, 99);
    // A&R: makin tinggi levelnya, makin sering demo yang datang sesuai genre yang sedang tren
    const genre = rng.chance(a.staff.ar * 0.12) ? (topTrends(state).genres[0] as Genre) : rng.pick(GENRES);
    const price = Math.round(((2 + tier * tier * 4) * 1_000_000 * rng.range(0.85, 1.2)) / 100_000) * 100_000;
    state.demo_offers.push({ id: uid(state, 'dm'), genre, quality, hook, composer: rng.pick(COMPOSERS), price, week: state.week, expires: state.week + 4 });
    if (tier >= 3) report.lines.push({ key: 'rep.demoHit', vars: { composer: state.demo_offers[state.demo_offers.length - 1]!.composer } });
  }
}

export function buyDemo(state: GameState, offerId: ID): void {
  const d = (state.demo_offers ?? []).find((x) => x.id === offerId);
  if (!d) throw new GameError('err.notFound');
  const a = player(state);
  if (a.money < d.price) throw new GameError('err.money');
  if ((state.demo_library ?? []).length >= 12) throw new GameError('err.demoFull');
  addMoney(state, a.id, -d.price, 'production');
  state.demo_offers = state.demo_offers!.filter((x) => x !== d);
  (state.demo_library ??= []).push({ ...d, expires: undefined });
  addLog(state, 'log.demoBought', { composer: d.composer, grade: demoGrade(d) });
}

/** Jual kembali demo dari koleksi (setengah harga). */
export function sellDemo(state: GameState, id: ID): void {
  const d = (state.demo_library ?? []).find((x) => x.id === id);
  if (!d) throw new GameError('err.notFound');
  state.demo_library = state.demo_library!.filter((x) => x !== d);
  addMoney(state, player(state).id, Math.round(d.price / 2), 'production');
}
