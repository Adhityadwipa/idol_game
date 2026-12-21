// Logika save di server (SPEC §18): validasi aksi, autosave, snapshot harian, rollback, rate limit.
// Tidak bergantung pada Supabase langsung: memakai antarmuka SaveRepo (Supabase di produksi, memori di test).
import { applyAction, newGame, GAME_VERSION, type GameState, type WeekReport } from '@/engine';
import { player } from '@/engine/core';
import { applyOffline, type OfflineSummary } from '@/engine/offline';
import { legacyOf } from '@/engine/hub';
import { starterItems } from '@/engine/style';

export type Slot = 1 | 2 | 3;

export interface SaveRow {
  id: string;
  slot: Slot;
  state: GameState;
  updated_at: number;
}

export interface SnapshotRow {
  id: number;
  week: number;
  created_at: number;
}

export interface SaveRepo {
  summaries(userId: string): Promise<{ slot: Slot; agency: string; week: number; money: number; updated_at: number }[]>;
  get(userId: string, slot: Slot): Promise<SaveRow | null>;
  upsert(userId: string, slot: Slot, state: GameState): Promise<SaveRow>;
  remove(userId: string, slot: Slot): Promise<void>;
  addSnapshot(saveId: string, week: number, state: GameState): Promise<void>;
  snapshots(saveId: string): Promise<SnapshotRow[]>;
  snapshotState(saveId: string, id: number): Promise<GameState | null>;
  pruneSnapshots(saveId: string, keep: number): Promise<void>;
  log(saveId: string, week: number, type: string, payload: unknown): Promise<void>;
}

export class ServiceError extends Error {
  constructor(
    readonly status: number,
    readonly key: string,
  ) {
    super(key);
  }
}

const DAY = 24 * 60 * 60 * 1000;
const SNAPSHOT_KEEP = 7;

/** Rate limit sederhana per pengguna untuk advance-week (2/detik). */
const lastAdvance = new Map<string, number[]>();
export function rateLimited(userId: string, now = Date.now(), maxPerSecond = 2): boolean {
  const hits = (lastAdvance.get(userId) ?? []).filter((t) => now - t < 1000);
  if (hits.length >= maxPerSecond) return true;
  hits.push(now);
  lastAdvance.set(userId, hits);
  return false;
}

export function parseSlot(v: string | number): Slot {
  const n = Number(v);
  if (n !== 1 && n !== 2 && n !== 3) throw new ServiceError(400, 'err.invalid');
  return n;
}

export function createSaveService(repo: SaveRepo, now: () => number = Date.now) {
  return {
    list: (userId: string) => repo.summaries(userId),

    async create(userId: string, slot: Slot, agencyName: string, color: string, seed?: number, legacyFrom?: Slot): Promise<GameState> {
      // warisan dihitung dari simpanan lama di server, bukan dari browser
      const old = legacyFrom && legacyFrom !== slot ? await repo.get(userId, legacyFrom) : null;
      const s = newGame({ seed: seed ?? Math.floor(Math.random() * 2 ** 31), agencyName: agencyName.slice(0, 30), color: /^#[0-9A-Fa-f]{6}$/.test(color) ? color : '#FF6FA8', legacy: (old && legacyOf(old.state)) ?? undefined });
      starterItems(s);
      const row = await repo.upsert(userId, slot, s);
      await repo.addSnapshot(row.id, s.week, s);
      return s;
    },

    /** Ambil state + terapkan progres offline ("selama kamu pergi"). */
    async load(userId: string, slot: Slot): Promise<{ state: GameState; offline: OfflineSummary | null }> {
      const row = await repo.get(userId, slot);
      if (!row) throw new ServiceError(404, 'err.notFound');
      const state = structuredClone(row.state);
      const offline = applyOffline(state, row.updated_at, now());
      if (offline && offline.stamina > 0) await repo.upsert(userId, slot, state);
      return { state, offline };
    },

    /** Terapkan aksi di server (browser hanya mengirim aksi; angka tidak dipercaya). */
    async act(userId: string, slot: Slot, action: unknown): Promise<{ state: GameState; report?: WeekReport; error?: { key: string; vars: Record<string, string | number> } }> {
      if (typeof action === 'object' && action && (action as { type?: string }).type === 'advance_week' && rateLimited(userId, now()))
        throw new ServiceError(429, 'err.rateLimit');
      const row = await repo.get(userId, slot);
      if (!row) throw new ServiceError(404, 'err.notFound');
      const r = applyAction(row.state, action);
      if (r.error) return { state: row.state, error: r.error };
      const saved = await repo.upsert(userId, slot, r.state);
      if (r.report) {
        await repo.log(saved.id, r.report.week, 'week', { lines: r.report.lines.length, money: r.report.money_delta });
        const snaps = await repo.snapshots(saved.id);
        if (!snaps.length || now() - snaps[0]!.created_at >= DAY) {
          await repo.addSnapshot(saved.id, r.state.week, r.state);
          await repo.pruneSnapshots(saved.id, SNAPSHOT_KEEP);
        }
      }
      return { state: r.state, report: r.report };
    },

    async snapshots(userId: string, slot: Slot) {
      const row = await repo.get(userId, slot);
      if (!row) throw new ServiceError(404, 'err.notFound');
      return repo.snapshots(row.id);
    },

    /** Kembali ke snapshot (maks 7 hari). */
    async rollback(userId: string, slot: Slot, snapshotId: number): Promise<GameState> {
      const row = await repo.get(userId, slot);
      if (!row) throw new ServiceError(404, 'err.notFound');
      const snap = (await repo.snapshots(row.id)).find((s) => s.id === snapshotId);
      if (!snap || now() - snap.created_at > 7 * DAY) throw new ServiceError(404, 'err.notFound');
      const st = await repo.snapshotState(row.id, snapshotId);
      if (!st) throw new ServiceError(404, 'err.notFound');
      await repo.upsert(userId, slot, st);
      await repo.log(row.id, st.week, 'rollback', { snapshot: snapshotId });
      return st;
    },

    async remove(userId: string, slot: Slot) {
      await repo.remove(userId, slot);
    },

    /** Pindahkan save mode lokal ke akun (hanya ke slot yang masih kosong). */
    async importLocal(userId: string, saves: { slot: Slot; state: GameState }[]): Promise<Slot[]> {
      const existing = new Set((await repo.summaries(userId)).map((s) => s.slot));
      const imported: Slot[] = [];
      for (const sv of saves.slice(0, 3)) {
        const slot = parseSlot(sv.slot);
        if (existing.has(slot) || !isPlausibleState(sv.state)) continue;
        const row = await repo.upsert(userId, slot, sv.state);
        await repo.addSnapshot(row.id, sv.state.week, sv.state);
        imported.push(slot);
      }
      return imported;
    },
  };
}

/** Pemeriksaan bentuk state dari browser saat impor. */
export function isPlausibleState(s: unknown): s is GameState {
  if (!s || typeof s !== 'object') return false;
  const g = s as Partial<GameState>;
  if (g.version !== GAME_VERSION || typeof g.seed !== 'number' || typeof g.week !== 'number' || !g.agencies || !g.player_agency_id) return false;
  try {
    const p = player(g as GameState);
    return typeof p.money === 'number' && g.week >= 1 && g.week < 48 * 60;
  } catch {
    return false;
  }
}

export type SaveService = ReturnType<typeof createSaveService>;
