import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
test('@smoke keyboard language switch, anonymous restore and neutral deep-link recovery', async ({
  page,
}) => {
  await page.goto('/');
  const toggle = page.getByTestId('language');
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(toggle).toBeFocused();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page).toHaveURL(/\/$/);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.goto('/unknown-private-id');
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('body')).not.toContainText('unknown-private-id');
  const enTitle = await page.title();
  await toggle.click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page).not.toHaveTitle(enTitle);
  await page.locator('main a').click();
  await expect(page).toHaveURL(/\/$/);
  await page.goBack();
  await expect(page).toHaveURL(/unknown-private-id$/);
  await page.goForward();
  await expect(page.locator('summary')).toBeVisible();
});
test('unsafe runtime configuration is rejected before Angular starts and retry recovers', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('oc.locale', 'ar'));
  await page.route('**/app-config.json', (route) =>
    route.fulfill({ json: { apiBase: 'https://offsite.invalid/api/v1' } }),
  );
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('.startup-error button')).toBeFocused();
  await expect(page.locator('oc-root')).toHaveCount(0);
  await page.unroute('**/app-config.json');
  await page.locator('.startup-error button').click();
  await expect(page.getByTestId('language')).toBeVisible();
});
test('missing locale fails to a translated recovery action', async ({ page }) => {
  await page.route('**/i18n/ar/common.json', (route) => route.fulfill({ status: 404 }));
  await page.goto('/');
  await expect(page.locator('.startup-error button')).toBeVisible();
});
for (const lang of ['en', 'ar'])
  test('@axe public page ' + lang, async ({ page }) => {
    await page.addInitScript((locale) => localStorage.setItem('oc.locale', locale), lang);
    await page.goto('/');
    await page.locator('summary').click();
    await page.evaluate(() => document.fonts.ready);
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
  });
test('living landing interactive timeline, memory book, time capsule and auth bridge', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByTestId('landing-tl-1').click();
  await expect(page.getByTestId('landing-tl-1')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('landing-tl-fav').click();
  await expect(page.getByTestId('landing-tl-fav')).toHaveAttribute('aria-pressed', 'true');

  await page.getByTestId('landing-book-theme-print').click();
  await expect(page.getByTestId('landing-book-theme-print')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByTestId('landing-book-next').click();
  await page.getByTestId('landing-book-corner').click();

  await page.getByTestId('landing-capsule-opt-1').click();
  await page.getByTestId('landing-capsule-seal').click();
  await expect(page.getByTestId('landing-capsule-reset')).toBeVisible();
  await page.getByTestId('landing-capsule-reset').click();
  await expect(page.getByTestId('landing-capsule-seal')).toBeVisible();

  await page.locator('oc-landing a[href="/auth/login"]').first().click();
  await expect(page).toHaveURL(/\/auth\/login$/);
  await expect(page.locator('oc-login-page h1')).toBeVisible();
});
