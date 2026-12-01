'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BuildingScene } from '@/scenes/building';
import { PixelStage, type StageInfo } from '@/scenes/PixelStage';
import { useGame } from '@/game/store';
import { useSettings } from '../settings';
import { useClock } from './clock';
import { useSessions } from './sessions';
import { translate } from '@/i18n';
import type { SessionRoom } from '@/engine/training';

const GRADE_COLOR = { good: '#F4EEFF', great: '#5ED6A0', perfect: '#FFC857' } as const;

/** Sesi selesai: kirim aksi ke engine, lalu tampilkan poin yang naik di atas kepala idol. */
async function finishSession(scene: BuildingScene, id: string) {
  const room = useSessions.getState().active[id];
  useSessions.getState().end(id);
  if (!room) return;
  const ok = await useGame.getState().dispatch({ type: 'train_session', idol_id: id, room: room as SessionRoom });
  const st = useGame.getState().state;
  const res = st?.last_session;
  if (!ok || !res || res.idol_id !== id) return;
  const loc = useSettings.getState().locale;
  const lines: { text: string; color: string }[] = [{ text: translate(loc, `sess.${res.grade}`).toUpperCase(), color: GRADE_COLOR[res.grade] }];
  for (const [k, v] of Object.entries(res.gains)) lines.push({ text: `+${v} ${translate(loc, `stat.${k}`).toUpperCase()}`, color: '#FFFFFF' });
  scene.showGains(id, lines);
}

export function BuildingView({ className = '' }: { className?: string }) {
  const state = useGame((s) => s.state);
  const reduceMotion = useSettings((s) => s.reduceMotion);
  const sceneRef = useRef<BuildingScene | null>(null);
  const [hint, setHint] = useState(false);
  const onLayout = useCallback(
    ({ app, width, height }: StageInfo) => {
      const scene = new BuildingScene(app, width, height, {
        onIdol: (id) => useGame.getState().selectIdol(id),
        onRoom: (r) => useGame.getState().selectRoom(r),
        onSessionDone: (id) => void finishSession(scene, id),
        reduceMotion,
      });
      sceneRef.current = scene;
      const s = useGame.getState().state;
      if (s) scene.update(s);
      // petunjuk geser sebentar bila gedung lebih lebar dari layar
      if (scene.canPanX) {
        setHint(true);
        window.setTimeout(() => setHint(false), 5000);
      }
      scene.setProgress(useClock.getState().progress);
      const unsub = useClock.subscribe((c) => scene.setProgress(c.progress));
      scene.setSessions(useSessions.getState().active);
      const unsubS = useSessions.subscribe((x) => scene.setSessions(x.active));
      return () => {
        unsub();
        unsubS();
        scene.destroy();
        sceneRef.current = null;
      };
    },
    [reduceMotion],
  );
  useEffect(() => {
    if (state) sceneRef.current?.update(state);
  }, [state]);
  return (
    <div className={className}>
      <PixelStage onLayout={onLayout} fit="fill" className="h-full w-full" />
      {hint && (
        <div className="px-pop pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 bg-night/85 px-3 py-1 text-sm text-mist" aria-hidden>
          ⇆ {translate(useSettings.getState().locale, 'bld.pan')}
        </div>
      )}
    </div>
  );
}
