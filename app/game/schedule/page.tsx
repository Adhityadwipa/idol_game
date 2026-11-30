'use client';
import { ACTIVITIES, type Activity } from '@/engine';
import { outfitSprite } from '@/engine/style';
import { activityTarget } from '@/scenes/building';
import { useGame } from '@/game/store';
import { PageTitle, Portrait, useGameT } from '@/ui/game/kit';
import { ActivitySelect } from '@/ui/game/panels';

export default function SchedulePage() {
  const { t } = useGameT();
  const s = useGame((x) => x.state)!;
  const dispatch = useGame((x) => x.dispatch);
  const roster = Object.values(s.idols).filter((i) => i.agency_id === s.player_agency_id && (i.status === 'trainee' || i.status === 'active'));
  const setAll = (activity: Activity) => dispatch({ type: 'set_activity_all', idol_ids: roster.map((i) => i.id), activity });
  return (
    <div>
      <PageTitle icon="calendar">{t('nav.schedule')}</PageTitle>
      <div className="mb-3 flex flex-wrap gap-2">
        {(['rest', 'vocal', 'dance', 'rap', 'stage'] as Activity[]).map((a) => (
          <button key={a} className="px-btn secondary" onClick={() => setAll(a)}>{t('common.all')}: {t(`act.${a}`)}</button>
        ))}
      </div>
      <div className="grid gap-2">
        {roster.map((i) => {
          const busy = i.condition.injury_weeks > 0 || i.hiatus_weeks > 0;
          return (
            <div key={i.id} className="px-panel grid grid-cols-[auto_1fr] items-center gap-3 p-2 sm:grid-cols-[auto_10rem_1fr_14rem]">
              <Portrait app={i.appearance} outfit={outfitSprite(i)} scale={2} />
              <div>
                <div className="font-bold text-pink">{i.stage_name}</div>
                <div className="text-sm text-lilac">→ {t(`fac.${activityTarget(s, i).room}`)}</div>
              </div>
              <div className="col-span-2 grid grid-cols-2 gap-2 text-sm sm:col-span-1">
                <div>{t('cond.stamina')} <div className="h-2 bg-night"><div className={`h-full ${i.condition.stamina < 20 ? 'bg-ruby' : 'bg-mint'}`} style={{ width: `${i.condition.stamina}%` }} /></div></div>
                <div>{t('cond.stress')} <div className="h-2 bg-night"><div className={`h-full ${i.condition.stress > 70 ? 'bg-ruby' : 'bg-tangerine'}`} style={{ width: `${i.condition.stress}%` }} /></div></div>
              </div>
              <div className="col-span-2 sm:col-span-1">{busy ? <span className="text-ruby">{t(i.condition.injury_weeks > 0 ? 'status.injured' : 'status.hiatus')}</span> : <ActivitySelect idol={i} />}</div>
            </div>
          );
        })}
        {!roster.length && <p className="text-lilac">{t('tut.recruit')}</p>}
      </div>
      <p className="mt-3 text-sm text-lilac">{ACTIVITIES.length} aktivitas · latihan: stamina −10, stres +4 · istirahat: stamina +35, stres −20</p>
    </div>
  );
}
