// Aksi pemain: divalidasi Zod, diterapkan oleh reducer murni (server otoritatif, SPEC §18.4).
import { dismissWorkResults } from './works';
import { declineRenewal, finalizeRenewal, respondRenewal, snoozeRenewal, startRenewal } from './renewal';
import { z } from 'zod';
import { addMember, disbandGroup, removeMember, createGroup, releaseIdol, setPositions, setStaff, updateGroupInfo } from './agency';
import { advanceWeek } from './advance';
import { answerLabel, askConcert, inviteToLabel } from './label';
import { askReunion, cancelReunion, CAREERS, hireAlumnus, holdReunion, meetAlumnus, retireIdol, REUNION_WAYS, startReunion } from './alumni';
import { addSymbol, answerLive, answerTheory, bidAuction, enterSports, importFriend, passAuction, replyChat, replyFan, runSwapDay, setCafe, startLive, upgradeCafe } from './hub';
import { POSTER_LAYOUTS, POSTER_TAGS, TuneSchema } from './craft';
import { answerSleeper, holdMusical, openContest, openPack, pickContest, promoteSeason, receiveCard, savePoster, saveTune, sendCard, swapSongs } from './studio';
import { answerFan, BET_PENALTIES, careParcel, joinLook, judgeBet, LOOK_WAYS, PARCEL_CARES, replyWall, sellSnack, SnackSchema } from './life';
import { arrangePopup, BoxSchema, DUEL_STATS, EraSchema, hideRoom, NICK_REPLIES, openPopup, replyNick, saveBox, saveEra, setSetlist, startDuel, startHouse } from './brand';
import { answerCall, DINER_SHARES, noteCapsule, openCapsule, openKids, peekWhatIf, setKidsTeacher, startGhost, stepGhost, talkDiner, WHATIF_KINDS } from './town';
import { editMemory, STICKERS } from './memories';
import { NEWS_RESPONSES, respondArticle } from './news';
import { acceptCollabOffer, answerCounter, declineCollabOffer, proposeCollab } from './collab';
import { buyDemo, sellDemo } from './demos';
import { setMerchLines } from './shop';
import { LIGHTSTICK_SHAPES, LOGO_STYLES } from '@/sprites/assets';
import { decideStage, pendingProduction, startProduction, type StageDecision } from './comeback';
import { respondEvent } from './events';
import { acceptOffer, declineOffer, officialPost, startPredebut, MAIN_PROMOS } from './fandom';
import { repayLoan, takeLoan, upgradeFacility } from './finance';
import { gainExp, hasUnlock } from './levels';
import { availableShows } from './musicshow';
import { answerCreationOffer } from './creations';
import { answerProposal, assignManager } from './managers';
import { buyStake, foundLabel, transferTrainee } from './holdings';
import { migrateState } from './idol';
import { GameError, recruit, signCandidate, dropCandidate, startAudition } from './recruit';
import { acceptWish, declineWish } from './wishes';
import { dismissNews, endHiatus, startHiatus } from './hiatus';
import { celebrateMoment, openStarchat, recruitFanclub, skipMoment, startVoteCampaign } from './fanlife';
import { assertFocusGroup, assertActiveIdol, setFocusGroups } from './focus';
import { planAutoTraining, refillStamina, trainSession, takePill } from './training';
import { acceptBrand, declineBrand } from './brands';
import { acceptPromoOffer, declinePromoOffer, setGigs } from './gigs';
import { planTour, closeProjectOffer, declineSurvivalInvite, externalProjectGroup, manageProjectGroup, signProjectMember, planConcert, prepareAwardStage, respondAwardInvite, registerSurvival, setSurvivalStrategy, setSurvivalSupport } from './stage';
import { applyGroupOutfit, buyItem, gachaPull, equipHair, equipMakeup, equipOutfit, setStyleSlot } from './style';
import { LookSchema, saveLook, StickSchema } from './atelier';
import {
  ACTIVITIES, CONCEPTS, GROUP_FOCUS, MANAGER_BUDGETS, GENRES, RELEASE_MARKETS, FACILITIES, MARKETS, VENUE_LIST, RELEASE_FOCUS, STYLE_SLOTS, POSITIONS, SHOWS, STAFF_ROLES, type GameState, type WeekReport,
} from './types';

const id = z.string().min(1).max(40);
const lightstick = z.enum(LIGHTSTICK_SHAPES);
const collabProd = z.object({ genre: z.enum(GENRES), concept: z.enum(CONCEPTS), format: z.enum(['digital_single', 'single']), mv: z.number().int().min(0).max(3), focus: z.enum(RELEASE_FOCUS), lang: z.enum(['ko', 'en', 'ja', 'mix']) });
const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/);

export const ActionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('advance_week') }),
  z.object({ type: z.literal('recruit'), channel: z.enum(['open_audition', 'street_casting', 'sns_cover', 'global_audition', 'transfer']), city: z.string().max(30).optional(), gender: z.enum(['female', 'male']).optional(), nations: z.array(z.enum(MARKETS)).min(1).max(MARKETS.length).optional() }),
  z.object({ type: z.literal('start_audition'), scope: z.enum(['regional', 'national', 'global']), country: z.enum(MARKETS), budget: z.number().int().min(0).max(1e9), age_min: z.number().int().min(13).max(30), age_max: z.number().int().min(13).max(30), gender: z.enum(['female', 'male']).optional(), weeks: z.number().int().min(1).max(8) }),
  z.object({ type: z.literal('dismiss_audition') }),
  z.object({ type: z.literal('dismiss_reaction') }),
  z.object({ type: z.literal('dismiss_survival_popup') }),
  z.object({ type: z.literal('buy_stake'), agency_id: z.string(), step: z.union([z.literal(0.1), z.literal(0.25), z.literal(0.51)]) }),
  z.object({ type: z.literal('found_label'), name: z.string().trim().min(1).max(14), color: z.string().regex(/^#[0-9A-Fa-f]{6}$/), logo: z.number().int().min(0).max(LOGO_STYLES - 1) }),
  z.object({ type: z.literal('invite_label'), agency_id: z.string() }),
  z.object({ type: z.literal('ask_label'), agency_id: id }),
  z.object({ type: z.literal('answer_label'), request_id: id, accept: z.boolean() }),
  z.object({ type: z.literal('respond_article'), article_id: id, response: z.enum(NEWS_RESPONSES) }),
  z.object({ type: z.literal('remove_member'), group_id: id, idol_id: id, release: z.boolean() }),
  z.object({ type: z.literal('disband_group'), group_id: id }),
  z.object({ type: z.literal('add_member'), group_id: z.string(), idol_id: z.string() }),
  z.object({ type: z.literal('creation_offer'), choice: z.enum(['accept', 'decline', 'counter']), ask: z.number().int().min(0).max(1e10).optional() }),
  z.object({ type: z.literal('dismiss_creation_nego') }),
  z.object({ type: z.literal('sign_candidate'), idol_id: id }),
  z.object({ type: z.literal('drop_candidate'), idol_id: id }),
  z.object({ type: z.literal('assign_manager'), group_id: id, manager_id: z.string().max(40).nullable() }),
  z.object({ type: z.literal('answer_proposal'), proposal_id: id, answer: z.enum(['approve', 'reject', 'other']), budget: z.enum(MANAGER_BUDGETS).optional() }),
  z.object({ type: z.literal('transfer_trainee'), idol_id: id, agency_id: id }),
  z.object({ type: z.literal('release_idol'), idol_id: id }),
  z.object({ type: z.literal('set_activity'), idol_id: id, activity: z.enum(ACTIVITIES) }),
  z.object({ type: z.literal('set_auto_train'), idol_ids: z.array(id).max(300), on: z.boolean() }),
  z.object({ type: z.literal('set_activity_all'), idol_ids: z.array(id).max(200), activity: z.enum(ACTIVITIES) }),
  z.object({
    type: z.literal('create_group'),
    name: z.string().min(1).max(24),
    member_ids: z.array(id).min(1).max(13),
    fandom_name: z.string().max(24),
    colors: z.array(hex).min(1).max(2),
    concept: z.enum(CONCEPTS),
    logo_style: z.number().int().min(0).max(LOGO_STYLES - 1),
    lightstick,
    unit: z.boolean().optional(),
    solo: z.boolean().optional(),
    band: z.boolean().optional(), focus: z.enum(GROUP_FOCUS).optional(),
  }),
  z.object({ type: z.literal('set_positions'), group_id: id, positions: z.record(z.string(), z.array(z.enum(POSITIONS))) }),
  z.object({ type: z.literal('update_group'), group_id: id, fandom_name: z.string().max(24).optional(), colors: z.array(hex).min(1).max(3).optional(), logo_style: z.number().int().min(0).max(LOGO_STYLES - 1).optional(), lightstick: lightstick.optional(), stick: StickSchema.optional() }),
  z.object({ type: z.literal('save_looks'), looks: z.array(z.object({ idol_id: id, look: LookSchema })).min(1).max(40) }),
  z.object({ type: z.literal('start_predebut'), group_id: id, kind: z.enum(['cover', 'reality', 'showcase']) }),
  z.object({ type: z.literal('start_production'), group_id: id, format: z.enum(['digital_single', 'single', 'mini', 'full', 'repackage', 'ost', 'japanese']), title: z.string().max(40), focus: z.enum(RELEASE_FOCUS).optional() , market: z.enum(RELEASE_MARKETS).optional(), pre_weeks: z.number().int().min(0).max(3).optional(), pre_title: z.string().max(40).optional() }),
  z.object({ type: z.literal('decide_stage'), production_id: id, decision: z.record(z.string(), z.unknown()) }),
  z.object({ type: z.literal('set_shows'), group_id: id, shows: z.array(z.enum(SHOWS)).max(6) }),
  z.object({ type: z.literal('set_promo'), group_id: id, kinds: z.array(z.enum(['busking', 'live', 'challenge', 'radio', 'content', 'magazine', 'variety', 'fansign', 'festival', 'fanmeeting'])).max(10) }),
  z.object({ type: z.literal('official_post'), group_id: id, kind: z.enum(['selca', 'teaser', 'thanks', 'live']) }),
  z.object({ type: z.literal('accept_offer'), offer_id: id }),
  z.object({ type: z.literal('decline_offer'), offer_id: id }),
  z.object({ type: z.literal('respond_event'), event_id: id, choice: z.string().max(20) }),
  z.object({ type: z.literal('buy_item'), item_id: id }),
  z.object({ type: z.literal('gacha_pull'), count: z.union([z.literal(1), z.literal(10)]), banner: z.enum(['girl', 'boy', 'all']) }),
  z.object({ type: z.literal('equip_outfit'), idol_id: id, outfit_id: id.nullable() }),
  z.object({ type: z.literal('equip_hair'), idol_id: id, hair_id: id }),
  z.object({ type: z.literal('equip_makeup'), idol_id: id, makeup_ids: z.array(id).max(10) }),
  z.object({ type: z.literal('apply_group_outfit'), group_id: id, outfit_id: id }),
  z.object({ type: z.literal('set_staff'), role: z.enum(STAFF_ROLES), level: z.number().int().min(0).max(5) }),
  z.object({ type: z.literal('upgrade_facility'), facility: z.enum(FACILITIES) }),
  z.object({ type: z.literal('take_loan'), amount: z.number().int().positive().max(5_000_000_000) }),
  z.object({ type: z.literal('repay_loan'), loan_id: id }),
  z.object({ type: z.literal('propose_collab'), collab_type: z.string().max(40), my_group: id, my_idol: id.optional(), their_group: id.optional(), their_idol: id.optional(), overseas_id: z.string().max(40).optional(), profit_split: z.number().min(0.1).max(0.9), prod: collabProd.optional() }),
  z.object({ type: z.literal('accept_collab_offer'), offer_id: id, prod: collabProd.optional() }),
  z.object({ type: z.literal('decline_collab_offer'), offer_id: id }),
  z.object({ type: z.literal('answer_counter'), collab_id: id, accept: z.boolean() }),
  z.object({ type: z.literal('plan_concert'), group_id: id, venue: z.enum(VENUE_LIST), market: z.enum(MARKETS), ticket_mult: z.number().min(0.6).max(1.6).optional(), ticket_price: z.number().int().min(10_000).max(500_000).optional(), idol_share: z.number().min(0).max(0.6).optional() }),
  z.object({ type: z.literal('award_stage'), group_id: id }),
  z.object({ type: z.literal('register_survival'), idol_ids: z.array(id).max(5) }),
  z.object({ type: z.literal('train_session'), idol_id: id, room: z.enum(['vocal', 'dance', 'rap', 'studio', 'gym', 'content']) }),
  z.object({ type: z.literal('set_focus_groups'), group_ids: z.array(id).min(1).max(2) }),
  z.object({ type: z.literal('plan_tour'), kind: z.enum(['world', 'agency', 'label']), group_ids: z.array(id).min(1).max(12), stops: z.array(z.object({ market: z.enum(MARKETS), venue: z.enum(VENUE_LIST) })).min(1).max(5), ticket_mult: z.number().min(0.5).max(2), idol_share: z.number().min(0).max(0.6) }),
  z.object({ type: z.literal('accept_wish'), wish_id: id }),
  z.object({ type: z.literal('decline_wish'), wish_id: id }),
  z.object({ type: z.literal('celebrate_moment'), moment_id: id, option: z.string().max(40) }),
  z.object({ type: z.literal('skip_moment'), moment_id: id }),
  z.object({ type: z.literal('recruit_fanclub'), group_id: id, tier: z.enum(['basic', 'premium']) }),
  z.object({ type: z.literal('open_starchat'), idol_id: id }),
  z.object({ type: z.literal('vote_campaign'), group_id: id }),
  z.object({ type: z.literal('start_hiatus'), kind: z.enum(['group', 'idol']), id, weeks: z.number().int() }),
  z.object({ type: z.literal('end_hiatus'), kind: z.enum(['group', 'idol']), id }),
  z.object({ type: z.literal('dismiss_news'), news_id: id }),
  z.object({ type: z.literal('dismiss_work_results') }),
  z.object({ type: z.literal('renewal_start'), years: z.number().int() }),
  z.object({ type: z.literal('renewal_respond'), agency_id: id, choice: z.enum(['accept', 'counter', 'persuade', 'release']) }),
  z.object({ type: z.literal('renewal_finalize') }),
  z.object({ type: z.literal('renewal_decline') }),
  z.object({ type: z.literal('renewal_snooze'), on: z.boolean() }),
  z.object({ type: z.literal('set_gigs'), kind: z.enum(['group', 'solo']), id, gigs: z.array(z.string().max(40)).max(2) }),
  z.object({ type: z.literal('accept_promo_offer'), offer_id: id }),
  z.object({ type: z.literal('respond_award_invite'), attend: z.boolean() }),
  z.object({ type: z.literal('refill_stamina') }),
  z.object({ type: z.literal('set_auto_stamina'), on: z.boolean() }),
  z.object({ type: z.literal('buy_demo'), offer_id: id }),
  z.object({ type: z.literal('set_merch'), group_id: id, items: z.array(z.string().max(40)).max(10) }),
  z.object({ type: z.literal('sell_demo'), demo_id: id }),
  z.object({ type: z.literal('use_pill'), idol_id: id, pill_id: id }),
  z.object({ type: z.literal('set_style_slot'), idol_id: id, slot: z.enum(STYLE_SLOTS), outfit_id: id.nullable() }),
  z.object({ type: z.literal('decline_survival_invite') }),
  z.object({ type: z.literal('survival_manage'), group_id: id, years: z.number().int(), name: z.string().min(1).max(24), fandom_name: z.string().max(24), colors: z.array(hex).min(1).max(2), concept: z.enum(CONCEPTS), logo_style: z.number().int().min(0).max(LOGO_STYLES - 1), lightstick }),
  z.object({ type: z.literal('survival_external'), group_id: id, years: z.number().int() }),
  z.object({ type: z.literal('sign_project_member'), idol_id: id }),
  z.object({ type: z.literal('close_project_offer') }),
  z.object({ type: z.literal('decline_promo_offer'), offer_id: id }),
  z.object({ type: z.literal('accept_brand'), offer_id: id, option: z.number().int().min(0).max(2).optional() }),
  z.object({ type: z.literal('decline_brand'), offer_id: id }),
  z.object({ type: z.literal('survival_support'), level: z.number().int().min(0).max(3) }),
  z.object({ type: z.literal('survival_strategy'), strategy: z.enum(['balanced', 'screen_time', 'skill']) }),
  z.object({ type: z.literal('live_start'), idol_id: id }),
  z.object({ type: z.literal('live_answer'), choice: z.number().int().min(0).max(2) }),
  z.object({ type: z.literal('chat_reply'), chat_id: id, choice: z.number().int().min(0).max(2) }),
  z.object({ type: z.literal('fan_reply'), reply: z.enum(['letter', 'album', 'ticket', 'none']) }),
  z.object({ type: z.literal('swap_day'), group_id: id }),
  z.object({ type: z.literal('lore_symbol'), release_id: id, symbol: id }),
  z.object({ type: z.literal('lore_theory'), group_id: id, answer: z.enum(['true', 'false', 'mystery']) }),
  z.object({ type: z.literal('auction_bid'), step: z.enum(['small', 'big', 'bluff']) }),
  z.object({ type: z.literal('auction_pass') }),
  z.object({ type: z.literal('sports_enter'), picks: z.object({ relay: id, archery: id, battle: id }) }),
  z.object({ type: z.literal('cafe_upgrade') }),
  z.object({ type: z.literal('cafe_set'), menu: z.array(id).length(3), staff_id: id.nullable() }),
  z.object({ type: z.literal('import_friend'), code: z.string().min(10).max(6000) }),
  z.object({ type: z.literal('memory_edit'), id, sticker: z.enum(STICKERS).nullable(), note: z.string().max(60) }),
  z.object({ type: z.literal('retire_idol'), idol_id: id, career: z.enum(CAREERS) }),
  z.object({ type: z.literal('alumni_meet'), idol_id: id }),
  z.object({ type: z.literal('alumni_hire'), idol_id: id, on: z.boolean() }),
  z.object({ type: z.literal('reunion_start'), group_id: id }),
  z.object({ type: z.literal('reunion_ask'), idol_id: id, way: z.enum(REUNION_WAYS) }),
  z.object({ type: z.literal('reunion_hold') }),
  z.object({ type: z.literal('reunion_cancel') }),
  z.object({ type: z.literal('save_tune'), target: id, tune: TuneSchema }),
  z.object({ type: z.literal('save_poster'), group_id: id, look: id, layout: z.enum(POSTER_LAYOUTS), tag: z.number().int().min(0).max(POSTER_TAGS - 1), star: id.nullable() }),
  z.object({ type: z.literal('musical'), show: id, cast: z.object({ lead: id, villain: id, clown: id }) }),
  z.object({ type: z.literal('swap_songs'), group_id: id, other_id: id }),
  z.object({ type: z.literal('sleeper_answer'), guess: id, push: z.boolean() }),
  z.object({ type: z.literal('contest_open'), group_id: id }),
  z.object({ type: z.literal('contest_pick'), n: z.number().int().min(0).max(2) }),
  z.object({ type: z.literal('season_song'), release_id: id }),
  z.object({ type: z.literal('card_pack'), release_id: id }),
  z.object({ type: z.literal('card_send'), key: z.string().max(60) }),
  z.object({ type: z.literal('card_receive'), code: z.string().min(10).max(1500) }),
  z.object({ type: z.literal('what_if'), kind: z.enum(WHATIF_KINDS), ref: id }),
  z.object({ type: z.literal('capsule_note'), group_id: id, note: z.string().max(80) }),
  z.object({ type: z.literal('capsule_open'), group_id: id }),
  z.object({ type: z.literal('radio_answer'), idol_id: id, choice: z.number().int().min(0).max(2) }),
  z.object({ type: z.literal('ghost_start'), idol_id: id }),
  z.object({ type: z.literal('ghost_step'), room: id }),
  z.object({ type: z.literal('diner_talk'), agency_id: id, share: z.enum(DINER_SHARES) }),
  z.object({ type: z.literal('kids_open') }),
  z.object({ type: z.literal('kids_teacher'), idol_id: id.nullable() }),
  z.object({ type: z.literal('set_setlist'), concert_id: id, release_ids: z.array(id).min(2).max(5) }),
  z.object({ type: z.literal('save_box'), group_id: id, box: BoxSchema }),
  z.object({ type: z.literal('save_era'), group_id: id, era: EraSchema }),
  z.object({ type: z.literal('nick_reply'), reply: z.enum(NICK_REPLIES) }),
  z.object({ type: z.literal('duel_start'), idol_id: id, stake: z.enum(['pride', 'contract']), stat: z.enum(DUEL_STATS) }),
  z.object({ type: z.literal('popup_open'), group_id: id, layout: z.string().max(40) }),
  z.object({ type: z.literal('popup_arrange'), layout: z.string().max(40) }),
  z.object({ type: z.literal('house_start') }),
  z.object({ type: z.literal('fancall_answer'), answer: z.number().int().min(-1).max(2) }),
  z.object({ type: z.literal('wall_reply'), note_id: id, idol_id: id }),
  z.object({ type: z.literal('look_join'), way: z.enum(LOOK_WAYS) }),
  z.object({ type: z.literal('parcel_care'), care: z.enum(PARCEL_CARES) }),
  z.object({ type: z.literal('bet_judge'), guess: id, penalty: z.enum(BET_PENALTIES) }),
  z.object({ type: z.literal('snack_sell'), group_id: id, design: SnackSchema }),
  z.object({ type: z.literal('house_hide'), hidden: z.array(z.number().int().min(0).max(20)).max(20) }),
  z.object({ type: z.literal('set_option'), key: z.enum(['realism_military', 'offline_stamina']), value: z.boolean() }),
]);
export type Action = z.infer<typeof ActionSchema>;

export interface ActionResult {
  state: GameState;
  report?: WeekReport;
  error?: { key: string; vars: Record<string, string | number> };
}

/** Terapkan satu aksi ke salinan state. State masukan tidak pernah diubah. */
export function applyAction(prev: GameState, raw: unknown): ActionResult {
  const parsed = ActionSchema.safeParse(raw);
  if (!parsed.success) return { state: prev, error: { key: 'err.invalid', vars: {} } };
  const action = parsed.data;
  const state = migrateState(structuredClone(prev));
  const p = state.agencies[state.player_agency_id]!;
  if (p.bankrupt && action.type !== 'set_option') return { state: prev, error: { key: 'err.bankrupt', vars: {} } };
  try {
    let report: WeekReport | undefined;
    switch (action.type) {
      case 'advance_week': {
        // saat produksi lagu, tahap yang menunggu keputusan harus diputuskan dulu
        const pend = pendingProduction(state);
        if (pend) throw new GameError('err.productionPending', { title: pend.title, stage: pend.stage });
        report = advanceWeek(state);
        break;
      }
      case 'recruit':
        recruit(state, action.channel, action.city, action.gender, action.nations);
        gainExp(state, 5);
        break;
      case 'start_audition':
        startAudition(state, { scope: action.scope, country: action.country, budget: action.budget, age: [action.age_min, action.age_max], gender: action.gender, weeks: action.weeks });
        gainExp(state, 5);
        break;
      case 'creation_offer':
        state.creation_nego = answerCreationOffer(state, action.choice, action.ask);
        break;
      case 'dismiss_creation_nego':
        state.creation_nego = null;
        break;
      case 'buy_stake':
        buyStake(state, action.agency_id, action.step);
        break;
      case 'found_label':
        foundLabel(state, action.name, action.color, action.logo);
        break;
      case 'add_member':
        addMember(state, action.group_id, action.idol_id);
        break;
      case 'remove_member':
        removeMember(state, action.group_id, action.idol_id, action.release);
        break;
      case 'disband_group':
        disbandGroup(state, action.group_id);
        break;
      case 'respond_article':
        respondArticle(state, action.article_id, action.response);
        break;
      case 'ask_label':
        askConcert(state, action.agency_id);
        break;
      case 'answer_label':
        answerLabel(state, action.request_id, action.accept);
        break;
      case 'invite_label':
        inviteToLabel(state, action.agency_id);
        break;
      case 'dismiss_survival_popup':
        state.survival_popup = null;
        break;
      case 'dismiss_reaction':
        state.reaction_popup = null;
        break;
      case 'dismiss_audition':
        state.audition_result = null;
        break;
      case 'sign_candidate':
        signCandidate(state, action.idol_id);
        gainExp(state, 15);
        break;
      case 'drop_candidate':
        dropCandidate(state, action.idol_id);
        break;
      case 'assign_manager':
        assignManager(state, action.group_id, action.manager_id);
        break;
      case 'answer_proposal':
        answerProposal(state, action.proposal_id, action.answer, action.budget);
        break;
      case 'transfer_trainee':
        transferTrainee(state, action.idol_id, action.agency_id);
        break;
      case 'live_start':
        startLive(state, action.idol_id);
        break;
      case 'live_answer':
        answerLive(state, action.choice);
        break;
      case 'chat_reply':
        replyChat(state, action.chat_id, action.choice);
        break;
      case 'fan_reply':
        replyFan(state, action.reply);
        break;
      case 'swap_day':
        runSwapDay(state, action.group_id);
        break;
      case 'lore_symbol':
        addSymbol(state, action.release_id, action.symbol);
        break;
      case 'lore_theory':
        answerTheory(state, action.group_id, action.answer);
        break;
      case 'auction_bid':
        bidAuction(state, action.step);
        break;
      case 'auction_pass':
        passAuction(state);
        break;
      case 'sports_enter':
        enterSports(state, action.picks);
        break;
      case 'cafe_upgrade':
        upgradeCafe(state);
        break;
      case 'cafe_set':
        setCafe(state, action.menu, action.staff_id);
        break;
      case 'import_friend':
        importFriend(state, action.code);
        break;
      case 'memory_edit':
        editMemory(state, action.id, action.sticker, action.note);
        break;
      case 'retire_idol':
        retireIdol(state, action.idol_id, action.career);
        break;
      case 'alumni_meet':
        meetAlumnus(state, action.idol_id);
        break;
      case 'alumni_hire':
        hireAlumnus(state, action.idol_id, action.on);
        break;
      case 'reunion_start':
        startReunion(state, action.group_id);
        break;
      case 'reunion_ask':
        askReunion(state, action.idol_id, action.way);
        break;
      case 'reunion_hold':
        holdReunion(state);
        break;
      case 'reunion_cancel':
        cancelReunion(state);
        break;
      case 'release_idol':
        releaseIdol(state, action.idol_id);
        break;
      case 'set_activity':
      case 'set_activity_all': {
        const ids = action.type === 'set_activity' ? [action.idol_id] : action.idol_ids;
        for (const iid of ids) {
          const i = state.idols[iid];
          if (!i || i.agency_id !== state.player_agency_id) throw new GameError('err.notFound');
          i.activity = action.activity;
          i.auto_train = false; // diatur manual → jadwal otomatis dimatikan untuk idol ini
        }
        break;
      }
      case 'set_auto_train':
        for (const iid of action.idol_ids) {
          const i = state.idols[iid];
          if (!i || i.agency_id !== state.player_agency_id) throw new GameError('err.notFound');
          i.auto_train = action.on;
        }
        if (action.on) planAutoTraining(state);
        break;
      case 'create_group':
        createGroup(state, { ...action, type: action.unit ? 'unit' : action.solo ? 'solo' : undefined });
        gainExp(state, 30);
        break;
      case 'set_positions':
        setPositions(state, action.group_id, action.positions);
        break;
      case 'update_group':
        updateGroupInfo(state, action.group_id, {
          ...(action.fandom_name !== undefined && { fandom_name: action.fandom_name }),
          ...(action.colors && { official_colors: action.colors }),
          ...(action.logo_style !== undefined && { logo_style: action.logo_style }),
          ...(action.lightstick && { lightstick: action.lightstick }),
          ...(action.stick && { stick: action.stick }),
        });
        break;
      case 'save_looks':
        for (const x of action.looks) saveLook(state, x.idol_id, x.look);
        break;
      case 'start_predebut':
        startPredebut(state, action.group_id, action.kind);
        break;
      case 'start_production':
        assertFocusGroup(state, action.group_id);
        startProduction(state, action.group_id, action.format, action.title, action.focus, action.market, action.pre_weeks ?? 0, action.pre_title ?? '');
        break;
      case 'decide_stage':
        decideStage(state, action.production_id, action.decision as unknown as StageDecision);
        break;
      case 'set_shows': {
        assertFocusGroup(state, action.group_id);
        const g = state.groups[action.group_id];
        if (!g || g.agency_id !== state.player_agency_id) throw new GameError('err.notFound');
        const allowed = availableShows(state);
        state.show_attendance[g.id] = action.shows.filter((s) => allowed.includes(s));
        break;
      }
      case 'set_promo': {
        assertFocusGroup(state, action.group_id);
        const g = state.groups[action.group_id];
        if (!g || g.agency_id !== state.player_agency_id) throw new GameError('err.notFound');
        // 5 promosi utama + promosi khusus yang tawarannya sudah diterima minggu ini
        const extra = state.promo_extra?.[g.id] ?? [];
        state.group_promo[g.id] = [...new Set(action.kinds)].filter((k) => MAIN_PROMOS.includes(k) || extra.includes(k)).slice(0, 4 + extra.length);
        break;
      }
      case 'official_post':
        officialPost(state, action.group_id, action.kind);
        break;
      case 'accept_offer':
        acceptOffer(state, action.offer_id);
        break;
      case 'decline_offer':
        declineOffer(state, action.offer_id);
        break;
      case 'respond_event':
        respondEvent(state, action.event_id, action.choice);
        break;
      case 'buy_item':
        buyItem(state, action.item_id);
        break;
      case 'gacha_pull':
        gachaPull(state, action.count, action.banner);
        break;
      case 'equip_outfit':
        equipOutfit(state, action.idol_id, action.outfit_id);
        break;
      case 'equip_hair':
        equipHair(state, action.idol_id, action.hair_id);
        break;
      case 'equip_makeup':
        equipMakeup(state, action.idol_id, action.makeup_ids);
        break;
      case 'apply_group_outfit':
        applyGroupOutfit(state, action.group_id, action.outfit_id);
        break;
      case 'set_staff':
        setStaff(state, action.role, action.level);
        break;
      case 'upgrade_facility':
        upgradeFacility(state, action.facility);
        gainExp(state, 10);
        break;
      case 'take_loan':
        takeLoan(state, action.amount);
        break;
      case 'repay_loan':
        repayLoan(state, action.loan_id);
        break;
      case 'propose_collab':
        assertFocusGroup(state, action.my_group);
        proposeCollab(state, { type: action.collab_type, my_group: action.my_group, my_idol: action.my_idol, their_group: action.their_group, their_idol: action.their_idol, overseas_id: action.overseas_id, profit_split: action.profit_split, prod: action.prod });
        break;
      case 'accept_collab_offer':
        acceptCollabOffer(state, action.offer_id, action.prod);
        break;
      case 'decline_collab_offer':
        declineCollabOffer(state, action.offer_id);
        break;
      case 'answer_counter':
        answerCounter(state, action.collab_id, action.accept);
        break;
      case 'plan_concert':
        assertFocusGroup(state, action.group_id);
        planConcert(state, action.group_id, action.venue, action.market, action.ticket_mult === undefined ? 1 : Math.round(action.ticket_mult * 10) / 10, { price: action.ticket_price, share: action.idol_share });
        break;
      case 'award_stage':
        prepareAwardStage(state, action.group_id);
        break;
      case 'register_survival':
        registerSurvival(state, action.idol_ids);
        break;
      case 'train_session':
        trainSession(state, action.idol_id, action.room);
        break;
      case 'plan_tour':
        planTour(state, action);
        break;
      case 'accept_wish':
        acceptWish(state, action.wish_id);
        break;
      case 'decline_wish':
        declineWish(state, action.wish_id);
        break;
      case 'celebrate_moment':
        celebrateMoment(state, action.moment_id, action.option);
        break;
      case 'skip_moment':
        skipMoment(state, action.moment_id);
        break;
      case 'recruit_fanclub':
        recruitFanclub(state, action.group_id, action.tier);
        break;
      case 'open_starchat':
        openStarchat(state, action.idol_id);
        break;
      case 'vote_campaign':
        startVoteCampaign(state, action.group_id);
        break;
      case 'start_hiatus':
        startHiatus(state, action.kind, action.id, action.weeks);
        break;
      case 'end_hiatus':
        endHiatus(state, action.kind, action.id);
        break;
      case 'dismiss_news':
        dismissNews(state, action.news_id);
        break;
      case 'dismiss_work_results':
        dismissWorkResults(state);
        break;
      case 'renewal_start':
        startRenewal(state, action.years);
        break;
      case 'renewal_respond':
        respondRenewal(state, action.agency_id, action.choice);
        break;
      case 'renewal_finalize':
        finalizeRenewal(state);
        break;
      case 'renewal_decline':
        declineRenewal(state);
        break;
      case 'renewal_snooze':
        snoozeRenewal(state, action.on);
        break;
      case 'set_focus_groups':
        setFocusGroups(state, action.group_ids);
        break;
      case 'set_gigs':
        if (action.kind === 'group') assertFocusGroup(state, action.id);
        setGigs(state, action.kind, action.id, action.gigs);
        break;
      case 'survival_manage':
        manageProjectGroup(state, action);
        break;
      case 'survival_external':
        externalProjectGroup(state, action.group_id, action.years);
        break;
      case 'sign_project_member':
        signProjectMember(state, action.idol_id);
        break;
      case 'close_project_offer':
        closeProjectOffer(state);
        break;
      case 'decline_survival_invite':
        declineSurvivalInvite(state);
        break;
      case 'use_pill':
        takePill(state, action.idol_id, action.pill_id);
        break;
      case 'set_style_slot':
        setStyleSlot(state, action.idol_id, action.slot, action.outfit_id);
        break;
      case 'set_merch':
        setMerchLines(state, action.group_id, action.items);
        break;
      case 'buy_demo':
        buyDemo(state, action.offer_id);
        break;
      case 'sell_demo':
        sellDemo(state, action.demo_id);
        break;
      case 'set_auto_stamina':
        state.auto_stamina = action.on;
        break;
      case 'refill_stamina':
        refillStamina(state);
        break;
      case 'respond_award_invite':
        respondAwardInvite(state, action.attend);
        break;
      case 'accept_promo_offer':
        acceptPromoOffer(state, action.offer_id);
        break;
      case 'decline_promo_offer':
        declinePromoOffer(state, action.offer_id);
        break;
      case 'accept_brand':
        acceptBrand(state, action.offer_id, action.option ?? 1);
        gainExp(state, 15);
        break;
      case 'decline_brand':
        declineBrand(state, action.offer_id);
        break;
      case 'survival_support':
        setSurvivalSupport(state, action.level);
        break;
      case 'survival_strategy':
        setSurvivalStrategy(state, action.strategy);
        break;
      case 'save_tune':
        saveTune(state, action.target, action.tune);
        break;
      case 'save_poster':
        savePoster(state, action.group_id, action.look, action.layout, action.tag, action.star);
        break;
      case 'musical':
        holdMusical(state, action.show, action.cast);
        break;
      case 'swap_songs':
        swapSongs(state, action.group_id, action.other_id);
        break;
      case 'sleeper_answer':
        answerSleeper(state, action.guess, action.push);
        break;
      case 'contest_open':
        openContest(state, action.group_id);
        break;
      case 'contest_pick':
        pickContest(state, action.n);
        break;
      case 'season_song':
        promoteSeason(state, action.release_id);
        break;
      case 'card_pack':
        openPack(state, action.release_id);
        break;
      case 'card_send':
        sendCard(state, action.key);
        break;
      case 'card_receive':
        receiveCard(state, action.code);
        break;
      case 'what_if':
        peekWhatIf(state, action.kind, action.ref);
        break;
      case 'capsule_note':
        noteCapsule(state, action.group_id, action.note);
        break;
      case 'capsule_open':
        openCapsule(state, action.group_id);
        break;
      case 'radio_answer':
        answerCall(state, action.idol_id, action.choice);
        break;
      case 'ghost_start':
        startGhost(state, action.idol_id);
        break;
      case 'ghost_step':
        stepGhost(state, action.room);
        break;
      case 'diner_talk':
        talkDiner(state, action.agency_id, action.share);
        break;
      case 'kids_open':
        openKids(state);
        break;
      case 'kids_teacher':
        setKidsTeacher(state, action.idol_id);
        break;
      case 'set_setlist':
        setSetlist(state, action.concert_id, action.release_ids);
        break;
      case 'save_box':
        saveBox(state, action.group_id, action.box);
        break;
      case 'save_era':
        saveEra(state, action.group_id, action.era);
        break;
      case 'nick_reply':
        replyNick(state, action.reply);
        break;
      case 'duel_start':
        startDuel(state, action.idol_id, action.stake, action.stat);
        break;
      case 'popup_open':
        openPopup(state, action.group_id, action.layout);
        break;
      case 'popup_arrange':
        arrangePopup(state, action.layout);
        break;
      case 'fancall_answer':
        answerFan(state, action.answer);
        break;
      case 'wall_reply':
        replyWall(state, action.note_id, action.idol_id);
        break;
      case 'look_join':
        joinLook(state, action.way);
        break;
      case 'parcel_care':
        careParcel(state, action.care);
        break;
      case 'bet_judge':
        judgeBet(state, action.guess, action.penalty);
        break;
      case 'snack_sell':
        sellSnack(state, action.group_id, action.design);
        break;
      case 'house_start':
        startHouse(state);
        break;
      case 'house_hide':
        hideRoom(state, action.hidden);
        break;
      case 'set_option':
        state.options[action.key] = action.value;
        break;
    }
    return { state, report };
  } catch (e) {
    if (e instanceof GameError) return { state: prev, error: { key: e.key, vars: e.vars } };
    throw e;
  }
}
