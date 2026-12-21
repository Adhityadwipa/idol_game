'use client';
import { useState } from 'react';
import { hubData } from '@/data/catalog';
import { members } from '@/engine/group';
import { FAN_CHAPTERS, myActive } from '@/engine/hub';
import { isAvailable } from '@/engine/idol';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { Bar, Card, IdolSprite, Portrait, PxIcon, Tag, useGameT } from '../kit';
import { Empty, IdolPick, type HubProps } from './art';

export function LiveTab({ s }: HubProps) {
  const { t, num } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const [pick, setPick] = useState<string>();
  const l = s.hub?.live?.week === s.week ? s.hub.live : null;
  const i = l && s.idols[l.idol_id];
  if (!l || !i) {
    const idols = [...new Map(myActive(s).flatMap((g) => members(s, g)).filter(isAvailable).map((x) => [x.id, x])).values()];
    if (!idols.length) return <Empty icon="user">{t('hub.needGroup')}</Empty>;
    return (
      <Card className="flex flex-col gap-3">
        <p>{t('live.intro')}</p>
        <IdolPick idols={idols} value={pick} onPick={setPick} sub={(x) => t('live.stamina', { n: Math.round(x.condition.stamina) })} testid="live-idol" />
        <button className="px-btn" disabled={!pick} onClick={() => pick && dispatch({ type: 'live_start', idol_id: pick })} data-testid="live-start">{t('live.start')}</button>
      </Card>
    );
  }
  const n = l.picks.length;
  const q = l.qs[Math.min(n, l.qs.length - 1)]!;
  const mood = l.score >= n * 2 ? 'good' : l.score >= n ? 'ok' : 'bad';
  return (
    <Card className="mx-auto flex max-w-md flex-col gap-2">
      <div className="relative border-8 border-[#1b1429] bg-[#1b1429]">
        <div className="flex h-64 items-end justify-end overflow-hidden pr-2" style={{ background: 'linear-gradient(#FFD6E8 0 72%, #C98BB0 72%)' }}>
          <IdolSprite app={i.appearance} outfit={outfitSprite(i)} anim={l.result ? 'celebrate' : n ? 'wave' : 'idle'} scale={5} />
        </div>
        <span className="absolute top-2 left-2 flex items-center gap-1 bg-ruby px-2 text-snow"><b>LIVE</b> <PxIcon name="user" scale={1} /> {num(l.viewers)}</span>
        <ul className="absolute bottom-2 left-2 flex max-w-[52%] flex-col gap-1" aria-live="polite">
          {[1, 2, 3].map((k) => <li key={`${n}-${k}`} className="bg-night/80 px-2">{t(`live.c.${n ? mood : 'start'}.${k}`)}</li>)}
        </ul>
      </div>
      {l.result ? (
        <div className="flex flex-col gap-1 bg-violet/60 p-3 text-center" data-testid="live-result">
          <b className="text-xl text-gold">{t(l.score >= 7 ? 'live.end.great' : l.score >= 4 ? 'live.end.good' : 'live.end.bad')}</b>
          <p>{t('live.gain', { n: num(l.result.fans) })}</p>
          {l.result.leak && <p className="text-pink">{t('live.leak')}</p>}
          <p className="text-lilac">{t('live.nextWeek')}</p>
        </div>
      ) : (
        <>
          <p className="border-4 border-pink bg-night/70 p-2"><span className="text-pink">{t('live.q', { n: n + 1 })}</span> {t(`live.${q}.q`)}</p>
          {[1, 2, 3].map((k) => <button key={k} className="px-btn secondary text-left" onClick={() => dispatch({ type: 'live_answer', choice: k - 1 })} data-testid="live-answer">{t(`live.${q}.a${k}`)}</button>)}
        </>
      )}
    </Card>
  );
}

export function ChatTab({ s }: HubProps) {
  const { t, money } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const list = (s.hub?.chats ?? []).slice(0, 8);
  if (!list.length) return <Empty icon="sns">{t('chat.empty')}</Empty>;
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {list.map((c) => {
        const def = hubData().chats.find((x) => x.id === c.chat)!;
        const g = s.groups[c.group_id];
        return (
          <Card key={c.id} className={`flex flex-col gap-2 ${c.reply === undefined ? '' : 'opacity-80'}`}>
            <div className="flex items-center gap-2"><PxIcon name="sns" /> <b className="flex-1 truncate">{g?.name}</b>{c.reply === undefined && <Tag tone="pink">{t('hub.new')}</Tag>}</div>
            {def.who.map((w, k) => {
              const i = s.idols[c.who[w] ?? c.who[0]!];
              if (!i) return null;
              return (
                <div key={k} className="flex items-end gap-2">
                  <Portrait app={i.appearance} outfit={outfitSprite(i)} scale={1} />
                  <div className="min-w-0 flex-1"><span className="text-sm text-lilac">{i.stage_name}</span><p className="w-fit bg-violet px-2 py-1">{t(`chat.${c.chat}.${k + 1}`)}</p></div>
                </div>
              );
            })}
            {c.reply === undefined ? (
              <div className="flex flex-col gap-1">
                {def.replies.map((r, k) => <button key={k} className="px-btn secondary text-left" onClick={() => dispatch({ type: 'chat_reply', chat_id: c.id, choice: k })} data-testid="chat-reply">{t(`chat.${c.chat}.a${k + 1}`)}{r.money ? ` (${money(r.money)})` : ''}</button>)}
              </div>
            ) : (
              <>
                <p className="ml-auto w-fit max-w-[85%] bg-pink px-2 py-1 text-night">{t(`chat.${c.chat}.a${c.reply + 1}`)}</p>
                <p className="text-mint">{t((def.replies[c.reply]!.mood ?? 0) + (def.replies[c.reply]!.loyalty ?? 0) - (def.replies[c.reply]!.stress ?? 0) >= 0 ? 'chat.re.good' : 'chat.re.bad')}</p>
              </>
            )}
          </Card>
        );
      })}
    </div>
  );
}

export function FanTab({ s }: HubProps) {
  const { t, money } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const f = s.hub?.fan;
  if (!f) return <Empty icon="heart">{t('fan.empty')}</Empty>;
  const g = s.groups[f.group_id];
  const last = f.letters.at(-1);
  const vars = { fan: f.name, group: f.group, idol: s.idols[g?.member_ids[0] ?? '']?.stage_name ?? f.group };
  return (
    <div className="flex flex-col gap-3">
      <Card className="flex items-center gap-3">
        <div className="bg-violet/60 p-1"><IdolSprite app={f.app} outfit={null} anim={f.ending ? 'celebrate' : last && !last.reply ? 'wave' : 'idle'} scale={3} /></div>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <b className="text-xl text-pink">{f.name}</b>
          <span>{t('fan.of', { group: f.group })}</span>
          <Bar value={f.bond} color="bg-pink" label={t('fan.bond')} />
          <span className="text-lilac">{t('fan.chapter', { n: f.letters.length, max: FAN_CHAPTERS })}</span>
        </div>
      </Card>
      {f.ending && <Card className="border-gold"><b className="text-gold">{t('fan.ending')}</b><p className="whitespace-pre-line">{t(`fan.end.${f.ending}`, vars)}</p></Card>}
      {[...f.letters].reverse().map((l) => (
        <article key={l.n} className="flex flex-col gap-2 border-4 border-[#8A5A3B] bg-[#FFF4E0] p-3 text-[#3A2418]">
          <b>{t('fan.letter', { n: l.n })}</b>
          <p className="whitespace-pre-line">{t(`fan.m.${l.mood}`, vars)} {t(`fan.ch.${l.n}`, vars)}</p>
          <p className="text-right">— {f.name}</p>
          {l.reply ? <p className="bg-[#8A5A3B] px-2 py-1 text-[#FFF4E0]">{t('fan.replied', { r: t(`fan.r.${l.reply}`) })}</p> : (
            <div className="grid gap-1 sm:grid-cols-2">
              {hubData().fan_replies.map((r) => <button key={r.id} className={`px-btn ${r.id === 'none' ? 'secondary' : ''}`} onClick={() => dispatch({ type: 'fan_reply', reply: r.id as 'letter' })} data-testid={`fan-${r.id}`}>{t(`fan.r.${r.id}`)}{r.cost ? ` (${money(r.cost)})` : ''}</button>)}
            </div>
          )}
        </article>
      ))}
      {!!s.hub?.fans_done?.length && <p className="text-lilac">{t('fan.past')}: {s.hub.fans_done.map((x) => x.name).join(', ')}</p>}
    </div>
  );
}
