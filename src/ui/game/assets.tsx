'use client';
import { useEffect, useRef } from 'react';
import type { GameState, Group } from '@/engine';
import { members } from '@/engine/group';
import { outfitSprite } from '@/engine/style';
import { composeAlbumCover, composeLightstick, composeLogo, composePhotocard, type LightstickShape, composeBrandLogo } from '@/sprites/assets';
import type { PixelBuffer } from '@/sprites/buffer';

const cache = new Map<string, PixelBuffer>();

function Canvas({ make, k, scale, label }: { make: () => PixelBuffer; k: string; scale: number; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  let b = cache.get(k);
  if (!b) {
    if (cache.size > 400) cache.clear();
    b = make();
    cache.set(k, b);
  }
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (ctx) ctx.putImageData(new ImageData(b.toBytes() as Uint8ClampedArray<ArrayBuffer>, b.w, b.h), 0, 0);
  }, [b]);
  return <canvas ref={ref} width={b.w} height={b.h} className="pixelated shrink-0" style={{ width: (b.w / b.res) * scale, height: (b.h / b.res) * scale }} role="img" aria-label={label} />;
}

export function Logo({ name, color, style, scale = 2 }: { name: string; color: string; style: number; scale?: number }) {
  return <Canvas k={`${name}|${color}|${style}`} make={() => composeLogo(name || '?', color, style)} scale={scale} label={name} />;
}
export function BrandLogo({ brand, scale = 2 }: { brand: { id: string; name: string; logo: { shape: string; bg: string; fg: string; mono: string } }; scale?: number }) {
  return <Canvas k={`brand|${brand.id}`} make={() => composeBrandLogo(brand.logo)} scale={scale} label={brand.name} />;
}
export function Lightstick({ shape, color, scale = 2 }: { shape: LightstickShape; color: string; scale?: number }) {
  return <Canvas k={`${shape}|${color}`} make={() => composeLightstick(shape, color)} scale={scale} label={shape} />;
}
export function AlbumCover({ s, g, title, concept, seed, scale = 3 }: { s: GameState; g: Group; title: string; concept: string; seed: number; scale?: number }) {
  const ms = members(s, g).map((m) => ({ app: m.appearance, outfit: outfitSprite(m) }));
  return <Canvas k={`${title}|${concept}|${seed}|${g.id}|${ms.length}`} make={() => composeAlbumCover({ title, group: g.name, concept, seed, members: ms })} scale={scale} label={title} />;
}
export function Photocard({ s, idolId, color, seed, scale = 3 }: { s: GameState; idolId: string; color: string; seed: number; scale?: number }) {
  const i = s.idols[idolId]!;
  return <Canvas k={`${idolId}|${color}|${seed}|${JSON.stringify(i.appearance)}|${i.equipped_outfit_id}`} make={() => composePhotocard(i.appearance, outfitSprite(i), color, seed)} scale={scale} label={i.stage_name} />;
}
