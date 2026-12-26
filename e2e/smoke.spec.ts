import { expect, test } from '@playwright/test';

test('beranda menampilkan kanvas pixel dan banner mode lokal', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.getByText('Mode lokal')).toBeVisible();
  const canvas = page.locator('canvas[data-testid="pixel-stage"]');
  await expect(canvas).toBeVisible();
  // skala integer: lebar tampilan = kelipatan 480 (landscape)
  const w = await canvas.evaluate((c) => c.getBoundingClientRect().width);
  expect(w % 480 === 0 || w % 270 === 0).toBeTruthy();
  expect(errors).toEqual([]);
});

test('galeri sprite memuat semua bagian', async ({ page }) => {
  await page.goto('/dev/sprites');
  for (const s of ['Gaya rambut (131)', 'Atasan (44)', 'Bawahan (42)', 'Sepatu (15)', 'Aksesori (25)', 'Ikon UI (49)']) {
    await expect(page.getByRole('heading', { name: s })).toBeVisible();
  }
});

test('galeri outfit: paginasi 50 per halaman dan filter', async ({ page }) => {
  await page.goto('/dev/outfits');
  await expect(page.getByTestId('outfit-card')).toHaveCount(50);
  await expect(page.getByText('Halaman 1 / 40').first()).toBeVisible();
  await page.getByRole('button', { name: /Berikutnya/ }).first().click();
  await expect(page.getByText('Halaman 2 / 40').first()).toBeVisible();
  await page.getByLabel('Kelangkaan').selectOption('Legendary');
  const n = await page.getByTestId('outfit-card').count();
  expect(n).toBeGreaterThan(0);
  expect(n).toBeLessThanOrEqual(50);
});
