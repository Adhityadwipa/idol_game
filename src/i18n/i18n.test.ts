import { describe, expect, it } from 'vitest';
import { dictionaries, translate } from './index';
import { id } from './locales/id';

describe('i18n', () => {
  it('en & ko mencakup semua kunci UI dasar', () => {
    const keys = Object.keys(id).sort();
    for (const k of keys) {
      expect(dictionaries.en[k], `en: ${k}`).toBeTruthy();
      expect(dictionaries.ko[k], `ko: ${k}`).toBeTruthy();
    }
  });
  it('tidak ada kunci asing di en/ko', () => {
    for (const loc of ['en', 'ko'] as const) for (const k of Object.keys(dictionaries[loc])) expect(dictionaries.id[k], `${loc}: ${k}`).toBeTruthy();
  });
  it('bahasa Inggris mencakup seluruh teks game', () => {
    const missing = Object.keys(dictionaries.id).filter((k) => !dictionaries.en[k]);
    expect(missing).toEqual([]);
  });
  it('semua kunci yang dipakai engine ada di kamus', async () => {
    const { readFileSync, readdirSync } = await import('node:fs');
    const dir = new URL('../engine/', import.meta.url);
    const keys = new Set<string>();
    for (const f of readdirSync(dir)) {
      if (!f.endsWith('.ts') || f.endsWith('.test.ts')) continue;
      const src = readFileSync(new URL(f, dir), 'utf8');
      for (const m of src.matchAll(/'((?:rep|log|err|event|choice|feed|why)\.[A-Za-z_.]+)'/g)) keys.add(m[1]!);
    }
    const missing = [...keys].filter((k) => !dictionaries.id[k] && !k.endsWith('.'));
    expect(missing).toEqual([]);
  });
  it('mengisi variabel & jatuh ke bahasa Indonesia', () => {
    expect(translate('id', 'dev.outfits.page', { page: 2, pages: 20 })).toBe('Halaman 2 / 20');
    expect(translate('ko', 'stat.vocal')).toBeTruthy();
    expect(translate('id', 'kunci.tidak.ada')).toBe('kunci.tidak.ada');
  });
});
