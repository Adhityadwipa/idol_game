'use client';
import { useMonthReport } from '@/ui/game/MonthReport';
import { useState } from 'react';
import { useGame } from '@/game/store';
import { AlbumCover } from '@/ui/game/assets';
import { PageTitle, Tag, useGameT } from '@/ui/game/kit';
import { ReleaseResults } from '@/ui/game/ReleaseResults';

/** Hasil rilis: pilih lagu/album, lihat progres penjualan, chart, streaming, MV. */
export default function ResultsPage() {
  const { t } = useGameT();
  const s = useGame((x) => x.state)!;
  const releases = Object.values(s.releases).filter((r) => r.agency_id === s.player_agency_id && r.release_week <= s.week).sort((a, b) => b.release_week - a.release_week);
  const [id, setId] = useState(releases[0]?.id ?? '');
  const r = s.releases[id] ?? releases[0];
  return (
    <div className="flex flex-col gap-3">
      <PageTitle icon="chart">{t('res.title')}</PageTitle>
      {!r ? <p className="text-lilac">{t('res.empty')}</p> : (
        <>
          <div className="flex gap-2 overflow-x-auto pb-1" role="tablist">
            {releases.map((x) => {
              const g = s.groups[x.group_id]!;
              return (
                <button key={x.id} role="tab" aria-selected={x.id === r.id} className={`flex w-24 shrink-0 flex-col items-center gap-1 border-2 p-1 ${x.id === r.id ? 'border-gold bg-violet' : 'border-violet bg-night'}`} onClick={() => setId(x.id)}>
                  <AlbumCover s={s} g={g} title={x.title} concept={x.concept} seed={x.cover_seed} scale={1} />
                  <span className="w-full truncate text-sm">{x.title}</span>
                  <Tag tone={s.week - x.release_week < 24 ? 'mint' : 'violet'}>{s.week - x.release_week < 24 ? t('res.live') : t('res.ended')}</Tag>
                </button>
              );
            })}
          </div>
          <div>
            <h2 className="text-xl font-bold text-pink">“{r.title}” <span className="text-base text-lilac">· {s.groups[r.group_id]?.name} · {t(`format.${r.format}`)}</span></h2>
          </div>
          {s.week - r.release_week >= 4 && <button className="px-btn gold self-start" onClick={() => useMonthReport.getState().open(r.id)}>{t('month.open')}</button>}
          <ReleaseResults s={s} r={r} />
        </>
      )}
    </div>
  );
}
