'use client';
import { useState } from 'react';
import { balance } from '@/engine';
import { skillRank } from '@/engine/idol';
import { signingFee, traineeCapacity, type RecruitChannel } from '@/engine/recruit';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { Card, IdolSprite, PageTitle, Portrait, Tag, useGameT, Modal } from '@/ui/game/kit';
import { IdolProfile } from '@/ui/game/panels';

const CHANNELS: RecruitChannel[] = ['open_audition', 'street_casting', 'sns_cover', 'global_audition', 'transfer'];

export default function IdolsPage() {
  const { t, money } = useGameT();
  const s = useGame((x) => x.state)!;
  const dispatch = useGame((x) => x.dispatch);
  const select = useGame((x) => x.selectIdol);
  const [inspect, setInspect] = useState<string | null>(null);
  const [confirmRelease, setConfirmRelease] = useState<string | null>(null);
  const a = s.agencies[s.player_agency_id]!;
  const roster = Object.values(s.idols).filter((i) => i.agency_id === a.id && i.status !== 'left' && i.status !== 'candidate');
  const candidates = s.candidates.map((id) => s.idols[id]!).filter(Boolean);
  const cap = traineeCapacity(s);
  return (
    <div className="flex flex-col gap-3">
      <PageTitle icon="user" right={<span className="text-lilac">{roster.length}/{cap}</span>}>{t('nav.idols')}</PageTitle>
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('feature.recruit')}</h2>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {CHANNELS.map((c) => {
            const cost = balance.recruit[c].cost;
            return (
              <button key={c} className="px-btn secondary text-left" disabled={a.money < cost} onClick={() => dispatch({ type: 'recruit', channel: c })}>
                <div>{t(`channel.${c}`)} · {money(cost)}</div>
                <div className="text-sm font-normal text-lilac">{t(`channel.${c}.d`)}</div>
              </button>
            );
          })}
        </div>
      </Card>
      {candidates.length > 0 && (
        <Card>
          <h2 className="mb-2 text-xl font-bold text-gold">{t('status.candidate')} ({candidates.length})</h2>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {candidates.map((c) => {
              const fee = signingFee(c.stats);
              return (
                <div key={c.id} className="flex items-center gap-3 bg-night/60 p-2" data-testid="candidate">
                  <button onClick={() => setInspect(c.id)} aria-label={c.stage_name}>
                    <Portrait app={c.appearance} outfit={null} scale={2} />
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="font-bold">{c.stage_name} <span className="text-sm text-lilac">{c.age} · {t(`market.${c.nationality}`)}</span></div>
                    <div className="text-sm">
                      V {Math.round(c.stats.vocal)} ({c.potential_seen.vocal[0]}–{c.potential_seen.vocal[1]}) · D {Math.round(c.stats.dance)} ({c.potential_seen.dance[0]}–{c.potential_seen.dance[1]}) · Vis {Math.round(c.stats.visual)}
                    </div>
                    <div className="flex flex-wrap gap-1">{c.traits.map((tr) => <Tag key={tr}>{t(`trait.${tr}`)}</Tag>)}</div>
                  </div>
                  <div className="flex flex-col gap-1">
                    <button className="px-btn" disabled={a.money < fee} onClick={() => dispatch({ type: 'sign_candidate', idol_id: c.id })}>✍ {money(fee)}</button>
                    <button className="px-btn secondary" onClick={() => dispatch({ type: 'drop_candidate', idol_id: c.id })}>✕</button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {roster.map((i) => (
          <button key={i.id} className="px-panel flex items-center gap-3 p-2 text-left" onClick={() => select(i.id)} data-testid="idol-card">
            <IdolSprite app={i.appearance} outfit={outfitSprite(i)} scale={2} injured={i.condition.injury_weeks > 0} />
            <div className="min-w-0 flex-1">
              <div className="font-bold text-pink">{i.stage_name}</div>
              <div className="text-sm">{t(`status.${i.status}`)} · {t('rank.skill')} {skillRank(i)}</div>
              <div className="text-sm text-lilac">{t(`act.${i.activity}`)}</div>
              <div className="mt-1 h-2 bg-night"><div className="h-full bg-mint" style={{ width: `${i.condition.stamina}%` }} /></div>
              <div className="mt-1 h-2 bg-night"><div className="h-full bg-tangerine" style={{ width: `${i.condition.stress}%` }} /></div>
            </div>
          </button>
        ))}
      </div>
      {roster.length > 0 && (
        <details className="px-panel p-3">
          <summary className="cursor-pointer text-lilac">Putus kontrak</summary>
          <div className="mt-2 flex flex-wrap gap-2">
            {roster.map((i) => <button key={i.id} className="px-btn secondary" onClick={() => setConfirmRelease(i.id)}>{i.stage_name}</button>)}
          </div>
        </details>
      )}
      {inspect && s.idols[inspect] && (
        <Modal title={s.idols[inspect]!.stage_name} onClose={() => setInspect(null)} wide>
          <IdolProfile s={s} idol={s.idols[inspect]!} />
        </Modal>
      )}
      {confirmRelease && (
        <Modal
          title={s.idols[confirmRelease]?.stage_name ?? ''}
          onClose={() => setConfirmRelease(null)}
          actions={
            <>
              <button className="px-btn secondary" onClick={() => setConfirmRelease(null)}>{t('common.cancel')}</button>
              <button className="px-btn" onClick={() => { void dispatch({ type: 'release_idol', idol_id: confirmRelease }); setConfirmRelease(null); }}>{t('common.confirm')}</button>
            </>
          }
        >
          <p>Putus kontrak {s.idols[confirmRelease]?.stage_name}? Fans grup bisa kecewa.</p>
        </Modal>
      )}
    </div>
  );
}
