'use client';
import { calendar } from '@/engine';
import { balance } from '@/engine/core';
import { THEMES } from '@/engine/comeback';
import { unlocksAt } from '@/engine/levels';
import { useGame } from '@/game/store';
import { Card, PageTitle, PxIcon, Tag, useGameT } from '@/ui/game/kit';

const ACH = ['three_trainees', 'debut', 'chart_top10', 'chart_no1', 'first_win', 'triple_crown', 'trophies_10', 'all_kill', 'chart_reverse', 'million_seller', 'fans_100k', 'fans_1m', 'first_concert', 'sold_out_10', 'stadium', 'world_tour', 'first_collab', 'global_entry', 'scandal_survived', 'rookie_award', 'daesang', 'survival_debut', 'renewal', 'achiever'];

export default function AchievementsPage() {
  const { t } = useGameT();
  const s = useGame((x) => x.state)!;
  const a = s.agencies[s.player_agency_id]!;
  const levels = Object.keys(balance.levels.unlocks).map(Number);
  return (
    <div className="flex flex-col gap-3">
      <PageTitle icon="crown">{t('nav.achievements')}</PageTitle>
      <Card>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {ACH.map((id) => {
            const w = s.achievements[id];
            return (
              <div key={id} className={`flex items-center gap-2 p-2 ${w ? 'bg-violet' : 'bg-night/60 opacity-60'}`}>
                <PxIcon name={w ? 'trophy' : 'lock'} />
                <div><b>{t(`ach.${id}`)}</b>{w && <div className="text-sm text-lilac">{calendar(w).year}-{calendar(w).month}</div>}</div>
              </div>
            );
          })}
        </div>
      </Card>
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('achv.levels')}</h2>
        <ul className="grid gap-1">
          {levels.map((l) => <li key={l} className={a.level >= l ? 'text-mint' : 'text-lilac'}>Lv {l}: {unlocksAt(l).map((f) => t(`feature.${f}`)).join(', ')}</li>)}
        </ul>
      </Card>
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('achv.themes')}</h2>
        <div className="flex flex-wrap gap-1">{THEMES.filter((x) => x.unlock).map((x) => <Tag key={x.id} tone={s.unlocked_themes.includes(x.id) ? 'mint' : 'violet'}>{t(`theme.${x.id}`)}{s.unlocked_themes.includes(x.id) ? '' : ' 🔒'}</Tag>)}</div>
      </Card>
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('achv.history')}</h2>
        <ul className="text-sm">{s.awards.filter((x) => (x.winner_idol ? s.idols[x.winner_idol]?.agency_id : s.groups[x.winner_group]?.agency_id) === s.player_agency_id).map((x, k) => <li key={k}>🏆 {t(`award.${x.category}`)} · {t(`ceremony.${x.ceremony}`)} {x.year} · {x.winner_idol ? s.idols[x.winner_idol]?.stage_name : s.groups[x.winner_group]?.name}</li>)}</ul>
      </Card>
    </div>
  );
}
