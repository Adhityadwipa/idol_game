// Repo save di memori (test & pengembangan tanpa Supabase).
import type { GameState } from '@/engine';
import { player } from '@/engine/core';
import type { SaveRepo, SaveRow, Slot, SnapshotRow } from './saveService';

export function createMemoryRepo(now: () => number = Date.now): SaveRepo & { dump(): unknown } {
  const saves = new Map<string, SaveRow & { user: string }>();
  const snaps = new Map<string, (SnapshotRow & { state: GameState })[]>();
  const logs: unknown[] = [];
  const key = (u: string, s: Slot) => `${u}|${s}`;
  let snapId = 0;
  return {
    async summaries(userId) {
      return [...saves.values()].filter((r) => r.user === userId).map((r) => ({ slot: r.slot, agency: player(r.state).name, week: r.state.week, money: player(r.state).money, updated_at: r.updated_at }));
    },
    async get(userId, slot) {
      const r = saves.get(key(userId, slot));
      return r ? { id: r.id, slot: r.slot, state: structuredClone(r.state), updated_at: r.updated_at } : null;
    },
    async upsert(userId, slot, state) {
      const prev = saves.get(key(userId, slot));
      const row = { id: prev?.id ?? `save-${saves.size + 1}`, slot, state: structuredClone(state), updated_at: now(), user: userId };
      saves.set(key(userId, slot), row);
      return row;
    },
    async remove(userId, slot) {
      const r = saves.get(key(userId, slot));
      if (r) snaps.delete(r.id);
      saves.delete(key(userId, slot));
    },
    async addSnapshot(saveId, week, state) {
      const list = snaps.get(saveId) ?? [];
      list.unshift({ id: ++snapId, week, created_at: now(), state: structuredClone(state) });
      snaps.set(saveId, list);
    },
    async snapshots(saveId) {
      return (snaps.get(saveId) ?? []).map(({ id, week, created_at }) => ({ id, week, created_at }));
    },
    async snapshotState(saveId, id) {
      return structuredClone((snaps.get(saveId) ?? []).find((s) => s.id === id)?.state ?? null);
    },
    async pruneSnapshots(saveId, keep) {
      snaps.set(saveId, (snaps.get(saveId) ?? []).slice(0, keep));
    },
    async log(saveId, week, type, payload) {
      logs.push({ saveId, week, type, payload });
    },
    dump: () => ({ saves: saves.size, logs: logs.length }),
  };
}
