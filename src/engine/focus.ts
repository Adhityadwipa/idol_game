import { GameError } from './recruit';
import type { GameState, Group, ID, Idol } from './types';

/** Maksimal grup pemain yang aktif (muncul di gedung & berprogres). Grup lain "diam". */
export const FOCUS_MAX = 2;

/** Grup pemain yang masih berjalan (belum bubar), urut debut lalu id. */
export function playerGroups(state: GameState): Group[] {
  return Object.values(state.groups)
    .filter((g) => g.agency_id === state.player_agency_id && g.status !== 'disbanded')
    .sort((a, b) => (a.debut_week ?? 1e9) - (b.debut_week ?? 1e9) || a.id.localeCompare(b.id));
}

/** Id grup fokus. Bila ≤ 2 grup, semuanya fokus; bila belum dipilih, 2 grup pertama. */
export function focusGroupIds(state: GameState): ID[] {
  const gs = playerGroups(state);
  if (gs.length <= FOCUS_MAX) return gs.map((g) => g.id);
  const alive = new Set(gs.map((g) => g.id));
  const chosen = (state.focus_groups ?? []).filter((id) => alive.has(id)).slice(0, FOCUS_MAX);
  // isi slot kosong dengan grup berikutnya agar selalu ada 2 grup fokus
  for (const g of gs) if (chosen.length < FOCUS_MAX && !chosen.includes(g.id)) chosen.push(g.id);
  return chosen;
}

/** Grup NPC selalu dianggap fokus (tidak terpengaruh). */
export function isFocusGroup(state: GameState, groupId: ID): boolean {
  const g = state.groups[groupId];
  if (!g || g.agency_id !== state.player_agency_id) return true;
  return focusGroupIds(state).includes(groupId);
}

/** Idol pemain di luar grup fokus: sudah debut dan semua grupnya bukan grup fokus pemain
 *  (termasuk grup proyek yang dikelola penyelenggara — idol sedang bertugas di luar). Trainee tidak termasuk. */
export function isUnfocusedIdol(state: GameState, i: Idol): boolean {
  if (i.agency_id !== state.player_agency_id || i.status === 'trainee') return false;
  const gs = i.group_ids.map((g) => state.groups[g]).filter((g): g is Group => !!g && g.status !== 'disbanded');
  if (!gs.length) return false;
  const focus = focusGroupIds(state);
  return !gs.some((g) => focus.includes(g.id));
}

/** Idol "diam" (tidak berlatih/berkembang): di luar fokus dan tidak ada manajer yang mengurus grupnya. */
export function isFrozenIdol(state: GameState, i: Idol): boolean {
  return isUnfocusedIdol(state, i) && !i.group_ids.some((id) => state.groups[id]?.manager_id && state.groups[id]!.status !== 'disbanded');
}

export function assertFocusGroup(state: GameState, groupId: ID): void {
  if (!isFocusGroup(state, groupId)) throw new GameError('err.notFocus', { max: FOCUS_MAX });
}

export function assertActiveIdol(state: GameState, i: Idol): void {
  if (isFrozenIdol(state, i)) throw new GameError('err.idolFrozen', { name: i.stage_name });
}

/** Pilih grup fokus (maks 2). */
export function setFocusGroups(state: GameState, ids: ID[]): void {
  const mine = new Set(playerGroups(state).map((g) => g.id));
  const uniq = [...new Set(ids)];
  if (!uniq.length || uniq.length > FOCUS_MAX) throw new GameError('err.focusMax', { max: FOCUS_MAX });
  if (uniq.some((id) => !mine.has(id))) throw new GameError('err.notFound');
  state.focus_groups = uniq;
}
