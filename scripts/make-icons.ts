// Ikon PWA dibuat dari sprite prosedural (lightstick + idol), tanpa aset eksternal.
import { writeFileSync } from 'node:fs';
import { PixelBuffer } from '../src/sprites/buffer';
import { hexToRgba } from '../src/sprites/color';
import { composeCharacter, DEFAULT_APPEARANCE } from '../src/sprites/character';
import { composeLightstick } from '../src/sprites/assets';
import { encodePng } from './png';

const b = new PixelBuffer(32, 32);
for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) b.set(x, y, y < 16 ? hexToRgba('#2E2244') : hexToRgba('#4B3A6B'));
b.draw(composeCharacter({ ...DEFAULT_APPEARANCE, hairStyle: 'high-ponytail', hairColor: '#FF6FA8/#B39DDB' }, null, 'wave', 1), 2, 0);
b.draw(composeLightstick('star', '#FFC857'), 18, 0);
for (const [size, scale] of [[192, 6], [512, 16]] as const) writeFileSync(new URL(`../public/icon-${size}.png`, import.meta.url), encodePng(b, scale));
console.log('ikon dibuat');
