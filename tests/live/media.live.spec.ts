import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { liveLogin, liveLogout, liveRequest } from '../fixtures/live';

function solidPng(
  width = 80,
  height = 80,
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

// Generates a real synthetic H.264+AAC MP4 (> 700 KB across multiple keyframes) using local FFmpeg.
function syntheticVideoMp4(): Buffer {
  const dir = mkdtempSync(join(tmpdir(), 'oc-live-vid-'));
  try {
    const out = join(dir, 'sample.mp4');
    const ffmpeg = process.env['OC_FFMPEG'] || 'ffmpeg';
    execFileSync(
      ffmpeg,
      [
        '-y',
        '-v',
        'error',
        '-f',
        'lavfi',
        '-i',
        'testsrc2=duration=8:size=480x360:rate=24',
        '-f',
        'lavfi',
        '-i',
        'sine=frequency=440:duration=8',
        '-c:v',
        'libx264',
        '-b:v',
        '900k',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-movflags',
        '+faststart',
        out,
      ],
      { stdio: 'pipe', timeout: 30_000 },
    );
    return readFileSync(out);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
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
  test('full media library lifecycle: real embedded FFmpeg photo/audio/video/attachment uploads, progressive MSE video streaming + seek, invalid file rejection, duplicate reuse, server search/filter/date/sort, details/grouping, picker in space settings, dependency deletion, recovery/partner approval, cross-tenant denial, and Arabic RTL', async ({
    browser,
  }) => {
    test.setTimeout(240_000);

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

      // 2. Invalid file rejection (spoofed PNG header) + valid multi-file upload (PNG + WAV + TXT + real MP4 video)
      const freshPng = solidPng(96, 96, [90, 118, 98]);
      const freshWav = toneWav(1);
      const freshTxt = Buffer.from('OurChapter Phase 02 live integration attachment.', 'utf8');
      const freshMp4 = syntheticVideoMp4();
      expect(freshMp4.byteLength).toBeGreaterThan(524_288);

      await pageFounder.getByTestId('toggle-upload-panel').click();

      // Reject spoofed/corrupt PNG immediately
      await pageFounder.locator('[data-testid="upload-picker"] input[type="file"]').setInputFiles([
        {
          name: 'spoofed.png',
          mimeType: 'image/png',
          buffer: Buffer.from('not-a-real-png-header-bytes', 'utf8'),
        },
      ]);
      await expect(pageFounder.getByTestId('upload-item-error').first()).toBeVisible();

      // Upload 4 valid real media assets (photo, audio, attachment, video)
      await pageFounder.locator('[data-testid="upload-picker"] input[type="file"]').setInputFiles([
        { name: 'live-20260405.png', mimeType: 'image/png', buffer: freshPng },
        { name: 'live-clip.wav', mimeType: 'audio/wav', buffer: freshWav },
        { name: 'live-note.txt', mimeType: 'text/plain', buffer: freshTxt },
        { name: 'live-clip.mp4', mimeType: 'video/mp4', buffer: freshMp4 },
      ]);

      // Wait for all 4 embedded FFmpeg worker jobs to finish and appear in the library (1 seeded + 4 uploaded = 5)
      await expect(pageFounder.getByTestId('media-grid').locator('.media-card')).toHaveCount(5, {
        timeout: 90_000,
      });

      // 3. Re-upload identical PNG -> backend detects duplicateOf -> reuse existing opens viewer
      await pageFounder
        .locator('[data-testid="upload-picker"] input[type="file"]')
        .setInputFiles([{ name: 'live-copy.png', mimeType: 'image/png', buffer: freshPng }]);
      await expect(pageFounder.getByTestId('upload-duplicate-notice')).toBeVisible({
        timeout: 45_000,
      });
      await pageFounder.getByTestId('upload-reuse-existing').click();
      await expect(pageFounder.getByTestId('viewer-photo')).toBeVisible();
      await pageFounder.keyboard.press('Escape');
      await pageFounder.getByTestId('toggle-upload-panel').click();

      // 4. Real video playback: verify progressive MSE streaming with bounded Range requests, seek, and original download
      await pageFounder.getByTestId('media-filter-video').click();
      await expect(pageFounder.getByTestId('media-grid').locator('.media-card')).toHaveCount(1);
      const playbackRanges: string[] = [];
      const playbackStatuses: number[] = [];
      const trackPlayback = (res: import('@playwright/test').Response) => {
        if (res.url().includes('/api/v1/media/') && res.url().includes('playback=true')) {
          const rangeHdr = res.request().headers()['range'];
          if (rangeHdr) playbackRanges.push(rangeHdr);
          playbackStatuses.push(res.status());
        }
      };
      pageFounder.on('response', trackPlayback);
      try {
        await pageFounder.getByTestId('media-grid').locator('.thumb-trigger').first().click();
        await expect(pageFounder.getByTestId('viewer-video')).toBeVisible({ timeout: 25_000 });
        await expect(pageFounder.locator('.video-container')).toHaveAttribute(
          'data-stream-mode',
          'mse',
          { timeout: 15_000 },
        );
        // Verify playback uses HTTP 206 bounded Range requests without buffering full video up front
        expect(playbackStatuses).toContain(206);
        expect(playbackRanges.some((r) => r.startsWith('bytes=0-'))).toBe(true);
        // Verify video can play and seek cleanly
        await pageFounder.getByTestId('viewer-play-toggle').click();
        await expect
          .poll(
            () =>
              pageFounder
                .getByTestId('viewer-video')
                .evaluate((el: HTMLVideoElement) => el.readyState),
            { timeout: 15_000 },
          )
          .toBeGreaterThanOrEqual(2);
        await pageFounder.getByTestId('viewer-video').evaluate((el: HTMLVideoElement) => {
          el.currentTime = 4;
        });
        await expect
          .poll(
            () =>
              pageFounder
                .getByTestId('viewer-video')
                .evaluate((el: HTMLVideoElement) => el.currentTime),
            { timeout: 10_000 },
          )
          .toBeGreaterThanOrEqual(3.5);
        // Verify original video download works
        const videoDlPromise = pageFounder.waitForEvent('download');
        await pageFounder.getByTestId('viewer-download').click();
        const videoDl = await videoDlPromise;
        expect(videoDl.suggestedFilename()).toMatch(/\.mp4$/);
        await pageFounder.keyboard.press('Escape');
      } finally {
        pageFounder.off('response', trackPlayback);
      }

      // 5. Server-side search, DateOnly.MaxValue boundary, media type filter, and sorting against real SQL Express
      await pageFounder.getByTestId('media-reset-filters').click();
      await expect(pageFounder.getByTestId('media-grid').locator('.media-card')).toHaveCount(5);

      await pageFounder.getByTestId('media-search-input').fill('text/plain');
      await pageFounder.getByTestId('media-search-submit').click();
      await expect(pageFounder.getByTestId('media-grid').locator('.media-card')).toHaveCount(1);
      await pageFounder.getByTestId('media-reset-filters').click();
      await expect(pageFounder.getByTestId('media-grid').locator('.media-card')).toHaveCount(5);

      await pageFounder.getByTestId('media-sort').selectOption('size-desc');
      await expect(pageFounder.getByTestId('media-grid').locator('.media-card')).toHaveCount(5);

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

      // 6. Media Picker in Couple Space settings selects existing photo without uploading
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

      // 7. Dependency-aware deletion: seeded photo is referenced by seeded Memory -> blocked!
      await spaNavigate(pageFounder, '/app/media');
      await pageFounder.getByTestId(`media-select-${seededMediaId}`).click();
      await pageFounder.getByTestId('selection-delete').click();
      await expect(pageFounder.getByTestId('delete-blocked-notice')).toBeVisible();
      await expect(pageFounder.getByTestId('delete-confirm')).toBeDisabled();
      await pageFounder.keyboard.press('Escape');
      await pageFounder.getByTestId('media-clear-selection').click();

      // Delete standalone attachment -> Recently Deleted -> Restore -> Delete again -> Founder requests permanent -> Partner approves
      await pageFounder.getByTestId('media-filter-attachment').click();
      await expect(pageFounder.getByTestId('media-grid').locator('.media-card')).toHaveCount(1);
      const attCard = pageFounder.getByTestId('media-grid').locator('.media-card').first();
      const attId = ((await attCard.getAttribute('data-testid')) ?? '').replace('media-card-', '');
      expect(attId.length).toBeGreaterThan(0);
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

      // 8. Cross-tenant outsider denial against real backend API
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

      // 9. Live Arabic RTL switch on /app/media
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

  test('interrupted multi-chunk upload survives page refresh and resumes after reselecting matching file', async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    const chunkSize = 4_194_304;
    const payload = Buffer.alloc(chunkSize + 64, 66); // 'B' x (4 MiB + 64 bytes)
    let holdSecondChunk = true;
    let notifyHeld: () => void = () => undefined;
    const secondChunkHeld = new Promise<void>((resolve) => {
      notifyHeld = resolve;
    });
    const resumedOffsets: number[] = [];

    try {
      await liveLogin(page, 'founder');
      await spaNavigate(page, '/app/media');
      await page.getByTestId('toggle-upload-panel').click();

      await page.route('**/api/v1/media/uploads/*?offset=*', async (route) => {
        const offset = Number(new URL(route.request().url()).searchParams.get('offset'));
        if (holdSecondChunk && offset === chunkSize) {
          notifyHeld();
          return route.abort();
        }
        if (!holdSecondChunk) {
          resumedOffsets.push(offset);
        }
        return route.continue();
      });

      await page
        .locator('[data-testid="upload-picker"] input[type="file"]')
        .setInputFiles([
          { name: 'persistent-resume.txt', mimeType: 'text/plain', buffer: payload },
        ]);

      // Wait until chunk 1 committed and chunk 2 was aborted -> paused + checkpoint persisted in IndexedDB
      await secondChunkHeld;
      await expect(
        page.getByTestId('upload-pause').or(page.getByTestId('upload-resume')),
      ).toBeVisible({
        timeout: 15_000,
      });
      // Give IndexedDB checkpoint persistence a brief moment to flush
      await page.waitForTimeout(1_200);

      // Simulate accidental page refresh (session memory cleared, IndexedDB checkpoint retained!)
      holdSecondChunk = false;
      await page.reload();
      await expect(page).toHaveURL(/\/auth\/login/, { timeout: 15_000 });
      await liveLogin(page, 'founder');
      await spaNavigate(page, '/app/media');
      await page.getByTestId('toggle-upload-panel').click();

      // Upload Center reconciles persisted checkpoint with backend and offers recovery
      await expect(page.getByTestId('upload-recoverable-section')).toBeVisible({ timeout: 15_000 });
      await expect(page.getByTestId('upload-recoverable-section')).toContainText(
        'persistent-resume.txt',
      );

      // Wrong file is rejected by SHA-256 identity check
      await page.getByTestId('upload-recover-persisted-input').setInputFiles({
        name: 'persistent-resume.txt',
        mimeType: 'text/plain',
        buffer: Buffer.from('wrong content', 'utf8'),
      });
      await expect(page.getByRole('alert').first()).toBeVisible();

      // Matching original file resumes from authoritative server offset (4,194,304) without re-uploading chunk 1!
      await page.getByTestId('upload-recover-persisted-input').setInputFiles({
        name: 'persistent-resume.txt',
        mimeType: 'text/plain',
        buffer: payload,
      });

      await expect(page.locator('.queue-item[data-status="ready"]').first()).toBeVisible({
        timeout: 45_000,
      });
      expect(resumedOffsets).toEqual([chunkSize]);

      // Persisted checkpoint is cleared after completion (localStorage remains clean too!)
      await expect(page.getByTestId('upload-recoverable-section')).toHaveCount(0);
      expect(
        await page.evaluate(() =>
          Object.keys(localStorage)
            .filter((k) => k !== 'oc.locale')
            .concat(Object.keys(sessionStorage)),
        ),
      ).toEqual([]);

      await liveLogout(page);
    } finally {
      await ctx.close();
    }
  });
});
