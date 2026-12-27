import { HIATUS_WEEKS } from './hiatus';
import { describe, expect, it } from 'vitest';
import { composeCharacter } from '@/sprites/character';
import { composeStick, DEFAULT_STICK, HEAD_ADDONS, STICK, type StickPart } from '@/sprites/atelier';
import { ACCESSORY_IDS } from '@/sprites/clothing/accessories';
import { BOTTOM_IDS } from '@/sprites/clothing/bottoms';
import { SHOE_IDS } from '@/sprites/clothing/shoes';
import { TOP_IDS } from '@/sprites/clothing/tops';
import { applyAction } from './actions';
import { canLook, lookBonus, lookFit, StickSchema, stylePoints } from './atelier';
import { advanceWeek } from './advance';
import { runBot } from './bot';
import { computeScore, gradeOf, themeFit, THEMES } from './comeback';
import { acceptScore } from './collab';
import { calendar, makeRng, player, rngFor } from './core';
import { contractTerms, createGroup } from './agency';
import { FEMALE_STYLES, generateIdol, hairFits, MALE_STYLES, skillRank, fameRank, groupFans } from './idol';
import { capPromoGain } from './fandom';
import { celebrateMoment, rollFanMoments } from './fanlife';
import { rollReaction } from './reactions';
import { answerCreationOffer, makeCreation, rollCreationOffers } from './creations';
import { levelForExp } from './levels';
import { trainingGain, conditionMult } from './training';
import { newGame } from './world';
import { hashString } from '@/sprites/color';
import { CONCEPTS, type GameState, type Group } from './types';
import { outfits } from '@/data/catalog';
import { outfitFits, outfitSprite } from './style';

const fresh = (seed = 42) => newGame({ seed, agencyName: 'Test Ent' });

describe('waktu & RNG (SPEC §4)', () => {
  it('kalender 48 minggu/tahun', () => {
    expect(calendar(1)).toEqual({ year: 1, month: 1, weekOfMonth: 1, weekOfYear: 1 });
    expect(calendar(48)).toEqual({ year: 1, month: 12, weekOfMonth: 4, weekOfYear: 48 });
    expect(calendar(49).year).toBe(2);
  });
  it('RNG = hash(seed, minggu, domain) deterministik', () => {
    const s = fresh();
    expect(rngFor(s, 3, 'x')()).toBe(rngFor(s, 3, 'x')());
    expect(rngFor(s, 3, 'x')()).not.toBe(rngFor(s, 4, 'x')());
  });
});

describe('dunia awal (SPEC §11.1)', () => {
  it('25–40 agensi NPC dan 90–220 grup (termasuk solo, legenda, artis Jepang & global)', () => {
    const s = fresh();
    const npc = Object.values(s.agencies).filter((a) => !a.is_player);
    expect(npc.length).toBeGreaterThanOrEqual(25);
    expect(npc.length).toBeLessThanOrEqual(40);
    const groups = Object.values(s.groups);
    expect(groups.length).toBeGreaterThanOrEqual(90);
    expect(groups.length).toBeLessThanOrEqual(220);
    expect(groups.filter((g) => g.type === 'solo').length).toBeGreaterThanOrEqual(10);
    expect(player(s).money).toBe(500_000_000);
  });
});

describe('rumus latihan (SPEC §6.2)', () => {
  it('gain = 3.6 × talent × trainer × facility × (1 − stat/pot)^1.5 × condition', () => {
    const s = fresh();
    const i = generateIdol(s, makeRng(1), { quality: 0.5 });
    i.talent = 1;
    i.stats.vocal = 20;
    i.potential.vocal = 80;
    i.condition.stress = 10;
    i.condition.stamina = 100;
    i.traits = [];
    const a = player(s);
    a.staff.trainer_vocal = 2;
    a.facilities.vocal = 1;
    const expected = 3.6 * 1 * 1.2 * 1.12 * (1 + 0.05 * a.facilities.building) * (1 - 20 / 80) ** 1.5 * 1;
    expect(trainingGain(i, 'vocal', a)).toBeCloseTo(expected, 6);
  });
  it('condition_mult: 1.0 / 0.7 / 0.4 menurut stres', () => {
    const s = fresh();
    const i = generateIdol(s, makeRng(2), { quality: 0.5 });
    i.condition.stamina = 100;
    i.condition.stress = 50;
    expect(conditionMult(i)).toBe(1);
    i.condition.stress = 70;
    expect(conditionMult(i)).toBe(0.7);
    i.condition.stress = 85;
    expect(conditionMult(i)).toBe(0.4);
  });
  it('dua rank terpisah (SPEC §6.6)', () => {
    const s = fresh();
    const i = generateIdol(s, makeRng(3), { quality: 0.5 });
    expect(['F', 'E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS']).toContain(skillRank(i));
    expect(fameRank(0, 10)).toBe('Rookie');
    expect(fameRank(5_000_000, 90)).toBe('Legend');
  });
});

describe('rekrutmen tanpa gacha (SPEC §6.1)', () => {
  it('audisi terbuka 6–10 kandidat, potensi tampil sebagai rentang yang memuat nilai asli', () => {
    const r = applyAction(fresh(), { type: 'recruit', channel: 'open_audition' });
    expect(r.error).toBeUndefined();
    const s = r.state;
    expect(s.candidates.length).toBeGreaterThanOrEqual(6);
    expect(s.candidates.length).toBeLessThanOrEqual(10);
    const c = s.idols[s.candidates[0]!]!;
    const [lo, hi] = c.potential_seen.vocal;
    expect(lo).toBeLessThanOrEqual(c.potential.vocal);
    expect(hi).toBeGreaterThanOrEqual(c.potential.vocal);
    expect(player(s).money).toBe(500_000_000 - 2_000_000);
  });
  it('audisi agensi: budget dibayar, kandidat muncul sesuai filter setelah durasi', () => {
    let s = applyAction(fresh(), { type: 'start_audition', scope: 'national', country: 'JP', budget: 6_000_000, age_min: 16, age_max: 18, gender: 'male', weeks: 2 }).state;
    expect(player(s).money).toBe(500_000_000 - 6_000_000);
    expect(applyAction(s, { type: 'start_audition', scope: 'regional', country: 'KR', budget: 1_000_000, age_min: 14, age_max: 20, weeks: 1 }).error).toBeTruthy();
    for (let k = 0; k < 2; k++) s = applyAction(s, { type: 'advance_week' }).state;
    expect(s.audition).toBeNull();
    const list = s.audition_result!.map((id) => s.idols[id]!);
    expect(list.length).toBeGreaterThan(5);
    for (const c of list) expect([c.gender, c.nationality, c.age >= 16 && c.age <= 18]).toEqual(['male', 'JP', true]);
    s = applyAction(s, { type: 'dismiss_audition' }).state;
    expect(s.audition_result).toBeNull();
  });
  it('aksi tidak valid ditolak tanpa mengubah state', () => {
    const s = fresh();
    const r = applyAction(s, { type: 'recruit', channel: 'nope' });
    expect(r.error?.key).toBe('err.invalid');
    expect(r.state).toBe(s);
  });
});

it('sisa kontrak: trainee kosong, ikut grup sampai tahun ke-7, lalu masa perpanjangan dan grup project', () => {
  const s = setupGroup();
  const g = Object.values(s.groups).find((x) => x.agency_id === s.player_agency_id)!;
  const i = s.idols[g.member_ids[0]!]!;
  expect(contractTerms(s, i)).toEqual([]);
  g.debut_week = 10;
  g.status = 'active';
  // anggota yang bergabung belakangan tetap diputuskan bersama grupnya
  i.contract = { ...i.contract!, type: 'standard', start_week: 100 };
  expect(contractTerms(s, i)).toEqual([{ kind: 'main', start: 10, end: 346 }]);
  i.contract = { ...i.contract!, type: 'renewal', start_week: 346, length_weeks: 144 };
  s.groups.pj = { ...g, id: 'pj', type: 'project', debut_week: 400, contract_end_week: 496 };
  expect(contractTerms(s, i)).toEqual([{ kind: 'main', start: 346, end: 490 }, { kind: 'project', start: 400, end: 496 }]);
});

describe('atelier', () => {
  it('racikan tersimpan, tampil di panggung, dan input asing ditolak', () => {
    let s = applyAction(fresh(), { type: 'recruit', channel: 'open_audition' }).state;
    s = applyAction(s, { type: 'sign_candidate', idol_id: s.candidates[0]! }).state;
    const i = Object.values(s.idols).find((x) => x.agency_id === s.player_agency_id && x.status === 'trainee')!;
    const { skin, eyeShape, eyeColor, hairStyle, hairColor } = i.appearance;
    const outfit = { top: TOP_IDS[0]!, bottom: BOTTOM_IDS[0]!, shoes: SHOE_IDS[0]!, accessory: 'none', extra: [ACCESSORY_IDS[0]!], primary: '#ff0000', secondary: '#00ff00', material: 'cotton', motif: 'minimal', motif_render: 'trim' };
    const look = { skin, eyeShape, eyeColor, hairStyle, hairColor, makeup: [], head: { id: HEAD_ADDONS[0]!, color: '#ffffff' }, back: null, outfit };
    const act = (l: object, idol_id = i.id) => applyAction(s, { type: 'save_looks', looks: [{ idol_id, look: l }] });
    const r = act(look);
    expect(r.error).toBeUndefined();
    const j = r.state.idols[i.id]!;
    expect(outfitSprite(j, 'stage')).toEqual(outfit);
    expect(j.equipped_outfit_id).toBe(i.equipped_outfit_id);
    // hiasan melebarkan gambar tanpa menggeser tubuh
    const b = composeCharacter(j.appearance, null, 'idle', 0);
    expect([b.w, b.h, ...b.pad]).toEqual([42, 44, 9, 12]);
    // aksesori toko yang sedang dipakai & teknik warna rambut ikut tersimpan; aksesori yang tidak dipakai ditolak
    const pin = { overlay: 'acc-star-clip', color: '#ffffff' };
    expect(act({ ...look, makeup: [pin] }).error).toBeTruthy();
    i.appearance.makeup = [pin];
    expect(act({ ...look, makeup: [pin], hairColor: '#111111/#ffffff@money' }).error).toBeUndefined();
    expect(act({ ...look, head: { id: 'asing', color: '#ffffff' } }).error).toBeTruthy();
    expect(act({ ...look, hairStyle: (i.appearance.feminine ? MALE_STYLES : FEMALE_STYLES).find((h) => !hairFits(h, i.appearance.feminine))! }).error).toBeTruthy();
    expect(act(look, Object.values(s.idols).find((x) => x.agency_id !== s.player_agency_id)!.id).error).toBeTruthy();
  });
  it('poin gaya: Sexy hanya 18+, kecocokan konsep menaikkan nilai visual', () => {
    const o = { top: 'halter-top', bottom: 'hot-pants', shoes: 'combat-boots', accessory: 'gloves', primary: '#ff0000', secondary: '#00ff00', material: 'cotton', motif: 'minimal', motif_render: 'trim' as const };
    let s = applyAction(fresh(), { type: 'recruit', channel: 'open_audition' }).state;
    s = applyAction(s, { type: 'sign_candidate', idol_id: s.candidates[0]! }).state;
    const i = Object.values(s.idols).find((x) => x.agency_id === s.player_agency_id && x.status === 'trainee')!;
    const app = { ...i.appearance, hairStyle: 'lob' };
    expect(stylePoints(app, o, true)).toEqual([2, 0, 0, 2]);
    expect(stylePoints(app, o, false)).toEqual([2, 0, 0, 0]);
    i.age = 16;
    const { skin, eyeShape, eyeColor, hairStyle, hairColor } = i.appearance;
    const act = () => applyAction(s, { type: 'save_looks', looks: [{ idol_id: i.id, look: { skin, eyeShape, eyeColor, hairStyle, hairColor, makeup: [], head: null, back: null, outfit: o } }] });
    expect(act().error?.key).toBe('err.atelier.age');
    i.age = 20;
    expect(act().error).toBeUndefined();
    const g = { member_ids: [i.id] } as Group;
    expect(lookBonus(s, g, 'Rock', 0, () => o)).toBeGreaterThan(lookBonus(s, g, 'Pure', 0, () => o));
    expect(canLook(s, g, 3)).toBe(true);
    for (const c of CONCEPTS) expect([0, 1, 2]).toContain(lookFit(c, 0));
    i.age = 17;
    expect(canLook(s, g, 3)).toBe(false);
  });
  it('semua bagian lightstick tergambar', () => {
    for (const k of Object.keys(STICK) as StickPart[]) for (const v of STICK[k]) expect(composeStick({ ...DEFAULT_STICK, [k]: v }, ['#ff4f93', '#ffffff']).data.some((c) => c !== 0)).toBe(true);
    expect(StickSchema.safeParse({ ...DEFAULT_STICK, dome: 'asing' }).success).toBe(false);
  });
});

describe('evaluasi bulanan & keuangan', () => {
  it('evaluasi di minggu ke-4 memberi peringkat dan menyempitkan rentang potensi', () => {
    let s = applyAction(fresh(), { type: 'recruit', channel: 'open_audition' }).state;
    for (const c of s.candidates.slice(0, 3)) s = applyAction(s, { type: 'sign_candidate', idol_id: c }).state;
    const id = Object.values(s.idols).find((i) => i.status === 'trainee' && i.agency_id === s.player_agency_id)!.id;
    const before = s.idols[id]!.potential_seen.vocal;
    let report;
    for (let w = 0; w < 4; w++) ({ state: s, report } = applyAction(s, { type: 'advance_week' }));
    expect(report!.evaluation?.length).toBe(3);
    const after = s.idols[id]!.potential_seen.vocal;
    expect(after[1] - after[0]).toBeLessThanOrEqual(before[1] - before[0]);
    expect(s.ledger).toHaveLength(1);
    expect(s.ledger[0]!.expense.trainee).toBe(3 * 800_000);
  });
});

describe('skor comeback (SPEC §8.5)', () => {
  it('grade sesuai batas', () => {
    expect(gradeOf(39)).toBe('D');
    expect(gradeOf(40)).toBe('C');
    expect(gradeOf(55)).toBe('B');
    expect(gradeOf(65)).toBe('A');
    expect(gradeOf(75)).toBe('S');
    expect(gradeOf(85)).toBe('SS');
    expect(gradeOf(93)).toBe('SSS');
  });
  it('lebih dari 40 tema dengan kecocokan −2..+2', () => {
    expect(THEMES.length).toBeGreaterThanOrEqual(40);
    expect(themeFit('Pure', 'first_love')).toBe(2);
    expect(themeFit('Dark', 'first_love')).toBe(-2);
  });
  it('demo lebih baik → skor lebih tinggi; penalti persaingan mengurangi', () => {
    const s = setupGroup();
    const g = Object.values(s.groups).find((x) => x.agency_id === s.player_agency_id)!;
    const base = { concept: 'Fresh' as const, theme: 'summer', lines: Object.fromEntries(g.member_ids.map((id, i, a) => [id, i === a.length - 1 ? 100 - Math.floor(100 / a.length) * (a.length - 1) : Math.floor(100 / a.length)])), difficulty: 2, styling: 50, mvTier: 3, prerelease: { teaser: true, medley: false, challenge: false } };
    const lo = computeScore(s, g, { ...base, demo: { quality: 30, hook: 30, genre: 'Dance-pop' } }, 0);
    const hi = computeScore(s, g, { ...base, demo: { quality: 90, hook: 90, genre: 'Dance-pop' } }, 0);
    const comp = computeScore(s, g, { ...base, demo: { quality: 90, hook: 90, genre: 'Dance-pop' } }, 15);
    expect(hi.total).toBeGreaterThan(lo.total);
    expect(hi.total - comp.total).toBeCloseTo(15, 1);
  });
});

describe('kolaborasi (SPEC §12)', () => {
  it('grup jauh lebih besar enggan menerima', () => {
    const s = setupGroup();
    const mine = Object.values(s.groups).find((x) => x.agency_id === s.player_agency_id)!;
    const npc = Object.values(s.groups).filter((g) => g.agency_id !== s.player_agency_id && !g.overseas_id).sort((a, b) => b.fans.core - a.fans.core);
    const big = acceptScore(s, mine.id, npc[0]!.id, 0.5);
    const small = acceptScore(s, mine.id, npc[npc.length - 1]!.id, 0.5);
    expect(big).toBeLessThan(small);
    expect(acceptScore(s, mine.id, npc[0]!.id, 0.2)).toBeGreaterThan(big);
  });
});

describe('level & unlock (SPEC §14.5)', () => {
  it('level dari EXP', () => {
    expect(levelForExp(0)).toBe(1);
    expect(levelForExp(100)).toBe(2);
    expect(levelForExp(44000)).toBe(15);
  });
  it('debut terkunci di level 1', () => {
    const s = setupGroup();
    player(s).level = 1;
    const g = Object.values(s.groups).find((x) => x.agency_id === s.player_agency_id)!;
    expect(applyAction(s, { type: 'start_production', group_id: g.id, format: 'digital_single', title: 'x' }).error?.key).toBe('err.locked');
  });
});

describe('simulasi 52 minggu', { timeout: 120_000 }, () => {
  it('snapshot deterministik: seed tetap → hasil identik', () => {
    const a = runBot(fresh(7), 52).state;
    const b = runBot(fresh(7), 52).state;
    expect(hashString(JSON.stringify(a))).toBe(hashString(JSON.stringify(b)));
    expect(summary(a)).toMatchSnapshot();
  });
  it('pemain wajar tidak bangkrut di tahun pertama dan bisa debut', () => {
    let bankrupt = 0;
    let debuted = 0;
    for (const seed of [1, 2, 3, 4, 5]) {
      const r = runBot(fresh(seed), 48);
      if (player(r.state).bankrupt) bankrupt++;
      if (Object.values(r.state.groups).some((g) => g.agency_id === r.state.player_agency_id && g.debut_week !== null)) debuted++;
      expect(r.errors.filter((e) => !e.includes('err.money') && !e.includes('err.locked'))).toEqual([]);
    }
    expect(bankrupt).toBe(0);
    expect(debuted).toBeGreaterThanOrEqual(4);
  });
  it('industri hidup: NPC merilis lagu dan chart terisi', () => {
    const r = runBot(fresh(11), 20).state;
    const npcReleases = Object.values(r.releases).filter((x) => x.agency_id !== r.player_agency_id);
    expect(npcReleases.length).toBeGreaterThan(10);
    expect(r.charts.melodyon!.entries.length).toBeGreaterThan(10);
    expect(r.show_results.length).toBeGreaterThan(0);
    expect(r.feed.length).toBeGreaterThan(0);
  });
});

function setupGroup(): GameState {
  let s = applyAction(fresh(5), { type: 'recruit', channel: 'open_audition' }).state;
  for (const c of s.candidates.slice(0, 4)) s = applyAction(s, { type: 'sign_candidate', idol_id: c }).state;
  player(s).level = 3;
  player(s).exp = 300;
  const ids = Object.values(s.idols).filter((i) => i.agency_id === s.player_agency_id).map((i) => i.id);
  createGroup(s, { name: 'TESTERS', member_ids: ids, fandom_name: 'T', colors: ['#FF6FA8'], concept: 'Fresh', logo_style: 0, lightstick: 'star' });
  return s;
}

function summary(s: GameState) {
  const p = player(s);
  const mine = Object.values(s.groups).filter((g) => g.agency_id === s.player_agency_id);
  return {
    week: s.week,
    money: p.money,
    level: p.level,
    groups: mine.map((g) => ({ name: g.name, status: g.status, core: Math.round(g.fans.core), casual: Math.round(g.fans.casual), trophies: g.trophies })),
    releases: Object.values(s.releases).filter((r) => r.agency_id === s.player_agency_id).map((r) => ({ title: r.title, grade: r.score.grade, total: r.score.total, peak: r.peak.melodyon ?? null })),
    npcReleases: Object.values(s.releases).filter((r) => r.agency_id !== s.player_agency_id).length,
    achievements: Object.keys(s.achievements).sort(),
  };
}

describe('harga tiket konser', () => {
  it('tiket lebih mahal → penonton lebih sedikit, perkiraan deterministik', async () => {
    const { concertForecast } = await import('./stage');
    const s = fresh();
    const g = Object.values(s.groups).find((x) => x.status === 'active')!;
    const cheap = concertForecast(s, g.id, 'arena', 'KR', 0.6)!;
    const dear = concertForecast(s, g.id, 'arena', 'KR', 1.6)!;
    expect(cheap.attendance).toBeGreaterThanOrEqual(dear.attendance);
    expect(dear.price).toBeGreaterThan(cheap.price);
    expect(concertForecast(s, g.id, 'arena', 'KR', 1)).toEqual(concertForecast(s, g.id, 'arena', 'KR', 1));
  });
  it('pengali harga di luar batas ditolak', () => {
    const s = fresh();
    const r = applyAction(s, { type: 'plan_concert', group_id: 'x', venue: 'hall', market: 'KR', ticket_mult: 3 });
    expect(r.error).toBeTruthy();
  });
});

describe('boy group & gender', () => {
  it('audisi dengan preferensi gender hanya menghasilkan gender itu', () => {
    const s = fresh();
    const r = applyAction(s, { type: 'recruit', channel: 'open_audition', gender: 'male' });
    expect(r.error).toBeUndefined();
    const cs = r.state.candidates.map((id) => r.state.idols[id]!);
    expect(cs.length).toBeGreaterThan(0);
    expect(cs.every((c) => c.gender === 'male' && !c.appearance.feminine)).toBe(true);
  });
});

describe('sesi latihan langsung', () => {
  it('menambah poin skill, maksimal 3 per minggu, tidak melewati potensi', () => {
    let s = fresh();
    s = applyAction(s, { type: 'recruit', channel: 'open_audition' }).state;
    s = applyAction(s, { type: 'sign_candidate', idol_id: s.candidates[0]! }).state;
    const id = Object.values(s.idols).find((i) => i.agency_id === s.player_agency_id)!.id;
    const v0 = s.idols[id]!.stats.vocal;
    for (let k = 0; k < 3; k++) {
      const r = applyAction(s, { type: 'train_session', idol_id: id, room: 'vocal' });
      expect(r.error).toBeUndefined();
      s = r.state;
    }
    expect(s.idols[id]!.stats.vocal).toBeGreaterThan(v0);
    expect(s.idols[id]!.stats.vocal).toBeLessThanOrEqual(s.idols[id]!.potential.vocal);
    expect(s.last_session?.idol_id).toBe(id);
    expect(applyAction(s, { type: 'train_session', idol_id: id, room: 'vocal' }).error?.key).toBe('err.sessionLimit');
    expect(applyAction(s, { type: 'train_session', idol_id: id, room: 'gym' }).error).toBeTruthy();
  });
});

describe('relasi & romansa', () => {
  it('izinkan pacaran → rumor → akui membuat hubungan publik', async () => {
    const { bond, bondKey } = await import('./romance');
    let s = fresh();
    s = applyAction(s, { type: 'recruit', channel: 'open_audition' }).state;
    for (const c of s.candidates.slice(0, 2)) s = applyAction(s, { type: 'sign_candidate', idol_id: c }).state;
    const [a, b] = Object.values(s.idols).filter((i) => i.agency_id === s.player_agency_id);
    const pair = bondKey(a!.id, b!.id);
    s.bonds = { [pair]: { rel: 90 } };
    s.events.push({ id: 'e-x', week: s.week, deadline: s.week + 1, type: 'crush', key: 'event.crush', vars: { a: a!.stage_name, b: b!.stage_name, pair }, choices: [{ id: 'allow', key: 'x' }, { id: 'ignore', key: 'x' }, { id: 'forbid', key: 'x' }] });
    s = applyAction(s, { type: 'respond_event', event_id: 'e-x', choice: 'allow' }).state;
    expect(bond(s, a!.id, b!.id).dating).toBe(true);
    s.events.push({ id: 'e-y', week: s.week, deadline: s.week + 1, type: 'dating_rumor', key: 'event.datingRumor', vars: { a: '', b: '', pair }, choices: [{ id: 'admit', key: 'x' }, { id: 'silent', key: 'x' }, { id: 'breakup', key: 'x' }] });
    s = applyAction(s, { type: 'respond_event', event_id: 'e-y', choice: 'admit' }).state;
    expect(bond(s, a!.id, b!.id).public).toBe(true);
  });
});

describe('promosi mingguan & hasil rilis', () => {
  it('jadwal promosi direset setiap minggu; rilis punya pre-order & masukan', async () => {
    const { releaseFeedback } = await import('./feedback');
    const r = runBot(fresh(7), 40);
    const s = r.state;
    expect(Object.keys(s.group_promo)).toHaveLength(0);
    expect(Object.keys(s.show_attendance)).toHaveLength(0);
    const rel = Object.values(s.releases).find((x) => x.agency_id === s.player_agency_id);
    expect(rel?.preorders).toBeGreaterThan(0);
    const fb = releaseFeedback(s, rel!);
    expect(fb.tips.length).toBeGreaterThan(0);
    expect(['hit', 'good', 'ok', 'flop']).toContain(fb.verdict);
  });
});

describe('brand ambassador', () => {
  it('tawaran → terima → bayaran mingguan → riwayat di profil', async () => {
    const { brandById } = await import('./brands');
    let s = fresh();
    s = applyAction(s, { type: 'recruit', channel: 'open_audition' }).state;
    s = applyAction(s, { type: 'sign_candidate', idol_id: s.candidates[0]! }).state;
    const i = Object.values(s.idols).find((x) => x.agency_id === s.player_agency_id)!;
    s.idols[i.id]!.personal_fame = 2_000_000;
    s.brand_offers = [{ id: 'bo-1', brand_id: 'aurelle', idol_id: i.id, weeks: 2, fee_week: 10_000_000, expires: s.week + 3 }];
    s = applyAction(s, { type: 'accept_brand', offer_id: 'bo-1' }).state;
    expect(s.brand_deals).toHaveLength(1);
    // brand lain di kategori yang sama ditolak
    s.brand_offers = [{ id: 'bo-2', brand_id: 'stellaris', idol_id: i.id, weeks: 2, fee_week: 1, expires: s.week + 3 }];
    expect(applyAction(s, { type: 'accept_brand', offer_id: 'bo-2' }).error?.key).toBe('err.brandConflict');
    for (let k = 0; k < 3; k++) s = applyAction(s, { type: 'advance_week' }).state;
    const h = s.idols[i.id]!.brand_history!;
    expect(h[0]!.status).toBe('done');
    expect(brandById(h[0]!.brand_id)?.category).toBe('jewelry');
  });
});

describe('posisi member', () => {
  it('posisi unik hanya satu orang; posisi tepat menaikkan performa', async () => {
    const { positionHarmony } = await import('./group');
    const r = runBot(fresh(7), 40);
    const s = r.state;
    const g = Object.values(s.groups).find((x) => x.agency_id === s.player_agency_id && x.member_ids.length >= 2)!;
    const [a, b] = g.member_ids;
    const dup = { ...g.positions, [a!]: ['main_vocal'], [b!]: ['main_vocal'] } as typeof g.positions;
    expect(applyAction(s, { type: 'set_positions', group_id: g.id, positions: dup }).error?.key).toBe('err.positionTaken');
    // vokal terbaik jadi main vocal → harmoni tidak lebih buruk dari vokal terlemah
    const ms = g.member_ids.map((id) => s.idols[id]!).sort((x, y) => y.stats.vocal - x.stats.vocal);
    const best = applyAction(s, { type: 'set_positions', group_id: g.id, positions: Object.fromEntries(g.member_ids.map((id) => [id, id === ms[0]!.id ? ['main_vocal'] : []])) }).state;
    const worst = applyAction(s, { type: 'set_positions', group_id: g.id, positions: Object.fromEntries(g.member_ids.map((id) => [id, id === ms[ms.length - 1]!.id ? ['main_vocal'] : []])) }).state;
    expect(positionHarmony(best, best.groups[g.id]!).avg).toBeGreaterThanOrEqual(positionHarmony(worst, worst.groups[g.id]!).avg);
  });
});

describe('outfit girl/boy group', () => {
  it('idol pria tidak bisa memakai outfit khusus girl group; unisex boleh', async () => {
    const { outfits } = await import('@/data/catalog');
    let s = fresh();
    s = applyAction(s, { type: 'recruit', channel: 'open_audition', gender: 'male' }).state;
    s = applyAction(s, { type: 'sign_candidate', idol_id: s.candidates[0]! }).state;
    const i = Object.values(s.idols).find((x) => x.agency_id === s.player_agency_id)!;
    const girl = outfits().find((o) => o.silhouette === 'feminine')!;
    const uni = outfits().find((o) => o.silhouette === 'unisex')!;
    s.owned_items = { ...s.owned_items, [girl.id]: 1, [uni.id]: 1 };
    expect(applyAction(s, { type: 'equip_outfit', idol_id: i.id, outfit_id: girl.id }).error?.key).toBe('err.outfitLine');
    expect(applyAction(s, { type: 'equip_outfit', idol_id: i.id, outfit_id: uni.id }).error).toBeUndefined();
  });
});

describe('kerja berbayar', () => {
  it('job solo menghasilkan uang lalu rencana direset; job khusus grup ditolak untuk solo', async () => {
    let s = fresh();
    s = applyAction(s, { type: 'recruit', channel: 'open_audition' }).state;
    s = applyAction(s, { type: 'sign_candidate', idol_id: s.candidates[0]! }).state;
    const i = Object.values(s.idols).find((x) => x.agency_id === s.player_agency_id)!;
    expect(applyAction(s, { type: 'set_gigs', kind: 'solo', id: i.id, gigs: ['live_stream'] }).error?.key).toBe('err.gigNotOffered');
    const mk = (id: string, ref: string) => ({ id, kind: 'gig' as const, ref, target: 'solo' as const, target_id: i.id, fee: 0, expires: s.week + 2, created: s.week });
    s.promo_offers = [mk('o1', 'school_festival'), mk('o2', 'live_stream')];
    expect(applyAction(s, { type: 'accept_promo_offer', offer_id: 'o1' }).error?.key).toBe('err.gigMode');
    s = applyAction(s, { type: 'accept_promo_offer', offer_id: 'o2' }).state;
    expect(s.promo_offers).toHaveLength(1);
    const m0 = s.agencies[s.player_agency_id]!.money;
    const r = applyAction(s, { type: 'advance_week' });
    expect(r.report?.lines.some((l) => l.key.startsWith('rep.gig'))).toBe(true);
    expect(r.state.gig_log?.[0]?.fee).toBeGreaterThan(0);
    expect(Object.keys(r.state.gig_plan?.solo ?? {})).toHaveLength(0);
    void m0;
  });
});

describe('gacha outfit', () => {
  it('10× memotong uang, menjamin Epic+, deterministik, dan duplikat dikonversi uang', () => {
    const s0 = fresh();
    const m0 = s0.agencies[s0.player_agency_id]!.money;
    const r1 = applyAction(s0, { type: 'gacha_pull', count: 10, banner: 'girl' });
    const r2 = applyAction(s0, { type: 'gacha_pull', count: 10, banner: 'girl' });
    expect(r1.error).toBeUndefined();
    expect(r1.state.gacha?.last).toHaveLength(10);
    expect(r1.state.gacha?.last.map((x) => x.id)).toEqual(r2.state.gacha?.last.map((x) => x.id));
    expect(r1.state.gacha!.last.some((x) => x.rarity === 'Epic' || x.rarity === 'Legendary')).toBe(true);
    const refunds = r1.state.gacha!.last.reduce((n, x) => n + x.refund, 0);
    expect(r1.state.agencies[s0.player_agency_id]!.money).toBe(m0 - 2_700_000 + refunds);
    for (const x of r1.state.gacha!.last) expect(r1.state.owned_items[x.id]).toBe(1);
    // tarikan berikutnya memakai RNG lain
    const r3 = applyAction(r1.state, { type: 'gacha_pull', count: 10, banner: 'girl' });
    expect(r3.state.gacha?.last.map((x) => x.id)).not.toEqual(r1.state.gacha?.last.map((x) => x.id));
  });
  it('pity menjamin Legendary dan uang kurang ditolak', () => {
    const s = fresh();
    s.gacha = { pulls: 0, pity: 49, last: [] };
    const r = applyAction(s, { type: 'gacha_pull', count: 1, banner: 'boy' });
    expect(r.state.gacha?.last[0]?.rarity).toBe('Legendary');
    expect(r.state.gacha?.pity).toBe(0);
    s.agencies[s.player_agency_id]!.money = 100;
    expect(applyAction(s, { type: 'gacha_pull', count: 1, banner: 'boy' }).error?.key).toBe('err.money');
  });
});

describe('konser: venue, harga bebas, bagi hasil', () => {
  const mineGroup = (s: GameState) => {
    const g = Object.values(s.groups).find((x) => x.status === 'active')!;
    if (!g.release_ids.length) g.release_ids = ['r-test'];
    g.agency_id = s.player_agency_id;
    for (const m of g.member_ids) s.idols[m]!.agency_id = s.player_agency_id;
    return g;
  };
  it('kafe live bisa langsung di level 1; harga & bagi hasil divalidasi', () => {
    const s = fresh();
    const g = mineGroup(s);
    expect(player(s).level).toBe(1);
    expect(applyAction(s, { type: 'plan_concert', group_id: g.id, venue: 'cafe_live', market: 'KR', ticket_price: 5000 }).error).toBeTruthy();
    expect(applyAction(s, { type: 'plan_concert', group_id: g.id, venue: 'cafe_live', market: 'KR', ticket_price: 50_000, idol_share: 0.9 }).error).toBeTruthy();
    const r = applyAction(s, { type: 'plan_concert', group_id: g.id, venue: 'cafe_live', market: 'KR', ticket_price: 50_000, idol_share: 0.3 });
    expect(r.error).toBeUndefined();
    const c = r.state.concerts.at(-1)!;
    expect(c.ticket_price).toBe(50_000);
    expect(c.idol_share).toBe(0.3);
  });
  it('bagian idol lebih besar → agensi dapat lebih sedikit, idol lebih senang', async () => {
    const { concertForecast } = await import('./stage');
    const s = fresh();
    const g = mineGroup(s);
    const lo = concertForecast(s, g.id, 'hall', 'KR', 1, { price: 90_000, share: 0.05 })!;
    const hi = concertForecast(s, g.id, 'hall', 'KR', 1, { price: 90_000, share: 0.5 })!;
    expect(hi.idolPay).toBeGreaterThan(lo.idolPay);
    expect(hi.agency).toBeLessThan(lo.agency);
    expect(hi.attendance).toBe(lo.attendance);
  });
});

describe('undangan award', () => {
  it('tidak bisa merespons tanpa undangan; respons tersimpan', () => {
    const s = fresh();
    expect(applyAction(s, { type: 'respond_award_invite', attend: true }).error?.key).toBe('err.notFound');
    s.award_invite = { ceremony: 'golden_wave', week: s.week, group_ids: [], idol_ids: [], status: 'pending' };
    expect(applyAction(s, { type: 'respond_award_invite', attend: false }).state.award_invite?.status).toBe('declined');
  });
});

describe('latihan & kondisi', () => {
  it('stres dari latihan dikalikan stress_mult (sulit naik)', async () => {
    const { stressGain } = await import('./training');
    const s = fresh();
    const i = Object.values(s.idols).find((x) => !x.traits.includes('cheerful'))!;
    expect(stressGain(i, 10)).toBeLessThan(10);
  });
});

describe('stamina penuh instan', () => {
  it('memulihkan semua idol & trainee ke 100; biaya sesuai stamina yang kurang (maks 100 juta)', () => {
    let s = fresh();
    s = applyAction(s, { type: 'recruit', channel: 'open_audition' }).state;
    for (const c of s.candidates.slice(0, 3)) s = applyAction(s, { type: 'sign_candidate', idol_id: c }).state;
    const mine = () => Object.values(s.idols).filter((i) => i.agency_id === s.player_agency_id);
    expect(applyAction(s, { type: 'refill_stamina' }).error?.key).toBe('err.staminaFull');
    for (const i of mine()) i.condition.stamina = 20;
    const m0 = player(s).money;
    const r = applyAction(s, { type: 'refill_stamina' });
    expect(r.error).toBeUndefined();
    const paid = m0 - player(r.state).money;
    expect(paid).toBe(mine().length * 80 * 60_000);
    expect(paid).toBeLessThanOrEqual(100_000_000);
    for (const i of Object.values(r.state.idols).filter((x) => x.agency_id === s.player_agency_id)) expect(i.condition.stamina).toBe(100);
  });
});

describe('fokus rilis & brand reputasi', () => {
  it('fokus penjualan menaikkan penjualan minggu pertama dibanding fokus chart', async () => {
    const { createRelease } = await import('./comeback');
    const mk = (focus: 'sales' | 'chart') => {
      const s = fresh();
      const g = Object.values(s.groups).find((x) => x.status === 'active')!;
      g.fans.core = 50_000;
      const score = { total: 70, grade: 'A', parts: {} } as unknown as Parameters<typeof createRelease>[2]['score'];
      return createRelease(s, g, { title: 'T', format: 'mini', concept: 'Fresh', theme: 'love', genre: 'Dance-pop', score, versions: 1, focus }).first_week_sales;
    };
    expect(mk('sales')).toBeGreaterThan(mk('chart'));
  });
  it('brand reputasi dihitung di awal bulan: grup & individu (idol + selebritas) terurut', () => {
    let s = fresh();
    for (let k = 0; k < 4; k++) s = applyAction(s, { type: 'advance_week' }).state;
    expect(s.brand_rep).toBeTruthy();
    const g = s.brand_rep!.groups;
    expect(g.length).toBeGreaterThan(3);
    for (let k = 1; k < g.length; k++) expect(g[k - 1]!.pts).toBeGreaterThanOrEqual(g[k]!.pts);
    expect(s.brand_rep!.people.some((p) => p.kind !== 'idol')).toBe(true);
    expect(s.brand_rep!.people.some((p) => p.kind === 'idol')).toBe(true);
  });
});

describe('pil, gaya, sponsor, survival', () => {
  const signed = () => {
    let s = fresh();
    s = applyAction(s, { type: 'recruit', channel: 'open_audition' }).state;
    s = applyAction(s, { type: 'sign_candidate', idol_id: s.candidates[0]! }).state;
    return { s, i: Object.values(s.idols).find((x) => x.agency_id === s.player_agency_id)! };
  };
  it('pil menambah skill seketika, tanpa batas penggunaan', () => {
    let { s, i } = signed();
    s.idols[i.id]!.potential.vocal = 100;
    const v0 = s.idols[i.id]!.stats.vocal;
    s = applyAction(s, { type: 'use_pill', idol_id: i.id, pill_id: 'pill_vocal_s' }).state;
    expect(s.idols[i.id]!.stats.vocal).toBeCloseTo(Math.min(100, v0 + 3), 5);
    s = applyAction(s, { type: 'use_pill', idol_id: i.id, pill_id: 'pill_dance_s' }).state;
    s.idols[i.id]!.potential.rap = 100;
    for (let k = 0; k < 3; k++) expect(applyAction(s, { type: 'use_pill', idol_id: i.id, pill_id: 'pill_rap_s' }).error).toBeUndefined();
  });
  it('slot gaya hanya menerima outfit yang dimiliki & cocok', () => {
    const { s, i } = signed();
    const own = outfits().find((o) => o.silhouette === 'unisex')!.id;
    s.owned_items[own] = 1;
    expect(outfitsFit(s, i.id, own)).toBe(true);
    const r = applyAction(s, { type: 'set_style_slot', idol_id: i.id, slot: 'stage', outfit_id: own });
    expect(r.error).toBeUndefined();
    expect(r.state.idols[i.id]!.style_slots?.stage).toBe(own);
    expect(applyAction(s, { type: 'set_style_slot', idol_id: i.id, slot: 'practice', outfit_id: 'OF-9999-XXX' }).error).toBeTruthy();
  });
  it('trainee tanpa fans tidak dilirik brand', async () => {
    const { appeal } = await import('./brands');
    const { s, i } = signed();
    expect(appeal(s, s.idols[i.id]!)).toBeLessThan(30_000);
  });
  it('fokus wilayah grup mengarahkan fans tanpa pasar', async () => {
    const { addFans, emptyFans } = await import('./fans');
    const f = { ...emptyFans(), focus: 'JP' as const };
    addFans(f, 'casual', 1000);
    expect(f.by_country.JP).toBe(750);
    expect(f.by_country.KR).toBe(250);
    const k = emptyFans();
    addFans(k, 'casual', 1000);
    expect(k.by_country.KR).toBe(1000);
  });
  it('transfer trainee: agensi mayoritas pasti menerima', async () => {
    const { investable } = await import('./holdings');
    let s = fresh();
    s.agencies[s.player_agency_id]!.money = 1e9;
    s = applyAction(s, { type: 'recruit', channel: 'open_audition' }).state;
    s = applyAction(s, { type: 'sign_candidate', idol_id: s.candidates[0]! }).state;
    const tr = Object.values(s.idols).find((x) => x.agency_id === s.player_agency_id && x.status === 'trainee')!;
    const ag = investable(s)[0]!;
    s.holdings = { [ag.id]: 0.6 };
    const r = applyAction(s, { type: 'transfer_trainee', idol_id: tr.id, agency_id: ag.id });
    expect(r.error).toBeUndefined();
    expect(r.state.idols[tr.id]!.agency_id).toBe(ag.id);
  });
  it('artis sendiri bisa jadi koreografer & produser', async () => {
    const { choreographerById, demoOptions, ourCreators } = await import('./comeback');
    const s = fresh();
    const me = ourCreators(s)[0] ?? Object.values(s.idols).find((x) => x.agency_id === s.player_agency_id);
    if (!me) return;
    me.status = 'trainee';
    me.stats.songwriting = 60;
    expect(choreographerById(`idol:${me.id}`, s)?.fee).toBe(0);
    const p = { id: 'p1', group_id: 'none', started_week: s.week } as unknown as Parameters<typeof demoOptions>[1];
    expect(demoOptions(s, p).some((d) => d.member_id === me.id)).toBe(true);
  });
  it('rekrut dengan filter negara', () => {
    const s = fresh();
    s.agencies[s.player_agency_id]!.money = 1e9;
    const r = applyAction(s, { type: 'recruit', channel: 'open_audition', nations: ['JP', 'US'] }).state;
    expect(r.candidates.length).toBeGreaterThan(0);
    for (const id of r.candidates) expect(['JP', 'US']).toContain(r.idols[id]!.nationality);
  });
  it('grade survival sampai S & SS', async () => {
    const { gradeOfSkill } = await import('./stage');
    expect([80, 66, 56, 46, 36, 26, 10].map(gradeOfSkill)).toEqual(['SS', 'S', 'A', 'B', 'C', 'D', 'F']);
  });
  it('undangan survival bisa ditolak', () => {
    const s = fresh();
    s.survival_invite = { year: 1, gender: 'female', status: 'pending' };
    expect(applyAction(s, { type: 'decline_survival_invite' }).state.survival_invite?.status).toBe('declined');
  });
});

function outfitsFit(s: GameState, idolId: string, outfitId: string): boolean {
  const o = outfits().find((x) => x.id === outfitId);
  return !!o && outfitFits(o, s.idols[idolId]!);
}

describe('produksi: blokir minggu & featuring', () => {
  const withGroup = () => {
    const s = fresh();
    const g = Object.values(s.groups).find((x) => x.status === 'active')!;
    g.agency_id = s.player_agency_id;
    for (const m of g.member_ids) s.idols[m]!.agency_id = s.player_agency_id;
    g.last_release_week = null;
    player(s).level = 10;
    return { s, g };
  };
  it('minggu tidak bisa maju selama tahap produksi menunggu keputusan', () => {
    const { s, g } = withGroup();
    const r = applyAction(s, { type: 'start_production', group_id: g.id, format: 'digital_single', title: 'X' });
    expect(r.error).toBeUndefined();
    expect(applyAction(r.state, { type: 'advance_week' }).error?.key).toBe('err.productionPending');
  });
  it('featuring: bayaran naik sesuai popularitas dan tersimpan di produksi', async () => {
    const { featOptions } = await import('./comeback');
    const { s, g } = withGroup();
    let st = applyAction(s, { type: 'start_production', group_id: g.id, format: 'digital_single', title: 'X' }).state;
    const p = Object.values(st.productions)[0]!;
    p.stage = 3;
    p.demo = { genre: 'Dance-pop', quality: 60, hook: 60, composer: 'x', cheap: false };
    p.concept = 'Fresh';
    p.theme = 'love';
    const opts = featOptions(st, p);
    expect(opts.length).toBeGreaterThan(1);
    for (let k = 1; k < opts.length; k++) expect(opts[k - 1]!.fee).toBeGreaterThanOrEqual(opts[k]!.fee);
    const f = opts[opts.length - 1]!;
    const lines = Object.fromEntries(g.member_ids.map((id, k) => [id, k === 0 ? 100 - Math.floor(100 / g.member_ids.length) * (g.member_ids.length - 1) : Math.floor(100 / g.member_ids.length)]));
    const r = applyAction(st, { type: 'decide_stage', production_id: p.id, decision: { stage: 3, lines, feat: f.idol_id } });
    expect(r.error).toBeUndefined();
    st = r.state;
    expect(st.productions[p.id]!.feat?.idol_id).toBe(f.idol_id);
  });
});

describe('styling per anggota & kebutuhan skill lagu', () => {
  it('outfit per anggota divalidasi lini dan dipakai skor gaya', async () => {
    const { stylingScore, songNeeds } = await import('./comeback');
    const s = fresh();
    const g = Object.values(s.groups).find((x) => x.status === 'active' && x.member_ids.length > 1)!;
    g.agency_id = s.player_agency_id;
    for (const m of g.member_ids) s.idols[m]!.agency_id = s.player_agency_id;
    const m0 = s.idols[g.member_ids[0]!]!;
    const best = outfits().filter((o) => outfitFits(o, m0) && o.concept === 'Fresh').sort((a, b) => b.bonus.concept_points - a.bonus.concept_points)[0]!;
    s.owned_items[best.id] = 1;
    const base = stylingScore(s, g, 'Fresh', 0);
    const styled = stylingScore(s, g, 'Fresh', 0, undefined, { [m0.id]: best.id });
    expect(styled).toBeGreaterThan(base);
    const needs = songNeeds({ id: 'p', group_id: g.id, format: 'single', stage: 3, weeks_in_stage: 0, started_week: 1, title: 'x', spent: 0, demo: { genre: 'Hip-hop', quality: 70, hook: 60, composer: 'c', cheap: false }, choreo_difficulty: 4 });
    expect(needs.find((n) => n.stat === 'dance')?.need).toBe(60);
    expect(needs.some((n) => n.stat === 'rap')).toBe(true);
  });
});

describe('kejadian chart & level ruangan', () => {
  it('kejadian positif melipatgandakan streaming lagu (termasuk lagu lama keluar chart)', async () => {
    const { weeklyStreams } = await import('./chart');
    const s = fresh();
    for (let k = 0; k < 6; k++) applyAction(s, { type: 'advance_week' });
    let st = s;
    for (let k = 0; k < 6; k++) st = applyAction(st, { type: 'advance_week' }).state;
    const r = Object.values(st.releases).find((x) => st.week - x.release_week >= 1 && st.week - x.release_week <= 8 && (x.market ?? 'KR') === 'KR')!;
    const base = weeklyStreams(st, r);
    st.chart_events = [{ id: 'e', release_id: r.id, kind: 'viral_challenge', mult: 3, weeks_left: 3, start: st.week, sign: 1 }];
    const boosted = weeklyStreams(st, r);
    expect(boosted.domestic).toBeGreaterThan(base.domestic * 2);
    // lagu lama (lebih dari 24 minggu) hanya muncul lagi bila ada kejadian positif
    const old = { ...r, id: 'old', release_week: st.week - 40 };
    st.releases.old = old;
    expect(weeklyStreams(st, old).domestic).toBe(0);
    st.chart_events.push({ id: 'e2', release_id: 'old', kind: 'drama_ost', mult: 3, weeks_left: 3, start: st.week, sign: 1 });
    expect(weeklyStreams(st, old).domestic).toBeGreaterThan(0);
  });
  it('kejadian chart muncul dalam simulasi panjang (deterministik)', () => {
    let s = fresh();
    let seen = 0;
    for (let k = 0; k < 20; k++) {
      s = applyAction(s, { type: 'advance_week' }).state;
      seen += (s.chart_events ?? []).filter((e) => e.start === s.week - 1).length;
    }
    expect(seen).toBeGreaterThan(0);
  });
  it('level ruangan & gedung menaikkan poin latihan; maksimal level 10', async () => {
    const { trainingGain } = await import('./training');
    const s = fresh();
    const a = player(s);
    const i = generateIdol(s, makeRng(3), { quality: 0.5 });
    i.stats.vocal = 20;
    i.potential.vocal = 90;
    a.facilities.vocal = 0;
    a.facilities.building = 0;
    const g0 = trainingGain(i, 'vocal', a);
    a.facilities.vocal = 5;
    const g5 = trainingGain(i, 'vocal', a);
    a.facilities.building = 4;
    const g5b = trainingGain(i, 'vocal', a);
    expect(g5).toBeGreaterThan(g0);
    expect(g5b).toBeGreaterThan(g5);
    a.facilities.vocal = 10;
    a.money = 1e12;
    expect(applyAction(s, { type: 'upgrade_facility', facility: 'vocal' }).error?.key).toBe('err.maxLevel');
    a.facilities.vocal = 7;
    expect(applyAction(s, { type: 'upgrade_facility', facility: 'vocal' }).state.agencies[s.player_agency_id]!.facilities.vocal).toBe(8);
  });
});

describe('pasar demo, tawaran kerja, Jepang, venue', () => {
  it('demo dibeli masuk koleksi lalu muncul gratis di tahap 1 produksi', async () => {
    const { demoOptions } = await import('./comeback');
    let s = fresh();
    for (let k = 0; k < 3; k++) s = applyAction(s, { type: 'advance_week' }).state;
    expect((s.demo_offers ?? []).length).toBeGreaterThan(0);
    const d = s.demo_offers![0]!;
    s = applyAction(s, { type: 'buy_demo', offer_id: d.id }).state;
    expect(s.demo_library?.map((x) => x.id)).toContain(d.id);
    const p = { id: 'p', group_id: 'x', format: 'single' as const, stage: 1, weeks_in_stage: 0, started_week: s.week, title: 't', spent: 0 };
    const opt = demoOptions(s, p).find((o) => o.id === `lib:${d.id}`)!;
    expect(opt.price).toBe(0);
    expect(opt.quality).toBe(d.quality);
  });
  it('fitur Jepang (format Jepang, venue Jepang) terbuka di level 10', async () => {
    const { unlockLevel } = await import('./levels');
    expect(unlockLevel('japan')).toBe(10);
    const s = fresh();
    const g = Object.values(s.groups).find((x) => x.status === 'active')!;
    g.agency_id = s.player_agency_id;
    if (!g.release_ids.length) g.release_ids = ['r'];
    expect(applyAction(s, { type: 'plan_concert', group_id: g.id, venue: 'jp_hall', market: 'JP', ticket_price: 100_000 }).error?.key).toBe('err.venueLocked');
    expect(applyAction(s, { type: 'plan_concert', group_id: g.id, venue: 'rooftop', market: 'KR', ticket_price: 40_000 }).error).toBeUndefined();
  });
});

describe('debut solo, merch, kolab rilis', () => {
  it('anggota grup bisa debut solo tanpa keluar grup; solo harus 1 orang', () => {
    const s = fresh();
    const g = Object.values(s.groups).find((x) => x.status === 'active' && x.member_ids.length > 1)!;
    g.agency_id = s.player_agency_id;
    for (const m of g.member_ids) s.idols[m]!.agency_id = s.player_agency_id;
    const base = { name: 'SOLO X', fandom_name: 'Xies', colors: ['#FF6FA8'], concept: 'Fresh' as const, logo_style: 9, lightstick: 'bolt' as const };
    expect(applyAction(s, { type: 'create_group', ...base, member_ids: [g.member_ids[0]!] }).error?.key).toBe('err.inGroup');
    expect(applyAction(s, { type: 'create_group', ...base, member_ids: g.member_ids.slice(0, 2), solo: true }).error?.key).toBe('err.groupSize');
    const r = applyAction(s, { type: 'create_group', ...base, member_ids: [g.member_ids[0]!], solo: true });
    expect(r.error).toBeUndefined();
    const solo = Object.values(r.state.groups).find((x) => x.name === 'SOLO X')!;
    expect(solo.type).toBe('solo');
    expect(r.state.idols[g.member_ids[0]!]!.group_ids).toContain(g.id);
  });
  it('merch: slot dibatasi level gedung dan barang menghasilkan laba', async () => {
    const { merchSlots, merchUnits } = await import('./shop');
    const s = fresh();
    const g = Object.values(s.groups).find((x) => x.status === 'active')!;
    g.agency_id = s.player_agency_id;
    g.fans.core = 200_000;
    const max = merchSlots(s);
    const many = ['photocard', 'poster', 'hoodie', 'cap', 'tumbler', 'fan_kit', 'plush_doll'].slice(0, max + 1);
    expect(applyAction(s, { type: 'set_merch', group_id: g.id, items: many }).error?.key).toBe('err.merchSlots');
    expect(applyAction(s, { type: 'set_merch', group_id: g.id, items: many.slice(0, max) }).error).toBeUndefined();
    expect(merchUnits(s, g.id, 'photocard')).toBeGreaterThan(merchUnits(s, g.id, 'limited_box'));
  });
  it('kolab feat menghasilkan rilisan lagu milik grup pemain', async () => {
    const { progressCollabs } = await import('./collab');
    const s = fresh();
    const gs = Object.values(s.groups).filter((x) => x.status === 'active');
    const [a, b] = [gs[0]!, gs[1]!];
    a.agency_id = s.player_agency_id;
    s.collabs.cx = { id: 'cx', type: 'feat', proposer_agency: s.player_agency_id, partner_agency: b.agency_id, group_ids: [a.id, b.id], profit_split: 0.5, cost_split: 0.5, status: 'in_production', week: s.week, ready_week: s.week };
    const report = { week: s.week, money_delta: 0, fans_delta: 0, lines: [], new_events: [] };
    progressCollabs(s, report);
    const rid = s.collabs.cx!.release_id!;
    expect(s.releases[rid]?.group_id).toBe(a.id);
    expect(s.releases[rid]?.collab_id).toBe('cx');
  });
});

describe('judul lagu & album', () => {
  it('beragam: 300 judul acak hampir semuanya berbeda dan menghindari judul terpakai', async () => {
    const { randomTitle } = await import('./comeback');
    const r = makeRng(42);
    const titles = Array.from({ length: 300 }, () => randomTitle(r));
    expect(new Set(titles).size).toBeGreaterThan(280);
    const albums = Array.from({ length: 50 }, () => randomTitle(r, { album: true }));
    expect(new Set(albums).size).toBeGreaterThan(45);
    const taken = new Set(titles.map((x) => x.toLowerCase()));
    const fresh2 = Array.from({ length: 50 }, () => randomTitle(r, { taken }));
    expect(fresh2.filter((x) => taken.has(x.toLowerCase())).length).toBeLessThan(3);
  });
});

describe('grup proyek survival & grup fokus', () => {
  const withProject = () => {
    let s = applyAction(fresh(7), { type: 'recruit', channel: 'open_audition' }).state;
    for (const c of s.candidates.slice(0, 2)) s = applyAction(s, { type: 'sign_candidate', idol_id: c }).state;
    const mine = Object.values(s.idols).filter((i) => i.agency_id === s.player_agency_id).map((i) => i.id);
    const npc = Object.values(s.idols).filter((i) => i.status === 'trainee' && i.agency_id && i.agency_id !== s.player_agency_id).slice(0, 4).map((i) => i.id);
    s.survival = { year: 1, registered: mine, contestants: [], round: 4, strategy: 'balanced', gender: 'female' };
    return { s, mine, npc };
  };
  it('tahap eliminasi memunculkan pop-up bila trainee kita ikut', async () => {
    const { runSurvival, SURVIVAL_CUTS, survivalBrand } = await import('./stage');
    const { s, mine, npc } = withProject();
    s.week = 20; // minggu-dalam-tahun 20 = episode 4 (cut)
    const ids = [...mine, ...npc, ...Object.values(s.idols).filter((i) => i.status === 'trainee' && !mine.includes(i.id) && !npc.includes(i.id)).slice(0, 40).map((i) => i.id)];
    s.survival = { year: 1, registered: mine, round: 1, episode: 3, strategy: 'balanced', gender: 'female', contestants: ids.map((id, k) => ({ idol_id: id, agency_id: s.idols[id]!.agency_id!, score: 0, eliminated_round: null, rank: k + 1 })) };
    runSurvival(s, { week: s.week, money_delta: 0, fans_delta: 0, lines: [], new_events: [] });
    expect(s.survival_popup).toEqual({ episode: 4, cut: SURVIVAL_CUTS[4] });
    expect(s.survival.contestants.filter((c) => c.out_episode === 4).length).toBe(Math.max(0, ids.length - SURVIVAL_CUTS[4]!));
    const ranked = s.survival.contestants.filter((c) => c.out_episode === 4 || c.eliminated_round === null).sort((x, y) => x.rank - y.rank);
    for (let k = 1; k < ranked.length; k++) expect(ranked[k - 1]!.points!).toBeGreaterThanOrEqual(ranked[k]!.points!);
    const out = s.survival.contestants.find((c) => c.out_episode === 4)!;
    expect(s.idols[out.idol_id]!.survival_history?.[0]).toMatchObject({ year: 1, result: 'out', episode: 4, show: survivalBrand(1).name });
    expect(new Set(Array.from({ length: 30 }, (_, y) => survivalBrand(y + 1).name)).size).toBe(30);
    expect(applyAction(s, { type: 'dismiss_survival_popup' }).state.survival_popup).toBeNull();
  });
  it('jumlah line-up debut bervariasi antar tahun', async () => {
    const { lineupSize } = await import('./stage');
    const s = fresh();
    const sizes = new Set(Array.from({ length: 12 }, (_, y) => lineupSize(s, y + 1, 'female')));
    expect(sizes.size).toBeGreaterThan(2);
    for (const n of sizes) expect(n).toBeGreaterThanOrEqual(5);
  });
  it('kelola grup proyek: identitas pemain, anggota dipinjam, lalu kembali & bisa dikontrak sebagai trainee', async () => {
    const { formProjectGroup, expireProjectGroups } = await import('./stage');
    const { s, mine, npc } = withProject();
    formProjectGroup(s, [...mine, ...npc], { week: s.week, money_delta: 0, fans_delta: 0, lines: [], new_events: [] });
    expect(s.survival_deal?.status).toBe('pending');
    const gid = s.survival_deal!.group_id;
    const r = applyAction(s, { type: 'survival_manage', group_id: gid, years: 3, name: 'ZQTESTPROJ', fandom_name: 'Novas', colors: ['#FF6FA8'], concept: 'Fresh', logo_style: 2, lightstick: 'star' });
    expect(r.error).toBeUndefined();
    const t = r.state;
    const g = t.groups[gid]!;
    expect(g.agency_id).toBe(t.player_agency_id);
    expect(g.name).toBe('ZQTESTPROJ');
    expect(g.contract_end_week).toBe(s.week + 3 * 48);
    const origin = s.idols[npc[0]!]!.agency_id;
    expect(t.idols[npc[0]!]!.agency_id).toBe(t.player_agency_id);
    expect(t.idols[npc[0]!]!.loan_from).toBe(origin);
    t.week = g.contract_end_week!;
    expireProjectGroups(t);
    expect(t.groups[gid]!.status).toBe('disbanded');
    for (const id of mine) expect(t.idols[id]!.status).toBe('trainee');
    expect(t.idols[npc[0]!]!.agency_id).toBe(origin);
    expect(t.project_end_offer?.idol_ids).toEqual(npc);
    player(t).money = 1e9;
    const u = applyAction(t, { type: 'sign_project_member', idol_id: npc[0]! }).state;
    expect(u.idols[npc[0]!]!.agency_id).toBe(u.player_agency_id);
    expect(u.idols[npc[0]!]!.status).toBe('trainee');
    expect(u.project_end_offer?.idol_ids).not.toContain(npc[0]);
  });
  it('perpanjangan kontrak grup proyek: pop-up 4 minggu sebelum habis, negosiasi tiap agensi, anggota dilepas kembali', async () => {
    const { formProjectGroup } = await import('./stage');
    const { rollProjectRenewals } = await import('./renewal');
    const { s, mine, npc } = withProject();
    formProjectGroup(s, [...mine, ...npc], { week: s.week, money_delta: 0, fans_delta: 0, lines: [], new_events: [] });
    const gid = s.survival_deal!.group_id;
    let t = applyAction(s, { type: 'survival_manage', group_id: gid, years: 1, name: 'ZQRENEW', fandom_name: 'R', colors: ['#FF6FA8'], concept: 'Fresh', logo_style: 0, lightstick: 'star' }).state;
    const end = t.groups[gid]!.contract_end_week!;
    t.week = end - 10;
    rollProjectRenewals(t);
    expect(t.project_renewal ?? null).toBeNull();
    t.week = end - 3;
    rollProjectRenewals(t);
    expect(t.project_renewal?.group_id).toBe(gid);
    expect(t.project_renewal?.status).toBe('offer');
    t = applyAction(t, { type: 'renewal_start', years: 2 }).state;
    const talks = t.project_renewal!.talks;
    const agencies = new Set(npc.map((id) => s.idols[id]!.agency_id));
    expect(talks.length).toBe(agencies.size);
    expect(applyAction(t, { type: 'renewal_finalize' }).error?.key).toBe('err.renewPending');
    // agensi pertama dilepas, sisanya diterima / dibujuk
    const first = talks[0]!;
    t = applyAction(t, { type: 'renewal_respond', agency_id: first.agency_id, choice: 'release' }).state;
    for (const tk of t.project_renewal!.talks.slice(1)) {
      let k = 0;
      while (t.project_renewal!.talks.find((x) => x.agency_id === tk.agency_id)!.result === 'pending' && k++ < 5) {
        const cur = t.project_renewal!.talks.find((x) => x.agency_id === tk.agency_id)!;
        const choice = cur.stance === 'refuse' ? (cur.counters < 2 ? 'persuade' : 'release') : 'accept';
        t = applyAction(t, { type: 'renewal_respond', agency_id: tk.agency_id, choice }).state;
      }
    }
    player(t).money = 5e9;
    const before = t.groups[gid]!.contract_end_week!;
    const r = applyAction(t, { type: 'renewal_finalize' });
    expect(r.error).toBeUndefined();
    const u = r.state;
    expect(u.project_renewal ?? null).toBeNull();
    expect(u.groups[gid]!.contract_end_week).toBeGreaterThanOrEqual(before + 48);
    for (const id of first.idol_ids) {
      expect(u.groups[gid]!.member_ids).not.toContain(id);
      expect(u.idols[id]!.agency_id).toBe(first.agency_id);
    }
    expect(u.news_popups?.some((n) => n.kind === 'project_renew')).toBe(true);
    const sum = Object.values(u.groups[gid]!.project_shares ?? {}).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1, 5);
  });
  it('tidak mengelola: hanya lama kontrak; trainee kembali setelahnya, tanpa tawaran kontrak', async () => {
    const { formProjectGroup, expireProjectGroups } = await import('./stage');
    const { s, mine, npc } = withProject();
    formProjectGroup(s, [...mine, ...npc], { week: s.week, money_delta: 0, fans_delta: 0, lines: [], new_events: [] });
    const gid = s.survival_deal!.group_id;
    const t = applyAction(s, { type: 'survival_external', group_id: gid, years: 1 }).state;
    expect(t.groups[gid]!.agency_id).not.toBe(t.player_agency_id);
    expect(t.groups[gid]!.contract_end_week).toBe(s.week + 48);
    t.week += 48;
    expireProjectGroups(t);
    for (const id of mine) expect(t.idols[id]!.status).toBe('trainee');
    expect(t.project_end_offer ?? null).toBeNull();
  });
  describe('manajer artis', () => {
    /** Tugaskan manajer dan lewati masa perkenalan supaya usulan pertama langsung muncul. */
    const assign = async (s0: GameState, group_id: string, manager_id: string) => {
      const { runManagers } = await import('./managers');
      const s = applyAction(s0, { type: 'assign_manager', group_id, manager_id }).state;
      expect(s.manager_proposals ?? []).toEqual([]); // tidak langsung mengajukan
      s.groups[group_id]!.manager_wait = {};
      runManagers(s, { week: s.week, money_delta: 0, fans_delta: 0, lines: [], new_events: [] });
      return s;
    };
    /** 3 grup aktif; grup ketiga di luar fokus. */
    const three = async () => {
      const { focusGroupIds } = await import('./focus');
      let s = applyAction(fresh(9), { type: 'recruit', channel: 'open_audition' }).state;
      for (const c of s.candidates.slice(0, 3)) s = applyAction(s, { type: 'sign_candidate', idol_id: c }).state;
      player(s).level = 8;
      player(s).money = 3e9;
      const ids = Object.values(s.idols).filter((i) => i.agency_id === s.player_agency_id).map((i) => i.id);
      ids.forEach((id, k) => createGroup(s, { name: `G${k}`, member_ids: [id], fandom_name: 'F', colors: ['#FF6FA8'], concept: 'Fresh', logo_style: 0, lightstick: 'star' }));
      const focus = focusGroupIds(s);
      const idle = Object.values(s.groups).find((g) => g.agency_id === s.player_agency_id && !focus.includes(g.id))!;
      return { s, idle: idle.id };
    };
    it('grup di luar fokus debut, comeback & promosi hanya lewat persetujuan', async () => {
      const { isFrozenIdol } = await import('./focus');
      const start = await three();
      const gid = start.idle;
      let s = await assign(start.s, gid, 'm_yerim');
      expect(s.manager_proposals).toMatchObject([{ group_id: gid, kind: 'comeback', reason: 'debut' }]);
      const other = applyAction(s, { type: 'answer_proposal', proposal_id: s.manager_proposals![0]!.id, answer: 'other' }).state;
      expect(other.manager_proposals![0]!.idea).toBe(2);
      const approved: string[] = [];
      let shows = 0;
      const releases: number[] = [];
      for (let w = 0; w < 48; w++) {
        for (const p of s.manager_proposals ?? []) {
          const r = applyAction(s, { type: 'answer_proposal', proposal_id: p.id, answer: 'approve', budget: 'save' });
          expect(r.error).toBeUndefined();
          s = r.state;
          approved.push(p.kind);
        }
        if (s.show_attendance[gid]?.length) shows++;
        const r = applyAction(s, { type: 'advance_week' });
        expect(r.error).toBeUndefined(); // tidak pernah memblokir minggu
        s = r.state;
      }
      // lagu kolab bukan comeback
      releases.push(...s.groups[gid]!.release_ids.map((id) => s.releases[id]!).filter((r) => !r.partner_group_ids?.length).map((r) => r.release_week).sort((x, y) => x - y));
      expect(releases.length).toBeGreaterThanOrEqual(2);
      expect(releases[1]! - releases[0]!).toBeGreaterThanOrEqual(16); // comeback tidak dipaksakan
      expect(approved).toContain('promo');
      expect(shows).toBeGreaterThan(0);
      expect(isFrozenIdol(s, s.idols[s.groups[gid]!.member_ids[0]!]!)).toBe(false);
    });
    it('manajer mengajukan konser, kolab & brand; lepas manajer mengembalikan tawaran', async () => {
      const start = await three();
      const gid = start.idle;
      let s = start.s;
      const g = s.groups[gid]!;
      g.status = 'active';
      g.last_release_week = s.week - 6; // terlalu dekat untuk comeback, promosi rilis sudah lewat
      g.release_ids = Object.keys(s.releases).slice(0, 2);
      for (const id of g.release_ids) s.releases[id]!.release_week = s.week - 6;
      g.fans.by_country.KR = 60_000;
      g.fans.core = 20_000;
      s.idols[g.member_ids[0]!]!.status = 'active';
      s = await assign(s, gid, 'm_yerim');
      const con = s.manager_proposals![0]!;
      expect(con.kind).toBe('concert');
      const booked = applyAction(s, { type: 'answer_proposal', proposal_id: con.id, answer: 'approve' }).state;
      expect(booked.concerts).toHaveLength(1);
      expect(player(booked).money).toBeLessThan(player(s).money);
      const npc = Object.values(s.groups).find((x) => x.agency_id !== s.player_agency_id && x.status === 'active')!;
      const { collabDefs } = await import('@/data/catalog');
      const { brands } = await import('@/data/catalog');
      const { runManagers } = await import('./managers');
      s.manager_proposals = [];
      s.groups[gid]!.manager_wait = {};
      s.collab_offers = [{ id: 'co1', type: collabDefs()[0]!.id, their_group: npc.id, my_group: gid, profit_split: 0.5, expires: s.week + 3 }];
      s.brand_offers = [{ id: 'bo1', brand_id: brands()[0]!.id, idol_id: g.member_ids[0]!, weeks: 8, fee_week: 1_000_000, expires: s.week + 3, options: [{ weeks: 4, fee_week: 1_200_000 }, { weeks: 8, fee_week: 1_000_000 }] }];
      runManagers(s, { week: s.week, money_delta: 0, fans_delta: 0, lines: [], new_events: [] });
      const of = (k: string) => s.manager_proposals!.find((p) => p.kind === k)!;
      expect([of('collab'), of('brand'), of('concert')].every(Boolean)).toBe(true);
      expect(s.collab_offers.length + s.brand_offers.length).toBe(0);
      const other = applyAction(s, { type: 'answer_proposal', proposal_id: of('brand').id, answer: 'other' }).state;
      const deal = applyAction(other, { type: 'answer_proposal', proposal_id: of('brand').id, answer: 'approve' }).state;
      expect(deal.brand_deals![0]!.end - deal.week).toBe(4);
      const col = applyAction(s, { type: 'answer_proposal', proposal_id: of('collab').id, answer: 'approve' });
      expect(col.error).toBeUndefined();
      expect(Object.values(col.state.collabs)[0]!.status).toBe('in_production');
      const free = applyAction(s, { type: 'assign_manager', group_id: gid, manager_id: null }).state;
      expect([free.collab_offers!.length, free.brand_offers!.length, free.manager_proposals!.length]).toEqual([1, 1, 0]);
    });
    it('konser label: grup kita + agensi satu label, rekanan dibayar, ada jeda', async () => {
      const { labelGroups, labelWait, tourForecast, runConcerts } = await import('./stage');
      const { s, idle } = await three();
      s.groups[idle]!.status = 'active';
      s.groups[idle]!.release_ids = ['x'];
      const npc = Object.values(s.groups).find((g) => g.agency_id !== s.player_agency_id && g.status === 'active' && g.type !== 'project' && g.member_ids.length > 1)!;
      npc.release_ids = ['n'];
      const plan = { type: 'plan_tour' as const, kind: 'label' as const, group_ids: [npc.id, idle], stops: [{ market: 'KR' as const, venue: 'hall' as const }], ticket_mult: 1, idol_share: 0.2 };
      expect(applyAction(s, plan).error).toBeTruthy(); // belum satu label
      s.label = { name: 'Nova', color: '#FF6FA8', logo: 0, founded_week: 1, members: [npc.agency_id] };
      expect(labelGroups(s).map((g) => g.id)).toContain(npc.id);
      expect(applyAction(s, { ...plan, group_ids: [idle] }).error?.key).toBe('err.labelTourMin');
      expect(applyAction(s, plan).error?.key).toBe('err.labelNoReply'); // rekanan harus setuju dulu
      s.label.replies = { [npc.agency_id]: { ok: true, until: s.week + 20 } };
      const f = tourForecast(s, plan);
      expect(f.partner).toBeGreaterThan(0);
      const r = applyAction(s, plan);
      expect(r.error).toBeUndefined();
      const t = r.state;
      expect(t.concerts[0]!.group_id).toBe(idle); // penyelenggara = kita
      expect(labelWait(t)).toBeGreaterThan(0);
      const rel = t.agencies[npc.agency_id]!.relation;
      const cash = t.agencies[npc.agency_id]!.money;
      const mine = player(t).money;
      t.week = t.concerts[0]!.week;
      runConcerts(t, { week: t.week, money_delta: 0, fans_delta: 0, lines: [], new_events: [] });
      const res = t.concerts[0]!.result!;
      expect(t.agencies[npc.agency_id]!.money - cash).toBe(res.partner_pay);
      expect(t.agencies[npc.agency_id]!.relation).toBeGreaterThan(rel);
      // uang yang masuk = laba yang dilaporkan + biaya yang sudah dibayar di depan
      expect(player(t).money - mine - f.cost).toBeCloseTo(t.tours![0]!.done!.profit, -1);
      t.concerts = [];
      expect(applyAction(t, plan).error?.key).toBe('err.labelWait');
    });
    it('tolak → jeda, tanpa persetujuan tidak ada uang keluar; batas level & kapasitas', async () => {
      const { managerSalaries } = await import('./managers');
      const { s, idle } = await three();
      expect(applyAction(s, { type: 'assign_manager', group_id: idle, manager_id: 'm_doshik' }).error?.key).toBe('err.mgr.level');
      const a = await assign(s, idle, 'm_dain');
      expect(player(a).money).toBe(player(s).money);
      expect(managerSalaries(a)).toBe(2_000_000);
      let b = applyAction(a, { type: 'answer_proposal', proposal_id: a.manager_proposals![0]!.id, answer: 'reject' }).state;
      b = applyAction(b, { type: 'advance_week' }).state;
      expect(b.manager_proposals).toEqual([]);
      expect(Object.values(b.productions)).toHaveLength(0);
      let ig = a; // dibiarkan kedaluwarsa = ditolak, tidak diajukan ulang
      for (let w = 0; w < 5; w++) ig = applyAction(ig, { type: 'advance_week' }).state;
      expect(ig.manager_proposals!.some((p) => p.kind === 'comeback')).toBe(false);
      const c = applyAction(a, { type: 'assign_manager', group_id: idle, manager_id: null }).state;
      expect(c.manager_proposals).toEqual([]);
      player(a).money = 1_000_000;
      expect(applyAction(a, { type: 'answer_proposal', proposal_id: a.manager_proposals![0]!.id, answer: 'approve' }).error?.key).toBe('err.money');
    });
  });
  it('maks 2 grup fokus: grup lain diam & tidak bisa promosi', async () => {
    const { focusGroupIds, isFrozenIdol } = await import('./focus');
    let s = applyAction(fresh(9), { type: 'recruit', channel: 'open_audition' }).state;
    for (const c of s.candidates.slice(0, 3)) s = applyAction(s, { type: 'sign_candidate', idol_id: c }).state;
    player(s).level = 5;
    const ids = Object.values(s.idols).filter((i) => i.agency_id === s.player_agency_id).map((i) => i.id);
    ids.forEach((id, k) => createGroup(s, { name: `G${k}`, member_ids: [id], fandom_name: 'F', colors: ['#FF6FA8'], concept: 'Fresh', logo_style: 0, lightstick: 'star' }));
    const gs = Object.values(s.groups).filter((g) => g.agency_id === s.player_agency_id);
    for (const g of gs) g.status = 'active';
    for (const id of ids) s.idols[id]!.status = 'active';
    const focus = focusGroupIds(s);
    expect(focus.length).toBe(2);
    const idle = gs.find((g) => !focus.includes(g.id))!;
    expect(isFrozenIdol(s, s.idols[idle.member_ids[0]!]!)).toBe(true);
    expect(applyAction(s, { type: 'set_promo', group_id: idle.id, kinds: [] }).error?.key).toBe('err.notFocus');
    expect(applyAction(s, { type: 'set_focus_groups', group_ids: [focus[0]!, focus[1]!, idle.id] }).error).toBeTruthy();
    const t = applyAction(s, { type: 'set_focus_groups', group_ids: [focus[0]!, idle.id] }).state;
    expect(focusGroupIds(t)).toEqual([focus[0], idle.id]);
    expect(applyAction(t, { type: 'set_promo', group_id: idle.id, kinds: [] }).error).toBeUndefined();
  });
});

describe('kolaborasi lintas grup', () => {
  it('grup NPC juga merilis lagu kolab dan kreditnya "A × B"', async () => {
    const { npcCollabs, releaseArtist, releasePerformers } = await import('./collab');
    const s = fresh(11);
    const rep = { week: s.week, money_delta: 0, fans_delta: 0, lines: [], new_events: [] };
    for (let w = 0; w < 60; w++) { s.week += 1; npcCollabs(s, rep); }
    const collabs = Object.values(s.releases).filter((r) => r.partner_group_ids?.length);
    expect(collabs.length).toBeGreaterThan(0);
    const r = collabs[0]!;
    const a = s.groups[r.group_id]!;
    const b = s.groups[r.partner_group_ids![0]!]!;
    expect(releaseArtist(s, r)).toBe(`${a.name} × ${b.name}`);
    const perf = releasePerformers(s, r, 8);
    expect(perf.some((i) => a.member_ids.includes(i.id))).toBe(true);
    expect(perf.some((i) => b.member_ids.includes(i.id))).toBe(true);
  });
});

describe('kolaborasi v2: solo, luar negeri, tawaran NPC', () => {
  const ready = () => {
    const s = setupGroup();
    const g = Object.values(s.groups).find((x) => x.agency_id === s.player_agency_id)!;
    g.status = 'active';
    for (const id of g.member_ids) s.idols[id]!.status = 'active';
    player(s).level = 15;
    player(s).money = 5e9;
    return { s, g };
  };
  it('lebih dari 30 jenis kolab dari data', async () => {
    const { COLLAB_TYPES } = await import('./collab');
    expect(COLLAB_TYPES().length).toBeGreaterThan(30);
  });
  it('kolab solo dengan artis luar negeri → lagu rilis dengan kredit nama idol × artis', async () => {
    const { releaseArtist } = await import('./collab');
    const { g, s } = ready();
    const me = g.member_ids[0]!;
    g.fans.casual = 3_000_000;
    g.fans.general = 20_000_000;
    let t = s;
    for (let k = 0; k < 4; k++) {
      const r = applyAction(t, { type: 'propose_collab', collab_type: 'duet', my_group: g.id, my_idol: me, overseas_id: 'ov_luna_rey', profit_split: 0.2,
        prod: { genre: 'Synth-pop', concept: 'Fresh', format: 'digital_single', mv: 2, focus: 'chart', lang: 'en' } });
      expect(r.error).toBeUndefined();
      t = r.state;
      const c = Object.values(t.collabs).at(-1)!;
      if (c.status === 'countered') t = applyAction(t, { type: 'answer_counter', collab_id: c.id, accept: true }).state;
      if (Object.values(t.collabs).at(-1)!.status === 'in_production') break;
    }
    const c = Object.values(t.collabs).at(-1)!;
    expect(c.status).toBe('in_production');
    const ov = Object.values(t.groups).find((x) => x.overseas_id === 'ov_luna_rey')!;
    expect(ov.status).toBe('active');
    for (let w = 0; w < 3; w++) t = applyAction(t, { type: 'advance_week' }).state;
    const rel = t.releases[t.collabs[c.id]!.release_id!]!;
    expect(rel.focus).toBe('chart');
    expect(releaseArtist(t, rel)).toBe(`${t.idols[me]!.stage_name} × Luna Rey`);
  });
  it('jenis grup-saja menolak sisi solo; jenis global butuh artis luar negeri', () => {
    const { g, s } = ready();
    const npc = Object.values(s.groups).find((x) => x.agency_id !== s.player_agency_id && x.status === 'active')!;
    expect(applyAction(s, { type: 'propose_collab', collab_type: 'joint_concert', my_group: g.id, my_idol: g.member_ids[0]!, their_group: npc.id, profit_split: 0.5 }).error?.key).toBe('err.collabNoSolo');
    expect(applyAction(s, { type: 'propose_collab', collab_type: 'global_remix', my_group: g.id, their_group: npc.id, profit_split: 0.5 }).error?.key).toBe('err.needOverseas');
  });
  it('NPC mengajak kolab: tawaran bisa diterima', async () => {
    const { rollCollabOffers } = await import('./collab');
    const { s } = ready();
    const rep = { week: s.week, money_delta: 0, fans_delta: 0, lines: [], new_events: [] };
    for (let w = 0; w < 40 && !s.collab_offers?.length; w++) { s.week += 1; rollCollabOffers(s, rep); }
    const o = s.collab_offers![0]!;
    const t = applyAction(s, { type: 'accept_collab_offer', offer_id: o.id }).state;
    const c = Object.values(t.collabs).at(-1)!;
    expect(c.from_npc).toBe(true);
    expect(c.status).toBe('in_production');
    expect(t.collab_offers?.some((x) => x.id === o.id)).toBe(false);
  });
  it('trainee yang ikut survival tidak bisa masuk grup baru', () => {
    let s = applyAction(fresh(3), { type: 'recruit', channel: 'open_audition' }).state;
    for (const c of s.candidates.slice(0, 2)) s = applyAction(s, { type: 'sign_candidate', idol_id: c }).state;
    const ids = Object.values(s.idols).filter((i) => i.agency_id === s.player_agency_id).map((i) => i.id);
    s.survival = { year: 1, registered: [ids[0]!], contestants: [], round: 1, strategy: 'balanced' };
    const r = applyAction(s, { type: 'create_group', name: 'ZZQ', member_ids: ids, fandom_name: 'Z', colors: ['#FF6FA8'], concept: 'Fresh', logo_style: 0, lightstick: 'star' });
    expect(r.error?.key).toBe('err.survivalBusy');
  });
});

describe('tur dunia & tur agensi', () => {
  const two = () => {
    let s = applyAction(fresh(21), { type: 'recruit', channel: 'open_audition' }).state;
    for (const c of s.candidates.slice(0, 4)) s = applyAction(s, { type: 'sign_candidate', idol_id: c }).state;
    player(s).level = 15;
    player(s).money = 2e10;
    const ids = Object.values(s.idols).filter((i) => i.agency_id === s.player_agency_id).map((i) => i.id);
    createGroup(s, { name: 'TA', member_ids: ids.slice(0, 2), fandom_name: 'A', colors: ['#FF6FA8'], concept: 'Fresh', logo_style: 0, lightstick: 'star' });
    createGroup(s, { name: 'TB', member_ids: ids.slice(2, 4), fandom_name: 'B', colors: ['#4FA3FF'], concept: 'Fresh', logo_style: 0, lightstick: 'star' });
    const gs = Object.values(s.groups).filter((g) => g.agency_id === s.player_agency_id);
    for (const g of gs) { g.status = 'active'; g.release_ids = ['x1', 'x2', 'x3']; g.fans.core = 50_000; for (const m of ['KR', 'JP', 'US'] as const) g.fans.by_country[m] = 200_000; }
    for (const id of ids) s.idols[id]!.status = 'active';
    return { s, gs };
  };
  it('tur dunia maks 5 negara, satu kota per minggu, ringkasan di akhir', () => {
    const { s, gs } = two();
    const six = (['KR', 'JP', 'CN', 'SEA', 'US', 'EU'] as const).map((m) => ({ market: m, venue: m === 'KR' ? 'hall' : m === 'JP' ? 'jp_hall' : m === 'CN' ? 'cn_arena' : m === 'SEA' ? 'theater' : m === 'US' ? 'us_theater' : 'eu_hall' } as const));
    expect(applyAction(s, { type: 'plan_tour', kind: 'world', group_ids: [gs[0]!.id], stops: [...six], ticket_mult: 1, idol_share: 0.2 }).error).toBeTruthy();
    const r = applyAction(s, { type: 'plan_tour', kind: 'world', group_ids: [gs[0]!.id], stops: six.slice(0, 3), ticket_mult: 1, idol_share: 0.2 });
    expect(r.error).toBeUndefined();
    let t = r.state;
    const tour = t.tours![0]!;
    expect(tour.concert_ids.length).toBe(3);
    for (let w = 0; w < 7; w++) t = applyAction(t, { type: 'advance_week' }).state;
    expect(t.tours![0]!.done?.attendance).toBeGreaterThan(0);
  });
  it('tur agensi butuh ≥2 grup dan menampilkan semua grup', () => {
    const { s, gs } = two();
    expect(applyAction(s, { type: 'plan_tour', kind: 'agency', group_ids: [gs[0]!.id], stops: [{ market: 'KR', venue: 'hall' }], ticket_mult: 1, idol_share: 0.2 }).error?.key).toBe('err.agencyTourMin');
    const t = applyAction(s, { type: 'plan_tour', kind: 'agency', group_ids: gs.map((g) => g.id), stops: [{ market: 'KR', venue: 'arena' }, { market: 'JP', venue: 'jp_hall' }], ticket_mult: 1, idol_share: 0.2 }).state;
    const c = t.concerts.find((k) => k.tour_id === t.tours![0]!.id)!;
    expect(c.group_ids?.length).toBe(2);
  });
});

describe('keinginan idol', () => {
  it('lebih dari 30 jenis; muncul tiap beberapa minggu; terima menaikkan skill & menghasilkan demo', async () => {
    const { rollIdolWishes } = await import('./wishes');
    const { idolWishDefs } = await import('@/data/catalog');
    expect(idolWishDefs().length).toBeGreaterThan(30);
    let s = applyAction(fresh(31), { type: 'recruit', channel: 'open_audition' }).state;
    for (const c of s.candidates.slice(0, 3)) s = applyAction(s, { type: 'sign_candidate', idol_id: c }).state;
    player(s).money = 1e9;
    const rep = { week: s.week, money_delta: 0, fans_delta: 0, lines: [], new_events: [] };
    for (let w = 0; w < 30 && !s.idol_wishes?.length; w++) { s.week += 1; rollIdolWishes(s, rep); }
    const w = s.idol_wishes![0]!;
    w.wish = 'produce_music';
    const i0 = structuredClone(s.idols[w.idol_id]!);
    s.idols[w.idol_id]!.potential.producing = 100;
    const lib0 = (s.demo_library ?? []).length;
    const t = applyAction(s, { type: 'accept_wish', wish_id: w.id }).state;
    expect(t.idols[w.idol_id]!.stats.producing).toBeGreaterThan(i0.stats.producing);
    expect((t.demo_library ?? []).length).toBe(lib0 + 1);
    expect(t.demo_library!.at(-1)!.composer).toBe(i0.stage_name);
    expect(t.idol_wishes?.some((x) => x.id === w.id)).toBe(false);
  });
  it('tolak menurunkan mood', async () => {
    const { rollIdolWishes } = await import('./wishes');
    let s = applyAction(fresh(32), { type: 'recruit', channel: 'open_audition' }).state;
    for (const c of s.candidates.slice(0, 3)) s = applyAction(s, { type: 'sign_candidate', idol_id: c }).state;
    const rep = { week: s.week, money_delta: 0, fans_delta: 0, lines: [], new_events: [] };
    for (let w = 0; w < 30 && !s.idol_wishes?.length; w++) { s.week += 1; rollIdolWishes(s, rep); }
    const w = s.idol_wishes![0]!;
    s.idols[w.idol_id]!.condition.mood = 70;
    const t = applyAction(s, { type: 'decline_wish', wish_id: w.id }).state;
    expect(t.idols[w.idol_id]!.condition.mood).toBeLessThan(70);
  });
});

describe('stamina otomatis & award karya idol', () => {
  it('stamina otomatis terisi di akhir minggu bila < 50% dan uang cukup; bisa dimatikan', async () => {
    const { autoRefillStamina } = await import('./training');
    let s = applyAction(fresh(41), { type: 'recruit', channel: 'open_audition' }).state;
    for (const c of s.candidates.slice(0, 2)) s = applyAction(s, { type: 'sign_candidate', idol_id: c }).state;
    const mine = Object.values(s.idols).filter((i) => i.agency_id === s.player_agency_id);
    const rep = { week: s.week, money_delta: 0, fans_delta: 0, lines: [] as { key: string; vars: Record<string, string | number> }[], new_events: [] };
    mine[0]!.condition.stamina = 30;
    autoRefillStamina(s, rep);
    expect(mine.every((i) => s.idols[i.id]!.condition.stamina === 100)).toBe(true);
    expect(rep.lines.some((l) => l.key === 'rep.staminaAuto')).toBe(true);
    s.auto_stamina = false;
    s.idols[mine[0]!.id]!.condition.stamina = 30;
    autoRefillStamina(s, rep);
    expect(s.idols[mine[0]!.id]!.condition.stamina).toBe(30);
  });
  it('idol kita yang punya karya produser / aktor masuk nominasi ajang barunya', async () => {
    const { CEREMONIES, runAwards } = await import('./stage');
    expect(CEREMONIES.length).toBeGreaterThanOrEqual(12);
    const s = setupGroup();
    const g = Object.values(s.groups).find((x) => x.agency_id === s.player_agency_id)!;
    g.status = 'active';
    const i = s.idols[g.member_ids[0]!]!;
    i.status = 'active';
    i.year_works = { produce: 30, drama: 60 };
    i.stats.producing = 95;
    i.stats.acting = 95;
    for (const id of ['melody_makers', 'drama_night'] as const) {
      const cer = CEREMONIES.find((c) => c.id === id)!;
      s.week = cer.week;
      runAwards(s, { week: s.week, money_delta: 0, fans_delta: 0, lines: [], new_events: [] });
    }
    const mineAwards = s.awards.filter((a) => a.top?.some((x) => x.idol === i.id));
    expect(mineAwards.some((a) => a.category === 'best_producer')).toBe(true);
    expect(mineAwards.some((a) => a.category === (i.gender === 'male' ? 'best_actor' : 'best_actress'))).toBe(true);
  });
});

describe('debut Jepang / global & chart wilayah', () => {
  it('syarat bahasa; grup pradebut bisa debut global → lonjakan fans AS/Eropa & masuk chart Skyline Global', () => {
    const s = setupGroup();
    player(s).level = 12;
    player(s).money = 5e9;
    const g = Object.values(s.groups).find((x) => x.agency_id === s.player_agency_id)!;
    expect(applyAction(s, { type: 'start_production', group_id: g.id, format: 'digital_single', title: 'X', market: 'GLOBAL' }).error?.key).toBe('err.marketLang');
    for (const id of g.member_ids) s.idols[id]!.stats.lang_en = 60;
    const r = applyAction(s, { type: 'start_production', group_id: g.id, format: 'digital_single', title: 'Hello World', market: 'GLOBAL' });
    expect(r.error).toBeUndefined();
    expect(Object.values(r.state.productions).at(-1)!.market).toBe('GLOBAL');
  });
  it('chart Skyline Global terisi tiap minggu dan rilisan global NPC ada', () => {
    const s = runBot(fresh(7), 20).state;
    expect(s.charts.worldwide?.entries.length).toBeGreaterThan(10);
    expect(Object.values(s.releases).some((r) => r.market === 'GLOBAL' || r.market === 'JP')).toBe(true);
  });
});

describe('budaya fandom: ulang tahun, fan club, StarChat, fancam, voting', () => {
  const act = () => {
    const s = setupGroup();
    const g = Object.values(s.groups).find((x) => x.agency_id === s.player_agency_id)!;
    g.status = 'active';
    g.debut_week = 1;
    g.fans.core = 20_000;
    for (const id of g.member_ids) s.idols[id]!.status = 'active';
    player(s).money = 5e9;
    return { s, g };
  };
  it('ulang tahun member memunculkan momen; merayakan menaikkan loyalitas & fame', async () => {
    const { rollFanMoments } = await import('./fanlife');
    const { s, g } = act();
    const i = s.idols[g.member_ids[0]!]!;
    s.week = 10;
    i.birthday_week = calendar(10).weekOfYear;
    rollFanMoments(s);
    const m = s.fan_moments!.find((x) => x.idol_id === i.id)!;
    expect(m.status).toBe('pending');
    const loy = g.fans.loyalty, fame = i.personal_fame;
    const t = applyAction(s, { type: 'celebrate_moment', moment_id: m.id, option: 'bday_cafe' }).state;
    expect(t.groups[g.id]!.fans.loyalty).toBeGreaterThan(Math.min(99, loy) - 0.01);
    expect(t.idols[i.id]!.personal_fame).toBeGreaterThan(fame);
    expect(applyAction(t, { type: 'celebrate_moment', moment_id: m.id, option: 'bday_cafe' }).error).toBeTruthy();
  });
  it('anniversary debut tiap 48 minggu', async () => {
    const { rollFanMoments } = await import('./fanlife');
    const { s, g } = act();
    s.week = 49;
    rollFanMoments(s);
    expect(s.fan_moments!.some((m) => m.kind === 'anniversary' && m.group_id === g.id && m.years === 1)).toBe(true);
  });
  it('fan club: 1× per tahun, memberi pendapatan & memperkuat voting', async () => {
    const { voteBoost } = await import('./fanlife');
    const { s, g } = act();
    const m0 = player(s).money;
    const t = applyAction(s, { type: 'recruit_fanclub', group_id: g.id, tier: 'basic' }).state;
    expect(player(t).money).toBeGreaterThan(m0);
    expect(t.groups[g.id]!.fanclub?.gen).toBe(1);
    expect(voteBoost(t, t.groups[g.id]!)).toBeGreaterThan(1);
    expect(applyAction(t, { type: 'recruit_fanclub', group_id: g.id, tier: 'premium' }).error?.key).toBe('err.fanclubYear');
  });
  it('StarChat menghasilkan pelanggan & pendapatan; fancam mengurutkan member', async () => {
    const { runStarchat, memberPopularity } = await import('./fanlife');
    const { s, g } = act();
    const id = g.member_ids[0]!;
    const t = applyAction(s, { type: 'open_starchat', idol_id: id }).state;
    const rep = { week: t.week, money_delta: 0, fans_delta: 0, lines: [], new_events: [] };
    const m0 = player(t).money;
    for (let w = 0; w < 4; w++) runStarchat(t, rep);
    expect(t.idols[id]!.starchat!.subs).toBeGreaterThan(0);
    expect(player(t).money).toBeGreaterThan(m0);
    const pop = memberPopularity(t, t.groups[g.id]!);
    expect(pop.length).toBe(g.member_ids.length);
    for (let k = 1; k < pop.length; k++) expect(pop[k - 1]!.views).toBeGreaterThanOrEqual(pop[k]!.views);
  });
});

describe('kejadian dengan konsekuensi, pre-release, artis regional', () => {
  it('pilihan kejadian mengubah jumlah fans sesuai efek (bisa negatif)', () => {
    const s = setupGroup();
    const g = Object.values(s.groups).find((x) => x.agency_id === s.player_agency_id)!;
    g.status = 'active';
    g.fans.casual = 100_000; g.fans.core = 20_000; g.fans.general = 300_000;
    s.events.push({ id: 'ev1', week: s.week, deadline: s.week + 1, type: 'story:attitude', key: 'sev.attitude', vars: {}, choices: [{ id: 'apology_video', key: 'x' }, { id: 'silence', key: 'y' }], group_id: g.id, idol_id: g.member_ids[0] });
    const t = applyAction(s, { type: 'respond_event', event_id: 'ev1', choice: 'silence' }).state;
    const e = t.events.find((x) => x.id === 'ev1')!;
    expect(e.outcome!.fans).toBeLessThan(0);
    expect(t.groups[g.id]!.fans.casual).toBeLessThan(100_000);
  });
  it('pre-release dirilis sebelum album utama', () => {
    const s = setupGroup();
    player(s).level = 10;
    player(s).money = 5e9;
    const g = Object.values(s.groups).find((x) => x.agency_id === s.player_agency_id)!;
    const r = applyAction(s, { type: 'start_production', group_id: g.id, format: 'mini', title: 'Main', pre_weeks: 2 });
    expect(r.error).toBeUndefined();
    expect(Object.values(r.state.productions).at(-1)!.pre_weeks).toBe(2);
  });
  it('artis Jepang & global aktif dengan fans di pasarnya', () => {
    const s = fresh();
    const jp = Object.values(s.groups).filter((g) => s.agencies[g.agency_id]?.tier === 'jp');
    const ov = Object.values(s.groups).filter((g) => s.agencies[g.agency_id]?.tier === 'overseas');
    expect(jp.length).toBeGreaterThanOrEqual(15);
    expect(ov.length).toBeGreaterThanOrEqual(25);
    expect(jp.every((g) => g.status === 'active' && (g.fans.by_country.JP ?? 0) > (g.fans.by_country.KR ?? 0))).toBe(true);
  });
});

describe('jadwal otomatis, hiatus, berita kontrak proyek', () => {
  it('jadwal otomatis berganti skill antar minggu (tidak hanya satu skill)', () => {
    let s = applyAction(fresh(51), { type: 'recruit', channel: 'open_audition' }).state;
    for (const c of s.candidates.slice(0, 2)) s = applyAction(s, { type: 'sign_candidate', idol_id: c }).state;
    player(s).money = 5e9;
    const id = Object.values(s.idols).find((i) => i.agency_id === s.player_agency_id)!.id;
    const acts = new Set<string>();
    for (let w = 0; w < 8; w++) {
      s.idols[id]!.condition.stamina = 100;
      s.idols[id]!.condition.stress = 0;
      s = applyAction(s, { type: 'advance_week' }).state;
      acts.add(s.idols[id]!.activity);
    }
    expect(acts.size).toBeGreaterThan(1);
    // atur manual → otomatis mati
    const t = applyAction(s, { type: 'set_activity', idol_id: id, activity: 'vocal' }).state;
    expect(t.idols[id]!.auto_train).toBe(false);
  });
  it('hiatus grup → berita pengumuman → kembali aktif + berita kembali', () => {
    const s = setupGroup();
    const g = Object.values(s.groups).find((x) => x.agency_id === s.player_agency_id)!;
    g.status = 'active';
    for (const id of g.member_ids) s.idols[id]!.status = 'active';
    let t = applyAction(s, { type: 'start_hiatus', kind: 'group', id: g.id, weeks: 2 }).state;
    expect(t.groups[g.id]!.status).toBe('hiatus');
    expect(t.news_popups?.some((n) => n.kind === 'hiatus_start')).toBe(true);
    for (let w = 0; w < 3; w++) t = applyAction(t, { type: 'advance_week' }).state;
    expect(t.groups[g.id]!.status).toBe('active');
    expect(t.news_popups?.some((n) => n.kind === 'hiatus_end')).toBe(true);
    expect(t.idols[g.member_ids[0]!]!.status).toBe('active');
  });
  it('kontrak grup proyek berakhir memunculkan berita', async () => {
    const { formProjectGroup, expireProjectGroups } = await import('./stage');
    let s = applyAction(fresh(7), { type: 'recruit', channel: 'open_audition' }).state;
    for (const c of s.candidates.slice(0, 2)) s = applyAction(s, { type: 'sign_candidate', idol_id: c }).state;
    const mine = Object.values(s.idols).filter((i) => i.agency_id === s.player_agency_id).map((i) => i.id);
    s.survival = { year: 1, registered: mine, contestants: [], round: 4, strategy: 'balanced', gender: 'female' };
    formProjectGroup(s, mine, { week: s.week, money_delta: 0, fans_delta: 0, lines: [], new_events: [] });
    const gid = s.survival_deal!.group_id;
    const t = applyAction(s, { type: 'survival_external', group_id: gid, years: 1 }).state;
    t.week += 48;
    expireProjectGroups(t);
    expect(t.news_popups?.some((n) => n.kind === 'project_end')).toBe(true);
  });
});

describe('perpaduan konsep × genre, featuring & kolab internal', () => {
  it('lima tingkat perpaduan dan pengaruhnya pada skor', async () => {
    const { comboFit, comboLabel } = await import('./comeback');
    expect(comboLabel(comboFit('Summer', 'Moombahton'))).toBe('great');
    expect(comboLabel(comboFit('Pure', 'Drill'))).toBe('bad');
    expect(comboLabel(comboFit('Fresh', 'House'))).toBe('good');
    expect(comboLabel(comboFit('Pure', 'EDM'))).toBe('poor');
    expect(comboLabel(comboFit('Cute', 'Afrobeat'))).toBe('ok');
    const s = setupGroup();
    const g = Object.values(s.groups).find((x) => x.agency_id === s.player_agency_id)!;
    const base = { concept: 'Summer' as const, theme: 'love', lines: Object.fromEntries(g.member_ids.map((id) => [id, 100 / g.member_ids.length])), difficulty: 2, styling: 60, mvTier: 3, prerelease: { teaser: true, medley: false, challenge: false } };
    const great = computeScore(s, g, { ...base, demo: { quality: 70, hook: 70, genre: 'Moombahton' } }, 0);
    const bad = computeScore(s, g, { ...base, concept: 'Summer', demo: { quality: 70, hook: 70, genre: 'Drill' } }, 0);
    expect(great.total).toBeGreaterThan(bad.total + 5);
  });
  it('featuring bisa dari artis agensi sendiri; kolab internal langsung diterima', async () => {
    const { featOptions } = await import('./comeback');
    let s = applyAction(fresh(61), { type: 'recruit', channel: 'open_audition' }).state;
    for (const c of s.candidates.slice(0, 4)) s = applyAction(s, { type: 'sign_candidate', idol_id: c }).state;
    player(s).level = 15; player(s).money = 5e9;
    const ids = Object.values(s.idols).filter((i) => i.agency_id === s.player_agency_id).map((i) => i.id);
    createGroup(s, { name: 'INA', member_ids: ids.slice(0, 2), fandom_name: 'A', colors: ['#FF6FA8'], concept: 'Fresh', logo_style: 0, lightstick: 'star' });
    createGroup(s, { name: 'INB', member_ids: ids.slice(2, 4), fandom_name: 'B', colors: ['#4FA3FF'], concept: 'Fresh', logo_style: 0, lightstick: 'star' });
    const [ga, gb] = Object.values(s.groups).filter((g) => g.agency_id === s.player_agency_id);
    for (const g of [ga!, gb!]) { g.status = 'active'; for (const id of g.member_ids) { s.idols[id]!.status = 'active'; s.idols[id]!.stats.vocal = 60; } }
    const t = applyAction(s, { type: 'start_production', group_id: ga!.id, format: 'digital_single', title: 'X' }).state;
    const p = Object.values(t.productions).at(-1)!;
    expect(featOptions(t, p).some((f) => f.own && gb!.member_ids.includes(f.idol_id))).toBe(true);
    const c = applyAction(s, { type: 'propose_collab', collab_type: 'dance_challenge', my_group: ga!.id, their_group: gb!.id, profit_split: 0.5 });
    expect(c.error).toBeUndefined();
    expect(Object.values(c.state.collabs).at(-1)!.status).toBe('in_production');
  });
});

describe('hasil kegiatan & kehadiran award', () => {
  it('tawaran majalah/drama selesai → hasil tercatat (eksemplar / rating) & pop-up', async () => {
    const { progressOffers } = await import('./fandom');
    const { idolWorks } = await import('./works');
    const s = setupGroup();
    const g = Object.values(s.groups).find((x) => x.agency_id === s.player_agency_id)!;
    const [a, b] = g.member_ids.map((id) => s.idols[id]!);
    s.offers.push({ id: 'o1', idol_id: a!.id, kind: 'magazine', fee: 1e7, weeks: 1, fame: 500, expires_week: s.week + 2, created: s.week, active_until: s.week });
    s.offers.push({ id: 'o2', idol_id: b!.id, kind: 'drama', fee: 4e7, weeks: 8, fame: 5000, expires_week: s.week + 2, created: s.week, active_until: s.week });
    progressOffers(s, { week: s.week, lines: [] } as never);
    const ma = idolWorks(s, a!.id)[0]!;
    expect(ma.metric).toBe('copies');
    expect(ma.value).toBeGreaterThan(0);
    expect(ma.title.length).toBeGreaterThan(0);
    const db = idolWorks(s, b!.id)[0]!;
    expect(db.metric).toBe('rating');
    expect(db.value2).toBeGreaterThan(0);
    expect(s.work_popups).toHaveLength(2);
    expect(applyAction(s, { type: 'dismiss_work_results' }).state.work_popups).toHaveLength(0);
  });
  it('award perorangan: hanya idol yang dinominasikan yang hadir, bukan satu grup', async () => {
    const { awardAttendees } = await import('./stage');
    const s = setupGroup();
    const g = Object.values(s.groups).find((x) => x.agency_id === s.player_agency_id)!;
    const actor = g.member_ids[1]!;
    const att = awardAttendees(s, [{ year: 1, ceremony: 'drama_night', category: 'best_actor', winner_group: 'npc', winner_idol: 'npc_i', nominees: [g.id], nominee_idols: ['npc_i', actor] }], { group_ids: [g.id], idol_ids: g.member_ids });
    expect(att.idols).toEqual([actor]);
    expect(att.groups).toEqual([]);
    const att2 = awardAttendees(s, [{ year: 1, ceremony: 'golden_wave', category: 'best_dance', winner_group: g.id, nominees: [g.id] }], { group_ids: [g.id], idol_ids: [] });
    expect(att2.groups).toEqual([g.id]);
  });
});

describe('grade artis, award solo & staf produksi', () => {
  it('grade artis F–SS naik seiring fans & hasil rilisan', async () => {
    const { artistGradeInfo, ARTIST_GRADES } = await import('./grade');
    const s = setupGroup();
    const g = Object.values(s.groups).find((x) => x.agency_id === s.player_agency_id)!;
    const low = artistGradeInfo(s, g);
    expect(ARTIST_GRADES).toContain(low.grade);
    g.fans.core = 5_000_000; g.fans.casual = 20_000_000; g.trophies = 30;
    const high = artistGradeInfo(s, g);
    expect(high.score).toBeGreaterThan(low.score);
    expect(['B', 'A', 'S', 'SS']).toContain(high.grade); // tanpa rilisan maksimal sekitar B
  });
  it('award musik punya kategori penyanyi solo', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, 'stage.ts'), 'utf8') as string;
    for (const c of ['best_male_solo', 'best_female_solo', 'solo_rookie', 'best_solo_vocal', 'best_solo_song', 'disc_solo']) expect(src).toContain(`'${c}'`);
  });
  it('koreografer & sutradara populer: biaya lebih mahal, skor performa/visual lebih tinggi', async () => {
    const { stageCost } = await import('./comeback');
    const s = setupGroup();
    const g = Object.values(s.groups).find((x) => x.agency_id === s.player_agency_id)!;
    const base = { demo: { quality: 70, hook: 70, genre: 'Dance-pop' as const }, concept: 'Dark' as const, theme: 'love', lines: Object.fromEntries(g.member_ids.map((id) => [id, 100 / g.member_ids.length])), difficulty: 3, styling: 60, mvTier: 1, prerelease: { teaser: true, medley: false, challenge: false } };
    const plain = computeScore(s, g, base, 0);
    const pro = computeScore(s, g, { ...base, choreographer: 'c_atelier_move', director: 'd_lee_hwan', mvSet: 'old_church' }, 0);
    expect(pro.perform).toBeGreaterThan(plain.perform);
    expect(pro.visual).toBeGreaterThan(plain.visual);
    const p = { format: 'single' } as never;
    expect(stageCost(s, p, { stage: 6, tier: 5, location: 'palace', director: 'd_lee_hwan' })).toBeGreaterThan(stageCost(s, p, { stage: 6, tier: 1, location: 'studio', director: 'd_film_kid' }));
    expect(stageCost(s, p, { stage: 4, difficulty: 2, choreographer: 'c_rhee_dahn' })).toBeGreaterThan(stageCost(s, p, { stage: 4, difficulty: 2 }));
  });
});

describe('C-pop, chart Tiongkok & durasi produksi', () => {
  it('ada agensi C-pop; chart Qinyue didominasi grup C-pop; full album lebih lama dari single digital', async () => {
    const { productionWeeks } = await import('./comeback');
    const s0 = fresh(11);
    const cn = Object.values(s0.agencies).filter((a) => a.home === 'CN');
    expect(cn.length).toBe(4);
    expect(Object.values(s0.groups).filter((g) => cn.some((a) => a.id === g.agency_id)).length).toBeGreaterThanOrEqual(14);
    const s = runBot(s0, 12).state;
    const entries = s.charts.qinyue?.entries ?? [];
    expect(entries.length).toBeGreaterThan(5);
    // hanya artis dengan basis fans di Tiongkok yang masuk (C-pop & artis global berfans Tiongkok)
    const withCn = entries.filter((e) => (s.groups[s.releases[e.release_id]!.group_id]?.fans.by_country.CN ?? 0) >= 50_000).length / entries.length;
    expect(withCn).toBeGreaterThan(0.8);
    expect(entries.some((e) => s.agencies[s.releases[e.release_id]!.agency_id]?.home === 'CN')).toBe(true);
    expect(productionWeeks('full')).toBeGreaterThanOrEqual(productionWeeks('digital_single') * 2);
  });
});

it('satu promosi menambah maksimal 10rb fans, proporsional', () => {
  const s = fresh();
  const g = Object.values(s.groups)[0]!;
  const before = { ...g.fans, by_country: { ...g.fans.by_country } };
  const f0 = groupFans(g);
  g.fans.casual += 30_000; g.fans.core += 10_000;
  capPromoGain(g, before);
  expect(Math.round(groupFans(g) - f0)).toBe(10_000);
  expect(Math.round(g.fans.casual - before.casual)).toBe(7_500);
});

it('karya member: peringkat dari skill, tawaran beli & negosiasi', () => {
  const s = fresh();
  const i = generateIdol(s, makeRng(1), { agencyId: s.player_agency_id, quality: 0.5, status: 'trainee' });
  s.idols[i.id] = i;
  const c = makeCreation(s, i, 'lyrics', 't', 70);
  expect(['A', 'S']).toContain(c.grade);
  for (let k = 0; k < 30 && !s.creation_offer; k++) { s.week += 1; rollCreationOffers(s, { lines: [] } as never); }
  expect(s.creation_offer?.creation_id).toBe(c.id);
  const money = player(s).money;
  const price = s.creation_offer!.price;
  expect(answerCreationOffer(s, 'accept')).toBe('sold');
  expect(player(s).money).toBeGreaterThan(money);
  expect(c.sold?.price).toBe(price);
  expect(() => answerCreationOffer(s, 'accept')).toThrow();
  // pembeli langsung merilis lagu berjudul karya itu
  const plan = s.npc_plans.find((p) => p.creation_id === c.id)!;
  expect(plan.title).toBe(c.title);
  advanceWeek(s);
  expect(s.releases[c.release_id!]?.title).toBe(c.title);
});

it('fans mengadakan event sendiri: efek dasar + bisa ditanggapi agensi', () => {
  const s = setupGroup();
  const g = Object.values(s.groups).find((x) => x.agency_id === s.player_agency_id)!;
  g.status = 'active';
  g.fans.loyalty = 100;
  for (let k = 0; k < 80 && !(s.fan_moments ?? []).some((m) => m.kind === 'fan_event'); k++) { s.week += 1; rollFanMoments(s); }
  const m = s.fan_moments!.find((x) => x.kind === 'fan_event')!;
  expect(m.activity).toBeTruthy();
  const loyalty = g.fans.loyalty = 50;
  celebrateMoment(s, m.id, 'fe_visit');
  expect(m.status).toBe('done');
  expect(g.fans.loyalty).toBeGreaterThan(loyalty);
});

it('reaksi publik atas konsep: persentase positif, komentar, buzz naik', () => {
  const s = setupGroup();
  const g = Object.values(s.groups).find((x) => x.agency_id === s.player_agency_id)!;
  const buzz = g.buzz;
  const p = { id: 'p1', group_id: g.id, concept: g.identity_concept, theme: 'love' } as never;
  const r = rollReaction(s, p, 2, ['concept_photo', 'mood_film']);
  expect(r.positive).toBeGreaterThanOrEqual(5);
  expect(r.positive).toBeLessThanOrEqual(97);
  expect(r.comments).toHaveLength(5);
  expect(g.buzz).toBeGreaterThan(buzz);
  expect(s.reaction_popup).toBe(r);
});

describe('investasi & label', () => {
  it('beli saham, dividen mingguan, label menaungi agensi rekanan', async () => {
    const { buyStake, investable, payHoldings, valuation } = await import('./holdings');
    const s = fresh(3);
    const me = s.agencies[s.player_agency_id]!;
    expect(() => buyStake(s, investable(s)[0]!.id, 0.1)).toThrow();
    me.level = 12;
    me.money = 5e11;
    const [a, b] = investable(s).sort((x, y) => valuation(s, x.id) - valuation(s, y.id));
    const cashA = a!.money;
    const r = applyAction(s, { type: 'buy_stake', agency_id: a!.id, step: 0.51 });
    expect(r.error).toBeUndefined();
    const t = r.state;
    expect(t.holdings?.[a!.id]).toBe(0.51);
    expect(t.agencies[a!.id]!.money).toBeGreaterThan(cashA);
    expect(Object.values(t.groups).filter((g) => g.agency_id === a!.id).length).toBe(Object.values(s.groups).filter((g) => g.agency_id === a!.id).length); // manajemen tetap
    expect(applyAction(t, { type: 'buy_stake', agency_id: a!.id, step: 0.51 }).state.holdings?.[a!.id]).toBe(1);
    const rep = { week: t.week, money_delta: 0, fans_delta: 0, lines: [] as { key: string }[], new_events: [] };
    const m0 = t.agencies[t.player_agency_id]!.money;
    payHoldings(t, rep as never);
    expect(t.agencies[t.player_agency_id]!.money).toBeGreaterThan(m0);
    const u = applyAction(t, { type: 'found_label', name: 'ZQLABEL', color: '#FF6FA8', logo: 2 }).state;
    expect(u.label?.members).toEqual([a!.id]);
    // agensi lain memutuskan sendiri: relasi buruk hampir selalu ditolak, relasi baik hampir selalu diterima
    const { joinChance, runLabel, answerLabel } = await import('./label');
    const joined = (rel: number) => Array.from({ length: 30 }, (_, k) => {
      const x = structuredClone(u);
      x.week = 10 + k;
      x.agencies[b!.id]!.relation = rel;
      return applyAction(x, { type: 'invite_label', agency_id: b!.id }).state;
    });
    const bad = joined(-60);
    const good = joined(80);
    const count = (l: typeof bad) => l.filter((x) => x.label!.members.includes(b!.id)).length;
    expect(count(bad)).toBeLessThan(8);
    expect(count(good)).toBeGreaterThan(22);
    const no = bad.find((x) => !x.label!.members.includes(b!.id))!;
    expect(applyAction(no, { type: 'invite_label', agency_id: b!.id }).error?.key).toBe('err.lab.wait');
    expect(joinChance(u, a!.id)).toBe(1); // mayoritas selalu ikut
    // permintaan dari anggota label: muncul, tidak menumpuk, dan bisa disetujui/ditolak
    const v = good.find((x) => x.label!.members.includes(b!.id))!;
    const seen = new Set<string>();
    for (let k = 0; k < 300; k++) {
      v.week++;
      runLabel(v, rep as never);
      expect(v.label_requests!.length).toBeLessThanOrEqual(2);
      const q = v.label_requests![0];
      if (!q) continue;
      seen.add(q.kind);
      const cash = player(v).money;
      const rel = v.agencies[q.agency_id]!.relation;
      answerLabel(v, q.id, q.kind === 'leave' || k % 2 === 0);
      if (player(v).money < cash) expect(cash - player(v).money).toBe(q.amount);
      else expect(v.agencies[q.agency_id]!.relation).toBeLessThanOrEqual(rel);
      expect(v.label!.members).toContain(q.agency_id);
    }
    expect(seen.has('fund')).toBe(true);
    // relasi hancur dan dibiarkan → keluar dari label dengan sendirinya
    for (let k = 0; k < 300 && v.label!.members.includes(b!.id); k++) { v.week++; v.agencies[b!.id]!.relation = -90; runLabel(v, rep as never); }
    expect(v.label!.members).not.toContain(b!.id);
    expect(v.articles!.some((x) => x.def === 'labelLeave')).toBe(true);
  });
});

describe('keluar grup, bubar & kanal berita', () => {
  const debuted = () => {
    const s = setupGroup();
    const g = Object.values(s.groups).find((x) => x.agency_id === s.player_agency_id)!;
    g.status = 'active';
    g.debut_week = 1;
    g.release_ids = ['x'];
    g.fans.core = 100_000;
    g.fans.casual = 200_000;
    for (const id of g.member_ids) s.idols[id]!.status = 'active';
    return { s, g };
  };
  it('member keluar: fans pergi, status kembali trainee, pop-up berita; member terakhir tidak bisa', async () => {
    const { s, g } = debuted();
    const id = g.member_ids[0]!;
    const t = applyAction(s, { type: 'remove_member', group_id: g.id, idol_id: id, release: false }).state;
    const h = t.groups[g.id]!;
    expect(h.member_ids).not.toContain(id);
    expect(h.positions[id]).toBeUndefined();
    expect(h.fans.core).toBeLessThan(100_000);
    expect(h.fans.core).toBeGreaterThan(10_000);
    expect([t.idols[id]!.status, t.idols[id]!.group_ids.length]).toEqual(['trainee', 0]);
    expect(t.news_popups?.at(-1)?.kind).toBe('kicked');
    expect(t.articles?.[0]?.def).toBe('kicked');
    const out = applyAction(s, { type: 'remove_member', group_id: g.id, idol_id: id, release: true }).state;
    expect(out.idols[id]?.agency_id ?? null).toBeNull();
    h.member_ids = [h.member_ids[0]!];
    expect(applyAction(t, { type: 'remove_member', group_id: g.id, idol_id: h.member_ids[0]!, release: false }).error?.key).toBe('err.exit.last');
  });
  it('bubar: anggota jadi trainee, berita muncul, minggu berikutnya tetap jalan; ditolak saat produksi', () => {
    const { s, g } = debuted();
    const t = applyAction(s, { type: 'disband_group', group_id: g.id }).state;
    expect(t.groups[g.id]!.status).toBe('disbanded');
    expect(g.member_ids.every((id) => t.idols[id]!.status === 'trainee')).toBe(true);
    expect(player(t).reputation).toBeLessThanOrEqual(player(s).reputation);
    expect(t.news_popups?.at(-1)?.kind).toBe('disband');
    expect(applyAction(t, { type: 'disband_group', group_id: g.id }).error).toBeTruthy();
    const w = applyAction({ ...t, news_popups: [] }, { type: 'advance_week' });
    expect(w.error).toBeUndefined();
    // grup yang sedang hiatus juga bisa bubar; anggotanya tidak tertinggal di status hiatus
    const hi = applyAction(applyAction(s, { type: 'start_hiatus', kind: 'group', id: g.id, weeks: HIATUS_WEEKS[0] }).state, { type: 'disband_group', group_id: g.id }).state;
    expect(g.member_ids.every((id) => hi.idols[id]!.status === 'trainee')).toBe(true);
    const p = structuredClone(s);
    p.productions['p'] = { id: 'p', group_id: g.id, stage: 2 } as never;
    expect(applyAction(p, { type: 'disband_group', group_id: g.id }).error?.key).toBe('err.productionBusy');
  });
  it('kanal berita: gosip artis lain tiap minggu, gosip kita jarang & bisa ditanggapi sekali', async () => {
    const { runNews, pendingArticles, respondArticle } = await import('./news');
    const { s, g } = debuted();
    let mine = 0;
    for (let k = 0; k < 60; k++) {
      s.week++;
      const n = pendingArticles(s).length;
      runNews(s);
      if (pendingArticles(s).length > n) mine++;
      expect(pendingArticles(s).length).toBeLessThanOrEqual(1);
    }
    expect(mine).toBeGreaterThan(3);
    expect(mine).toBeLessThan(20);
    expect(s.articles!.length).toBeLessThanOrEqual(101);
    expect(s.articles!.some((a) => !a.mine)).toBe(true);
    const art = (response: 'confirm' | 'deny' | 'sue', truth: boolean) => {
      const x = structuredClone(s);
      player(x).money = 1e9;
      x.articles = [{ id: 'z', week: x.week, def: 'lipsync', title: 1, vars: {}, group_id: g.id, idol_id: g.member_ids[0], views: 10, mine: true, until: x.week + 2, truth }];
      respondArticle(x, 'z', response);
      expect(() => respondArticle(x, 'z', response)).toThrow();
      return x.articles!.at(-1)!.effect!.fans;
    };
    expect(art('deny', false)).toBeGreaterThan(0);
    expect(art('confirm', true)).toBeLessThan(0);
    expect(() => art('sue', false)).toThrow(); // butuh staf legal
  });
  it('setiap jenis berita punya judul & isi di tiga bahasa', async () => {
    const { newsDefs } = await import('@/data/catalog');
    const { dictionaries } = await import('@/i18n');
    for (const l of ['id', 'en', 'ko'] as const)
      for (const d of newsDefs()) for (const k of [`art.${d.id}.body`, ...Array.from({ length: d.titles }, (_, n) => `art.${d.id}.t${n + 1}`)]) expect((dictionaries[l] as Record<string, string>)[k], `${l} ${k}`).toBeTruthy();
  });
});

describe('tambah member grup debut', () => {
  it('member baru masuk grup + pop-up reaksi publik', async () => {
    const { groupType } = await import('./group');
    const s = setupGroup();
    const g = Object.values(s.groups).find((x) => x.agency_id === s.player_agency_id)!;
    const trainee = Object.values(s.idols).find((i) => i.agency_id === s.player_agency_id && !g.member_ids.includes(i.id));
    expect(applyAction(s, { type: 'add_member', group_id: g.id, idol_id: trainee?.id ?? 'x' }).error).toBeTruthy(); // belum debut
    g.status = 'active';
    const gt = groupType(s, g);
    const rng = rngFor(s, s.week, 'test-member');
    const i = generateIdol(s, rng, { agencyId: s.player_agency_id, quality: 0.5, status: 'trainee', gender: gt === 'boy' ? 'male' : 'female' });
    s.idols[i.id] = i;
    const r = applyAction(s, { type: 'add_member', group_id: g.id, idol_id: i.id });
    expect(r.error).toBeUndefined();
    const t = r.state;
    expect(t.groups[g.id]!.member_ids).toContain(i.id);
    expect(t.idols[i.id]!.status).toBe('active');
    expect(t.reaction_popup).toMatchObject({ stage: 'member', idol_id: i.id });
    expect(t.reaction_popup!.comments.length).toBe(8);
    expect(applyAction(t, { type: 'add_member', group_id: g.id, idol_id: i.id }).error).toBeTruthy();
  });
});

describe('instrumen & band', () => {
  it('idol punya skill instrumen; save lama dimigrasi; band memakai instrumen di panggung', async () => {
    const { migrateState } = await import('./idol');
    const { moveSkill } = await import('./group');
    const s = setupGroup();
    const i = Object.values(s.idols)[0]!;
    for (const k of ['guitar', 'keyboard', 'drum', 'bass'] as const) {
      expect(i.stats[k]).toBeGreaterThan(0);
      expect(i.potential[k]).toBeGreaterThanOrEqual(i.stats[k]);
    }
    const old = structuredClone(i);
    delete (old.stats as Partial<typeof old.stats>).guitar;
    delete (old.potential_seen as Partial<typeof old.potential_seen>).guitar;
    const t = migrateState({ ...s, idols: { [old.id]: structuredClone(old) } });
    const t2 = migrateState({ ...s, idols: { [old.id]: structuredClone(old) } });
    expect(t.idols[old.id]!.stats.guitar).toBeGreaterThan(0);
    expect(t.idols[old.id]!.stats.guitar).toBe(t2.idols[old.id]!.stats.guitar); // deterministik per id
    const g = Object.values(s.groups).find((x) => x.agency_id === s.player_agency_id)!;
    i.stats.drum = 90;
    i.stats.dance = 10;
    expect(moveSkill(g, i)).toBe(10);
    expect(moveSkill({ ...g, style: 'band' }, i)).toBe(90);
    const r = applyAction(s, { type: 'set_activity', idol_id: g.member_ids[0]!, activity: 'drum' });
    expect(r.error).toBeUndefined();
  });
});
