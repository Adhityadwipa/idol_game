'use client';
import { RANK_STYLE, RankBadge } from '@/ui/game/rank';
import { useState } from 'react';
import { balance } from '@/engine';
import { idolTag, skillRank } from '@/engine/idol';
import { AuditionForm, CandidateRow } from '@/ui/game/Audition';
import { TransferModal } from '@/ui/game/Transfer';
import { signingFee, traineeCapacity, type RecruitChannel } from '@/engine/recruit';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { Card, IdolSprite, PageTitle, Portrait, PxIcon, Tag, useGameT, Modal } from '@/ui/game/kit';
import { MARKETS, type Idol, type Market } from '@/engine/types';
import { IdolProfile } from '@/ui/game/panels';

// urut dari biaya termurah ke termahal
const CHANNELS: RecruitChannel[] = (['open_audition', 'street_casting', 'sns_cover', 'global_audition', 'transfer'] as RecruitChannel[]).sort((a, b) => balance.recruit[a].cost - balance.recruit[b].cost);
const ROLE_ICON = { vocal: 'mic', dance: 'dance-shoe', rap: 'music', visual: 'camera' } as const;

function mainRole(i: Idol): keyof typeof ROLE_ICON {
  const r = (['vocal', 'dance', 'rap', 'visual'] as const).map((k) => [k, i.stats[k]] as const);
  return r.reduce((a, b) => (b[1] > a[1] ? b : a))[0];
}

/** Kartu idol bergaya game ponsel: sprite besar, badge rank, ikon peran, bar stamina. */
function IdolCard({ i, onClick }: { i: Idol; onClick: () => void }) {
  const { t } = useGameT();
  const s = useGame((x) => x.state)!;
  const rank = skillRank(i);
  const role = mainRole(i);
  return (
    <button className="px-panel relative flex flex-col items-center p-1 pt-2 text-center" style={{ boxShadow: `inset 0 0 0 3px ${RANK_STYLE[rank].hex}` }} onClick={onClick} data-testid="idol-card">
      <span className="absolute top-1 left-1"><RankBadge rank={rank} small title={t('rank.skill')} /></span>
      <span className={`absolute top-8 left-1 px-1 text-sm font-bold ${i.gender === 'male' ? 'bg-sky text-[#1b1429]' : 'bg-pink text-snow'}`} title={t(`gender.${i.gender}`)}>{i.gender === 'male' ? '♂' : '♀'}</span>
      <IdolSprite app={i.appearance} outfit={outfitSprite(i)} scale={3} injured={i.condition.injury_weeks > 0} />
      <span className="flex w-full items-center justify-center gap-1 font-bold text-pink"><span className="shrink-0" title={t(`role.${role}`)}><PxIcon name={ROLE_ICON[role]} scale={1} /></span><span className="truncate">{idolTag(s, i)}</span></span>
      <span className="w-full truncate text-sm text-lilac">{t(`act.${i.activity}`)}</span>
      {([['stamina', 'bg-mint', '⚡'], ['stress', 'bg-tangerine', '💢']] as const).map(([k, c, ic]) => (
        <span key={k} className="mt-0.5 flex w-full items-center gap-1 text-xs" role="meter" aria-label={t(`cond.${k}`)} aria-valuenow={Math.round(i.condition[k])} aria-valuemin={0} aria-valuemax={100} title={`${t(`cond.${k}`)} ${Math.round(i.condition[k])}`}>
          <span aria-hidden>{ic}</span><span className="h-1.5 flex-1 bg-night"><span className={`block h-full ${c}`} style={{ width: `${i.condition[k]}%` }} /></span>
        </span>
      ))}
    </button>
  );
}

export default function IdolsPage() {
  const { t, money } = useGameT();
  const s = useGame((x) => x.state)!;
  const dispatch = useGame((x) => x.dispatch);
  const select = useGame((x) => x.selectIdol);
  const [inspect, setInspect] = useState<string | null>(null);
  const [confirmRelease, setConfirmRelease] = useState<string | null>(null);
  const [transfer, setTransfer] = useState<string | null>(null);
  const [gender, setGender] = useState<'female' | 'male' | ''>('');
  const [nations, setNations] = useState<Market[]>([]);
  const a = s.agencies[s.player_agency_id]!;
  const roster = Object.values(s.idols).filter((i) => i.agency_id === a.id && i.status !== 'left' && i.status !== 'candidate');
  const candidates = s.candidates.map((id) => s.idols[id]!).filter(Boolean).sort((a, b) => signingFee(a.stats) - signingFee(b.stats));
  const cap = traineeCapacity(s);
  const trainees = roster.filter((i) => i.status === 'trainee');
  const artists = roster.filter((i) => i.status !== 'trainee');
  const [tab, setTab] = useState<'trainee' | 'artist' | 'recruit'>(() => (trainees.length ? 'trainee' : 'recruit'));
  const shown = tab === 'trainee' ? trainees : artists;
  const tabs = [
    { id: 'trainee', label: `${t('idols.tabTrainee')} ${trainees.length}` },
    { id: 'artist', label: `${t('idols.tabArtist')} ${artists.length}` },
    { id: 'recruit', label: `${t('idols.tabRecruit')}${candidates.length ? ` ${candidates.length}` : ''}` },
  ] as const;
  return (
    <div className="flex flex-col gap-3">
      <PageTitle icon="user" right={<span className="text-lilac">{roster.length}/{cap}</span>}>{t('nav.idols')}</PageTitle>
      <div className="grid grid-cols-3 gap-1" role="tablist">
        {tabs.map((x) => (
          <button key={x.id} role="tab" aria-selected={tab === x.id} className={`min-h-11 border-2 font-bold ${tab === x.id ? 'border-gold bg-violet text-gold' : 'border-violet bg-night'}`} onClick={() => setTab(x.id)} data-testid={`tab-${x.id}`}>
            {x.label}
          </button>
        ))}
      </div>
      {tab === 'recruit' && <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('feature.recruit')}</h2>
        <div className="mb-2 flex flex-wrap items-center gap-2" role="radiogroup" aria-label={t('rec.gender')}>
          <span className="text-lilac">{t('rec.gender')}:</span>
          {([['female', t('gender.female'), 'female'], ['male', t('gender.male'), 'male'], ['', t('rec.any'), 'fans']] as const).map(([v, label, icon]) => (
            <button key={v} role="radio" aria-checked={gender === v} className={`px-btn inline-flex items-center gap-1 ${gender === v ? 'gold' : 'secondary'}`} onClick={() => setGender(v)}><PxIcon name={icon} /> {label}</button>
          ))}
        </div>
        <div className="mb-2 flex flex-wrap items-center gap-2" role="group" aria-label={t('rec.nation')}>
          <span className="text-lilac">{t('rec.nation')}:</span>
          <button aria-pressed={!nations.length} className={`px-btn ${!nations.length ? 'gold' : 'secondary'}`} onClick={() => setNations([])} data-testid="rec-nat-any">{t('rec.any')}</button>
          {MARKETS.map((m) => {
            const on = nations.includes(m);
            return <button key={m} aria-pressed={on} className={`px-btn ${on ? 'gold' : 'secondary'}`} onClick={() => setNations(on ? nations.filter((x) => x !== m) : [...nations, m])} data-testid={`rec-nat-${m}`}>{t(`market.${m}`)}</button>;
          })}
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {CHANNELS.map((c) => {
            const cost = balance.recruit[c].cost;
            return (
              <button key={c} className="px-btn secondary text-left" disabled={a.money < cost} onClick={() => dispatch({ type: 'recruit', channel: c, ...(gender ? { gender } : {}), ...(nations.length ? { nations } : {}) })}>
                <div>{t(`channel.${c}`)} · {money(cost)}</div>
                <div className="text-sm font-normal text-lilac">{t(`channel.${c}.d`)}</div>
              </button>
            );
          })}
        </div>
      </Card>}
      {tab === 'recruit' && <AuditionForm s={s} />}
      {tab === 'recruit' && candidates.length > 0 && (
        <Card>
          <h2 className="mb-2 text-xl font-bold text-gold">{t('status.candidate')} ({candidates.length})</h2>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {candidates.map((c) => <CandidateRow key={c.id} s={s} c={c} onInspect={() => setInspect(c.id)} />)}
          </div>
        </Card>
      )}
      {tab !== 'recruit' && (shown.length ? (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
          {shown.map((i) => <IdolCard key={i.id} i={i} onClick={() => select(i.id)} />)}
        </div>
      ) : <p className="text-lilac">{t('idols.empty')}</p>)}
      {tab === 'trainee' && shown.length > 0 && (
        <details className="px-panel p-3" data-testid="tr-panel">
          <summary className="cursor-pointer text-lilac">{t('tr.menu')}</summary>
          <div className="mt-2 flex flex-wrap gap-2">
            {shown.filter((i) => i.status === 'trainee').map((i) => <button key={i.id} className="px-btn secondary" onClick={() => setTransfer(i.id)}>{i.stage_name}</button>)}
          </div>
        </details>
      )}
      {transfer && <TransferModal s={s} idolId={transfer} onClose={() => setTransfer(null)} />}
      {tab !== 'recruit' && shown.length > 0 && (
        <details className="px-panel p-3">
          <summary className="cursor-pointer text-lilac">{t('idols.release')}</summary>
          <div className="mt-2 flex flex-wrap gap-2">
            {shown.map((i) => <button key={i.id} className="px-btn secondary" onClick={() => setConfirmRelease(i.id)}>{i.stage_name}</button>)}
          </div>
        </details>
      )}
      {inspect && s.idols[inspect] && (
        <Modal title={idolTag(s, s.idols[inspect]!)} onClose={() => setInspect(null)} wide>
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
          <p>{t('idols.releaseAsk', { name: s.idols[confirmRelease]?.stage_name ?? '' })}</p>
        </Modal>
      )}
    </div>
  );
}
