// Repo save di Supabase. RLS memastikan pemain hanya menyentuh barisnya sendiri.
import type { SupabaseClient } from '@supabase/supabase-js';
import { GAME_VERSION, type GameState } from '@/engine';
import { player } from '@/engine/core';
import type { SaveRepo, Slot } from './saveService';

export function createSupabaseRepo(db: SupabaseClient): SaveRepo {
  const ok = <T>(r: { data: T; error: { message: string } | null }): T => {
    if (r.error) throw new Error(r.error.message);
    return r.data;
  };
  return {
    async summaries(userId) {
      const rows = ok(await db.from('saves').select('slot, agency_name, current_week, money, updated_at').eq('user_id', userId).order('slot'));
      return (rows ?? []).map((r) => ({ slot: r.slot as Slot, agency: r.agency_name as string, week: r.current_week as number, money: Number(r.money), updated_at: Date.parse(r.updated_at as string) }));
    },
    async get(userId, slot) {
      const r = ok(await db.from('saves').select('id, slot, state, updated_at').eq('user_id', userId).eq('slot', slot).maybeSingle());
      return r ? { id: r.id as string, slot: r.slot as Slot, state: r.state as GameState, updated_at: Date.parse(r.updated_at as string) } : null;
    },
    async upsert(userId, slot, state) {
      const p = player(state);
      const r = ok(
        await db
          .from('saves')
          .upsert(
            { user_id: userId, slot, rng_seed: state.seed, current_week: state.week, game_version: String(GAME_VERSION), agency_name: p.name, money: p.money, state, updated_at: new Date().toISOString() },
            { onConflict: 'user_id,slot' },
          )
          .select('id, slot, updated_at')
          .single(),
      );
      if (!r) throw new Error('upsert returned no row');
      return { id: r.id as string, slot, state, updated_at: Date.parse(r.updated_at as string) };
    },
    async remove(userId, slot) {
      ok(await db.from('saves').delete().eq('user_id', userId).eq('slot', slot));
    },
    async addSnapshot(saveId, week, state) {
      ok(await db.from('save_snapshots').insert({ save_id: saveId, week, state }));
    },
    async snapshots(saveId) {
      const rows = ok(await db.from('save_snapshots').select('id, week, created_at').eq('save_id', saveId).order('created_at', { ascending: false }));
      return (rows ?? []).map((r) => ({ id: r.id as number, week: r.week as number, created_at: Date.parse(r.created_at as string) }));
    },
    async snapshotState(saveId, id) {
      const r = ok(await db.from('save_snapshots').select('state').eq('save_id', saveId).eq('id', id).maybeSingle());
      return (r?.state as GameState) ?? null;
    },
    async pruneSnapshots(saveId, keep) {
      const rows = ok(await db.from('save_snapshots').select('id').eq('save_id', saveId).order('created_at', { ascending: false }));
      const drop = (rows ?? []).slice(keep).map((r) => r.id as number);
      if (drop.length) ok(await db.from('save_snapshots').delete().in('id', drop));
    },
    async log(saveId, week, type, payload) {
      ok(await db.from('events_log').insert({ save_id: saveId, week, type, payload }));
    },
  };
}
