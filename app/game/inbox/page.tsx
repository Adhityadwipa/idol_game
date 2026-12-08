'use client';
import { useState } from 'react';
import { WishCard, WishResult } from '@/ui/game/IdolWish';
import { calendar } from '@/engine';
import { useGame } from '@/game/store';
import { Card, Overlay, PageTitle, PxIcon, Tag, useGameT } from '@/ui/game/kit';
import { EVENT_ICON } from '@/ui/game/iconMap';
import { ReportLine } from '@/ui/game/Shell';

export default function InboxPage() {
  const { t } = useGameT();
  const s = useGame((x) => x.state)!;
  const dispatch = useGame((x) => x.dispatch);
  const pending = s.events.filter((e) => !e.resolved);
  const done = s.events.filter((e) => e.resolved).slice(-20).reverse();
  const [result, setResult] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      <PageTitle icon="alert">{t('nav.inbox')}</PageTitle>
      {result && (
        <Overlay label={t('wish.title')}>
          <div className="px-panel max-h-[90dvh] w-full max-w-sm overflow-y-auto p-4"><WishResult s={s} onOk={() => setResult(false)} /></div>
        </Overlay>
      )}
      {!!s.idol_wishes?.length && (
        <Card>
          <h2 className="mb-2 text-xl font-bold text-gold">{t('wish.title')} ({s.idol_wishes.length})</h2>
          <div className="grid gap-2 md:grid-cols-2" data-testid="inbox-wishes">{s.idol_wishes.map((w) => <WishCard key={w.id} s={s} w={w} onAnswer={() => setResult(true)} />)}</div>
        </Card>
      )}
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('inbox.pending')} ({pending.length})</h2>
        {!pending.length && <p className="flex items-center gap-2 text-lilac"><PxIcon name="check" /> {t('inbox.clear')}</p>}
        <div className="flex flex-col gap-2">
          {pending.map((e) => (
            <div key={e.id} className="px-pop flex gap-2 border-2 border-gold bg-night/70 p-2">
              <span className="shrink-0"><PxIcon name={EVENT_ICON[e.type] ?? 'alert'} scale={3} /></span>
              <div className="min-w-0 flex-1">
                <p>{t(e.key, e.vars)}</p>
                <div className="mt-1 flex flex-wrap gap-2">{e.choices.map((c) => <button key={c.id} className="px-btn secondary" onClick={() => dispatch({ type: 'respond_event', event_id: e.id, choice: c.id })}>{t(c.key)}</button>)}</div>
              </div>
            </div>
          ))}
        </div>
      </Card>
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('inbox.history')}</h2>
        <ul className="flex flex-col gap-1 text-sm">
          {done.map((e) => (
            <li key={e.id} className="flex items-start gap-2 border-l-4 border-violet bg-night/50 px-2 py-1">
              <span className="mt-0.5 shrink-0"><PxIcon name={EVENT_ICON[e.type] ?? 'info'} /></span>
              <span className="min-w-0 flex-1">{t(e.key, e.vars)}</span>
              <Tag tone="mint">{t(e.choices.find((c) => c.id === e.resolved)?.key ?? '')}</Tag>
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('inbox.log')}</h2>
        <ul className="flex flex-col gap-1 text-sm">
          {s.log.slice(0, 80).map((l, k) => {
            const c = calendar(l.week);
            return (
              <div key={k} className="grid grid-cols-[3.6rem_1fr] items-start gap-2">
                <span className="bg-violet px-1 text-center text-xs text-mist">{c.year}-{c.month}-{c.weekOfMonth}</span>
                <ReportLine k={l.key} vars={l.vars} />
              </div>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
