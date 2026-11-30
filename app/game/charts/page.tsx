'use client';
import { useState } from 'react';
import { CHARTS, type ChartId } from '@/engine';
import { useGame } from '@/game/store';
import { PageTitle, useGameT } from '@/ui/game/kit';
import { AlbumCover } from '@/ui/game/assets';

export default function ChartsPage() {
  const { t, num } = useGameT();
  const s = useGame((x) => x.state)!;
  const [chart, setChart] = useState<ChartId>('melodyon');
  const data = s.charts[chart];
  return (
    <div>
      <PageTitle icon="chart">{t('nav.charts')}</PageTitle>
      <div className="mb-3 flex flex-wrap gap-2">{CHARTS.map((c) => <button key={c} className={`px-btn ${chart === c ? '' : 'secondary'}`} onClick={() => setChart(c)}>{t(`chart.${c}`)}</button>)}</div>
      {!data?.entries.length ? (
        <p className="text-lilac">{t('chart.empty')}</p>
      ) : (
        <ol className="flex flex-col gap-1">
          {data.entries.map((e) => {
            const r = s.releases[e.release_id];
            if (!r) return null;
            const g = s.groups[r.group_id]!;
            const mine = r.agency_id === s.player_agency_id;
            const move = e.prev_rank === null ? 'NEW' : e.prev_rank > e.rank ? `▲${e.prev_rank - e.rank}` : e.prev_rank < e.rank ? `▼${e.rank - e.prev_rank}` : '–';
            return (
              <li key={e.release_id} className={`grid grid-cols-[2.5rem_auto_1fr_auto] items-center gap-2 p-1 ${mine ? 'bg-pink/30' : 'bg-night/60'}`}>
                <b className="text-center text-xl text-gold">{e.rank}</b>
                <AlbumCover s={s} g={g} title={r.title} concept={r.concept} seed={r.cover_seed} scale={0.5} />
                <div className="min-w-0"><b className={mine ? 'text-pink' : ''}>{r.title}</b> <span className="text-lilac">· {g.name}</span></div>
                <div className="text-right text-sm"><span className={move.startsWith('▲') || move === 'NEW' ? 'text-mint' : move.startsWith('▼') ? 'text-ruby' : ''}>{move}</span><div className="text-lilac">{num(e.value)}</div></div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
