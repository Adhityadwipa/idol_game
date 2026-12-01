'use client';
import { releaseArtist } from '@/engine/collab';
import { idolTag } from '@/engine/idol';
import { useMonthReport } from '@/ui/game/MonthReport';
import { useState } from 'react';
import { calendar, type GameState, type Release } from '@/engine';
import { useGame } from '@/game/store';
import { AlbumCover, Logo } from '@/ui/game/assets';
import { Card, PageTitle, PxIcon, Tag, useGameT } from '@/ui/game/kit';
import { ReleaseResults } from '@/ui/game/ReleaseResults';

const GRADE_COLOR: Record<string, string> = { SSS: '#FFC857', SS: '#FF6FA8', S: '#FF8C42', A: '#5ED6A0', B: '#4FA3FF', C: '#B39DDB', D: '#7A6A90' };

/** Hasil rilis: rekap diskografi per grup/solo (tahun, bulan, hasil) + detail progres tiap rilisan. */
export default function ResultsPage() {
  const { t } = useGameT();
  const s = useGame((x) => x.state)!;
  const releases = Object.values(s.releases).filter((r) => r.agency_id === s.player_agency_id && r.release_week <= s.week).sort((a, b) => b.release_week - a.release_week);
  const [view, setView] = useState<'recap' | 'detail'>('recap');
  const [id, setId] = useState(releases[0]?.id ?? '');
  const r = s.releases[id] ?? releases[0];
  return (
    <div className="flex flex-col gap-3">
      <PageTitle icon="chart">{t('res.title')}</PageTitle>
      {!r ? <p className="text-lilac">{t('res.empty')}</p> : (
        <>
          <div className="grid grid-cols-2 gap-1" role="tablist">
            {(['recap', 'detail'] as const).map((v) => (
              <button key={v} role="tab" aria-selected={view === v} data-testid={`res-${v}`} className={`px-btn ${view === v ? '' : 'secondary'}`} onClick={() => setView(v)}>
                <PxIcon name={v === 'recap' ? 'album' : 'chart'} /> {t(`res.view.${v}`)}
              </button>
            ))}
          </div>
          {view === 'recap' ? (
            <Discography s={s} releases={releases} onOpen={(x) => { setId(x); setView('detail'); }} />
          ) : (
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
                <h2 className="text-xl font-bold text-pink">“{r.title}” <span className="text-base text-lilac">· {releaseArtist(s, r)} · {t(`format.${r.format}`)}</span></h2>
              </div>
              {s.week - r.release_week >= 4 && <button className="px-btn gold self-start" onClick={() => useMonthReport.getState().open(r.id)}>{t('month.open')}</button>}
              <ReleaseResults s={s} r={r} />
            </>
          )}
        </>
      )}
    </div>
  );
}

/** Rekap diskografi: pilih grup/solo → ringkasan karier + daftar rilisan per tahun. */
function Discography({ s, releases, onOpen }: { s: GameState; releases: Release[]; onOpen: (id: string) => void }) {
  const { t, num, money } = useGameT();
  const artists = [...new Set(releases.map((r) => r.group_id))].map((id) => s.groups[id]!).filter(Boolean);
  const [gid, setGid] = useState(artists[0]?.id ?? '');
  const g = s.groups[gid] ?? artists[0];
  if (!g) return null;
  const list = releases.filter((r) => r.group_id === g.id);
  const years = [...new Set(list.map((r) => calendar(Math.max(1, r.release_week)).year))].sort((a, b) => b - a);
  const best = Math.min(...list.map((r) => r.peak.melodyon ?? 999));
  const sum = (f: (r: Release) => number) => list.reduce((n, r) => n + f(r), 0);
  const solo = g.member_ids.length === 1;
  return (
    <div className="flex flex-col gap-2" data-testid="discography">
      <div className="flex gap-2 overflow-x-auto pb-1" role="radiogroup">
        {artists.map((x) => (
          <button key={x.id} role="radio" aria-checked={x.id === g.id} className={`flex min-h-11 shrink-0 items-center gap-2 border-4 px-2 ${x.id === g.id ? 'border-gold bg-violet' : 'border-night bg-night/70'}`} onClick={() => setGid(x.id)}>
            <Logo name={x.name} color={x.official_colors[0]!} style={x.logo_style} scale={1} />
            <span className="text-xs text-lilac">{t(x.member_ids.length === 1 ? 'res.solo' : 'res.group')}</span>
          </button>
        ))}
      </div>
      <Card>
        <div className="mb-2 flex items-center gap-2">
          <Logo name={g.name} color={g.official_colors[0]!} style={g.logo_style} scale={2} />
          <div className="min-w-0 flex-1">
            <b className="block text-lg">{g.name}</b>
            <span className="text-sm text-lilac">{t(solo ? 'res.solo' : 'res.group')}{g.debut_week ? ` · ${t('res.debut', { y: calendar(g.debut_week).year, m: t(`month.${calendar(g.debut_week).month}`) })}` : ''}</span>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-1 text-center sm:grid-cols-6">
          {([
            ['album', t('res.k.releases'), num(list.length)],
            ['chart', t('res.k.best'), best < 999 ? `#${best}` : '-'],
            ['disc', t('res.k.sales'), num(sum((r) => r.physical_total))],
            ['music', t('res.k.streams'), num(sum((r) => r.streams_total))],
            ['trophy', t('res.k.wins'), num(sum((r) => r.wins))],
            ['money', t('res.k.revenue'), money(sum((r) => r.revenue))],
          ] as const).map(([ic, label, v]) => (
            <div key={label} className="flex flex-col items-center bg-night/70 p-1">
              <PxIcon name={ic} />
              <b className="text-sm text-gold">{v}</b>
              <span className="text-xs text-lilac">{label}</span>
            </div>
          ))}
        </div>
      </Card>
      {years.map((y) => (
        <section key={y}>
          <h3 className="mb-1 border-l-4 border-gold pl-2 font-bold text-gold">{t('aw.year', { y })}</h3>
          <ol className="flex flex-col gap-1">
            {list.filter((r) => calendar(Math.max(1, r.release_week)).year === y).map((r) => {
              const c = calendar(Math.max(1, r.release_week));
              return (
                <li key={r.id}>
                  <button className="flex w-full items-center gap-2 bg-night/60 p-1.5 text-left hover:bg-violet" onClick={() => onOpen(r.id)} data-testid="disco-row">
                    <span className="flex w-12 shrink-0 flex-col items-center text-xs leading-tight"><b className="text-base text-snow">{t(`month.${c.month}`)}</b>{t('res.week', { w: c.weekOfMonth })}</span>
                    <AlbumCover s={s} g={g} title={r.title} concept={r.concept} seed={r.cover_seed} scale={0.5} />
                    <div className="min-w-0 flex-1">
                      <b className="block truncate text-pink">“{r.title}”</b>
                      <span className="flex flex-wrap gap-1 text-xs">
                        <Tag>{t(`format.${r.format}`)}</Tag>
                        <span className="px-1 font-bold text-[#1b1429]" style={{ background: GRADE_COLOR[r.score.grade] ?? '#B39DDB' }}>{r.score.grade}</span>
                        {r.focus && <Tag tone="sky">{t(`focus.${r.focus}`)}</Tag>}
                        {r.feat && s.idols[r.feat.idol_id] && <Tag tone="pink">{t('res.feat', { name: idolTag(s, s.idols[r.feat.idol_id]!) })}</Tag>}
                      </span>
                      <span className="mt-0.5 block text-xs text-lilac">
                        {t('res.line', { peak: r.peak.melodyon ? `#${r.peak.melodyon}` : '-', sales: num(r.physical_total), streams: num(r.streams_total), mv: num(r.mv_views), wins: r.wins })}
                      </span>
                    </div>
                    <span className="text-lilac">›</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
