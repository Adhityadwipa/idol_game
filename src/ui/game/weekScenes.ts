// Menyusun "rekap animasi" satu minggu dari state sebelum & sesudah advance_week.
import { calendar, SHOWS, type GameState, type Idol, type Offer, type ShowId, type WeekReport } from '@/engine';
import { studioCrowd } from '@/engine/fans';
import { members } from '@/engine/group';
import { SHOW_DAYS } from '@/engine/musicshow';
import { outfitSprite } from '@/engine/style';
import type { AnimationId } from '@/sprites/body/anchors';
import type { LightstickShape } from '@/sprites/assets';
import type { Backdrop, PerfMember } from '@/scenes/performance';

export interface WeekScene {
  id: string;
  backdrop: Backdrop;
  anim: AnimationId;
  members: PerfMember[];
  /** Kunci i18n + variabel judul adegan. */
  title: string;
  vars?: Record<string, string | number>;
  icon: string;
  day: number; // 1–7
  crowd?: number;
  lightstick?: { shape: LightstickShape; color: string };
  accent?: string;
  confetti?: boolean;
  lines?: string[];
  /** Adegan rangkuman: daftar pemenang music show per hari. */
  results?: { day: number; show: ShowId; group: string; title: string; mine: boolean }[];
}

const pm = (i: Idol, anim?: AnimationId): PerfMember => ({ id: i.id, app: i.appearance, outfit: outfitSprite(i), ...(anim ? { anim } : {}) });

const OFFER_SCENE: Record<Offer['kind'], { backdrop: Backdrop; anim: AnimationId; icon: string }> = {
  drama: { backdrop: 'drama', anim: 'idle', icon: 'film' },
  ost: { backdrop: 'studio', anim: 'sing', icon: 'music' },
  mc: { backdrop: 'tv_desk', anim: 'wave', icon: 'mic' },
  model: { backdrop: 'photo', anim: 'idle', icon: 'camera' },
  cf: { backdrop: 'photo', anim: 'wave', icon: 'camera' },
  musical: { backdrop: 'theater', anim: 'sing', icon: 'ticket' },
  variety: { backdrop: 'variety', anim: 'celebrate', icon: 'tv' },
  radio: { backdrop: 'radio', anim: 'sing', icon: 'radio' },
};

/** Adegan untuk tiap kegiatan promosi grup. */
const PROMO_SCENE: Record<string, { backdrop: Backdrop; anim: AnimationId; icon: string; day: number; max: number; crowd?: number }> = {
  busking: { backdrop: 'street', anim: 'sing', icon: 'music', day: 6, max: 6, crowd: 0.6 },
  live: { backdrop: 'sns', anim: 'wave', icon: 'camera', day: 7, max: 3 },
  challenge: { backdrop: 'sns', anim: 'dance-3', icon: 'dance-shoe', day: 1, max: 3 },
  radio: { backdrop: 'radio', anim: 'sing', icon: 'radio', day: 2, max: 4 },
  content: { backdrop: 'studio', anim: 'wave', icon: 'tv', day: 1, max: 6 },
  magazine: { backdrop: 'photo', anim: 'idle', icon: 'camera', day: 3, max: 4 },
  variety: { backdrop: 'variety', anim: 'celebrate', icon: 'tv', day: 1, max: 4 },
  fansign: { backdrop: 'fansign', anim: 'wave', icon: 'heart', day: 6, max: 6, crowd: 1 },
  festival: { backdrop: 'festival', anim: 'dance-4', icon: 'concert', day: 5, max: 9, crowd: 1.2 },
  fanmeeting: { backdrop: 'fanmeeting', anim: 'wave', icon: 'gift', day: 7, max: 9, crowd: 1 },
};

/** Maks 6 adegan; urut per hari agar terasa seperti jadwal Senin–Minggu. */
export function buildWeekScenes(before: GameState, after: GameState, report: WeekReport | null): WeekScene[] {
  const me = before.player_agency_id;
  const out: WeekScene[] = [];
  const idols = Object.values(after.idols).filter((i) => i.agency_id === me && (i.status === 'trainee' || i.status === 'active'));
  const busyIds = new Set<string>();

  // 1. pekerjaan individu yang sedang berjalan minggu ini
  for (const o of before.offers.filter((x) => x.active_until !== undefined)) {
    const i = after.idols[o.idol_id];
    if (!i || out.length >= 3) continue;
    const sc = OFFER_SCENE[o.kind];
    busyIds.add(i.id);
    out.push({ id: `offer-${o.id}`, backdrop: sc.backdrop, anim: sc.anim, members: [pm(i)], title: `wk.offer.${o.kind}`, vars: { name: i.stage_name }, icon: sc.icon, day: 1 + (out.length % 3), crowd: o.kind === 'musical' ? 0.7 : undefined });
  }

  // 2. promosi grup: variety / fansign
  for (const g of Object.values(before.groups).filter((x) => x.agency_id === me && x.status === 'active')) {
    const ms = members(after, g).slice(0, 6);
    if (!ms.length) continue;
    const kinds = before.group_promo[g.id] ?? [];
    const ls = { shape: g.lightstick, color: g.official_colors[0]! };
    for (const k of kinds) {
      const p = PROMO_SCENE[k];
      if (!p) continue;
      out.push({ id: `${k}-${g.id}`, backdrop: p.backdrop, anim: p.anim, members: ms.slice(0, p.max).map((m) => pm(m)), title: `wk.promo.${k}`, vars: { group: g.name }, icon: p.icon, day: p.day, crowd: p.crowd ? studioCrowd(g) * p.crowd : undefined, lightstick: ls, accent: g.official_colors[0], lines: g.member_ids });
    }
    // music show yang dihadiri: satu panggung (hari pertama yang dihadiri)
    const shows = (before.show_attendance[g.id] ?? []).filter((x) => SHOWS.includes(x)).sort((a, b) => SHOW_DAYS[a] - SHOW_DAYS[b]);
    const promoting = g.release_ids.some((rid) => {
      const r = before.releases[rid];
      return r && before.week - r.release_week >= 0 && before.week - r.release_week < 4;
    });
    if (shows.length && promoting) {
      const first = shows[0]!;
      out.push({ id: `ms-${g.id}`, backdrop: 'music_show', anim: 'dance-3', members: ms.map((m) => pm(m)), title: 'wk.show', vars: { show: first }, icon: 'mic', day: SHOW_DAYS[first], crowd: studioCrowd(g), lightstick: { shape: g.lightstick, color: g.official_colors[0]! }, accent: g.official_colors[0], lines: g.member_ids });
    }
    for (const m of ms) busyIds.add(m.id);
  }

  // 3. rilis baru minggu ini (set MV)
  for (const r of Object.values(after.releases).filter((x) => x.agency_id === me && x.release_week === before.week)) {
    const g = after.groups[r.group_id];
    if (!g) continue;
    out.push({ id: `rel-${r.id}`, backdrop: `mv:${r.concept}`, anim: 'dance-4', members: members(after, g).slice(0, 6).map((m) => pm(m)), title: 'wk.release', vars: { title: r.title }, icon: 'album', day: 1, accent: g.official_colors[0] });
  }

  // 4. konser yang digelar minggu ini
  for (const c of after.concerts.filter((x) => x.week === before.week && x.result && after.groups[x.group_id]?.agency_id === me)) {
    const g = after.groups[c.group_id]!;
    out.push({ id: `con-${c.id}`, backdrop: 'concert', anim: 'dance-4', members: members(after, g).map((m) => pm(m)), title: 'wk.concert', vars: { venue: c.venue }, icon: 'concert', day: 6, crowd: c.result!.attendance / c.result!.capacity, lightstick: { shape: g.lightstick, color: g.official_colors[0]! }, accent: g.official_colors[0], confetti: c.result!.attendance >= c.result!.capacity, lines: g.member_ids });
  }

  // 5. survival show (bila trainee pemain masih ikut)
  const sv = after.survival;
  if (sv && sv.year === calendar(before.week).year && (sv.episode ?? 0) > (before.survival?.year === sv.year ? before.survival.episode ?? 0 : 0)) {
    const mine = sv.contestants.filter((c) => c.agency_id === me).map((c) => after.idols[c.idol_id]).filter(Boolean) as Idol[];
    if (mine.length) {
      out.push({ id: 'surv', backdrop: 'survival', anim: 'dance-2', members: mine.slice(0, 5).map((m) => pm(m)), title: 'wk.survival', vars: { n: sv.episode ?? 0 }, icon: 'pyramid', day: 5, crowd: 0.6 });
      for (const m of mine) busyIds.add(m.id);
    }
  }

  // 6. latihan di agensi (sisa idol): vokal, dance, lainnya
  const free = idols.filter((i) => !busyIds.has(i.id) && i.condition.injury_weeks <= 0);
  const by = (pred: (i: Idol) => boolean) => free.filter(pred).slice(0, 6);
  const vocal = by((i) => i.activity === 'vocal' || i.activity === 'songwriting' || i.activity === 'producing');
  const dance = by((i) => i.activity === 'dance' || i.activity === 'stage' || i.activity === 'gym');
  const rap = by((i) => i.activity === 'rap');
  const rest = by((i) => i.activity === 'rest' || i.activity === 'counseling');
  const other = by((i) => !['vocal', 'songwriting', 'producing', 'dance', 'stage', 'gym', 'rap', 'rest', 'counseling'].includes(i.activity));
  if (vocal.length) out.push({ id: 'tr-vocal', backdrop: 'studio', anim: 'sing', members: vocal.map((i) => pm(i)), title: 'wk.vocal', icon: 'mic', day: 2 });
  if (dance.length) out.push({ id: 'tr-dance', backdrop: 'dance', anim: 'dance-2', members: dance.map((i) => pm(i)), title: 'wk.dance', icon: 'dance-shoe', day: 3 });
  if (rap.length) out.push({ id: 'tr-rap', backdrop: 'studio', anim: 'rap', members: rap.map((i) => pm(i)), title: 'wk.rap', icon: 'music', day: 4 });
  if (other.length) out.push({ id: 'tr-other', backdrop: 'tv_desk', anim: 'wave', members: other.map((i) => pm(i)), title: 'wk.other', icon: 'star', day: 4 });
  if (rest.length && out.length < 5) out.push({ id: 'tr-rest', backdrop: 'studio', anim: 'sit', members: rest.map((i) => pm(i)), title: 'wk.rest', icon: 'home', day: 7 });

  // urut hari, batasi 6 adegan (prioritas: kegiatan nyata dulu, latihan terakhir)
  const scenes = out.slice(0, 7).sort((a, b) => a.day - b.day);

  // 7. rangkuman pemenang music show minggu ini (selalu di akhir bila ada)
  const res = after.show_results.filter((r) => r.week === before.week).sort((a, b) => SHOW_DAYS[a.show] - SHOW_DAYS[b.show]);
  if (res.length) {
    const results = res.map((r) => {
      const rel = after.releases[r.winner_release];
      const g = rel ? after.groups[rel.group_id] : undefined;
      return { day: SHOW_DAYS[r.show], show: r.show, group: g?.name ?? '?', title: rel?.title ?? '?', mine: rel?.agency_id === me };
    });
    const top = res.find((r) => after.releases[r.winner_release]?.agency_id === me) ?? res[res.length - 1]!;
    const rel = after.releases[top.winner_release];
    const g = rel ? after.groups[rel.group_id] : undefined;
    if (g) {
      scenes.push({ id: 'results', backdrop: 'music_show', anim: 'celebrate', members: members(after, g).map((m) => pm(m)), title: 'wk.results', icon: 'trophy', day: 7, crowd: studioCrowd(g), lightstick: { shape: g.lightstick, color: g.official_colors[0]! }, accent: g.official_colors[0], confetti: true, results });
    }
  }
  void report;
  return scenes;
}

/** Durasi per adegan (dtk) agar total ±15 dtk. */
export function sceneSeconds(n: number): number {
  return n <= 1 ? 6 : Math.max(2.5, Math.min(5, 15 / n));
}
