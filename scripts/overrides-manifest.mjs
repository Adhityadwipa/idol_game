// Lists artist PNGs in public/sprites/overrides so the game only requests files that exist.
import { readdirSync, writeFileSync } from 'node:fs';

const dir = new URL('../public/sprites/overrides/', import.meta.url);
const ids = readdirSync(dir)
  .filter((f) => f.endsWith('.png'))
  .map((f) => f.slice(0, -4))
  .sort();
writeFileSync(new URL('manifest.json', dir), JSON.stringify({ ids }, null, 2) + '\n');
console.log(`[overrides] ${ids.length} sprite override(s)`);
