'use client';
import { useState } from 'react';
import { calendar, type SurvivalContestant } from '@/engine';
import { hasUnlock } from '@/engine/levels';
import { finalSize, SURVIVAL_EPISODES, SURVIVAL_MISSIONS, SURVIVAL_START_WEEK, SURVIVAL_SUPPORT_COST, survivalBrand, survivalGender } from '@/engine/stage';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { ShowBadge } from '@/ui/game/SurvivalCut';
import { Card, PageTitle, Portrait, PxIcon, Tag, useGameT } from '@/ui/game/kit';
import { PerformanceView } from '@/ui/game/PerformanceView';

const MISSION_ICON: Record<string, string> = { grade: 'star', variety: 'tv', group: 'fans', position: 'mic', concept: 'outfit', final: 'crown' };
const GRADE_BG: Record<string, string> = { SS: 'bg-gradient-to-r from-pink via-gold to-sky text-[#1b1429]', S: 'bg-ruby text-snow', A: 'bg-pink text-snow', B: 'bg-tangerine text-[#1b1429]', C: 'bg-gold text-[#1b1429]', D: 'bg-mint text-[#1b1429]', F: 'bg-lilac text-[#1b1429]' };

function Delta({ c }: { c: SurvivalContestant }) {
  if (!c.prev_rank) return <span className="text-lilac">NEW</span>;
  const d = c.prev_rank - c.rank;
  if (d === 0) return <span className="text-lilac">–</span>;
  return <span className={d > 0 ? 'text-mint' : 'text-ruby'}>{d > 0 ? '▲' : '▼'}{Math.abs(d)}</span>;
}

/** Acara survival: 60 trainee dari banyak agensi → grup proyek 11/12 anggota. */
export default function SurvivalPage() {
  const { t, money, num } = useGameT();
  const s = useGame((x) => x.state)!;
  const dispatch = useGame((x) => x.dispatch);
  const { weekOfYear, year } = calendar(s.week);
  const gender = survivalGender(year);
  const sv = s.survival?.year === year ? s.survival : null;
  const ep = sv?.episode ?? 0;
  const regOpen = weekOfYear >= 13 && weekOfYear <= 16;
  const trainees = Object.values(s.idols).filter((i) => i.agency_id === s.player_agency_id && i.status === 'trainee' && i.gender === gender);
  const [pick, setPick] = useState<string[]>(sv?.registered ?? []);
  const [showOut, setShowOut] = useState(false);
  const unlocked = hasUnlock(s, 'survival');
  const alive = (sv?.contestants ?? []).filter((c) => c.eliminated_round === null).sort((a, b) => a.rank - b.rank);
  const out = (sv?.contestants ?? []).filter((c) => c.eliminated_round !== null).sort((a, b) => (b.out_episode ?? 0) - (a.out_episode ?? 0) || a.rank - b.rank);
  const fs = sv?.final_size ?? finalSize(sv?.gender ?? gender);
  const top = alive.slice(0, fs);
  const rows = fs === 12 ? [1, 2, 3, 6] : [1, 2, 3, 5];
  const pyramid = rows.map((n, r) => top.slice(rows.slice(0, r).reduce((a, b) => a + b, 0), rows.slice(0, r + 1).reduce((a, b) => a + b, 0)).slice(0, n));
  const nextEp = ep < SURVIVAL_EPISODES ? ep + 1 : null;
  const weeksToNext = nextEp ? SURVIVAL_START_WEEK + nextEp - 1 - weekOfYear : null;
  const agencyName = (id: string) => s.agencies[id]?.name ?? '?';
  const mine = (c: SurvivalContestant) => c.agency_id === s.player_agency_id;
  const pg = sv?.project_group_id ? s.groups[sv.project_group_id] : undefined;

  return (
    <div className="flex flex-col gap-3">
      <PageTitle icon="pyramid" right={<Tag tone={gender === 'female' ? 'pink' : 'sky'}>{t(gender === 'female' ? 'surv.girls' : 'surv.boys')}</Tag>}>{t('surv.title', { name: survivalBrand(year).name })}</PageTitle>
      <div className="flex justify-center"><ShowBadge year={year} scale={3} /></div>

      <div className="relative">
        <PerformanceView
          key={`${ep}|${top.map((c) => c.idol_id).join()}`}
          options={{ backdrop: 'survival', anim: ep ? 'dance-4' : 'idle', members: top.map((c) => s.idols[c.idol_id]).filter(Boolean).map((i) => ({ id: i!.id, app: i!.appearance, outfit: outfitSprite(i!) })), crowd: 0.4 + ep * 0.05, accent: gender === 'female' ? '#FF6FA8' : '#4FA3FF' }}
          className="aspect-video max-h-[34dvh] w-full"
        />
        <div className="absolute top-2 left-2 bg-night/85 px-2 py-1 font-bold text-gold">{t('surv.season', { year, show: survivalBrand(year).name })}</div>
      </div>

      {/* progres episode */}
      <div className="grid grid-cols-12 gap-0.5" aria-label={t('surv.episodes')}>
        {Array.from({ length: SURVIVAL_EPISODES }, (_, k) => {
          const n = k + 1;
          const m = SURVIVAL_MISSIONS[n]!;
          const done = n <= ep;
          return (
            <div key={n} className={`flex flex-col items-center border-2 py-0.5 ${done ? 'border-gold bg-violet' : n === nextEp ? 'border-pink bg-night' : 'border-violet bg-night/60'}`} title={`${t('surv.ep', { n })} · ${t(`surv.m.${m}`)}`}>
              <PxIcon name={MISSION_ICON[m]!} />
              <span className="text-xs">{n}</span>
            </div>
          );
        })}
      </div>
      <p className="text-sm text-lilac">
        {ep >= SURVIVAL_EPISODES ? t('surv.finished') : ep > 0 ? t('surv.nextEp', { n: nextEp!, w: Math.max(0, weeksToNext!), m: t(`surv.m.${SURVIVAL_MISSIONS[nextEp!]}`) }) : regOpen ? t('surv.regOpen') : weekOfYear < 13 ? t('surv.regSoon', { w: 13 - weekOfYear }) : t('surv.offSeason')}
        {' · '}{t('surv.cutInfo', { n: fs })}
      </p>

      {!unlocked && <p className="text-lilac">{t('surv.lockedWatch')}</p>}

      {unlocked && regOpen && (
        <Card>
          <h2 className="mb-1 font-bold text-gold">{t('surv.registerTitle')}</h2>
          <p className="mb-2 text-sm text-lilac">{t('surv.registerInfo', { g: t(`gender.${gender}`) })}</p>
          {trainees.length ? (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {trainees.map((i) => {
                const on = pick.includes(i.id);
                return (
                  <button key={i.id} className={`flex flex-col items-center border-2 p-1 ${on ? 'border-gold bg-violet' : 'border-violet bg-night'}`} aria-pressed={on} onClick={() => setPick((p) => (on ? p.filter((x) => x !== i.id) : [...p, i.id].slice(0, 5)))}>
                    <Portrait app={i.appearance} outfit={outfitSprite(i)} scale={2} />
                    <span className="w-full truncate text-sm">{i.stage_name}</span>
                  </button>
                );
              })}
            </div>
          ) : <p className="text-lilac">{t('surv.noTrainee', { g: t(`gender.${gender}`) })}</p>}
          <button className="px-btn mt-2" disabled={!pick.length} onClick={() => dispatch({ type: 'register_survival', idol_ids: pick })}>{t('surv.register', { n: pick.length })}</button>
          {sv?.registered.length ? <p className="mt-1 text-sm text-mint">{t('surv.registered', { n: sv.registered.length })}</p> : null}
        </Card>
      )}

      {unlocked && sv && sv.registered.length > 0 && ep < SURVIVAL_EPISODES && (
        <Card>
          <h2 className="mb-1 font-bold text-gold">{t('surv.strategy')}</h2>
          <div className="flex flex-wrap gap-2">
            {(['balanced', 'screen_time', 'skill'] as const).map((k) => <button key={k} className={`px-btn ${sv.strategy === k ? '' : 'secondary'}`} onClick={() => dispatch({ type: 'survival_strategy', strategy: k })}>{t(`surv.strat.${k}`)}</button>)}
          </div>
          <h3 className="mt-3 mb-1 flex items-center gap-1 font-bold text-gold"><PxIcon name="vote" /> {t('surv.support')}</h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {SURVIVAL_SUPPORT_COST.map((c, k) => (
              <button key={k} className={`border-2 p-2 text-left ${(sv.support ?? 0) === k ? 'border-gold bg-violet' : 'border-violet bg-night'}`} onClick={() => dispatch({ type: 'survival_support', level: k })}>
                <div className="font-bold">{t(`surv.sup.${k}`)}</div>
                <div className="text-sm text-lilac">{k ? `${money(c)} / ${t('surv.perEp')}` : t('common.free')}</div>
              </button>
            ))}
          </div>
        </Card>
      )}

      {sv?.last && (
        <Card>
          <div className="flex items-center gap-2">
            <PxIcon name={MISSION_ICON[sv.last.mission]!} scale={2} />
            <div className="flex-1">
              <div className="font-bold text-gold">{t('surv.ep', { n: sv.last.episode })} · {t(`surv.m.${sv.last.mission}`)}</div>
              {sv.last.mvp && s.idols[sv.last.mvp] && <div className="text-sm">{t('surv.mvp', { name: s.idols[sv.last.mvp]!.stage_name })}</div>}
              {sv.last.cut && <div className="text-sm text-ruby">{t('surv.cutDone', { n: sv.last.cut })}</div>}
            </div>
          </div>
        </Card>
      )}

      {top.length > 0 && (
        <Card>
          <h2 className="mb-2 text-center font-bold text-gold">{ep >= SURVIVAL_EPISODES ? t('surv.debutLine') : t('surv.pyramid', { n: fs })}</h2>
          <div className="flex flex-col items-center gap-1">
            {pyramid.map((row, r) => (
              <div key={r} className="flex justify-center gap-1">
                {row.map((c) => {
                  const i = s.idols[c.idol_id]!;
                  return (
                    <div key={c.idol_id} className={`flex w-14 flex-col items-center border-2 p-0.5 ${mine(c) ? 'border-gold bg-violet' : c.rank === 1 ? 'border-pink bg-night' : 'border-violet bg-night'}`} title={`${i.stage_name} · ${agencyName(c.agency_id)}`}>
                      <span className="text-xs font-bold text-gold">{c.rank === 1 ? 'CENTER' : `#${c.rank}`}</span>
                      <Portrait app={i.appearance} outfit={outfitSprite(i)} scale={1} />
                      <span className="w-full truncate text-center text-xs">{i.stage_name}</span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          {pg && <p className="mt-2 text-center text-mint">{t('surv.formed', { group: pg.name })}</p>}
        </Card>
      )}

      {alive.length > 0 && (
        <Card>
          <h2 className="mb-2 font-bold text-gold">{t('surv.ranking')} ({alive.length})</h2>
          <ol className="flex flex-col gap-1">
            {alive.map((c) => {
              const i = s.idols[c.idol_id]!;
              const safe = c.rank <= fs;
              return (
                <li key={c.idol_id} className={`flex items-center gap-2 px-1 ${mine(c) ? 'bg-violet' : safe ? 'bg-night/60' : 'bg-night/30'}`}>
                  <span className={`w-8 text-right font-bold ${c.rank <= 3 ? 'text-gold' : ''}`}>{c.rank}</span>
                  <span className="w-9 text-sm"><Delta c={c} /></span>
                  <Portrait app={i.appearance} outfit={outfitSprite(i)} scale={1} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-bold">{i.stage_name} {mine(c) && <PxIcon name="star" />}</div>
                    <div className="truncate text-sm text-lilac">{agencyName(c.agency_id)}</div>
                  </div>
                  {c.grade && <span className={`px-1 font-bold ${GRADE_BG[c.grade]}`}>{c.grade}</span>}
                  <span className="w-24 text-right text-sm tabular-nums" title={`${t('scut.votes')} ${num(c.votes ?? 0)}`}><b>{num(c.points ?? c.votes ?? 0)}</b><br /><span className="text-lilac">🗳 {num(c.votes ?? 0)}</span></span>
                </li>
              );
            })}
          </ol>
        </Card>
      )}

      {out.length > 0 && (
        <details className="px-panel p-3" open={showOut} onToggle={(e) => setShowOut((e.target as HTMLDetailsElement).open)}>
          <summary className="cursor-pointer text-lilac">{t('surv.eliminated')} ({out.length})</summary>
          <ul className="mt-2 grid grid-cols-2 gap-1 text-sm sm:grid-cols-3">
            {out.map((c) => <li key={c.idol_id} className={mine(c) ? 'text-gold' : ''}>{s.idols[c.idol_id]?.stage_name} · {t('surv.ep', { n: c.out_episode ?? 0 })}</li>)}
          </ul>
        </details>
      )}
    </div>
  );
}
