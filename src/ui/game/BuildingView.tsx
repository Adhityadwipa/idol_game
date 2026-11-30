'use client';
import { useCallback, useEffect, useRef } from 'react';
import { BuildingScene } from '@/scenes/building';
import { PixelStage, type StageInfo } from '@/scenes/PixelStage';
import { useGame } from '@/game/store';
import { useSettings } from '../settings';
import { useClock } from './clock';

export function BuildingView({ className = '' }: { className?: string }) {
  const state = useGame((s) => s.state);
  const reduceMotion = useSettings((s) => s.reduceMotion);
  const sceneRef = useRef<BuildingScene | null>(null);
  const onLayout = useCallback(
    ({ app, width, height }: StageInfo) => {
      const scene = new BuildingScene(app, width, height, {
        onIdol: (id) => useGame.getState().selectIdol(id),
        onRoom: (r) => useGame.getState().selectRoom(r),
        reduceMotion,
      });
      sceneRef.current = scene;
      const s = useGame.getState().state;
      if (s) scene.update(s);
      scene.setProgress(useClock.getState().progress);
      const unsub = useClock.subscribe((c) => scene.setProgress(c.progress));
      return () => {
        unsub();
        scene.destroy();
        sceneRef.current = null;
      };
    },
    [reduceMotion],
  );
  useEffect(() => {
    if (state) sceneRef.current?.update(state);
  }, [state]);
  return <PixelStage onLayout={onLayout} fit="fill" className={className} />;
}
