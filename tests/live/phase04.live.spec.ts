import { expect, test, type Page, type Locator } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { solidPng } from '../fixtures/solid-png';
import { liveLogin, liveLogout, liveRequest } from '../fixtures/live';

function stage(name: string) {
  const dir = process.env['OC_SAMPLE_DIR'];
  if (dir) writeFileSync(join(dir, 'stage'), name);
}
async function go(page: Page, path: string) {
  if (new URL(page.url()).pathname === '/app/' + path) return;
  expect(await page.evaluate((target) => window.ocProof.navigate(target), '/app/' + path)).toBe(
    true,
  );
}
function button(parent: Locator, name: string) {
  return parent.getByRole('button', { name, exact: true });
}
test.beforeEach(({ page }) => {
  page.on('response', (response) => {
    const path = new URL(response.url()).pathname;
    const resource = path.split('/')[3] ?? '';
    if (response.status() >= 400 && /^\/api\/v1\//.test(path) && /^[a-z-]+$/.test(resource))
      console.log('Live ' + resource + ' service response ' + response.status());
  });
});
test.afterEach(() => stage('browser'));
test('Gallery, combined filters, timeline, categories, keyboard reader and bulk status', async ({
  page,
}) => {
  stage('login');
  const { memory } = await liveLogin(page, 'founder');
  stage('gallery');
  await go(page, 'memories');
  const card = page.getByTestId('memory-card-' + memory);
  await expect(card).toBeVisible();
  if (process.env['OC_SAMPLE_DIR']) await page.waitForTimeout(800);
  stage('search');
  await page.getByTestId('memories-search-input').fill('Fixture');
  const filters = page.locator('oc-explore-filters');
  await button(filters, 'More filters').click();
  await filters.getByLabel('Media type').selectOption({ label: 'Photo' });
  await filters.getByLabel('Created by').selectOption({ label: 'You' });
  await button(filters, 'Apply').click();
  await expect(card).toBeVisible();
  await expect(page).not.toHaveURL(/Fixture/);
  const select = page.getByTestId('memories-view');
  for (const view of ['timeline', 'category', 'book']) {
    stage(view);
    await select.selectOption(view);
    await expect(page).toHaveURL(new RegExp('view=' + view));
    if (view !== 'book') await expect(card).toBeVisible();
    if (process.env['OC_SAMPLE_DIR']) await page.waitForTimeout(900);
  }
  const reader = page.locator('oc-auto-reader');
  await button(reader, 'Start reading').click();
  await expect(reader).toContainText('Fixture');
  await reader.locator('[tabindex]').first().press('ArrowLeft');
  await expect(button(reader, 'Start reading')).toBeVisible();
  stage('bulk');
  await select.selectOption('gallery');
  await card.getByRole('checkbox').check();
  const bulk = page.locator('oc-bulk');
  await bulk.locator('select').first().selectOption('addTags');
  await bulk.getByRole('textbox').fill('Season');
  page.once('dialog', (d) => d.accept());
  await button(bulk, 'Apply').click();
  await expect(bulk.getByRole('status')).toContainText('1 succeeded', { timeout: 45000 });
  const href = new URL(page.url());
  expect(href.searchParams.get('filters')).toMatch(/^[0-9a-f-]{36}$/);
  expect(href.search).not.toContain('Fixture');
  await page.reload();
  await liveLogin(page, 'founder');
  await go(page, 'memories' + href.search);
  await expect(page.getByTestId('memories-search-input')).toHaveValue('Fixture');
  await expect(card).toBeVisible();
  await expect(bulk.getByRole('status')).toContainText('1 succeeded');
  await liveLogout(page);
});

test('Partners receive shared updates while personal favorites stay private, threaded comments and reactions reconcile', async ({
  page,
  browser,
}) => {
  test.setTimeout(180000);
  stage('collaboration');
  const { memory } = await liveLogin(page, 'founder');
  const other = await browser.newPage({
    baseURL: 'http://localhost:4200',
    viewport: { width: 390, height: 844 },
  });
  try {
    await liveLogin(other, 'partner');
    stage('detail');
    await Promise.all([go(page, 'memories/' + memory), go(other, 'memories/' + memory)]);
    const a = page.locator('oc-social'),
      b = other.locator('oc-social');
    const mine = 'My favorites',
      shared = 'Shared favorites';
    await expect(button(b, mine)).toHaveAttribute('aria-pressed', 'false');
    stage('collaboration');
    await button(a, mine).click();
    await expect(button(a, mine)).toHaveAttribute('aria-pressed', 'true');
    await button(a, shared).click();
    await expect(button(b, shared)).toHaveAttribute('aria-pressed', 'true', { timeout: 25000 });
    await expect(button(b, mine)).toHaveAttribute('aria-pressed', 'false');
    await a.locator('textarea').fill('First message');
    await button(a, 'Post').click();
    await button(a, 'Edit').click();
    await a.locator('textarea').fill('Updated message');
    await button(a, 'Save').click();
    await expect(b).toContainText('Updated message', { timeout: 25000 });
    await button(b, 'Reply').click();
    await b.locator('textarea').fill('رد جميل');
    await button(b, 'Post').click();
    await expect(a).toContainText('رد جميل', { timeout: 25000 });
    page.once('dialog', (d) => d.accept());
    await button(a, 'Delete').click();
    await expect(b).toContainText('Comment removed', { timeout: 25000 });
    await expect(b).not.toContainText('Updated message');
    await expect(b).toContainText('رد جميل');
    for (const [emoji, state] of [
      ['👏', 'true'],
      ['👍', 'true'],
      ['👍', 'false'],
    ] as const) {
      const reaction = a.getByRole('button', { name: 'Reactions ' + emoji });
      await reaction.click();
      await expect(reaction).toHaveAttribute('aria-pressed', state);
    }
    await expect(a.getByRole('button', { name: 'Reactions 👏' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    stage('notifications');
    await go(other, 'notifications');
    const inbox = other.locator('oc-inbox');
    const viewer = await liveRequest('partner');
    const outsider = await liveRequest('outsider');
    try {
      const notices = (await (await viewer.get('/api/v1/notifications')).json()) as {
        id: string;
      }[];
      const entry = notices[0];
      if (!entry) throw Error('No notification for recipient');
      const route = '/api/v1/notifications/' + entry.id + '/target';
      expect((await viewer.get(route)).ok()).toBeTruthy();
      expect([403, 404]).toContain((await outsider.get(route)).status());
      expect(
        Number(await (await viewer.get('/api/v1/notifications/unread')).json()),
      ).toBeGreaterThan(0);
    } finally {
      await viewer.dispose();
      await outsider.dispose();
    }
    await button(inbox, 'Mark as read').first().click();
    await button(inbox, 'Mark all as read').click();
    await expect(button(inbox, 'Mark as read')).toHaveCount(0);
    await inbox.locator('summary').click();
    const name = inbox.getByLabel('Display name');
    if (await name.isVisible()) await name.fill('River');
    await inbox.getByRole('checkbox', { name: 'Special dates' }).uncheck();
    await button(inbox, 'Save').click();
    await expect(inbox).toContainText('Saved');
    await go(other, 'journey');
    await go(other, 'notifications');
    await inbox.locator('summary').click();
    await expect(inbox.getByRole('checkbox', { name: 'Special dates' })).not.toBeChecked();
    await liveLogout(other);
    await liveLogout(page);
    await expect(page.locator('oc-social')).toHaveCount(0);
  } finally {
    await other.close();
  }
});
test('Year, places, map, recovery center and locked time capsule', async ({ page }) => {
  test.setTimeout(150000);
  stage('discovery');
  const { memory, book } = await liveLogin(page, 'founder');
  const editor = await liveRequest('partner');
  try {
    const path = '/api/v1/memories/' + memory;
    const original = (await (await editor.get(path)).json()) as {
      version: number;
      content: Record<string, unknown>;
    };
    const { zone } = (await (await editor.get('/api/v1/account')).json()) as { zone: string };
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: zone }).format(new Date());
    const date = '2020' + today.slice(4);
    const edit = await editor.put(path + '?version=' + original.version, {
      data: { ...original.content, date, location: 'Siwa', latitude: 29.2, longitude: 25.5 },
    });
    expect(edit.ok()).toBeTruthy();
    const other = await editor.post('/api/v1/memories', {
      data: {
        ...original.content,
        title: 'Second entry',
        date,
        location: null,
        latitude: 29.2,
        longitude: 25.5,
      },
    });
    expect(other.ok()).toBeTruthy();
    const stale = await editor.put(path + '?version=' + original.version, {
      data: original.content,
    });
    expect(stale.status()).toBe(409);
  } finally {
    await editor.dispose();
  }
  await go(page, 'journey');
  const journey = page.locator('oc-journey-page');
  await expect(journey).toContainText('Year in review');
  await expect(journey.locator('a.sheet').filter({ hasText: 'Fixture' })).toBeVisible();
  await journey.locator('meter').first().locator('..').click();
  await expect(journey).toContainText('Fixture');
  for (const mode of ['Places', 'Map']) {
    await journey.getByRole('link', { name: mode, exact: true }).click();
    await expect(journey.locator('input[type=search]')).toBeVisible();
  }
  const pin = journey.locator('.atlas button').first();
  await expect(pin).toHaveAccessibleName(/Siwa/);
  await pin.click();
  await expect(journey.locator('a.sheet')).toHaveCount(2);
  await journey.locator('a.sheet').filter({ hasText: 'Second entry' }).click();
  await expect(page.getByTestId('memory-detail-title')).toContainText('Second entry');
  await page.getByTestId('memory-detail-back').click();
  await expect(journey.locator('a.sheet')).toHaveCount(2);
  await expect(journey.locator('a.sheet').filter({ hasText: 'Fixture' })).toBeVisible();
  await page.getByTestId('language').click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await go(page, 'memories/' + memory);
  await expect(page.getByTestId('memory-detail-title')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.getByTestId('language').click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  stage('recovery');
  await go(page, 'recovery');
  await expect(page.locator('oc-recovery')).toContainText('Recovery center');
  stage('capsule');
  await go(page, 'capsules/new');
  const capsule = page.locator('oc-capsules');
  await capsule.locator('[name=title]').fill('A future note');
  await capsule
    .locator('[name=opens]')
    .fill(new Date(Date.now() + 86400000 * 14).toISOString().slice(0, 16));
  await capsule.locator('[name=letter]').fill('Delayed text');
  await capsule.getByRole('checkbox', { name: 'Fixture', exact: true }).last().check();
  await capsule.locator('input[type=file]').setInputFiles({
    name: 'postcard.png',
    mimeType: 'image/png',
    buffer: solidPng(144, 104, [77, 120, 111]),
  });
  await expect(capsule.getByText('Saved', { exact: true })).toBeVisible({ timeout: 45000 });
  await button(capsule, 'Save').click();
  await expect(capsule).toContainText('Draft');
  await capsule.getByRole('link', { name: 'Edit', exact: true }).click();
  await expect(capsule.locator('[name=letter]')).toHaveValue('Delayed text');
  await capsule.locator('[name=title]').fill('Revised note');
  await button(capsule, 'Save').click();
  await expect(capsule).toContainText('Revised note');
  await button(capsule, 'Open').click();
  await button(capsule, 'Photo 1').click();
  await expect(capsule.locator('img')).toBeVisible();
  const draftPath = new URL(page.url()).pathname.slice('/app/'.length);
  await capsule.getByRole('link', { name: 'Book 1', exact: true }).click();
  await expect(page.locator('oc-linked-book')).toContainText('Chapter');
  await go(page, draftPath);
  await expect(capsule).toContainText('Revised note');
  page.once('dialog', (d) => d.accept());
  await button(capsule, 'Seal permanently').click();
  await expect(capsule).toContainText('Sealed');
  await expect(capsule).not.toContainText('Delayed text');
  const id = new URL(page.url()).pathname.split('/').pop();
  for (const role of ['partner', 'outsider'] as const) {
    const actor = await liveRequest(role);
    try {
      if (role === 'outsider')
        expect([403, 404]).toContain((await actor.get('/api/v1/books/' + book)).status());
      expect([403, 404, 409, 423]).toContain(
        (await actor.get('/api/v1/capsules/' + id + '/contents')).status(),
      );
    } finally {
      await actor.dispose();
    }
  }
  await liveLogout(page);
});

test('Mixed bulk result, partner rejection and unified recovery', async ({ page }) => {
  test.setTimeout(100000);
  stage('mixed');
  const { memory } = await liveLogin(page, 'founder');
  const actor = await liveRequest('partner');
  const api = '/api/v1/memories/';
  try {
    const source = await actor.get(api + memory);
    expect(source.ok()).toBeTruthy();
    const { version } = (await source.json()) as { version: number };
    const title = 'Recovery copy';
    const copy = await actor.post(api + memory + '/duplicate', {
      data: { version, operation: randomUUID(), title },
    });
    expect(copy.ok()).toBeTruthy();
    const duplicate = (await copy.json()) as { id: string; version: number };
    const start = await actor.post(api + 'bulk-operations', {
      data: {
        action: 'softDelete',
        operation: randomUUID(),
        items: [
          { id: memory, version: Number(version) + 1000 },
          { id: duplicate.id, version: duplicate.version },
        ],
      },
    });
    expect(start.ok()).toBeTruthy();
    const statusPath = api + 'bulk-operations/' + ((await start.json()) as { id: string }).id;
    await expect
      .poll(
        async () =>
          Number(((await (await actor.get(statusPath)).json()) as { processed: number }).processed),
        { timeout: 35000 },
      )
      .toBe(2);
    expect(
      Number(((await (await actor.get(statusPath)).json()) as { succeeded: number }).succeeded),
    ).toBe(1);
    expect((await actor.get(api + memory)).ok()).toBeTruthy();
    await go(page, 'recovery');
    const row = page.locator('oc-recovery article').filter({ hasText: title });
    page.once('dialog', (d) => d.accept());
    await button(row, 'Request early permanent deletion').click();
    await expect(row).toContainText('Awaiting partner approval');
    const deleted = '/api/v1/deleted';
    const records = (await (await actor.get(deleted + '?kind=memory')).json()) as {
      id: string;
      target: string;
      version: number;
    }[];
    const item = records.find((x) => x.target === duplicate.id);
    if (!item) throw new Error('Missing recovery record');
    expect(
      (await actor.post(deleted + '/' + item.id + '/reject?version=' + item.version)).ok(),
    ).toBeTruthy();
    await expect(row).toContainText('Recoverable', { timeout: 25000 });
    page.once('dialog', (d) => d.accept());
    await button(row, 'Restore').click();
    await expect(row).toHaveCount(0);
    expect((await actor.get(api + duplicate.id)).ok()).toBeTruthy();
    await liveLogout(page);
  } finally {
    await actor.dispose();
  }
});

test('Workspace reconnects after a dropped negotiation and retires on rapid navigation and logout', async ({
  page,
}) => {
  let attempts = 0;
  let completedFailures = 0;
  await page.route('**/api/v1/live/negotiate*', async (route) => {
    if (++attempts === 1) await route.abort('connectionreset');
    else await route.continue();
  });
  page.on('response', (res) => {
    if (new URL(res.url()).pathname.startsWith('/api/v1/') && res.status() >= 500)
      completedFailures++;
  });
  const connected = page.waitForResponse(
    (res) => new URL(res.url()).pathname === '/api/v1/live/negotiate' && res.ok(),
    { timeout: 30000 },
  );
  stage('reconnect');
  const { memory } = await liveLogin(page, 'founder');
  await go(page, 'home');
  await connected;
  expect(attempts).toBeGreaterThanOrEqual(2);
  for (const path of [
    'journey',
    'memories',
    'journey',
    'notifications',
    'memories/' + memory,
    'journey',
  ])
    await go(page, path);
  await liveLogout(page);
  await expect(page.locator('oc-journey-page article')).toHaveCount(0);
  expect(completedFailures).toBe(0);
});

const mediaFolder = process.env['OC_RESOURCE_FIXTURES'];
const sampleDir = process.env['OC_SAMPLE_DIR'];
if (mediaFolder && sampleDir) {
  test('Release workload with repeated uploads, video processing, audio playback and simultaneous PDF job', async ({
    page,
  }) => {
    const extended = process.env['OC_STABILITY'] === '1';
    test.setTimeout(extended ? 2100000 : 750000);
    // Separate the workload from the previous scenarios' one-minute rate window.
    stage('quiet');
    await new Promise((resolve) => setTimeout(resolve, 62_000));
    stage('dashboard');
    const { book, memory } = await liveLogin(page, 'founder');
    await go(page, 'home');
    await expect(page.getByTestId('dashboard-manage-categories')).toBeVisible();
    let actor = await liveRequest('partner');
    const duration = async <T>(name: string, work: () => Promise<T>) => {
      const start = Date.now();
      const result = await work();
      appendFileSync(join(sampleDir, 'requests.csv'), name + ',' + (Date.now() - start) + '\n');
      return result;
    };
    const upload = async (file: string, mime: string) => {
      const bytes = readFileSync(join(mediaFolder, file));
      const start = await actor.post('/api/v1/media/uploads', {
        data: [{ scope: 'shared', mime, size: bytes.length, voice: false }],
      });
      expect(start.ok()).toBeTruthy();
      const [receipt] = (await start.json()) as [{ id: string }];
      const path = '/api/v1/media/uploads/' + receipt.id;
      for (let offset = 0; offset < bytes.length; offset += 4194304) {
        const sent = await actor.put(path + '?offset=' + offset, {
          headers: { 'Content-Type': 'application/octet-stream' },
          data: bytes.subarray(offset, offset + 4194304),
        });
        expect(sent.ok()).toBeTruthy();
      }
      await expect
        .poll(async () => ((await (await actor.get(path)).json()) as { state: string }).state, {
          timeout: 120000,
          intervals: [500, 1000, 2000],
        })
        .toBe('ready');
      return receipt.id;
    };
    const pdf = async (target = book) => {
      const job = await actor.post('/api/v1/exports', {
        data: {
          kind: 'pdf',
          target,
          revision: 1,
          operation: randomUUID(),
          print: { size: 'A4', landscape: false, highQuality: target !== book },
        },
      });
      expect(job.ok()).toBeTruthy();
      const { id } = (await job.json()) as { id: string };
      await expect
        .poll(
          async () =>
            ((await (await actor.get('/api/v1/exports/' + id)).json()) as { state: string }).state,
          { timeout: 240000, intervals: [500, 1000, 2000] },
        )
        .toBe('ready');
      return id;
    };
    const cycle = async () => {
      for (const path of [
        'memories',
        'memories/' + memory,
        'journey',
        'notifications',
        'memories',
      ]) {
        if (new URL(page.url()).pathname === '/app/' + path) continue;
        await duration('navigate', async () => {
          await go(page, path);
          await expect(
            page
              .locator(
                path === 'memories'
                  ? 'oc-memories-list-page article'
                  : path === 'journey'
                    ? 'oc-journey-page meter'
                    : path === 'notifications'
                      ? 'oc-inbox h1'
                      : 'oc-social textarea',
              )
              .first(),
          ).toBeAttached();
          if (path === 'notifications')
            await expect(page.locator('oc-inbox article').first()).toBeVisible();
        });
        await page.waitForTimeout(650);
      }
    };
    try {
      stage('connected');
      await page.waitForTimeout(18000);
      stage('photos');
      const photos = await duration('photos', () =>
        Promise.all(['01', '02', '03'].map((f) => upload('print/' + f + '.jpg', 'image/jpeg'))),
      );
      stage('large');
      photos.push(await duration('large', () => upload('print/00.jpg', 'image/jpeg')));
      const album = await actor.post('/api/v1/books', {
        data: {
          operation: randomUUID(),
          design: {
            title: 'Fixture album',
            pages: Array.from({ length: 25 }, (_, index) => ({
              id: randomUUID(),
              width: 1000,
              height: 1000,
              elements: [
                {
                  id: randomUUID(),
                  kind: 'photo',
                  x: 50,
                  y: 100,
                  width: 900,
                  height: 675,
                  layer: 1,
                  media: photos[index % photos.length],
                },
              ],
            })),
          },
        },
      });
      expect(album.ok()).toBeTruthy();
      const albumId = ((await album.json()) as { id: string }).id;
      stage('audio');
      const track = await duration('audio', () => upload('track.wav', 'audio/wav'));
      const audio = await actor.get('/api/v1/media/' + track + '?playback=true', {
        headers: { Range: 'bytes=0-2047' },
      });
      expect(audio.status()).toBe(206);
      expect(audio.headers()['content-type']).toContain('audio/mpeg');
      stage('normal');
      await cycle();
      stage('pdf');
      await duration('pdf', pdf);
      stage('heavy');
      const [, heavy] = await Promise.all([
        duration('video', () => upload('workload.mp4', 'video/mp4')),
        duration('parallel-pdf', () => pdf(albumId)),
        cycle(),
      ]);
      stage('post-heavy');
      await page.waitForTimeout(11000);
      stage('download');
      const result = await actor.get('/api/v1/exports/' + heavy + '/download', { timeout: 180000 });
      expect(result.ok()).toBeTruthy();
      writeFileSync(join(sampleDir, 'album.pdf'), await result.body());
      await result.dispose();
      stage('repeat');
      for (const f of ['04', '05'])
        await Promise.all([
          duration('repeat', () => upload('print/' + f + '.jpg', 'image/jpeg')),
          cycle(),
        ]);
      if (!extended) {
        stage('rest');
        await new Promise((resolve) => setTimeout(resolve, 302000));
      }
      if (extended) {
        await actor.dispose();
        actor = await liveRequest('partner');
        for (let i = 1; i <= 5; i++) {
          stage('export-' + i);
          await duration('export', () => pdf(albumId));
        }
        stage('rest');
        await new Promise((resolve) => setTimeout(resolve, 302000));
        stage('distinct');
        await actor.dispose();
        actor = await liveRequest('partner');
        for (const file of ['06', '07', '08', '09', '10', '11'])
          photos.push(await upload('print/' + file + '.jpg', 'image/jpeg'));
        const larger = await actor.post('/api/v1/books', {
          data: {
            operation: randomUUID(),
            design: {
              title: 'Larger',
              pages: Array.from({ length: 40 }, (_, i) => ({
                id: randomUUID(),
                width: 1000,
                height: 1000,
                elements: [
                  {
                    id: randomUUID(),
                    kind: 'photo',
                    x: 50,
                    y: 100,
                    width: 900,
                    height: 675,
                    layer: 1,
                    media: photos[i % photos.length],
                  },
                ],
              })),
            },
          },
        });
        expect(larger.ok()).toBeTruthy();
        stage('larger');
        const largerId = ((await larger.json()) as { id: string }).id;
        await duration('larger', () => pdf(largerId));
      }
      await liveLogout(page);
    } finally {
      await actor.dispose();
    }
  });
}
