import { describe, expect, it } from 'vitest';
import { applyAction } from './actions';
import { albumNet, eraScore, houseOpen, nightOf, runBrand, shopFlow, songEnergy, validLayout, type Duel } from './brand';
import { hubData } from '@/data/catalog';
import { player } from './core';
import { groupFans, generateIdol } from './idol';
import { rngFor } from './core';
import { runConcerts } from './stage';
import type { Concert, GameState, Genre, Group, Release, WeekReport } from './types';
import { newGame } from './world';

const report = (): WeekReport => ({ week: 1, money_delta: 0, fans_delta: 0, lines: [], new_events: [] });
const GENRES: Genre[] = ['EDM', 'Ballad', 'Dance-pop', 'R&B', 'House'];
function setup(): { s: GameState; g: Group } {
  const s = newGame({ seed: 7, agencyName: 'Test Ent' });
  s.week = 60;
  player(s).money = 5e9;
  const g = Object.values(s.groups).find((x) => x.type === 'group' && x.status === 'active' && x.member_ids.length >= 4 && x.member_ids.length <= 6)!;
  g.agency_id = s.player_agency_id;
  for (const id of g.member_ids) { s.idols[id]!.agency_id = s.player_agency_id; s.idols[id]!.condition.stamina = 90; }
  g.release_ids = GENRES.map((genre, k) => {
    const id = `r${k}`;
    s.releases[id] = { id, group_id: g.id, agency_id: g.agency_id, title: `Uji ${k}`, format: 'mini', genre, concept: 'Fresh', release_week: 20, score: { total: 75 }, streams_total: 1000 * (k + 1), weekly_streams: [], weekly_sales: [], peak: {} } as unknown as Release;
    return id;
  });
  return { s, g };
}
const act = (s: GameState, a: Record<string, unknown>) => { const r = applyAction(s, a); expect(r.error).toBeUndefined(); return r.state; };
const err = (s: GameState, a: Record<string, unknown>) => applyAction(s, a).error?.key;
const trainee = (s: GameState, key: string, agency: string, v: number) => {
  const i = generateIdol(s, rngFor(s, 1, key), { agencyId: agency, quality: 0.5, status: 'trainee' });
  for (const k of ['vocal', 'dance', 'rap', 'stage'] as const) { i.stats[k] = v; i.potential[k] = 100; }
  i.condition.stamina = 90;
  s.idols[i.id] = i;
  return i;
};

describe('V3.8', () => {
  it('setlist: urutan mengubah malam, hit di akhir = encore, hasil memengaruhi konser', () => {
    const { s, g } = setup();
    const songs = g.release_ids.map((id) => s.releases[id]!);
    expect(nightOf(songs).end).toBe('encore');
    expect(nightOf(songs).score).toBeGreaterThan(nightOf([...songs].reverse()).score);
    expect(songEnergy(songs[0]!)).toBeGreaterThan(songEnergy(songs[1]!));
    const c: Concert = { id: 'k1', group_id: g.id, venue: 'hall', market: 'KR', week: 60, shows: 1, ticket_price: 60000 };
    s.concerts.push(c);
    expect(err(s, { type: 'set_setlist', concert_id: 'k1', release_ids: ['r0', 'r0', 'r1', 'r2', 'r3'] })).toBe('err.invalid');
    const gain = (ids: string[]) => { const t = act(s, { type: 'set_setlist', concert_id: 'k1', release_ids: ids }); runConcerts(t, report()); return t.concerts.find((x) => x.id === 'k1')!; };
    const good = gain(g.release_ids);
    expect(good.night!.curve).toHaveLength(5);
    expect(good.result!.fans_gain).toBeGreaterThan(gain([...g.release_ids].reverse()).result!.fans_gain);
  });
  it('kotak album: isi mewah menipiskan untung per album; isi aneh ditolak', () => {
    const { s, g } = setup();
    const full = { color: '#FF6FA8', items: hubData().box.map((x) => x.id) };
    expect(albumNet({ box: full })).toBeGreaterThan(0);
    expect(albumNet({ box: full })).toBeLessThan(albumNet({}) / 2);
    expect(act(s, { type: 'save_box', group_id: g.id, box: full }).groups[g.id]!.box).toEqual(full);
    expect(err(s, { type: 'save_box', group_id: g.id, box: { color: '#FF6FA8', items: ['emas'] } })).toBe('err.invalid');
  });
  it('identitas era: cocok, kontras, dan baru = nilai penuh', () => {
    const { s, g } = setup();
    const era = { pattern: 'dots', colors: ['#FFFFFF', '#2B3A7A'] as [string, string], symbol: 'star' };
    expect(eraScore(era, 'Cute').score).toBe(100);
    expect(eraScore(era, 'Dark', era).tips).toEqual(['fit', 'fresh']);
    expect(eraScore({ ...era, colors: ['#FFFFFF', '#F4EEFF'] }, 'Cute').tips).toEqual(['contrast']);
    expect(act(s, { type: 'save_era', group_id: g.id, era }).groups[g.id]!.era).toEqual(era);
    expect(err(s, { type: 'save_era', group_id: g.id, era: { ...era, pattern: 'x' } })).toBe('err.invalid');
  });
  it('julukan: diterima menempel; diabaikan tetap menempel tanpa rasa bangga', () => {
    const { s, g } = setup();
    const id = g.member_ids[0]!;
    s.hub = { nick: { idol_id: id, group_id: g.id, id: 'bread', week: 60 } };
    const t = act(s, { type: 'nick_reply', reply: 'accept' });
    expect(t.idols[id]!.nickname).toMatchObject({ id: 'bread', proud: true });
    expect(t.articles?.some((a) => a.def === 'nickname')).toBe(true);
    expect(err(t, { type: 'nick_reply', reply: 'accept' })).toBe('err.notFound');
    s.week = 63;
    runBrand(s);
    expect(s.idols[id]!.nickname?.proud).toBe(false);
  });
  it('duel: menang taruhan kontrak membawa lawan, kalah melepas trainee; sekali per musim', () => {
    const { s } = setup();
    const foeAgency = Object.values(s.agencies).find((a) => !a.is_player)!;
    const me = trainee(s, 'a', s.player_agency_id, 90);
    const foe = trainee(s, 'b', foeAgency.id, 20);
    const duel: Duel = { key: 'x', rival_id: foe.id, rival: foe.stage_name, agency: foeAgency.name };
    s.hub = { duel };
    const go = { type: 'duel_start', idol_id: me.id, stake: 'contract', stat: 'vocal' };
    const t = act(s, go);
    expect(t.hub!.duel!.win).toBe(true);
    expect(t.idols[foe.id]!.agency_id).toBe(s.player_agency_id);
    expect(err(t, go)).toBe('err.notFound');
    foe.stats = { ...me.stats }; for (const k of ['vocal', 'dance', 'rap', 'stage'] as const) me.stats[k] = 20;
    expect(act(s, go).idols[me.id]!.agency_id).toBe(foeAgency.id);
    delete s.hub.duel;
    runBrand(s);
    expect(s.hub.duel).toBeDefined();
    expect(s.idols[s.hub.duel!.rival_id]!.agency_id).not.toBe(s.player_agency_id);
  });
  it('toko pop-up: tata letak menentukan pembeli, tutup setelah empat minggu', () => {
    const { s, g } = setup();
    const good = 's.sps...s...sc..';
    expect(validLayout(good)).toBe(true);
    expect(shopFlow(good).buy).toBeGreaterThan(0.6);
    expect(shopFlow('................').buy).toBe(0);
    expect(shopFlow('sss.......s..scc'.replace('scc', 'c.c')).tips).toContain('reach'); // pintu terhalang rak
    expect(validLayout('..............s.')).toBe(false);
    const t = act(s, { type: 'popup_open', group_id: g.id, layout: good });
    expect(err(t, { type: 'popup_open', group_id: g.id, layout: good })).toBe('err.hub.wait');
    for (let k = 0; k < 4; k++) { runBrand(t); t.week++; }
    expect(t.hub!.popup).toBeNull();
    expect(t.hub!.popup_last!.visitors).toBeGreaterThan(0);
    expect(player(t).money).toBeGreaterThan(player(s).money * 0.99);
  });
  it('rumah terbuka: bocoran dihitung di mesin, setahun sekali', () => {
    const { s, g } = setup();
    const play = (pick: (x: string, leaks: string[]) => boolean) => {
      let t = act(s, { type: 'house_start' });
      for (let n = 0; n < 4; n++) { const r = t.hub!.house!.rooms[t.hub!.house!.step]!; t = act(t, { type: 'house_hide', hidden: r.items.flatMap((x, k) => (pick(x, hubData().house.leaks) ? [k] : [])) }); }
      return t;
    };
    const clean = play((x, l) => l.includes(x));
    const none = play(() => false);
    expect(clean.hub!.house).toMatchObject({ leaked: 0, wrong: 0 });
    expect(none.hub!.house!.leaked).toBe(12);
    expect(groupFans(clean.groups[g.id]!)).toBeGreaterThan(groupFans(none.groups[g.id]!));
    expect(houseOpen(clean)).toBe(false);
    expect(err(clean, { type: 'house_start' })).toBe('err.hub.year');
  });
});
