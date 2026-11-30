import { asset } from '@/lib/basePath';
// Override PNG dari artist: public/sprites/overrides/{templateId}.png
// Template biasa: sprite sheet ke samping (satu kolom per frame), ukuran sama dengan template.
// Pakaian (top-*, bottom-*, shoes-*, accessory-*): sheet 24×32 per sel; baris = urutan
// ANIMATION_IDS, kolom = frame. Lihat docs/SPRITES.md.
import { PixelBuffer, Tag } from './buffer';
import { pack } from './color';

const loaded = new Map<string, PixelBuffer>();
let manifest: Set<string> | null = null;

export function hasOverride(id: string): boolean {
  return loaded.has(id);
}
export function getOverride(id: string): PixelBuffer | undefined {
  return loaded.get(id);
}
export function overrideIds(): string[] {
  return [...loaded.keys()];
}

/** Daftarkan override (dipakai test dan loader browser). */
export function registerOverride(id: string, buf: PixelBuffer): void {
  loaded.set(id, buf);
}

export function bufferFromImageData(data: { width: number; height: number; data: Uint8ClampedArray }): PixelBuffer {
  const b = new PixelBuffer(data.width, data.height);
  for (let i = 0; i < data.width * data.height; i++) {
    const a = data.data[i * 4 + 3]!;
    if (a === 0) continue;
    b.set(i % data.width, Math.floor(i / data.width), pack(data.data[i * 4]!, data.data[i * 4 + 1]!, data.data[i * 4 + 2]!, a), Tag.Other);
  }
  return b;
}

/** Muat manifest + semua PNG override (browser). Aman dipanggil berkali-kali. */
export async function loadOverrides(base = asset('/sprites/overrides')): Promise<string[]> {
  if (manifest) return [...manifest];
  try {
    const res = await fetch(`${base}/manifest.json`, { cache: 'no-store' });
    const json = (await res.json()) as { ids: string[] };
    manifest = new Set(json.ids);
  } catch {
    manifest = new Set();
  }
  await Promise.all(
    [...manifest].map(async (id) => {
      const img = new Image();
      img.src = `${base}/${id}.png`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext('2d')!;
      ctx.drawImage(img, 0, 0);
      registerOverride(id, bufferFromImageData(ctx.getImageData(0, 0, img.width, img.height)));
    }),
  );
  return [...manifest];
}
