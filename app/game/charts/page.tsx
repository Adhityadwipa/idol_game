'use client';
import { useState } from 'react';
import { CHARTS, type ChartId } from '@/engine';
import { useGame } from '@/game/store';
import { Card, PageTitle, PxIcon, Tag, useGameT } from '@/ui/game/kit';
import { AlbumCover } from '@/ui/game/assets';

const MEDAL = ['#FFC857', '#D9DEE8', '#E39B5B'];

export default function ChartsPage() {
  const { t, num } = useGameT();
  const s = useGame((x) => x.state)!;
  const [chart, setChart] = useState<ChartId>('melodyon');
  const [onlyMine, setOnlyMine] = useState(false);
  const data = s.charts[chart];
  const isMine = (rid: string) => s.releases[rid]?.agency_id === s.player_agency_id;
  // ringkasan: semua lagu agensi kita yang masuk chart mana pun
  const mineAll = new Map<string, { chart: ChartId; rank: number }[]>();
  for (const c of CHARTS)
    for (const e of s.charts[c]?.entries ?? []) if (isMine(e.release_id)) mineAll.set(e.release_id, [...(mineAll.get(e.release_id) ?? []), { chart: c, rank: e.rank }]);
  const entries = (data?.entries ?? []).filter((e) => !onlyMine || isMine(e.release_id));
  return (
    <div className="flex flex-col gap-3">
      <PageTitle icon="chart" right={<Tag tone="pink">{t('chart.mineCount', { n: mineAll.size })}</Tag>}>{t('nav.charts')}</PageTitle>
      {mineAll.size > 0 && (
        <Card>
          <h2 className="mb-2 flex items-center gap-2 text-xl font-bold text-gold"><PxIcon name="star" /> {t('chart.ourSongs')}</h2>
          <ul className="flex flex-col gap-1.5" data-testid="chart-mine">
            {[...mineAll].map(([rid, list]) => {
              const r = s.releases[rid]!;
              const g = s.groups[r.group_id]!;
              return (
                <li key={rid} className="flex items-center gap-2 border-l-4 border-gold bg-pink/25 p-1.5">
                  <AlbumCover s={s} g={g} title={r.title} concept={r.concept} seed={r.cover_seed} scale={0.5} />
                  <div className="min-w-0 flex-1">
                    <b className="block truncate text-pink">{r.title}</b>
                    <span className="text-sm text-lilac">{g.name}</span>
                  </div>
                  <div className="flex flex-wrap justify-end gap-1">
                    {list.map((x) => (
                      <button key={x.chart} onClick={() => setChart(x.chart)} className="border-2 border-night bg-night px-1.5 text-sm" title={t(`chart.${x.chart}`)}>
                        <span className="text-lilac">{t(`chart.${x.chart}`).slice(0, 8)}</span> <b className="text-gold">#{x.rank}</b>
                      </button>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      <div className="flex flex-wrap gap-2">{CHARTS.map((c) => <button key={c} className={`px-btn ${chart === c ? '' : 'secondary'}`} onClick={() => setChart(c)}>{t(`chart.${c}`)}</button>)}</div>
      <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} /> {t('chart.onlyMine')}</label>
      {!entries.length ? (
        <p className="text-lilac">{t(onlyMine ? 'chart.noneMine' : 'chart.empty')}</p>
      ) : (
        <ol className="flex flex-col gap-1">
          {entries.map((e) => {
            const r = s.releases[e.release_id];
            if (!r) return null;
            const g = s.groups[r.group_id]!;
            const mine = r.agency_id === s.player_agency_id;
            const move = e.prev_rank === null ? 'NEW' : e.prev_rank > e.rank ? `▲${e.prev_rank - e.rank}` : e.prev_rank < e.rank ? `▼${e.rank - e.prev_rank}` : '–';
            return (
              <li key={e.release_id} data-mine={mine || undefined}
                className={`grid grid-cols-[2.5rem_auto_1fr_auto] items-center gap-2 p-1 ${mine ? 'border-4 border-gold bg-pink/35 shadow-[0_0_10px_#FF6FA8]' : 'bg-night/60'}`}>
                <b className="flex h-9 w-9 items-center justify-center text-xl" style={e.rank <= 3 ? { background: MEDAL[e.rank - 1], color: '#1b1429' } : { color: '#FFC857' }}>{e.rank}</b>
                <AlbumCover s={s} g={g} title={r.title} concept={r.concept} seed={r.cover_seed} scale={0.5} />
                <div className="min-w-0">
                  <b className={mine ? 'text-pink' : ''}>{r.title}</b> <span className="text-lilac">· {g.name}</span>
                  {mine && <span className="ml-1 bg-gold px-1 text-xs font-bold text-[#1b1429]">★ {t('chart.ours')}</span>}
                </div>
                <div className="text-right text-sm"><span className={move.startsWith('▲') || move === 'NEW' ? 'text-mint' : move.startsWith('▼') ? 'text-ruby' : ''}>{move}</span><div className="text-lilac">{num(e.value)}</div></div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
