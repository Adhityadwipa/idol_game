import { describe, expect, it } from 'vitest';
import { hubData } from '@/data/catalog';
import { applyAction } from './actions';
import { player } from './core';
import { tuneOf, tuneScore, type Tune } from './craft';
import { runHub } from './hub';
import { groupFans, isAvailable } from './idol';
import { answerSleeper, cardCode, cardKey, coverRivals, holdMusical, seasonOf, seasonSongs, SLEEPER_CAUSES } from './studio';
import { owns } from './style';
import { landmarks, whatIfChoices } from './town';
import type { GameState, Group, WeekReport } from './types';
import { newGame } from './world';

const report = (): WeekReport => ({ week: 1, money_delta: 0, fans_delta: 0, lines: [], new_events: [] });
/** Agensi pemain dengan satu grup debut milik sendiri dan satu rilisan bertema musim dingin. */
function setup(): { s: GameState; g: Group; r: string } {
  const s = newGame({ seed: 7, agencyName: 'Test Ent' });
  s.week = 60;
  player(s).money = 5e9;
  const g = Object.values(s.groups).find((x) => x.type === 'group' && x.status === 'active' && x.debut_week !== null && x.debut_week < 0 && x.member_ids.length >= 4 && x.member_ids.length <= 6 && groupFans(x) > 5000)!;
  g.agency_id = s.player_agency_id;
  for (const id of g.member_ids) { const i = s.idols[id]!; i.agency_id = s.player_agency_id; i.condition.stamina = 90; i.loyalty = 60; }
  for (const o of Object.values(s.groups).filter((x) => x !== g && x.status === 'active').slice(0, 8)) add(s, o, `o${o.id}`);
  const r = add(s, g, 'rx');
  return { s, g, r };
}
function add(s: GameState, g: Group, id: string): string {
  s.releases[id] = { id, group_id: g.id, agency_id: g.agency_id, title: `Uji ${id}`, format: 'mini', tracks: 5, concept: 'Fresh', theme: 'winter', genre: 'Ballad', release_week: 20, mv_views: 1000, weekly_streams: [], weekly_sales: [], peak: {}, show_wins: {}, score: { total: 70, grade: 'B' }, decay: 0.8, streams_total: 5000, physical_total: 100, first_week_sales: 1, preorders: 0, wins: 0, revenue: 0, cover_seed: 5 } as unknown as GameState['releases'][string];
  g.release_ids = [id];
  return id;
}
const act = (s: GameState, a: Record<string, unknown>) => { const r = applyAction(s, a); expect(r.error).toBeUndefined(); return r.state; };
const err = (s: GameState, a: Record<string, unknown>) => applyAction(s, a).error?.key;

describe('dunia idol: karya', () => {
  it('lagu berlapis: nilai naik bila lengkap, tersimpan, dan masukan aneh ditolak', () => {
    const { s, r } = setup();
    const good: Tune = { drum: 1, bass: 2, chord: 3, notes: [2, 3, 4, 3, 5, 4, 3, 2], tempo: 0 };
    expect(tuneScore(good, 'Ballad')).toEqual({ score: 100, tips: [] });
    expect(tuneScore({ ...good, drum: 0, notes: Array(8).fill(-1) }, 'Ballad').score).toBeLessThan(50);
    expect(act(s, { type: 'save_tune', target: r, tune: good }).releases[r]!.tune).toEqual(good);
    expect(err(s, { type: 'save_tune', target: r, tune: { ...good, notes: [9] } })).toBeDefined();
    const other = Object.values(s.releases).find((x) => x.agency_id !== s.player_agency_id)!;
    expect(err(s, { type: 'save_tune', target: other.id, tune: good })).toBe('err.notFound');
    expect(tuneOf(s.releases[r]!)).toEqual(tuneOf(s.releases[r]!));
  });
  it('poster serasi memberi buzz sekali tiap 8 minggu, dan muncul di kota', () => {
    const { s, g } = setup();
    g.buzz = 10;
    const p = { type: 'save_poster', group_id: g.id, look: 'sunset', layout: 'top', tag: 0, star: null };
    let t = act(s, p);
    expect(t.hub!.posters![g.id]!.match).toBe(true);
    expect(t.groups[g.id]!.buzz).toBe(18);
    t = act(t, { ...p, layout: 'solo', star: g.member_ids[0] });
    expect(t.groups[g.id]!.buzz).toBe(18);
    expect(landmarks(t).some((x) => x.kind === 'poster')).toBe(true);
    expect(err(s, { ...p, look: 'nope' })).toBe('err.invalid');
  });
  it('musikal: tiga pemeran berbeda, ada jeda; tukar lagu mengangkat dua lagu', () => {
    const { s, g, r } = setup();
    const [a, b, c] = g.member_ids.filter((id) => isAvailable(s.idols[id]!));
    const cast = { lead: a, villain: b, clown: c };
    expect(() => holdMusical(structuredClone(s), 'bakery', { lead: a!, villain: a!, clown: c! })).toThrow();
    let t = act(s, { type: 'musical', show: 'bakery', cast });
    expect(t.hub!.musical!.cast).toHaveLength(3);
    expect(err(t, { type: 'musical', show: 'bakery', cast })).toBe('err.hub.wait');
    const o = coverRivals(t, t.groups[g.id]!)[0]!;
    t = act(t, { type: 'swap_songs', group_id: g.id, other_id: o.id });
    expect(t.chart_events!.map((e) => e.release_id).sort()).toEqual([r, o.release_ids[0]].sort());
    expect(err(t, { type: 'swap_songs', group_id: g.id, other_id: o.id })).toBe('err.hub.wait');
  });
  it('lagu tertidur: bangun sendiri, tebakan tepat lebih kuat, dan yang diabaikan selesai sendiri', () => {
    const { s, r } = setup();
    const t = structuredClone(s);
    for (let k = 0; k < 80 && !t.hub?.sleeper; k++) { t.week++; runHub(t, report()); }
    expect(t.hub!.sleeper!.release_id).toBe(r);
    expect(t.hub!.sleeper!.options).toContain(t.hub!.sleeper!.cause);
    const mult = (guess: string) => { const x = structuredClone(t); answerSleeper(x, guess, true); return x.chart_events!.find((e) => e.release_id === r)!.mult; };
    const cause = t.hub!.sleeper!.cause;
    expect(SLEEPER_CAUSES as readonly string[]).toContain(cause);
    expect(mult(cause)).toBeGreaterThan(mult(t.hub!.sleeper!.options.find((x) => x !== cause)!));
    t.week = t.hub!.sleeper!.until; runHub(t, report());
    expect(t.hub!.sleeper!.guess).toBe('-');
  });
  it('sayembara kostum: tiga desain, pemenang dipakai di panggung', () => {
    const { s, g } = setup();
    let t = act(s, { type: 'contest_open', group_id: g.id });
    const d = t.hub!.contest!.designs;
    expect(new Set(d.map((x) => x.outfit)).size).toBe(3);
    t = act(t, { type: 'contest_pick', n: 1 });
    expect(owns(t, d[1]!.outfit)).toBe(true);
    expect(t.idols[g.member_ids[0]!]!.style_slots?.stage).toBe(d[1]!.outfit);
    expect(err(t, { type: 'contest_pick', n: 0 })).toBe('err.invalid');
    expect(err(t, { type: 'contest_open', group_id: g.id })).toBe('err.hub.wait');
  });
  it('lagu musiman kembali tiap tahun saat musimnya mulai', () => {
    const { s, r } = setup();
    let hits = 0;
    for (let k = 0; k < 96; k++) { s.week++; s.chart_events = []; runHub(s, report()); if ((s.chart_events as { kind: string }[]).some((e) => e.kind === 'season')) { hits++; expect(seasonOf(s.week)).toBe('winter'); } }
    expect(hits).toBe(2);
    while (seasonOf(s.week) !== 'winter') s.week++;
    expect(seasonSongs(s).map((x) => x.id)).toEqual([r]);
    const t = act(s, { type: 'season_song', release_id: r });
    expect(err(t, { type: 'season_song', release_id: r })).toBe('err.invalid');
  });
  it('kartu foto: paket terbatas, kembar jadi kode, kode bisa diterima teman', () => {
    const { s, r } = setup();
    runHub(s, report());
    let t = s;
    for (let k = 0; k < 5; k++) t = act(t, { type: 'card_pack', release_id: r });
    expect(Object.values(t.hub!.cards!.own).reduce((a, b) => a + b, 0)).toBe(15);
    expect(err(t, { type: 'card_pack', release_id: r })).toBe('err.hub.packs');
    const key = Object.entries(t.hub!.cards!.own).find(([, n]) => n > 1)![0];
    const code = cardCode(t, key);
    const n = t.hub!.cards!.own[key]!;
    expect(act(t, { type: 'card_send', key }).hub!.cards!.own[key]).toBe(n - 1);
    const f = act(newGame({ seed: 9, agencyName: 'Teman' }), { type: 'card_receive', code });
    expect(f.hub!.cards!.foreign![0]!.n).toBe(t.hub!.cards!.sets[0]!.cast[Number(key.split('|')[1])]!.n);
    expect(err(f, { type: 'card_receive', code })).toBe('err.card.have');
    expect(err(f, { type: 'card_receive', code: 'KAC1.bukan-kode-asli' })).toBe('err.friend.code');
    const set = t.hub!.cards!.sets[0]!;
    set.cast.forEach((_, k) => [false, true].forEach((rare) => { t.hub!.cards!.own[cardKey(set, k, rare)] = 1; }));
    t.week++;
    expect(act(t, { type: 'card_pack', release_id: r }).hub!.cards!.sets[0]!.done).toBe(true);
  });
});

describe('dunia idol: kehidupan', () => {
  it('bagaimana jika: setahun sekali dan tidak mengubah grup asli', () => {
    const { s, g } = setup();
    for (const c of whatIfChoices(s)) expect(act(s, { type: 'what_if', kind: c.kind, ref: c.ref }).hub!.whatif!.name).toBe(c.name);
    const t = act(s, { type: 'what_if', kind: 'rival', ref: g.id });
    expect(t.groups[g.id]).toEqual(s.groups[g.id]);
    expect(err(t, { type: 'what_if', kind: 'rival', ref: g.id })).toBe('err.hub.year');
  });
  it('kapsul terkubur saat debut dan baru bisa dibuka 3 tahun kemudian', () => {
    const { s, g } = setup();
    g.debut_week = 50;
    runHub(s, report());
    expect(err(s, { type: 'capsule_open', group_id: g.id })).toBe('err.hub.wait');
    let t = act(s, { type: 'capsule_note', group_id: g.id, note: ' halo ' });
    expect(t.hub!.capsules![0]!.note).toBe('halo');
    t.week = 50 + 144;
    t = act(t, { type: 'capsule_open', group_id: g.id });
    expect(t.hub!.capsules![0]!.msgs.every((m) => m.ok !== undefined)).toBe(true);
    expect(err(t, { type: 'capsule_open', group_id: g.id })).toBe('err.notFound');
  });
  it('radio: satu telepon tiap kali, jawaban tercatat, dan teks semua telepon ada', async () => {
    const { s, g } = setup();
    let calls = 0;
    let t = s;
    for (let k = 0; k < 60; k++) {
      t.week++; runHub(t, report());
      const open = t.hub!.radio!.calls.filter((c) => c.choice === undefined);
      expect(open.length).toBeLessThanOrEqual(1);
      if (open.length && isAvailable(t.idols[g.member_ids[0]!]!)) { calls++; t = act(t, { type: 'radio_answer', idol_id: g.member_ids[0], choice: 0 }); }
    }
    expect(calls).toBeGreaterThan(5);
    const { idGame: id } = await import('@/i18n/locales/id.game');
    for (const c of hubData().calls) for (const x of ['q', 'a1', 'a2', 'a3', 'y', 'n']) expect(id[`rad.${c.id}.${x}` as keyof typeof id]).toBeTruthy();
  });
  it('hantu: tebakan benar membuka cerita, dan akhir cerita memberi demo langka', () => {
    const { s, g } = setup();
    let t = s;
    for (let c = 0; c < 5; c++) {
      t = act(t, { type: 'ghost_start', idol_id: g.member_ids[c % 4] });
      for (let k = 0; k < 3; k++) t = act(t, { type: 'ghost_step', room: t.hub!.ghost!.run!.steps[k]!.clue });
      expect(t.hub!.ghost!.chapter).toBe(c + 1);
      if (c < 4) expect(err(t, { type: 'ghost_start', idol_id: g.member_ids[0] })).toBe('err.hub.wait');
      t.week += 6;
    }
    expect(t.demo_library!.at(-1)!.quality).toBe(93);
    expect(err(t, { type: 'ghost_start', idol_id: g.member_ids[0] })).toBe('err.invalid');
  });
  it('kedai: satu obrolan per kunjungan dan hubungan berubah', () => {
    const { s } = setup();
    runHub(s, report());
    const [a, b] = s.hub!.diner!.guests;
    const before = s.agencies[a!]!.relation;
    const t = act(s, { type: 'diner_talk', agency_id: a, share: 'truth' });
    expect(t.agencies[a!]!.relation).toBeGreaterThan(before);
    expect(t.hub!.diner!.gossip).toHaveLength(1);
    expect(err(t, { type: 'diner_talk', agency_id: b, share: 'none' })).toBe('err.invalid');
  });
  it('kelas anak: murid lulus menjadi kandidat berusia minimal 14', () => {
    const { s, g } = setup();
    const t = act(act(s, { type: 'kids_open' }), { type: 'kids_teacher', idol_id: g.member_ids[0] });
    const first = t.hub!.kids!.list[0]!;
    const rep = report();
    while (t.week < first.grad) { t.week++; runHub(t, rep); }
    const i = Object.values(t.idols).find((x) => x.stage_name === first.n && t.candidates.includes(x.id))!;
    expect(i.age).toBeGreaterThanOrEqual(14);
    expect(i.loyalty).toBe(95);
    expect(rep.lines.some((l) => l.key === 'rep.kidGrad')).toBe(true);
    expect(t.hub!.kids!.list.length).toBeLessThanOrEqual(5);
  });
});
