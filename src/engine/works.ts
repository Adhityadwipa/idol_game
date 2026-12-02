// Hasil kegiatan: berapa eksemplar majalah terjual, rating drama, penonton film, penjualan produk brand, dll.
// Dicatat di profil idol/grup dan ditampilkan sebagai pop-up pemberitahuan.
import { brands, workTitles } from '@/data/catalog';
import { clamp, rngFor, uid } from './core';
import { groupFans } from './idol';
import type { GameState, ID, Idol, StatKey, WeekReport, WorkGrade, WorkMetric, WorkResult } from './types';

type Spec = { metric: WorkMetric; base: number; title: 'magazine' | 'drama' | 'movie' | 'musical' | 'variety' | 'radio' | 'brand' | 'ost' | 'none'; metric2?: WorkMetric; base2?: number };

/** Kegiatan yang punya angka hasil. Kunci = kind tawaran individu atau id job promosi. */
export const WORK_SPECS: Record<string, Spec> = {
  // tawaran individu
  magazine: { metric: 'copies', base: 4000, title: 'magazine' },
  drama: { metric: 'rating', base: 0, title: 'drama', metric2: 'views', base2: 120_000 },
  web_drama: { metric: 'views', base: 80_000, title: 'drama' },
  movie: { metric: 'audience', base: 80_000, title: 'movie' },
  musical: { metric: 'audience', base: 2500, title: 'musical' },
  voice: { metric: 'views', base: 50_000, title: 'movie' },
  ost: { metric: 'streams', base: 150_000, title: 'ost' },
  mc: { metric: 'rating', base: 0, title: 'variety' },
  variety: { metric: 'rating', base: 0, title: 'variety' },
  reality: { metric: 'rating', base: 0, title: 'variety', metric2: 'views', base2: 60_000 },
  radio: { metric: 'listeners', base: 20_000, title: 'radio' },
  dj: { metric: 'listeners', base: 30_000, title: 'radio' },
  model: { metric: 'impressions', base: 100_000, title: 'brand' },
  fashion_week: { metric: 'impressions', base: 150_000, title: 'brand' },
  cf: { metric: 'views', base: 90_000, title: 'brand' },
  // job promosi (gig)
  magazine_spread: { metric: 'copies', base: 3500, title: 'magazine' },
  catalog_model: { metric: 'impressions', base: 60_000, title: 'brand' },
  sns_endorse: { metric: 'impressions', base: 80_000, title: 'brand' },
  tv_cf: { metric: 'views', base: 90_000, title: 'brand' },
  jingle: { metric: 'streams', base: 60_000, title: 'brand' },
  live_stream: { metric: 'views', base: 30_000, title: 'none' },
  youtube_collab: { metric: 'views', base: 50_000, title: 'none' },
  voice_acting: { metric: 'views', base: 50_000, title: 'movie' },
  talk_show: { metric: 'rating', base: 0, title: 'variety' },
  quiz_show: { metric: 'rating', base: 0, title: 'variety' },
  radio_cameo: { metric: 'listeners', base: 15_000, title: 'radio' },
};

export const GRADE_MULT: Record<WorkGrade, number> = { flop: 0.6, normal: 1, good: 1.3, hit: 1.8 };

const popFactor = (pop: number) => 1 + Math.log10(1 + pop / 2000);

function popularity(state: GameState, idols: Idol[], groupId?: ID): number {
  const g = groupId ? state.groups[groupId] : idols[0]?.group_ids.map((x) => state.groups[x]).find(Boolean);
  const fame = idols.length ? idols.reduce((s, i) => s + i.personal_fame, 0) / idols.length : 0;
  return fame + (g ? groupFans(g) * (groupId ? 0.6 : 0.3) : 0);
}

function gradeOf(q: number): WorkGrade {
  return q >= 0.72 ? 'hit' : q >= 0.52 ? 'good' : q >= 0.3 ? 'normal' : 'flop';
}

function makeTitle(state: GameState, kind: Spec['title'], seed: string, brandName?: string): string {
  const w = workTitles();
  const rng = rngFor(state, state.week, `wtitle|${seed}`);
  const pk = (k: string) => rng.pick(w[k] ?? ['-']);
  switch (kind) {
    case 'magazine': return pk('magazines');
    case 'drama': return `${pk('drama_a')} ${pk('drama_b')}`;
    case 'movie': return pk('movie');
    case 'musical': return pk('musical');
    case 'variety': return pk('variety');
    case 'radio': return pk('radio');
    case 'ost': return `OST “${pk('drama_a')} ${pk('drama_b')}”`;
    case 'brand': return brandName ?? rng.pick(brands()).name;
    default: return '';
  }
}

/** Hitung & catat hasil kegiatan. Mengembalikan null bila kegiatan tidak punya angka hasil. */
export function recordWork(
  state: GameState,
  report: WeekReport | null,
  o: { kind: string; idols: Idol[]; group_id?: ID; stat: StatKey; fee: number; brand?: { id: string; name: string; tier: number }; brandPhase?: 'launch' | 'final' },
): WorkResult | null {
  const isBrand = !!o.brand && !!o.brandPhase;
  const spec: Spec | undefined = isBrand ? { metric: 'sales', base: 3000 * o.brand!.tier, title: 'brand' } : WORK_SPECS[o.kind];
  if (!spec || !o.idols.length) return null;
  const key = `${o.kind}|${o.group_id ?? o.idols.map((i) => i.id).join(',')}|${o.brandPhase ?? ''}`;
  const rng = rngFor(state, state.week, `work|${key}`);
  const stat = o.idols.reduce((s, i) => s + i.stats[o.stat], 0) / o.idols.length;
  const mood = o.idols.reduce((s, i) => s + i.condition.mood, 0) / o.idols.length;
  const q = clamp((stat / 100) * 0.55 + rng() * 0.45 + (mood - 50) / 500, 0, 1);
  const grade = gradeOf(q);
  const pf = popFactor(popularity(state, o.idols, o.group_id));
  const scale = (base: number) => Math.round(base * pf ** 2.2 * (0.35 + q * 1.3) * rng.range(0.9, 1.1));
  const value = spec.metric === 'rating' ? Math.round(clamp(0.8 + q * 9 + (pf - 1) * 2.2, 0.5, 32) * 10) / 10 : scale(spec.base);
  const res: WorkResult = {
    id: uid(state, 'wr'),
    week: state.week,
    kind: isBrand ? `brand_${o.brandPhase}` : o.kind,
    title: makeTitle(state, spec.title, key, o.brand?.name),
    idol_ids: o.idols.map((i) => i.id),
    group_id: o.group_id,
    brand_id: o.brand?.id,
    metric: spec.metric,
    value: isBrand && o.brandPhase === 'final' ? value * 6 : value,
    grade,
    fee: o.fee,
  };
  if (spec.metric2 && spec.base2) { res.metric2 = spec.metric2; res.value2 = scale(spec.base2); }
  if (isBrand) { res.metric2 = 'lift'; res.value2 = Math.round(4 + q * 40 + (pf - 1) * 6); }
  state.work_results = [res, ...(state.work_results ?? [])].slice(0, 300);
  state.work_popups = [...(state.work_popups ?? []), res.id].slice(-12);
  report?.lines.push({ key: 'rep.workResult', vars: { name: o.group_id ? (state.groups[o.group_id]?.name ?? '') : o.idols.map((i) => i.stage_name).join(', '), title: res.title || res.kind, grade } });
  return res;
}

export function dismissWorkResults(state: GameState): void {
  state.work_popups = [];
}

/** Riwayat hasil kegiatan untuk satu idol (termasuk kegiatan grupnya bila ia ikut tampil). */
export function idolWorks(state: GameState, idolId: ID): WorkResult[] {
  return (state.work_results ?? []).filter((r) => r.idol_ids.includes(idolId));
}

/** Riwayat hasil kegiatan grup: kegiatan grup + kegiatan perorangan anggotanya. */
export function groupWorks(state: GameState, groupId: ID): WorkResult[] {
  const g = state.groups[groupId];
  if (!g) return [];
  return (state.work_results ?? []).filter((r) => r.group_id === groupId || (!r.group_id && r.idol_ids.some((id) => g.member_ids.includes(id))));
}
