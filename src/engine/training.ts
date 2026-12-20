// Latihan mingguan & kondisi idol (SPEC §6.2–6.4).
import { addLog, addMoney, balance, clamp, player, rngFor } from './core';
import { assertActiveIdol, isFrozenIdol } from './focus';
import { pills } from '@/data/catalog';
import { hasTrait, idolTag } from './idol';
import { GameError } from './recruit';
import type { Activity, Agency, FacilityId, GameState, Idol, StaffRole, StatKey, WeekReport } from './types';

const TRAINER: Partial<Record<StatKey, StaffRole>> = { vocal: 'trainer_vocal', dance: 'trainer_dance', rap: 'trainer_rap', stage: 'trainer_dance' };
const ROOM: Partial<Record<StatKey, FacilityId>> = {
  vocal: 'vocal', dance: 'dance', rap: 'rap', stage: 'dance', songwriting: 'studio', producing: 'studio',
  variety: 'content', acting: 'content', mc: 'content',
  guitar: 'studio', keyboard: 'studio', drum: 'studio', bass: 'studio',
};

export function conditionMult(i: Idol): number {
  const s = i.condition.stress;
  const base = s > 80 ? 0.4 : s >= 60 ? 0.7 : 1.0;
  return base * (i.condition.stamina < balance.condition.low_stamina ? balance.condition.low_stamina_perf : 1);
}

/** Pengali latihan dari level ruangan latihan stat itu (+12%/level) dan level gedung (+5%/level untuk semua). */
export function trainingFacilityMult(agency: Agency, stat: StatKey): number {
  const t = balance.training;
  const room = ROOM[stat] ? agency.facilities[ROOM[stat]!] : 0;
  return (1 + t.facility_bonus * room) * (1 + t.building_bonus * agency.facilities.building);
}

/** Bonus latihan ruangan (persen) untuk ditampilkan di UI; `level` opsional untuk pratinjau level berikutnya. */
export function roomBonusPct(agency: Agency, room: FacilityId, level?: number): number {
  const t = balance.training;
  const l = level ?? agency.facilities[room];
  if (room === 'building') return Math.round(t.building_bonus * l * 100);
  if (!Object.values(ROOM).includes(room)) return 0;
  return Math.round(((1 + t.facility_bonus * l) * (1 + t.building_bonus * agency.facilities.building) - 1) * 100);
}

/** gain = base × talent × trainer × facility × (1 − stat/potential)^1.5 × condition (SPEC §6.2). */
export function trainingGain(i: Idol, stat: StatKey, agency: Agency): number {
  const t = balance.training;
  const trainer = TRAINER[stat] ? agency.staff[TRAINER[stat]!] : 0;
  const headroom = Math.max(0, 1 - i.stats[stat] / Math.max(1, i.potential[stat]));
  let g = t.base_gain * i.talent * (1 + t.trainer_bonus * trainer) * trainingFacilityMult(agency, stat) * headroom ** 1.5 * conditionMult(i);
  if (hasTrait(i, 'perfectionist')) g *= 1.15;
  if (hasTrait(i, 'ambitious')) g *= 1.1;
  if (hasTrait(i, 'lyricist') && stat === 'songwriting') g *= 1.3;
  if (hasTrait(i, 'introvert') && stat === 'songwriting') g *= 1.1;
  return g;
}

export function staminaCost(i: Idol, base: number): number {
  return hasTrait(i, 'hardworker') ? base * 0.8 : base;
}
/** Stres sengaja dibuat sulit naik (balance.condition.stress_mult). */
export function stressGain(i: Idol, base: number): number {
  let s = base * balance.condition.stress_mult;
  if (hasTrait(i, 'cheerful')) s *= 0.8;
  return s;
}

const TRAINABLE_ACTS: Partial<Record<Activity, StatKey>> = {
  vocal: 'vocal', dance: 'dance', rap: 'rap', stage: 'stage', songwriting: 'songwriting', producing: 'producing',
  variety: 'variety', acting: 'acting', mc: 'mc', lang_ja: 'lang_ja', lang_en: 'lang_en', lang_zh: 'lang_zh',
  guitar: 'guitar', keyboard: 'keyboard', drum: 'drum', bass: 'bass',
};

/** Latihan otomatis: istirahat/konseling bila lelah/stres, selain itu skill dengan celah potensi terbesar
 *  (sesuai posisi di grup), bergiliran agar tidak satu skill saja. Deterministik per minggu. */
const AUTO_POOL: StatKey[] = ['vocal', 'dance', 'rap', 'stage', 'songwriting', 'variety', 'acting', 'mc', 'producing', 'lang_ja', 'lang_en'];
export function autoActivity(state: GameState, i: Idol): Activity {
  const a = state.agencies[state.player_agency_id]!;
  if (i.condition.stamina < 35) return 'rest';
  if (i.condition.stress > 55) return a.facilities.counseling > 0 || a.staff.counselor > 0 ? 'counseling' : 'rest';
  const pos = i.group_ids.flatMap((gid) => state.groups[gid]?.positions[i.id] ?? []).join(' ');
  const rng = rngFor(state, state.week, `auto|${i.id}`);
  const score = (k: StatKey) => {
    const gap = Math.max(0, i.potential[k] - i.stats[k]);
    const role = (k === 'vocal' && pos.includes('vocal')) || (k === 'dance' && pos.includes('dancer')) || (k === 'rap' && pos.includes('rapper')) ? 1.5 : 1;
    const core = ['vocal', 'dance', 'rap', 'stage'].includes(k) ? 1.25 : k.startsWith('lang') ? 0.6 : 0.8;
    const recent = (i.auto_recent ?? []).includes(k) ? 0.35 : 1; // bergiliran: skill minggu lalu dikurangi
    return gap * role * core * recent * rng.range(0.85, 1.15);
  };
  const best = AUTO_POOL.filter((k) => i.potential[k] - i.stats[k] > 1).sort((x, y) => score(y) - score(x))[0];
  return (best ?? 'stage') as Activity;
}

/** Tetapkan aktivitas minggu ini untuk semua idol dengan jadwal otomatis. */
export function planAutoTraining(state: GameState): void {
  for (const i of Object.values(state.idols)) {
    if (i.agency_id !== state.player_agency_id || (i.status !== 'trainee' && i.status !== 'active') || i.auto_train === false || i.activity === 'promo') continue;
    const act = autoActivity(state, i);
    if (act !== i.activity && act !== 'rest' && act !== 'counseling') i.auto_recent = [act as StatKey, ...(i.auto_recent ?? [])].slice(0, 2);
    i.activity = act;
  }
}

/** Terapkan jadwal pribadi satu minggu untuk semua idol pemain. */
export function applyTraining(state: GameState, report: WeekReport): void {
  planAutoTraining(state);
  const a = state.agencies[state.player_agency_id]!;
  const t = balance.training;
  for (const i of Object.values(state.idols)) {
    if (i.agency_id !== a.id || (i.status !== 'trainee' && i.status !== 'active')) continue;
    if (i.condition.injury_weeks > 0 || i.hiatus_weeks > 0 || isFrozenIdol(state, i)) continue;
    const act = i.activity;
    const stat = TRAINABLE_ACTS[act];
    if (stat) {
      const g = trainingGain(i, stat, a);
      i.stats[stat] = Math.round(clamp(i.stats[stat] + g, 0, i.potential[stat]) * 10) / 10;
      i.condition.stamina -= staminaCost(i, t.stamina_cost);
      i.condition.stress += stressGain(i, t.stress_gain);
      if (stat === 'dance' || stat === 'stage') i.stats.charisma = Math.min(i.potential.charisma, i.stats.charisma + g * 0.15);
    } else if (act === 'rest') {
      i.condition.stamina += t.rest_stamina + a.facilities.dorm * 3;
      i.condition.stress += t.rest_stress;
      i.condition.mood += 4;
    } else if (act === 'counseling') {
      const ok = a.facilities.counseling > 0 || a.staff.counselor > 0;
      i.condition.stress += ok ? t.counseling_stress : t.rest_stress / 2;
      i.condition.stamina += 10;
    } else if (act === 'styling') {
      const cap = i.visual_base + t.visual_max_bonus;
      i.stats.visual = Math.min(cap, i.stats.visual + 0.6 * (1 + a.staff.stylist * 0.1));
      i.stats.fashion = Math.min(i.potential.fashion, i.stats.fashion + 1.2);
      i.condition.stamina -= 4;
      i.condition.stress += 1;
    } else if (act === 'gym') {
      i.condition.health = Math.min(100, i.condition.health + 6 + a.facilities.gym * 2);
      i.stats.stage = Math.min(i.potential.stage, i.stats.stage + 0.4);
      i.condition.stamina -= staminaCost(i, 6);
      i.condition.stress -= 4 + a.facilities.gym;
    }
    // promo: kondisi diatur oleh jadwal grup (acara musik, fansign, dll.)
  }
  void report;
}

/** Update kondisi semua idol (pemain & NPC) + cedera/burnout (SPEC §6.3). */
export function updateConditions(state: GameState, report: WeekReport): void {
  const c = balance.condition;
  for (const i of Object.values(state.idols)) {
    if (!i.agency_id || i.status === 'candidate' || i.status === 'left' || i.status === 'retired') continue;
    const ag = state.agencies[i.agency_id];
    const isPlayer = ag?.is_player ?? false;
    const rng = rngFor(state, state.week, `cond|${i.id}`);
    const cond = i.condition;
    cond.stamina += c.weekly_recovery + (ag?.facilities.cafeteria ?? 0);
    cond.stress -= 4 + (ag?.staff.counselor ?? 0) * 1;
    // mood condong senang: target tinggi, naik lebih cepat bila stres rendah
    cond.mood += (c.mood_target - cond.mood) * 0.2 + (cond.stress < 40 ? 3 : 0);
    cond.health = Math.min(100, cond.health + 4);
    if (cond.injury_weeks > 0) {
      cond.injury_weeks -= 1;
      cond.stamina += 15;
      if (cond.injury_weeks === 0 && isPlayer) report.lines.push({ key: 'rep.recovered', vars: { name: idolTag(state, i) } });
    }
    if (i.hiatus_weeks > 0) {
      i.hiatus_weeks -= 1;
      cond.stress -= 12;
      if (i.hiatus_weeks === 0) {
        if (i.status === 'hiatus' && !i.hiatus_voluntary) i.status = i.group_ids.length ? 'active' : 'trainee';
        if (isPlayer && !i.hiatus_voluntary) report.lines.push({ key: 'rep.hiatusEnd', vars: { name: idolTag(state, i) } });
      }
    }
    cond.stamina = clamp(cond.stamina, 0, 100);
    cond.stress = clamp(cond.stress, 0, 100);
    cond.mood = clamp(cond.mood, 0, 100);
    if (!isPlayer) {
      // NPC dikelola wajar: kondisi selalu dijaga
      cond.stamina = Math.max(cond.stamina, 60);
      cond.stress = Math.min(cond.stress, 55);
      continue;
    }
    if (cond.injury_weeks <= 0 && cond.stamina < c.injury_stamina) {
      const p = c.injury_chance * (hasTrait(i, 'fragile') ? 1.5 : 1);
      if (rng.chance(p)) {
        cond.injury_weeks = rng.int(2, 4);
        cond.health = 35;
        report.lines.push({ key: 'rep.injured', vars: { name: idolTag(state, i), weeks: cond.injury_weeks } });
        addLog(state, 'log.injured', { name: idolTag(state, i) });
      }
    }
    if (i.hiatus_weeks <= 0) {
      if (cond.stress > c.forced_hiatus_stress) {
        i.hiatus_weeks = 3;
        i.status = 'hiatus';
        report.lines.push({ key: 'rep.forcedHiatus', vars: { name: idolTag(state, i) } });
        addLog(state, 'log.hiatus', { name: idolTag(state, i) });
      } else if (cond.stress > c.burnout_stress && rng.chance(c.burnout_chance)) {
        i.hiatus_weeks = 2;
        i.status = 'hiatus';
        cond.mood -= 15;
        report.lines.push({ key: 'rep.burnout', vars: { name: idolTag(state, i) } });
      }
    }
  }
}

// ---------- Sesi latihan langsung (10 detik di layar) ----------
export type SessionRoom = 'vocal' | 'dance' | 'rap' | 'studio' | 'gym' | 'content';
export const SESSION_ROOMS: SessionRoom[] = ['vocal', 'dance', 'rap', 'studio', 'gym', 'content'];
/** Skill yang dilatih per ruangan: utama (×1) dan tambahan (×0,4). */
export const SESSION_STATS: Record<SessionRoom, { main: StatKey; extra: StatKey[] }> = {
  vocal: { main: 'vocal', extra: ['stage', 'songwriting'] },
  dance: { main: 'dance', extra: ['stage', 'charisma'] },
  rap: { main: 'rap', extra: ['charisma', 'songwriting'] },
  studio: { main: 'songwriting', extra: ['producing', 'vocal'] },
  gym: { main: 'stage', extra: ['dance', 'visual'] },
  content: { main: 'variety', extra: ['acting', 'mc'] },
};
export const SESSIONS_PER_WEEK = 3;
export const SESSION_STAMINA = 10;

export function sessionsLeft(state: GameState, i: Idol): number {
  const s = i.sessions;
  return SESSIONS_PER_WEEK - (s && s.week === state.week ? s.n : 0);
}

export function sessionRoomOpen(state: GameState, room: SessionRoom): boolean {
  if (room === 'vocal' || room === 'dance') return true;
  return (state.agencies[state.player_agency_id]!.facilities[room] ?? 0) > 0;
}

/** Satu sesi latihan langsung: poin skill + bonus acak (GOOD/GREAT/PERFECT). */
export function trainSession(state: GameState, idolId: string, room: SessionRoom): NonNullable<GameState['last_session']> {
  const i = state.idols[idolId];
  const a = state.agencies[state.player_agency_id]!;
  if (!i || i.agency_id !== a.id || (i.status !== 'trainee' && i.status !== 'active')) throw new GameError('err.invalid');
  if (!SESSION_ROOMS.includes(room) || !sessionRoomOpen(state, room)) throw new GameError('err.invalid');
  assertActiveIdol(state, i);
  if (i.condition.injury_weeks > 0) throw new GameError('err.injured');
  if (i.condition.stamina < SESSION_STAMINA + 2) throw new GameError('err.tired');
  const left = sessionsLeft(state, i);
  if (left <= 0) throw new GameError('err.sessionLimit', { n: SESSIONS_PER_WEEK });
  const n = SESSIONS_PER_WEEK - left;
  const rng = rngFor(state, state.week, `session|${i.id}|${n}`);
  const roll = rng();
  const grade = roll < 0.15 ? 'perfect' : roll < 0.5 ? 'great' : 'good';
  const mult = grade === 'perfect' ? 2 : grade === 'great' ? 1.4 : 1;
  const cfg = SESSION_STATS[room];
  const gains: Partial<Record<StatKey, number>> = {};
  const add = (k: StatKey, w: number) => {
    const g = trainingGain(i, k, a) * w * mult;
    const before = i.stats[k];
    i.stats[k] = Math.min(i.potential[k], before + g);
    const d = Math.round((i.stats[k] - before) * 10) / 10;
    if (d > 0) gains[k] = d;
  };
  add(cfg.main, 1);
  for (const k of cfg.extra) add(k, 0.5);
  i.condition.stamina = clamp(i.condition.stamina - staminaCost(i, SESSION_STAMINA), 0, 100);
  i.condition.stress = clamp(i.condition.stress + (room === 'gym' ? -4 : stressGain(i, 2)), 0, 100);
  i.condition.mood = clamp(i.condition.mood + (grade === 'good' ? 1 : 3), 0, 100);
  i.sessions = { week: state.week, n: n + 1 };
  const res = { idol_id: i.id, room, grade, gains } as NonNullable<GameState['last_session']>;
  state.last_session = res;
  return res;
}

/** Pemulihan instan: stamina semua idol & trainee agensi langsung penuh, dengan biaya tetap (< ₩1 jt). */
function refillList(state: GameState) {
  return Object.values(state.idols).filter((i) => i.agency_id === state.player_agency_id && (i.status === 'trainee' || i.status === 'active'));
}

/** Biaya isi ulang: sebanding total stamina yang kurang dari semua idol & trainee, maks ₩100 jt. */
export function staminaRefillCost(state: GameState): number {
  const missing = refillList(state).reduce((n, i) => n + Math.max(0, 100 - i.condition.stamina), 0);
  const e = balance.economy;
  return Math.min(e.stamina_refill_max, Math.round((missing * e.stamina_refill_per_point) / 100_000) * 100_000);
}

/** Pemulihan instan: stamina semua idol & trainee langsung penuh; biaya tergantung stamina yang kurang (maks ₩100 jt). */
export function refillStamina(state: GameState): number {
  const a = state.agencies[state.player_agency_id]!;
  const list = refillList(state);
  if (!list.some((i) => i.condition.stamina < 100)) throw new GameError('err.staminaFull');
  const cost = staminaRefillCost(state);
  if (a.money < cost) throw new GameError('err.money');
  addMoney(state, a.id, -cost, 'staff');
  for (const i of list) i.condition.stamina = 100;
  addLog(state, 'log.staminaRefill', { n: list.length });
  return cost;
}

/** Isi otomatis di akhir minggu: bila ada idol dengan stamina < 50% dan uang cukup (bisa dimatikan). */
export function autoRefillStamina(state: GameState, report: WeekReport): void {
  if (state.auto_stamina === false) return;
  const list = refillList(state);
  if (!list.some((i) => i.condition.stamina < balance.economy.stamina_auto_below)) return;
  const cost = staminaRefillCost(state);
  if (player(state).money < cost) {
    report.lines.push({ key: 'rep.staminaAutoNoMoney', vars: { fee: cost } });
    return;
  }
  refillStamina(state);
  report.lines.push({ key: 'rep.staminaAuto', vars: { n: list.length, fee: cost } });
}

/** Beli & langsung minum pil: poin skill naik seketika (tidak melewati potensi). Tanpa batas & tanpa efek samping. */
export function takePill(state: GameState, idolId: string, pillId: string): Partial<Record<StatKey, number>> {
  const p = pills().find((x) => x.id === pillId);
  const i = state.idols[idolId];
  const a = state.agencies[state.player_agency_id]!;
  if (!p || !i || i.agency_id !== a.id || (i.status !== 'trainee' && i.status !== 'active')) throw new GameError('err.invalid');
  const keys = Object.keys(p.stats) as StatKey[];
  assertActiveIdol(state, i);
  if (keys.every((k) => i.stats[k] >= i.potential[k])) throw new GameError('err.pillMaxed');
  if (a.money < p.price) throw new GameError('err.money');
  addMoney(state, a.id, -p.price, 'staff');
  const gains: Partial<Record<StatKey, number>> = {};
  for (const k of keys) {
    const before = i.stats[k];
    i.stats[k] = Math.min(i.potential[k], before + p.stats[k]!);
    const d = Math.round((i.stats[k] - before) * 10) / 10;
    if (d > 0) gains[k] = d;
  }
  state.last_pill = { idol_id: i.id, pill_id: p.id, gains };
  addLog(state, 'log.pill', { name: idolTag(state, i) });
  return gains;
}
