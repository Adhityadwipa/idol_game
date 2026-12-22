'use client';
import { asset } from '@/lib/basePath';
// SFX prosedural via Web Audio API + slot BGM opsional (VISUAL_SPEC §9). Game tetap jalan tanpa file.
type Sfx = 'click' | 'coin' | 'cheer' | 'trophy' | 'notify' | 'error';

let ctx: AudioContext | null = null;
let bgm: HTMLAudioElement | null = null;

export function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function tone(c: AudioContext, freq: number, start: number, dur: number, type: OscillatorType, vol: number) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, c.currentTime + start);
  g.gain.setValueAtTime(vol, c.currentTime + start);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + start + dur);
  o.connect(g).connect(c.destination);
  o.start(c.currentTime + start);
  o.stop(c.currentTime + start + dur + 0.02);
}

export function playSfx(kind: Sfx, volume: number): void {
  if (volume <= 0) return;
  const c = audio();
  if (!c) return;
  const v = 0.15 * volume;
  switch (kind) {
    case 'click': tone(c, 660, 0, 0.05, 'square', v * 0.6); break;
    case 'coin': tone(c, 988, 0, 0.08, 'square', v); tone(c, 1319, 0.08, 0.18, 'square', v); break;
    case 'notify': tone(c, 523, 0, 0.1, 'triangle', v); tone(c, 784, 0.1, 0.15, 'triangle', v); break;
    case 'error': tone(c, 220, 0, 0.15, 'sawtooth', v * 0.6); break;
    case 'trophy': [523, 659, 784, 1047].forEach((f, k) => tone(c, f, k * 0.1, 0.25, 'square', v)); break;
    case 'cheer': {
      // derau penonton: noise buffer singkat
      const len = Math.floor(c.sampleRate * 0.6);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource();
      const g = c.createGain();
      g.gain.value = v * 0.8;
      src.buffer = buf;
      src.connect(g).connect(c.destination);
      src.start();
      break;
    }
  }
}

/** Putar BGM dari public/audio/bgm/manifest.json bila ada (diisi pemilik proyek). */
export async function setBgm(on: boolean, volume: number): Promise<void> {
  if (!on || volume <= 0) {
    bgm?.pause();
    return;
  }
  if (!bgm) {
    try {
      const res = await fetch(asset('/audio/bgm/manifest.json'));
      const { tracks } = (await res.json()) as { tracks: string[] };
      if (!tracks?.length) return;
      bgm = new Audio(`/audio/bgm/${tracks[0]}`);
      bgm.loop = true;
    } catch {
      return;
    }
  }
  bgm.volume = Math.min(1, volume * 0.5);
  void bgm.play().catch(() => undefined);
}
