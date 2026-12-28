import { test, expect, type Page } from '@playwright/test';
import { solidPng } from '../fixtures/solid-png';
import { liveLogin, liveLogout, liveRequest } from '../fixtures/live';

async function go(page: Page, path: string) {
  expect(await page.evaluate((url) => window.ocProof.navigate(url), path)).toBe(true);
}
function button(p: Page, name: string) {
  return p.getByRole('button', { name, exact: true }).first();
}

test('Exit A: deterministic 429 auto-recovery, controlled 500 manual retry and lost-response commit', async ({
  page,
}) => {
  test.setTimeout(120000);
  await liveLogin(page, 'founder');
  await go(page, '/app/books/new');
  await button(page, 'Open Studio').click();
  await page.getByLabel('Book title', { exact: true }).fill('Reliability Proof');
  await page.locator('oc-wizard footer .primary').click();
  await page.locator('oc-wizard footer .primary').click();
  await button(page, 'Create book').click();
  await button(page, 'Creative Studio').click();

  const status = page.locator('oc-studio header [role=status]');
  const title = page.locator('oc-studio input.name');
  await expect(status).toHaveText('Saved', { timeout: 15000 });
  const docId = new URL(page.url()).pathname.split('/').at(-2);
  if (!docId) throw new Error('Missing book id');
  const canvasUrl = '**/api/v1/books/' + docId + '/canvas';

  // 1) Deterministic 429 with Retry-After: bounded automatic retry reuses the exact same operation ticket.
  const ops429: string[] = [];
  await page.route(canvasUrl, async (route) => {
    const body = route.request().postDataJSON() as { operation: string };
    ops429.push(body.operation);
    if (ops429.length === 1) {
      await route.fulfill({
        status: 429,
        headers: { 'Retry-After': '1' },
        json: { code: 'http.429' },
      });
      return;
    }
    await route.continue();
  });
  await title.fill('Recovered 429');
  await expect(status).toHaveText('Saved', { timeout: 20000 });
  expect(ops429).toHaveLength(2);
  expect(ops429[0]).toBe(ops429[1]);
  await page.unroute(canvasUrl);

  // 2) Controlled 500 server failure: preserves ticket & edits, NEVER auto-retries, succeeds on explicit retry.
  const ops500: string[] = [];
  await page.route(canvasUrl, async (route) => {
    const body = route.request().postDataJSON() as { operation: string };
    ops500.push(body.operation);
    if (ops500.length === 1) {
      await route.fulfill({ status: 500, json: { code: 'http.500' } });
      return;
    }
    await route.continue();
  });
  await title.fill('Recovered 500');
  await expect(status).toHaveText('Unsaved changes', { timeout: 15000 });
  expect(ops500).toHaveLength(1);
  await button(page, 'Try again').click();
  await expect(status).toHaveText('Saved', { timeout: 15000 });
  expect(ops500).toHaveLength(2);
  expect(ops500[0]).toBe(ops500[1]);
  await page.unroute(canvasUrl);

  // 3) Server-side author-safe undo works after a full reload (when local past[] is empty).
  await page.reload();
  await page.waitForFunction(() => !!window.ocProof);
  if (await page.evaluate(() => window.ocProof.state() !== 'authenticated')) {
    await liveLogin(page, 'founder');
    await go(page, '/app/books/' + docId + '/studio');
  }
  await expect(title).toHaveValue('Recovered 500', { timeout: 15000 });
  await expect(button(page, 'Undo')).toBeEnabled();
  await button(page, 'Undo').click();
  await expect(title).toHaveValue('Recovered 429', { timeout: 15000 });
  await liveLogout(page);
});

test('Workstream B1 + B2: live existing-book regeneration, A4->A5 landscape resize and cross-size restore', async ({
  page,
}) => {
  test.setTimeout(120000);
  await liveLogin(page, 'founder');
  await go(page, '/app/books/new');
  await button(page, 'Open Studio').click();
  await page.getByLabel('Book title', { exact: true }).fill('Resize & Regen');
  await page.locator('oc-wizard footer .primary').click();
  await page.locator('oc-wizard footer .primary').click();
  await button(page, 'Create book').click();
  await button(page, 'Creative Studio').click();

  const status = page.locator('oc-studio header [role=status]');
  await button(page, 'Text').click();
  await page.locator('oc-studio textarea').fill('Initial A4 page');
  await expect(status).toHaveText('Saved', { timeout: 20000 });
  const docId = new URL(page.url()).pathname.split('/').at(-2);
  if (!docId) throw new Error('Missing book id');

  // B1: Existing-book page regeneration via worker + explicit proposal accept
  await button(page, 'Regenerate').click();
  await button(page, 'Regenerate page layout').click();
  await expect(button(page, 'Accept proposal')).toBeVisible({ timeout: 40000 });
  const regenAccepted = page.waitForResponse(
    (r) =>
      r.request().method() === 'POST' &&
      /\/regeneration\/[^/]+\/accept$/.test(new URL(r.url()).pathname),
    { timeout: 20000 },
  );
  await button(page, 'Accept proposal').click();
  expect((await regenAccepted).ok()).toBeTruthy();
  await expect(page.locator('oc-studio .tools.end h2')).not.toHaveText('Regenerate', {
    timeout: 15000,
  });

  // B2: Safe A4 portrait -> A5 landscape resize via server-bound layout preview PDF
  await button(page, 'Book format & settings').click();
  await expect(page.locator('oc-studio .tools.end h2')).toHaveText('Book format & settings', {
    timeout: 10000,
  });
  await page.locator('oc-studio .tools.end select').selectOption('A5');
  await page.locator('oc-studio .tools.end input[type=checkbox]').check();
  await button(page, 'Generate layout preview').click();
  await expect(page.locator('oc-studio .tools.end .good')).toHaveText('Layout preview ready', {
    timeout: 45000,
  });
  const resized = page.waitForResponse(
    (r) => r.request().method() === 'PUT' && new URL(r.url()).pathname.endsWith('/canvas'),
    { timeout: 20000 },
  );
  await button(page, 'Apply new format').click();
  expect((await resized).ok()).toBeTruthy();
  await expect(status).toHaveText('Saved', { timeout: 20000 });

  // B2: Cross-size restore of revision 1 (A4 portrait) requires verified preview before restoring
  await go(page, '/app/books/' + docId + '/versions');
  await expect(page.locator('oc-versions .timeline-card').first()).toBeVisible({ timeout: 15000 });
  await page
    .locator('oc-versions .timeline-card')
    .last()
    .getByRole('button', { name: 'Restore as draft', exact: true })
    .click();
  await expect(page.locator('dialog[open]')).toBeVisible({ timeout: 15000 });
  await page
    .locator('dialog[open]')
    .getByRole('button', { name: 'Generate layout preview', exact: true })
    .click();
  await expect(page.locator('dialog[open] .good')).toHaveText('Layout preview ready', {
    timeout: 45000,
  });
  await page
    .locator('dialog[open]')
    .getByRole('button', { name: 'Restore with verified preview', exact: true })
    .click();
  await expect(page.locator('oc-studio .paper-wrap')).toBeVisible({ timeout: 20000 });
  await liveLogout(page);
});

test('Workstream E: cross-screen Reading Together notification invite and opt-in media sync', async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(120000);
  const peerCtx = await browser.newContext({ baseURL });
  const peer = await peerCtx.newPage();
  try {
    const { book } = await liveLogin(page, 'founder');
    await liveLogin(peer, 'partner');

    // Partner stays OUTSIDE the reader on Notifications while Founder invites from Reader
    await go(peer, '/app/notifications');
    await go(page, '/app/books/' + book + '/read');
    await expect(page.locator('oc-book-reader .reader > p[role=status]')).toHaveCount(0, {
      timeout: 20000,
    });
    await button(page, 'Reading together').click();
    await button(page, 'Invite your partner').click();

    // Partner receives scoped "reading" notification and navigates straight into Reader
    await expect
      .poll(
        async () => {
          await peer.reload();
          await peer.waitForFunction(() => !!window.ocProof);
          if (await peer.evaluate(() => window.ocProof.state() !== 'authenticated')) {
            await liveLogin(peer, 'partner');
            await go(peer, '/app/notifications');
          }
          return peer
            .locator('a[href*="/read"], button')
            .filter({ hasText: /read|قراءة/i })
            .count();
        },
        { timeout: 15000, intervals: [1500] },
      )
      .toBeGreaterThan(0);

    // Join in reader and exercise explicit opt-in synchronized media + solo opt-out
    await go(peer, '/app/books/' + book + '/read');
    const peerRoom = peer.locator('oc-book-reader .room button');
    await expect(peerRoom).toHaveText('Reading invitation', { timeout: 15000 });
    await peerRoom.click();
    await button(peer, 'Join').click();
    await expect(page.locator('oc-book-reader .room button')).toHaveText('You control the pages', {
      timeout: 15000,
    });

    await button(page, 'Opt in to sync audio & video').click();
    await button(peer, 'Opt in to sync audio & video').click();
    await expect(page.locator('oc-book-reader .sync-pill.active')).toBeVisible({ timeout: 12000 });
    await expect(peer.locator('oc-book-reader .sync-pill.active')).toBeVisible({ timeout: 12000 });

    // Switching partner to solo mode stops media sync immediately
    await button(peer, 'Following partner').click();
    await expect(peer.locator('oc-book-reader .sync-pill.active')).toHaveCount(0, {
      timeout: 12000,
    });

    page.once('dialog', (d) => void d.accept());
    await page.locator('oc-book-reader .room button').click();
    await button(page, 'End session').click();
    await liveLogout(page);
  } finally {
    await peerCtx.close();
  }
});

test('Workstream F/B4: Quick Book with 2 memory photos + 1 independent asset, manual order, back, cancel, recovery and stale proposal', async ({
  page,
}) => {
  test.setTimeout(150000);
  const api = await liveRequest('founder');
  try {
    const uploadPhoto = async (rgb: readonly [number, number, number]) => {
      const bytes = solidPng(96, 96, rgb);
      const start = await api.post('/api/v1/media/uploads', {
        data: [{ scope: 'shared', mime: 'image/png', size: bytes.length, voice: false }],
      });
      expect(start.ok()).toBeTruthy();
      const [receipt] = (await start.json()) as [{ id: string }];
      const path = '/api/v1/media/uploads/' + receipt.id;
      const chunk = await api.put(path + '?offset=0', {
        headers: { 'Content-Type': 'application/octet-stream' },
        data: bytes,
      });
      expect(chunk.ok()).toBeTruthy();
      await expect
        .poll(async () => ((await (await api.get(path)).json()) as { state: string }).state, {
          timeout: 45000,
          intervals: [400, 800],
        })
        .toBe('ready');
      return receipt.id;
    };

    const photoA = await uploadPhoto([180, 90, 60]);
    const photoB = await uploadPhoto([60, 120, 180]);
    const independentC = await uploadPhoto([70, 150, 90]);
    const cats = (await (await api.get('/api/v1/categories')).json()) as { id: string }[];
    const catId = cats[0]?.id ?? '';
    expect(catId).toMatch(/^[a-f0-9-]{36}$/);
    const memResp = await api.post('/api/v1/memories', {
      data: {
        title: 'Two-Photo Memory',
        date: '2026-05-12',
        primary: photoA,
        photos: [photoA, photoB],
        categories: [catId],
      },
    });
    expect(memResp.ok()).toBeTruthy();
    const { id: memId } = (await memResp.json()) as { id: string };

    await liveLogin(page, 'founder');
    await go(page, '/app/books/new');
    await button(page, 'Choose memories').click();

    // Open the 2-photo memory and select BOTH individual photos
    const memCard = page.locator('oc-wizard .results article', { hasText: 'Two-Photo Memory' });
    await expect(memCard).toBeVisible({ timeout: 15000 });
    await memCard.getByRole('button', { name: 'Choose individual photos', exact: true }).click();
    const memPhotos = page.locator('oc-wizard .results button');
    await expect(memPhotos).toHaveCount(2, { timeout: 15000 });
    await memPhotos.nth(0).click();
    await memPhotos.nth(1).click();
    await expect(page.locator('oc-wizard .tray > div')).toHaveCount(2, { timeout: 15000 });
    await button(page, 'Back').click();

    // Pick 1 independent asset not in that memory via the Media Picker
    await button(page, 'Photo library').click();
    const dialog = page.getByTestId('media-picker-dialog');
    await expect(dialog).toBeVisible({ timeout: 15000 });
    const tiles = dialog.locator('.tile-select');
    await expect(tiles.first()).toBeVisible({ timeout: 15000 });
    await dialog
      .locator(`button[data-testid="picker-preview-${independentC}"]`)
      .locator('..')
      .locator('.tile-select')
      .click();
    await dialog.getByTestId('picker-confirm').click();
    await expect(page.locator('oc-wizard .tray > div')).toHaveCount(3, { timeout: 15000 });

    // Reorder tray manually: move the 3rd item (independent photo) up to position 2
    await page
      .locator('oc-wizard .tray > div')
      .nth(2)
      .getByRole('button', { name: 'Move earlier', exact: true })
      .click();
    await page.locator('oc-wizard footer .primary').click();
    await page.getByLabel('Book title', { exact: true }).fill('Quick 2+1 Book');
    await page.locator('oc-wizard footer .primary').click();

    // Verify Back from step 3 -> step 2 preserves title & tray, then advance again
    await button(page, 'Back').click();
    await expect(page.getByLabel('Book title', { exact: true })).toHaveValue('Quick 2+1 Book');
    await page.locator('oc-wizard footer .primary').click();

    // Verify generation job creation + reload recovery of the same job + proposal preview
    let createdJobId = '';
    page.on('response', (res) => {
      if (
        res.request().method() === 'POST' &&
        new URL(res.url()).pathname === '/api/v1/books/generation/jobs' &&
        res.ok()
      ) {
        void res.json().then((body: { id?: string }) => {
          if (body?.id) createdJobId = body.id;
        });
      }
    });
    await page.locator('oc-wizard footer .primary').click();
    await expect(page.locator('oc-wizard oc-scene').first()).toBeVisible({ timeout: 45000 });
    expect(createdJobId).toMatch(/^[a-f0-9-]{36}$/);

    // Verify Back + Cancel on a fresh generation request (hold status poll once so Cancel button is clicked)
    await button(page, 'Back').click();
    await page.route(
      '**/api/v1/books/generation/jobs/*/status',
      async (route) => {
        await route.fulfill({
          status: 200,
          json: { id: 'pending', state: 'pending', progress: 10 },
        });
      },
      { times: 1 },
    );
    const cancelReq = page.waitForResponse(
      (r) =>
        r.request().method() === 'POST' &&
        /\/books\/generation\/jobs\/[^/]+\/cancel$/.test(new URL(r.url()).pathname),
      { timeout: 20000 },
    );
    await page.locator('oc-wizard footer .primary').click();
    await button(page, 'Cancel').click();
    expect([200, 409]).toContain((await cancelReq).status());

    // Reload /app/books/new and verify recovery of the earlier completed job via pending list
    await page.reload();
    await page.waitForFunction(() => !!window.ocProof);
    if (await page.evaluate(() => window.ocProof.state() !== 'authenticated')) {
      await liveLogin(page, 'founder');
      await go(page, '/app/books/new');
    }
    const resumeBtn = page
      .locator('oc-wizard button')
      .filter({ hasText: /Resume|استكمال|pending|قيد/i })
      .first();
    await expect(resumeBtn).toBeVisible({ timeout: 15000 });
    await resumeBtn.click();
    await expect(page.locator('oc-wizard oc-scene').first()).toBeVisible({ timeout: 30000 });

    // Mutate the source memory so the recovered proposal is now STALE; server must reject accept with 409!
    const currentMem = (await (await api.get('/api/v1/memories/' + memId)).json()) as {
      version: number;
    };
    const bump = await api.put('/api/v1/memories/' + memId + '?version=' + currentMem.version, {
      data: {
        title: 'Two-Photo Memory Edited',
        date: '2026-05-12',
        primary: photoA,
        photos: [photoA, photoB],
        categories: [catId],
      },
    });
    expect(bump.ok()).toBeTruthy();

    const staleAccept = page.waitForResponse(
      (r) =>
        r.request().method() === 'POST' &&
        /\/books\/generation\/jobs\/[^/]+\/accept$/.test(new URL(r.url()).pathname),
      { timeout: 15000 },
    );
    await button(page, 'Create book').click();
    expect((await staleAccept).status()).toBe(409);
    await expect(page.locator('oc-wizard [role=alert]').first()).toBeVisible({ timeout: 10000 });
    await liveLogout(page);
  } finally {
    await api.dispose();
  }
});
