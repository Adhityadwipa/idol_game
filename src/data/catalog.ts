// Katalog konten dari /data. Divalidasi dengan Zod saat pertama kali dipakai.
import { z } from 'zod';
import { FACILITIES, STAT_KEYS } from '@/engine/types';
import outfitsRaw from '@data/outfits.json';
import hairRaw from '@data/hair.json';
import makeupRaw from '@data/makeup.json';
import npcNamesRaw from '@data/npc_names.json';
import spriteIndexRaw from '@data/sprite_templates_index.json';
import brandsRaw from '@data/brands.json';
import gigsRaw from '@data/gigs.json';
import pillsRaw from '@data/pills.json';
import chartEventsRaw from '@data/chart_events.json';
import merchRaw from '@data/merch.json';
import workTitlesRaw from '@data/work_titles.json';
import staffRaw from '@data/production_staff.json';
import managersRaw from '@data/managers.json';
import newsRaw from '@data/news.json';
import hubRaw from '@data/hub.json';
import titlesRaw from '@data/titles.json';
import collabsRaw from '@data/collabs.json';
import overseasRaw from '@data/overseas_artists.json';
import wishesRaw from '@data/idol_wishes.json';
import celebRaw from '@data/fan_celebrations.json';
import fanEventRaw from '@data/fan_events.json';
import storyRaw from '@data/story_events.json';
import jpRaw from '@data/jp_artists.json';
import cnRaw from '@data/cn_names.json';
import comboRaw from '@data/combo_fit.json';
import { StoryEventSchema, type StoryEventDef } from './schemas';
import { CollabDefSchema, FanCelebrationSchema, FanEventSchema, type FanCelebration, type FanEventDef, IdolWishSchema, OverseasArtistSchema, type CollabDef, type IdolWishDef, type OverseasArtist } from './schemas';
import {
  BrandSchema, ChartEventSchema, MerchSchema, TitleWordsSchema, GigSchema, HairSchema, MakeupSchema, NpcNamesSchema, OutfitSchema, PillSchema, SpriteIndexSchema,
  type Brand, type ChartEventDef, type MerchItem, type TitleWords, type Gig, type Pill, type Hair, type Makeup, type NpcNames, type Outfit, type SpriteIndex,
} from './schemas';

function lazy<T>(fn: () => T): () => T {
  let v: T | undefined;
  return () => (v ??= fn());
}

export const outfits = lazy((): Outfit[] => z.array(OutfitSchema).parse(outfitsRaw));
export const hair = lazy((): Hair[] => z.array(HairSchema).parse(hairRaw));
export const makeup = lazy((): Makeup[] => z.array(MakeupSchema).parse(makeupRaw));
export const npcNames = lazy((): NpcNames => NpcNamesSchema.parse(npcNamesRaw));
export const spriteIndex = lazy((): SpriteIndex => SpriteIndexSchema.parse(spriteIndexRaw));
export const brands = lazy((): Brand[] => z.array(BrandSchema).parse(brandsRaw));
export const gigs = lazy((): Gig[] => z.array(GigSchema).parse(gigsRaw));
export const pills = lazy((): Pill[] => z.array(PillSchema).parse(pillsRaw));
export const chartEventDefs = lazy((): ChartEventDef[] => z.array(ChartEventSchema).parse(chartEventsRaw));
export const merchItems = lazy((): MerchItem[] => z.array(MerchSchema).parse(merchRaw));
export const titleWords = lazy((): TitleWords => TitleWordsSchema.parse(titlesRaw));
export const collabDefs = lazy((): CollabDef[] => z.array(CollabDefSchema).parse(collabsRaw));
export const overseasArtists = lazy((): OverseasArtist[] => z.array(OverseasArtistSchema).parse(overseasRaw));
export const idolWishDefs = lazy((): IdolWishDef[] => z.array(IdolWishSchema).parse(wishesRaw));
export const fanEventDefs = lazy((): FanEventDef[] => z.array(FanEventSchema).parse(fanEventRaw));
export const fanCelebrations = lazy((): FanCelebration[] => z.array(FanCelebrationSchema).parse(celebRaw));
export const storyEvents = lazy((): StoryEventDef[] => z.array(StoryEventSchema).parse(storyRaw));
/** Artis Jepang fiktif (idol & solo) yang aktif merilis lagu di pasar Jepang. */
export const cnNames = lazy(() => z.object({ agencies: z.array(z.string()), groups: z.array(z.string()) }).parse(cnRaw));
export const jpArtists = lazy((): OverseasArtist[] => z.array(OverseasArtistSchema).parse(jpRaw));
/** Perpaduan konsep × genre (data/combo_fit.json). */
export const comboFitTable = lazy(() => z.record(z.string(), z.object({ great: z.array(z.string()), good: z.array(z.string()), poor: z.array(z.string()), bad: z.array(z.string()) })).parse(comboRaw));
/** Nama fiktif majalah, drama, film, musikal, acara (data/work_titles.json). */
export const workTitles = lazy(() => z.record(z.string(), z.array(z.string())).parse(workTitlesRaw));
const StaffSchema = z.object({ id: z.string(), name: z.string(), tier: z.number(), pop: z.number(), quality: z.number(), fee: z.number(), styles: z.array(z.string()) });
/** Sutradara MV, koreografer & set MV fiktif (data/production_staff.json). */
export const productionStaff = lazy(() => z.object({
  directors: z.array(StaffSchema),
  choreographers: z.array(StaffSchema),
  sets: z.array(z.object({ id: z.string(), cost: z.number(), bonus: z.number(), fits: z.array(z.string()), backdrop: z.string() })),
}).parse(staffRaw));

/** Isi menu Dunia Idol (data/hub.json): siaran langsung, chat, surat fans, simbol MV, olahraga, kafe, karier alumni. */
const stat = z.enum(STAT_KEYS);
export const hubData = lazy(() => z.object({
  live: z.array(z.object({ id: z.string(), answers: z.array(z.object({ score: z.number(), mood: z.number().optional(), buzz: z.number().optional(), stress: z.number().optional(), leak: z.boolean().optional(), stat: stat.optional() })).length(3) })),
  chats: z.array(z.object({ id: z.string(), who: z.array(z.number()), when: z.enum(['tired', 'happy', 'sad']).optional(), replies: z.array(z.object({ mood: z.number().optional(), loyalty: z.number().optional(), stress: z.number().optional(), rel: z.number().optional(), money: z.number().optional() })).length(3) })),
  fan_replies: z.array(z.object({ id: z.string(), bond: z.number(), cost: z.number() })),
  symbols: z.array(z.object({ id: z.string(), story: z.string() })),
  sports: z.array(z.object({ id: z.string(), stats: z.array(stat) })),
  menu: z.array(z.object({ id: z.string(), tag: z.string(), color: z.string(), top: z.string() })),
  musicals: z.array(z.string()),
  energy: z.record(z.string(), z.number()),
  box: z.array(z.object({ id: z.string(), cost: z.number(), pull: z.number(), again: z.number().optional() })),
  box_colors: z.array(z.string()),
  patterns: z.array(z.object({ id: z.string(), fits: z.array(z.string()) })),
  era_symbols: z.array(z.string()),
  nicks: z.array(z.string()),
  house: z.object({ rooms: z.array(z.enum(FACILITIES)), leaks: z.array(z.string()), props: z.array(z.string()) }),
  asks: z.array(z.object({ id: z.string(), best: z.number(), ok: z.number() })),
  wall: z.array(z.string()),
  foods: z.record(z.string(), z.array(z.string())),
  bets: z.array(z.object({ id: z.string(), stat: stat.optional() })),
  flavors: z.array(z.object({ id: z.string(), color: z.string(), weird: z.boolean().optional() })),
  calls: z.array(z.object({ id: z.string(), good: z.array(z.number()) })),
  careers: z.array(z.object({ id: z.enum(['trainer', 'actor', 'producer', 'mc', 'ceo']), stats: z.array(stat) })),
}).parse(hubRaw));
/** Jenis berita & gosip kanal berita (teks di i18n `art.*`). */
export const newsDefs = lazy(() => z.array(z.object({
  id: z.string(), cat: z.enum(['release', 'chart', 'industry', 'gossip']), tone: z.enum(['good', 'neutral', 'bad']), titles: z.number().int().min(1), art: z.string(), anim: z.string(),
  gossip: z.object({ scope: z.enum(['idol', 'group', 'pair']), weight: z.number(), truth: z.number() }).optional(),
})).parse(newsRaw));
/** Manajer artis fiktif yang bisa ditugaskan ke grup (data/managers.json). */
export const managerDefs = lazy(() => z.array(z.object({
  id: z.string(), name: z.string(), gender: z.enum(['female', 'male']), skill: z.number().int().min(1).max(3), salary: z.number(), min_level: z.number(), styles: z.array(z.string()),
})).parse(managersRaw));
