import { describe, expect, it } from 'vitest';
import { hair, makeup, npcNames, outfits, spriteIndex } from './catalog';

describe('katalog data', () => {
  it('memvalidasi semua file JSON', () => {
    expect(outfits()).toHaveLength(2000);
    expect(hair()).toHaveLength(771);
    expect(new Set(hair().map((h) => h.id)).size).toBe(771);
    expect(makeup()).toHaveLength(196);
    expect(npcNames().group_names.length).toBeGreaterThan(20);
    expect(spriteIndex().tops).toHaveLength(44);
  });

  it('id outfit unik', () => {
    const ids = new Set(outfits().map((o) => o.id));
    expect(ids.size).toBe(2000);
  });

  it('setiap sprite outfit merujuk template yang ada di indeks', () => {
    const idx = spriteIndex();
    for (const o of outfits()) {
      expect(idx.tops).toContain(o.sprite.top);
      expect(idx.bottoms).toContain(o.sprite.bottom);
      expect(idx.shoes).toContain(o.sprite.shoes);
      expect(idx.accessories).toContain(o.sprite.accessory);
      expect(idx.materials).toContain(o.sprite.material);
      const motifs = o.sprite.motif_render === 'pattern' ? idx.motifs_pattern : idx.motifs_trim;
      expect(motifs).toContain(o.sprite.motif);
    }
  });

  it('setiap rambut dan makeup merujuk template yang ada', () => {
    const idx = spriteIndex();
    for (const h of hair()) expect(idx.hair_styles).toContain(h.sprite.style);
    for (const m of makeup()) expect(idx.makeup_overlays).toContain(m.sprite.overlay);
  });
});
