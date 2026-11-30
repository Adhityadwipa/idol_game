import { describe, expect, it } from 'vitest';
import { fitIntegerScale, pickOrientation } from './pixi';

describe('skala kanvas', () => {
  it('memakai skala integer saja', () => {
    expect(fitIntegerScale(1920, 1080, 480, 270)).toBe(4);
    expect(fitIntegerScale(1366, 768, 480, 270)).toBe(2);
    expect(fitIntegerScale(300, 200, 480, 270)).toBe(1);
  });
  it('memilih portrait bila layar lebih tinggi', () => {
    expect(pickOrientation(390, 844, 'auto')).toBe('portrait');
    expect(pickOrientation(1280, 720, 'auto')).toBe('landscape');
    expect(pickOrientation(390, 844, 'landscape')).toBe('landscape');
  });
});
