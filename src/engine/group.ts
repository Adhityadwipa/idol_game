// Grup, posisi, relasi & chemistry (SPEC §6.5, §7).
import { avg, clamp } from './core';
import type { GameState, Group, ID, Idol, Position } from './types';

export const relKey = (a: ID, b: ID) => (a < b ? `${a}|${b}` : `${b}|${a}`);

export function relation(g: Group, a: ID, b: ID): number {
  return g.relations[relKey(a, b)] ?? 0;
}
export function changeRelation(g: Group, a: ID, b: ID, d: number): void {
  const k = relKey(a, b);
  g.relations[k] = clamp((g.relations[k] ?? 0) + d, -100, 100);
}

/** Chemistry grup = rata-rata relasi → bonus performa −8..+8. */
export function chemistry(state: GameState, g: Group): number {
  const m = g.member_ids;
  const vals: number[] = [];
  for (let i = 0; i < m.length; i++) for (let j = i + 1; j < m.length; j++) vals.push(relation(g, m[i]!, m[j]!));
  let bonus = vals.length ? avg(vals) / 12.5 : 2;
  const members = m.map((id) => state.idols[id]).filter(Boolean) as Idol[];
  if (members.some((i) => i.traits.includes('moodmaker'))) bonus += 1.25;
  return clamp(bonus, -8, 8);
}

/** Tipe grup dari gender anggota: girl group, boy group, atau campuran. */
export function groupType(state: GameState, g: Group): 'girl' | 'boy' | 'coed' {
  const gs = new Set(g.member_ids.map((id) => state.idols[id]?.gender).filter(Boolean));
  return gs.size > 1 ? 'coed' : gs.has('male') ? 'boy' : 'girl';
}

export function members(state: GameState, g: Group): Idol[] {
  return g.member_ids.map((id) => state.idols[id]).filter((i): i is Idol => Boolean(i));
}

/** Posisi otomatis berdasarkan stat; pemain bisa mengubahnya. */
export function autoPositions(state: GameState, g: Group): void {
  const ms = members(state, g);
  const pos: Record<ID, Position[]> = Object.fromEntries(ms.map((m) => [m.id, [] as Position[]]));
  if (!ms.length) return;
  const by = (f: (i: Idol) => number) => [...ms].sort((a, b) => f(b) - f(a));
  const give = (i: Idol | undefined, p: Position) => i && pos[i.id]!.push(p);
  give(by((i) => i.stats.charisma + (i.traits.includes('natural_leader') ? 30 : 0) + i.age)[0], 'leader');
  const v = by((i) => i.stats.vocal);
  give(v[0], 'main_vocal');
  if (ms.length >= 3) give(v[1], 'lead_vocal');
  const d = by((i) => i.stats.dance);
  give(d[0], 'main_dancer');
  if (ms.length >= 4) give(d[1], 'lead_dancer');
  const r = by((i) => i.stats.rap);
  if (r[0] && r[0].stats.rap >= 25) give(r[0], 'main_rapper');
  give(by((i) => i.stats.visual)[0], 'visual');
  give(by((i) => i.stats.charisma + i.stats.visual + i.personal_fame / 1000)[0], 'center');
  give(by((i) => -i.age)[0], 'maknae');
  for (const m of ms) if (!pos[m.id]!.length) pos[m.id]!.push(m.stats.vocal >= m.stats.rap ? 'sub_vocal' : 'sub_rapper');
  g.positions = pos;
  for (const m of ms) m.positions = pos[m.id]!;
}

/** Pembagian line default dari posisi (total 100%). */
export function defaultLines(state: GameState, g: Group): Record<ID, number> {
  const ms = members(state, g);
  const weight = (i: Idol) => {
    const p = g.positions[i.id] ?? [];
    let w = 1;
    if (p.includes('main_vocal')) w += 1.2;
    if (p.includes('lead_vocal')) w += 0.6;
    if (p.includes('main_rapper')) w += 0.7;
    if (p.includes('center')) w += 0.5;
    return w;
  };
  const tot = ms.reduce((s, i) => s + weight(i), 0) || 1;
  const out: Record<ID, number> = {};
  let acc = 0;
  ms.forEach((i, k) => {
    const v = k === ms.length - 1 ? 100 - acc : Math.round((weight(i) / tot) * 100);
    out[i.id] = v;
    acc += v;
  });
  return out;
}

/** Selisih line terbesar (persen). */
export function lineGap(lines: Record<ID, number>): number {
  const v = Object.values(lines);
  return v.length > 1 ? Math.max(...v) - Math.min(...v) : 0;
}
