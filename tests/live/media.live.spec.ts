import { createConnection } from 'node:net';
import { expect, test, type Page } from '@playwright/test';
import { liveLogin, liveLogout, liveRequest } from '../fixtures/live';

async function waitForScannerReady(port = 13311, timeoutMs = 90_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const ok = await new Promise<boolean>((resolve) => {
      const sock = createConnection({ host: '127.0.0.1', port });
      sock.once('connect', () => {
        sock.destroy();
        resolve(true);
      });
      sock.once('error', () => {
        sock.destroy();
        resolve(false);
      });
    });
    if (ok) return;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`ClamAV scanner did not become ready on 127.0.0.1:${port}`);
}

function solidPng(width = 80, height = 80, rgb: readonly [number, number, number] = [114, 84, 72]): Buffer {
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

function toneWav(durationSec = 1, sampleRate = 16_000): Buffer {
  const sampleCount = Math.floor(durationSec * sampleRate);
  const dataSize = sampleCount * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < sampleCount; i++) {
    const s = Math.round(Math.sin((2 * Math.PI * 440 * i) / sampleRate) * 6000);
    buf.writeInt16LE(s, 44 + i * 2);
  }
  return buf;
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

test.describe('Phase 02 Real Backend Media Library Acceptance', () => {
  test('full media library lifecycle: real ClamAV/FFmpeg uploads, duplicate reuse, viewer/playback, server search/filter/sort, details/grouping, picker in space settings, dependency deletion, recovery/partner approval, cross-tenant denial, and Arabic RTL', async ({
    browser,
  }) => {
    test.setTimeout(180_000);
    test.skip(
      process.env['OC_MEDIA_WORKER_READY'] !== '1',
      'Set OC_MEDIA_WORKER_READY=1 with ClamAV and FFmpeg to exercise real media processing.',
    );
    await waitForScannerReady();

    const seededMediaId = process.env['OC_MEDIA'] ?? '';
    expect(seededMediaId.length).toBeGreaterThan(0);

    const ctxFounder = await browser.newContext();
    const ctxPartner = await browser.newContext();
    const pageFounder = await ctxFounder.newPage();
    const pagePartner = await ctxPartner.newPage();

    try {
      await liveLogin(pageFounder, 'founder');
      await liveLogin(pagePartner, 'partner');

      // 1. Navigate to /app/media and verify seeded shared photo renders
      await spaNavigate(pageFounder, '/app/media');
      await expect(pageFounder.getByTestId(`media-card-${seededMediaId}`)).toBeVisible({
        timeout: 15_000,
      });

      // 2. Multi-file upload: real PNG + real WAV audio + real TXT attachment
      const freshPng = solidPng(96, 96, [90, 118, 98]);
      const freshWav = toneWav(1);
      const freshTxt = Buffer.from('OurChapter Phase 02 live integration attachment.', 'utf8');

      await pageFounder.getByTestId('toggle-upload-panel').click();
      await pageFounder.locator('[data-testid="upload-picker"] input[type="file"]').setInputFiles([
        { name: 'live-20260405.png', mimeType: 'image/png', buffer: freshPng },
        { name: 'live-clip.wav', mimeType: 'audio/wav', buffer: freshWav },
        { name: 'live-note.txt', mimeType: 'text/plain', buffer: freshTxt },
      ]);

      // Wait for all 3 real ClamAV + FFmpeg worker jobs to finish and appear in the library (1 seeded + 3 uploaded = 4)
      await expect(pageFounder.getByTestId('media-grid').locator('.media-card')).toHaveCount(4, {
        timeout: 60_000,
      });

      // 3. Re-upload identical PNG -> backend detects duplicateOf -> reuse existing opens viewer
      await pageFounder.locator('[data-testid="upload-picker"] input[type="file"]').setInputFiles([
        { name: 'live-copy.png', mimeType: 'image/png', buffer: freshPng },
      ]);
      await expect(pageFounder.getByTestId('upload-duplicate-notice')).toBeVisible({
        timeout: 45_000,
      });
      await pageFounder.getByTestId('upload-reuse-existing').click();
      await expect(pageFounder.getByTestId('viewer-photo')).toBeVisible();
      await pageFounder.keyboard.press('Escape');
      await pageFounder.getByTestId('toggle-upload-panel').click();

      // 4. Server-side search, media type filter, and sorting against real SQL Express
      await pageFounder.getByTestId('media-search-input').fill('text/plain');
      await pageFounder.getByTestId('media-search-submit').click();
      await expect(pageFounder.getByTestId('media-grid').locator('.media-card')).toHaveCount(1);
      await pageFounder.getByTestId('media-reset-filters').click();
      await expect(pageFounder.getByTestId('media-grid').locator('.media-card')).toHaveCount(4);

      await pageFounder.getByTestId('media-sort').selectOption('size-desc');
      await expect(pageFounder.getByTestId('media-grid').locator('.media-card')).toHaveCount(4);

      await pageFounder.getByTestId('media-filter-attachment').click();
      await expect(pageFounder.getByTestId('media-grid').locator('.media-card')).toHaveCount(1);

      // View text attachment safely + test original download
      await pageFounder.getByTestId('media-grid').locator('.thumb-trigger').first().click();
      await expect(pageFounder.getByTestId('viewer-text-preview')).toContainText(
        'OurChapter Phase 02 live integration attachment.',
      );
      const downloadPromise = pageFounder.waitForEvent('download');
      await pageFounder.getByTestId('viewer-download').click();
      const download = await downloadPromise;
      expect(download.suggestedFilename()).toMatch(/\.txt$/);
      await pageFounder.keyboard.press('Escape');

      // Filter to Audio -> open real FFmpeg MP3 playback derivative in viewer
      await pageFounder.getByTestId('media-filter-audio').click();
      await expect(pageFounder.getByTestId('media-grid').locator('.media-card')).toHaveCount(1);
      await pageFounder.getByTestId('media-grid').locator('.thumb-trigger').first().click();
      await expect(pageFounder.getByTestId('viewer-audio')).toBeVisible({ timeout: 20_000 });
      await pageFounder.keyboard.press('Escape');

      // Filter to Photos -> verify Details, Quality/DPI, and Grouping Preview
      await pageFounder.getByTestId('media-filter-photo').click();
      await expect(pageFounder.getByTestId('media-grid').locator('.media-card')).toHaveCount(2);
      const uploadedPhotoCard = pageFounder
        .getByTestId('media-grid')
        .locator(`.media-card:not([data-testid="media-card-${seededMediaId}"])`)
        .first();
      const uploadedPhotoTestId = (await uploadedPhotoCard.getAttribute('data-testid')) ?? '';
      const uploadedPhotoId = uploadedPhotoTestId.replace('media-card-', '');
      expect(uploadedPhotoId.length).toBeGreaterThan(0);

      await pageFounder.getByTestId(`media-select-${uploadedPhotoId}`).click();
      await pageFounder.getByTestId('selection-details').click();
      await expect(pageFounder.getByTestId('details-quality')).toBeVisible();
      await pageFounder.getByTestId('details-calc-dpi').click();
      await expect(pageFounder.getByTestId('details-dpi')).toBeVisible();
      await pageFounder.keyboard.press('Escape');

      await pageFounder.getByTestId(`media-select-${seededMediaId}`).click();
      await pageFounder.getByTestId('selection-group').click();
      await expect(pageFounder.getByTestId('grouping-results')).toBeVisible();
      await pageFounder.keyboard.press('Escape');
      await pageFounder.getByTestId('media-clear-selection').click();

      // 5. Media Picker in Couple Space settings selects existing photo without uploading
      await spaNavigate(pageFounder, '/app/settings/space');
      await pageFounder.getByTestId('space-photo-library-btn').click();
      await expect(pageFounder.getByTestId(`picker-item-${uploadedPhotoId}`)).toBeVisible();
      await pageFounder
        .getByTestId(`picker-item-${uploadedPhotoId}`)
        .locator('.tile-select')
        .click();
      await pageFounder.getByTestId('picker-confirm').click();
      await expect(pageFounder.getByTestId('space-photo-picked-notice')).toBeVisible();
      const versionBefore = (await pageFounder.getByTestId('space-version').innerText()).trim();
      await pageFounder.getByTestId('space-save').click();
      await expect(pageFounder.getByTestId('space-photo-picked-notice')).toHaveCount(0, {
        timeout: 15_000,
      });
      await expect(pageFounder.getByTestId('space-version')).not.toHaveText(versionBefore, {
        timeout: 15_000,
      });

      // 6. Dependency-aware deletion: seeded photo is referenced by seeded Memory -> blocked!
      await spaNavigate(pageFounder, '/app/media');
      await pageFounder.getByTestId(`media-select-${seededMediaId}`).click();
      await pageFounder.getByTestId('selection-delete').click();
      await expect(pageFounder.getByTestId('delete-blocked-notice')).toBeVisible();
      await expect(pageFounder.getByTestId('delete-confirm')).toBeDisabled();
      await pageFounder.keyboard.press('Escape');
      await pageFounder.getByTestId('media-clear-selection').click();

      // Delete standalone attachment -> Recently Deleted -> Restore -> Delete again -> Founder requests permanent -> Partner approves
      await pageFounder.getByTestId('media-filter-attachment').click();
      const attCard = pageFounder.getByTestId('media-grid').locator('.media-card').first();
      const attId = ((await attCard.getAttribute('data-testid')) ?? '').replace('media-card-', '');
      await pageFounder.getByTestId(`media-select-${attId}`).click();
      await pageFounder.getByTestId('selection-delete').click();
      await expect(pageFounder.getByTestId('delete-confirm')).toBeEnabled();
      await pageFounder.getByTestId('delete-confirm').click();
      await expect(pageFounder.getByTestId(`media-card-${attId}`)).toHaveCount(0);

      await pageFounder.getByRole('tab').nth(1).click();
      await expect(pageFounder.getByTestId('deleted-list').locator('li')).toHaveCount(1);
      await pageFounder.getByTestId('deleted-restore').click();
      await expect(pageFounder.getByTestId('deleted-empty')).toBeVisible();

      // Soft-delete again -> Founder requests permanent deletion -> Partner approves
      await pageFounder.getByRole('tab').nth(0).click();
      await expect(pageFounder.getByTestId(`media-card-${attId}`)).toBeVisible();
      await pageFounder.getByTestId(`media-select-${attId}`).click();
      await pageFounder.getByTestId('selection-delete').click();
      await pageFounder.getByTestId('delete-confirm').click();

      await pageFounder.getByRole('tab').nth(1).click();
      await pageFounder.getByTestId('deleted-request-permanent').click();
      await pageFounder.locator('dialog[open] button.danger').click();
      await expect(pageFounder.getByTestId('deleted-waiting-partner')).toBeVisible();

      await spaNavigate(pagePartner, '/app/media');
      await pagePartner.getByRole('tab').nth(1).click();
      await expect(pagePartner.getByTestId('deleted-approve-permanent')).toBeVisible();
      await pagePartner.getByTestId('deleted-approve-permanent').click();
      await pagePartner.locator('dialog[open] button.danger').click();
      await expect(pagePartner.getByTestId('deleted-status-notice')).toBeVisible();

      // 7. Cross-tenant outsider denial against real backend API
      const outsiderApi = await liveRequest('outsider');
      try {
        const listRes = await outsiderApi.get('/api/v1/media?scope=shared');
        expect(listRes.ok()).toBe(true);
        const outsiderItems = (await listRes.json()) as { id: string }[];
        expect(outsiderItems.some((item) => item.id === uploadedPhotoId)).toBe(false);

        for (const path of [
          `/api/v1/media/${uploadedPhotoId}?preview=true`,
          `/api/v1/media/${uploadedPhotoId}/metadata`,
          `/api/v1/media/${uploadedPhotoId}/dependencies`,
        ]) {
          const denied = await outsiderApi.get(path);
          expect([403, 404]).toContain(denied.status());
        }
      } finally {
        await outsiderApi.dispose();
      }

      // 8. Live Arabic RTL switch on /app/media
      await pagePartner.getByRole('tab').nth(0).click();
      await pagePartner.getByTestId('language').click();
      await expect(pagePartner.locator('html')).toHaveAttribute('dir', 'rtl');
      await expect(pagePartner.locator('html')).toHaveAttribute('lang', 'ar');
      await expect(pagePartner.getByTestId('media-grid')).toBeVisible();

      await liveLogout(pageFounder);
      await liveLogout(pagePartner);
    } finally {
      await ctxFounder.close();
      await ctxPartner.close();
    }
  });
});
