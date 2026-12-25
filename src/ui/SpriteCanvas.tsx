'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { PixelBuffer } from '@/sprites/buffer';
import { useSettings } from './settings';

const memo = new Map<string, PixelBuffer[]>();

interface Props {
  /** Kunci stabil: frame dihitung sekali per kunci lalu di-cache. */
  cacheKey: string;
  /** Pembuat frame animasi (dipanggil malas saat terlihat). */
  frames: () => PixelBuffer[];
  fps?: number;
  scale?: number;
  title?: string;
  className?: string;
  /** Hanya animasikan saat terlihat (galeri besar). */
  lazy?: boolean;
}

/** Thumbnail sprite pada <canvas> dengan skala integer dan nearest-neighbor. */
export function SpriteCanvas({ cacheKey, frames, fps = 4, scale = 3, title, className, lazy = true }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduceMotion = useSettings((s) => s.reduceMotion);
  const [visible, setVisible] = useState(!lazy);
  const [seen, setSeen] = useState(!lazy);

  useEffect(() => {
    if (!lazy || !ref.current) return;
    const io = new IntersectionObserver(
      ([e]) => {
        const v = Boolean(e?.isIntersecting);
        setVisible(v);
        if (v) setSeen(true);
      },
      { rootMargin: '200px' },
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [lazy]);

  const list = useMemo(() => {
    if (!seen) return null;
    let f = memo.get(cacheKey);
    if (!f) {
      f = frames();
      memo.set(cacheKey, f);
    }
    return f;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- frames ditentukan oleh cacheKey
  }, [cacheKey, seen]);

  useEffect(() => {
    const c = ref.current;
    if (!c || !list?.length) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    let i = 0;
    const paint = () => {
      const b = list[i % list.length]!;
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.putImageData(new ImageData(b.toBytes() as Uint8ClampedArray<ArrayBuffer>, b.w, b.h), 0, 0);
    };
    paint();
    if (list.length < 2 || reduceMotion || !visible) return;
    const id = window.setInterval(() => {
      i++;
      paint();
    }, 1000 / fps);
    return () => window.clearInterval(id);
  }, [list, fps, reduceMotion, visible]);

  const first = list?.[0];
  const w = first?.w ?? 24;
  const h = first?.h ?? 32;
  const res = first?.res ?? 1;
  return (
    <canvas
      ref={ref}
      width={w}
      height={h}
      title={title}
      aria-label={title}
      role="img"
      className={`pixelated ${className ?? ''}`}
      style={{ width: (w / res) * scale, height: (h / res) * scale, ...(first?.pad[0] ? { margin: `${-first.pad[1] * scale}px ${-first.pad[0] * scale}px 0`, maxWidth: 'none' } : {}) }}
    />
  );
}
