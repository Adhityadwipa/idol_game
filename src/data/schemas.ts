import { z } from 'zod';
import { HAIR_COLOR_RE } from '@/sprites/color';

const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/);

export const ConceptSchema = z.enum([
  'Girl Crush', 'Boy Crush', 'Fantasy', 'Fresh', 'Trot', 'Elegant', 'Classic', 'Retro', 'Cute',
  'Rock', 'Sporty', 'Pure', 'Dark', 'Y2K', 'Hip-hop',
]);
export const UsageSchema = z.enum([
  'Concert', 'Fansign', 'Stage', 'Seasonal', 'Photoshoot', 'Variety', 'Music Video', 'Award Ceremony',
  'Airport Fashion', 'Practice',
]);
export const RaritySchema = z.enum(['Common', 'Rare', 'Epic', 'Legendary']);

export const OutfitSpriteSchema = z.object({
  top: z.string(),
  bottom: z.string(),
  shoes: z.string(),
  accessory: z.string(),
  primary: hex,
  secondary: hex,
  material: z.string(),
  motif: z.string(),
  motif_render: z.enum(['trim', 'pattern']),
  /** Aksesori tambahan & warnanya (racikan atelier). */
  extra: z.array(z.string()).max(4).optional(),
  acc_color: hex.optional(),
});

export const OutfitSchema = z.object({
  id: z.string(),
  name: z.string(),
  concept: ConceptSchema,
  usage: UsageSchema,
  season: z.string().nullable(),
  palette: z.object({ name: z.string(), hex: z.array(hex).min(1) }),
  material: z.string(),
  motif: z.string(),
  silhouette: z.enum(['feminine', 'masculine', 'unisex']),
  pieces: z.object({ top: z.string(), bottom: z.string(), shoes: z.string(), accessory: z.string() }),
  rarity: RaritySchema,
  price: z.number().int().nonnegative(),
  unlock: z.string(),
  bonus: z.object({ concept_points: z.number(), look_points: z.number() }),
  sprite: OutfitSpriteSchema,
});

export const HairSchema = z.object({
  id: z.string(),
  style: z.string(),
  color: z.object({ name: z.string(), hex: z.string() }),
  rarity: RaritySchema,
  price: z.number().int().nonnegative(),
  look_points: z.number(),
  sprite: z.object({ style: z.string(), color: z.string().regex(HAIR_COLOR_RE) }),
});

export const MakeupSchema = z.object({
  id: z.string(),
  type: z.string(),
  style: z.string(),
  color_label: z.string(),
  price: z.number().int().nonnegative(),
  sprite: z.object({ overlay: z.string(), color_label: z.string() }),
});

export const NpcNamesSchema = z.object({
  agency_name_parts: z.object({ prefix: z.array(z.string()), suffix: z.array(z.string()) }),
  group_names: z.array(z.string()),
  fandom_suffix: z.array(z.string()),
  given_names_ko: z.array(z.string()),
  given_names_intl: z.array(z.string()),
  given_names_ko_f: z.array(z.string()).optional(),
  given_names_ko_m: z.array(z.string()).optional(),
  given_names_intl_f: z.array(z.string()).optional(),
  given_names_intl_m: z.array(z.string()).optional(),
  family_names: z.array(z.string()),
});

export const SpriteIndexSchema = z.object({
  body: z.object({ frame: z.tuple([z.number(), z.number()]), skin_tones: z.number(), eye_shapes: z.number(), heights: z.number() }),
  tops: z.array(z.string()),
  bottoms: z.array(z.string()),
  shoes: z.array(z.string()),
  accessories: z.array(z.string()),
  hair_styles: z.array(z.string()),
  makeup_overlays: z.array(z.string()),
  motifs_pattern: z.array(z.string()),
  motifs_trim: z.array(z.string()),
  materials: z.array(z.string()),
  animations: z.array(z.string()),
  emotes: z.array(z.string()),
});

export type Concept = z.infer<typeof ConceptSchema>;
export type Usage = z.infer<typeof UsageSchema>;
export type Rarity = z.infer<typeof RaritySchema>;
export type Outfit = z.infer<typeof OutfitSchema>;
export type OutfitSprite = z.infer<typeof OutfitSpriteSchema>;
export type Hair = z.infer<typeof HairSchema>;
export type Makeup = z.infer<typeof MakeupSchema>;
export type NpcNames = z.infer<typeof NpcNamesSchema>;
export type SpriteIndex = z.infer<typeof SpriteIndexSchema>;

export const BrandCategorySchema = z.enum(['jewelry', 'luxury', 'street', 'cosmetics', 'skincare', 'perfume', 'magazine', 'watch', 'sports', 'drink', 'tech', 'car', 'airline', 'food', 'coffee', 'game', 'finance', 'eyewear', 'bag', 'shoes', 'haircare', 'telecom', 'streaming', 'travel']);
export const BrandSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: BrandCategorySchema,
  tier: z.number().int().min(1).max(3),
  min_appeal: z.number(),
  fee_week: z.number(),
  weeks: z.number().int(),
  logo: z.object({ shape: z.enum(['diamond', 'star', 'heart', 'monogram', 'shield', 'circle', 'bolt', 'wing', 'leaf', 'drop', 'crown', 'wordmark', 'wave', 'ring', 'moon', 'hexagon', 'triangle', 'square', 'cloud', 'cup', 'bag']), bg: z.string(), fg: z.string(), mono: z.string().max(3) }),
});
export type Brand = z.infer<typeof BrandSchema>;
export type BrandCategory = z.infer<typeof BrandCategorySchema>;

export const GigSchema = z.object({
  id: z.string(),
  mode: z.enum(['group', 'solo', 'both']),
  icon: z.string(),
  backdrop: z.string(),
  anim: z.string(),
  stat: z.string(),
  base_fee: z.number(),
  min_pop: z.number(),
  stamina: z.number(),
  level: z.number().int(),
  fans: z.number(),
});
export type Gig = z.infer<typeof GigSchema>;

/** Pil latihan instan di toko: menambah poin skill langsung (dibatasi potensi & 2 pil/idol/minggu). */
export const PillSchema = z.object({
  id: z.string(),
  stats: z.record(z.string(), z.number()),
  price: z.number(),
  tier: z.number().int().min(1).max(3),
  color: z.string(),
});
export type Pill = z.infer<typeof PillSchema>;

/** Kejadian chart: lagu tiba-tiba naik/masuk chart (atau jatuh) karena sebuah peristiwa. */
export const ChartEventSchema = z.object({
  id: z.string(),
  sign: z.union([z.literal(1), z.literal(-1)]),
  mult: z.tuple([z.number(), z.number()]),
  weeks: z.tuple([z.number().int(), z.number().int()]),
  weight: z.number(),
  revive: z.boolean(),
  icon: z.string(),
});
export type ChartEventDef = z.infer<typeof ChartEventSchema>;

/** Barang merchandise grup: harga jual, biaya produksi, daya tarik, porsi pembeli dari fans inti. */
export const MerchSchema = z.object({ id: z.string(), price: z.number(), cost: z.number(), appeal: z.number(), icon: z.string(), core: z.number() });
export type MerchItem = z.infer<typeof MerchSchema>;

/** Kosakata & pola judul lagu/album (dirangkai acak deterministik). */
export const TitleWordsSchema = z.object({
  adj: z.array(z.string()), noun: z.array(z.string()), single: z.array(z.string()), ko: z.array(z.string()),
  verb: z.array(z.string()), place: z.array(z.string()), song_patterns: z.array(z.string()), album_patterns: z.array(z.string()),
});
export type TitleWords = z.infer<typeof TitleWordsSchema>;

/** Jenis kolaborasi (data/collabs.json). */
export const CollabDefSchema = z.object({
  id: z.string(), weeks: z.number().int().min(1), cost: z.number(), unlock: z.string(), buzz: z.number(), fans: z.number(),
  song: z.boolean(), solo: z.boolean(), overseas: z.boolean(), backdrop: z.string(), anim: z.string(), icon: z.string(),
});
export type CollabDef = z.infer<typeof CollabDefSchema>;

/** Artis luar negeri fiktif untuk kolaborasi global (data/overseas_artists.json). */
export const OverseasArtistSchema = z.object({
  id: z.string(), name: z.string(), market: z.enum(['JP', 'CN', 'SEA', 'US', 'EU']), kind: z.enum(['solo', 'group']),
  gender: z.enum(['female', 'male']), genre: z.string(), fans: z.number(),
});
export type OverseasArtist = z.infer<typeof OverseasArtistSchema>;

/** Keinginan idol (data/idol_wishes.json): pop-up "aku ingin…" — terima atau tolak. */
export const IdolWishSchema = z.object({
  id: z.string(), icon: z.string(), cost: z.number(), stats: z.record(z.string(), z.number()), mood: z.number(), stress: z.number(), stamina: z.number(),
  fame: z.number(), buzz: z.number(), decline_mood: z.number(), weight: z.number(), prefer: z.string().nullable(), status: z.enum(['any', 'active', 'trainee']),
  special: z.enum(['demo']).nullable(),
});
export type IdolWishDef = z.infer<typeof IdolWishSchema>;

/** Pilihan perayaan ulang tahun idol / anniversary debut grup (data/fan_celebrations.json). */
export const FanCelebrationSchema = z.object({
  id: z.string(), kind: z.enum(['birthday', 'anniversary', 'fan_event']), icon: z.string(), cost: z.number(), fame: z.number(), loyalty: z.number(),
  mood: z.number(), buzz: z.number(), fans: z.number(), backdrop: z.string(), anim: z.string(),
});
export type FanCelebration = z.infer<typeof FanCelebrationSchema>;
/** Event yang diadakan fans sendiri (efek dasar langsung terjadi; agensi bisa menanggapi). */
export const FanEventSchema = z.object({ id: z.string(), trigger: z.enum(['birthday', 'anniversary', 'random']), icon: z.string(), fame: z.number(), buzz: z.number(), fans: z.number() });
export type FanEventDef = z.infer<typeof FanEventSchema>;

/** Efek pilihan kejadian: fans = fraksi total fans grup (negatif = kehilangan fans). */
const StoryFx = z.object({
  fans: z.number().optional(), money: z.number().optional(), buzz: z.number().optional(), loyalty: z.number().optional(), fan_mood: z.number().optional(),
  mood: z.number().optional(), stress: z.number().optional(), fame: z.number().optional(), reputation: z.number().optional(),
});
export const StoryEventSchema = z.object({
  id: z.string(), scope: z.enum(['group', 'idol']), need: z.enum(['active', 'promoting']), weight: z.number(),
  choices: z.array(StoryFx.extend({ id: z.string(), risk: z.number().optional(), ok: StoryFx.optional(), fail: StoryFx.optional() })),
});
export type StoryEventDef = z.infer<typeof StoryEventSchema>;
export type StoryFxT = z.infer<typeof StoryFx>;
