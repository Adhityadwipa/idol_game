// Simpan racikan atelier. Hanya tampilan: nilai kostum tetap dihitung dari outfit toko yang dipakai.
import { z } from 'zod';
import { makeup } from '@/data/catalog';
import { OutfitSpriteSchema } from '@/data/schemas';
import { ATELIER, BACK_ADDONS, FINISHES, FLAVORS, flavorOf, HEAD_ADDONS, SEXY, STICK } from '@/sprites/atelier';
import type { OutfitSprite } from '@/data/schemas';
import type { Appearance } from '@/sprites/character';
import { EYE_COLORS, EYE_SHAPE_IDS, SKIN_TONES } from '@/sprites/body/head';
import { ACCESSORY_IDS } from '@/sprites/clothing/accessories';
import { BOTTOM_IDS } from '@/sprites/clothing/bottoms';
import { SHOE_IDS } from '@/sprites/clothing/shoes';
import { TOP_IDS } from '@/sprites/clothing/tops';
import { HAIR_COLOR_RE } from '@/sprites/color';
import { HAIR_STYLE_IDS } from '@/sprites/hair';
import { avg, balance } from './core';
import { members } from './group';
import { hairFits } from './idol';
import { GameError } from './recruit';
import { outfitSprite } from './style';
import type { Concept, GameState, Group, ID, Idol } from './types';

const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/);
const oneOf = (ids: readonly string[]) => z.string().refine((v) => ids.includes(v));
const addon = (ids: readonly string[]) => z.object({ id: oneOf(ids), color: hex }).nullable();

export const LookSchema = z.object({
  skin: z.number().int().min(0).max(SKIN_TONES.length - 1),
  eyeShape: oneOf(EYE_SHAPE_IDS),
  eyeColor: z.number().int().min(0).max(EYE_COLORS.length - 1),
  hairStyle: oneOf(HAIR_STYLE_IDS),
  hairColor: z.string().regex(HAIR_COLOR_RE),
  makeup: z.array(z.object({ overlay: oneOf([...Object.values(ATELIER.makeup).flat(), ...makeup().map((m) => m.sprite.overlay)]), color: hex })).max(10),
  head: addon(HEAD_ADDONS),
  back: addon(BACK_ADDONS),
  outfit: OutfitSpriteSchema.extend({
    top: oneOf(TOP_IDS), bottom: oneOf(BOTTOM_IDS), shoes: oneOf(SHOE_IDS), accessory: oneOf(['none', ...ACCESSORY_IDS]),
    material: z.string().max(24), motif: z.string().max(24), extra: z.array(oneOf(ACCESSORY_IDS)).max(4).optional(),
  }).nullable(),
});
export type Look = z.infer<typeof LookSchema>;

export const StickSchema = z.object({
  emblem: oneOf(STICK.emblem), dome: oneOf(STICK.dome), grip: oneOf(STICK.grip), motif: oneOf(STICK.motif), deco: oneOf(STICK.deco), fx: oneOf(STICK.fx), finish: z.enum(FINISHES),
});

/** Aksesori kepala dari toko; tersimpan bersama riasan tetapi bukan riasan Atelier. */
export const shopAccessories = (layers: Look['makeup']): Look['makeup'] => layers.filter((m) => !Object.values(ATELIER.makeup).flat().includes(m.overlay));
/** `outfit: null` = kostum tidak diubah. */
export function saveLook(state: GameState, idolId: ID, look: Look): void {
  const i = state.idols[idolId];
  if (!i || i.agency_id !== state.player_agency_id) throw new GameError('err.notFound');
  if (look.hairStyle !== i.appearance.hairStyle && !hairFits(look.hairStyle, i.appearance.feminine)) throw new GameError('err.outfitLine');
  // aksesori kepala dibeli di toko: Atelier hanya boleh meneruskan yang sudah dipakai
  if (shopAccessories(look.makeup).some((m) => !i.appearance.makeup?.some((x) => x.overlay === m.overlay))) throw new GameError('err.notOwned');
  // gaya Sexy hanya untuk member dewasa; potongan yang sudah dipakai dari toko tidak dipersoalkan
  const worn = outfitPieces(outfitSprite(i, 'stage'));
  if (!isAdult(i) && outfitPieces(look.outfit).some((x) => flavorOf(x) === SEXY && !worn.includes(x))) throw new GameError('err.atelier.age');
  const { head, back, outfit, ...face } = look;
  i.appearance = { ...i.appearance, ...face, headAddon: head ?? undefined, backAddon: back ?? undefined };
  if (outfit) {
    i.custom_outfit = outfit;
    i.custom_stage = true;
  }
}

// ---------- Poin gaya & konsep visual produksi ----------
export const isAdult = (i: Pick<Idol, 'age'>): boolean => i.age >= 18;
export const outfitPieces = (o: OutfitSprite | null): string[] => (o ? [o.top, o.bottom, o.shoes, o.accessory, ...(o.extra ?? []), o.motif] : []);
/** Poin [cool, cute, pure, sexy]: satu per potongan yang dipakai. Sexy tidak dihitung untuk member di bawah 18 tahun. */
export function stylePoints(app: Appearance, o: OutfitSprite | null, adult: boolean): number[] {
  const pts = FLAVORS.map(() => 0);
  for (const x of [app.hairStyle, app.headAddon?.id, app.backAddon?.id, ...outfitPieces(o)]) {
    const f = x ? flavorOf(x) : null;
    if (f !== null && (adult || f !== SEXY)) pts[f]!++;
  }
  return pts;
}
/** 0 = paling cocok dengan konsep lagu, 1 = cocok, 2 = kurang cocok. */
export function lookFit(concept: Concept, style: number): number {
  const k = (ATELIER.concepts as Record<Concept, number[]>)[concept].indexOf(style);
  return k < 0 ? 2 : k;
}
export const canLook = (state: GameState, g: Group, style: number): boolean => style !== SEXY || members(state, g).every(isAdult);
/** Kostum yang dipakai member dalam produksi: pilihan toko, atau racikan/kostum panggungnya sendiri. */
export const productionLook = (i: Idol, spriteById: (id: string) => OutfitSprite | null, outfitId?: string): OutfitSprite | null => (outfitId ? spriteById(outfitId) : i.custom_outfit ?? outfitSprite(i, 'stage'));
/** Tambahan nilai visual rilisan dari konsep visual `style`. */
export function lookBonus(state: GameState, g: Group, concept: Concept, style: number, looks: (i: Idol) => OutfitSprite | null): number {
  const c = balance.comeback.look;
  const filled = avg(members(state, g).map((i) => Math.min(1, stylePoints(i.appearance, looks(i), isAdult(i))[style]! / c.need)));
  return Math.round(filled * c.max * c.fit[lookFit(concept, style)]! - c.base);
}
export const bestLook = (state: GameState, g: Group, concept: Concept, looks: (i: Idol) => OutfitSprite | null): number =>
  [0, 1, 2, 3].filter((k) => canLook(state, g, k)).sort((a, b) => lookBonus(state, g, concept, b, looks) - lookBonus(state, g, concept, a, looks) || lookFit(concept, a) - lookFit(concept, b))[0]!;
