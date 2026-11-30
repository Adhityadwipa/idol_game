// Klien game: mode lokal menjalankan engine di browser + autosave IndexedDB tiap aksi.
// Mode Supabase (Fase 4) memakai klien server dengan antarmuka yang sama.
import { applyAction, newGame, type ActionResult, type GameState } from '@/engine';
import { calendar, player } from '@/engine/core';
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
  load(slot: Slot): Promise<GameState | null>;
  create(slot: Slot, opts: { agencyName: string; color: string; seed?: number }): Promise<GameState>;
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
      return r?.data ?? null;
    },
    async create(slot, opts) {
      const seed = opts.seed ?? Math.floor(Math.random() * 2 ** 31);
      const s = newGame({ seed, agencyName: opts.agencyName, color: opts.color });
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
