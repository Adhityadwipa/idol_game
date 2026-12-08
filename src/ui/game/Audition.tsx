'use client';
import { useState } from 'react';
import { balance, MARKETS, type GameState, type Idol, type Market } from '@/engine';
import { auditionYield, signingFee, type AuditionScope } from '@/engine/recruit';
import { useGame } from '@/game/store';
import { Card, Modal, Portrait, Tag, useGameT } from './kit';

/** Satu kandidat: potret, V/D/R/Vis, sifat, tombol kontrak/tolak. */
export function CandidateRow({ s, c, onInspect }: { s: GameState; c: Idol; onInspect?: () => void }) {
  const { t, money } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const fee = signingFee(c.stats);
  const signed = c.agency_id === s.player_agency_id;
  const st = (k: 'vocal' | 'dance' | 'rap') => `${Math.round(c.stats[k])} (${c.potential_seen[k][0]}–${c.potential_seen[k][1]})`;
  return (
    <div className="flex items-center gap-3 bg-night/60 p-2" data-testid="candidate">
      <button onClick={onInspect} aria-label={c.stage_name}><Portrait app={c.appearance} outfit={null} scale={2} /></button>
      <div className="min-w-0 flex-1">
        <div className="font-bold"><span className={c.gender === 'male' ? 'text-sky' : 'text-pink'}>{c.gender === 'male' ? '♂' : '♀'}</span> {c.stage_name} <span className="text-sm text-lilac">{c.age} · {t(`market.${c.nationality}`)}</span></div>
        <div className="text-sm">{t('stat.vocal')} {st('vocal')} · {t('stat.dance')} {st('dance')} · {t('stat.rap')} {st('rap')} · {t('stat.visual')} {Math.round(c.stats.visual)}</div>
        <div className="flex flex-wrap gap-1">{c.traits.map((tr) => <Tag key={tr}>{t(`trait.${tr}`)}</Tag>)}</div>
      </div>
      {signed ? <Tag tone="mint">✓</Tag> : s.candidates.includes(c.id) && (
        <div className="flex flex-col gap-1">
          <button className="px-btn" disabled={s.agencies[s.player_agency_id]!.money < fee} onClick={() => dispatch({ type: 'sign_candidate', idol_id: c.id })}>✍ {money(fee)}</button>
          <button className="px-btn secondary" onClick={() => dispatch({ type: 'drop_candidate', idol_id: c.id })} aria-label={t('aud.drop')}>✕</button>
        </div>
      )}
    </div>
  );
}

const SCOPES: AuditionScope[] = ['regional', 'national', 'global'];

export function AuditionForm({ s }: { s: GameState }) {
  const { t, money } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const cfg = balance.recruit.audition;
  const [scope, setScope] = useState<AuditionScope>('regional');
  const [country, setCountry] = useState<Market>('KR');
  const [budget, setBudget] = useState(cfg.regional.min_budget);
  const [age, setAge] = useState<[number, number]>([14, 20]);
  const [gender, setGender] = useState<'female' | 'male' | ''>('');
  const [weeks, setWeeks] = useState(2);
  const a = s.agencies[s.player_agency_id]!;
  const au = s.audition;
  if (au) {
    return (
      <Card>
        <h2 className="mb-1 text-xl font-bold text-gold">🎤 {t('aud.title')}</h2>
        <p>{t('aud.running', { scope: t(`aud.scope.${au.scope}`), n: au.end_week - s.week })}</p>
        <div className="mt-1 h-3 bg-night"><div className="h-full bg-gold" style={{ width: `${((s.week - au.start_week) / (au.end_week - au.start_week)) * 100}%` }} /></div>
      </Card>
    );
  }
  const min = cfg[scope].min_budget;
  const b = Math.max(min, budget);
  const est = auditionYield({ scope, country, budget: b, age, start_week: 0, end_week: weeks }, a.reputation);
  const pickScope = (x: AuditionScope) => { setScope(x); setBudget((v) => Math.max(v, cfg[x].min_budget)); };
  const sel = 'min-h-11 border-2 border-violet bg-night px-2';
  return (
    <Card>
      <h2 className="mb-2 text-xl font-bold text-gold">🎤 {t('aud.title')}</h2>
      <div className="grid gap-2">
        <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label={t('aud.scope')}>
          {SCOPES.map((x) => <button key={x} role="radio" aria-checked={scope === x} className={`px-btn ${scope === x ? 'gold' : 'secondary'}`} onClick={() => pickScope(x)}>{t(`aud.scope.${x}`)}</button>)}
        </div>
        <p className="text-sm text-lilac">{t(`aud.scope.${scope}.d`)}</p>
        {scope === 'national' && (
          <label className="flex items-center gap-2">{t('aud.country')}
            <select className={sel} value={country} onChange={(e) => setCountry(e.target.value as Market)}>{MARKETS.map((m) => <option key={m} value={m}>{t(`market.${m}`)}</option>)}</select>
          </label>
        )}
        <label className="grid gap-1">{t('aud.budget')}: <b className="text-gold">{money(b)}</b>
          <input type="range" min={min} max={min * 8} step={min / 2} value={b} onChange={(e) => setBudget(Number(e.target.value))} className="min-h-11" />
        </label>
        <div className="flex flex-wrap items-center gap-2">{t('aud.age')}
          <input type="number" className={`${sel} w-20`} min={13} max={age[1]} value={age[0]} onChange={(e) => setAge([Math.min(age[1], Math.max(13, Number(e.target.value))), age[1]])} aria-label={t('aud.ageMin')} />–
          <input type="number" className={`${sel} w-20`} min={age[0]} max={30} value={age[1]} onChange={(e) => setAge([age[0], Math.max(age[0], Math.min(30, Number(e.target.value)))])} aria-label={t('aud.ageMax')} />
        </div>
        <div className="flex flex-wrap gap-1" role="radiogroup" aria-label={t('aud.category')}>
          {([['female', t('gtype.girl')], ['male', t('gtype.boy')], ['', t('gtype.coed')]] as const).map(([v, l]) => <button key={v} role="radio" aria-checked={gender === v} className={`px-btn ${gender === v ? 'gold' : 'secondary'}`} onClick={() => setGender(v)}>{l}</button>)}
        </div>
        <label className="grid gap-1">{t('aud.weeks')}: <b className="text-gold">{t('common.weeks', { n: weeks })}</b>
          <input type="range" min={1} max={cfg.max_weeks} value={weeks} onChange={(e) => setWeeks(Number(e.target.value))} className="min-h-11" />
        </label>
        <p className="text-sm text-lilac">{t('aud.estimate', { n: est.n })}</p>
        <button className="px-btn gold" disabled={a.money < b} data-testid="aud-start"
          onClick={() => dispatch({ type: 'start_audition', scope, country: scope === 'national' ? country : 'KR', budget: b, age_min: age[0], age_max: age[1], weeks, ...(gender ? { gender } : {}) })}>
          {t('aud.start')} · {money(b)}
        </button>
      </div>
    </Card>
  );
}

/** Pop-up akhir audisi: semua kandidat sekaligus. */
export function AuditionResultModal({ s }: { s: GameState }) {
  const { t } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const list = (s.audition_result ?? []).map((id) => s.idols[id]).filter((x): x is Idol => !!x);
  const close = () => dispatch({ type: 'dismiss_audition' });
  return (
    <Modal title={`🎤 ${t('aud.done', { n: list.length })}`} onClose={close} wide actions={<button className="px-btn gold" onClick={close}>{t('common.close')}</button>}>
      <div className="grid gap-2 sm:grid-cols-2">
        {list.map((c) => <CandidateRow key={c.id} s={s} c={c} />)}
      </div>
      {!list.length && <p className="text-lilac">{t('aud.none')}</p>}
    </Modal>
  );
}
