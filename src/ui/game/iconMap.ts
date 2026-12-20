// Ikon untuk kunci laporan/log, jenis event, aktivitas, dan pencapaian — agar daftar tidak hanya tulisan.
import type { Activity } from '@/engine';

const KEY_ICONS: [RegExp, string][] = [
  [/award|daesang|rookie/i, 'trophy'],
  [/showWin|encore|win/i, 'trophy'],
  [/chart|trend/i, 'chart'],
  [/concert|festival|fanmeeting/i, 'concert'],
  [/release|released|production|predebut|album/i, 'album'],
  [/fansign|fan|bond|crush|dating/i, 'heart'],
  [/variety|radio|magazine|busking|challenge|live/i, 'tv'],
  [/brand|offer|sponsor|endorse/i, 'crown'],
  [/shop|merch/i, 'gift'],
  [/money|loan|bankrupt|negative/i, 'money'],
  [/injur|burnout|hiatus|recovered|military/i, 'stamina'],
  [/survival|projectGroup|projectEnd/i, 'pyramid'],
  [/recruit|sign|candidate|trainee/i, 'user'],
  [/collab/i, 'collab'],
  [/level|achievement|unlock/i, 'star'],
  [/facility|staff/i, 'building'],
  [/outfit/i, 'outfit'],
  [/group|debut|disband|renewal/i, 'fans'],
  [/evaluation/i, 'contract'],
  [/promoReset/i, 'calendar'],
  [/scandal|blunder|leak|conflict/i, 'alert'],
];

export function iconForKey(key: string): string {
  for (const [re, ic] of KEY_ICONS) if (re.test(key)) return ic;
  return 'info';
}

export const EVENT_ICON: Record<string, string> = {
  brand: 'crown', composer: 'music', conflict: 'alert', fan_request: 'heart', fancam: 'camera', homesick: 'home', sponsor: 'money',
  stress_talk: 'mood', crush: 'heart', dating_rumor: 'news', dating: 'news', live_blunder: 'alert', old_post: 'sns', plagiarism: 'alert',
  leak: 'alert', sasaeng: 'alert', bullying: 'alert', renewal: 'contract', award_outfit: 'outfit',
};

export const ACTIVITY_ICON: Record<Activity, string> = {
  rest: 'home', vocal: 'mic', dance: 'dance-shoe', rap: 'music', stage: 'star', songwriting: 'contract', producing: 'album',
  variety: 'tv', acting: 'film', mc: 'radio', lang_ja: 'plane', lang_en: 'plane', lang_zh: 'plane', styling: 'outfit',
  gym: 'stamina', counseling: 'mood', promo: 'camera', guitar: 'music', keyboard: 'music', drum: 'music', bass: 'music',
};

export const ACTIVITY_GROUPS: { key: string; items: Activity[] }[] = [
  { key: 'actgrp.train', items: ['vocal', 'dance', 'rap', 'stage'] },
  { key: 'actgrp.create', items: ['songwriting', 'producing', 'styling'] },
  { key: 'actgrp.media', items: ['variety', 'acting', 'mc', 'promo'] },
  { key: 'actgrp.inst', items: ['guitar', 'keyboard', 'drum', 'bass'] },
  { key: 'actgrp.lang', items: ['lang_ja', 'lang_en', 'lang_zh'] },
  { key: 'actgrp.care', items: ['rest', 'gym', 'counseling'] },
];

export const ACH_ICON: Record<string, string> = {
  three_trainees: 'user', debut: 'star', chart_top10: 'chart', chart_no1: 'crown', first_win: 'trophy', triple_crown: 'crown', trophies_10: 'trophy',
  all_kill: 'chart', chart_reverse: 'arrow-up', million_seller: 'disc', fans_100k: 'fans', fans_1m: 'heart', first_concert: 'concert', sold_out_10: 'ticket',
  stadium: 'concert', world_tour: 'plane', first_collab: 'collab', global_entry: 'plane', scandal_survived: 'alert', rookie_award: 'trophy', daesang: 'crown',
  survival_debut: 'pyramid', renewal: 'contract', achiever: 'star',
};
