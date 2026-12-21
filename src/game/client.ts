// Klien game: mode lokal menjalankan engine di browser + autosave IndexedDB tiap aksi.
// Mode Supabase (Fase 4) memakai klien server dengan antarmuka yang sama.
import { applyAction, newGame, type ActionResult, type GameState } from '@/engine';
import { calendar, player } from '@/engine/core';
import { applyOffline, type OfflineSummary } from '@/engine/offline';
import { legacyOf } from '@/engine/hub';
import { starterItems } from '@/engine/style';
import { LOCAL_USER } from '@/lib/auth';
import { createLocalStore, type SaveRecord } from '@/lib/save/localStore';

export type Slot = 1 | 2 | 3;

export interface SaveSummary {
  slot: Slot;
  agency: string;
  week: number;
  year: number;
  money: number;
  savedAt: number;
}

export interface GameClient {
  list(): Promise<SaveSummary[]>;
  load(slot: Slot): Promise<{ state: GameState; offline: OfflineSummary | null } | null>;
  create(slot: Slot, opts: { agencyName: string; color: string; seed?: number; legacyFrom?: Slot }): Promise<GameState>;
  dispatch(slot: Slot, state: GameState, action: unknown): Promise<ActionResult>;
  remove(slot: Slot): Promise<void>;
}

export function summarize(slot: Slot, s: GameState, savedAt: number): SaveSummary {
  return { slot, agency: player(s).name, week: s.week, year: calendar(s.week).year, money: player(s).money, savedAt };
}

export function createLocalClient(userId = LOCAL_USER.id): GameClient {
  const store = createLocalStore();
  const persist = (slot: Slot, state: GameState) =>
    store.put<GameState>({ slot, userId, savedAt: Date.now(), version: state.version, data: state });
  return {
    async list() {
      const rows = (await store.list(userId)) as SaveRecord<GameState>[];
      return rows.map((r) => summarize(r.slot, r.data, r.savedAt));
    },
    async load(slot) {
      const r = await store.get<GameState>(userId, slot);
      if (!r) return null;
      const offline = applyOffline(r.data, r.savedAt, Date.now());
      if (offline?.stamina) await persist(slot, r.data);
      return { state: r.data, offline };
    },
    async create(slot, opts) {
      const seed = opts.seed ?? Math.floor(Math.random() * 2 ** 31);
      const old = opts.legacyFrom && opts.legacyFrom !== slot ? await store.get<GameState>(userId, opts.legacyFrom) : null;
      const s = newGame({ seed, agencyName: opts.agencyName, color: opts.color, legacy: (old && legacyOf(old.data)) ?? undefined });
      starterItems(s);
      await persist(slot, s);
      return s;
    },
    async dispatch(slot, state, action) {
      const r = applyAction(state, action);
      if (!r.error) await persist(slot, r.state);
      return r;
    },
    async remove(slot) {
      await store.remove(userId, slot);
    },
  };
}

/** Klien server (mode Supabase): semua aksi dihitung di route handler. */
export function createServerClient(): GameClient {
  const req = async <T>(url: string, init?: RequestInit): Promise<T> => {
    const res = await fetch(url, { ...init, headers: { 'content-type': 'application/json' }, credentials: 'same-origin' });
    const body = (await res.json()) as T & { error?: string };
    if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
    return body;
  };
  return {
    async list() {
      const rows = await req<{ slot: Slot; agency: string; week: number; money: number; updated_at: number }[]>('/api/saves');
      return rows.map((r) => ({ slot: r.slot, agency: r.agency, week: r.week, year: calendar(r.week).year, money: r.money, savedAt: r.updated_at }));
    },
    async load(slot) {
      try {
        return await req<{ state: GameState; offline: OfflineSummary | null }>(`/api/saves/${slot}`);
      } catch {
        return null;
      }
    },
    create: (slot, opts) => req<GameState>('/api/saves', { method: 'POST', body: JSON.stringify({ slot, agencyName: opts.agencyName, color: opts.color, legacyFrom: opts.legacyFrom }) }),
    async dispatch(slot, state, action) {
      try {
        const r = await req<ActionResult>(`/api/saves/${slot}/actions`, { method: 'POST', body: JSON.stringify(action) });
        return r.error ? { state, error: r.error } : r;
      } catch (e) {
        return { state, error: { key: (e as Error).message.startsWith('err.') ? (e as Error).message : 'err.network', vars: {} } };
      }
    },
    remove: (slot) => req(`/api/saves/${slot}`, { method: 'DELETE' }).then(() => undefined),
  };
}

