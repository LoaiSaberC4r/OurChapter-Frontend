import { test, expect, type Page } from '@playwright/test';
import { liveFormLogin, liveLogin, liveLogout } from '../fixtures/live';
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

test('Concurrent editors decide an overlap and replay a lost acknowledgement only on request', async ({
  page,
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ baseURL }),
    peer = await context.newPage();
  let release = () => {};
  const barrier = new Promise<void>((done) => (release = done));
  try {
    const { book } = await liveLogin(page, 'founder');
    await liveLogin(peer, 'partner');
    const path = '/' + book + '/studio';
    await Promise.all([go(page, path), go(peer, path)]);
    const title = (p: Page) => p.locator('oc-studio input.name');
    const status = (p: Page) => p.locator('oc-studio header [role=status]');
    await Promise.all([expect(title(page)).toBeVisible(), expect(title(peer)).toBeVisible()]);
    const endpoint = '**/api/v1/books/' + book + '/canvas';
    let held = false;
    await page.route(
      endpoint,
      async (route) => {
        held = true;
        await barrier;
        await route.continue();
      },
      { times: 1 },
    );
    await title(page).fill('First editor');
    await expect.poll(() => held).toBe(true);
    await title(peer).fill('Partner edit');
    await expect(status(peer)).toHaveText('Saved', { timeout: 18000 });
    release();
    await expect(page.locator('oc-studio .conflict')).toBeVisible({ timeout: 18000 });
    await expect(button(page, 'Confirm merge')).toBeDisabled();
    for (const choice of await page.getByRole('radio', { name: 'Current shared version' }).all())
      await choice.check();
    await button(page, 'Confirm merge').click();
    await expect(status(page)).toHaveText('Saved', { timeout: 18000 });
    await expect(title(page)).toHaveValue('Partner edit');
    let writes = 0,
      first = '',
      same = false;
    await page.route(endpoint, async (route) => {
      const payload = route.request().postDataJSON() as { operation: string };
      writes++;
      if (writes === 1) {
        first = payload.operation;
        const response = await route.fetch({ maxRetries: 0 });
        expect(response.status()).toBe(200);
        await route.abort('failed');
      } else {
        same = first === payload.operation;
        await route.continue();
      }
    });
    await title(page).fill('Our journal');
    await expect(status(page)).toHaveText('Unsaved changes', { timeout: 16000 });
    expect(writes).toBe(1);
    await button(page, 'Try again').click({ timeout: 12000 });
    await expect(status(page)).toHaveText('Saved', { timeout: 16000 });
    expect(writes).toBe(2);
    expect(same).toBe(true);
    await expect(title(peer)).toHaveValue('Our journal', { timeout: 18000 });
    await liveLogout(page);
  } finally {
    release();
    await context.close();
  }
});

test('A private QR resumes the intended book after form sign-in', async ({ page }) => {
  const { book } = await liveLogin(page, 'founder');
  await go(page, '/' + book + '/studio');
  await button(page, 'QR code').click({ timeout: 12000 });
  const created = page.waitForResponse(
    (r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/qr',
    { timeout: 15000 },
  );
  await button(page, 'Generate code').click({ timeout: 12000 });
  const result = await created;
  expect(result.ok()).toBeTruthy();
  const { id } = (await result.json()) as { id: string };
  await button(page, 'Test code').click({ timeout: 12000 });
  await expect(page.locator('oc-qr-designer .good')).toHaveText('Target available');
  await page.locator('oc-qr-designer button.primary').click();
  await expect(page.locator('oc-studio header [role=status]')).toHaveText('Saved', {
    timeout: 18000,
  });
  await liveLogout(page);
  await page.goto('/qr/' + id);
  await expect(button(page, 'Sign in to open')).toBeVisible();
  await expect(page.locator('oc-scan a')).toHaveCount(0);
  await button(page, 'Sign in to open').click();
  await liveFormLogin(page, 'founder');
  const link = page.locator('oc-scan a');
  await expect(link).toHaveText('Read book', { timeout: 15000 });
  expect((await link.getAttribute('href')) === '/app/books/' + book + '/read').toBe(true);
  await link.click();
  await expect(page.locator('oc-book-reader .paper').first()).toBeVisible();
  await liveLogout(page);
});
