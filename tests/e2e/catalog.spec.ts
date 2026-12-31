import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('catalog confirmation traps focus, handles cancellation and restores focus', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('oc.locale', 'en'));
  await page.goto('/dev/catalog');
  const open = page.getByRole('button', { name: 'Open dialog', exact: true });
  await open.click();
  const modal = page.getByRole('dialog', { name: 'Confirm selection' });
  await expect(modal).toBeVisible();
  await page.keyboard.press('Shift+Tab');
  await expect
    .poll(() => modal.evaluate((node) => node.contains(document.activeElement)))
    .toBe(true);
  await page.keyboard.press('Escape');
  await expect(modal).toBeHidden();
  await expect(open).toBeFocused();
  await expect(page.getByText('Selection confirmed in this example.')).toHaveCount(0);
  await open.click();
  await modal.getByRole('button', { name: 'Confirm selection' }).click();
  await expect(page.getByText('Selection confirmed in this example.')).toBeVisible();
  await page.getByRole('button', { name: 'Dismiss' }).click();
  await expect(page.getByText('Selection confirmed in this example.')).toHaveCount(0);
});

test('local form preserves input, reports validation and requires explicit reset', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('oc.locale', 'en'));
  await page.goto('/dev/catalog/auth');
  const field = page.getByRole('textbox', { name: 'Email' });
  await field.fill('example');
  await page.getByRole('button', { name: 'Check inputs' }).click();
  await expect(page.getByRole('alert')).toHaveText('Enter a valid sample email address.');
  await field.fill('sample@example.invalid');
  await page.getByRole('button', { name: 'Check inputs' }).click();
  await expect(page.getByRole('status')).toHaveText('The sample fields are valid.');
  await page.getByRole('switch').press('Space');
  await expect(page.getByRole('switch')).toBeChecked();
  const reset = page.getByRole('button', { name: 'Reset fields' });
  await reset.click();
  await page.keyboard.press('Escape');
  await expect(field).toHaveValue('sample@example.invalid');
  await reset.click();
  await page.getByRole('dialog').getByRole('button', { name: 'Reset fields' }).click();
  await expect(field).toHaveValue('');
});

test('keyboard selection, safe lightbox and context invalidation', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('oc.locale', 'en'));
  await page.goto('/dev/catalog/workspace');
  const grid = page.getByRole('tab', { name: 'Grid' });
  await grid.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Timeline' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.getByRole('button', { name: /A day by the sea/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(dialog.getByText('Among the hills')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('searchbox').fill('mountains');
  await expect(page.locator('oc-card')).toHaveCount(1);
  await page.getByRole('button', { name: 'Show restricted state' }).click();
  await expect(page.locator('oc-card')).toHaveCount(0);
  await expect(page.locator('img')).toHaveCount(0);
  await expect(page.getByRole('status')).toHaveText('Page unavailable');
});

test('menu keyboard, reversible filters, sorting and file selection stay local', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('oc.locale', 'en'));
  await page.goto('/dev/catalog');
  const menu = page.locator('oc-menu').getByRole('button');
  await menu.press('Enter');
  await page.getByRole('menuitem', { name: 'Timeline' }).click();
  await expect(page.locator('oc-menu + [role=status]')).toHaveText('Timeline');
  await page.getByRole('button', { name: 'Coast', exact: true }).click();
  await expect(page.locator('oc-gallery oc-card')).toHaveCount(1);
  await page.getByRole('button', { name: 'Remove the coast filter' }).click();
  await expect(page.locator('oc-gallery oc-card')).toHaveCount(3);
  await page.getByRole('columnheader', { name: 'Name' }).getByRole('button').click();
  await expect(page.getByRole('columnheader', { name: 'Name' })).toHaveAttribute(
    'aria-sort',
    'descending',
  );
  const writes: string[] = [];
  page.on('request', (req) => {
    if (req.method() !== 'GET') writes.push(req.method());
  });
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'sample.txt', mimeType: 'text/plain', buffer: Buffer.from('sample') });
  await expect(page.getByText('sample.txt')).toBeVisible();
  expect(writes).toEqual([]);
});

test('catalog @axe in English and Arabic', async ({ page }) => {
  await page.goto('/dev/catalog');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  for (const language of ['ar', 'en']) {
    if (language === 'en') await page.getByTestId('language').click();
    await expect(page.locator('html')).toHaveAttribute('lang', language);
    await page.evaluate(() => document.fonts.ready);
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(
      result.violations.map((issue) => ({
        rule: issue.id,
        nodes: issue.nodes.map((node) => node.target),
      })),
    ).toEqual([]);
  }
});
