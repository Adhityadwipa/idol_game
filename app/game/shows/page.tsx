'use client';
import { useState } from 'react';
import { calendar } from '@/engine';
import { members } from '@/engine/group';
import { CEREMONIES } from '@/engine/stage';
import { outfitSprite } from '@/engine/style';
import { useGame } from '@/game/store';
import { Card, PageTitle, Tag, useGameT } from '@/ui/game/kit';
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
            options={{ backdrop: 'music_show', anim: 'celebrate', members: members(s, wg).map((m) => ({ id: m.id, app: m.appearance, outfit: outfitSprite(m) })), crowd: 0.8, lightstick: { shape: wg.lightstick, color: wg.official_colors[0]! }, accent: wg.official_colors[0], confetti: true }}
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
        <p className="mb-2 text-sm text-lilac">{CEREMONIES.map((c) => `${t(`ceremony.${c.id}`)} (Mg ${c.week})`).join(' · ')}</p>
        {weekOfYear >= 41 && (
          <div className="mb-2 flex flex-wrap gap-2">
            {myGroups.map((g) => <button key={g.id} className="px-btn" disabled={!!s.award_stage[g.id]} onClick={() => dispatch({ type: 'award_stage', group_id: g.id })}>{s.award_stage[g.id] ? '✓ ' : ''}{t('shows.specialStage', { group: g.name })}</button>)}
          </div>
        )}
        <ul className="grid gap-1 md:grid-cols-2">
          {awards.map((a, k) => {
            const g = s.groups[a.winner_group];
            const me = g?.agency_id === s.player_agency_id;
            return <li key={k} className={`bg-night/60 p-1 text-sm ${me ? 'text-gold' : ''}`}><Tag tone={me ? 'gold' : 'violet'}>{t(`award.${a.category}`)}</Tag> {g?.name} · {t(`ceremony.${a.ceremony}`)} {a.year}</li>;
          })}
        </ul>
      </Card>
    </div>
  );
}
