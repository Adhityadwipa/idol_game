'use client';
import { calendar } from '@/engine';
import { idolTag } from '@/engine/idol';
import { balance } from '@/engine/core';
import { THEMES } from '@/engine/comeback';
import { unlocksAt } from '@/engine/levels';
import { useGame } from '@/game/store';
import { Card, PageTitle, PxIcon, Tag, useGameT } from '@/ui/game/kit';
import { ACH_ICON, iconForKey } from '@/ui/game/iconMap';

const ACH = ['three_trainees', 'debut', 'chart_top10', 'chart_no1', 'first_win', 'triple_crown', 'trophies_10', 'all_kill', 'chart_reverse', 'million_seller', 'fans_100k', 'fans_1m', 'first_concert', 'sold_out_10', 'stadium', 'world_tour', 'first_collab', 'global_entry', 'scandal_survived', 'rookie_award', 'daesang', 'survival_debut', 'renewal', 'achiever'];

export default function AchievementsPage() {
  const { t } = useGameT();
  const s = useGame((x) => x.state)!;
  const a = s.agencies[s.player_agency_id]!;
  const levels = Object.keys(balance.levels.unlocks).map(Number);
  const got = ACH.filter((id) => s.achievements[id]).length;
  const myAwards = s.awards.filter((x) => (x.winner_idol ? s.idols[x.winner_idol]?.agency_id : s.groups[x.winner_group]?.agency_id) === s.player_agency_id);
  return (
    <div className="flex flex-col gap-3">
      <PageTitle icon="crown" right={<Tag tone="gold">{got}/{ACH.length}</Tag>}>{t('nav.achievements')}</PageTitle>
      <Card>
        <div className="mb-2 h-2 bg-night" aria-hidden><div className="h-full bg-gold" style={{ width: `${(got / ACH.length) * 100}%` }} /></div>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
          {ACH.map((id) => {
            const w = s.achievements[id];
            return (
              <div key={id} className={`flex min-h-24 flex-col items-center justify-center gap-1 border-2 p-1.5 text-center ${w ? 'border-gold bg-violet' : 'border-violet bg-night/60'}`} title={t(`ach.${id}`)}>
                <span className={w ? '' : 'opacity-40 grayscale'}><PxIcon name={ACH_ICON[id] ?? 'trophy'} scale={3} /></span>
                <span className={`text-xs leading-tight ${w ? 'font-bold' : 'text-lilac'}`}>{t(`ach.${id}`)}</span>
                {w ? <span className="text-xs text-gold">{calendar(w).year}-{calendar(w).month}</span> : <PxIcon name="lock" />}
              </div>
            );
          })}
        </div>
      </Card>
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('achv.levels')}</h2>
        <ol className="flex flex-col gap-1">
          {levels.map((l) => {
            const on = a.level >= l;
            return (
              <li key={l} className="flex items-start gap-2">
                <span className={`grid h-9 w-9 shrink-0 place-items-center border-2 text-sm font-bold ${on ? 'border-gold bg-gold text-[#1b1429]' : 'border-violet bg-night text-lilac'}`}>{l}</span>
                <div className="flex flex-wrap gap-1 pt-1">
                  {unlocksAt(l).map((f) => (
                    <span key={f} className={`flex items-center gap-1 border px-1.5 py-0.5 text-xs ${on ? 'border-mint bg-night/70' : 'border-violet bg-night/40 text-lilac'}`}>
                      <PxIcon name={on ? iconForKey(f) : 'lock'} /> {t(`feature.${f}`)}
                    </span>
                  ))}
                </div>
              </li>
            );
          })}
        </ol>
      </Card>
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('achv.themes')}</h2>
        <div className="flex flex-wrap gap-1">{THEMES.filter((x) => x.unlock).map((x) => <Tag key={x.id} tone={s.unlocked_themes.includes(x.id) ? 'mint' : 'violet'}>{s.unlocked_themes.includes(x.id) ? '♪ ' : '🔒 '}{t(`theme.${x.id}`)}</Tag>)}</div>
      </Card>
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('achv.history')}</h2>
        {myAwards.length ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {myAwards.map((x, k) => (
              <div key={k} className="flex items-center gap-2 border-2 border-gold bg-night/60 p-1.5 text-sm">
                <PxIcon name={['artist_of_year', 'song_of_year', 'album_of_year'].includes(x.category) ? 'crown' : 'trophy'} scale={2} />
                <div className="min-w-0">
                  <div className="truncate font-bold">{t(`award.${x.category}`)}</div>
                  <div className="truncate text-xs text-lilac">{t(`ceremony.${x.ceremony}`)} {x.year} · {x.winner_idol ? (s.idols[x.winner_idol] ? idolTag(s, s.idols[x.winner_idol]!) : undefined) : s.groups[x.winner_group]?.name}</div>
                </div>
              </div>
            ))}
          </div>
        ) : <p className="flex items-center gap-2 text-lilac"><PxIcon name="trophy" /> {t('achv.noAwards')}</p>}
      </Card>
    </div>
  );
}
