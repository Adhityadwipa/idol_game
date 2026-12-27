'use client';
import { useState } from 'react';
import type { GameState, Idol, RenewalTalk } from '@/engine';
import { groupFans } from '@/engine/idol';
import { baseRenewFee, MAX_COUNTERS, RENEW_YEARS, renewalTotal } from '@/engine/renewal';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { Logo } from './assets';
import { Modal, Portrait, PxIcon, Tag, useGameT } from './kit';
import { ArtistGradeBadge } from './rank';

const STANCE_TONE = { agree: 'mint', fee: 'gold', share: 'sky', shorter: 'violet', refuse: 'ruby' } as const;
const STANCE_FACE = { agree: '😊', fee: '💰', share: '📊', shorter: '⏳', refuse: '😠' } as const;

function Faces({ s, ids }: { s: GameState; ids: string[] }) {
  return (
    <div className="flex flex-wrap gap-1">
      {ids.map((id) => s.idols[id]).filter((i): i is Idol => !!i).map((i) => (
        <span key={i.id} className="flex w-14 flex-col items-center text-center text-xs"><Portrait app={i.appearance} outfit={outfitSprite(i)} scale={1} /><b className="w-full truncate">{i.stage_name}</b></span>
      ))}
    </div>
  );
}

/** Satu meja negosiasi dengan agensi asal trainee. */
function TalkCard({ s, tk, years }: { s: GameState; tk: RenewalTalk; years: number }) {
  const { t, money } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const ag = s.agencies[tk.agency_id];
  const names = tk.idol_ids.map((id) => s.idols[id]?.stage_name ?? '?').join(', ');
  const act = (choice: 'accept' | 'counter' | 'persuade' | 'release') => dispatch({ type: 'renewal_respond', agency_id: tk.agency_id, choice });
  const done = tk.result !== 'pending';
  const vars = { agency: ag?.name ?? '?', names, fee: money(tk.fee), share: Math.round(tk.share_bonus * 100), years: tk.max_years ?? years };
  return (
    <li className={`flex flex-col gap-2 border-4 p-2 ${tk.result === 'agreed' ? 'border-mint bg-mint/10' : tk.result === 'left' ? 'border-ruby bg-ruby/10' : 'border-violet bg-night/70'}`} data-testid="renew-talk">
      <div className="flex flex-wrap items-center gap-2">
        <PxIcon name="building" />
        <b className="min-w-0 flex-1 truncate">{ag?.name ?? '?'}</b>
        {done ? <Tag tone={tk.result === 'agreed' ? 'mint' : 'ruby'}>{t(`rnw.result.${tk.result}`)}</Tag> : <Tag tone={STANCE_TONE[tk.stance]}>{t(`rnw.st.${tk.stance}`)}</Tag>}
      </div>
      <Faces s={s} ids={tk.idol_ids} />
      {/* gelembung ucapan perwakilan agensi */}
      <div className="flex items-start gap-2">
        <span className="text-2xl" aria-hidden>{STANCE_FACE[tk.stance]}</span>
        <p className="relative flex-1 border-2 border-night bg-snow p-2 text-sm text-[#1b1429]">
          {tk.last && <b className="block text-xs">{t(`rnw.last.${tk.last}`)}</b>}
          {t(`rnw.say.${tk.stance}`, vars)}
        </p>
      </div>
      {!done && (
        <div className="grid grid-cols-2 gap-1">
          {tk.stance !== 'refuse' && <button className="px-btn gold" onClick={() => act('accept')} data-testid="renew-accept">{t(`rnw.accept.${tk.stance}`, vars)}</button>}
          {(tk.stance === 'fee' || tk.stance === 'share' || tk.stance === 'shorter') && (
            <button className="px-btn" disabled={tk.counters >= MAX_COUNTERS} onClick={() => act('counter')} data-testid="renew-counter">{t('rnw.counter')} ({MAX_COUNTERS - tk.counters})</button>
          )}
          {tk.stance === 'refuse' && <button className="px-btn" disabled={tk.counters >= MAX_COUNTERS} onClick={() => act('persuade')} data-testid="renew-persuade">{t('rnw.persuade')} ({MAX_COUNTERS - tk.counters})</button>}
          <button className="px-btn secondary" onClick={() => act('release')} data-testid="renew-release">{t('rnw.release')}</button>
        </div>
      )}
      {tk.result === 'agreed' && <p className="text-xs text-mint">{t('rnw.deal', vars)}{tk.share_bonus ? ` · ${t('rnw.dealShare', vars)}` : ''}</p>}
    </li>
  );
}

/** Pop-up perpanjangan kontrak grup proyek survival + ruang negosiasi antar-agensi. */
export function RenewalModal({ s }: { s: GameState }) {
  const { t, money, num } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const r = s.project_renewal;
  const g = r ? s.groups[r.group_id] : undefined;
  const [years, setYears] = useState(r?.years ?? 2);
  if (!r || !g) return null;
  const left = Math.max(0, (g.contract_end_week ?? s.week) - s.week);
  const managed = g.agency_id === s.player_agency_id;
  const others = g.member_ids.filter((id) => { const i = s.idols[id]; return (i?.loan_from ?? i?.agency_id) !== s.player_agency_id; });
  const agencies = new Set(others.map((id) => s.idols[id]?.loan_from ?? s.idols[id]?.agency_id)).size;
  const head = (
    <div className="flex items-center gap-3 border-4 border-gold p-2 px-dark" style={{ background: 'linear-gradient(#3B2A5A,#1b1429)' }}>
      <Logo name={g.name} color={g.official_colors[0]!} style={g.logo_style} scale={2} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-xl font-bold text-gold">{g.name}</div>
        <div className="flex flex-wrap items-center gap-1 text-xs">
          <ArtistGradeBadge s={s} g={g} small />
          <Tag tone="sky">{t('hud.fans')} {num(groupFans(g))}</Tag>
          <Tag tone="gold">🏆 {g.trophies}</Tag>
          <Tag tone="ruby">{t('rnw.weeksLeft', { n: left })}</Tag>
        </div>
      </div>
    </div>
  );
  if (r.status === 'offer') {
    const est = (y: number) => others.length ? Object.values(others.reduce<Record<string, string[]>>((acc, id) => { const a = s.idols[id]?.loan_from ?? s.idols[id]?.agency_id ?? '?'; (acc[a] ??= []).push(id); return acc; }, {})).reduce((sum, ids) => sum + baseRenewFee(s, ids, y), 0) : 0;
    return (
      <Modal wide title={t('rnw.title')}
        actions={
          <>
            <button className="px-btn secondary" onClick={() => dispatch({ type: 'renewal_snooze', on: true })} data-testid="renew-later">{t('rnw.later')}</button>
            <button className="px-btn secondary" onClick={() => dispatch({ type: 'renewal_decline' })} data-testid="renew-decline">{t('rnw.decline')}</button>
            <button className="px-btn gold" onClick={() => dispatch({ type: 'renewal_start', years })} data-testid="renew-start"><PxIcon name="contract" /> {t('rnw.start', { n: years })}</button>
          </>
        }>
        <div className="flex flex-col gap-3">
          {head}
          <p className="text-sm">{t('rnw.body', { group: g.name, n: left, agencies })} {managed ? t('rnw.managed') : t('rnw.external')}</p>
          <Faces s={s} ids={g.member_ids} />
          <div>
            <div className="mb-1 font-bold">{t('rnw.years')}</div>
            <div className="grid grid-cols-4 gap-1" role="radiogroup" aria-label={t('rnw.years')}>
              {RENEW_YEARS.map((y) => (
                <button key={y} role="radio" aria-checked={years === y} className={`px-btn ${years === y ? 'gold' : 'secondary'}`} onClick={() => setYears(y)} data-testid="renew-year">
                  {t('sdeal.yearN', { n: y })}<span className="block text-xs font-normal">~{money(est(y))}</span>
                </button>
              ))}
            </div>
          </div>
          <p className="text-xs text-lilac">{agencies ? t('rnw.hintTalks', { n: agencies }) : t('rnw.hintSolo')}</p>
        </div>
      </Modal>
    );
  }
  const pending = r.talks.filter((x) => x.result === 'pending').length;
  const leaving = r.talks.filter((x) => x.result === 'left').flatMap((x) => x.idol_ids).length;
  const total = renewalTotal(s);
  const cash = s.agencies[s.player_agency_id]!.money;
  const empty = leaving >= g.member_ids.length;
  return (
    <Modal wide title={t('rnw.talksTitle')}
      actions={
        <>
          <button className="px-btn secondary" onClick={() => dispatch({ type: 'renewal_snooze', on: true })}>{t('rnw.later')}</button>
          <button className="px-btn secondary" onClick={() => dispatch({ type: 'renewal_decline' })} data-testid="renew-cancel">{t('rnw.cancel')}</button>
          <button className="px-btn gold" disabled={!!pending || empty || cash < total} onClick={() => dispatch({ type: 'renewal_finalize' })} data-testid="renew-sign">
            <PxIcon name="check" /> {t('rnw.sign', { n: r.years })} · {money(total)}
          </button>
        </>
      }>
      <div className="flex flex-col gap-3">
        {head}
        <p className="text-sm">{t('rnw.talksBody', { n: r.years })}</p>
        <ul className="flex flex-col gap-2">{r.talks.map((tk) => <TalkCard key={tk.agency_id} s={s} tk={tk} years={r.years} />)}</ul>
        {!r.talks.length && <p className="text-sm text-mint">{t('rnw.hintSolo')}</p>}
        <div className="flex flex-wrap gap-1 text-sm">
          <Tag tone="gold">{t('rnw.total', { m: money(total) })}</Tag>
          {pending > 0 && <Tag tone="violet">{t('rnw.pending', { n: pending })}</Tag>}
          {leaving > 0 && <Tag tone="ruby">{t('rnw.leaving', { n: leaving })}</Tag>}
        </div>
        {empty && <p className="text-sm text-ruby">{t('err.renewEmpty')}</p>}
      </div>
    </Modal>
  );
}
