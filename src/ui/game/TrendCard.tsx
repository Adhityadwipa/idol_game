'use client';
import { useState } from 'react';
import { MARKETS, type GameState, type Market } from '@/engine';
import { Card, PxIcon, useGameT } from './kit';

function TopList({ title, icon, rec, color }: { title: string; icon: string; rec: Record<string, number>; color: string }) {
  // bobot tren bisa negatif (tidak disukai): persentase dihitung dari bobot positif saja
  const pos = Object.entries(rec).map(([k, v]) => [k, Math.max(0, v)] as const);
  const total = pos.reduce((a, [, v]) => a + v, 0) || 1;
  const top = [...pos].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const max = top[0]?.[1] || 1;
  return (
    <div>
      <div className="mb-1 flex items-center gap-1 text-sm font-bold"><PxIcon name={icon} /> {title}</div>
      <ol className="flex flex-col gap-0.5 text-sm">
        {top.map(([k, v], n) => (
          <li key={k} className="grid grid-cols-[1.2rem_7rem_1fr_2.6rem] items-center gap-1">
            <span className={n === 0 ? 'text-gold' : 'text-lilac'}>{n === 0 ? '🔥' : n + 1}</span>
            <span className="truncate">{k}</span>
            <span className="h-2 bg-night" aria-hidden><span className="block h-full" style={{ width: `${(v / max) * 100}%`, background: color }} /></span>
            <span className="text-right tabular-nums text-lilac">{Math.round((v / total) * 100)}%</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Info tren: konsep & genre yang sedang hits per pasar. */
export function TrendCard({ s }: { s: GameState }) {
  const { t } = useGameT();
  const [m, setM] = useState<Market>('KR');
  const tr = s.trends[m];
  return (
    <Card>
      <h2 className="text-xl font-bold text-gold">{t('trend.title')}</h2>
      <div className="mb-2 flex flex-wrap gap-1" role="tablist">
        {MARKETS.map((x) => <button key={x} role="tab" aria-selected={m === x} className={`px-btn ${m === x ? 'gold' : 'secondary'}`} onClick={() => setM(x)}>{t(`market.${x}`)}</button>)}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <TopList title={t('trend.concepts')} icon="outfit" rec={tr.concepts} color="#FF6FA8" />
        <TopList title={t('trend.genres')} icon="music" rec={tr.genres} color="#4FA3FF" />
      </div>
      <p className="mt-2 text-sm text-lilac">{t('trend.hint')}</p>
    </Card>
  );
}
