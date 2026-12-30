// Buku kenangan: momen penting agensi tersimpan otomatis sebagai foto yang bisa diberi stiker & catatan.
import type { OutfitSprite } from '@/data/schemas';
import type { Appearance } from '@/sprites/character';
import { members } from './group';
import { GameError } from './recruit';
import { outfitSprite } from './style';
import type { GameState, Group, ID, Week } from './types';

export const STICKERS = ['heart', 'star', 'crown', 'music', 'trophy', 'gift'] as const;
export interface Memory {
  id: string;
  week: Week;
  kind: string;
  vars: Record<string, string | number>;
  group_id?: ID;
  /** Salinan penampilan supaya foto tidak berubah walau idolnya pergi. */
  cast: { name: string; app: Appearance; outfit: OutfitSprite | null }[];
  sticker?: (typeof STICKERS)[number];
  note?: string;
}
/** Jenis yang diabadikan; `once` = hanya pertama kali per grup. */
const KINDS: Record<string, { once?: boolean }> = {
  debut: {}, win: { once: true }, chart: { once: true }, award: {}, newMember: {}, projectGroup: {}, disband: {}, project_end: {}, concert: { once: true }, soldout: { once: true },
  retire: {}, reunion: {}, sports: {}, lore: {}, swap: { once: true }, musical: {}, capsule: {}, legend: {}, nickname: {}, duelWin: {}, openhouse: {}, lookWin: {}, lookLose: {}, betHair: {}, snackHit: {},
};
export const MEMORY_KINDS = Object.keys(KINDS);
const MAX = 60;

export function remember(state: GameState, kind: string, g: Group | undefined, idolId: ID | undefined, vars: Memory['vars'], cast?: ID[]): void {
  const k = KINDS[kind];
  if (!k) return;
  const list = ((state.hub ??= {}).memories ??= []);
  if (k.once && list.some((m) => m.kind === kind && m.group_id === g?.id)) return;
  const ids = cast ?? (idolId ? [idolId] : g ? members(state, g).map((m) => m.id) : []);
  const people = ids.map((id) => state.idols[id]).filter((i) => !!i).slice(0, 6);
  if (!people.length) return;
  state.hub.memory_seq = (state.hub.memory_seq ?? 0) + 1;
  list.push({ id: `m${state.hub.memory_seq}`, week: state.week, kind, vars, group_id: g?.id, cast: people.map((i) => ({ name: i.stage_name, app: i.appearance, outfit: outfitSprite(i, 'stage') })) });
  // album penuh: foto terlama tanpa stiker/catatan yang dilepas lebih dulu
  if (list.length > MAX) list.splice(Math.max(0, list.findIndex((m) => !m.sticker && !m.note)), 1);
}

export function editMemory(state: GameState, id: string, sticker: Memory['sticker'] | null, note: string): void {
  const m = state.hub?.memories?.find((x) => x.id === id);
  if (!m) throw new GameError('err.notFound');
  if (sticker) m.sticker = sticker; else delete m.sticker;
  if (note.trim()) m.note = note.trim(); else delete m.note;
}
