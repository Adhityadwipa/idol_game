'use client';
import { seasonOf, type Season } from '@/engine/studio';
import { useSettings } from '../settings';

const LOOK: Record<Season, { color: string[]; w: number; h: number; dur: number; n: number; sway: number }> = {
  winter: { color: ['#FFFFFF', '#DCEBFF'], w: 5, h: 5, dur: 11, n: 22, sway: 24 },
  spring: { color: ['#FF9FC4', '#FFD0E2'], w: 7, h: 5, dur: 12, n: 14, sway: 60 },
  summer: { color: ['#FFE08A', '#FFF4C8'], w: 4, h: 4, dur: 16, n: 9, sway: 40 },
  autumn: { color: ['#9BC7FF', '#C9E2FF'], w: 2, h: 12, dur: 2.4, n: 24, sway: -14 },
};
/** Salju, kelopak, kunang-kunang, atau hujan sesuai bulan. Mati bila "kurangi gerakan" aktif. */
export function SeasonFx({ week, season }: { week: number; season?: Season }) {
  const reduce = useSettings((x) => x.reduceMotion);
  if (reduce) return null;
  const l = LOOK[season ?? seasonOf(week)];
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden data-testid="season-fx">
      {Array.from({ length: l.n }, (_, k) => (
        <i key={k} className="px-fall" style={{ left: `${(k * 61.8) % 100}%`, width: l.w, height: l.h, background: l.color[k % 2], animationDuration: `${l.dur * (0.8 + ((k * 7) % 5) / 10)}s`, animationDelay: `${-((k * 37) % 100) / 100 * l.dur * 1.2}s`, '--sway': `${l.sway}px` } as React.CSSProperties} />
      ))}
    </div>
  );
}
