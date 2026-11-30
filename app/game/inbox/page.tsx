'use client';
import { calendar } from '@/engine';
import { useGame } from '@/game/store';
import { Card, PageTitle, Tag, useGameT } from '@/ui/game/kit';
import { ReportLine } from '@/ui/game/Shell';

export default function InboxPage() {
  const { t } = useGameT();
  const s = useGame((x) => x.state)!;
  const dispatch = useGame((x) => x.dispatch);
  const pending = s.events.filter((e) => !e.resolved);
  const done = s.events.filter((e) => e.resolved).slice(-20).reverse();
  return (
    <div className="flex flex-col gap-3">
      <PageTitle icon="alert">{t('nav.inbox')}</PageTitle>
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('inbox.pending')} ({pending.length})</h2>
        {!pending.length && <p className="text-lilac">—</p>}
        {pending.map((e) => (
          <div key={e.id} className="mb-2 bg-night/60 p-2">
            <p>{t(e.key, e.vars)}</p>
            <div className="mt-1 flex flex-wrap gap-2">{e.choices.map((c) => <button key={c.id} className="px-btn secondary" onClick={() => dispatch({ type: 'respond_event', event_id: e.id, choice: c.id })}>{t(c.key)}</button>)}</div>
          </div>
        ))}
      </Card>
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('inbox.history')}</h2>
        <ul className="text-sm">{done.map((e) => <li key={e.id}>{t(e.key, e.vars)} → <Tag>{t(e.choices.find((c) => c.id === e.resolved)?.key ?? '')}</Tag></li>)}</ul>
      </Card>
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('inbox.log')}</h2>
        <ul className="list-disc pl-5 text-sm">
          {s.log.slice(0, 80).map((l, k) => {
            const c = calendar(l.week);
            return <span key={k} className="block"><span className="text-lilac">{c.year}-{c.month}-{c.weekOfMonth} </span><ReportLine k={l.key} vars={l.vars} /></span>;
          })}
        </ul>
      </Card>
    </div>
  );
}
