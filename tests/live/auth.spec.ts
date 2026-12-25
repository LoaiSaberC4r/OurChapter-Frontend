import { test, expect } from '@playwright/test';
import { liveLogin, liveLogout } from '../fixtures/live';
test('server validates rotated credentials and revokes current session', async ({ page }) => {
  await liveLogin(page, 'founder');
  expect(await page.evaluate(() => window.ocProof.context())).toBe('active');
  expect(
    await page.evaluate(() => Promise.all([window.ocProof.refresh(), window.ocProof.refresh()])),
  ).toEqual([true, true]);
  expect(await page.evaluate(() => window.ocProof.revalidate())).toBe(true);
  await liveLogout(page);
  expect(await page.evaluate(() => window.ocProof.read())).toBe(false);
});
