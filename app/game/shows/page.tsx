'use client';
import { studioCrowd } from '@/engine/fans';
import Link from 'next/link';
import { useState } from 'react';
import { calendar } from '@/engine';
import { members } from '@/engine/group';
import { CEREMONIES } from '@/engine/stage';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { Card, PageTitle, Tag, useGameT, PxIcon } from '@/ui/game/kit';
import { PerformanceView } from '@/ui/game/PerformanceView';

export default function ShowsPage() {
  const { t } = useGameT();
  const s = useGame((x) => x.state)!;
  const dispatch = useGame((x) => x.dispatch);
  const [watch, setWatch] = useState<string | null>(null);
  const lastWeek = s.show_results.length ? s.show_results[s.show_results.length - 1]!.week : 0;
  const recent = s.show_results.filter((r) => r.week === lastWeek);
  const mine = s.show_results.filter((r) => s.releases[r.winner_release]?.agency_id === s.player_agency_id).reverse();
  const { weekOfYear, year } = calendar(s.week);
  const awards = s.awards.filter((a) => a.year === year || a.year === year - 1).slice(-30).reverse();
  const myGroups = Object.values(s.groups).filter((g) => g.agency_id === s.player_agency_id && g.status === 'active');
  const winner = watch ? s.releases[watch] : undefined;
  const wg = winner ? s.groups[winner.group_id] : undefined;
  return (
    <div className="flex flex-col gap-3">
      <PageTitle icon="trophy">{t('nav.shows')}</PageTitle>
      {wg && winner && (
        <Card>
          <h2 className="mb-2 text-xl font-bold text-gold">🏆 {wg.name} — “{winner.title}”</h2>
          <PerformanceView
            options={{ backdrop: 'music_show', anim: 'celebrate', members: members(s, wg).map((m) => ({ id: m.id, app: m.appearance, outfit: outfitSprite(m) })), crowd: studioCrowd(wg), lightstick: { shape: wg.lightstick, color: wg.official_colors[0]! }, accent: wg.official_colors[0], confetti: true }}
            duration={20}
            onDone={() => setWatch(null)}
          />
        </Card>
      )}
      <Card>
        <h2 className="mb-2 text-xl font-bold text-gold">{t('shows.thisWeek')}</h2>
        {!recent.length && <p className="text-lilac">{t('shows.none')}</p>}
        <div className="grid gap-2 md:grid-cols-2">
          {recent.map((r) => {
            const rel = s.releases[r.winner_release];
            const g = rel ? s.groups[rel.group_id] : undefined;
            return (
              <div key={r.show} className="bg-night/60 p-2">
                <div className="font-bold">{t(`show.${r.show}`)}</div>
                <ol className="text-sm">
                  {r.scores.map((x, k) => {
                    const rr = s.releases[x.release_id];
                    return <li key={x.release_id} className={rr?.agency_id === s.player_agency_id ? 'text-pink' : ''}>{k + 1}. {rr ? s.groups[rr.group_id]?.name : '?'} — {rr?.title} · {x.score}</li>;
                  })}
                </ol>
                {g && <button className="px-btn secondary mt-1" onClick={() => setWatch(r.winner_release)}>{t('shows.watch')}</button>}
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
