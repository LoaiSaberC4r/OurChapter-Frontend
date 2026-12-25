import { test, expect } from '@playwright/test';
import { mockAccount, mockLogin, pair } from '../fixtures/session';
test('two same-origin tabs race once, validate access with server and end together', async ({
  page,
  context,
}) => {
  const second = await context.newPage();
  await Promise.all([page.goto('/'), second.goto('/')]);
  await mockLogin(page);
  await mockAccount(second);
  const epoch = await page.evaluate(() => window.ocProof.epoch());
  if (!epoch) throw new Error('No lock');
  await second.waitForFunction(() => !!window.ocProof);
  expect(await second.evaluate((e) => window.ocProof.cooperate(e), epoch)).toBe(true);
  let rotations = 0;
  await context.route('**/api/v1/auth/refresh', async (route) => {
    rotations++;
    await route.fulfill({ json: pair(2) });
  });
  const results = await Promise.all(
    [page, second].map((tab) => tab.evaluate(() => window.ocProof.refresh())),
  );
  expect(results).toEqual([true, true]);
  expect(rotations).toBe(1);
  for (const tab of [page, second]) {
    expect(
      await tab.evaluate(() =>
        Object.keys(localStorage)
          .filter((k) => k !== 'oc.locale')
          .concat(Object.keys(sessionStorage)),
      ),
    ).toEqual([]);
  }
  await second.evaluate(() => window.ocProof.logout());
  await expect.poll(() => page.evaluate(() => window.ocProof.state())).toBe('reauth-required');
});
test('an orphan tab fails closed and never reuses a lost refresh credential', async ({
  page,
  context,
}) => {
  const second = await context.newPage();
  await Promise.all([page.goto('/'), second.goto('/')]);
  await mockLogin(page);
  await mockAccount(second);
  const epoch = await page.evaluate(() => window.ocProof.epoch());
  if (!epoch) throw new Error('No lock');
  await second.waitForFunction(() => !!window.ocProof);
  expect(await second.evaluate((e) => window.ocProof.cooperate(e), epoch)).toBe(true);
  await page.close();
  expect(await second.evaluate(() => window.ocProof.refresh())).toBe(false);
  expect(await second.evaluate(() => window.ocProof.state())).toBe('reauth-required');
});
