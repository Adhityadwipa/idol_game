// Pemutar lagu berlapis: menjadwalkan nada 16 langkah per bar lewat Web Audio.
import { TUNE_STEPS, type Tune } from '@/engine/craft';
import { audio, tone } from './sfx';

const STEP = [0.165, 0.128, 0.105];
const ROOTS = [0, -3, -7, -5];
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16];
const hz = (semi: number) => 261.63 * 2 ** (semi / 12);
// x = bunyi. Baris: kick, snare, hi-hat
const DRUM = [['x...x...x...x...', '....x.......x...', '..x...x...x...x.'], ['x.....x.x.......', '....x.......x...', 'x.x.x.x.x.x.x.x.'], ['x..x..x...x.x...', '....x..x....x...', 'xxxxxxxxxxxxxxxx'], ['x.......x.x.....', '........x.......', '....x.......x...']];
const BASS = ['x.......x.......', 'x..x..x.x..x..x.', 'x.x.x.x.x.x.x.x.', 'x.....x...x.....'];
const CHORD = [[0, 8], [0, 3, 6, 8, 11, 14], [4, 12], [0, 2, 4, 6, 8, 10, 12, 14]];

/** Putar berulang sampai fungsi yang dikembalikan dipanggil. onStep memberi ketukan melodi 0–7. */
export function playTune(tune: Tune, volume: number, onStep?: (beat: number) => void): () => void {
  const c = volume > 0 ? audio() : null;
  if (!c) return () => {};
  const dt = STEP[tune.tempo]!;
  const v = 0.16 * volume;
  let next = c.currentTime + 0.08;
  let n = 0;
  const run = () => {
    if (document.hidden) { next = c.currentTime + 0.08; return; }
    if (next < c.currentTime) next = c.currentTime + 0.02;
    while (next < c.currentTime + 0.2) {
      const s = n % 16, root = ROOTS[Math.floor(n / 16) % 4]!, at = next - c.currentTime;
      const d = DRUM[tune.drum - 1];
      if (d?.[0]![s] === 'x') tone(c, 70, at, 0.16, 'sine', v * 2);
      if (d?.[1]![s] === 'x') { tone(c, 190, at, 0.09, 'triangle', v * 1.1); tone(c, 1700, at, 0.05, 'sawtooth', v * 0.2); }
      if (d?.[2]![s] === 'x') tone(c, 7200, at, 0.03, 'square', v * 0.12);
      if (BASS[tune.bass - 1]?.[s] === 'x') tone(c, hz(root - 24), at, dt * 2, 'triangle', v * 1.3);
      if (CHORD[tune.chord - 1]?.includes(s)) for (const k of [0, 4, 7]) tone(c, hz(root + (root === -3 && k === 4 ? 3 : k)), at, tune.chord === 1 ? dt * 8 : dt * 2.5, 'sine', v * 0.35);
      if (s % 2 === 0) {
        const beat = s / 2;
        const note = tune.notes[beat]!;
        if (note >= 0) tone(c, hz(SCALE[note]! + 12), at, dt * 2.4, 'square', v * 0.38);
        if (onStep && beat < TUNE_STEPS) window.setTimeout(() => alive && onStep(beat), at * 1000);
      }
      next += dt;
      n++;
    }
  };
  let alive = true;
  run();
  const id = window.setInterval(run, 60);
  return () => { alive = false; window.clearInterval(id); };
}
