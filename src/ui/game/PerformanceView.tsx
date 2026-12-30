'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { buildPerformance, type PerfOptions } from '@/scenes/performance';
import { PixelStage, type StageInfo } from '@/scenes/PixelStage';
import { useSettings } from '../settings';

/** Adegan panggung dengan tombol Skip & ×2 (solusi K17). */
export function PerformanceView({ options, duration, onDone, className }: { options: PerfOptions; duration?: number; onDone?: () => void; className?: string }) {
  const reduceMotion = useSettings((s) => s.reduceMotion);
  const [speed, setSpeed] = useState(1);
  const [left, setLeft] = useState(duration ?? 0);
  const ctl = useRef<{ setSpeed: (s: number) => void } | null>(null);
  const key = JSON.stringify([options.backdrop, options.members.map((m) => m.id), options.anim, options.crowd, options.lightstick, options.era, reduceMotion]);
  const onLayout = useCallback(
    ({ app, width, height }: StageInfo) => {
      const p = buildPerformance(app, width, height, { ...options, reduceMotion });
      ctl.current = p;
      return () => p.destroy();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- dibangun ulang saat isi adegan berubah
    [key],
  );
  useEffect(() => {
    if (!duration || !onDone) return;
    const id = window.setInterval(() => {
      setLeft((l) => {
        const n = l - speed;
        if (n <= 0) {
          window.clearInterval(id);
          onDone();
        }
        return n;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [duration, onDone, speed]);
  return (
    <div className="relative">
      <PixelStage onLayout={onLayout} className={className ?? 'aspect-video max-h-[55dvh] w-full'} />
      {duration && onDone && (
        <div className="absolute right-2 bottom-2 flex gap-2">
          <span className="bg-night/80 px-2 py-2 tabular-nums">{Math.max(0, Math.ceil(left))}s</span>
          <button
            className="px-btn secondary"
            onClick={() => {
              const s = speed === 1 ? 2 : 1;
              setSpeed(s);
              ctl.current?.setSpeed(s);
            }}
          >
            ×{speed === 1 ? 2 : 1}
          </button>
          <button className="px-btn" onClick={onDone}>Skip ▶▶</button>
        </div>
      )}
    </div>
  );
}
