// Grup, posisi, relasi & chemistry (SPEC §6.5, §7).
import { avg, clamp } from './core';
import { INSTRUMENTS, type GameState, type Group, type ID, type Idol, type Position } from './types';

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

/** Posisi yang hanya boleh dipegang satu anggota per grup. */
export const UNIQUE_POSITIONS: Position[] = ['leader', 'main_vocal', 'main_dancer', 'main_rapper', 'center', 'face', 'maknae'];

/** Kecocokan idol untuk sebuah posisi (0–100) dari stat yang relevan. */
export function positionFit(state: GameState, g: Group, i: Idol, p: Position): number {
  const s = i.stats;
  switch (p) {
    case 'main_vocal':
    case 'lead_vocal':
    case 'sub_vocal':
      return s.vocal;
    case 'main_dancer':
    case 'lead_dancer':
      return (s.dance * 3 + s.stage) / 4;
    case 'main_rapper':
    case 'lead_rapper':
    case 'sub_rapper':
      return s.rap;
    case 'visual':
      return s.visual;
    case 'center':
      return (s.charisma + s.visual + s.stage) / 3;
    case 'face':
      return (s.visual + s.variety + s.charisma) / 3;
    case 'leader':
      return Math.min(100, s.charisma * 0.7 + (i.traits.includes('natural_leader') ? 30 : 0) + Math.min(10, i.age - 15));
    case 'maknae': {
      const ages = members(state, g).map((m) => m.age);
      return i.age <= Math.min(...ages) ? 100 : 20;
    }
  }
}

/** Rata-rata kecocokan posisi utama (−: posisi salah orang). Dipakai skor comeback. */
export function positionHarmony(state: GameState, g: Group): { avg: number; worst?: { idol: ID; pos: Position; fit: number; best: ID } } {
  const ms = members(state, g);
  const key: Position[] = ['main_vocal', 'main_dancer', 'main_rapper', 'center', 'leader'];
  let sum = 0;
  let n = 0;
  let worst: { idol: ID; pos: Position; fit: number; best: ID } | undefined;
  for (const p of key) {
    const holder = ms.find((m) => (g.positions[m.id] ?? []).includes(p));
    if (!holder) continue;
    const fit = positionFit(state, g, holder, p);
    const best = [...ms].sort((a, b) => positionFit(state, g, b, p) - positionFit(state, g, a, p))[0]!;
    const rel = fit - positionFit(state, g, best, p); // 0 = pilihan terbaik
    sum += rel;
    n++;
    if (rel < -12 && (!worst || rel < worst.fit)) worst = { idol: holder.id, pos: p, fit: rel, best: best.id };
  }
  return { avg: n ? sum / n : 0, worst };
}

/** Skill gerak panggung: dance untuk idol group, instrumen terbaik untuk band. */
export function moveSkill(g: Group | undefined, m: Idol): number {
  return g?.style === 'band' ? Math.max(...INSTRUMENTS.map((k) => m.stats[k] ?? 0)) : m.stats.dance;
}
