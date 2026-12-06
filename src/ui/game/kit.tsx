'use client';
// Komponen UI pixel kecil yang dipakai semua halaman game.
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { iconColors, iconTemplate } from '@/sprites/icons';
import { templateBuffer } from '@/sprites/render';
import { composePortrait } from '@/sprites/portrait';
import { composeCharacter, type Appearance } from '@/sprites/character';
import type { OutfitSprite } from '@/data/schemas';
import type { PixelBuffer } from '@/sprites/buffer';
import { SpriteCanvas } from '../SpriteCanvas';
import { useSettings } from '../settings';
import { translate, type Locale } from '@/i18n';
import { formatMoney, formatNum } from '../format';

export function useGameT() {
  const locale = useSettings((s) => s.locale);
  const t = (key: string, vars?: Record<string, string | number>) => translate(locale, key, vars);
  return {
    t,
    locale,
    money: (n: number) => formatMoney(locale as Locale, n),
    num: (n: number) => formatNum(locale as Locale, n),
  };
}

function BufferCanvas({ buf, scale, title }: { buf: PixelBuffer; scale: number; title?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.putImageData(new ImageData(buf.toBytes() as Uint8ClampedArray<ArrayBuffer>, buf.w, buf.h), 0, 0);
  }, [buf]);
  return <canvas ref={ref} width={buf.w} height={buf.h} className="pixelated inline-block shrink-0" style={{ width: (buf.w / buf.res) * scale, height: (buf.h / buf.res) * scale }} role="img" aria-label={title} title={title} />;
}

const iconCache = new Map<string, PixelBuffer>();
export function PxIcon({ name, scale = 2, title }: { name: string; scale?: number; title?: string }) {
  let b = iconCache.get(name);
  if (!b) {
    b = templateBuffer(iconTemplate(name), iconColors(name));
    iconCache.set(name, b);
  }
  return <BufferCanvas buf={b} scale={scale} title={title} />;
}

const portraitCache = new Map<string, PixelBuffer>();
export function Portrait({ app, outfit, scale = 2, bg = '#7A5FA3', title }: { app: Appearance; outfit: OutfitSprite | null; scale?: number; bg?: string; title?: string }) {
  const key = JSON.stringify([app, outfit, bg]);
  let b = portraitCache.get(key);
  if (!b) {
    b = composePortrait(app, outfit, bg);
    if (portraitCache.size > 500) portraitCache.clear();
    portraitCache.set(key, b);
  }
  return <BufferCanvas buf={b} scale={scale} title={title} />;
}

export function IdolSprite({ app, outfit, anim = 'idle', scale = 3, title, injured }: { app: Appearance; outfit: OutfitSprite | null; anim?: 'idle' | 'wave' | 'dance-2' | 'celebrate' | 'sad'; scale?: number; title?: string; injured?: boolean }) {
  const frames = { idle: 2, wave: 3, 'dance-2': 8, celebrate: 4, sad: 2 }[anim];
  return (
    <SpriteCanvas
      cacheKey={`spr|${JSON.stringify([app, outfit, anim, injured])}`}
      frames={() => Array.from({ length: frames }, (_, f) => composeCharacter(app, outfit, anim, f, { injured }))}
      fps={anim === 'idle' || anim === 'sad' ? 2 : 6}
      scale={scale}
      title={title}
    />
  );
}

export function Bar({ value, max = 100, color = 'bg-pink', label, hint, range }: { value: number; max?: number; color?: string; label: string; hint?: string; range?: [number, number] }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="grid grid-cols-[7.5rem_1fr_3.2rem] items-center gap-2" title={hint}>
      <span className="truncate text-sm">{label}</span>
      <div className="relative h-3 bg-night" role="meter" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={max} aria-label={label}>
        {range && <div className="absolute inset-y-0 bg-amethyst/50" style={{ left: `${range[0]}%`, width: `${Math.max(1, range[1] - range[0])}%` }} />}
        <div className={`absolute inset-y-0 left-0 ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-right text-sm tabular-nums">{Math.round(value)}</span>
    </div>
  );
}

export function Modal({ title, children, onClose, wide, actions }: { title: string; children: React.ReactNode; onClose?: () => void; wide?: boolean; actions?: React.ReactNode }) {
  useEffect(() => {
    if (!onClose) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <Overlay label={title} onClick={onClose}>
      <div className={`px-panel flex max-h-[90dvh] w-full min-w-0 flex-col ${wide ? 'max-w-3xl' : 'max-w-lg'}`} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b-2 border-violet p-3">
          <h2 className="flex-1 text-xl font-bold text-gold">{title}</h2>
          {onClose && (
            <button className="px-btn secondary" onClick={onClose} aria-label="Tutup">
              ✕
            </button>
          )}
        </div>
        <div className="flex-1 overflow-y-auto p-3">{children}</div>
        {actions && <div className="flex flex-wrap justify-end gap-2 border-t-2 border-violet p-3">{actions}</div>}
      </div>
    </Overlay>
  );
}

/**
 * Lapisan pop-up: dirender ke <body> lewat portal agar selalu tepat di tengah layar
 * (tidak ikut panel yang sedang di-scroll / ditransformasi), konten panjang di-scroll di dalam kotak.
 */
export function Overlay({ children, label, onClick, z = 'z-50', dim = 'bg-night/75', testid }: { children: React.ReactNode; label: string; onClick?: () => void; z?: string; dim?: string; testid?: string }) {
  const node = (
    <div className={`fixed inset-0 ${z} flex items-center justify-center overflow-hidden ${dim} p-2 sm:p-4`} role="dialog" aria-modal="true" aria-label={label} onClick={onClick} data-testid={testid}>
      {children}
    </div>
  );
  return typeof document === 'undefined' ? node : createPortal(node, document.body);
}

export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <section className={`px-panel p-3 ${className}`}>{children}</section>;
}

export function Tag({ children, tone = 'violet' }: { children: React.ReactNode; tone?: 'violet' | 'pink' | 'gold' | 'mint' | 'ruby' | 'sky' }) {
  const c = { violet: 'bg-violet text-mist', pink: 'bg-pink text-night', gold: 'bg-gold text-night', mint: 'bg-mint text-night', ruby: 'bg-ruby text-snow', sky: 'bg-sky text-night' }[tone];
  return <span className={`inline-block px-2 py-0.5 text-sm shadow-[inset_0_-2px_0_0_rgba(0,0,0,0.25)] ${c}`}>{children}</span>;
}

export function PageTitle({ icon, children, right }: { icon: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="px-ribbon mb-3 flex-wrap">
      <span className="px-ribbon-badge" aria-hidden><PxIcon name={icon} scale={2} /></span>
      <h1 className="flex-1 text-xl sm:text-2xl">{children}</h1>
      {right}
    </div>
  );
}
