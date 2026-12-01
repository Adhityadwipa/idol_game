import { expect, test } from '@playwright/test';

test('alur game: dirikan agensi → rekrut → minggu berikutnya → laporan', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByTestId('slot-1').getByRole('button').first().click();
  await page.getByTestId('create-agency').click();
  await page.waitForURL('**/game');
  await expect(page.locator('canvas[data-testid="pixel-stage"]')).toBeVisible();
  await page.getByTestId('dock-artist').click();
  await page.getByRole('button', { name: /Audisi terbuka/ }).click();
  await page.getByTestId('candidate').first().getByRole('button', { name: /✍/ }).click();
  await page.getByTestId('tab-trainee').click();
  await expect(page.getByTestId('idol-card')).toHaveCount(1);
  await page.getByTestId('sheet-close').click();
  await page.getByTestId('next-week').click();
  // rekap animasi jadwal mingguan muncul dulu; lewati
  await page.getByTestId('week-skip').click();
  await expect(page.getByRole('dialog', { name: /Laporan minggu/ })).toBeVisible();
  for (const path of ['/game/schedule', '/game/charts', '/game/industry', '/game/agency', '/game/settings', '/game/achievements']) {
    await page.goto(path);
    await expect(page.locator('h1')).toBeVisible();
  }
  expect(errors).toEqual([]);
});
