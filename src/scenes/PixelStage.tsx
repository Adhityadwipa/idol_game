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
  /** 'fill': resolusi internal mengikuti ukuran kotak (lebar ±190–300 px), tetap skala integer. */
  fit?: 'fixed' | 'fill';
}

/**
 * Kanvas PixiJS beresolusi internal 480×270 (atau 270×480 di HP portrait),
 * diperbesar dengan skala integer dan nearest-neighbor; sisa ruang = letterbox.
 */
export function PixelStage({ onLayout, mode = 'auto', background = 0x1b1429, className, fit = 'fixed' }: Props) {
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
      if (fit === 'fill') {
        if (cw < 10 || ch < 10) return;
        // HP layar rapat (3×): ±235 px lebar internal, tetap kelipatan piksel layar; HP lain skala 2; tablet/desktop ≥ ±400 px
        const dpr = window.devicePixelRatio || 1;
        const sc = cw < 480 ? (dpr >= 2.5 ? Math.round(1.65 * dpr) / dpr : Math.max(1, Math.floor(cw / 190))) : Math.max(2, Math.floor(cw / 440));
        const w = Math.floor(cw / sc);
        const h = Math.floor(ch / sc);
        setScale(sc);
        setSize((prev) => (prev && prev.w === w && prev.h === h ? prev : { w, h, o: h > w ? 'portrait' : 'landscape' }));
        return;
      }
      const o = pickOrientation(cw, ch, mode);
      const dims = o === 'portrait' ? STAGE_PORTRAIT : STAGE_LANDSCAPE;
      setScale(fitIntegerScale(cw, ch, dims.width, dims.height));
      setSize((prev) => (prev?.o === o ? prev : { w: dims.width, h: dims.height, o }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    return () => ro.disconnect();
  }, [mode, fit]);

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
        // 2×: sprite karakter PNG (detail 2×) tetap tajam; skala pecahan digambar di resolusi asli layar
        resolution: Number.isInteger(scale) ? 2 : Math.round(scale * (window.devicePixelRatio || 1)),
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
        // jangan lepas sumber daya global Pixi: kanvas gedung tetap hidup di balik panel
        app.destroy({ removeView: true, releaseGlobalResources: false }, { children: true });
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- skala selalu berubah bersama ukuran
  }, [size, background]);


  return (
    <div ref={boxRef} className={`flex items-center justify-center overflow-hidden bg-night ${className ?? ''}`}>
      <div data-canvas-slot style={size ? { width: size.w * scale, height: size.h * scale } : undefined} />
    </div>
  );
}
