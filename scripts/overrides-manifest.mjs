// Lists artist PNGs in public/sprites/overrides so the game only requests files that exist.
import { readdirSync, writeFileSync } from 'node:fs';

const dir = new URL('../public/sprites/overrides/', import.meta.url);
const ids = readdirSync(dir, { recursive: true })
  .filter((f) => f.endsWith('.png'))
  .map((f) => f.slice(0, -4).split('\\').join('/'))
  .sort();
writeFileSync(new URL('manifest.json', dir), JSON.stringify({ ids }, null, 2) + '\n');
console.log(`[overrides] ${ids.length} sprite override(s)`);

// Slot BGM: public/audio/bgm/*.mp3 (musik bebas royalti dari pemilik proyek).
const bgmDir = new URL('../public/audio/bgm/', import.meta.url);
const tracks = readdirSync(bgmDir).filter((f) => /\.(mp3|ogg|m4a)$/i.test(f)).sort();
writeFileSync(new URL('manifest.json', bgmDir), JSON.stringify({ tracks }, null, 2) + '\n');
console.log(`[bgm] ${tracks.length} lagu`);
