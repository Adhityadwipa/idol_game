'use client';
import { Application } from 'pixi.js';
import { useEffect, useRef, useState } from 'react';
import {
  configurePixelPixi, fitIntegerScale, pickOrientation, STAGE_LANDSCAPE, STAGE_PORTRAIT, type Orientation,
} from './pixi';

export interface StageInfo {
  app: Application;
  width: number;
  height: number;
  orientation: Orientation;
}

interface Props {
  /** Dipanggil saat kanvas siap dan setiap kali orientasi berubah. Kembalikan fungsi pembersih. */
  onLayout: (info: StageInfo) => void | (() => void);
  mode?: 'auto' | Orientation;
  background?: number;
  className?: string;
}

/**
 * Kanvas PixiJS beresolusi internal 480×270 (atau 270×480 di HP portrait),
 * diperbesar dengan skala integer dan nearest-neighbor; sisa ruang = letterbox.
 */
export function PixelStage({ onLayout, mode = 'auto', background = 0x1b1429, className }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const layoutRef = useRef(onLayout);
  const [scale, setScale] = useState(1);
  const [size, setSize] = useState<{ w: number; h: number; o: Orientation } | null>(null);

  useEffect(() => {
    layoutRef.current = onLayout;
  }, [onLayout]);

  // Ukur kotak induk → orientasi + skala.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const measure = () => {
      const { clientWidth: cw, clientHeight: ch } = box;
      const o = pickOrientation(cw, ch, mode);
      const dims = o === 'portrait' ? STAGE_PORTRAIT : STAGE_LANDSCAPE;
      setScale(fitIntegerScale(cw, ch, dims.width, dims.height));
      setSize((prev) => (prev?.o === o ? prev : { w: dims.width, h: dims.height, o }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    return () => ro.disconnect();
  }, [mode]);

  // Buat aplikasi Pixi sekali; ubah ukuran saat orientasi berubah.
  useEffect(() => {
    if (!size) return;
    configurePixelPixi();
    let cancelled = false;
    let cleanup: void | (() => void);
    const app = new Application();
    const ready = app
      .init({
        width: size.w,
        height: size.h,
        background,
        antialias: false,
        resolution: 1,
        roundPixels: true,
        autoDensity: false,
      })
      .then(() => {
        if (cancelled) return;
        app.canvas.style.imageRendering = 'pixelated';
        app.canvas.style.display = 'block';
        app.canvas.dataset.testid = 'pixel-stage';
        app.canvas.style.width = '100%';
        app.canvas.style.height = '100%';
        boxRef.current?.querySelector('[data-canvas-slot]')?.appendChild(app.canvas);
        cleanup = layoutRef.current({ app, width: size.w, height: size.h, orientation: size.o });
      });
    return () => {
      cancelled = true;
      void ready.then(() => {
        if (typeof cleanup === 'function') cleanup();
        app.destroy(true, { children: true });
      });
    };
  }, [size, background]);


  return (
    <div ref={boxRef} className={`flex items-center justify-center overflow-hidden bg-night ${className ?? ''}`}>
      <div data-canvas-slot style={size ? { width: size.w * scale, height: size.h * scale } : undefined} />
    </div>
  );
}
