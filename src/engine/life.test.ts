import { describe, expect, it } from 'vitest';
import { applyAction } from './actions';
import { hubData } from '@/data/catalog';
import { player } from './core';
import { openCall, runLife, snackGuess, WALL_MAX, type Snack } from './life';
import type { GameState, Group } from './types';
import { newGame } from './world';

function setup(): { s: GameState; g: Group; ids: string[] } {
  const s = newGame({ seed: 7, agencyName: 'Test Ent' });
  s.week = 60;
  player(s).money = 5e9;
  const g = Object.values(s.groups).find((x) => x.type === 'group' && x.status === 'active' && x.member_ids.length >= 4)!;
  g.agency_id = s.player_agency_id;
  for (const id of g.member_ids) { const i = s.idols[id]!; i.agency_id = s.player_agency_id; Object.assign(i.condition, { stamina: 50, stress: 60, mood: 40, health: 100, injury_weeks: 0 }); i.hiatus_weeks = 0; }
  return { s, g, ids: g.member_ids };
}
const act = (s: GameState, a: Record<string, unknown>) => { const r = applyAction(s, a); expect(r.error).toBeUndefined(); return r.state; };
const err = (s: GameState, a: Record<string, unknown>) => applyAction(s, a).error?.key;

describe('V3.9', () => {
  it('panggilan video: tiga jawaban, yang terbaik memberi fans terbanyak, kedaluwarsa setelah 3 minggu', () => {
    const { s, g, ids } = setup();
    const asks = hubData().asks.slice(0, 3);
    s.hub = { fancall: { group_id: g.id, week: 60, step: 0, list: asks.map((a) => ({ idol_id: ids[0]!, ask: a.id })) } };
    let best = s;
    for (const a of asks) best = act(best, { type: 'fancall_answer', answer: a.best });
    let slow = s;
    for (const a of asks) { expect(a).toBeDefined(); slow = act(slow, { type: 'fancall_answer', answer: -1 }); }
    expect(best.hub!.fancall!.fans).toBeGreaterThan(0);
    expect(slow.hub!.fancall!.fans).toBe(0);
    expect(err(best, { type: 'fancall_answer', answer: 0 })).toBe('err.notFound');
    s.week = 63;
    expect(openCall(s)).toBeUndefined();
  });
  it('dinding pesan: satu balasan per minggu, ditemukan dua minggu kemudian, jumlah dibatasi', () => {
    const { s, g, ids } = setup();
    s.hub = { wall: [{ id: 'w1', week: 59, kind: 'eat', group_id: g.id }, { id: 'w2', week: 59, kind: 'bus', group_id: g.id }], wall_seq: 2 };
    const t = act(s, { type: 'wall_reply', note_id: 'w1', idol_id: ids[0]! });
    expect(err(t, { type: 'wall_reply', note_id: 'w2', idol_id: ids[0]! })).toBe('err.hub.wait');
    const outsider = Object.values(s.idols).find((i) => i.agency_id !== s.player_agency_id)!;
    expect(err(s, { type: 'wall_reply', note_id: 'w1', idol_id: outsider.id })).toBe('err.invalid');
    const before = t.groups[g.id]!.fans.core;
    t.week = 62;
    runLife(t);
    expect(t.hub!.wall!.find((n) => n.id === 'w1')!.reply!.found).toBe(true);
    expect(t.groups[g.id]!.fans.core).toBeGreaterThan(before);
    for (let k = 0; k < 40; k++) { t.week++; runLife(t); }
    expect(t.hub!.wall!.length).toBeLessThanOrEqual(WALL_MAX);
    expect(new Set(t.hub!.wall!.map((n) => n.id)).size).toBe(t.hub!.wall!.length);
  });
  it('lomba mirip: peringkat 1–5, juri tanpa peringkat', () => {
    const { s, g, ids } = setup();
    s.hub = { look: { idol_id: ids[0]!, group_id: g.id, week: 60 } };
    const a = act(s, { type: 'look_join', way: 'over' }).hub!.look!;
    expect(a.rank).toBeGreaterThanOrEqual(1);
    expect(a.rank).toBeLessThanOrEqual(5);
    const j = act(s, { type: 'look_join', way: 'judge' });
    expect(j.hub!.look!.rank).toBeUndefined();
    expect(err(j, { type: 'look_join', way: 'calm' })).toBe('err.notFound');
  });
  it('paket: pulang butuh ongkos dan memulihkan paling banyak', () => {
    const { s, ids } = setup();
    s.hub = { parcel: { idol_id: ids[0]!, week: 60, food: 'stew', note: 1 } };
    const home = act(s, { type: 'parcel_care', care: 'home' });
    expect(home.idols[ids[0]!]!.condition.stress).toBe(25);
    expect(player(home).money).toBeLessThan(player(s).money);
    const share = act(s, { type: 'parcel_care', care: 'share' });
    expect(share.idols[ids[1]!]!.condition.mood).toBeGreaterThan(40);
    player(s).money = 0;
    expect(err(s, { type: 'parcel_care', care: 'home' })).toBe('err.money');
  });
  it('taruhan: rambut hukuman kembali seminggu kemudian, kecuali sudah diubah pemain', () => {
    const { s, g, ids } = setup();
    s.hub = { bet: { group_id: g.id, a: ids[0]!, b: ids[1]!, game: 'race', week: 60 }, bet_last: 60 };
    expect(err(s, { type: 'bet_judge', guess: ids[2]!, penalty: 'hair' })).toBe('err.invalid');
    const t = act(s, { type: 'bet_judge', guess: ids[0]!, penalty: 'hair' });
    const loser = t.hub!.bet!.loser!;
    const old = s.idols[loser]!.appearance.hairColor;
    expect(t.idols[loser]!.appearance.hairColor).not.toBe(old);
    const own = structuredClone(t);
    own.idols[loser]!.appearance.hairColor = '#123456';
    for (const x of [t, own]) { x.week = 61; runLife(x); }
    expect(t.idols[loser]!.appearance).toEqual(s.idols[loser]!.appearance);
    expect(own.idols[loser]!.appearance.hairColor).toBe('#123456');
    expect(t.hub!.hair_back).toEqual([]);
  });
  it('camilan: desain menaikkan nilai, laris untung dan gagal rugi, selesai setelah 4 minggu', () => {
    const { s, g, ids } = setup();
    const look = { pattern: 'dots', colors: ['#FFFFFF', '#2B3A7A'], symbol: 'star' };
    const design = { flavor: 'honey', look, face: ids[0]! };
    expect(snackGuess(s, g, { ...design, look: { ...look, colors: ['#FFFFFF', '#F4EEFF'] } } as never).value).toBeLessThan(snackGuess(s, g, design as never).value);
    expect(err(s, { type: 'snack_sell', group_id: g.id, design: { ...design, flavor: 'besi' } })).toBe('err.invalid');
    const net = (grade: Snack['grade']) => {
      const t = act(s, { type: 'snack_sell', group_id: g.id, design });
      expect(err(t, { type: 'snack_sell', group_id: g.id, design })).toBe('err.hub.wait');
      t.hub!.snacks![0]!.grade = grade;
      for (let k = 0; k < 4; k++) { t.week++; runLife(t); }
      const n = t.hub!.snacks![0]!;
      expect(n.done).toBe(true);
      return n.weeks.reduce((x, w) => x + w.profit, 0) - n.cost;
    };
    expect(net('hit')).toBeGreaterThan(net('ok'));
    expect(net('ok')).toBeGreaterThan(0);
    expect(net('flop')).toBeLessThan(0);
  });
});
