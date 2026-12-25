// Manajer artis: mengurus grup sehari-hari (latihan, tahap produksi, job kecil). Keputusan besar diajukan sebagai proposal.
import { managerDefs } from '@/data/catalog';
import { bestLook } from './atelier';
import { availableThemes, comboFit, costMult, decideStage, lookOf, demoOptions, formatAllowed, gapOk, marketAllowed, ourCreators, choreographerById, randomTitle, stageDecided, startProduction, takenTitles, themeFit, type StageDecision } from './comeback';
import { acceptBrand } from './brands';
import { acceptCollabOffer } from './collab';
import { concertAllowed, concertForecast, planConcert, VENUES, venuesIn } from './stage';
import { addLog, avg, balance, clamp, player, rngFor, uid } from './core';
import { MAIN_PROMOS, PROMO_UNLOCK, type PromoKind } from './fandom';
import { playerGroups } from './focus';
import { acceptPromoOffer } from './gigs';
import { defaultLines, members, moveSkill } from './group';
import { isAvailable } from './idol';
import { hasUnlock } from './levels';
import { topTrends, trendMatch } from './market';
import { availableShows } from './musicshow';
import { GameError } from './recruit';
import { CONCEPTS, MARKETS, type Concept, type GameState, type Group, type ID, type ManagerBudget, type ManagerProposal, type Market, type Production, type ReleaseFormat, type ReleaseMarket, type WeekReport } from './types';

const cfg = () => balance.manager;
export const managerById = (id?: string) => (id ? managerDefs().find((m) => m.id === id) : undefined);
export const managerLoad = (state: GameState, id: string): number => playerGroups(state).filter((g) => g.manager_id === id).length;

/** Gaji bulanan manajer yang sedang memegang minimal satu grup. */
export function managerSalaries(state: GameState): number {
  return [...new Set(playerGroups(state).map((g) => g.manager_id))].reduce((s, id) => s + (managerById(id)?.salary ?? 0), 0);
}

/** Kembalikan tawaran kolab/brand dari proposal ke daftar tawaran biasa. */
function returnOffer(state: GameState, p: ManagerProposal): void {
  if (p.kind === 'collab') (state.collab_offers ??= []).push(p.offer);
  if (p.kind === 'brand') (state.brand_offers ??= []).push(p.offer);
}

export function assignManager(state: GameState, groupId: ID, managerId: string | null): void {
  const g = playerGroups(state).find((x) => x.id === groupId);
  if (!g) throw new GameError('err.notFound');
  if (!managerId) {
    // tawaran yang dititipkan manajer kembali ke pemain
    for (const p of state.manager_proposals ?? []) if (p.group_id === groupId) returnOffer(state, p);
    delete g.manager_id;
    delete g.manager_plan;
    state.manager_proposals = (state.manager_proposals ?? []).filter((p) => p.group_id !== groupId);
    return;
  }
  const m = managerById(managerId);
  if (!m) throw new GameError('err.notFound');
  if (player(state).level < m.min_level) throw new GameError('err.mgr.level', { n: m.min_level });
  if (g.manager_id !== m.id && managerLoad(state, m.id) >= cfg().max_groups) throw new GameError('err.mgr.full', { n: cfg().max_groups });
  g.manager_id = m.id;
  // manajer baru mengenal grup dulu; tidak langsung mengajukan apa pun
  g.manager_wait = { next: state.week + cfg().quiet_weeks };
  addLog(state, 'log.mgr.assign', { name: m.name, group: g.name });
}

/** Perkiraan biaya maksimal produksi per tingkat anggaran. */
export function proposalCost(format: ReleaseFormat, budget: ManagerBudget): number {
  const b = cfg().budgets[budget];
  const c = balance.comeback;
  const versions = format === 'digital_single' ? 1 : b.versions;
  return b.demo + Math.round((c.recording_cost + c.choreo_cost[b.choreo - 1]! + c.styling_cost[b.style]!) * costMult(format)) + (versions - 1) * 2_000_000 + c.mv_cost[b.mv - 1]! +
    b.pre.reduce((s, k) => s + (c.prerelease_cost as Record<string, number>)[k]!, 0);
}

const stamina = (state: GameState, g: Group) => avg(members(state, g).filter(isAvailable).map((m) => m.condition.stamina));
const trendMarket = (m: ReleaseMarket): Market => (m === 'GLOBAL' ? 'US' : m);

function comebackIdea(state: GameState, g: Group, idea: number): Omit<Extract<ManagerProposal, { kind: 'comeback' }>, 'id' | 'created' | 'expires'> | null {
  const m = managerById(g.manager_id)!;
  const rng = rngFor(state, state.week, `mgr|${g.id}|${idea}`);
  const last = g.release_ids.map((r) => state.releases[r]).sort((a, b) => (b?.release_week ?? 0) - (a?.release_week ?? 0))[0]?.format;
  const order: ReleaseFormat[] = g.release_ids.length >= 2 && last !== 'full' ? ['full', 'mini', 'single', 'digital_single'] : ['mini', 'single', 'digital_single'];
  const options = order.filter((f) => formatAllowed(state, g, f) && gapOk(state, g, f) && proposalCost(f, 'save') <= player(state).money * 0.5);
  if (!options.length) return null;
  const want = g.fans.focus === 'JP' || g.fans.focus === 'GLOBAL' ? g.fans.focus : 'KR';
  const market: ReleaseMarket = marketAllowed(state, g, want) ? 'KR' : want;
  const top = topTrends(state, trendMarket(market)).concepts;
  // manajer berpengalaman membaca tren lebih tajam; pemula lebih banyak menebak
  const score = (c: Concept) => (top.includes(c) ? (3 - top.indexOf(c)) * m.skill * 2 : 0) + (c === g.identity_concept ? 7 : 0) + (m.styles.includes(c) ? 3 : 0);
  const noise = 10 - m.skill * 2;
  const ranked = CONCEPTS.map((c) => ({ c, v: score(c) + rng.range(0, noise) })).sort((a, b) => b.v - a.v);
  const concept = ranked[(idea - 1) % ranked.length]!.c;
  const themes = availableThemes(state).map((x) => ({ x, v: themeFit(concept, x) + rng.range(0, 0.9) })).sort((a, b) => b.v - a.v);
  const format = options[(idea - 1) % options.length]!;
  return {
    kind: 'comeback', group_id: g.id, idea, format, market, concept, theme: themes[0]!.x,
    title: randomTitle(rng, { album: format === 'mini' || format === 'full', taken: takenTitles(state) }),
    reason: g.status === 'predebut' ? 'debut' : top.includes(concept) ? 'trend' : 'identity',
  };
}

function promoIdea(state: GameState, g: Group, idea: number, reason: 'release' | 'idle'): Omit<Extract<ManagerProposal, { kind: 'promo' }>, 'id' | 'created' | 'expires'> | null {
  const m = managerById(g.manager_id)!;
  const rng = rngFor(state, state.week, `mgr-promo|${g.id}|${idea}`);
  const kinds = rng.shuffle(MAIN_PROMOS.filter((k) => hasUnlock(state, PROMO_UNLOCK[k]))).slice(0, reason === 'idle' ? m.skill : m.skill + 1);
  const shows = reason === 'release' ? rng.shuffle(availableShows(state)).slice(0, m.skill + 1) : [];
  if (!kinds.length && !shows.length) return null;
  return { kind: 'promo', group_id: g.id, idea, kinds, shows, weeks: balance.comeback.promo_weeks, reason };
}

/** Konser paling menguntungkan yang sanggup diisi grup ini; `idea` ke-n = pilihan terbaik ke-n. */
function concertIdea(state: GameState, g: Group, idea: number): Omit<Extract<ManagerProposal, { kind: 'concert' }>, 'id' | 'created' | 'expires'> | null {
  if (!hasUnlock(state, 'concert')) return null;
  const skill = managerById(g.manager_id)!.skill;
  const mults = [1, 0.8, 1.2, 0.7, 1.4].slice(0, skill * 2 - 1); // manajer ahli lebih jeli memasang harga tiket
  const options = MARKETS.flatMap((market) => venuesIn(market).map((venue) => ({ market, venue })))
    .filter((x) => !concertAllowed(state, g.id, x.venue) && VENUES[x.venue].cost <= player(state).money * 0.4)
    .map((x) => mults.map((m) => ({ ...x, f: concertForecast(state, g.id, x.venue, x.market, m)! })).sort((a, b) => b.f.profit - a.f.profit)[0]!)
    .filter((x) => x.f.profit > 0 && x.f.fill >= 0.4)
    .sort((a, b) => b.f.profit - a.f.profit);
  const pick = options[(idea - 1) % Math.max(1, options.length)];
  return pick ? { kind: 'concert', group_id: g.id, idea, venue: pick.venue, market: pick.market, price: pick.f.price, reason: 'stage' } : null;
}

/** Tawaran kolab & brand untuk grup yang diurus manajer menjadi proposal: tinggal setujui/tolak. */
function takeOffers(state: GameState, g: Group): void {
  const add = (p: Record<string, unknown>, expires: number) => (state.manager_proposals ??= []).push({ ...p, id: uid(state, 'mp'), group_id: g.id, created: state.week, expires } as ManagerProposal);
  for (const o of (state.collab_offers ?? []).filter((x) => x.my_group === g.id)) add({ kind: 'collab', offer: o, idea: cfg().max_ideas, reason: 'collab' }, o.expires);
  state.collab_offers = (state.collab_offers ?? []).filter((x) => x.my_group !== g.id);
  const mine = (id: ID) => g.member_ids.includes(id);
  // default: kontrak terpanjang (total bayaran terbesar)
  for (const o of (state.brand_offers ?? []).filter((x) => mine(x.idol_id))) add({ kind: 'brand', offer: o, option: Math.max(0, (o.options?.length ?? 1) - 1), idea: 1, reason: 'brand' }, o.expires);
  state.brand_offers = (state.brand_offers ?? []).filter((x) => !mine(x.idol_id));
}

/** Ajukan proposal bila waktunya (maks. satu yang menunggu per grup). */
function propose(state: GameState, g: Group): void {
  if ((state.manager_proposals ?? []).some((p) => p.group_id === g.id && p.kind !== 'collab' && p.kind !== 'brand')) return;
  if (g.status !== 'active' && g.status !== 'predebut') return;
  const wait = g.manager_wait ?? {};
  const since = g.last_release_week === null ? Infinity : state.week - g.last_release_week;
  // lagu kolab tidak menunda comeback grup sendiri
  const own = Math.max(-Infinity, ...g.release_ids.map((id) => state.releases[id]).map((r) => (r && !r.partner_group_ids?.length ? r.release_week : -Infinity)));
  const planned = !!g.manager_plan && g.manager_plan.until > state.week;
  const busy = Object.values(state.productions).some((p) => p.group_id === g.id && p.stage < 8);
  const promoFree = g.status === 'active' && !planned && state.week >= (wait.promo ?? 0);
  let idea: ReturnType<typeof comebackIdea> | ReturnType<typeof promoIdea> | ReturnType<typeof concertIdea> = null;
  if (promoFree && since < balance.comeback.promo_weeks) idea = promoIdea(state, g, 1, 'release');
  // selain promosi lagu baru, beri jarak antar-usulan agar tidak menumpuk
  if (!idea && state.week < (wait.next ?? 0)) return;
  if (!idea && !busy && state.week - own >= cfg().comeback_gap && state.week >= (wait.comeback ?? 0) && stamina(state, g) >= 60) idea = comebackIdea(state, g, 1);
  const shows = state.concerts.filter((c) => (c.group_ids ?? [c.group_id]).includes(g.id));
  if (!idea && g.status === 'active' && state.week >= (wait.concert ?? 0) && shows.every((c) => c.result && state.week - c.week >= cfg().concert_gap) && stamina(state, g) >= 60) idea = concertIdea(state, g, 1);
  if (!idea && promoFree && since >= balance.comeback.promo_weeks && stamina(state, g) >= 50) idea = promoIdea(state, g, 1, 'idle');
  if (!idea) return;
  g.manager_wait = { ...wait, next: state.week + cfg().quiet_weeks };
  (state.manager_proposals ??= []).push({ ...idea, id: uid(state, 'mp'), created: state.week, expires: state.week + cfg().proposal_weeks } as ManagerProposal);
}

export function answerProposal(state: GameState, id: ID, answer: 'approve' | 'reject' | 'other', budget: ManagerBudget = 'standard'): void {
  const p = (state.manager_proposals ?? []).find((x) => x.id === id);
  const g = p && state.groups[p.group_id];
  if (!p || !g || !g.manager_id) throw new GameError('err.notFound');
  if (answer === 'other') {
    if (p.idea >= cfg().max_ideas) throw new GameError('err.mgr.noIdea');
    if (p.kind === 'brand') {
      p.option = (p.option + 1) % (p.offer.options?.length ?? 1);
      p.idea++;
      return;
    }
    const next = p.kind === 'comeback' ? comebackIdea(state, g, p.idea + 1) : p.kind === 'promo' ? promoIdea(state, g, p.idea + 1, p.reason) : concertIdea(state, g, p.idea + 1);
    if (!next) throw new GameError('err.mgr.noIdea');
    state.manager_proposals = state.manager_proposals!.map((x) => (x === p ? ({ ...next, id: p.id, created: p.created, expires: p.expires } as ManagerProposal) : x));
    return;
  }
  if (answer === 'approve') {
    if (p.kind === 'comeback') {
      if (proposalCost(p.format, budget) > player(state).money) throw new GameError('err.money');
      const prod = startProduction(state, g.id, p.format, p.title, 'balanced', p.market);
      prod.managed = { budget, concept: p.concept, theme: p.theme };
      workStage(state, prod);
    } else if (p.kind === 'concert') planConcert(state, g.id, p.venue, p.market, 1, { price: p.price });
    else if (p.kind === 'collab') {
      returnOffer(state, p);
      acceptCollabOffer(state, p.offer.id);
    } else if (p.kind === 'brand') {
      returnOffer(state, p);
      acceptBrand(state, p.offer.id, p.option);
    } else {
      g.manager_plan = { kinds: p.kinds, shows: p.shows, until: state.week + p.weeks };
      applyPlan(state, g);
    }
  }
  const pause = answer === 'reject' ? cfg().reject_cooldown : p.kind === 'concert' ? cfg().concert_gap : p.kind === 'collab' ? cfg().collab_gap : p.kind === 'promo' ? cfg().promo_idle_gap : 0;
  g.manager_wait = { ...g.manager_wait, [p.kind]: state.week + pause };
  state.manager_proposals = state.manager_proposals!.filter((x) => x !== p);
}

function stageDecision(state: GameState, g: Group, p: Production, budget: ManagerBudget): StageDecision {
  const m = managerById(g.manager_id)!;
  const b = cfg().budgets[budget];
  const { concept, theme } = p.managed!;
  switch (p.stage) {
    case 1: {
      // koleksi demo pemain tidak dipakai; pemula tidak selalu menemukan demo terbaik
      const rng = rngFor(state, p.started_week, `mgr-demo|${p.id}`);
      const all = demoOptions(state, p).filter((d) => !d.library).sort((x, y) => x.price - y.price);
      const market = trendMarket(p.market ?? 'KR');
      const pool = all.filter((d) => d.price <= b.demo);
      const val = new Map(all.map((d) => [d.id, d.quality + d.hook + comboFit(concept, d.genre) * 10 + trendMatch(state, concept, d.genre, market) * 10 + rng.range(0, 45 - m.skill * 15)]));
      return { stage: 1, demo_id: (pool.length ? pool.sort((x, y) => val.get(y.id)! - val.get(x.id)!) : all)[0]!.id };
    }
    case 2: return { stage: 2, concept, theme };
    case 3: return { stage: 3, lines: defaultLines(state, g) };
    case 4: {
      const own = ourCreators(state).map((i) => choreographerById(`idol:${i.id}`, state)!).sort((x, y) => y.quality - x.quality)[0];
      const difficulty = clamp(Math.floor(avg(members(state, g).map((i) => moveSkill(g, i))) / 15), 1, b.choreo);
      return { stage: 4, difficulty, ...(own && own.quality > 50 ? { choreographer: own.id } : {}) };
    }
    case 5: return { stage: 5, stylist_tier: b.style, versions: b.versions, look: bestLook(state, g, concept, lookOf()) };
    case 6: return { stage: 6, tier: b.mv, location: 'studio' };
    default: return { stage: 7, ...Object.fromEntries(b.pre.map((k) => [k, true])) };
  }
}

/** Putuskan tahap produksi yang menunggu; bila uang kurang turun ke anggaran hemat. Mengembalikan false bila tetap tak terjangkau. */
function workStage(state: GameState, p: Production): boolean {
  const g = state.groups[p.group_id]!;
  if (!p.managed || stageDecided(p)) return true;
  const popup = state.reaction_popup;
  for (const budget of [p.managed.budget, 'save'] as const) {
    try {
      decideStage(state, p.id, stageDecision(state, g, p, budget));
      state.reaction_popup = popup; // reaksi publik tetap berefek, tanpa pop-up untuk pekerjaan manajer
      return true;
    } catch (e) {
      if (!(e instanceof GameError) || e.key !== 'err.money') throw e;
    }
  }
  return false;
}

/** Isi jadwal promosi minggu ini dari rencana yang disetujui; grup yang kelelahan diistirahatkan. */
function applyPlan(state: GameState, g: Group): void {
  const plan = g.manager_plan;
  if (!plan || stamina(state, g) < 30) return;
  state.group_promo[g.id] = [...new Set([...(state.group_promo[g.id] ?? []), ...plan.kinds])] as PromoKind[];
  if (g.last_release_week !== null && state.week - g.last_release_week < balance.comeback.promo_weeks) state.show_attendance[g.id] = plan.shows;
}

/** Kerja mingguan semua manajer; dipanggil di akhir advanceWeek saat jadwal minggu baru masih kosong. */
export function runManagers(state: GameState, report: WeekReport): void {
  const groups = playerGroups(state).filter((g) => managerById(g.manager_id));
  const mine = new Set(groups.map((g) => g.id));
  // proposal yang dibiarkan kedaluwarsa dianggap ditolak, tidak langsung diajukan ulang
  for (const p of state.manager_proposals ?? []) if (mine.has(p.group_id) && p.expires <= state.week) state.groups[p.group_id]!.manager_wait = { ...state.groups[p.group_id]!.manager_wait, [p.kind]: state.week + cfg().reject_cooldown };
  state.manager_proposals = (state.manager_proposals ?? []).filter((p) => mine.has(p.group_id) && p.expires > state.week);
  for (const g of groups) {
    const name = managerById(g.manager_id)!.name;
    const prod = Object.values(state.productions).find((p) => p.group_id === g.id && p.stage < 8 && p.managed);
    if (prod && !workStage(state, prod)) report.lines.push({ key: 'rep.mgr.wait', vars: { name, group: g.name, title: prod.title }, group_id: g.id });
    if (g.manager_plan && g.manager_plan.until <= state.week) delete g.manager_plan;
    if (g.status !== 'active') delete g.manager_plan;
    applyPlan(state, g);
    // job & promosi tawaran: diterima manajer selama stamina cukup
    for (const o of [...(state.promo_offers ?? [])]) {
      const ids = o.target === 'group' ? [o.target_id] : state.idols[o.target_id]?.group_ids ?? [];
      if (!ids.includes(g.id) || stamina(state, g) < 60 || state.week < (g.manager_wait?.job ?? 0)) continue;
      try {
        acceptPromoOffer(state, o.id);
        g.manager_wait = { ...g.manager_wait, job: state.week + cfg().job_gap };
        report.lines.push({ key: 'rep.mgr.job', vars: { name, target: o.target === 'group' ? g.name : state.idols[o.target_id]!.stage_name, gig: o.kind === 'gig' ? o.ref : `promo:${o.ref}` }, group_id: g.id });
      } catch (e) {
        if (!(e instanceof GameError)) throw e;
      }
    }
    takeOffers(state, g);
    propose(state, g);
  }
}
