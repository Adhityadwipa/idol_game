// Overlay makeup 1–3 pixel di wajah (VISUAL_SPEC §3.4).
import { PixelBuffer, Tag } from './buffer';
import { hexToRgba, lighten, withAlpha } from './color';
import { faceLayout, headOrigin } from './body/head';

export const MAKEUP_COLORS: Record<string, string> = {
  Brick: '#A0412D',
  'Nude Rose': '#C9897E',
  Peach: '#FFAA85',
  Coral: '#FF6F61',
  Plum: '#7D3C6B',
  Cherry: '#C2185B',
  Pink: '#FF7EB6',
  Black: '#1E1A24',
  Gold: '#D4AF37',
  Bronze: '#A97142',
  Purple: '#8E5CC9',
  Brown: '#7A4B2A',
  'Dark Brown': '#4A2C1C',
  'Ash Brown': '#7C6A5E',
  'Light Brown': '#A67B5B',
  Mauve: '#B07C9E',
  Silver: '#C0C0C8',
  Clear: '#FFFFFF',
  // warna aksesori kepala
  Charcoal: '#474356', // 'hitam' yang tetap terbaca di atas rambut hitam
  White: '#F7F3EE',
  Cream: '#EBD9B8',
  Red: '#D8323F',
  Orange: '#EE8038',
  Lime: '#7ED957',
  Mint: '#8FE0C4',
  Sky: '#6FBCF0',
  Navy: '#2E3F7A',
};

export interface MakeupLayer {
  overlay: string; // mis. 'lip-glossy'
  color: string; // hex
}

export function makeupColor(label: string): string {
  return MAKEUP_COLORS[label] ?? '#E0475B';
}

/** Gambar overlay (selain alis — alis diatur oleh drawBrows). */
export function drawMakeup(buf: PixelBuffer, anchor: [number, number], side: boolean, layers: MakeupLayer[], phase = 0): void {
  const [ox, oy] = headOrigin(anchor);
  const L = faceLayout(side);
  for (const m of layers) {
    const c = hexToRgba(m.color);
    const soft = withAlpha(c, 140);
    const [mx, my] = [ox + L.mouth[0], oy + L.mouth[1]];
    const eyes = [
      [ox + L.eyeL[0], oy + L.eyeL[1], -1],
      [ox + L.eyeR[0], oy + L.eyeR[1], 1],
    ] as const;
    const cheeks = [
      [ox + L.cheekL[0], oy + L.cheekL[1]],
      [ox + L.cheekR[0], oy + L.cheekR[1]],
    ] as const;
    const set = (x: number, y: number, col = c) => buf.set(x, y, col, Tag.Other);
    switch (m.overlay) {
      case 'lip-glossy':
        set(mx, my);
        set(mx + 1, my);
        set(mx, my, lighten(c, 0.1));
        set(mx + 1, my - 1 >= 0 ? my : my, c);
        set(mx, my, lighten(c, 0.45));
        break;
      case 'lip-matte':
      case 'lip-velvet-tint':
        set(mx, my);
        set(mx + 1, my);
        if (m.overlay === 'lip-velvet-tint') set(mx, my + 1, soft);
        break;
      case 'lip-gradient':
      case 'lip-ombre':
        set(mx, my, lighten(c, 0.3));
        set(mx + 1, my);
        break;
      case 'eye-puppy-eyeliner':
      case 'eye-graphic-liner':
        for (const [x, y, dir] of eyes) {
          const ox2 = dir < 0 ? x - 1 : x + 3;
          set(ox2, y + (m.overlay === 'eye-puppy-eyeliner' ? 2 : 0), c);
          if (m.overlay === 'eye-graphic-liner') set(ox2 + dir, y - 1, c);
        }
        break;
      case 'eye-smoky':
        for (const [x, y] of eyes) for (let i = 0; i < 3; i++) set(x + i, y - 1, soft);
        break;
      case 'eye-cut-crease':
        for (const [x, y] of eyes) for (let i = 0; i < 3; i++) set(x + i, y - 1, c);
        break;
      case 'eye-glitter':
        for (const [x, y] of eyes) set(x + ((phase + 1) % 3), y + 3, lighten(c, 0.5));
        break;
      case 'eye-aegyo-sal-highlight':
        for (const [x, y] of eyes) {
          set(x, y + 3, withAlpha(hexToRgba('#FFFFFF'), 150));
          set(x + 1, y + 3, withAlpha(hexToRgba('#FFFFFF'), 150));
        }
        break;
      case 'cheek-peach-blush':
      case 'cheek-rose-blush':
      case 'cheek-sunburn-blush':
        for (const [x, y] of cheeks) {
          set(x, y, soft);
          set(x + 1, y, soft);
        }
        if (m.overlay === 'cheek-sunburn-blush') for (let x = cheeks[0][0] + 2; x < cheeks[1][0]; x++) set(x, cheeks[0][1] - 1, withAlpha(c, 90));
        break;
      case 'cheek-contour':
        for (const [x, y] of cheeks) set(x === cheeks[0][0] ? x - 1 : x + 2, y + 1, withAlpha(c, 120));
        break;
      case 'special-face-gems':
        set(eyes[1][0] + 3, eyes[1][1] + 2, hexToRgba('#9BE7FF'));
        set(eyes[1][0] + 3, eyes[1][1] + 3, c);
        break;
      case 'special-freckles':
        for (const [x, y] of cheeks) {
          set(x, y - 1, withAlpha(c, 160));
          set(x + 1, y, withAlpha(c, 160));
        }
        break;
      case 'special-stage-glitter':
        for (const [x, y] of cheeks) set(x + (phase % 2), y - 1, lighten(c, 0.6));
        break;
      case 'special-star-stickers':
        set(eyes[0][0] - 1, eyes[0][1] + 3, c);
        set(eyes[0][0], eyes[0][1] + 4, lighten(c, 0.4));
        break;
    }
  }
}

/** Gaya alis dari overlay brow-*. */
export function browStyleFrom(layers: MakeupLayer[]): 'arched' | 'feathered' | 'soft-angle' | 'straight' | undefined {
  const b = layers.find((l) => l.overlay.startsWith('brow-'));
  return b ? (b.overlay.slice(5) as 'arched' | 'feathered' | 'soft-angle' | 'straight') : undefined;
}
