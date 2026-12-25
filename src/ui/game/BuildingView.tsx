'use client';
import { SeasonFx } from './SeasonFx';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BuildingScene } from '@/scenes/building';
import { PixelStage, type StageInfo } from '@/scenes/PixelStage';
import { useGame } from '@/game/store';
import { useSettings } from '../settings';
import { useClock } from './clock';
import { SESSION_MS, useSessions } from './sessions';
import { translate } from '@/i18n';
import type { SessionRoom } from '@/engine/training';
import { outfitSprite } from '@/engine/style';
import { Portrait } from './kit';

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
  const [hidden, setHidden] = useState(0);
  const [chat, setChat] = useState<{ a: string; b: string; rel: number; k: number } | null>(null);
  useEffect(() => {
    if (!chat) return;
    const id = window.setTimeout(() => setChat(null), 4500);
    return () => window.clearTimeout(id);
  }, [chat]);
  const onLayout = useCallback(
    ({ app, width, height }: StageInfo) => {
      const scene = new BuildingScene(app, width, height, {
        onIdol: (id) => useGame.getState().selectIdol(id),
        onRoom: (r) => useGame.getState().selectRoom(r),
        onSessionDone: (id) => void finishSession(scene, id),
        onHidden: (n) => setHidden(n),
        onChat: (a, b, rel) => setChat((c) => ({ a, b, rel, k: (c?.k ?? 0) + 1 })),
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
      // sesi idol yang tidak digambar (lebih dari 5 trainee) tetap berjalan 10 dtk di luar layar
      const timers = new Map<string, number>();
      const syncSessions = (active: Record<string, string>) => {
        scene.setSessions(active as Record<string, SessionRoom>);
        for (const id of Object.keys(active))
          if (!scene.isShown(id) && !timers.has(id)) timers.set(id, window.setTimeout(() => { timers.delete(id); void finishSession(scene, id); }, SESSION_MS));
      };
      syncSessions(useSessions.getState().active);
      const unsubS = useSessions.subscribe((x) => syncSessions(x.active));
      return () => {
        unsub();
        unsubS();
        for (const tm of timers.values()) window.clearTimeout(tm);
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
      {state && <SeasonFx week={state.week} />}
      {hidden > 0 && (
        <div className="pointer-events-none absolute bottom-2 left-2 z-[5] max-w-[45%] rounded bg-night/75 px-2 py-1 text-xs leading-tight text-mint" data-testid="offscreen-trainees">
          {translate(useSettings.getState().locale, 'bld.offscreen', { n: hidden })}
        </div>
      )}
      {chat && state?.idols[chat.a] && state.idols[chat.b] && (
        <div className="px-bubble px-boing pointer-events-none absolute bottom-3 left-1/2 z-[6] flex -translate-x-1/2 items-center gap-2 whitespace-nowrap" data-testid="chat-pop" key={chat.k}>
          <Portrait app={state.idols[chat.a]!.appearance} outfit={outfitSprite(state.idols[chat.a]!)} scale={1} bg="#ffd6e8" />
          <span className="text-center text-sm leading-tight"><b className="block">{state.idols[chat.a]!.stage_name} & {state.idols[chat.b]!.stage_name}</b>{translate(useSettings.getState().locale, chat.rel < 0 ? 'chat.bad' : `chat.${1 + (chat.k % 4)}`)}</span>
          <Portrait app={state.idols[chat.b]!.appearance} outfit={outfitSprite(state.idols[chat.b]!)} scale={1} bg="#cfe6ff" />
        </div>
      )}
      {hint && (
        <div className="px-pop pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 bg-night/85 px-3 py-1 text-sm text-mist" aria-hidden>
          ⇆ {translate(useSettings.getState().locale, 'bld.pan')}
        </div>
      )}
    </div>
  );
}
