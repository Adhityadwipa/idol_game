'use client';
import { isFocusGroup } from '@/engine/focus';
import { useState } from 'react';
import type { CollabType } from '@/engine';
import { acceptScore, COLLAB_INFO } from '@/engine/collab';
import { balance } from '@/engine/core';
import { members } from '@/engine/group';
import { groupFans } from '@/engine/idol';
import { hasUnlock, unlockLevel } from '@/engine/levels';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { Card, PageTitle, Tag, useGameT } from '@/ui/game/kit';
import { PerformanceView } from '@/ui/game/PerformanceView';

const TYPES = (Object.keys(COLLAB_INFO) as CollabType[]).sort((a, b) => COLLAB_INFO[a].cost - COLLAB_INFO[b].cost);

export default function CollabPage() {
  const { t, money, num } = useGameT();
  const s = useGame((x) => x.state)!;
  const dispatch = useGame((x) => x.dispatch);
  const mine = Object.values(s.groups).filter((g) => g.agency_id === s.player_agency_id && g.status === 'active' && isFocusGroup(s, g.id));
  const others = Object.values(s.groups).filter((g) => g.agency_id !== s.player_agency_id && g.status === 'active').sort((a, b) => groupFans(b) - groupFans(a));
  const [my, setMy] = useState(mine[0]?.id ?? '');
  const [their, setTheir] = useState(others[0]?.id ?? '');
  const [type, setType] = useState<CollabType>('dance_challenge');
  const [split, setSplit] = useState(0.5);
  const score = my && their ? acceptScore(s, my, their, split) : 0;
  const collabs = Object.values(s.collabs).sort((a, b) => b.week - a.week);
  const last = collabs.find((c) => c.status === 'released');
  return (
    <div className="flex flex-col gap-3">
      <PageTitle icon="collab">{t('nav.collab')}</PageTitle>
      {last && s.groups[last.group_ids[0]!] && s.groups[last.group_ids[1]!] && (
        <PerformanceView
          options={{ backdrop: 'music_show', anim: 'dance-3', members: last.group_ids.flatMap((gid) => members(s, s.groups[gid]!).slice(0, 3)).map((m) => ({ id: m.id, app: m.appearance, outfit: outfitSprite(m) })), crowd: 0.7, accent: s.groups[last.group_ids[0]!]!.official_colors[0], confetti: true }}
          className="aspect-video max-h-[38dvh] w-full"
        />
      )}
      {!mine.length ? <p className="text-lilac">{t('collab.needActive')}</p> : (
        <Card>
          <h2 className="mb-2 text-xl font-bold text-gold">{t('collab.propose')}</h2>
          <div className="grid gap-3 md:grid-cols-2">
            <select className="px-input" value={my} onChange={(e) => setMy(e.target.value)} aria-label={t('collab.mine')}>{mine.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
            <select className="px-input" value={their} onChange={(e) => setTheir(e.target.value)} aria-label={t('collab.partner')}>{others.map((g) => <option key={g.id} value={g.id}>{g.name} · {s.agencies[g.agency_id]?.name} · {num(groupFans(g))}</option>)}</select>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {TYPES.map((k) => {
              const ok = hasUnlock(s, COLLAB_INFO[k].unlock);
              return <button key={k} className={`px-btn ${type === k ? '' : 'secondary'}`} disabled={!ok} onClick={() => setType(k)}>{t(`collab.${k}`)}{ok ? '' : ` · Lv ${unlockLevel(COLLAB_INFO[k].unlock)}`}</button>;
            })}
          </div>
          <label className="mt-3 flex flex-wrap items-center gap-2">{t('collab.split')}
            <input type="range" min={10} max={90} value={Math.round(split * 100)} onChange={(e) => setSplit(Number(e.target.value) / 100)} aria-label={t('collab.split')} />
            <span>{Math.round(split * 100)}% / {Math.round((1 - split) * 100)}%</span>
          </label>
          <p className="mt-2 text-sm">
            {t('common.cost')}: {money(COLLAB_INFO[type].cost * split)} · {t('common.weeks', { n: COLLAB_INFO[type].weeks })} ·{' '}
            <span className={score >= balance.collab.accept ? 'text-mint' : score >= balance.collab.counter ? 'text-gold' : 'text-ruby'}>{t('collab.chance', { score: Math.round(score) })}</span>
          </p>
          <button className="px-btn mt-2" disabled={!hasUnlock(s, COLLAB_INFO[type].unlock)} onClick={() => dispatch({ type: 'propose_collab', collab_type: type, my_group: my, their_group: their, profit_split: split })}>{t('collab.send')}</button>
        </Card>
      )}
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('collab.history')}</h2>
        {!collabs.length && <p className="text-lilac">—</p>}
        <ul className="flex flex-col gap-1">
          {collabs.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-2 bg-night/60 p-2 text-sm">
              <Tag tone={c.status === 'released' ? 'mint' : c.status === 'rejected' ? 'ruby' : 'gold'}>{t(`collab.status.${c.status}`)}</Tag>
              {t(`collab.${c.type}`)} · {c.group_ids.map((g) => s.groups[g]?.name).join(' × ')} · {Math.round(c.profit_split * 100)}%
              {c.result && <span className="text-mint">+{num(c.result.fans_gain)} fans · {money(c.result.revenue)}{c.result.fan_war ? ` · ${t('collab.fanWar')}` : ''}</span>}
              {c.status === 'countered' && c.counter && (
                <>
                  <span>{t('collab.counter', { p: Math.round(c.counter.profit_split * 100) })}</span>
                  <button className="px-btn" onClick={() => dispatch({ type: 'answer_counter', collab_id: c.id, accept: true })}>{t('choice.accept')}</button>
                  <button className="px-btn secondary" onClick={() => dispatch({ type: 'answer_counter', collab_id: c.id, accept: false })}>{t('choice.decline')}</button>
                </>
              )}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
