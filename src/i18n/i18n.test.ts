import { describe, expect, it } from 'vitest';
import { dictionaries, translate } from './index';

describe('i18n', () => {
  it('semua bahasa punya kunci yang sama dengan id', () => {
    const keys = Object.keys(dictionaries.id).sort();
    expect(Object.keys(dictionaries.en).sort()).toEqual(keys);
    expect(Object.keys(dictionaries.ko).sort()).toEqual(keys);
  });
  it('mengisi variabel', () => {
    expect(translate('id', 'dev.outfits.page', { page: 2, pages: 20 })).toBe('Halaman 2 / 20');
  });
});
