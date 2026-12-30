'use client';
import { stageEra } from '@/scenes/performance';
import { lineupGuests } from '@/ui/game/guests';
import { releasePerformers } from '@/engine/collab';
import { useArtist } from '@/ui/game/credit';
import { isFocusGroup } from '@/engine/focus';
import { studioCrowd } from '@/engine/fans';
import Link from 'next/link';
import { useState } from 'react';
import { calendar, SHOWS } from '@/engine';
import { SHOW_DAYS } from '@/engine/musicshow';
import { AlbumCover } from '@/ui/game/assets';
import { members } from '@/engine/group';
import { CEREMONIES } from '@/engine/stage';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { Card, PageTitle, Tag, useGameT, PxIcon } from '@/ui/game/kit';
import { PerformanceView } from '@/ui/game/PerformanceView';

export default function ShowsPage() {
  const { t } = useGameT();
  const s = useGame((x) => x.state)!;
  const artist = useArtist(s);
  const dispatch = useGame((x) => x.dispatch);
  const [watch, setWatch] = useState<string | null>(null);
  const lastWeek = s.show_results.length ? s.show_results[s.show_results.length - 1]!.week : 0;
  const recent = s.show_results.filter((r) => r.week === lastWeek);
  const mine = s.show_results.filter((r) => s.releases[r.winner_release]?.agency_id === s.player_agency_id).reverse();
  const { weekOfYear, year } = calendar(s.week);
  const awards = s.awards.filter((a) => a.year === year || a.year === year - 1).slice(-30).reverse();
  const myGroups = Object.values(s.groups).filter((g) => g.agency_id === s.player_agency_id && g.status === 'active' && isFocusGroup(s, g.id));
  const winner = watch ? s.releases[watch] : undefined;
  const wg = winner ? s.groups[winner.group_id] : undefined;
  return (
    <div className="flex flex-col gap-3">
      <PageTitle icon="trophy">{t('nav.shows')}</PageTitle>
      {wg && winner && (
        <Card>
          <h2 className="mb-2 text-xl font-bold text-gold">🏆 {artist(winner)} — “{winner.title}”</h2>
          <PerformanceView
            options={{ backdrop: 'music_show', anim: 'celebrate', members: releasePerformers(s, winner, 8).map((m) => ({ id: m.id, app: m.appearance, outfit: outfitSprite(m, 'stage') })), crowd: studioCrowd(wg), lightstick: { shape: wg.lightstick, color: wg.official_colors[0]! }, ...stageEra(wg), confetti: true, guests: lineupGuests(s, [wg.id]) }}
            duration={20}
            onDone={() => setWatch(null)}
          />
        </Card>
      )}
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('ms.weekTitle')} {recent.length ? `· ${t('ms.weekOf', { w: calendar(lastWeek).weekOfMonth })}` : ''}</h2>
        {!recent.length && <p className="text-lilac">{t('ms.none')}</p>}
        {/* kalender Senin–Minggu: satu music show per hari */}
        <div className="grid grid-cols-7 gap-1" aria-hidden={!recent.length}>
          {[1, 2, 3, 4, 5, 6, 7].map((d) => {
            const show = SHOWS.find((x) => SHOW_DAYS[x] === d);
            const r = show ? recent.find((x) => x.show === show) : undefined;
            const rel = r ? s.releases[r.winner_release] : undefined;
            const mineWin = rel?.agency_id === s.player_agency_id;
            return (
              <div key={d} className={`flex min-h-20 flex-col items-center border-2 p-0.5 text-center ${mineWin ? 'border-gold bg-violet' : show ? 'border-violet bg-night' : 'border-violet/40 bg-night/40'}`}>
                <span className="text-xs font-bold text-lilac">{t(`day.${d}`).slice(0, 3)}</span>
                {show ? (
                  <>
                    <PxIcon name={mineWin ? 'trophy' : 'tv'} />
                    <span className="text-[0.7rem] leading-tight">{rel ? artist(rel) : '—'}</span>
                  </>
                ) : <span className="mt-2 text-xs text-lilac">—</span>}
              </div>
            );
          })}
        </div>
        <div className="mt-2 grid gap-2 md:grid-cols-2">
          {[...recent].sort((a, b) => SHOW_DAYS[a.show] - SHOW_DAYS[b.show]).map((r) => {
            const rel = s.releases[r.winner_release];
            const g = rel ? s.groups[rel.group_id] : undefined;
            const top = r.scores[0]?.score ?? 1;
            return (
              <div key={r.show} className="border-2 border-violet bg-night/60 p-2">
                <div className="flex items-center gap-2">
                  {g && rel && <AlbumCover s={s} g={g} title={rel.title} concept={rel.concept} seed={rel.cover_seed} scale={1} />}
                  <div className="min-w-0 flex-1">
                    <div className="text-sm text-lilac">{t(`day.${SHOW_DAYS[r.show]}`)} · {t(`show.${r.show}`)}</div>
                    <div className="truncate font-bold text-gold">{t('ms.no1')} {rel ? artist(rel) : g?.name} — “{rel?.title}”</div>
                    {rel?.agency_id === s.player_agency_id && <Tag tone="gold">{t('ms.mine')}</Tag>}
                  </div>
                </div>
                <ol className="mt-1 flex flex-col gap-0.5 text-sm">
                  {r.scores.slice(0, 3).map((x, k) => {
                    const rr = s.releases[x.release_id];
                    return (
                      <li key={x.release_id} className={`flex items-center gap-1 ${rr?.agency_id === s.player_agency_id ? 'text-pink' : ''}`}>
                        <span className="w-4">{k + 1}</span>
                        <span className="w-24 truncate">{rr ? artist(rr) : '?'}</span>
                        <span className="h-2 flex-1 bg-night" aria-hidden><span className={`block h-full ${k === 0 ? 'bg-gold' : 'bg-lilac'}`} style={{ width: `${(x.score / top) * 100}%` }} /></span>
                        <span className="w-14 text-right tabular-nums">{x.score}</span>
                      </li>
                    );
                  })}
                </ol>
                {g && <button className="px-btn secondary mt-1" onClick={() => setWatch(r.winner_release)}>{t('ms.watch')}</button>}
              </div>
            );
          })}
        </div>
      </Card>
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('shows.myWins')} ({mine.length})</h2>
        <ul className="text-sm">{mine.slice(0, 20).map((r, k) => <li key={k}>{t(`show.${r.show}`)} · “{s.releases[r.winner_release]?.title}” · {t('hud.week', { year: calendar(r.week).year, month: t(`month.${calendar(r.week).month}`), week: calendar(r.week).weekOfMonth })}</li>)}</ul>
      </Card>
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('shows.awardSeason')}</h2>
        <p className="mb-2 text-sm text-lilac">{CEREMONIES.filter((c) => c.kind === 'music').map((c) => `${t(`ceremony.${c.id}`)} (Mg ${c.week})`).join(' · ')}</p>
        {weekOfYear >= 41 && (
          <div className="mb-2 flex flex-wrap gap-2">
            {myGroups.map((g) => <button key={g.id} className="px-btn" disabled={!!s.award_stage[g.id]} onClick={() => dispatch({ type: 'award_stage', group_id: g.id })}>{s.award_stage[g.id] ? '✓ ' : ''}{t('shows.specialStage', { group: g.name })}</button>)}
          </div>
        )}
        <Link href="/game/awards" className="px-btn inline-flex items-center gap-2"><PxIcon name="trophy" /> {t('aw.open')}</Link>
      </Card>
    </div>
  );
}
