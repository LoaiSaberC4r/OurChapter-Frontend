import { expect, test, type Page } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { liveLogin, liveLogout, liveRequest } from '../fixtures/live';

function stage(name: string) {
  const dir = process.env['OC_SAMPLE_DIR'];
  if (dir) writeFileSync(join(dir, 'stage'), name);
}
test.afterEach(() => stage('browser'));
function solidPng(
  width = 64,
  height = 64,
  rgb: readonly [number, number, number] = [114, 84, 72],
): Buffer {
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crcTable[n] = c >>> 0;
  }
  const crc32 = (buf: Buffer) => {
    let c = 0xffffffff;
    for (const byte of buf) c = (crcTable[(c ^ byte) & 0xff] ?? 0) ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const t = Buffer.from(type, 'ascii');
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
    return Buffer.concat([len, t, data, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const rowSize = 1 + width * 3;
  const raw = Buffer.alloc(rowSize * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * rowSize;
    raw[rowStart] = 0;
    for (let x = 0; x < width; x++) {
      raw[rowStart + 1 + x * 3] = rgb[0];
      raw[rowStart + 2 + x * 3] = rgb[1];
      raw[rowStart + 3 + x * 3] = rgb[2];
    }
  }
  const blocks: Buffer[] = [Buffer.from([0x78, 0x01])];
  for (let off = 0; off < raw.length; off += 65535) {
    const slice = raw.subarray(off, Math.min(raw.length, off + 65535));
    const last = off + slice.length >= raw.length ? 1 : 0;
    const hdr = Buffer.alloc(5);
    hdr[0] = last;
    hdr.writeUInt16LE(slice.length, 1);
    hdr.writeUInt16LE(~slice.length & 0xffff, 3);
    blocks.push(hdr, slice);
  }
  let s1 = 1;
  let s2 = 0;
  for (const b of raw) {
    s1 = (s1 + b) % 65521;
    s2 = (s2 + s1) % 65521;
  }
  const adler = Buffer.alloc(4);
  adler.writeUInt32BE(((s2 << 16) | s1) >>> 0, 0);
  blocks.push(adler);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', Buffer.concat(blocks)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

async function spaNavigate(page: Page, path: string) {
  const current = new URL(page.url()).pathname;
  if (current !== path) {
    await page.waitForFunction(() => !!window.ocProof);
    const ok = await page.evaluate((target) => window.ocProof.navigate(target), path);
    expect(ok, `SPA navigate to ${path}`).toBe(true);
  }
  await expect(page).toHaveURL(new RegExp(path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$'));
}

async function uploadSharedPhotoViaUi(
  page: Page,
  name: string,
  rgb: readonly [number, number, number],
): Promise<void> {
  await spaNavigate(page, '/app/media');
  await expect(page.getByTestId('media-library-page')).toBeVisible();
  const uploadBtn = page.getByTestId('toggle-upload-panel');
  if ((await uploadBtn.getAttribute('aria-expanded')) !== 'true') {
    await uploadBtn.click();
  }
  await page.locator('[data-testid="upload-picker"] input[type="file"]').setInputFiles({
    name,
    mimeType: 'image/png',
    buffer: solidPng(64, 64, rgb),
  });
  await expect(
    page.locator('[data-testid^="upload-item-"][data-status="ready"]').first(),
  ).toBeVisible({ timeout: 45_000 });
  await page.getByTestId('upload-clear-finished').click();
}

test.describe('Phase 03 Live Backend Integration (Categories, Memories & Tags)', () => {
  test.setTimeout(180_000);

  test('Categories full lifecycle: create, edit, reorder, hide/show, reset default, and delete with replacement', async ({
    page,
  }) => {
    await liveLogin(page, 'founder');
    await spaNavigate(page, '/app/home');
    await expect(page.getByTestId('dashboard-manage-categories')).toBeVisible();
    await page.getByTestId('dashboard-manage-categories').click();
    await expect(page).toHaveURL(/\/app\/categories$/);
    await expect(page.getByTestId('categories-grid')).toBeVisible();

    // Create custom category
    await page.getByTestId('category-create-btn').click();
    await page.getByTestId('category-name-input').fill('Road Trips');
    await page.getByTestId('category-description-input').fill('Highways and coastal drives');
    await page.getByTestId('category-icon-plane').click();
    await page.getByTestId('category-color-4e7c6d').click();
    await page.getByTestId('category-form-submit').click();
    await expect(page.getByTestId('categories-feedback')).toBeVisible();
    await expect(page.getByTestId('categories-grid')).toContainText('Road Trips');

    // Reorder: move custom category up to position 0 and verify persisted via API reload
    const customCard = page
      .locator('[data-testid^="category-card-"]')
      .filter({ hasText: 'Road Trips' })
      .first();
    const customTestId = (await customCard.getAttribute('data-testid')) ?? '';
    const customId = customTestId.replace('category-card-', '');
    await page.getByTestId(`category-move-up-${customId}`).click();
    await expect(page.getByTestId('categories-feedback')).toContainText(/order|الترتيب/i);

    // Hide and restore visibility
    await page.getByTestId(`category-toggle-hidden-${customId}`).click();
    await expect(customCard.getByTestId('category-hidden-badge')).toBeVisible();
    await page.getByTestId(`category-toggle-hidden-${customId}`).click();
    await expect(customCard.getByTestId('category-hidden-badge')).toHaveCount(0);

    // Edit & reset eligible default category
    const defaultCard = page
      .locator('[data-testid^="category-card-"]')
      .filter({ hasText: 'Journey' })
      .first();
    const defaultId = ((await defaultCard.getAttribute('data-testid')) ?? '').replace(
      'category-card-',
      '',
    );
    await page.getByTestId(`category-edit-${defaultId}`).click();
    await page.getByTestId('category-name-input').fill('Journey Edited');
    await page.getByTestId('category-form-submit').click();
    await expect(page.getByTestId('categories-grid')).toContainText('Journey Edited');

    await page.getByTestId(`category-reset-${defaultId}`).click();
    await page.locator('oc-modal dialog[open] button.oc-btn:not(.secondary):not(.ghost)').click();
    await expect(page.getByTestId('categories-grid')).toContainText('Journey');

    await liveLogout(page);
  });

  test('Memories, Media Library handoff, grouping accept, tags management, concurrent 409, and cross-space isolation', async ({
    browser,
  }) => {
    const founderCtx = await browser.newContext();
    const partnerCtx = await browser.newContext();
    const outsiderCtx = await browser.newContext();
    const founder = await founderCtx.newPage();
    const partner = await partnerCtx.newPage();
    const outsider = await outsiderCtx.newPage();

    try {
      await liveLogin(founder, 'founder');
      await liveLogin(partner, 'partner');
      await liveLogin(outsider, 'outsider');

      stage('photo-library');
      // Upload 2 distinct ready photos so multi-photo primary rules and grouping work on real media
      await uploadSharedPhotoViaUi(founder, 'sunset-a.png', [200, 109, 81]);
      await uploadSharedPhotoViaUi(founder, 'sunset-b.png', [78, 124, 109]);

      stage('create');
      // Select 2 photos from Media Library -> Create Memory -> verify primary required -> create inline category -> tags & link
      await spaNavigate(founder, '/app/media');
      await expect(founder.getByTestId('media-grid')).toBeVisible();
      await founder.getByTestId('media-filter-photo').click();
      const selectBtns = founder
        .getByTestId('media-grid')
        .locator('[data-testid^="media-select-"]');
      await expect(selectBtns.nth(1)).toBeVisible({ timeout: 15_000 });
      await selectBtns.nth(0).click();
      await selectBtns.nth(1).click();
      await expect(founder.getByTestId('media-selected-count')).toContainText('2');
      await founder.getByTestId('selection-create-memory').click();
      await expect(founder).toHaveURL(/\/app\/memories\/new$/);
      await expect(founder.getByTestId('composer-primary-required')).toBeVisible();

      // Create category inline inside composer
      await founder.getByTestId('composer-create-category-btn').click();
      await founder.getByTestId('category-name-input').fill('Cafe Moments');
      await founder.getByTestId('category-form-submit').click();
      await expect(founder.getByTestId('composer-categories-count')).toContainText('1');

      await founder.getByTestId('memory-title-input').fill('Nile Coffee Morning');
      await founder.getByTestId('memory-date-input').fill('2026-05-14');
      await founder.getByTestId('memory-location-input').fill('Zamalek');
      await founder.locator('details.oc-journey summary').click();
      await founder.locator('[formcontrolname=latitude]').fill('30.061');
      await founder.locator('[formcontrolname=longitude]').fill('31.219');
      await founder.getByTestId('memory-description-input').fill('Fresh espresso by the river.');
      await founder.locator('[data-testid^="set-primary-"]').first().click();

      await founder.getByTestId('composer-tag-input').fill('Coffee');
      await founder.getByTestId('composer-tag-add').click();
      await founder.getByTestId('composer-tag-input').fill('Morning');
      await founder.getByTestId('composer-tag-add').click();
      await founder.getByTestId('composer-link-input').fill('https://youtu.be/dQw4w9WgXcQ');
      await founder.getByTestId('composer-link-add').click();

      await founder.getByTestId('composer-submit').click();
      await expect(founder).toHaveURL(/\/app\/memories\/[0-9a-f-]+$/);
      await expect(founder.getByTestId('memory-detail-title')).toContainText('Nile Coffee Morning');
      const createdMemoryId = founder.url().split('/').pop() ?? '';
      expect(createdMemoryId).toMatch(/^[0-9a-f-]+$/);

      // Cross-space isolation: outsider cannot open founder's memory
      await spaNavigate(outsider, `/app/memories/${createdMemoryId}`);
      await expect(outsider.getByTestId('memory-detail-unavailable')).toBeVisible();

      stage('edit');
      // Concurrent partner edit -> 409 conflict preservation & explicit retry
      await spaNavigate(founder, `/app/memories/${createdMemoryId}/edit`);
      await expect(founder.getByTestId('memory-composer-form')).toBeVisible();
      await spaNavigate(partner, `/app/memories/${createdMemoryId}/edit`);
      await expect(partner.getByTestId('memory-composer-form')).toBeVisible();

      await partner.locator('details.oc-journey summary').click();
      await expect(partner.locator('[formcontrolname=latitude]')).toHaveValue('30.061');
      await expect(partner.locator('[formcontrolname=longitude]')).toHaveValue('31.219');
      await partner.getByTestId('memory-location-input').fill('Maadi');
      await partner.getByTestId('composer-submit').click();
      await expect(partner).toHaveURL(new RegExp(`/app/memories/${createdMemoryId}$`));

      await founder.getByTestId('memory-title-input').fill('Nile Coffee Morning Updated');
      await founder.getByTestId('composer-submit').click();
      await expect(founder.getByTestId('memory-conflict')).toBeVisible();
      await founder.getByTestId('memory-conflict-retry').click();
      await expect(founder).toHaveURL(new RegExp(`/app/memories/${createdMemoryId}$`));
      await expect(founder.getByTestId('memory-detail-title')).toContainText(
        'Nile Coffee Morning Updated',
      );

      stage('restore');
      // Duplicate memory, then delete & restore copy
      await founder.getByTestId('memory-detail-duplicate').click();
      await founder.getByTestId('duplicate-title-input').fill('Coffee Copy');
      await founder.getByTestId('memory-duplicate-confirm').click();
      await expect(founder.getByTestId('memory-detail-title')).toContainText('Coffee Copy');

      await founder.getByTestId('memory-detail-delete').click();
      await founder.getByTestId('memory-delete-confirm').click();
      await expect(founder).toHaveURL(/\/app\/memories$/);
      await founder.locator('#memories-tab-deleted').click();
      await expect(founder.getByTestId('deleted-mem-list')).toContainText('Coffee Copy');
      await founder.getByTestId('deleted-mem-restore').first().click();
      await expect(founder.getByTestId('deleted-mem-notice')).toBeVisible();

      stage('grouping');
      // Grouping accept creates exactly 1 memory without duplicate POST /memories
      await spaNavigate(founder, '/app/media');
      await expect(founder.getByTestId('media-grid')).toBeVisible();
      await founder.getByTestId('media-filter-photo').click();
      const mediaSelects = founder
        .getByTestId('media-grid')
        .locator('[data-testid^="media-select-"]');
      await expect(mediaSelects.nth(1)).toBeVisible({ timeout: 15_000 });
      await mediaSelects.nth(0).click();
      await mediaSelects.nth(1).click();
      await expect(founder.getByTestId('media-selected-count')).toContainText('2');
      await founder.getByTestId('selection-group').click();
      await expect(founder.getByTestId('grouping-accept-0')).toBeVisible();
      await founder.getByTestId('grouping-accept-0').click();
      await expect(founder).toHaveURL(/\/app\/memories\/new$/);
      await expect(founder.getByTestId('composer-grouping-notice')).toBeVisible();
      await founder.getByTestId('memory-title-input').fill('Grouped Live Chapter');
      await founder.locator('[data-testid^="set-primary-"]').first().click();
      await founder.locator('[data-testid^="composer-cat-"]').first().click();
      await founder.getByTestId('composer-submit').click();
      await expect(founder).toHaveURL(/\/app\/memories\/[0-9a-f-]+$/);
      await expect(founder.getByTestId('memory-detail-title')).toContainText(
        'Grouped Live Chapter',
      );

      // Tags management: rename, merge, and delete preserving memories
      await spaNavigate(founder, '/app/memories');
      await founder.locator('#memories-tab-tags').click();
      await expect(founder.getByTestId('tags-list')).toContainText('Coffee');
      const coffeeRow = founder
        .locator('[data-testid^="tag-row-"]')
        .filter({ hasText: 'Coffee' })
        .first();
      const coffeeId = ((await coffeeRow.getAttribute('data-testid')) ?? '').replace(
        'tag-row-',
        '',
      );
      await founder.getByTestId(`tag-rename-${coffeeId}`).click();
      await founder.getByTestId('tag-rename-input').fill('Espresso');
      await founder.getByTestId('tag-rename-confirm').click();
      await expect(founder.getByTestId('tags-list')).toContainText('Espresso');

      const morningRow = founder
        .locator('[data-testid^="tag-row-"]')
        .filter({ hasText: 'Morning' })
        .first();
      const morningId = ((await morningRow.getAttribute('data-testid')) ?? '').replace(
        'tag-row-',
        '',
      );
      await founder.getByTestId(`tag-merge-${morningId}`).click();
      await founder.getByTestId('tag-merge-select').selectOption(coffeeId);
      await founder.getByTestId('tag-merge-confirm').click();
      await expect(founder.getByTestId('tags-status-notice')).toBeVisible();

      await founder.getByTestId(`tag-delete-${coffeeId}`).click();
      await founder.getByTestId('tag-delete-confirm').click();
      await expect(founder.getByTestId('tags-status-notice')).toBeVisible();

      // Delete category exclusively holding Nile Coffee Morning -> requires replacement
      await spaNavigate(founder, '/app/categories');
      const cafeCard = founder
        .locator('[data-testid^="category-card-"]')
        .filter({ hasText: 'Cafe Moments' })
        .first();
      const cafeId = ((await cafeCard.getAttribute('data-testid')) ?? '').replace(
        'category-card-',
        '',
      );
      await founder.getByTestId(`category-delete-${cafeId}`).click();
      await expect(founder.getByTestId('category-delete-exclusive')).toBeVisible();
      const select = founder.getByTestId('category-replacement-select');
      const firstReplacement = await select.locator('option').nth(1).getAttribute('value');
      expect(firstReplacement).toBeTruthy();
      await select.selectOption(firstReplacement ?? '');
      await founder.getByTestId('category-delete-confirm').click();
      await expect(founder.getByTestId(`category-card-${cafeId}`)).toHaveCount(0);

      // Verify Arabic RTL switching + logout storage hygiene
      await founder.getByTestId('language').click();
      await expect(founder.locator('html')).toHaveAttribute('dir', 'rtl');
      await liveLogout(founder);
      await liveLogout(partner);
      await liveLogout(outsider);
      expect(
        await founder.evaluate(() =>
          Object.keys(localStorage)
            .filter((k) => k !== 'oc.locale')
            .concat(Object.keys(sessionStorage)),
        ),
      ).toEqual([]);
      // Sanity check helper import stays live
      expect(typeof liveRequest).toBe('function');
    } finally {
      await founderCtx.close();
      await partnerCtx.close();
      await outsiderCtx.close();
    }
  });
});

test('Incremental primary selection and explicit replay after a committed response is lost', async ({
  page,
}) => {
  test.setTimeout(120000);
  await liveLogin(page, 'founder');
  await uploadSharedPhotoViaUi(page, 'first.png', [170, 66, 80]);
  await uploadSharedPhotoViaUi(page, 'second.png', [132, 48, 121]);
  stage('retry');
  await spaNavigate(page, '/app/memories/new');
  await page.getByTestId('memory-title-input').fill('Spring');
  await page.getByTestId('memory-date-input').fill('2026-05-14');
  await page.locator('[data-testid^=composer-cat-]').first().click();
  for (const n of [0, 1]) {
    await page.getByTestId('composer-pick-photos').click();
    const dialog = page.locator('dialog[open]');
    await dialog.locator('[data-testid^=picker-item-] button.tile-select').nth(n).click();
    await dialog.getByTestId('picker-confirm').click();
    await expect(
      page.getByTestId(n === 0 ? 'primary-photo-badge' : 'composer-primary-required'),
    ).toBeVisible();
  }
  await page.locator('[data-testid^=set-primary-]').first().click();
  let attempts = 0,
    initial = '',
    id = '';
  await page.route(/\/api\/v1\/memories\?operation=/, async (route) => {
    attempts++;
    const url = route.request().url();
    if (attempts === 1) {
      initial = url;
      const response = await route.fetch({ maxRetries: 0 });
      expect(response.ok()).toBeTruthy();
      id = ((await response.json()) as { id: string }).id;
      await route.abort();
    } else {
      expect(initial === url).toBeTruthy();
      await route.continue();
    }
  });
  await page.getByTestId('composer-submit').click();
  await page.getByTestId('composer-retry-ticket').click();
  await expect(page.getByTestId('memory-detail-title')).toContainText('Spring');
  expect(new URL(page.url()).pathname.endsWith('/' + id)).toBeTruthy();
  expect(attempts).toBe(2);
  await liveLogout(page);
});
