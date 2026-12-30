// Model data game (SPEC §5). Seluruh state satu save adalah satu objek JSON murni.
import type { Appearance } from '@/sprites/character';

export type ID = string;
export type Week = number; // indeks absolut, mulai 1

export const STAT_KEYS = [
  'vocal', 'rap', 'dance', 'stage', 'songwriting', 'producing', 'variety', 'acting', 'mc',
  'lang_ko', 'lang_ja', 'lang_en', 'lang_zh', 'visual', 'charisma', 'fashion',
  'guitar', 'keyboard', 'drum', 'bass',
] as const;
export const INSTRUMENTS = ['guitar', 'keyboard', 'drum', 'bass'] as const;
export type StatKey = (typeof STAT_KEYS)[number];
export const STYLE_SLOTS = ['daily', 'practice', 'stage'] as const;
export type StyleSlot = (typeof STYLE_SLOTS)[number];
export type Stats = Record<StatKey, number>;
/** Stat yang bisa dilatih lewat jadwal mingguan. */
export const TRAINABLE = ['vocal', 'rap', 'dance', 'stage', 'songwriting', 'producing', 'variety', 'acting', 'mc', 'lang_ja', 'lang_en', 'lang_zh'] as const;
export type TrainableStat = (typeof TRAINABLE)[number];

export const CONCEPTS = ['Girl Crush', 'Boy Crush', 'Fresh', 'Pure', 'Cute', 'Elegant', 'Dark', 'Retro', 'Y2K', 'Hip-hop', 'Fantasy', 'Sporty', 'Classic', 'Trot', 'Rock',
  'Dreamy', 'Summer', 'Sexy', 'Futuristic', 'Horror', 'Street', 'Royal', 'Vintage', 'Mystic', 'Healing', 'Cyberpunk', 'Teen'] as const;
export type Concept = (typeof CONCEPTS)[number];
export const GENRES = ['Dance-pop', 'EDM', 'Hip-hop', 'R&B', 'Ballad', 'Rock/Band', 'Synth-pop', 'Moombahton', 'Afrobeat', 'Jersey club', 'House', 'Trot', 'City pop', 'Funk', 'Acoustic',
  'Hyperpop', 'Latin pop', 'Drill', 'Lo-fi', 'Disco', 'Orchestral', 'Reggaeton', 'Trap', 'UK garage', 'Bossa nova', 'Pop-punk', 'Amapiano'] as const;
export type Genre = (typeof GENRES)[number];
export const MARKETS = ['KR', 'JP', 'CN', 'SEA', 'US', 'EU'] as const;
export type Market = (typeof MARKETS)[number];

export const TRAITS = [
  'perfectionist', 'cheerful', 'introvert', 'ambitious', 'moodmaker', 'rebel', 'fanfriendly', 'careless_sns',
  'hardworker', 'fragile', 'multitalent', 'natural_leader', 'foodie', 'lyricist', 'stage_star',
] as const;
export type TraitId = (typeof TRAITS)[number];

export const POSITIONS = [
  'leader', 'main_vocal', 'lead_vocal', 'sub_vocal', 'main_dancer', 'lead_dancer', 'main_rapper', 'lead_rapper',
  'sub_rapper', 'visual', 'center', 'face', 'maknae',
] as const;
export type Position = (typeof POSITIONS)[number];

export const FACILITIES = ['dance', 'vocal', 'rap', 'studio', 'dorm', 'gym', 'cafeteria', 'counseling', 'content', 'building'] as const;
export type FacilityId = (typeof FACILITIES)[number];

export const STAFF_ROLES = ['manager', 'trainer_vocal', 'trainer_dance', 'trainer_rap', 'producer', 'choreographer', 'stylist', 'ar', 'pr', 'legal', 'counselor', 'marketing'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

/** Aktivitas mingguan per idol. */
export const ACTIVITIES = [
  'rest', 'vocal', 'dance', 'rap', 'stage', 'songwriting', 'producing', 'variety', 'acting', 'mc',
  'lang_ja', 'lang_en', 'lang_zh', 'styling', 'gym', 'counseling', 'promo',
  'guitar', 'keyboard', 'drum', 'bass',
] as const;
export type Activity = (typeof ACTIVITIES)[number];

export interface Condition {
  stamina: number;
  stress: number;
  mood: number;
  health: number;
  injury_weeks: number;
}

export interface Contract {
  type: 'trainee' | 'standard' | 'renewal' | 'project';
  start_week: Week;
  length_weeks: number;
  agency_share: number; // 0.5–0.9
  debt: number;
  salary: number; // per bulan
}

export type IdolStatus = 'candidate' | 'trainee' | 'active' | 'hiatus' | 'military' | 'left' | 'retired';

export interface Idol {
  id: ID;
  agency_id: ID | null;
  group_ids: ID[];
  name: string;
  stage_name: string;
  age: number;
  birthday_week: number; // minggu dalam tahun (1–48)
  nationality: Market;
  gender: 'female' | 'male';
  status: IdolStatus;
  stats: Stats;
  potential: Stats;
  /** Rentang potensi yang terlihat pemain; menyempit tiap evaluasi. */
  potential_seen: Record<StatKey, [number, number]>;
  talent: number; // 0.6–1.6
  traits: TraitId[];
  condition: Condition;
  loyalty: number;
  personal_fame: number;
  /** Riwayat ikut survival show. */
  survival_history?: { year: number; show: string; rank: number; result: 'debut' | 'out'; episode: number }[];
  public_reputation: number;
  positions: Position[];
  contract: Contract | null;
  /** Dipinjam dari agensi lain selama grup proyek survival dikelola pemain. */
  loan_from?: ID;
  appearance: Appearance;
  equipped_outfit_id?: string;
  /** Racikan atelier: memberi poin gaya untuk konsep visual; bonus kostum lain tetap dari outfit toko. */
  custom_outfit?: import('@/data/schemas').OutfitSprite;
  /** true = racikan juga dipakai di panggung (sampai kostum panggung dipilih lagi). */
  custom_stage?: boolean;
  equipped_hair_id?: string;
  equipped_makeup_ids?: string[];
  activity: Activity;
  eval_history: number[]; // peringkat evaluasi bulanan
  low_rank_streak: number;
  joined_week: Week;
  /** Agensi yang menolak transfer trainee ini → minggu boleh mencoba lagi. */
  transfer_block?: Record<ID, Week>;
  visual_base: number; // visual awal (maks +5 lewat styling)
  /** Grup yang pernah diikuti (untuk alumni & reuni). */
  past_groups?: ID[];
  hiatus_weeks: number;
  military_done: boolean;
  /** Julukan dari fans, menempel seumur karier. */
  nickname?: import('./brand').Nickname;
  /** Duel trainee: [menang, kalah]. */
  duels?: [number, number];
  /** Jumlah pekerjaan individu tahun ini (drama, OST, MC, …) untuk award film/variety. */
  /** Karya tahun ini untuk nominasi award: jenis tawaran + 'produce', 'lyrics', 'choreo', 'content', 'collab', 'global', 'cover', 'charity'. */
  year_works?: Partial<Record<string, number>>;
  /** Karya sepanjang karier (tidak direset tiap tahun). */
  career_works?: Partial<Record<string, number>>;
  /** Sesi latihan langsung minggu ini. */
  sessions?: { week: Week; n: number };
  pills_used?: { week: Week; n: number };
  /** Outfit per situasi: harian (gedung), latihan, panggung (promosi & pertunjukan). */
  style_slots?: Partial<Record<StyleSlot, string | null>>;
  /** Riwayat brand ambassador. */
  /** Keinginan yang pernah disampaikan (hindari berulang). */
  wish_history?: string[];
  /** Jadwal latihan otomatis berganti tiap minggu (default aktif; mati bila jadwal diatur manual). */
  auto_train?: boolean;
  auto_recent?: StatKey[];
  /** Hiatus atas keputusan agensi (bukan karena cedera/burnout). */
  hiatus_voluntary?: boolean;
  /** Aplikasi pesan berbayar fiktif StarChat. */
  starchat?: { subs: number; since: Week };
  brand_history?: { brand_id: string; start: Week; end: Week; status: 'active' | 'done' | 'terminated' }[];
}

export interface FanBase {
  general: number;
  casual: number;
  core: number;
  by_member: Record<ID, number>;
  by_country: Record<Market, number>;
  /** Fokus wilayah grup: fans tanpa wilayah tertentu (promosi, SNS, music show) mengalir ke sini. */
  focus?: GroupFocus;
  loyalty: number;
  mood: number;
}

export const GROUP_FOCUS = ['KR', 'JP', 'CN', 'GLOBAL'] as const;
export type GroupFocus = (typeof GROUP_FOCUS)[number];
export type GroupStatus = 'predebut' | 'active' | 'hiatus' | 'disbanded';
export type GroupType = 'group' | 'unit' | 'solo' | 'project';

export interface Group {
  /** Idol group (default) atau band (instrumen menggantikan dance di panggung). */
  style?: 'idol' | 'band';
  id: ID;
  agency_id: ID;
  name: string;
  type: GroupType;
  member_ids: ID[];
  fandom_name: string;
  official_colors: string[];
  identity_concept: Concept;
  logo_style: number;
  lightstick: import('@/sprites/assets').LightstickShape;
  /** Lightstick rakitan atelier; menggantikan bentuk bawaan. */
  stick?: import('@/sprites/atelier').StickDesign;
  debut_week: Week | null;
  /** Minggu debut Jepang (rilis format Jepang pertama). */
  jp_debut_week?: Week;
  /** Minggu debut global (rilis pasar global pertama). */
  global_debut_week?: Week;
  /** Pasar tempat grup pertama kali debut. */
  debut_market?: ReleaseMarket;
  status: GroupStatus;
  fans: FanBase;
  buzz: number; // 0–100
  /** Identitas era & kotak album yang sedang dipakai. */
  era?: import('./brand').Era;
  box?: import('./brand').AlbumBox;
  trophies: number;
  release_ids: ID[];
  positions: Record<ID, Position[]>;
  relations: Record<string, number>; // kunci "a|b"
  last_release_week: Week | null;
  /** Manajer artis yang mengurus grup ini (data/managers.json). */
  manager_id?: string;
  /** Rencana promosi manajer yang sudah disetujui, dijalankan tiap minggu sampai `until`. */
  manager_plan?: { kinds: string[]; shows: ShowId[]; until: Week };
  /** Manajer baru mengajukan lagi mulai minggu ini (per jenis). */
  manager_wait?: Partial<Record<ManagerProposal['kind'] | 'next' | 'job', Week>>;
  predebut?: { kind: 'cover' | 'reality' | 'showcase'; weeks_left: number; quality: number };
  preset_outfit_id?: string;
  rival_ids: ID[];
  /** Artis luar negeri (data/overseas_artists.json) — hanya muncul untuk kolaborasi. */
  overseas_id?: string;
  /** Hiatus grup sampai minggu ini (keputusan agensi). */
  hiatus_until?: Week;
  disband_week?: Week;
  reunion_week?: Week;
  /** Fan club resmi (angkatan terakhir). */
  fanclub?: { gen: number; members: number; week: Week; tier: 'basic' | 'premium' };
  contract_end_week: Week | null;
  /** Project group dari survival show: bagi hasil untuk agensi asal anggota. */
  project_shares?: Record<ID, number>;
  /** Minggu akhir kontrak yang sudah ditawarkan perpanjangan (agar tidak ditanya dua kali). */
  renewal_asked?: Week;
  year_points: number;
  rookie_year: number | null;
}

export interface ComebackScore {
  song: number;
  perform: number;
  visual: number;
  trend: number;
  fandom: number;
  buzz: number;
  competition: number;
  total: number;
  grade: 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';
  notes: { key: string; vars?: Record<string, string | number> }[];
}

export type ReleaseFormat = 'digital_single' | 'single' | 'mini' | 'full' | 'repackage' | 'ost' | 'japanese';

export interface Release {
  id: ID;
  group_id: ID;
  agency_id: ID;
  title: string;
  format: ReleaseFormat;
  tracks: number;
  concept: Concept;
  theme: string;
  genre: Genre;
  release_week: Week;
  score: ComebackScore;
  decay: number;
  streams_total: number;
  physical_total: number;
  first_week_sales: number;
  /** Pre-order album fisik (atau pre-save untuk digital) sebelum rilis. */
  preorders?: number;
  weekly_streams: number[];
  weekly_sales: number[];
  /** Riwayat mingguan untuk dashboard hasil rilis (hanya rilis pemain). 0 = di luar chart. */
  weekly_rank?: number[];
  weekly_global_rank?: number[];
  weekly_mv?: number[];
  peak: Partial<Record<ChartId, number>>;
  mv_views: number;
  wins: number;
  show_wins: Partial<Record<ShowId, number>>;
  collab_id?: ID;
  /** Grup lain yang ikut di lagu kolaborasi (ditampilkan "A × B" di chart & lainnya). */
  partner_group_ids?: ID[];
  /** Idol yang mewakili sisi solo di lagu kolab (kredit memakai nama idol, bukan grup). */
  side_idols?: ID[];
  /** Idol yang memproduseri lagu (demo buatan sendiri). */
  producer_id?: ID;
  /** Single pre-release untuk produksi ini (id produksi). */
  pre_release_of?: ID;
  /** Pasar rilis (Korea / Jepang / global). */
  market?: ReleaseMarket | 'CN';
  /** Kotak album & identitas era saat dirilis. */
  box?: import('./brand').AlbumBox;
  era?: import('./brand').Era;
  plagiarism?: boolean;
  revenue: number;
  cover_seed: number;
  /** Aransemen berlapis buatan pemain. */
  tune?: import('./craft').Tune;
  focus?: ReleaseFocus;
  feat?: { idol_id: ID; pop: number };
}

export const CHARTS = ['melodyon', 'cirque', 'hansales', 'global', 'hoshizora', 'qinyue', 'worldwide'] as const;
/** Pengelompokan chart per wilayah untuk layar Chart. */
export const CHART_REGIONS = { KR: ['melodyon', 'cirque', 'hansales'], JP: ['hoshizora'], CN: ['qinyue'], GLOBAL: ['worldwide', 'global'] } as const;
export type ChartId = (typeof CHARTS)[number];
export const SHOWS = ['show_stage', 'champion_hour', 'm_live', 'pop_pulse', 'sat_beat', 'sunday_stage'] as const;
export type ShowId = (typeof SHOWS)[number];

export interface ChartEntry {
  release_id: ID;
  value: number;
  rank: number;
  prev_rank: number | null;
}

export interface Production {
  id: ID;
  group_id: ID;
  format: ReleaseFormat;
  stage: number; // 1–8 (8 = promosi setelah rilis)
  weeks_in_stage: number;
  /** Aransemen berlapis buatan pemain (menambah skor rilis sampai +4). */
  tune?: import('./craft').Tune;
  started_week: Week;
  title: string;
  demo?: { genre: Genre; quality: number; hook: number; composer: string; cheap: boolean; member_id?: ID };
  concept?: Concept;
  theme?: string;
  line_distribution?: Record<ID, number>;
  choreo_difficulty?: number;
  /** Koreografer yang dipilih (data/production_staff.json). */
  choreographer?: string;
  styling?: { stylist_tier: number; versions: number; /** Konsep visual (urutan FLAVORS). */ look?: number; outfit_id?: string; outfits?: Record<ID, string> };
  mv?: { tier: number; location: string; director?: string };
  prerelease?: Partial<Record<'spoiler' | 'photos' | 'teaser' | 'medley' | 'track_film' | 'mv_teaser' | 'countdown_live' | 'challenge', boolean>>;
  spent: number;
  /** Fokus hasil rilis: penjualan album, views MV, atau peringkat chart (streaming). */
  focus?: ReleaseFocus;
  /** Artis tamu (featuring) dari agensi lain. */
  feat?: { idol_id: ID; fee: number; pop: number };
  /** Pasar rilis: Korea (default), Jepang, atau global (berbahasa Inggris). */
  market?: ReleaseMarket;
  /** Single pre-release N minggu (1–3) sebelum rilis penuh; 0/undefined = tanpa. */
  pre_weeks?: number;
  pre_release_id?: ID;
  pre_title?: string;
  /** Digarap manajer: konsep & tema dari proposal yang disetujui + batas anggaran. */
  managed?: { budget: ManagerBudget; concept: Concept; theme: string };
}

export const MANAGER_BUDGETS = ['save', 'standard', 'premium'] as const;
export type ManagerBudget = (typeof MANAGER_BUDGETS)[number];
/** Usulan manajer yang menunggu persetujuan pemain. */
export type ManagerProposal = { id: ID; group_id: ID; created: Week; expires: Week; idea: number } & (
  | { kind: 'comeback'; format: ReleaseFormat; title: string; concept: Concept; theme: string; market: ReleaseMarket; reason: 'debut' | 'trend' | 'identity' }
  | { kind: 'promo'; kinds: string[]; shows: ShowId[]; weeks: number; reason: 'release' | 'idle' }
  | { kind: 'concert'; venue: VenueId; market: Market; price: number; reason: 'stage' }
  | { kind: 'collab'; offer: CollabOffer; reason: 'collab' }
  | { kind: 'brand'; offer: import('./brands').BrandOffer; option: number; reason: 'brand' }
);

export const RELEASE_MARKETS = ['KR', 'JP', 'GLOBAL'] as const;
export type ReleaseMarket = (typeof RELEASE_MARKETS)[number];

export const RELEASE_FOCUS = ['balanced', 'sales', 'mv', 'chart'] as const;
export type ReleaseFocus = (typeof RELEASE_FOCUS)[number];

export interface Agency {
  id: ID;
  is_player: boolean;
  name: string;
  tier: 'big' | 'mid' | 'small' | 'foreign' | 'player' | 'overseas' | 'jp';
  personality?: 'aggressive' | 'perfectionist' | 'opportunist' | 'specialist';
  specialty_concepts?: Concept[];
  money: number;
  reputation: number;
  level: number;
  exp: number;
  facilities: Record<FacilityId, number>;
  staff: Record<StaffRole, number>;
  color: string;
  bankrupt: boolean;
  negative_weeks: number;
  founded_week: Week;
  loans: { id: ID; principal: number; rate: number }[];
  relation: number; // relasi dengan agensi pemain (−100..100)
  trainee_target: number;
  /** Pasar asal agensi luar negeri (mis. 'CN' untuk agensi C-pop). */
  home?: Market;
}

export interface FeedPost {
  id: ID;
  week: Week;
  kind: 'fan' | 'netizen' | 'news' | 'trend' | 'official';
  key: string;
  vars: Record<string, string | number>;
  group_id?: ID;
  idol_id?: ID;
  likes: number;
  seed: number;
}

export interface Choice {
  id: string;
  key: string;
}

export interface GameEvent {
  id: ID;
  week: Week;
  type: string;
  key: string;
  vars: Record<string, string | number>;
  choices: Choice[];
  resolved?: string;
  deadline: Week;
  idol_id?: ID;
  group_id?: ID;
  severity?: number;
  truth?: boolean;
  /** Hasil kejadian cerita: perubahan fans, uang, dll. (ditampilkan setelah memilih). */
  outcome?: { fans: number; money: number; buzz: number; ok?: boolean };
}

export interface Offer {
  id: ID;
  idol_id: ID;
  kind: 'drama' | 'ost' | 'mc' | 'model' | 'cf' | 'musical' | 'variety' | 'radio' | 'movie' | 'web_drama' | 'dj' | 'voice' | 'magazine' | 'reality' | 'fashion_week';
  fee: number;
  created?: Week;
  weeks: number;
  fame: number;
  expires_week: Week;
  active_until?: Week;
}

/** Id jenis kolaborasi dari data/collabs.json (mis. 'feat', 'duet', 'remix', 'game_ost'). */
export type CollabType = string;
/** Opsi produksi lagu kolaborasi. */
export interface CollabProd {
  genre: Genre;
  concept: Concept;
  format: 'digital_single' | 'single';
  /** Anggaran MV 0–3 (tanpa MV → sinematik). */
  mv: number;
  focus: ReleaseFocus;
  lang: 'ko' | 'en' | 'ja' | 'mix';
}
export interface CollabOffer {
  id: ID;
  type: CollabType;
  their_group: ID;
  their_idol?: ID;
  my_group: ID;
  my_idol?: ID;
  profit_split: number;
  expires: Week;
}

export interface Collab {
  id: ID;
  type: CollabType;
  proposer_agency: ID;
  partner_agency: ID;
  group_ids: ID[];
  profit_split: number; // porsi pemain 0–1
  cost_split: number;
  status: 'proposed' | 'countered' | 'accepted' | 'rejected' | 'in_production' | 'released';
  week: Week;
  ready_week?: Week;
  counter?: { profit_split: number };
  result?: { fans_gain: number; buzz: number; revenue: number; fan_war: boolean };
  /** Rilisan lagu hasil kolab (feat/unit/overseas). */
  release_id?: ID;
  /** Sisi kolab: grup, atau satu idol (solo) dari grup itu. */
  sides?: { group_id: ID; idol_id?: ID }[];
  prod?: CollabProd;
  /** Kolab yang ditawarkan NPC kepada kita. */
  from_npc?: boolean;
}

export interface Concert {
  id: ID;
  group_id: ID;
  venue: VenueId;
  market: Market;
  week: Week;
  shows: number;
  ticket_price: number;
  /** Bagian pendapatan tiket untuk idol (0–0,6); sisanya untuk agensi. */
  idol_share?: number;
  result?: { attendance: number; capacity: number; revenue: number; merch: number; fans_gain: number; perf: number; idol_pay?: number; /** Bagian agensi rekanan (konser label). */ partner_pay?: number };
  /** Tur agensi: semua grup yang tampil (group_id = grup pertama). */
  group_ids?: ID[];
  tour_id?: ID;
  /** Urutan lagu pilihan pemain. */
  setlist?: ID[];
  night?: import('./brand').Night;
}
export interface Tour {
  id: ID;
  kind: 'world' | 'agency' | 'label';
  name: string;
  group_ids: ID[];
  concert_ids: ID[];
  start_week: Week;
  /** Porsi biaya yang ditanggung pemain (konser yang diajukan rekanan). */
  cost_share?: number;
  done?: { attendance: number; capacity: number; profit: number; fans_gain: number };
}
export const VENUE_LIST = ['cafe_live', 'rooftop', 'club', 'hall', 'univ_festival', 'theater', 'jp_hall', 'gymnasium', 'eu_hall', 'open_air', 'arena', 'us_arena', 'dome', 'jp_dome', 'stadium', 'online', 'asia_tour', 'world_tour', 'cn_arena', 'cn_stadium', 'sea_stadium', 'us_theater', 'eu_arena', 'eu_stadium'] as const;
export type VenueId = (typeof VENUE_LIST)[number];

export type WorkMetric = 'copies' | 'rating' | 'views' | 'audience' | 'streams' | 'listeners' | 'sales' | 'impressions';
export type WorkGrade = 'flop' | 'normal' | 'good' | 'hit';
export interface WorkResult {
  id: ID;
  week: Week;
  /** Jenis kegiatan: kind tawaran, id gig, atau 'brand_launch' / 'brand_final'. */
  kind: string;
  title: string;
  idol_ids: ID[];
  group_id?: ID;
  brand_id?: string;
  metric: WorkMetric;
  value: number;
  /** Metrik kedua (mis. penayangan online untuk drama, kenaikan penjualan % untuk brand). */
  value2?: number;
  metric2?: WorkMetric | 'lift';
  grade: WorkGrade;
  fee: number;
}

export type RenewalStance = 'agree' | 'fee' | 'share' | 'shorter' | 'refuse';
export interface RenewalTalk {
  agency_id: ID;
  idol_ids: ID[];
  stance: RenewalStance;
  /** Biaya perpanjangan yang diminta agensi. */
  fee: number;
  /** Tambahan bagi hasil yang diminta (0–0,15). */
  share_bonus: number;
  max_years?: number;
  counters: number;
  result: 'pending' | 'agreed' | 'left';
  last?: 'counter_ok' | 'counter_fail' | 'counter_angry' | 'persuade_ok' | 'persuade_fail';
}
export interface ProjectRenewal {
  group_id: ID;
  status: 'offer' | 'talks';
  years: number;
  talks: RenewalTalk[];
  snoozed_week?: Week;
}

export interface AwardResult {
  year: number;
  ceremony: string;
  category: string;
  winner_group: ID;
  winner_release?: ID;
  /** Pemenang perorangan (award film/variety/fans). */
  winner_idol?: ID;
  nominees: ID[];
  /** Nominasi perorangan (kategori idol). */
  nominee_idols?: ID[];
  /** 3 besar nominasi beserta skor (untuk scene upacara). */
  top?: { group: ID; idol?: ID; release?: ID; score: number }[];
}

export interface SurvivalContestant {
  idol_id: ID;
  agency_id: ID;
  score: number;
  eliminated_round: number | null;
  rank: number;
  /** Suara fans kumulatif. */
  votes?: number;
  /** Poin peringkat: suara × skill × grade. */
  points?: number;
  prev_rank?: number;
  /** Grade evaluasi level awal A–F. */
  grade?: 'SS' | 'S' | 'A' | 'B' | 'C' | 'D' | 'F';
  /** Skor misi terakhir (0–100). */
  mission?: number;
  /** Episode saat tereliminasi (untuk tampilan). */
  out_episode?: number;
}

export type SurvivalMission = 'grade' | 'variety' | 'group' | 'position' | 'concept' | 'final';

export interface SurvivalShow {
  year: number;
  registered: ID[]; // idol pemain
  contestants: SurvivalContestant[];
  round: number; // 0 = belum mulai, 1–4 (tahap eliminasi)
  strategy: 'balanced' | 'screen_time' | 'skill';
  project_group_id?: ID;
  /** Musim girl group atau boy group (bergantian tiap tahun). */
  gender?: 'female' | 'male';
  episode?: number; // 0–12
  /** Tingkat dukungan promosi pemain 0–3 (biaya per episode). */
  support?: number;
  /** Jumlah line-up debut musim ini. */
  final_size?: number;
  /** Ringkasan episode terakhir. */
  last?: { episode: number; mission: SurvivalMission; mvp?: ID; cut?: number };
}

export interface MonthReport {
  year: number;
  month: number;
  income: Record<string, number>;
  expense: Record<string, number>;
  money_end: number;
}

export interface GameState {
  version: number;
  seed: number;
  week: Week;
  player_agency_id: ID;
  agencies: Record<ID, Agency>;
  idols: Record<ID, Idol>;
  groups: Record<ID, Group>;
  releases: Record<ID, Release>;
  productions: Record<ID, Production>;
  npc_plans: { agency_id: ID; group_id: ID; week: Week; quality: number; concept: Concept; genre: Genre; title?: string; creation_id?: ID }[];
  candidates: ID[];
  /** Audisi agensi yang sedang berjalan & hasil terakhir (untuk pop-up). */
  audition?: import('./recruit').Audition | null;
  audition_result?: ID[] | null;
  charts: Partial<Record<ChartId, { week: Week; entries: ChartEntry[] }>>;
  show_results: { week: Week; show: ShowId; winner_release: ID; scores: { release_id: ID; score: number }[] }[];
  /** Acara musik yang dihadiri pemain minggu ini, per grup. */
  show_attendance: Record<ID, ShowId[]>;
  /** Kegiatan promosi grup minggu ini. */
  group_promo: Record<ID, ('busking' | 'live' | 'challenge' | 'radio' | 'content' | 'magazine' | 'variety' | 'fansign' | 'festival' | 'fanmeeting')[]>;
  trends: Record<Market, { concepts: Record<string, number>; genres: Record<string, number>; next_shift: Week }>;
  feed: FeedPost[];
  events: GameEvent[];
  offers: Offer[];
  collabs: Record<ID, Collab>;
  concerts: Concert[];
  awards: AwardResult[];
  award_stage: Record<ID, boolean>; // special stage disiapkan
  /** Barang merch yang dijual tiap grup & penjualan minggu lalu. */
  merch_lines?: Record<ID, string[]>;
  merch_last?: { group_id: ID; item: string; units: number; profit: number }[];
  /** Pasar demo lagu: tawaran minggu ini & koleksi demo milik agensi. */
  demo_offers?: import('./demos').DemoItem[];
  demo_library?: import('./demos').DemoItem[];
  /** Kejadian chart aktif (viral, OST, skandal, ...) yang mengubah streaming lagu. */
  chart_events?: { id: ID; release_id: ID; kind: string; mult: number; weeks_left: number; start: number; sign: 1 | -1 }[];
  /** Undangan musim survival (pendaftaran trainee). */
  survival_invite?: { year: number; gender: 'female' | 'male'; status: 'pending' | 'accepted' | 'declined' } | null;
  /** Keputusan grup proyek survival yang berisi trainee pemain: kelola sendiri atau tidak (+ lama kontrak). */
  /** Grup pemain yang dipilih aktif (maks 2); grup lain diam. */
  focus_groups?: ID[];
  /** Tawaran kolaborasi dari agensi NPC / artis luar negeri. */
  collab_offers?: CollabOffer[];
  tours?: Tour[];
  fan_moments?: import('./fanlife').FanMoment[];
  /** Kampanye voting fans: grup → minggu kampanye. */
  vote_campaign?: Record<ID, Week>;
  /** Isi stamina otomatis di akhir minggu (default aktif). */
  auto_stamina?: boolean;
  /** Artis Jepang & global sudah dibuat aktif. */
  regional_v1?: boolean;
  cn_v1?: boolean;
  /** Antrean pop-up berita pengumuman (hiatus, kembali, kontrak grup proyek berakhir). */
  news_popups?: { id: ID; kind: 'hiatus_start' | 'hiatus_end' | 'project_end' | 'project_renew' | 'disband' | 'kicked'; vars: Record<string, string | number>; group_id?: ID; idol_id?: ID; week: Week }[];
  idol_wishes?: import('./wishes').IdolWish[];
  last_wish?: { idol_id: ID; wish: string; gains: Partial<Record<StatKey, number>>; accepted: boolean; demo_id?: ID; creation_id?: ID } | null;
  /** Karya ciptaan member & tawaran beli dari grup lain. */
  creations?: import('./creations').Creation[];
  /** Reaksi fans/publik terakhir atas pengumuman konsep / materi pre-rilis (pop-up). */
  reaction_popup?: import('./reactions').Reaction | null;
  /** Pop-up tahap eliminasi survival (bila trainee pemain ikut). */
  /** Saham pemain di agensi lain (0–1). */
  holdings?: Record<ID, number>;
  /** Label induk milik pemain. */
  label?: { name: string; color: string; logo: number; founded_week: number; members: ID[]; /** Jawaban ajakan konser label. */ replies?: Record<ID, { ok: boolean; until: Week }>; /** Agensi yang menolak: bisa diajak lagi mulai minggu ini. */ blocks?: Record<ID, Week> } | null;
  label_requests?: import('./label').LabelRequest[];
  /** Kanal berita. */
  articles?: import('./news').Article[];
  news_seq?: number;
  /** Dunia Idol: siaran langsung, chat, surat fans, album, alumni, reuni, semesta MV, lelang, olahraga, kafe, teman, warisan. */
  hub?: import('./hub').Hub;
  manager_proposals?: ManagerProposal[];
  survival_popup?: { episode: number; cut: number } | null;
  creation_offer?: import('./creations').CreationOffer | null;
  creation_nego?: 'sold' | 'declined' | 'countered' | 'walked' | null;
  survival_deal?: { group_id: ID; year: number; status: 'pending' | 'managed' | 'external'; years?: number } | null;
  /** Kontrak grup proyek berakhir: anggota dari agensi lain yang bisa ditawari kontrak trainee. */
  project_end_offer?: { group_id: ID; group_name: string; idol_ids: ID[] } | null;
  /** Perpanjangan kontrak grup proyek survival + negosiasi dengan agensi asal trainee. */
  project_renewal?: ProjectRenewal | null;
  /** Selebritas fiktif non-idol & brand reputasi bulanan. */
  celebs?: import('./reputation').Celeb[];
  brand_rep?: import('./reputation').BrandRep | null;
  /** Undangan upacara award minggu ini: hadir atau tidak. */
  award_invite?: { ceremony: string; week: number; group_ids: ID[]; idol_ids: ID[]; status: 'pending' | 'accepted' | 'declined'; attend_groups?: ID[]; attend_idols?: ID[] } | null;
  /** Hasil kegiatan individu/grup (penjualan majalah, rating drama, penonton film, penjualan brand, dll.). */
  work_results?: WorkResult[];
  /** ID hasil kegiatan yang belum dilihat (pop-up). */
  work_popups?: ID[];
  survival: SurvivalShow | null;
  /** Unit merch terjual di toko agensi, 8 minggu terakhir. */
  shop_sales?: number[];
  /** Rencana kerja berbayar minggu ini (direset tiap minggu) & riwayat. */
  /** Promosi khusus dari tawaran yang diterima minggu ini (per grup). */
  promo_extra?: Record<ID, string[]>;
  promo_offers?: { id: ID; kind: 'promo' | 'gig'; ref: string; target: 'group' | 'solo'; target_id: ID; fee: number; expires: Week; created: Week }[];
  gig_plan?: { group: Record<ID, string[]>; solo: Record<ID, string[]> };
  gig_log?: { week: Week; kind: 'group' | 'solo'; id: ID; gig: string; fee: number; great: boolean }[];
  brand_offers?: { id: ID; brand_id: string; idol_id: ID; weeks: number; fee_week: number; expires: Week; options?: { weeks: number; fee_week: number }[]; created?: Week }[];
  brand_deals?: { id: ID; brand_id: string; idol_id: ID; start: Week; end: Week; fee_week: number }[];
  /** Relasi antar idol satu agensi (kunci 'idA|idB'). */
  bonds?: Record<string, { rel: number; dating?: boolean; since?: number; public?: boolean }>;
  /** Hasil sesi latihan langsung terakhir (untuk popup poin di layar). */
  last_pill?: { idol_id: ID; pill_id: string; gains: Partial<Record<StatKey, number>> };
  last_session?: { idol_id: ID; room: string; grade: 'good' | 'great' | 'perfect'; gains: Partial<Record<StatKey, number>> };
  achievements: Record<string, Week>;
  unlocked_themes: string[];
  owned_items: Record<string, number>;
  /** Gacha outfit: total tarikan, hitungan pity Legendary, hasil tarikan terakhir. */
  gacha?: { pulls: number; pity: number; last: { id: string; rarity: string; dupe: boolean; refund: number }[] };
  ledger: MonthReport[];
  month_income: Record<string, number>;
  month_expense: Record<string, number>;
  log: { week: Week; key: string; vars: Record<string, string | number> }[];
  counters: { uid: number; sold_out: number; trophies_total: number };
  options: { realism_military: boolean; offline_stamina: boolean };
  last_report?: WeekReport;
}

export interface WeekReport {
  week: Week;
  money_delta: number;
  fans_delta: number;
  lines: { key: string; vars: Record<string, string | number>; group_id?: ID }[];
  new_events: ID[];
  month_report?: MonthReport;
  evaluation?: { idol_id: ID; score: number; rank: number }[];
}
