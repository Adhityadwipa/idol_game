// Menyusun "rekap animasi" satu minggu dari state sebelum & sesudah advance_week.
import { calendar, SHOWS, type GameState, type Idol, type Offer, type ShowId, type WeekReport } from '@/engine';
import type { Tune } from '@/engine/craft';
import { survivalBrand } from '@/engine/stage';
import { idolTag } from '@/engine/idol';
import { studioCrowd } from '@/engine/fans';
import { members } from '@/engine/group';
import { promotedRelease, releasePerformers } from '@/engine/collab';
import { SHOW_DAYS } from '@/engine/musicshow';
import { brandById } from '@/engine/brands';
import { gigById } from '@/engine/gigs';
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
  venue?: string;
  /** Aransemen buatan pemain, terdengar selama adegan. */
  tune?: Tune;
  /** Tiga besar survival minggu ini. */
  top?: { id: string; name: string; points: number; rank: number }[];
  /** Adegan rangkuman: daftar pemenang music show per hari. */
  results?: { day: number; show: ShowId; group: string; title: string; mine: boolean }[];
}

const pm = (i: Idol, anim?: AnimationId): PerfMember => ({ id: i.id, app: i.appearance, outfit: outfitSprite(i, 'stage'), ...(anim ? { anim } : {}) });

const OFFER_SCENE: Record<Offer['kind'], { backdrop: Backdrop; anim: AnimationId; icon: string }> = {
  drama: { backdrop: 'drama', anim: 'idle', icon: 'film' },
  ost: { backdrop: 'studio', anim: 'sing', icon: 'music' },
  mc: { backdrop: 'tv_desk', anim: 'wave', icon: 'mic' },
  model: { backdrop: 'photo', anim: 'idle', icon: 'camera' },
  cf: { backdrop: 'photo', anim: 'wave', icon: 'camera' },
  musical: { backdrop: 'theater', anim: 'sing', icon: 'ticket' },
  variety: { backdrop: 'variety', anim: 'celebrate', icon: 'tv' },
  radio: { backdrop: 'radio', anim: 'sing', icon: 'radio' },
  movie: { backdrop: 'drama', anim: 'wave', icon: 'film' },
  web_drama: { backdrop: 'drama', anim: 'idle', icon: 'film' },
  dj: { backdrop: 'radio', anim: 'wave', icon: 'radio' },
  voice: { backdrop: 'studio', anim: 'sing', icon: 'mic' },
  magazine: { backdrop: 'photo', anim: 'idle', icon: 'camera' },
  reality: { backdrop: 'street', anim: 'celebrate', icon: 'tv' },
  fashion_week: { backdrop: 'photo', anim: 'walk', icon: 'outfit' },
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
    out.push({ id: `offer-${o.id}`, backdrop: sc.backdrop, anim: sc.anim, members: [pm(i)], title: `wk.offer.${o.kind}`, vars: { name: idolTag(after, i) }, icon: sc.icon, day: 1 + (out.length % 3), crowd: o.kind === 'musical' ? 0.7 : undefined });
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
      // lagu kolab: anggota grup partner ikut tampil di panggung
      const cur = promotedRelease(before, g);
      const stage = cur?.partner_group_ids?.length ? releasePerformers(after, cur, 8) : ms;
      out.push({ id: `ms-${g.id}`, backdrop: 'music_show', anim: 'dance-3', members: stage.map((m) => pm(m)), title: 'wk.show', tune: cur?.tune, vars: { show: first }, icon: 'mic', day: SHOW_DAYS[first], crowd: studioCrowd(g), lightstick: { shape: g.lightstick, color: g.official_colors[0]! }, accent: g.official_colors[0], lines: g.member_ids });
    }
    for (const m of ms) busyIds.add(m.id);
  }

  // 2b. kontrak brand ambassador baru: pemotretan kampanye
  for (const d of (after.brand_deals ?? []).filter((x) => x.start === before.week)) {
    const i = after.idols[d.idol_id];
    const b = brandById(d.brand_id);
    if (i && b) out.push({ id: `brand-${d.id}`, backdrop: 'photo', anim: 'wave', members: [pm(i)], title: 'wk.brand', vars: { name: idolTag(after, i), brand: b.name }, icon: 'crown', day: 4, accent: b.logo.bg });
  }

  // 2c. kerja berbayar (grup & solo) yang dijadwalkan minggu ini
  for (const kind of ['group', 'solo'] as const)
    for (const [id, list] of Object.entries(before.gig_plan?.[kind] ?? {}))
      for (const gid of list) {
        const gig = gigById(gid);
        if (!gig) continue;
        const ms = kind === 'group' ? (after.groups[id] ? members(after, after.groups[id]!).slice(0, 6) : []) : after.idols[id] ? [after.idols[id]!] : [];
        if (!ms.length) continue;
        const name = kind === 'group' ? after.groups[id]!.name : idolTag(after, after.idols[id]!);
        out.push({ id: `gig-${kind}-${id}-${gid}`, backdrop: gig.backdrop as Backdrop, anim: gig.anim as AnimationId, members: ms.map((m) => pm(m)), title: `gig.${gid}`, vars: { name }, icon: gig.icon, day: 1 + ((gid.length + id.length) % 7), crowd: ['festival', 'fansign', 'fanmeeting', 'street'].includes(gig.backdrop) ? 0.7 : undefined });
      }

  // 3. rilis baru minggu ini (set MV)
  for (const r of Object.values(after.releases).filter((x) => x.agency_id === me && x.release_week === before.week)) {
    const g = after.groups[r.group_id];
    if (!g) continue;
    out.push({ id: `rel-${r.id}`, backdrop: `mv:${r.concept}`, anim: 'dance-4', members: releasePerformers(after, r, 8).map((m) => pm(m)), title: 'wk.release', tune: r.tune, vars: { title: r.title }, icon: 'album', day: 1, accent: g.official_colors[0] });
  }

  // 4. konser yang digelar minggu ini
  for (const c of after.concerts.filter((x) => x.week === before.week && x.result && after.groups[x.group_id]?.agency_id === me)) {
    const g = after.groups[c.group_id]!;
    // tur agensi/konser label: wakil tiap grup ikut di panggung
    const cast = c.group_ids ? c.group_ids.flatMap((id) => (after.groups[id] ? members(after, after.groups[id]!).slice(0, 4) : [])).slice(0, 12) : members(after, g);
    out.push({ id: `con-${c.id}`, backdrop: 'concert', anim: 'dance-4', members: cast.map((m) => pm(m)), title: 'wk.concert', tune: g.release_ids.map((x) => after.releases[x]?.tune).filter(Boolean).at(-1), vars: { venue: c.venue }, venue: c.venue, icon: 'concert', day: 6, crowd: c.result!.attendance / c.result!.capacity, lightstick: { shape: g.lightstick, color: g.official_colors[0]! }, accent: g.official_colors[0], confetti: c.result!.attendance >= c.result!.capacity, lines: g.member_ids });
  }

  // 5. survival show (bila trainee pemain masih ikut)
  const sv = after.survival;
  if (sv && sv.year === calendar(before.week).year && (sv.episode ?? 0) > (before.survival?.year === sv.year ? before.survival.episode ?? 0 : 0)) {
    const mine = sv.contestants.filter((c) => c.agency_id === me).map((c) => after.idols[c.idol_id]).filter(Boolean) as Idol[];
    if (mine.length) {
      out.push({ id: 'surv', backdrop: 'survival', anim: 'dance-2', members: mine.slice(0, 5).map((m) => pm(m)), title: 'wk.survival', vars: { n: sv.episode ?? 0, show: survivalBrand(sv.year).name }, icon: 'pyramid', day: 5, crowd: 0.6, accent: survivalBrand(sv.year).color,
        top: [...sv.contestants].filter((c) => c.eliminated_round === null).sort((a, b) => a.rank - b.rank).slice(0, 3).map((c) => ({ id: c.idol_id, name: after.idols[c.idol_id]?.stage_name ?? '?', points: c.points ?? c.votes ?? 0, rank: c.rank })) });
      for (const m of mine) busyIds.add(m.id);
    }
  }

  // latihan & istirahat tidak masuk rekap: sudah dianimasikan di ruang latihan gedung (dengan bar)
  void idols;
  void busyIds;

  // urut hari, batasi 6 adegan (prioritas: kegiatan nyata dulu, latihan terakhir)
  const scenes = out.slice(0, 7).sort((a, b) => a.day - b.day);

  // 7. rangkuman pemenang music show minggu ini (selalu di akhir bila ada)
  const res = after.show_results.filter((r) => r.week === before.week).sort((a, b) => SHOW_DAYS[a.show] - SHOW_DAYS[b.show]);
  // rangkuman #1 hanya bila grup pemain memang dijadwalkan tampil di music show minggu ini
  const attended = Object.entries(before.show_attendance).some(([gid, shows]) => before.groups[gid]?.agency_id === me && shows.length > 0 && res.some((r) => shows.includes(r.show)));
  if (res.length && attended) {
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
