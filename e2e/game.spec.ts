import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const changelog = JSON.parse(readFileSync('data/changelog.json', 'utf8')) as { version: string }[];

// pop-up "Yang baru" sudah dilihat
test.beforeEach(({ page }) => page.addInitScript((v) => localStorage.setItem('kas-seen-version', v), changelog[0]!.version));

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
  // rekap animasi hanya muncul bila ada acara terjadwal; lewati bila ada
  const skip = page.getByTestId('week-skip');
  if (await skip.isVisible({ timeout: 1500 }).catch(() => false)) await skip.click();
  await expect(page.getByRole('dialog', { name: /Laporan minggu/ })).toBeVisible();
  for (const path of ['/game/schedule', '/game/charts', '/game/industry', '/game/agency', '/game/settings', '/game/achievements']) {
    await page.goto(path);
    await expect(page.locator('h1')).toBeVisible();
  }
  expect(errors).toEqual([]);
});
