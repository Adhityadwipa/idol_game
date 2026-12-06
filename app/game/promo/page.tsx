'use client';
import { lineupGuests } from '@/ui/game/guests';
import { VOTE_CAMPAIGN_COST } from '@/engine/fanlife';
import { useState } from 'react';
import { Credit } from '@/ui/game/Credit';
import { Logo } from '@/ui/game/assets';
import { releaseArtist, releasePerformers } from '@/engine/collab';
import { isFocusGroup } from '@/engine/focus';
import { studioCrowd } from '@/engine/fans';
import { SHOWS, type Group } from '@/engine';
import { balance } from '@/engine/core';
import { MAIN_PROMOS, PROMO_COST, type PromoKind } from '@/engine/fandom';
import { PromoOffers } from '@/ui/game/PromoOffers';

const PROMO_ICON: Record<PromoKind, string> = { busking: 'music', live: 'camera', challenge: 'dance-shoe', radio: 'radio', content: 'tv', magazine: 'camera', variety: 'tv', fansign: 'heart', festival: 'concert', fanmeeting: 'gift' };
import { members } from '@/engine/group';
import { hasUnlock, unlockLevel } from '@/engine/levels';
import { availableShows } from '@/engine/musicshow';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { Card, PageTitle, Portrait, Tag, useGameT, PxIcon } from '@/ui/game/kit';
import { PerformanceView } from '@/ui/game/PerformanceView';

function GroupPromo({ g }: { g: Group }) {
  const { t, money } = useGameT();
  const s = useGame((x) => x.state)!;
  const dispatch = useGame((x) => x.dispatch);
  const promoting = g.last_release_week !== null && s.week - g.last_release_week < balance.comeback.promo_weeks;
  const shows = s.show_attendance[g.id] ?? [];
  const promo = s.group_promo[g.id] ?? [];
  const allowed = availableShows(s);
  const rel = g.release_ids.length ? s.releases[g.release_ids[g.release_ids.length - 1]!] : undefined;
  return (
    <Card>
      <h2 className="mb-2 text-xl font-bold text-gold">{g.name}</h2>
      {promoting && rel?.partner_group_ids?.length ? <p className="mb-2 text-sm text-sky">♪ “{rel.title}” · {releaseArtist(s, rel)}</p> : null}
      {promoting && rel && (
        <PerformanceView
          options={{ backdrop: 'music_show', anim: `dance-${Math.min(5, Math.max(1, Math.ceil(members(s, g).reduce((a, m) => a + m.stats.dance, 0) / members(s, g).length / 20)))}` as 'dance-1', members: (rel.partner_group_ids?.length ? releasePerformers(s, rel, 8) : members(s, g)).map((m) => ({ id: m.id, app: m.appearance, outfit: outfitSprite(m, 'stage') })), crowd: studioCrowd(g), lightstick: { shape: g.lightstick, color: g.official_colors[0]! }, accent: g.official_colors[0], lines: g.member_ids, closeups: true, guests: lineupGuests(s, [g.id, ...(rel.partner_group_ids ?? [])]) }}
          className="mb-3 aspect-video max-h-[40dvh] w-full"
        />
      )}
      <h3 className="font-bold">{t('promo.shows')} {promoting ? `· "${rel?.title}"` : ''}</h3>
      {!promoting ? (
        <p className="text-sm text-lilac">{t('promo.notPromoting')}</p>
      ) : (
        <div className="mb-3 flex flex-wrap gap-2">
          {SHOWS.map((sh) => {
            const on = shows.includes(sh);
            const ok = allowed.includes(sh);
            return (
              <button key={sh} className={`px-btn ${on ? '' : 'secondary'}`} disabled={!ok} aria-pressed={on} onClick={() => dispatch({ type: 'set_shows', group_id: g.id, shows: on ? shows.filter((x) => x !== sh) : [...shows, sh] })}>
                {on ? '✓ ' : ''}{t(`show.${sh}`)}
              </button>
            );
          })}
          <span className="self-center text-sm text-lilac">{t('promo.showCost', { n: balance.show.stamina })}</span>
        </div>
      )}
      {promoting && (
        <div className="mb-3 flex flex-wrap items-center gap-2 border-4 border-gold/60 bg-night/60 p-2" data-testid="vote-campaign">
          <PxIcon name="vote" scale={2} />
          <span className="min-w-0 flex-1 text-sm">{t('fl.vote', { fandom: g.fandom_name })}<span className="block text-xs text-lilac">{t('fl.voteInfo')}</span></span>
          {s.vote_campaign?.[g.id] === s.week ? <Tag tone="mint">✓ {t('fl.voteOn')}</Tag> : (
            <button className="px-btn gold" onClick={() => dispatch({ type: 'vote_campaign', group_id: g.id })}>{t('fl.voteStart')} · {money(VOTE_CAMPAIGN_COST)}</button>
          )}
        </div>
      )}
      <h3 className="font-bold">{t('promo.activities')}</h3>
      <p className="mb-1 text-sm text-lilac">{t('promo.pick4', { n: promo.length })}</p>
      <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {[...MAIN_PROMOS, ...(s.promo_extra?.[g.id] ?? []) as PromoKind[]].sort((a, b) => PROMO_COST[a] - PROMO_COST[b]).map((k) => {
          const on = promo.includes(k);
          const extra = !MAIN_PROMOS.includes(k);
          const ok = (k !== 'fansign' || g.release_ids.length > 0) && (on || extra || promo.filter((x) => MAIN_PROMOS.includes(x)).length < 4);
          return (
            <button key={k} className={`flex items-start gap-2 border-2 p-2 text-left ${on ? 'border-gold bg-violet' : 'border-violet bg-night'} ${ok || on ? '' : 'opacity-50'}`} disabled={!ok && !on} aria-pressed={on} onClick={() => dispatch({ type: 'set_promo', group_id: g.id, kinds: on ? promo.filter((x) => x !== k) : [...promo, k] })}>
              <PxIcon name={PROMO_ICON[k]} scale={2} />
              <span className="min-w-0">
                <span className="block font-bold">{on ? '✓ ' : ''}{t(`promo.${k}`).replace(/ \(.*\)$/, '')} {extra && <Tag tone="mint">{t('po.special')}</Tag>}</span>
                <span className="block text-xs text-lilac">{t(`promo.${k}.d`)}</span>
                <span className="block text-xs">{PROMO_COST[k] ? `${t('common.cost')} ${money(PROMO_COST[k])}` : t('common.free')}</span>
              </span>
            </button>
          );
        })}
      </div>
      <h3 className="mb-1 flex items-center gap-1 font-bold"><PxIcon name="news" /> {t('po.title')}</h3>
      <div className="mb-3"><PromoOffers s={s} groupId={g.id} /></div>
      {hasUnlock(s, 'sns') && (
        <div className="flex flex-wrap gap-2">
          {(['selca', 'teaser', 'thanks', 'live'] as const).map((k) => <button key={k} className="px-btn secondary" onClick={() => dispatch({ type: 'official_post', group_id: g.id, kind: k })}>{t(`post.${k}`)}</button>)}
        </div>
      )}
    </Card>
  );
}

export default function PromoPage() {
  const { t, money } = useGameT();
  const s = useGame((x) => x.state)!;
  const dispatch = useGame((x) => x.dispatch);
  const groups = Object.values(s.groups).filter((g) => g.agency_id === s.player_agency_id && g.status !== 'disbanded' && isFocusGroup(s, g.id));
  const all = s.offers.filter((o) => s.idols[o.idol_id]).sort((a, b) => a.fee - b.fee);
  // tab per grup: promosi grup + tawaran individu anggotanya; tab "Lainnya" untuk trainee / idol tanpa grup fokus
  const tabs = [...groups.map((g) => g.id), ...(all.some((o) => !groups.some((g) => g.member_ids.includes(o.idol_id))) || !groups.length ? ['__other'] : [])];
  const [tab, setTab] = useState(tabs[0] ?? '__other');
  const cur = tabs.includes(tab) ? tab : tabs[0] ?? '__other';
  const curG = s.groups[cur];
  const offers = all.filter((o) => (curG ? curG.member_ids.includes(o.idol_id) : !groups.some((g) => g.member_ids.includes(o.idol_id))));
  return (
    <div className="flex flex-col gap-3">
      <PageTitle icon="mic">{t('nav.promo')}</PageTitle>
      {tabs.length > 1 && (
        <div className="flex gap-1 overflow-x-auto pb-1" role="tablist" data-testid="promo-tabs">
          {tabs.map((k) => {
            const g = s.groups[k];
            const n = all.filter((o) => (g ? g.member_ids.includes(o.idol_id) : !groups.some((x) => x.member_ids.includes(o.idol_id)))).length + (s.promo_offers ?? []).filter((o) => o.target_id === k).length;
            return (
              <button key={k} role="tab" aria-selected={cur === k} onClick={() => setTab(k)} data-testid="promo-tab"
                className={`flex min-h-11 shrink-0 items-center gap-1 border-2 px-2 ${cur === k ? 'border-gold bg-violet' : 'border-violet bg-night'}`}>
                {g ? <Logo name={g.name} color={g.official_colors[0]!} style={g.logo_style} scale={1} /> : <PxIcon name="user" />}
                <span>{g ? g.name : t('promo.otherTab')}</span>{n > 0 && <b className="bg-gold px-1 text-xs text-[#1b1429]">{n}</b>}
              </button>
            );
          })}
        </div>
      )}
      {curG && <GroupPromo key={curG.id} g={curG} />}
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('promo.offers')}{curG ? ` · ${curG.name}` : ''}</h2>
        {!offers.length && <p className="text-lilac">{t('promo.noOffers')}</p>}
        <div className="grid gap-2 md:grid-cols-2">
          {offers.map((o) => {
            const i = s.idols[o.idol_id]!;
            return (
              <div key={o.id} className="flex items-center gap-2 bg-night/60 p-2">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <b>{t(`offer.${o.kind}`)}</b>
                  <div className="text-sm text-lilac">{money(o.fee)} · {t('common.weeks', { n: o.weeks })}</div>
                  <Credit s={s} idolId={i.id} compact />
                </div>
                {o.active_until !== undefined ? (
                  <Tag tone="mint">{t('promo.running', { week: o.active_until })}</Tag>
                ) : (
                  <>
                    <button className="px-btn" onClick={() => dispatch({ type: 'accept_offer', offer_id: o.id })}>{t('choice.accept')}</button>
                    <button className="px-btn secondary" onClick={() => dispatch({ type: 'decline_offer', offer_id: o.id })}>{t('choice.decline')}</button>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
