import { expect, it } from 'vitest';
import { nearestFree } from './building';

it('idol berdiri berjarak dari idol lain, dan memilih celah terlonggar bila penuh', () => {
  expect(nearestFree(50, 16, 104, [])).toBe(50);
  expect(Math.abs(nearestFree(50, 16, 104, [50]) - 50)).toBeGreaterThanOrEqual(22);
  const full = nearestFree(20, 16, 40, [16, 40]);
  expect(full).toBe(28);
  expect(nearestFree(200, 16, 104, [])).toBe(104);
});
