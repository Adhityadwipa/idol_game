'use client';
import { ArtistGradeBadge } from '@/ui/game/rank';
import { useArtist } from '@/ui/game/credit';
import { useState } from 'react';
import { CHARTS, CHART_REGIONS, type ChartId } from '@/engine';
import { useGame } from '@/game/store';
import { Card, PageTitle, PxIcon, Tag, useGameT } from '@/ui/game/kit';
import { AlbumCover } from '@/ui/game/assets';
import { hasUnlock } from '@/engine/levels';
import { chartEventDefs } from '@/data/catalog';

const MEDAL = ['#FFC857', '#D9DEE8', '#E39B5B'];

export default function ChartsPage() {
  const { t, num } = useGameT();
  const s = useGame((x) => x.state)!;
  const [chart, setChart] = useState<ChartId>('melodyon');
  const [region, setRegion] = useState<keyof typeof CHART_REGIONS>('KR');
  const [onlyMine, setOnlyMine] = useState(false);
  const data = s.charts[chart];
  const isMine = (rid: string) => s.releases[rid]?.agency_id === s.player_agency_id;
  // ringkasan: semua lagu agensi kita yang masuk chart mana pun
  const mineAll = new Map<string, { chart: ChartId; rank: number }[]>();
  for (const c of CHARTS.filter((x) => x !== 'hoshizora' || hasUnlock(s, 'japan')))
    for (const e of s.charts[c]?.entries ?? []) if (isMine(e.release_id)) mineAll.set(e.release_id, [...(mineAll.get(e.release_id) ?? []), { chart: c, rank: e.rank }]);
  const entries = (data?.entries ?? []).filter((e) => !onlyMine || isMine(e.release_id));
  const events = s.chart_events ?? [];
  const artist = useArtist(s);
  const evOf = (rid: string) => events.find((e) => e.release_id === rid);
  const icon = (kind: string) => chartEventDefs().find((d) => d.id === kind)?.icon ?? 'news';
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
                    <span className="text-sm text-lilac">{artist(r)}</span>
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
      {events.length > 0 && (
        <Card>
          <h2 className="mb-2 flex items-center gap-2 text-xl font-bold text-gold"><PxIcon name="news" /> {t('cev.title')}</h2>
          <ul className="flex flex-col gap-1" data-testid="chart-events">
            {[...events].sort((a, b) => Number(isMine(b.release_id)) - Number(isMine(a.release_id)) || b.start - a.start).slice(0, 8).map((e) => {
              const r = s.releases[e.release_id];
              const g = r ? s.groups[r.group_id] : undefined;
              if (!r || !g) return null;
              const rank = s.charts[chart]?.entries.find((x) => x.release_id === r.id)?.rank;
              return (
                <li key={e.id} className={`flex items-center gap-2 border-l-4 p-1.5 ${e.sign > 0 ? 'border-mint' : 'border-ruby'} ${isMine(r.id) ? 'bg-pink/25' : 'bg-night/60'}`}>
                  <PxIcon name={icon(e.kind)} />
                  <div className="min-w-0 flex-1">
                    <b className="block truncate">{t(`cev.${e.kind}`)}</b>
                    <span className="block truncate text-sm text-lilac">“{r.title}” · {artist(r)}{s.week - r.release_week > 24 ? ` · ${t('cev.oldSong')}` : ''}</span>
                  </div>
                  <span className={`text-right text-sm font-bold ${e.sign > 0 ? 'text-mint' : 'text-ruby'}`}>{e.sign > 0 ? '▲' : '▼'} ×{e.mult.toFixed(1)}<span className="block text-xs font-normal text-lilac">{rank ? `#${rank}` : t('cev.out')}</span></span>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      {/* wilayah: Korea / Jepang / Global → chart di wilayah itu */}
      <div className="grid grid-cols-2 gap-1 sm:grid-cols-4" role="tablist" aria-label={t('chart.region')}>
        {(Object.keys(CHART_REGIONS) as (keyof typeof CHART_REGIONS)[]).map((rg) => {
          const locked = rg === 'JP' && !hasUnlock(s, 'japan');
          return (
            <button key={rg} role="tab" aria-selected={region === rg} disabled={locked} data-testid={`chart-region-${rg}`}
              className={`px-btn ${region === rg ? 'gold' : 'secondary'}`} onClick={() => { setRegion(rg); setChart(CHART_REGIONS[rg][0]); }}>
              {locked ? <PxIcon name="lock" /> : <PxIcon name={rg === 'GLOBAL' ? 'plane' : 'chart'} />} {t(`chart.region.${rg}`)}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-2">{(CHART_REGIONS[region] as readonly ChartId[]).map((c) => <button key={c} className={`px-btn ${chart === c ? '' : 'secondary'}`} onClick={() => setChart(c)} data-testid={`chart-tab-${c}`}>{t(`chart.${c}`)}</button>)}</div>
      <p className="text-sm text-lilac">{t(`chart.d.${chart}`)}</p>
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
            const cr = (s.creations ?? []).find((c) => c.release_id === r.id);
            const move = e.prev_rank === null ? 'NEW' : e.prev_rank > e.rank ? `▲${e.prev_rank - e.rank}` : e.prev_rank < e.rank ? `▼${e.rank - e.prev_rank}` : '–';
            return (
              <li key={e.release_id} data-mine={mine || undefined} data-testid="chart-row"
                className={`grid grid-cols-[2.25rem_auto_minmax(0,1fr)_auto] items-center gap-2 p-1 ${mine ? 'border-4 border-gold bg-pink/35 shadow-[0_0_10px_#FF6FA8]' : 'bg-night/60'}`}>
                <b className="flex h-9 w-9 items-center justify-center text-lg" style={e.rank <= 3 ? { background: MEDAL[e.rank - 1], color: '#1b1429' } : { color: '#FFC857' }}>{e.rank}</b>
                <AlbumCover s={s} g={g} title={r.title} concept={r.concept} seed={r.cover_seed} scale={0.5} />
                {/* judul & artis selalu satu baris (terpotong "…"), label di baris kecil sendiri */}
                <div className="min-w-0 leading-tight">
                  <b className={`block truncate ${mine ? 'text-pink' : ''}`}>{r.title}</b>
                  <span className="block truncate text-sm text-lilac"><ArtistGradeBadge s={s} g={g} small /> {artist(r)}</span>
                  {(mine || !!cr || r.market !== undefined && r.market !== 'KR' || !!r.partner_group_ids?.length || !!evOf(e.release_id)) && (
                    <span className="mt-0.5 flex flex-wrap gap-1 text-xs font-bold">
                      {mine && <span className="bg-gold px-1 text-[#1b1429]">★ {t('chart.ours')}</span>}
                      {cr && <span className="bg-gold px-1 text-[#1b1429]" data-testid="chart-credit">✍ {t('cr.credit', { name: s.idols[cr.idol_id]?.stage_name ?? '-' })}</span>}
                      {!!r.partner_group_ids?.length && <span className="bg-sky px-1 text-[#1b1429]" data-testid="chart-collab">{t('credit.collab')}</span>}
                      {r.market && r.market !== 'KR' && <span className="bg-sky px-1 text-[#1b1429]">{t(`mkt.${r.market}`)}</span>}
                      {evOf(e.release_id) && <span className={`max-w-full truncate px-1 ${evOf(e.release_id)!.sign > 0 ? 'bg-mint text-[#1b1429]' : 'bg-ruby text-snow'}`} title={t(`cev.${evOf(e.release_id)!.kind}`)}>{evOf(e.release_id)!.sign > 0 ? '🔥' : '⚠'} {t(`cev.${evOf(e.release_id)!.kind}`)}</span>}
                    </span>
                  )}
                </div>
                <div className="min-w-12 text-right text-sm leading-tight tabular-nums"><span className={move.startsWith('▲') || move === 'NEW' ? 'text-mint' : move.startsWith('▼') ? 'text-ruby' : ''}>{move}</span><div className="text-xs text-lilac">{num(e.value)}</div></div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
