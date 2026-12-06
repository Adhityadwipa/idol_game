import { describe, expect, it } from 'vitest';
import { outfits, spriteIndex, hair, makeup } from '@/data/catalog';
import { ANIMATIONS, ANIMATION_IDS, posesFor } from './body/anchors';
import { EYE_SHAPE_IDS, SKIN_TONES } from './body/head';
import { PixelBuffer } from './buffer';
import { composeCharacter, DEFAULT_APPEARANCE, FRAME_H, FRAME_W, type Appearance } from './character';
import { ACCESSORY_IDS } from './clothing/accessories';
import { BOTTOM_IDS } from './clothing/bottoms';
import { PATTERNS } from './clothing/garment';
import { SHOE_IDS } from './clothing/shoes';
import { TOP_IDS } from './clothing/tops';
import { hexToRgba } from './color';
import { EMOTES, EMOTE_IDS } from './emotes';
import { HAIR_STYLE_IDS, hairTemplates } from './hair';
import { ICON_IDS, iconTemplate } from './icons';
import { MAKEUP_COLORS } from './makeup';
import { registerOverride } from './overrides';
import { composePortrait } from './portrait';
import { rasterizeTemplate, validateTemplate } from './template';

const idx = spriteIndex();

describe('cakupan template sesuai sprite_templates_index.json', () => {
  it('semua template atasan, bawahan, sepatu, aksesori, rambut terdaftar', () => {
    expect(TOP_IDS.sort()).toEqual([...idx.tops].sort());
    expect(BOTTOM_IDS.sort()).toEqual([...idx.bottoms].sort());
    expect(SHOE_IDS.sort()).toEqual([...idx.shoes].sort());
    expect(ACCESSORY_IDS.sort()).toEqual([...idx.accessories].sort());
    expect(HAIR_STYLE_IDS.sort()).toEqual([...idx.hair_styles].sort());
  });
  it('13 motif pattern, 16 animasi, 10 emote, 40 ikon, 8 kulit, 8 mata', () => {
    expect(Object.keys(PATTERNS).sort()).toEqual([...idx.motifs_pattern].sort());
    expect([...ANIMATION_IDS].sort()).toEqual([...idx.animations].sort());
    expect(EMOTE_IDS.sort()).toEqual([...idx.emotes].sort());
    expect(ICON_IDS.length).toBeGreaterThanOrEqual(40);
    expect(SKIN_TONES).toHaveLength(8);
    expect(EYE_SHAPE_IDS).toHaveLength(8);
  });
  it('semua label warna makeup punya hex', () => {
    for (const m of makeup()) expect(MAKEUP_COLORS[m.color_label], m.color_label).toBeTruthy();
  });
});

describe('template valid', () => {
  it('emote, ikon, rambut lolos validasi grid', () => {
    for (const e of Object.values(EMOTES)) expect(validateTemplate(e.template)).toEqual([]);
    for (const id of ICON_IDS) expect(validateTemplate(iconTemplate(id))).toEqual([]);
    for (const s of HAIR_STYLE_IDS) {
      const { front, back } = hairTemplates(s);
      expect(validateTemplate(front)).toEqual([]);
      expect(validateTemplate(back)).toEqual([]);
      expect(rasterizeTemplate(front, { hair: '#333333' }).countOpaque()).toBeGreaterThan(10);
    }
  });
  it('setiap ikon berbeda satu sama lain', () => {
    const sums = new Set(ICON_IDS.map((id) => rasterizeTemplate(iconTemplate(id), { primary: '#ff0000' }).checksum()));
    expect(sums.size).toBe(ICON_IDS.length);
  });
});

describe('tabel anchor', () => {
  it('setiap frame tiap animasi & tinggi punya anchor di dalam frame', () => {
    for (const a of ANIMATION_IDS)
      for (const h of [0, 1, 2] as const)
        for (const p of posesFor(a, h))
          for (const [x, y] of Object.values(p.anchors)) {
            expect(x).toBeGreaterThanOrEqual(0);
            expect(x).toBeLessThan(FRAME_W);
            expect(y).toBeGreaterThanOrEqual(0);
            expect(y).toBeLessThan(FRAME_H);
          }
  });
  it('jumlah frame sesuai VISUAL_SPEC §3.3', () => {
    expect(ANIMATIONS.idle.frames).toHaveLength(2);
    expect(ANIMATIONS.walk.frames).toHaveLength(4);
    for (let i = 1; i <= 5; i++) expect(ANIMATIONS[`dance-${i}` as 'dance-1'].frames).toHaveLength(8);
    expect(ANIMATIONS.wave.frames).toHaveLength(3);
    expect(ANIMATIONS.celebrate.frames).toHaveLength(4);
  });
  it('kaki menapak tanah saat berdiri di semua tinggi', () => {
    for (const h of [0, 1, 2] as const) {
      const [p] = posesFor('idle', h);
      expect(p!.anchors.footL[1]).toBe(29);
      expect(p!.anchors.head[1]).toBe(16 - h);
    }
  });
});

describe('komposisi karakter', () => {
  it('deterministik', () => {
    const o = outfits()[0]!.sprite;
    const a = composeCharacter(DEFAULT_APPEARANCE, o, 'dance-3', 2).checksum();
    const b = composeCharacter(DEFAULT_APPEARANCE, o, 'dance-3', 2).checksum();
    expect(a).toBe(b);
  });
  it('1.000 outfit dapat dirender dan berbeda dari manekin polos', () => {
    const plain = composeCharacter(DEFAULT_APPEARANCE, null, 'idle', 0).checksum();
    const sums = new Set<number>();
    for (const o of outfits()) {
      const buf = composeCharacter(DEFAULT_APPEARANCE, o.sprite, 'idle', 0);
      expect(buf.countOpaque()).toBeGreaterThan(200);
      expect(buf.checksum()).not.toBe(plain);
      sums.add(buf.checksum());
    }
    expect(sums.size).toBeGreaterThan(950);
  });
  it('semua animasi × tinggi × warna kulit dirender', () => {
    for (const a of ANIMATION_IDS)
      for (const height of [0, 1, 2] as const)
        for (let skin = 0; skin < 8; skin += 3) {
          const app: Appearance = { ...DEFAULT_APPEARANCE, height, skin };
          for (let f = 0; f < ANIMATIONS[a].frames.length; f++) expect(composeCharacter(app, null, a, f).countOpaque()).toBeGreaterThan(150);
        }
  });
  it('semua rambut dari data/hair.json (termasuk dua tone) dirender', () => {
    for (const h of hair()) {
      const buf = composeCharacter({ ...DEFAULT_APPEARANCE, hairStyle: h.sprite.style, hairColor: h.sprite.color }, null, 'idle', 0);
      expect(buf.countOpaque()).toBeGreaterThan(200);
    }
  });
  it('makeup mengubah wajah', () => {
    const base = composeCharacter(DEFAULT_APPEARANCE, null, 'idle', 0).checksum();
    for (const o of idx.makeup_overlays) {
      const buf = composeCharacter({ ...DEFAULT_APPEARANCE, hairStyle: 'slicked-back', makeup: [{ overlay: o, color: '#C2185B' }] }, null, 'idle', 0);
      expect(buf.checksum(), o).not.toBe(base);
    }
  });
  it('override pakaian dari artist menggantikan layer prosedural', () => {
    const o = outfits()[0]!.sprite;
    const sheet = new PixelBuffer(FRAME_W, FRAME_H);
    sheet.rect(0, 0, 3, 3, hexToRgba('#00FF00'));
    registerOverride(`top-${o.top}`, sheet);
    const buf = composeCharacter(DEFAULT_APPEARANCE, o, 'idle', 0, {
      overrideLayer: (piece, id) => (piece === 'top' && id === o.top ? sheet : null),
    });
    expect(buf.get(1, 1)).toBe(hexToRgba('#00FF00'));
  });
  it('potret 32×32', () => {
    const p = composePortrait(DEFAULT_APPEARANCE, null);
    expect([p.w, p.h]).toEqual([32, 32]);
    expect(p.countOpaque()).toBeGreaterThan(600);
  });
});

describe('practiceOutfit', () => {
  it('deterministik, bervariasi, dan memakai potongan yang ada', async () => {
    const { practiceOutfit, DEFAULT_APPEARANCE } = await import('./character');
    const { TOPS } = await import('./clothing/tops');
    const { BOTTOMS } = await import('./clothing/bottoms');
    const apps = ['bob', 'long-straight', 'twin-tails', 'short-crop'].flatMap((h) => [0, 1, 2, 3].map((skin) => ({ ...DEFAULT_APPEARANCE, hairStyle: h, skin })));
    const outs = apps.map(practiceOutfit);
    expect(practiceOutfit(apps[0]!)).toEqual(outs[0]);
    expect(new Set(outs.map((o) => JSON.stringify(o))).size).toBeGreaterThan(4);
    for (const o of outs) { expect(TOPS[o.top]).toBeDefined(); expect(BOTTOMS[o.bottom]).toBeDefined(); }
  });
});

describe('karakter PNG (override pemilik)', () => {
  it('rambut & kulit diwarnai ulang, mata tidak; fallback prosedural tanpa PNG', async () => {
    const { registerOverride } = await import('./overrides');
    const { pngCharacter } = await import('./pngChar');
    const { hexToRgba } = await import('./color');
    expect(pngCharacter({ feminine: true, skin: 3, hairColor: '#E8C27A' }, null, 'idle', 0)).toBeNull();
    // sprite sintetis 48×64: rambut di atas, wajah kulit dengan mata kecil gelap
    const b = new PixelBuffer(48, 64);
    const hair = hexToRgba('#4A2E2A');
    const skin = hexToRgba('#FCD9C4');
    b.rect(14, 4, 33, 18, hair);
    b.rect(16, 19, 31, 34, skin);
    const eye = hexToRgba('#24161A'); // mata lebih gelap dari rambut, seperti sheet pemilik
    b.rect(19, 24, 20, 26, eye);
    b.rect(18, 35, 29, 62, hexToRgba('#2B4B8C'));
    registerOverride('girl/base/girl-base-front', b);
    const out = pngCharacter({ feminine: true, skin: 3, hairColor: '#E8C27A' }, null, 'idle', 0)!;
    expect(out.res).toBe(2);
    // dipakai apa adanya (permintaan pemilik)
    expect(out.get(20, 8)).toBe(hair);
    expect(out.get(25, 30)).toBe(skin);
    expect(out.get(19, 25)).toBe(eye);
    expect(composePortrait({ ...DEFAULT_APPEARANCE, feminine: true }, null).res).toBe(2);
  });
});

describe('karakter chibi berlapis', () => {
  it('ganti warna rambut hanya mengubah piksel rambut (tanpa bercak di wajah/badan)', async () => {
    const { chibiCharacter } = await import('./chibi');
    const o = outfits()[3]!.sprite;
    const look = { feminine: true, skin: 2, hairColor: '#3B2418', hairStyle: 'long-straight', eyeShape: 'round', eyeColor: 1 };
    const a = chibiCharacter(look, o, 'idle', 0);
    const b = chibiCharacter({ ...look, hairColor: '#EEEEEE' }, o, 'idle', 0);
    expect(a.res).toBe(2);
    // wajah (pipi, mata) & badan tidak berubah
    for (const [x, y] of [[18, 23], [29, 23], [24, 27], [24, 38], [20, 52]] as const) expect(b.get(x, y), `${x},${y}`).toBe(a.get(x, y));
    // puncak kepala berubah
    expect(b.get(24, 6)).not.toBe(a.get(24, 6));
  });
  it('semua gaya rambut katalog punya bentuk chibi & menghasilkan siluet berbeda', async () => {
    const { CHIBI_HAIR, chibiCharacter } = await import('./chibi');
    const styles = [...new Set(hair().map((h) => h.sprite.style))];
    for (const st of styles) expect(CHIBI_HAIR[st], st).toBeDefined();
    const sums = new Set(Object.keys(CHIBI_HAIR).map((st) => chibiCharacter({ ...DEFAULT_APPEARANCE, hairStyle: st }, outfits()[0]!.sprite, 'idle', 0).checksum()));
    expect(sums.size).toBeGreaterThan(30);
  });
});
