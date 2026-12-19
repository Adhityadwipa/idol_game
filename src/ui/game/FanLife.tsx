'use client';
import { useState } from 'react';
import type { GameState, Group } from '@/engine';
import { fanCelebrations, fanEventDefs } from '@/data/catalog';
import { FANCLUB_TIERS, fanclubForecast, memberPopularity, STARCHAT_SETUP, STARCHAT_WEEKLY_PER_SUB, starchatTarget, type FanclubTier, type FanMoment } from '@/engine/fanlife';
import { members } from '@/engine/group';
import { idolTag } from '@/engine/idol';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { Logo } from './assets';
import { IdolSprite, Overlay, Portrait, PxIcon, Tag, useGameT } from './kit';

/** Fan club resmi + StarChat + popularitas member (fancam) untuk satu grup. */
export function FanLifeBlock({ g }: { g: Group }) {
  const { t, money, num } = useGameT();
  const s = useGame((x) => x.state)!;
  const dispatch = useGame((x) => x.dispatch);
  const pop = memberPopularity(s, g);
  const maxV = Math.max(1, ...pop.map((p) => p.views));
  const club = g.fanclub;
  const wait = club ? Math.max(0, 48 - (s.week - club.week)) : 0;
  return (
    <div className="mt-3 flex flex-col gap-3">
      {/* fancam */}
      <section data-testid="fancam">
        <h3 className="flex items-center gap-1 font-bold"><PxIcon name="camera" /> {t('fl.fancam')}</h3>
        <ul className="mt-1 flex flex-col gap-1 text-sm">
          {pop.map((p, k) => {
            const i = s.idols[p.id]!;
            return (
              <li key={p.id} className="grid grid-cols-[auto_minmax(0,6rem)_1fr_auto] items-center gap-2">
                <Portrait app={i.appearance} outfit={outfitSprite(i)} scale={1} />
                <span className="truncate font-bold">{i.stage_name}</span>
                <span className="h-2.5 bg-night" aria-hidden><span className="block h-full bg-gold" style={{ width: `${(p.views / maxV) * 100}%` }} /></span>
                <span className="text-right tabular-nums">{k === 0 && <span className="mr-1 bg-gold px-1 text-xs font-bold text-[#1b1429]">ACE</span>}{num(p.views)}</span>
              </li>
            );
          })}
        </ul>
      </section>
      {/* fan club */}
      <section className="border-4 border-pink/60 bg-night/60 p-2" data-testid="fanclub">
        <h3 className="flex items-center gap-1 font-bold"><PxIcon name="heart" /> {t('fl.club', { fandom: g.fandom_name })}</h3>
        {club ? <p className="text-sm">{t('fl.clubNow', { gen: club.gen, n: num(club.members) })}</p> : <p className="text-sm text-lilac">{t('fl.clubNone')}</p>}
        <p className="text-xs text-lilac">{t('fl.clubInfo')}</p>
        <div className="mt-1 grid grid-cols-1 gap-1 sm:grid-cols-2">
          {(Object.keys(FANCLUB_TIERS) as FanclubTier[]).map((tier) => {
            const n = fanclubForecast(g, tier);
            return (
              <button key={tier} className="px-btn secondary flex flex-col items-start text-left" disabled={wait > 0 || g.fans.core < 3000} onClick={() => dispatch({ type: 'recruit_fanclub', group_id: g.id, tier })} data-testid={`fanclub-${tier}`}>
                <b>{t(`fl.tier.${tier}`, { gen: (club?.gen ?? 0) + 1 })}</b>
                <span className="text-xs">{money(FANCLUB_TIERS[tier].price)} · ≈{num(n)} {t('fl.members')} · +{money(Math.round(n * FANCLUB_TIERS[tier].price * 0.7))}</span>
              </button>
            );
          })}
        </div>
        {wait > 0 && <p className="mt-1 text-xs text-gold">{t('fl.clubWait', { n: wait })}</p>}
        {g.fans.core < 3000 && <p className="mt-1 text-xs text-gold">{t('fl.clubNeed')}</p>}
      </section>
      {/* StarChat */}
      <section className="border-4 border-sky/60 bg-night/60 p-2" data-testid="starchat">
        <h3 className="flex items-center gap-1 font-bold"><PxIcon name="sns" /> StarChat</h3>
        <p className="text-xs text-lilac">{t('fl.chatInfo', { fee: money(STARCHAT_SETUP) })}</p>
        <ul className="mt-1 flex flex-col gap-1 text-sm">
          {members(s, g).map((i) => (
            <li key={i.id} className="flex items-center gap-2">
              <Portrait app={i.appearance} outfit={outfitSprite(i)} scale={1} />
              <span className="min-w-0 flex-1 truncate font-bold">{i.stage_name}</span>
              {i.starchat ? (
                <span className="text-right text-xs"><b className="text-sky">{num(i.starchat.subs)}</b> {t('fl.subs')}<br />{money(i.starchat.subs * STARCHAT_WEEKLY_PER_SUB)}/{t('brand.week')}</span>
              ) : (
                <button className="px-btn secondary text-sm" disabled={i.status !== 'active'} onClick={() => dispatch({ type: 'open_starchat', idol_id: i.id })} data-testid="starchat-open">
                  {t('fl.chatOpen')} <span className="text-xs text-lilac">≈{num(starchatTarget(s, i))}</span>
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/** Kue ulang tahun pixel (CSS) dengan lilin berkelip. */
function Cake({ years }: { years?: number }) {
  return (
    <div className="mx-auto flex flex-col items-center" aria-hidden>
      <div className="flex h-6 items-end gap-2">
        {Array.from({ length: Math.min(5, years ?? 1) }, (_, k) => (
          <span key={k} className="flex flex-col items-center">
            <span className="h-2 w-1.5 bg-tangerine motion-safe:animate-pulse" />
            <span className="h-3 w-1.5 bg-gold" />
          </span>
        ))}
      </div>
      <div className="h-5 w-16 border-4 border-night bg-snow" />
      <div className="-mt-1 h-7 w-24 border-4 border-night bg-pink" />
    </div>
  );
}

/** Pop-up ulang tahun idol / anniversary debut: pilih cara merayakan bersama fans. */
export function FanMomentModal({ s, onDone }: { s: GameState; onDone: () => void }) {
  const { t, money, num } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const [done, setDone] = useState<string[]>([]);
  const list = (s.fan_moments ?? []).filter((m: FanMoment) => m.status === 'pending' && m.week === s.week && !done.includes(m.id));
  const m = list[0];
  if (!m) return null;
  const g = s.groups[m.group_id];
  const i = m.idol_id ? s.idols[m.idol_id] : undefined;
  if (!g) return null;
  const fe = m.kind === 'fan_event';
  const opts = fanCelebrations().filter((o) => o.kind === m.kind);
  const cash = s.agencies[s.player_agency_id]!.money;
  const cast = i ? [i] : members(s, g).slice(0, 6);
  const answer = async (opt?: string) => {
    const ok = await dispatch(opt ? { type: 'celebrate_moment', moment_id: m.id, option: opt } : { type: 'skip_moment', moment_id: m.id });
    if (ok) setDone([...done, m.id]);
    if (ok && list.length <= 1) onDone();
  };
  return (
    <Overlay label={t(`fl.${m.kind}.title`)} testid="fan-moment">
      <div className="px-panel flex max-h-[90dvh] w-full max-w-md flex-col gap-2 overflow-y-auto p-3 text-center" style={{ background: fe ? 'linear-gradient(#1F4A45,#1b1429)' : m.kind === 'birthday' ? 'linear-gradient(#5A2245,#1b1429)' : 'linear-gradient(#2A2160,#1b1429)', animation: 'px-pop .35s both' }}>
        <h2 className="text-2xl font-bold text-gold">{t(`fl.${m.kind}.title`)}</h2>
        <div className="flex items-center justify-center gap-2"><Logo name={g.name} color={g.official_colors[0]!} style={g.logo_style} scale={1} /><Tag tone="pink">{g.fandom_name}</Tag></div>
        {fe ? (
          <div className="flex flex-col items-center gap-1 border-4 border-gold bg-night/70 p-2" data-testid="fan-event">
            <PxIcon name={fanEventDefs().find((d) => d.id === m.activity)?.icon ?? 'heart'} scale={4} />
            <b className="text-xl text-pink">{t(`fe.${m.activity}`)}</b>
          </div>
        ) : <Cake years={m.years ?? 1} />}
        <div className="flex flex-wrap items-end justify-center gap-1">{cast.map((x) => <IdolSprite key={x.id} app={x.appearance} outfit={outfitSprite(x)} anim="celebrate" scale={2} />)}</div>
        <p className="text-lg">{fe ? t('fe.body', { fandom: g.fandom_name, name: i ? idolTag(s, i) : g.name, event: t(`fe.${m.activity}`) }) : m.kind === 'birthday' ? t('fl.birthday.body', { name: i ? idolTag(s, i) : g.name, fandom: g.fandom_name }) : t('fl.anniversary.body', { group: g.name, years: m.years ?? 1 })}</p>
        <div className="grid grid-cols-1 gap-1 text-left">
          {opts.map((o) => (
            <button key={o.id} className="flex items-center gap-2 border-4 border-night bg-night/70 p-2 hover:border-gold disabled:opacity-50" disabled={cash < o.cost} onClick={() => answer(o.id)} data-testid="moment-option">
              <PxIcon name={o.icon} scale={2} />
              <span className="min-w-0 flex-1">
                <b className="block">{t(`fl.opt.${o.id}`)}</b>
                <span className="text-xs text-lilac">{money(o.cost)} · +{num(o.fame)} fame · {t('fan.loyalty')} +{o.loyalty} · Buzz +{o.buzz}</span>
              </span>
            </button>
          ))}
        </div>
        <button className="px-btn secondary self-center" onClick={() => answer()} data-testid="moment-skip">{t(fe ? 'fe.skip' : 'fl.skip')}</button>
      </div>
    </Overlay>
  );
}
