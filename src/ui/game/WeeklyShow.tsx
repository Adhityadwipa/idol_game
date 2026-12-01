'use client';
import { create } from 'zustand';
import { calendar, type AwardResult, type GameState } from '@/engine';
import { Logo } from './assets';
import { CategoryView } from './AwardShow';
import { useGameT } from './kit';

/** Rekap akhir minggu: semua grup yang sedang promosi berkumpul, lalu 3 besar chart → juara minggu ini. */
export const useWeeklyShow = create<{ week: number | null; open: (w: number) => void; close: () => void }>((set) => ({
  week: null,
  open: (week) => set({ week }),
  close: () => set({ week: null }),
}));

export function promotingGroups(s: GameState) {
  return Object.values(s.groups).filter((g) => g.status === 'active' && g.last_release_week !== null && s.week - g.last_release_week <= 4);
}

export function WeeklyShowOverlay({ s }: { s: GameState }) {
  const { t } = useGameT();
  const week = useWeeklyShow((x) => x.week);
  const close = useWeeklyShow((x) => x.close);
  const entries = s.charts.melodyon?.entries.slice(0, 3) ?? [];
  if (week === null || entries.length < 2) return null;
  const cat: AwardResult = {
    year: 0, ceremony: 'weekly', category: 'weekly_chart', winner_group: s.releases[entries[0]!.release_id]?.group_id ?? '', nominees: [],
    top: entries.map((e) => ({ group: s.releases[e.release_id]?.group_id ?? '', release: e.release_id, score: e.value })),
  };
  const { year, month, weekOfMonth } = calendar(week);
  const lineup = promotingGroups(s).sort((a, b) => Number(b.agency_id === s.player_agency_id) - Number(a.agency_id === s.player_agency_id)).slice(0, 18);
  // tiap grup kita ditampilkan terpisah: lagu terbaru & peringkat minggu ini
  const ours = promotingGroups(s).filter((g) => g.agency_id === s.player_agency_id).map((g) => {
    const rid = g.release_ids[g.release_ids.length - 1];
    const rank = s.charts.melodyon?.entries.find((e) => e.release_id === rid)?.rank;
    return { g, title: rid ? s.releases[rid]?.title : undefined, rank };
  });
  const extra = (
    <div className="flex flex-col gap-1" data-testid="weekly-lineup">
      {ours.length > 0 && (
        <div className="grid gap-1" data-testid="weekly-ours">
          {ours.map(({ g, title, rank }) => (
            <div key={g.id} className="flex items-center gap-2 border-2 border-gold bg-pink/20 px-1 py-0.5 text-sm">
              <Logo name={g.name} color={g.official_colors[0]!} style={g.logo_style} scale={1} />
              <span className="min-w-0 flex-1 truncate">“{title ?? '—'}”</span>
              <b className={rank && rank <= 3 ? 'text-gold' : 'text-snow'}>{rank ? `#${rank}` : t('cev.out')}</b>
            </div>
          ))}
        </div>
      )}
      <span className="text-sm text-lilac">{t('wks.lineup', { n: promotingGroups(s).length })}</span>
      <div className="flex flex-wrap gap-1">
        {lineup.map((g) => (
          <span key={g.id} className={`flex items-center gap-1 border-2 px-1 text-xs ${g.agency_id === s.player_agency_id ? 'border-gold bg-pink/30' : 'border-night bg-night/70'}`} style={{ animation: 'px-pop .3s both' }}>
            <Logo name={g.name} color={g.official_colors[0]!} style={g.logo_style} scale={1} />
          </span>
        ))}
      </div>
    </div>
  );
  return (
    <CategoryView key={week} s={s} q={{ ceremony: 'weekly', year }} cat={cat} step={0} total={1} onNext={close} onSkip={close}
      heading={t('wks.heading', { y: year, m: t(`month.${month}`), w: weekOfMonth })} title={t('wks.title')} extra={extra} />
  );
}
