'use client';
import type { Era } from '@/engine/brand';
import { useEffect, useRef } from 'react';
import type { GameState, Group } from '@/engine';
import { members } from '@/engine/group';
import { outfitSprite } from '@/engine/style';
import { composeAlbumCover, composeLightstick, composeLogo, composePhotocard, type LightstickShape, composeBrandLogo } from '@/sprites/assets';
import { composeStick } from '@/sprites/atelier';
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
/** Lightstick resmi grup: rakitan atelier bila ada. */
export function GroupStick({ g, scale = 2 }: { g: Pick<Group, 'stick' | 'official_colors' | 'lightstick' | 'fandom_name'>; scale?: number }) {
  if (!g.stick) return <Lightstick shape={g.lightstick} color={g.official_colors[g.official_colors.length - 1]!} scale={scale} />;
  return <Canvas k={`gs|${JSON.stringify([g.stick, g.official_colors])}`} make={() => composeStick(g.stick!, g.official_colors)} scale={scale * 0.42} label={g.fandom_name} />;
}
export function Lightstick({ shape, color, scale = 2 }: { shape: LightstickShape; color: string; scale?: number }) {
  return <Canvas k={`${shape}|${color}`} make={() => composeLightstick(shape, color)} scale={scale} label={shape} />;
}
export function AlbumCover({ s, g, title, concept, seed, scale = 3, era: draft }: { s: GameState; g: Group; title: string; concept: string; seed: number; scale?: number; /** Rancangan era yang belum disimpan. */ era?: Era }) {
  // rilisan lama tetap memakai era saat dirilis; sampul yang belum rilis memakai era grup sekarang
  const rel = g.release_ids.map((id) => s.releases[id]).find((r) => r?.cover_seed === seed);
  const era = draft ?? (rel ? rel.era : g.era);
  const ms = members(s, g).map((m) => ({ app: m.appearance, outfit: outfitSprite(m) }));
  return <Canvas k={`${title}|${concept}|${seed}|${g.id}|${ms.length}|${era ? JSON.stringify(era) : ''}`} make={() => composeAlbumCover({ title, group: g.name, concept, seed, era, members: ms })} scale={scale} label={title} />;
}
export function Photocard({ s, idolId, color, seed, scale = 3 }: { s: GameState; idolId: string; color: string; seed: number; scale?: number }) {
  const i = s.idols[idolId]!;
  return <Canvas k={`${idolId}|${color}|${seed}|${JSON.stringify(i.appearance)}|${JSON.stringify(outfitSprite(i))}`} make={() => composePhotocard(i.appearance, outfitSprite(i), color, seed)} scale={scale} label={i.stage_name} />;
}
