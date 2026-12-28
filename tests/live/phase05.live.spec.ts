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
  await expect(page.locator('oc-wizard oc-scene').first()).toBeVisible({ timeout: 40000 });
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
    await expect(page.locator('oc-studio .strip oc-scene').first()).toBeVisible({ timeout: 15000 });
    const beforePages = await page.locator('oc-studio .strip oc-scene').count();
    const expectedPages = beforePages + 1;
    await button(page, 'Add page').click({ timeout: 10000 });
    await expect(page.locator('oc-studio .strip oc-scene')).toHaveCount(expectedPages);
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
      await expect(status(tab)).toHaveText(`1 / ${expectedPages}`);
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
    await expect(status(peer)).toHaveText(`2 / ${expectedPages}`, { timeout: 16000 });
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
    // A second member entering invalidates the first connection's initial headcount.
    // The hub still independently authorizes each pointer exchange.
    await expect
      .poll(
        async () => {
          for (const tab of [peer, page]) {
            const bounds = await tab.locator('oc-studio .paper-wrap').boundingBox();
            if (!bounds) return false;
            await tab.mouse.move(bounds.x + bounds.width * 0.3, bounds.y + bounds.height * 0.4);
          }
          return page.locator('oc-studio .paper-wrap .peer').isVisible();
        },
        { timeout: 18000, intervals: [600, 900] },
      )
      .toBe(true);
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
    await page.unroute(endpoint);
    await title(page).fill('Fixture');
    await expect(status(page)).toHaveText('Saved', { timeout: 18000 });
    await liveLogout(page);
  } finally {
    release();
    await context.close();
  }
});

test('A private QR resumes after form sign-in, changes to a category and stops after revocation', async ({
  page,
}) => {
  test.setTimeout(120000);
  page.setDefaultTimeout(12000);
  const saveReceipt = () =>
    page.waitForResponse(
      (r) => r.request().method() === 'PUT' && /\/(pages|canvas)$/.test(new URL(r.url()).pathname),
      { timeout: 20000 },
    );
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
  const initial = saveReceipt();
  await page.locator('oc-qr-designer button.primary').click();
  expect((await initial).ok()).toBeTruthy();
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
  const openCode = async () => {
    await go(page, '/' + book + '/studio');
    await page.locator('oc-studio .paper-wrap [data-kind=qr] .hit').first().press('Enter');
    await page
      .locator('oc-studio .tools.end')
      .getByRole('button', { name: 'QR code', exact: true })
      .click();
    await expect(designer.getByRole('button', { name: 'Test code' })).toBeEnabled();
  };
  const effect = (method: string) =>
    page.waitForResponse(
      (r) => r.request().method() === method && new URL(r.url()).pathname === '/api/v1/qr/' + id,
      { timeout: 15000 },
    );
  const designer = page.locator('oc-qr-designer');
  const testCode = async () => {
    await button(page, 'Test code').click();
    await expect(designer.locator('.good')).toHaveText('Target available');
  };
  await openCode();
  await testCode();
  await button(page, 'Category').click();
  const choice = designer.getByRole('combobox');
  await expect(choice.locator('option').nth(1)).toBeAttached();
  await choice.selectOption({ index: 1 });
  const category = await choice.inputValue();
  expect(category.length).toBe(36);
  const label = (await choice.locator('option:checked').textContent())?.trim();
  if (!label) throw new Error('Category must be labelled');
  await button(page, 'Test code').click();
  await expect(designer.getByRole('alert')).toBeVisible();
  const changed = effect('PUT');
  page.once('dialog', (d) => void d.accept());
  await button(page, 'Change destination').click();
  expect((await changed).ok()).toBeTruthy();
  await expect(designer).toHaveCount(0);
  expect(await page.evaluate((id) => window.ocProof.navigate('/qr/' + id), id)).toBe(true);
  await expect(link).toHaveText('Category');
  const filtered = page.waitForResponse((r) =>
    ['/api/v1/memories/explore', '/api/v1/memories'].includes(new URL(r.url()).pathname),
  );
  await link.click();
  const response = await filtered;
  expect(response.request().method()).toBe('POST');
  expect((response.request().postDataJSON() as { category?: string }).category === category).toBe(
    true,
  );
  expect(response.ok()).toBeTruthy();
  await expect(page.locator('.active-chips oc-chip').filter({ hasText: label })).toBeVisible();
  expect(new URL(page.url()).search).toBe('');
  await openCode();
  await expect(button(page, 'Category')).toHaveAttribute('aria-pressed', 'true');
  await testCode();
  const revoked = effect('DELETE');
  const removed = saveReceipt();
  page.once('dialog', (d) => void d.accept());
  await button(page, 'Revoke code').click();
  expect((await revoked).ok()).toBeTruthy();
  expect((await removed).ok()).toBeTruthy();
  await expect(page.locator('oc-studio .paper-wrap [data-kind=qr]')).toHaveCount(0);
  await expect(page.locator('oc-studio header [role=status]')).toHaveText('Saved');
  const unavailable = effect('GET');
  expect(await page.evaluate((id) => window.ocProof.navigate('/qr/' + id), id)).toBe(true);
  expect((await unavailable).status()).toBe(404);
  await expect(link).toHaveCount(0);
  await liveLogout(page);
});

test('A phone editor previews a panorama, moves it as a pair, reloads and separates the halves', async ({
  page,
}) => {
  test.setTimeout(110000);
  page.setDefaultTimeout(12000);
  await liveLogin(page, 'founder');
  await go(page, '/new');
  await button(page, 'Open Studio').click();
  await page.getByLabel('Book title', { exact: true }).fill('Spread');
  await page.locator('oc-wizard footer .primary').click();
  await page.locator('oc-wizard footer .primary').click();
  await button(page, 'Create book').click();
  await button(page, 'Creative Studio').click();
  const status = page.locator('oc-studio header [role=status]');
  const save = async (control: ReturnType<typeof button>) => {
    const receipt = page.waitForResponse(
      (r) => r.request().method() === 'PUT' && new URL(r.url()).pathname.endsWith('/canvas'),
      { timeout: 20000 },
    );
    await control.click();
    expect((await receipt).ok(), 'Canvas save acknowledged').toBeTruthy();
    await expect(status).toHaveText('Saved', { timeout: 20000 });
  };
  await page.setViewportSize({ width: 390, height: 844 });
  const pages = page.locator('oc-studio .rail button').nth(3);
  const strip = page.locator('oc-studio .strip button');
  await pages.click();
  for (let i = 0; i < 2; i++) {
    await page
      .locator('oc-studio .tools')
      .getByRole('button', { name: 'Add page', exact: true })
      .click();
    await expect(page.locator('oc-studio .strip oc-scene')).toHaveCount(i + 2);
  }
  await strip.first().click();
  await save(button(page, 'Pair with next page'));
  await page.locator('oc-studio button.panorama').click();
  const dialog = page.locator('dialog[open] .spread-editor');
  await dialog.locator('.thumbs button').first().click({ timeout: 12000 });
  await expect(dialog.locator('.panorama-preview img')).toHaveCount(2);
  await dialog.locator('input[type=range]').last().press('ArrowRight');
  await save(dialog.getByRole('button', { name: 'Apply', exact: true }));
  const later = button(page, 'Move later');
  await expect(page.locator('oc-studio .strip oc-scene')).toHaveCount(3);
  await expect(later).toBeEnabled();
  await save(later);
  await expect(strip.nth(0).locator('[data-kind=photo]')).toHaveCount(0);
  const path = new URL(page.url()).pathname;
  expect(/^\/app\/books\/[a-f0-9-]{36}\/studio$/.test(path), 'Studio address before refresh').toBe(
    true,
  );
  await page.reload();
  await page.waitForFunction(() => !!window.ocProof);
  if (await page.evaluate(() => window.ocProof.state() !== 'authenticated')) {
    await liveLogin(page, 'founder');
    await go(page, path.slice('/app/books'.length));
  }
  await expect(page.locator('oc-studio .strip oc-scene')).toHaveCount(3, { timeout: 15000 });
  await expect(strip.nth(0).locator('[data-kind=photo]')).toHaveCount(0);
  for (const n of [1, 2]) {
    await expect(strip.nth(n).locator('[data-kind=photo] img')).toHaveCount(1);
  }
  await strip.nth(2).click();
  await pages.click();
  page.once('dialog', (d) => void d.accept());
  await save(button(page, 'Separate pages'));
  await expect(page.locator('oc-studio button.panorama')).toHaveCount(0);
  await expect(strip.nth(2).locator('[data-kind=photo] img')).toHaveCount(1);
  await liveLogout(page);
});
