// Brand reputasi bulanan (artikel awal bulan): peringkat grup & individu (idol + selebritas fiktif).
import { npcNames } from '@/data/catalog';
import { calendar, clamp, rngFor } from './core';
import { groupType } from './group';
import type { GameState, ID } from './types';

export type CelebKind = 'actor' | 'singer' | 'mc' | 'model' | 'comedian';
export interface Celeb { id: ID; name: string; gender: 'female' | 'male'; kind: CelebKind; fame: number }
export interface RepGroup { id: ID; line: 'girl' | 'boy' | 'coed'; pts: number; prev: number | null }
export interface RepPerson { id: ID; kind: 'idol' | CelebKind; gender: 'female' | 'male'; pts: number; prev: number | null; name?: string }
export interface BrandRep { week: number; year: number; month: number; groups: RepGroup[]; people: RepPerson[] }

const KINDS: CelebKind[] = ['actor', 'actor', 'actor', 'singer', 'singer', 'mc', 'model', 'comedian'];

/** Selebritas fiktif non-idol (aktor, penyanyi solo, MC, model, komedian), dibuat sekali per save. */
export function ensureCelebs(state: GameState): Celeb[] {
  if (state.celebs?.length) return state.celebs;
  const rng = rngFor(state, 0, 'celebs');
  const n = npcNames();
  const used = new Set<string>();
  const out: Celeb[] = [];
  for (let k = 0; out.length < 36 && k < 400; k++) {
    const gender = k % 2 === 0 ? 'female' : 'male';
    const given = rng.pick((gender === 'female' ? n.given_names_ko_f : n.given_names_ko_m) ?? n.given_names_ko);
    const name = `${rng.pick(n.family_names)} ${given}`;
    if (used.has(name)) continue;
    used.add(name);
    out.push({ id: `c${out.length}`, name, gender, kind: rng.pick(KINDS), fame: Math.round(rng.range(0.2, 1) ** 2 * 6_000_000) });
  }
  state.celebs = out;
  return out;
}

/** Hitung brand reputasi bulan ini (dipanggil di minggu pertama tiap bulan). */
export function computeBrandRep(state: GameState): BrandRep {
  const { year, month } = calendar(state.week);
  const rng = rngFor(state, state.week, 'brandrep');
  const prev = state.brand_rep;
  const prevG = new Map(prev?.groups.map((g, i) => [g.id, i + 1]));
  const prevP = new Map(prev?.people.map((p, i) => [p.id, i + 1]));
  const chartPts = new Map<ID, number>();
  for (const e of state.charts.melodyon?.entries ?? []) {
    const r = state.releases[e.release_id];
    if (r) chartPts.set(r.group_id, (chartPts.get(r.group_id) ?? 0) + (101 - e.rank) * 9000);
  }
  const groups: RepGroup[] = Object.values(state.groups)
    .filter((g) => g.status === 'active' && g.member_ids.length > 1)
    .map((g) => {
      const recent = g.last_release_week !== null && state.week - g.last_release_week <= 8 ? 1.25 : 1;
      const pts = (g.fans.general * 0.03 + g.fans.casual * 0.9 + g.fans.core * 2.2 + g.buzz * Math.min(25_000, (g.fans.core + g.fans.casual) * 0.04) + (chartPts.get(g.id) ?? 0) + g.trophies * 4000) * recent * rng.range(0.9, 1.1);
      return { id: g.id, line: groupType(state, g), pts: Math.round(pts), prev: prevG.get(g.id) ?? null };
    })
    .sort((a, b) => b.pts - a.pts)
    .slice(0, 40);
  const gp = new Map(groups.map((g) => [g.id, g.pts]));
  const idols: RepPerson[] = Object.values(state.idols)
    .filter((i) => i.status === 'active' && i.agency_id)
    .map((i) => {
      const gpts = Math.max(0, ...i.group_ids.map((id) => gp.get(id) ?? 0));
      const pts = (i.personal_fame * 18 + gpts * 0.22 + i.stats.visual * 2500 + i.stats.variety * 800) * rng.range(0.88, 1.12);
      return { id: i.id, kind: 'idol' as const, gender: i.gender, pts: Math.round(pts), prev: prevP.get(i.id) ?? null };
    });
  const celebs: RepPerson[] = ensureCelebs(state).map((c) => {
    c.fame = Math.round(clamp(c.fame * rng.range(0.85, 1.18), 150_000, 9_000_000));
    return { id: c.id, kind: c.kind, gender: c.gender, name: c.name, pts: c.fame, prev: prevP.get(c.id) ?? null };
  });
  // daftar campuran: 40 idol teratas + 20 selebritas teratas (aktor, MC, dll.), diurutkan bersama
  const top = (xs: RepPerson[], n: number) => [...xs].sort((a, b) => b.pts - a.pts).slice(0, n);
  const people = [...top(idols, 40), ...top(celebs, 20)].sort((a, b) => b.pts - a.pts);
  const rep: BrandRep = { week: state.week, year, month, groups, people };
  state.brand_rep = rep;
  return rep;
}
