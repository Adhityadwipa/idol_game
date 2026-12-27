// Dressing room & toko (SPEC §13): item dimiliki, pasang outfit/rambut/makeup, preset grup.
import { hair, makeup, outfits } from '@/data/catalog';
import type { Outfit } from '@/data/schemas';
import { makeupColor, type MakeupLayer } from '@/sprites/makeup';
import { addLog, addMoney, balance, player, rngFor } from './core';
import { GameError } from './recruit';
import type { GameState, ID, Idol, StyleSlot, WeekReport } from './types';

export type ItemKind = 'outfit' | 'hair' | 'makeup';

export function itemInfo(id: string): { kind: ItemKind; price: number; unlock: string; name: string } | null {
  const o = outfits().find((x) => x.id === id);
  if (o) return { kind: 'outfit', price: o.price, unlock: o.unlock, name: o.name };
  const h = hair().find((x) => x.id === id);
  if (h) return { kind: 'hair', price: h.price, unlock: h.rarity === 'Legendary' ? 'award' : 'shop', name: `${h.style} · ${h.color.name}` };
  const m = makeup().find((x) => x.id === id);
  if (m) return { kind: 'makeup', price: m.price, unlock: 'shop', name: `${m.type} ${m.style} · ${m.color_label}` };
  return null;
}

/** Item yang bisa dibeli di toko (outfit "shop" + rambut/makeup non-legendary). */
export function isShopItem(id: string): boolean {
  const info = itemInfo(id);
  return !!info && info.unlock === 'shop';
}

export type GachaBanner = 'girl' | 'boy' | 'all';
export const GACHA_RARITIES = ['Common', 'Rare', 'Epic', 'Legendary'] as const;

/** Isi gacha: outfit toko + outfit eksklusif gacha, disaring per lini (girl/boy; unisex ikut keduanya). */
export function gachaPool(banner: GachaBanner): Outfit[] {
  return outfits().filter((o) => (o.unlock === 'shop' || o.unlock === 'gacha') && (banner === 'all' || outfitLine(o) === banner || outfitLine(o) === 'unisex'));
}

/**
 * Tarik gacha 1× atau 10×. Peluang transparan dari balance.gacha.rates; 10× menjamin minimal 1 Epic+,
 * dan Legendary dijamin setelah `pity_legendary` tarikan tanpa Legendary. Duplikat dikonversi jadi uang.
 */
export function gachaPull(state: GameState, count: 1 | 10, banner: GachaBanner): void {
  const g = balance.gacha;
  const cost = count === 10 ? g.cost_ten : g.cost_single;
  const a = player(state);
  if (a.money < cost) throw new GameError('err.money');
  const pool = gachaPool(banner);
  const byRarity = Object.fromEntries(GACHA_RARITIES.map((r) => [r, pool.filter((o) => o.rarity === r)]));
  state.gacha ??= { pulls: 0, pity: 0, last: [] };
  const st = state.gacha;
  const rng = rngFor(state, state.week, `gacha|${st.pulls}`);
  addMoney(state, a.id, -cost, 'styling');
  const rolled: string[] = [];
  for (let k = 0; k < count; k++) {
    let rarity: string = 'Common';
    if (st.pity + 1 >= g.pity_legendary) rarity = 'Legendary';
    else {
      let r = rng();
      for (const x of GACHA_RARITIES) {
        const w = g.rates[x];
        if (r < w) { rarity = x; break; }
        r -= w;
      }
    }
    if (count === 10 && k === 9 && !rolled.some((x) => x === 'Epic' || x === 'Legendary') && rarity !== 'Legendary') rarity = 'Epic';
    rolled.push(rarity);
    st.pulls++;
    st.pity = rarity === 'Legendary' ? 0 : st.pity + 1;
  }
  st.last = rolled.map((rarity) => {
    const list = byRarity[rarity]!.length ? byRarity[rarity]! : pool;
    const o = rng.pick(list);
    const dupe = owns(state, o.id);
    const refund = dupe ? g.dupe_refund[o.rarity as keyof typeof g.dupe_refund] ?? 0 : 0;
    if (dupe) addMoney(state, a.id, refund, 'styling');
    else state.owned_items[o.id] = 1;
    return { id: o.id, rarity: o.rarity, dupe, refund };
  });
}

export function owns(state: GameState, id: string): boolean {
  return (state.owned_items[id] ?? 0) > 0;
}

export function buyItem(state: GameState, id: string): void {
  const info = itemInfo(id);
  if (!info) throw new GameError('err.notFound');
  if (!isShopItem(id)) throw new GameError('err.notForSale');
  if (owns(state, id)) throw new GameError('err.owned');
  const a = player(state);
  if (a.money < info.price) throw new GameError('err.money');
  addMoney(state, a.id, -info.price, 'styling');
  state.owned_items[id] = 1;
}

export function grantItem(state: GameState, id: string): void {
  state.owned_items[id] = Math.max(1, state.owned_items[id] ?? 0);
}

/** Paket awal: beberapa outfit common, rambut dan makeup murah. */
export function starterItems(state: GameState): void {
  const rng = rngFor(state, 0, 'starter');
  const commons = outfits().filter((o) => o.unlock === 'shop' && o.rarity === 'Common');
  const practice = commons.filter((o) => o.usage === 'Practice').slice(0, 3);
  for (const o of [...practice, ...rng.shuffle([...commons]).slice(0, 9)]) grantItem(state, o.id);
  for (const h of hair().filter((x) => x.rarity === 'Common').slice(0, 12)) grantItem(state, h.id);
  for (const m of makeup().filter((x) => x.price <= 30_000).slice(0, 10)) grantItem(state, m.id);
}

/** Hadiah outfit dari pencapaian/award/kolab (SPEC §13.3). */
export function rewardOutfit(state: GameState, unlock: Outfit['unlock'], report?: WeekReport): string | null {
  const rng = rngFor(state, state.week, `reward|${unlock}|${Object.keys(state.owned_items).length}`);
  const pool = outfits().filter((o) => o.unlock === unlock && !owns(state, o.id));
  if (!pool.length) return null;
  const o = rng.pick(pool);
  grantItem(state, o.id);
  report?.lines.push({ key: 'rep.outfitReward', vars: { name: o.name } });
  addLog(state, 'log.outfitReward', { name: o.name });
  return o.id;
}

function idolOf(state: GameState, id: ID): Idol {
  const i = state.idols[id];
  if (!i || i.agency_id !== state.player_agency_id) throw new GameError('err.notFound');
  return i;
}

export type OutfitLine = 'girl' | 'boy' | 'unisex';
/** Lini outfit dari siluet: feminin = girl group, maskulin = boy group, unisex = keduanya. */
export function outfitLine(o: { silhouette: string }): OutfitLine {
  return o.silhouette === 'feminine' ? 'girl' : o.silhouette === 'masculine' ? 'boy' : 'unisex';
}
export function outfitFits(o: { silhouette: string }, i: { gender: 'female' | 'male' }): boolean {
  const l = outfitLine(o);
  return l === 'unisex' || l === (i.gender === 'female' ? 'girl' : 'boy');
}

export function equipOutfit(state: GameState, idolId: ID, outfitId: string | null): void {
  const i = idolOf(state, idolId);
  if (outfitId && !owns(state, outfitId)) throw new GameError('err.notOwned');
  const o = outfitId ? outfits().find((x) => x.id === outfitId) : undefined;
  if (o && !outfitFits(o, i)) throw new GameError('err.outfitLine');
  i.equipped_outfit_id = outfitId ?? undefined;
  delete i.custom_outfit;
}

export function equipHair(state: GameState, idolId: ID, hairId: string): void {
  const i = idolOf(state, idolId);
  if (!owns(state, hairId)) throw new GameError('err.notOwned');
  const h = hair().find((x) => x.id === hairId)!;
  i.equipped_hair_id = hairId;
  i.appearance = { ...i.appearance, hairStyle: h.sprite.style, hairColor: h.sprite.color };
}

export function equipMakeup(state: GameState, idolId: ID, ids: string[]): void {
  const i = idolOf(state, idolId);
  for (const id of ids) if (!owns(state, id)) throw new GameError('err.notOwned');
  // satu item per tipe (lip, eye, brow, cheek, special, dan aksesori kepala: Headwear, Eyewear, Hairpin)
  const byType = new Map<string, string>();
  for (const id of ids) {
    const m = makeup().find((x) => x.id === id);
    if (m) byType.set(m.type, id);
  }
  i.equipped_makeup_ids = [...byType.values()];
  i.appearance = { ...i.appearance, makeup: makeupLayers(i.equipped_makeup_ids) };
}

export function makeupLayers(ids: string[] = []): MakeupLayer[] {
  return ids
    .map((id) => makeup().find((x) => x.id === id))
    .filter((m): m is NonNullable<typeof m> => Boolean(m))
    .map((m) => ({ overlay: m.sprite.overlay, color: makeupColor(m.color_label) }));
}

/** Preset & "terapkan ke semua anggota" (SPEC §13.4, solusi K17). */
export function applyGroupOutfit(state: GameState, groupId: ID, outfitId: string): void {
  const g = state.groups[groupId];
  if (!g || g.agency_id !== state.player_agency_id) throw new GameError('err.notFound');
  if (!owns(state, outfitId)) throw new GameError('err.notOwned');
  const o = outfits().find((x) => x.id === outfitId);
  // grup campuran: outfit hanya dipasang pada anggota yang cocok dengan lininya
  const fit = g.member_ids.map((m) => state.idols[m]).filter((i) => i && (!o || outfitFits(o, i)));
  if (!fit.length) throw new GameError('err.outfitLine');
  for (const i of fit) {
    i!.equipped_outfit_id = outfitId;
    delete i!.custom_outfit;
  }
  g.preset_outfit_id = outfitId;
}

/** Sprite outfit idol; `slot` memilih outfit per situasi (latihan/panggung), jatuh ke outfit harian bila kosong. */
export function outfitSprite(i: Idol, slot?: StyleSlot) {
  const slotId = slot && slot !== 'daily' ? i.style_slots?.[slot] : null;
  if (i.custom_outfit && (!slotId || (slot === 'stage' && i.custom_stage))) return i.custom_outfit;
  const id = slotId ?? i.equipped_outfit_id;
  const o = id ? outfits().find((x) => x.id === id) : undefined;
  return o?.sprite ?? null;
}

/** Atur outfit per situasi. Slot harian = outfit utama yang dipakai di gedung. */
export function setStyleSlot(state: GameState, idolId: ID, slot: StyleSlot, outfitId: string | null): void {
  if (slot === 'daily') return equipOutfit(state, idolId, outfitId);
  const i = idolOf(state, idolId);
  if (outfitId && !owns(state, outfitId)) throw new GameError('err.notOwned');
  const o = outfitId ? outfits().find((x) => x.id === outfitId) : undefined;
  if (outfitId && !o) throw new GameError('err.notFound');
  if (o && !outfitFits(o, i)) throw new GameError('err.outfitLine');
  i.style_slots = { ...i.style_slots, [slot]: outfitId };
  if (slot === 'stage') i.custom_stage = false;
}
