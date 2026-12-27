'use client';
import { crowdStick } from '@/scenes/performance';
import { useState } from 'react';
import { hubData } from '@/data/catalog';
import { balance, player } from '@/engine/core';
import { askChance, askFee, REUNION_WAYS, reunionCast, reunionGroups, reunionNeed } from '@/engine/alumni';
import { demoGrade } from '@/engine/demos';
import { members } from '@/engine/group';
import { BIDS, loreOpen, myActive, nextBid, sportScore, sportsOpen, swapOpen, symbolStory } from '@/engine/hub';
import { isAvailable } from '@/engine/idol';
import { outfitSprite } from '@/engine/style';
import type { Idol } from '@/engine/types';
import { useGame } from '@/game/store';
import { Card, IdolSprite, Portrait, PxIcon, Tag, useGameT } from '../kit';
import { PerformanceView } from '../PerformanceView';
import { Empty, GroupChips, IdolPick, SymbolArt, type HubProps } from './art';

const perf = (l: Idol[]) => l.map((i) => ({ id: i.id, app: i.appearance, outfit: outfitSprite(i, 'stage') }));

export function SwapTab({ s }: HubProps) {
  const { t } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const [gid, setGid] = useState<string>();
  const r = s.hub?.swap;
  return (
    <div className="flex flex-col gap-3">
      <Card className="flex flex-col gap-2">
        <p>{t('swap.intro')}</p>
        {swapOpen(s) ? (
          <>
            <GroupChips groups={myActive(s).filter((g) => g.member_ids.length > 1)} value={gid} onPick={setGid} />
            <button className="px-btn" disabled={!gid} onClick={() => gid && dispatch({ type: 'swap_day', group_id: gid })} data-testid="swap-go">{t('swap.go')}</button>
          </>
        ) : <Empty icon="calendar">{t('swap.closed')}</Empty>}
      </Card>
      {r && (
        <Card className="flex flex-col gap-2">
          <b className="text-gold">{t('swap.result', { group: s.groups[r.group_id]?.name ?? '', year: r.year })}</b>
          <div className="grid gap-2 sm:grid-cols-2">
            {r.results.map((x) => {
              const i = s.idols[x.idol_id];
              return i && (
                <div key={x.idol_id} className="flex items-center gap-2 bg-night/60 p-2" data-testid="swap-row">
                  <IdolSprite app={i.appearance} outfit={outfitSprite(i, 'stage')} anim={x.grade === 'chaos' ? 'sad' : 'dance-2'} scale={2} />
                  <div className="min-w-0 flex-1">
                    <b className="block truncate">{i.stage_name}</b>
                    <span className="text-lilac">{t(`swap.role.${x.from}`)} → {t(`swap.role.${x.to}`)}</span>
                    <p><Tag tone={x.grade === 'gem' ? 'gold' : x.grade === 'ok' ? 'mint' : 'pink'}>{t(`swap.g.${x.grade}`)}</Tag></p>
                    <span>{t(`swap.d.${x.grade}`)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}

export function SportsTab({ s }: HubProps) {
  const { t } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const [picks, setPicks] = useState<Record<string, string>>({});
  const r = s.hub?.sports;
  const pool = [...new Map(myActive(s).flatMap((g) => members(s, g)).filter(isAvailable).map((i) => [i.id, i])).values()];
  const best = r && [...r.results].sort((a, b) => a.rank - b.rank)[0];
  const star = best && s.idols[best.idol_id];
  return (
    <div className="flex flex-col gap-3">
      <Card className="flex flex-col gap-2">
        <p>{t('sport.intro')}</p>
        {!sportsOpen(s) ? <Empty icon="calendar">{t('sport.closed')}</Empty> : (
          <>
            {hubData().sports.map((e) => (
              <div key={e.id}>
                <b className="text-gold">{t(`sport.${e.id}`)}</b> <span className="text-lilac">{t(`sport.d.${e.id}`)}</span>
                <IdolPick idols={[...pool].sort((a, b) => sportScore(b, e.id) - sportScore(a, e.id))} value={picks[e.id]} onPick={(id) => setPicks({ ...picks, [e.id]: id })} sub={(i) => t('sport.power', { n: sportScore(i, e.id) })} testid={`pick-${e.id}`} />
              </div>
            ))}
            <button className="px-btn" disabled={Object.keys(picks).length < hubData().sports.length} onClick={() => dispatch({ type: 'sports_enter', picks: picks as { relay: string; archery: string; battle: string } })} data-testid="sports-go">{t('sport.go')}</button>
          </>
        )}
      </Card>
      {r && star && (
        <Card className="flex flex-col gap-2">
          <b className="text-gold">{t('sport.result', { year: r.year })}</b>
          <PerformanceView options={{ backdrop: 'festival', anim: best.rank <= 3 ? 'celebrate' : 'wave', members: perf(r.results.flatMap((x) => (s.idols[x.idol_id] ? [s.idols[x.idol_id]!] : [])).filter((x, n, a) => a.indexOf(x) === n)), crowd: 0.8 }} />
          <div className="grid gap-2 sm:grid-cols-3">
            {r.results.map((x) => (
              <div key={x.event} className="bg-night/60 p-2" data-testid="sport-row">
                <b>{t(`sport.${x.event}`)}</b> <Tag tone={x.rank === 1 ? 'gold' : x.rank <= 3 ? 'mint' : 'violet'}>{t(x.rank <= 3 ? `sport.medal.${x.rank}` : 'sport.rank', { n: x.rank })}</Tag>
                <ol>{x.field.map((f, n) => <li key={n} className={`flex justify-between ${f.mine ? 'text-gold' : ''}`}><span className="truncate">{n + 1}. {f.name}</span><span>{f.score}</span></li>)}</ol>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

export function LoreTab({ s }: HubProps) {
  const { t } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const [sym, setSym] = useState<string>();
  const open = loreOpen(s);
  const all = Object.entries(s.hub?.lore ?? {}).filter(([id]) => s.groups[id]);
  return (
    <div className="flex flex-col gap-3">
      <Card><p>{t('lore.intro')}</p></Card>
      {open.map((o) => (
        <Card key={o.release_id} className="flex flex-col gap-2">
          <b>{t('lore.pick', { title: o.title, group: o.g.name })}</b>
          <div className="grid grid-cols-3 gap-1 sm:grid-cols-9">
            {hubData().symbols.map((x) => (
              <button key={x.id} aria-pressed={sym === x.id} onClick={() => setSym(x.id)} data-testid={`sym-${x.id}`} className={`flex flex-col items-center gap-1 border-4 p-1 ${sym === x.id ? 'border-gold bg-violet' : 'border-violet bg-night/70'}`}>
                <SymbolArt id={x.id} label={t(`lore.s.${x.id}`)} /><span className="text-center leading-tight">{t(`lore.s.${x.id}`)}</span>
              </button>
            ))}
          </div>
          {sym && s.hub?.lore?.[o.g.id] && s.hub.lore[o.g.id]!.chain > 0 && <p className={symbolStory(sym) === s.hub.lore[o.g.id]!.story ? 'text-mint' : 'text-pink'}>{t(symbolStory(sym) === s.hub.lore[o.g.id]!.story ? 'lore.fit' : 'lore.break')}</p>}
          <button className="px-btn" disabled={!sym} onClick={async () => { if (sym && (await dispatch({ type: 'lore_symbol', release_id: o.release_id, symbol: sym }))) setSym(undefined); }} data-testid="lore-go">{t('lore.go')}</button>
        </Card>
      ))}
      {!open.length && <Empty icon="film">{t('lore.none')}</Empty>}
      {all.map(([id, l]) => (
        <Card key={id} className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2"><b className="flex-1">{t('lore.universe', { group: s.groups[id]!.name })}</b>{l.done > 0 && <Tag tone="gold">{t('lore.done', { n: l.done })}</Tag>}</div>
          <div className="flex items-center gap-1 overflow-x-auto">
            {l.links.slice(-8).map((x, n) => <div key={n} className="flex shrink-0 items-center gap-1">{n > 0 && <span className="text-gold">—</span>}<div className="flex w-20 flex-col items-center bg-night/60 p-1"><SymbolArt id={x.symbol} label={t(`lore.s.${x.symbol}`)} /><span className="w-full truncate text-center text-sm">{s.releases[x.release_id]?.title}</span></div></div>)}
          </div>
          <p>{t('lore.chain', { n: Math.min(3, l.chain) })}</p>
          <p className="border-l-4 border-pink bg-night/60 p-2">{t(`lore.t.${l.story}`, { group: s.groups[id]!.name })}</p>
          {l.theory === 'wait' ? <div className="flex flex-wrap gap-1">{(['true', 'false', 'mystery'] as const).map((a) => <button key={a} className="px-btn secondary" onClick={() => dispatch({ type: 'lore_theory', group_id: id, answer: a })} data-testid={`theory-${a}`}>{t(`lore.a.${a}`)}</button>)}</div> : <p className="text-mint">{t(`lore.d.${l.theory}`)}</p>}
        </Card>
      ))}
    </div>
  );
}

export function AuctionTab({ s }: HubProps) {
  const { t, money } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const a = s.hub?.auction;
  if (!a) return <Empty icon="music">{t('auc.none')}</Empty>;
  const name = (id: string | null) => (id === s.player_agency_id ? t('auc.you') : s.agencies[id ?? '']?.name ?? '—');
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center gap-3 border-4 border-gold bg-[#3A1F0A] px-dark p-3">
        <PxIcon name="disc" scale={4} />
        <div className="min-w-0 flex-1"><b className="text-xl text-gold">{t('auc.lot', { composer: a.demo.composer })}</b><p>{a.demo.genre} · {t('auc.grade', { g: demoGrade(a.demo) })}</p></div>
      </div>
      <div className="grid grid-cols-3 gap-1">
        {a.rivals.map((r) => (
          <div key={r.id} className={`flex flex-col items-center gap-1 p-2 text-center ${r.out ? 'bg-night/40 opacity-50' : a.leader === r.id ? 'bg-violet' : 'bg-night/70'}`}>
            <span className="h-8 w-8 border-4 border-[#1b1429]" style={{ background: s.agencies[r.id]?.color }} aria-hidden />
            <b className="w-full truncate">{name(r.id)}</b>
            <span className={r.mad ? 'text-ruby' : 'text-lilac'}>{t(r.out ? 'auc.out' : r.mad ? 'auc.mad' : a.price > r.max * 0.8 ? 'auc.sweat' : 'auc.calm')}</span>
          </div>
        ))}
      </div>
      <p className="text-center text-2xl" data-testid="auction-price">{money(a.price)} <span className="block text-lg text-lilac">{a.leader ? t('auc.leader', { name: name(a.leader) }) : t('auc.open')}</span></p>
      {a.result ? <p className={`p-2 text-center text-xl ${a.result === 'won' ? 'bg-gold text-night' : 'bg-violet'}`}>{t(`auc.${a.result}`, { name: name(a.leader) })}</p> : (
        <>
          <div className="grid gap-1 sm:grid-cols-3">
            {(Object.keys(BIDS) as (keyof typeof BIDS)[]).map((k) => <button key={k} className={`px-btn ${k === 'small' ? '' : 'secondary'}`} disabled={player(s).money < nextBid(a, k)} onClick={() => dispatch({ type: 'auction_bid', step: k })} data-testid={`bid-${k}`}>{t(`auc.b.${k}`)}<span className="block text-sm">{money(nextBid(a, k))}</span></button>)}
          </div>
          <p className="text-lilac">{t('auc.tip')}</p>
          <button className="px-btn secondary" onClick={() => dispatch({ type: 'auction_pass' })}>{t('auc.pass')}</button>
        </>
      )}
    </Card>
  );
}

export function ReunionTab({ s }: HubProps) {
  const { t, money, num } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const r = s.hub?.reunion;
  const g = r && s.groups[r.group_id];
  const groups = reunionGroups(s);
  if (r && g && r.result)
    return (
      <Card className="flex flex-col gap-2 text-center">
        <b className="text-xl text-gold">{t('reu.done', { group: g.name })}</b>
        <PerformanceView options={{ backdrop: 'concert', anim: 'celebrate', members: perf(r.result.cast.flatMap((id) => (s.idols[id] ? [s.idols[id]!] : []))), crowd: 1, lightstick: crowdStick(g), accent: g.official_colors[0], confetti: true }} />
        <p>{t('reu.result', { n: num(r.result.attendance), m: money(r.result.profit) })}</p>
        <p className="text-lilac">{t('reu.tears', { fandom: g.fandom_name })}</p>
        <button className="px-btn" onClick={() => dispatch({ type: 'reunion_cancel' })} data-testid="reunion-close">{t('common.close')}</button>
      </Card>
    );
  if (r && g) {
    const yes = Object.values(r.asks).filter((a) => a.status === 'yes').length;
    return (
      <Card className="flex flex-col gap-2">
        <b className="text-gold">{t('reu.ask', { group: g.name })}</b>
        <p>{t('reu.need', { n: yes, max: reunionNeed(r) })}</p>
        {reunionCast(s, g).filter((i) => r.asks[i.id]).map((i) => {
          const a = r.asks[i.id]!;
          return (
            <div key={i.id} className="flex flex-col gap-2 bg-night/60 p-2" data-testid="reunion-member">
              <div className="flex items-center gap-2"><Portrait app={i.appearance} outfit={outfitSprite(i)} scale={2} /><b className="flex-1 truncate">{i.stage_name}</b><Tag tone={a.status === 'yes' ? 'mint' : a.status === 'no' ? 'ruby' : 'violet'}>{t(`reu.s.${a.status === 'wait' && a.tries ? 'doubt' : a.status}`)}</Tag></div>
              {a.status === 'wait' && <div className="grid gap-1 sm:grid-cols-3">{REUNION_WAYS.map((w) => <button key={w} className="px-btn secondary" disabled={w === 'money' && player(s).money < askFee(s, i.id)} onClick={() => dispatch({ type: 'reunion_ask', idol_id: i.id, way: w })} data-testid={`ask-${w}`}>{t(`reu.w.${w}`)} {Math.round(askChance(s, i.id, w) * 100)}%{w === 'money' && <span className="block text-sm">{money(askFee(s, i.id))}</span>}</button>)}</div>}
            </div>
          );
        })}
        <button className="px-btn" disabled={yes < reunionNeed(r) || player(s).money < balance.hub.reunion_cost} onClick={() => dispatch({ type: 'reunion_hold' })} data-testid="reunion-hold">{t('reu.hold', { m: money(balance.hub.reunion_cost) })}</button>
        <button className="px-btn secondary" onClick={() => dispatch({ type: 'reunion_cancel' })}>{t('reu.cancel')}</button>
      </Card>
    );
  }
  return (
    <Card className="flex flex-col gap-2">
      <p>{t('reu.intro')}</p>
      {!groups.length && <Empty icon="fans">{t('reu.none')}</Empty>}
      {groups.map(({ g: x, wait }) => (
        <div key={x.id} className="flex flex-wrap items-center gap-2 bg-night/60 p-2">
          <b className="flex-1">{x.name}</b>
          <div className="flex">{reunionCast(s, x).slice(0, 5).map((i) => <Portrait key={i.id} app={i.appearance} outfit={outfitSprite(i)} scale={1} />)}</div>
          <button className="px-btn" disabled={wait > 0} onClick={() => dispatch({ type: 'reunion_start', group_id: x.id })} data-testid="reunion-start">{wait > 0 ? t('hub.wait', { n: wait }) : t('reu.start')}</button>
        </div>
      ))}
    </Card>
  );
}
