// Brand ambassador: brand fiktif menawarkan kontrak ke idol pemain berdasarkan daya tarik idol.
import { brands } from '@/data/catalog';
import { GRADE_MULT, recordWork } from './works';
import type { Brand } from '@/data/schemas';
import { addLog, addMoney, clamp, rngFor, uid } from './core';
import { groupFans, idolTag } from './idol';
import { GameError } from './recruit';
import type { GameState, ID, Idol, WeekReport } from './types';

export interface BrandOffer { id: ID; brand_id: string; idol_id: ID; weeks: number; fee_week: number; expires: number; options?: { weeks: number; fee_week: number }[]; created?: number }
export interface BrandDeal { id: ID; brand_id: string; idol_id: ID; start: number; end: number; fee_week: number }
export interface BrandHistory { brand_id: string; start: number; end: number; status: 'active' | 'done' | 'terminated' }

export const brandById = (id: string): Brand | undefined => brands().find((b) => b.id === id);

/** Daya tarik komersial idol untuk brand: terutama popularitas (fame pribadi + fans grup),
 *  dikalikan sedikit oleh visual/fashion dan reputasi. Trainee & idol tanpa fans hampir tidak dilirik. */
export function appeal(state: GameState, i: Idol): number {
  const g = i.group_ids.map((id) => state.groups[id]).find(Boolean);
  const pop = i.personal_fame + (g ? groupFans(g) * 0.2 : 0);
  const look = 1 + (i.stats.visual + i.stats.fashion) / 400;
  const rep = 0.6 + clamp(i.public_reputation, 0, 100) / 125;
  return Math.round(pop * look * rep);
}

function activeDeals(state: GameState): BrandDeal[] {
  return state.brand_deals ?? [];
}

export function canSign(state: GameState, i: Idol, b: Brand): boolean {
  const deals = activeDeals(state);
  // satu kategori per idol (eksklusif), satu brand hanya satu idol dari agensimu
  return !deals.some((d) => (d.idol_id === i.id && brandById(d.brand_id)?.category === b.category) || d.brand_id === b.id);
}

/** Tawaran mingguan: maks 1 tawaran baru per minggu. */
export function rollBrandOffers(state: GameState, report: WeekReport): void {
  const rng = rngFor(state, state.week, 'brands');
  state.brand_offers = (state.brand_offers ?? []).filter((o) => o.expires > state.week);
  if (state.brand_offers.length >= 3) return;
  // hanya idol debut; peluang tawaran naik seiring popularitas idol paling populer
  const idols = Object.values(state.idols).filter((i) => i.agency_id === state.player_agency_id && i.status === 'active');
  const best = Math.max(0, ...idols.map((i) => appeal(state, i)));
  // sangat jarang untuk idol yang belum populer, makin sering seiring popularitas
  if (!rng.chance(clamp(0.01 + 0.34 * Math.min(1, best / 800_000) ** 0.8, 0.01, 0.35))) return;
  const options: { i: Idol; b: Brand; w: number }[] = [];
  for (const i of idols) {
    const ap = appeal(state, i);
    for (const b of brands())
      if (ap >= b.min_appeal && canSign(state, i, b) && !state.brand_offers.some((o) => o.brand_id === b.id))
        options.push({ i, b, w: b.tier * b.tier * (ap / b.min_appeal) });
  }
  if (!options.length) return;
  let roll = rng.range(0, options.reduce((s, o) => s + o.w, 0));
  const pick = options.find((o) => (roll -= o.w) <= 0) ?? options[0]!;
  const bonus = Math.min(2, appeal(state, pick.i) / pick.b.min_appeal);
  const fee = Math.round((pick.b.fee_week * (0.85 + bonus * 0.15)) / 100_000) * 100_000;
  const r100 = (v: number) => Math.round(v / 100_000) * 100_000;
  // tiga pilihan durasi: pendek (bayaran per minggu lebih tinggi), standar, panjang (per minggu lebih rendah, total lebih besar)
  const lengths = [
    { weeks: Math.max(4, Math.round(pick.b.weeks / 2)), fee_week: r100(fee * 1.2) },
    { weeks: pick.b.weeks, fee_week: fee },
    { weeks: pick.b.weeks * 2, fee_week: r100(fee * 0.85) },
  ];
  const offer: BrandOffer = { id: uid(state, 'bo'), brand_id: pick.b.id, idol_id: pick.i.id, weeks: pick.b.weeks, fee_week: fee, expires: state.week + 3, options: lengths, created: state.week };
  state.brand_offers.push(offer);
  report.lines.push({ key: 'rep.brandOffer', vars: { name: idolTag(state, pick.i), brand: pick.b.name } });
}

export function acceptBrand(state: GameState, offerId: ID, option = 1): void {
  const o = (state.brand_offers ?? []).find((x) => x.id === offerId);
  if (!o) throw new GameError('err.notFound');
  const i = state.idols[o.idol_id];
  const b = brandById(o.brand_id);
  if (!i || !b || i.agency_id !== state.player_agency_id) throw new GameError('err.invalid');
  if (!canSign(state, i, b)) throw new GameError('err.brandConflict');
  state.brand_offers = state.brand_offers!.filter((x) => x !== o);
  const opt = o.options?.[option] ?? { weeks: o.weeks, fee_week: o.fee_week };
  const deal: BrandDeal = { id: uid(state, 'bd'), brand_id: b.id, idol_id: i.id, start: state.week, end: state.week + opt.weeks, fee_week: opt.fee_week };
  (state.brand_deals ??= []).push(deal);
  (i.brand_history ??= []).push({ brand_id: b.id, start: deal.start, end: deal.end, status: 'active' });
  i.personal_fame += 2000 * b.tier;
  addLog(state, 'log.brandSigned', { name: idolTag(state, i), brand: b.name });
}

export function declineBrand(state: GameState, offerId: ID): void {
  state.brand_offers = (state.brand_offers ?? []).filter((x) => x.id !== offerId);
}

function closeHistory(i: Idol | undefined, d: BrandDeal, status: BrandHistory['status'], week: number) {
  const h = i?.brand_history?.find((x) => x.brand_id === d.brand_id && x.start === d.start);
  if (h) {
    h.status = status;
    h.end = week;
  }
}

/** Pembayaran mingguan, efek paparan, kontrak selesai / diputus brand karena reputasi buruk. */
export function runBrands(state: GameState, report: WeekReport): void {
  const keep: BrandDeal[] = [];
  for (const d of activeDeals(state)) {
    const i = state.idols[d.idol_id];
    const b = brandById(d.brand_id);
    if (!i || !b || i.agency_id !== state.player_agency_id || i.status === 'left') {
      closeHistory(i, d, 'terminated', state.week);
      continue;
    }
    if (i.public_reputation < -25) {
      closeHistory(i, d, 'terminated', state.week);
      report.lines.push({ key: 'rep.brandDropped', vars: { name: idolTag(state, i), brand: b.name } });
      continue;
    }
    addMoney(state, state.player_agency_id, d.fee_week, 'endorsement');
    i.personal_fame += 150 * b.tier;
    i.stats.fashion = Math.min(i.potential.fashion, i.stats.fashion + 0.08 * b.tier);
    const g = i.group_ids.map((id) => state.groups[id]).find(Boolean);
    if (g) g.buzz = clamp(g.buzz + 0.3 * b.tier, 0, 100);
    if (state.week - d.start === 4 || state.week >= d.end) {
      const w = recordWork(state, report, { kind: b.category, idols: [i], stat: b.category === 'street' || b.category === 'luxury' || b.category === 'bag' || b.category === 'shoes' ? 'fashion' : 'visual', fee: d.fee_week * (state.week >= d.end ? d.end - d.start : 4), brand: { id: b.id, name: b.name, tier: b.tier }, brandPhase: state.week >= d.end ? 'final' : 'launch' });
      if (w) i.personal_fame += Math.round(1500 * b.tier * (GRADE_MULT[w.grade] - 0.6));
    }
    if (state.week >= d.end) {
      closeHistory(i, d, 'done', d.end);
      report.lines.push({ key: 'rep.brandDone', vars: { name: idolTag(state, i), brand: b.name } });
      continue;
    }
    keep.push(d);
  }
  state.brand_deals = keep;
}
