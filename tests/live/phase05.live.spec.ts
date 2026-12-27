import { test, expect, type Page } from '@playwright/test';
import { liveLogin, liveLogout } from '../fixtures/live';
async function go(page: Page, path: string) {
  expect(await page.evaluate((url) => window.ocProof.navigate(url), '/app/books' + path)).toBe(
    true,
  );
}
function button(p: Page, name: string) {
  return p.getByRole('button', { name, exact: true }).first();
}
test('Library to Studio saves a bilingual page and reopens it in the reader', async ({ page }) => {
  await liveLogin(page, 'founder');
  await go(page, '');
  await expect(page.locator('oc-library .shelf')).toContainText('Fixture');
  await page.getByRole('link', { name: 'Create book', exact: true }).click();
  await button(page, 'Open Studio').click();
  await page.getByLabel('Book title', { exact: true }).fill('حكايتنا');
  await page.locator('oc-wizard footer .primary').click();
  await page.locator('oc-wizard footer .primary').click();
  await button(page, 'Create book').click();
  await button(page, 'Creative Studio').click();
  await button(page, 'Text').click();
  await page.locator('oc-studio textarea').fill('يوم فرحنا · Our day');
  await expect(page.locator('oc-studio [role="status"]').first()).toHaveText('Saved', {
    timeout: 20000,
  });
  await expect(button(page, 'Undo')).toBeEnabled();
  await button(page, 'Undo').click();
  await button(page, 'Redo').click();
  await expect(page.locator('oc-studio textarea')).toHaveValue('يوم فرحنا · Our day');
  await button(page, 'Preview').click();
  await expect(page.locator('oc-book-reader .paper')).toContainText('يوم فرحنا · Our day');
  const docId = new URL(page.url()).pathname.split('/').at(-2);
  if (!docId) throw new Error('Missing book route');
  await go(page, '/' + docId + '/studio');
  await button(page, 'Review').click();
  await page.getByLabel('I reviewed the pages').check();
  await button(page, 'Finalize version').click();
  await expect(page.locator('oc-studio h1')).toHaveText('Version finalized');
  await go(page, '/' + docId + '/versions');
  const choices = page.locator('oc-versions input[type=checkbox]');
  await choices.nth(0).check();
  await choices.nth(1).check();
  await button(page, 'Compare versions').click();
  await expect(page.locator('.compare oc-scene')).toHaveCount(2);
  await go(page, '/' + docId + '/export');
  await button(page, 'Export PDF').click();
  await expect(button(page, 'Download PDF')).toBeVisible({ timeout: 40000 });
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    button(page, 'Download PDF').click(),
  ]);
  expect(file.suggestedFilename()).toBe('OurChapter.pdf');
  await file.delete();
  await go(page, '/' + docId);
  await button(page, 'New draft').click();
  await expect(page.locator('oc-studio .paper-wrap')).toContainText('يوم فرحنا · Our day');
  await liveLogout(page);
  await expect(page.locator('oc-studio .paper-wrap')).toHaveCount(0);
});
test('Quick Book reviews an authorized generation job and creates only a draft', async ({
  page,
}) => {
  await liveLogin(page, 'founder');
  await go(page, '/new');
  await button(page, 'Choose memories').click();
  await page.locator('.results article button').first().click();
  await page.locator('oc-wizard footer .primary').click();
  await page.getByLabel('Book title', { exact: true }).fill('Book from memories');
  await page.locator('oc-wizard footer .primary').click();
  await page.locator('oc-wizard footer .primary').click();
  await expect(page.locator('oc-wizard oc-scene')).toBeVisible({ timeout: 40000 });
  await button(page, 'Create book').click();
  await expect(page.locator('oc-wizard h1')).toHaveText('Draft created');
  await liveLogout(page);
});

test('Two readers join the same revision, turn together and hand over control while an outsider is denied', async ({
  page,
  browser,
  baseURL,
}) => {
  const peerContext = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 } }),
    outsideContext = await browser.newContext({ baseURL });
  const peer = await peerContext.newPage(),
    outside = await outsideContext.newPage();
  try {
    const { book } = await liveLogin(page, 'founder');
    await liveLogin(peer, 'partner');
    await liveLogin(outside, 'outsider');
    await go(page, '/' + book + '/studio');
    await button(page, 'Add page').click({ timeout: 10000 });
    await expect(page.locator('oc-studio .strip oc-scene')).toHaveCount(2);
    await expect(page.locator('oc-studio header [role="status"]')).toHaveText('Saved', {
      timeout: 20000,
    });
    await page.setViewportSize({ width: 390, height: 844 });
    const path = '/' + book + '/read';
    const denial = outside.waitForResponse(
      (r) => new URL(r.url()).pathname === '/api/v1/books/' + book + '/manifest',
      { timeout: 12000 },
    );
    await Promise.all([go(page, path), go(peer, path), go(outside, path)]);
    expect((await denial).status()).toBe(404);
    await expect.poll(() => outside.evaluate(() => window.ocProof.context())).toBe('unavailable');
    await expect(outside.locator('oc-book-reader .paper')).toHaveCount(0);
    const status = (p: Page) => p.locator('oc-book-reader footer [role=status]');
    const room = (p: Page) => p.locator('oc-book-reader .room button');
    const click = async (p: Page, label: string) => {
      await p.mouse.move(128, 165);
      await button(p, label).click({ timeout: 12000 });
    };
    for (const tab of [page, peer]) {
      await expect(status(tab)).toHaveText('1 / 2');
      await expect(tab.locator('oc-book-reader .reader > p[role=status]')).toHaveCount(0, {
        timeout: 20000,
      });
    }
    await click(page, 'Reading together');
    await click(page, 'Invite your partner');
    await expect(page.locator('oc-book-reader dialog[open]')).toHaveCount(0);
    await expect(room(peer)).toHaveText('Reading invitation', { timeout: 16000 });
    await room(peer).click();
    await click(peer, 'Join');
    await expect(room(page)).toHaveText('You control the pages', { timeout: 16000 });
    await click(page, 'Next');
    await expect(status(peer)).toHaveText('2 / 2', { timeout: 16000 });
    await room(peer).click();
    await click(peer, 'Request control');
    await room(page).click();
    await click(page, 'Transfer control');
    await expect(room(peer)).toHaveText('You control the pages', { timeout: 16000 });
    page.once('dialog', (dialog) => void dialog.accept());
    await click(page, 'End session');
    await expect(room(peer)).toHaveCount(0, { timeout: 16000 });
    await liveLogout(page);
  } finally {
    await peerContext.close();
    await outsideContext.close();
  }
});
