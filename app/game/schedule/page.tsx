'use client';
import type { Activity } from '@/engine';
import { idolTag } from '@/engine/idol';
import { ACTIVITY_ICON } from '@/ui/game/iconMap';
import { outfitSprite } from '@/engine/style';
import { activityTarget } from '@/scenes/building';
import { useGame } from '@/game/store';
import { PageTitle, Portrait, PxIcon, useGameT } from '@/ui/game/kit';
import { ActivitySelect } from '@/ui/game/panels';
import { HiatusButton } from '@/ui/game/Hiatus';

export default function SchedulePage() {
  const { t } = useGameT();
  const s = useGame((x) => x.state)!;
  const dispatch = useGame((x) => x.dispatch);
  const roster = Object.values(s.idols).filter((i) => i.agency_id === s.player_agency_id && (i.status === 'trainee' || i.status === 'active' || i.status === 'hiatus'));
  const setAll = (activity: Activity) => dispatch({ type: 'set_activity_all', idol_ids: roster.map((i) => i.id), activity });
  return (
    <div>
      <PageTitle icon="calendar">{t('nav.schedule')}</PageTitle>
      <div className="px-panel mb-3 flex flex-col gap-2 border-4 border-mint/70 p-2" data-testid="auto-train">
        <div className="flex items-start gap-2">
          <PxIcon name="calendar" scale={2} />
          <span className="min-w-0 flex-1 text-sm"><b className="block text-mint">{t('auto.title')}</b>{t('auto.info')}</span>
        </div>
        <button className="px-btn gold w-full sm:w-auto sm:self-end" onClick={() => dispatch({ type: 'set_auto_train', idol_ids: roster.map((i) => i.id), on: true })} data-testid="auto-all">{t('auto.all', { n: roster.filter((i) => i.auto_train !== false).length, total: roster.length })}</button>
      </div>
      <div className="px-panel mb-3 p-2">
        <div className="mb-1 flex items-center gap-1 text-sm font-bold text-gold"><PxIcon name="fans" /> {t('sched.all')}</div>
        <div className="grid grid-cols-5 gap-1">
          {(['vocal', 'dance', 'rap', 'stage', 'rest'] as Activity[]).map((a) => (
            <button key={a} className="flex min-h-16 flex-col items-center justify-center gap-0.5 border-2 border-violet bg-night text-xs transition-transform hover:border-gold active:scale-95" onClick={() => setAll(a)}>
              <PxIcon name={ACTIVITY_ICON[a]} scale={2} />
              <span className="w-full truncate text-center">{a === 'rest' ? t('act.rest') : t(`stat.${a}`)}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-2">
        {roster.map((i) => {
          const busy = i.condition.injury_weeks > 0 || i.hiatus_weeks > 0;
          return (
            <div key={i.id} className="px-panel grid grid-cols-[auto_1fr] items-center gap-3 p-2 sm:grid-cols-[auto_10rem_1fr_14rem]">
              <Portrait app={i.appearance} outfit={outfitSprite(i)} scale={2} />
              <div>
                <div className="font-bold text-pink">{idolTag(s, i)}</div>
                <div className="flex items-center gap-1 text-sm text-lilac"><PxIcon name="building" /> {t(`fac.${activityTarget(s, i).room}`)}</div>
              </div>
              <div className="col-span-2 grid grid-cols-2 gap-2 text-sm sm:col-span-1">
                <div className="flex items-center gap-1"><PxIcon name="stamina" /><div className="h-2 flex-1 bg-night"><div className={`h-full ${i.condition.stamina < 20 ? 'bg-ruby' : 'bg-mint'}`} style={{ width: `${i.condition.stamina}%` }} /></div></div>
                <div className="flex items-center gap-1"><PxIcon name="stress" /><div className="h-2 flex-1 bg-night"><div className={`h-full ${i.condition.stress > 70 ? 'bg-ruby' : 'bg-tangerine'}`} style={{ width: `${i.condition.stress}%` }} /></div></div>
              </div>
              <div className="col-span-2 flex flex-col gap-1 sm:col-span-1">
                {busy ? <span className="text-ruby">{t(i.condition.injury_weeks > 0 ? 'status.injured' : 'status.hiatus')} {i.hiatus_weeks > 0 ? `· ${t('common.weeks', { n: i.hiatus_weeks })}` : ''}</span> : <ActivitySelect idol={i} />}
                <div className="flex flex-wrap items-center gap-1">
                  <button className={`px-btn min-h-9 px-2 text-sm ${i.auto_train !== false ? 'mint' : 'secondary'}`} aria-pressed={i.auto_train !== false} onClick={() => dispatch({ type: 'set_auto_train', idol_ids: [i.id], on: i.auto_train === false })} data-testid="auto-one">
                    {i.auto_train !== false ? `✓ ${t('auto.on')}` : t('auto.off')}
                  </button>
                  {(i.status === 'active' || i.hiatus_voluntary) && <HiatusButton s={s} kind="idol" id={i.id} />}
                </div>
              </div>
            </div>
          );
        })}
        {!roster.length && <p className="text-lilac">{t('tut.recruit')}</p>}
      </div>
      <div className="mt-3 flex flex-wrap gap-2 text-sm text-lilac">
        <span className="flex items-center gap-1"><PxIcon name="mic" /> −10 <PxIcon name="stamina" /> +4 <PxIcon name="stress" /></span>
        <span className="flex items-center gap-1"><PxIcon name="home" /> +35 <PxIcon name="stamina" /> −20 <PxIcon name="stress" /></span>
      </div>
    </div>
  );
}
