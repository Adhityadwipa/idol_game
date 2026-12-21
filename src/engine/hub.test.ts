import { describe, expect, it } from 'vitest';
import { applyAction } from './actions';
import { disbandGroup, releaseIdol } from './agency';
import { REUNION_WAYS } from './alumni';
import { player } from './core';
import { cafeUpgradeCost, friendCode, legacyOf, loreOpen, readFriendCode, runHub, sportsOpen, swapOpen } from './hub';
import { groupFans } from './idol';
import { newGame } from './world';
import type { GameState, Group, WeekReport } from './types';

const report = (): WeekReport => ({ week: 1, money_delta: 0, fans_delta: 0, lines: [], new_events: [] });
/** Agensi pemain dengan satu grup yang sudah debut (diambil dari grup NPC 4–6 anggota). */
function setup(): { s: GameState; g: Group } {
  const s = newGame({ seed: 7, agencyName: 'Test Ent' });
  s.week = 60;
  player(s).money = 5e9;
  const g = Object.values(s.groups).find((x) => x.type === 'group' && x.status === 'active' && x.debut_week !== null && x.debut_week < 0 && x.member_ids.length >= 4 && x.member_ids.length <= 6 && groupFans(x) > 5000)!;
  g.agency_id = s.player_agency_id;
  for (const id of g.member_ids) { const i = s.idols[id]!; i.agency_id = s.player_agency_id; i.condition.stamina = 90; i.loyalty = 90; }
  s.releases.rx = { id: 'rx', group_id: g.id, agency_id: s.player_agency_id, title: 'Uji', format: 'mini', concept: 'Fresh', theme: 'summer', genre: 'dance', release_week: 58, mv_views: 1000, weekly_streams: [], weekly_sales: [], peak: {}, show_wins: {}, score: { total: 60, grade: 'B' } } as unknown as GameState['releases'][string];
  g.release_ids = ['rx'];
  g.last_release_week = 58;
  return { s, g };
}
const act = (s: GameState, a: Record<string, unknown>) => { const r = applyAction(s, a); expect(r.error).toBeUndefined(); return r.state; };

describe('dunia idol', () => {
  it('siaran langsung: tiga jawaban, hasil, dan hanya sekali seminggu', () => {
    const { s, g } = setup();
    let t = act(s, { type: 'live_start', idol_id: g.member_ids[0] });
    for (let k = 0; k < 3; k++) t = act(t, { type: 'live_answer', choice: 0 });
    expect(t.hub!.live!.result).toBeDefined();
    expect(applyAction(t, { type: 'live_answer', choice: 0 }).error?.key).toBe('err.invalid');
    expect(applyAction(t, { type: 'live_start', idol_id: g.member_ids[1] }).error?.key).toBe('err.hub.once');
  });

  it('chat, surat fans, dan lelang muncul dari waktu ke waktu dan bisa dijawab', () => {
    const { s } = setup();
    let fan = 0, chat = 0, auction = 0;
    let t = s;
    for (let w = 0; w < 80; w++) {
      t.week++;
      runHub(t, report());
      const c = t.hub!.chats?.find((x) => x.reply === undefined);
      if (c) { t = act(t, { type: 'chat_reply', chat_id: c.id, choice: 0 }); chat++; }
      const l = t.hub!.fan?.letters.at(-1);
      if (l && !l.reply) { t = act(t, { type: 'fan_reply', reply: 'letter' }); fan++; }
      const a = t.hub!.auction;
      if (a && !a.result) {
        auction++;
        for (let k = 0; k < 40 && !t.hub!.auction!.result; k++) t = act(t, { type: 'auction_bid', step: 'big' });
        expect(t.hub!.auction!.result).toBe('won');
        expect(t.demo_library!.some((d) => d.id === a.demo.id)).toBe(true);
        t.demo_library = [];
      }
    }
    expect(chat).toBeGreaterThan(8);
    expect(chat).toBeLessThan(45);
    expect(fan).toBeGreaterThanOrEqual(8);
    expect(t.hub!.fans_done?.length ?? (t.hub!.fan!.ending ? 1 : 0)).toBeGreaterThan(0);
    expect(auction).toBeGreaterThan(1);
  });

  it('hari tukar posisi & pekan olahraga hanya sekali setahun di musimnya', () => {
    const { s, g } = setup();
    expect(swapOpen(s)).toBe(false);
    s.week = 48 + 14;
    let t = act(s, { type: 'swap_day', group_id: g.id });
    expect(t.hub!.swap!.results.length).toBe(g.member_ids.length);
    expect(applyAction(t, { type: 'swap_day', group_id: g.id }).error?.key).toBe('err.hub.closed');
    t.week = 48 + 34;
    const [a, b, c] = g.member_ids;
    expect(applyAction(t, { type: 'sports_enter', picks: { relay: a, archery: a, battle: a } }).error?.key).toBe('err.sport.dup');
    t = act(t, { type: 'sports_enter', picks: { relay: a, archery: b, battle: c } });
    expect(t.hub!.sports!.results.every((r) => r.rank >= 1 && r.field.length >= 4)).toBe(true);
    expect(sportsOpen(t)).toBe(false);
  });

  it('semesta MV: tiga simbol seirama menamatkan cerita; simbol sama ditolak', () => {
    const { s, g } = setup();
    let t = s;
    const core = g.fans.core;
    ['clock', 'train', 'hourglass'].forEach((symbol, n) => {
      if (n) { t.releases[`r${n}`] = { ...t.releases.rx!, id: `r${n}` }; t.groups[g.id]!.release_ids.push(`r${n}`); }
      const o = loreOpen(t)[0]!;
      if (n === 1) expect(applyAction(t, { type: 'lore_symbol', release_id: o.release_id, symbol: 'clock' }).error?.key).toBe('err.lore.repeat');
      t = act(t, { type: 'lore_symbol', release_id: o.release_id, symbol });
      expect(loreOpen(t)).toHaveLength(0);
    });
    expect(t.hub!.lore![g.id]).toMatchObject({ chain: 3, done: 1, theory: 'wait' });
    t = act(t, { type: 'lore_theory', group_id: g.id, answer: 'true' });
    expect(t.hub!.lore![g.id]!.chain).toBe(0);
    expect(t.groups[g.id]!.fans.core).toBeGreaterThan(core);
    expect(t.hub!.memories!.some((m) => m.kind === 'lore')).toBe(true);
  });

  it('alumni: pensiun, latih trainee, dan CEO mendirikan agensi', () => {
    const { s, g } = setup();
    const [a, b] = g.member_ids as [string, string];
    let t = act(s, { type: 'retire_idol', idol_id: a, career: 'trainer' });
    expect(t.idols[a]!.status).toBe('retired');
    expect(t.groups[g.id]!.member_ids).not.toContain(a);
    t = act(t, { type: 'alumni_hire', idol_id: a, on: true });
    const money = player(t).money;
    runHub(t, report());
    expect(player(t).money).toBeLessThan(money);
    const n = Object.keys(t.agencies).length;
    t = act(t, { type: 'retire_idol', idol_id: b, career: 'ceo' });
    expect(Object.keys(t.agencies)).toHaveLength(n + 1);
    t.week += 2;
    t = act(t, { type: 'alumni_meet', idol_id: b });
    expect(applyAction(t, { type: 'alumni_meet', idol_id: b }).error?.key).toBe('err.hub.wait');
    // alumni tetap ada setelah minggu berganti (tidak ikut dihapus peringkas data)
    t = act(t, { type: 'advance_week' });
    expect(t.idols[a]).toBeDefined();
  });

  it('konser reuni: menunggu, membujuk, lalu tampil dengan bekas anggota yang sudah pergi', () => {
    const { s, g } = setup();
    disbandGroup(s, g.id);
    const gone = g.member_ids[0]!;
    releaseIdol(s, gone);
    expect(applyAction(s, { type: 'reunion_start', group_id: g.id }).error?.key).toBe('err.hub.wait');
    s.week += 30;
    let t = act(s, { type: 'reunion_start', group_id: g.id });
    expect(Object.keys(t.hub!.reunion!.asks)).toContain(gone);
    expect(applyAction(t, { type: 'reunion_hold' }).error?.key).toBe('err.reu.need');
    for (const id of Object.keys(t.hub!.reunion!.asks))
      for (const way of [...REUNION_WAYS, 'money']) if (t.hub!.reunion!.asks[id]!.status === 'wait') t = act(t, { type: 'reunion_ask', idol_id: id, way });
    expect(Object.values(t.hub!.reunion!.asks).every((a) => a.status !== 'wait')).toBe(true);
    for (const a of Object.values(t.hub!.reunion!.asks)) a.status = 'yes';
    t = act(t, { type: 'reunion_hold' });
    expect(t.hub!.reunion!.result!.attendance).toBeGreaterThan(0);
    expect(t.hub!.memories!.find((m) => m.kind === 'reunion')!.cast.length).toBe(g.member_ids.length + 1);
  });

  it('kode teman: bolak-balik utuh, kode rusak atau nilai curang ditolak', () => {
    const { s, g } = setup();
    const code = friendCode(s, g.id);
    const other = newGame({ seed: 99, agencyName: 'Lain' });
    const t = act(other, { type: 'import_friend', code });
    const f = t.hub!.friends![0]!;
    expect(t.groups[f.group_id]!.name).toBe(g.name);
    expect(t.groups[f.group_id]!.member_ids.map((id) => t.idols[id]!.stage_name)).toEqual(g.member_ids.map((id) => s.idols[id]!.stage_name));
    expect(t.agencies[f.agency_id]!.is_player).toBe(false);
    expect(applyAction(t, { type: 'import_friend', code }).error?.key).toBe('err.friend.dup');
    expect(readFriendCode(code.slice(0, -9))).toBeNull();
    const bad = { ...readFriendCode(code)!, q: 1e12 };
    expect(readFriendCode(`KAS1.${btoa(unescape(encodeURIComponent(JSON.stringify(bad))))}`)).toBeNull();
    expect(applyAction(other, { type: 'import_friend', code: 'KAS1.bukan-kode' }).error?.key).toBe('err.friend.code');
    act(t, { type: 'advance_week' });
  });

  it('kafe untung kecil tiap minggu; warisan menambah modal save baru', () => {
    const { s } = setup();
    let t = act(s, { type: 'cafe_upgrade' });
    t = act(t, { type: 'cafe_set', menu: ['latte', 'choco', 'caramel'], staff_id: null });
    expect(applyAction(t, { type: 'cafe_set', menu: ['latte', 'latte', 'choco'], staff_id: null }).error?.key).toBe('err.cafe.menu');
    const before = player(t).money;
    runHub(t, report());
    expect(player(t).money).toBeGreaterThan(before);
    expect(t.hub!.cafe!.last!.profit).toBeLessThan(cafeUpgradeCost(s)!);
    const l = legacyOf(t)!;
    const n = newGame({ seed: 1, agencyName: 'Baru', legacy: l });
    expect(player(n).money).toBe(player(newGame({ seed: 1, agencyName: 'Baru' })).money + l.money);
    expect(n.hub!.legacy!.halls[0]!.agency).toBe('Test Ent');
    expect(legacyOf(newGame({ seed: 1, agencyName: 'X' }))).toBeNull();
  });

  it('album kenangan mencatat otomatis dan bisa diberi stiker', () => {
    const { s } = setup();
    runHub(s, report());
    const m = s.hub!.memories![0]!;
    expect(m.kind).toBe('debut');
    const t = act(s, { type: 'memory_edit', id: m.id, sticker: 'heart', note: ' hari pertama ' });
    expect(t.hub!.memories![0]).toMatchObject({ sticker: 'heart', note: 'hari pertama' });
  });
});
