import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

for (const lang of ['en', 'ar']) {
  test('@axe shell layouts and neutral recovery in ' + lang, async ({ page }) => {
    test.setTimeout(180000);
    await page.addInitScript((locale) => localStorage.setItem('oc.locale', locale), lang);
    for (const [name, width] of [
      ['auth', 390],
      ['workspace', 1440],
      ['workspace', 360],
      ['reader', 390],
      ['studio', 768],
      ['admin', 1440],
      ['admin', 390],
      ['unavailable', 320],
    ] as const) {
      await page.setViewportSize({ width, height: 850 });
      await page.goto(name === 'unavailable' ? '/unavailable' : '/dev/catalog/' + name);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expect(page.getByRole('main')).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const result = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect
        .soft(
          result.violations.map((v) => [v.id, v.nodes.map((node) => node.target)]),
          name + ' ' + width,
        )
        .toEqual([]);
    }
  });
}
