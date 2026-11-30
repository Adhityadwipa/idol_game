// Pengaturan global PixiJS untuk pixel art: nearest-neighbor, tanpa antialias.
import { TextureSource } from 'pixi.js';

let configured = false;
export function configurePixelPixi() {
  if (configured) return;
  TextureSource.defaultOptions.scaleMode = 'nearest';
  configured = true;
}

export const STAGE_LANDSCAPE = { width: 480, height: 270 } as const;
export const STAGE_PORTRAIT = { width: 270, height: 480 } as const;

export type Orientation = 'landscape' | 'portrait';

/** Skala integer terbesar yang muat; sisa ruang menjadi letterbox. */
export function fitIntegerScale(availW: number, availH: number, w: number, h: number): number {
  return Math.max(1, Math.floor(Math.min(availW / w, availH / h)));
}

export function pickOrientation(availW: number, availH: number, mode: 'auto' | Orientation): Orientation {
  if (mode !== 'auto') return mode;
  return availH > availW ? 'portrait' : 'landscape';
}
