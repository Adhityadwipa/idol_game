'use client';
// Pratinjau panggung untuk ditinjau pemilik. Tidak ditautkan dari menu. ?venue=arena&crowd=0.9&n=5 atau ?show=1 (music show)
import { makeRng } from '@/engine/core';
import { generateIdol } from '@/engine/idol';
import { newGame } from '@/engine/world';
import { buildPerformance } from '@/scenes/performance';
import { PixelStage, type StageInfo } from '@/scenes/PixelStage';

function mount({ app, width, height }: StageInfo) {
  const q = new URLSearchParams(window.location.search);
  const state = newGame({ seed: 7, agencyName: 'Preview' });
  const members = Array.from({ length: Math.max(1, Math.min(13, Number(q.get('n') ?? 5) || 5)) }, (_, k) => {
    const idol = generateIdol(state, makeRng(80 + k), { quality: 0.6 });
    return { id: `p${k}`, app: idol.appearance, outfit: null };
  });
  const perf = buildPerformance(app, width, height, {
    backdrop: q.get('show') ? 'music_show' : 'concert', venue: q.get('show') ? undefined : (q.get('venue') ?? 'arena'), members, anim: 'dance-3', crowd: Number(q.get('crowd') ?? 0.9),
    lightstick: { shape: 'heart', color: '#FF6FA8' }, accent: '#FF6FA8', lines: members.map((m) => m.id), confetti: true, reduceMotion: false,
  });
  return () => perf.destroy();
}

export default function StagePreview() {
  return <PixelStage mode="landscape" className="h-dvh w-full" onLayout={mount} />;
}
