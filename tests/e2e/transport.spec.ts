import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { mockLogin } from '../fixtures/session';

const id = '10000000-0000-4000-9000-000000000005';
const upload = '/api/v1/media/uploads';
const route = '/api/v1/media/' + id;
test.beforeEach(async ({ page }) => {
  await page.goto('/dev/transport');
  await mockLogin(page);
  await expect(page.getByTestId('file')).toBeVisible();
});

test('sends exact Blob slices, reconciles uncertain outcomes, then retries failed processing', async ({
  page,
}) => {
  const chunk = 4_194_304;
  const size = chunk + 5;
  const sample = Buffer.alloc(size, 72);
  sample.fill(80, chunk);
  let received = 0;
  let processing = 'failed';
  const offsets: number[] = [];
  const receipt = () => ({
    id,
    size,
    received,
    state: received === size ? processing : 'uploading',
    version: 1,
  });
  await page.route('**' + upload + '**', async (handler) => {
    const request = handler.request();
    const url = new URL(request.url());
    const headers = await request.allHeaders();
    expect(!!headers['authorization']).toBe(true);
    expect(url.searchParams.has('access_token')).toBe(false);
    if (url.pathname === upload) {
      expect(request.postDataJSON()).toEqual([
        { scope: 'personal', mime: 'text/plain', size, voice: false },
      ]);
      return handler.fulfill({ json: [receipt()] });
    }
    if (request.method() === 'PUT') {
      const offset = Number(url.searchParams.get('offset'));
      expect(offset).toBe(received);
      const bytes = request.postDataBuffer();
      const length = Math.min(chunk, size - offset);
      expect(bytes?.length).toBe(length);
      // Interception occurs before Chromium writes its forbidden Content-Length
      // header. Assert body bytes here and verify the wire header at a real socket.
      expect(bytes?.equals(sample.subarray(offset, offset + length))).toBe(true);
      offsets.push(offset);
      received += length;
      if (offset === 0) return handler.abort('connectionreset');
      return handler.fulfill({ json: { ...receipt(), state: 'processing' } });
    }
    if (url.pathname.endsWith('/retry')) {
      processing = 'ready';
      return handler.fulfill({ status: 200, body: '' });
    }
    return handler.fulfill({ json: receipt() });
  });
  await page
    .getByTestId('file')
    .setInputFiles({ name: 'generated.txt', mimeType: 'text/plain', buffer: sample });
  await page.getByTestId('resume').click();
  await page.getByTestId('retry').click();
  await expect(page.getByTestId('state')).toHaveText('Ready');
  expect(offsets).toEqual([0, chunk]);
});

test('a cancelled PUT is aborted and DELETE acknowledgement is required', async ({ page }) => {
  let signal: () => void = () => undefined;
  const release = new Promise<void>((resolve) => {
    signal = resolve;
  });
  await page.route('**' + upload + '**', async (handler) => {
    const request = handler.request();
    if (request.method() === 'PUT') {
      await release;
      return handler.abort().catch(() => undefined);
    }
    if (request.method() === 'DELETE') return handler.fulfill({ status: 200, body: '' });
    return handler.fulfill({
      json: [{ id, size: 3, received: 0, state: 'uploading', version: 1 }],
    });
  });
  try {
    await page
      .getByTestId('file')
      .setInputFiles({ name: 'generated.txt', mimeType: 'text/plain', buffer: Buffer.from('abc') });
    await page.getByTestId('cancel').click();
    await expect(page.getByTestId('state')).toHaveText('Cancelled');
  } finally {
    signal();
  }
});

test('an authorized preview stays local, 206 is verified and denial clears the private URL', async ({
  page,
}) => {
  // A synthetic one-pixel canvas exercises a real browser image decoder.
  const jpeg = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    return canvas.toDataURL('image/jpeg').split(',')[1] ?? '';
  });
  const bytes = Buffer.from(jpeg, 'base64');
  let revoked = false;
  await page.route('**' + route + '?*', async (handler) => {
    const request = handler.request();
    const headers = await request.allHeaders();
    expect(!!headers['authorization']).toBe(true);
    if (revoked) return handler.fulfill({ status: 404, json: { status: 404, code: 'missing' } });
    if (headers['range']) {
      expect(headers['range']).toBe('bytes=0-63');
      return handler.fulfill({
        status: 206,
        contentType: 'image/jpeg',
        headers: { 'Content-Range': 'bytes 0-63/' + bytes.length },
        body: bytes.subarray(0, 64),
      });
    }
    return handler.fulfill({ contentType: 'image/jpeg', body: bytes });
  });
  await page.getByTestId('id').fill(id);
  await page.getByTestId('range').click();
  await expect(page.getByTestId('read')).toHaveText('Byte range verified');
  await page.getByTestId('preview').click();
  const image = page.locator('main img');
  await expect(image).toHaveAttribute('src', /^blob:/);
  const url = await image.getAttribute('src');
  revoked = true;
  await page.getByTestId('range').click();
  await expect(page.getByTestId('read')).toHaveText('Media unavailable');
  await expect(image).toHaveCount(0);
  expect(
    await page.evaluate(
      async (link) =>
        link
          ? fetch(link).then(
              () => true,
              () => false,
            )
          : true,
      url,
    ),
  ).toBe(false);
});

test('segmented MP3 playback uses authenticated bounded ranges under a user gesture', async ({
  page,
}) => {
  const bytes = await readFile('tests/fixtures/noise.mp3');
  const reads: number[] = [];
  await page.route('**' + route + '?playback=true', async (handler) => {
    const headers = await handler.request().allHeaders();
    expect(!!headers['authorization']).toBe(true);
    const match = /^bytes=(\d+)-(\d+)$/.exec(headers['range'] ?? '');
    const start = Number(match?.[1]),
      end = Math.min(bytes.length - 1, Number(match?.[2]));
    expect(end - start + 1).toBeLessThanOrEqual(4096);
    reads.push(start);
    await handler.fulfill({
      status: 206,
      contentType: 'audio/mpeg',
      headers: { 'Content-Range': 'bytes ' + start + '-' + end + '/' + bytes.length },
      body: bytes.subarray(start, end + 1),
    });
  });
  await page.getByTestId('id').fill(id);
  await page.locator('audio').evaluate((element) => {
    element.muted = true;
    element.addEventListener('timeupdate', () => {
      if (element.currentTime > 0) element.dataset['played'] = 'true';
    });
  });
  await page.getByTestId('play').click();
  await expect(page.locator('audio')).toHaveAttribute('data-played', 'true');
  expect(reads).toEqual([0, 4096, 8192]);
  await page.evaluate(() => window.ocProof.logout());
  await expect(page.locator('audio')).toHaveCount(0);
});
