import { expect, test } from '@playwright/test';
import { liveLogin, liveLogout } from '../fixtures/live';

test('disposable photo processing and playback with scanner and derivative worker', async ({
  page,
}) => {
  test.skip(
    process.env['OC_MEDIA_WORKER_READY'] !== '1',
    'Requires a real scanner and FFmpeg worker.',
  );
  test.setTimeout(180000);
  await page.goto('/dev/transport');
  await liveLogin(page, 'founder');
  try {
    const png = await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 80;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');
      ctx.fillStyle = '#725448';
      ctx.fillRect(0, 0, 80, 80);
      return canvas.toDataURL('image/png').split(',')[1] ?? '';
    });
    await page.getByTestId('file').setInputFiles({
      name: 'generated.png',
      mimeType: 'image/png',
      buffer: Buffer.from(png, 'base64'),
    });
    await expect(page.getByTestId('state')).toHaveText('Ready', { timeout: 100000 });
    await page.getByTestId('asset').click();
    await expect(page.locator('main img')).toHaveAttribute('src', /^blob:/);
  } finally {
    await liveLogout(page);
  }
});

test('real authenticated range through the proxy and cross-space denial', async ({ page }) => {
  await page.goto('/dev/transport');
  const { media } = await liveLogin(page, 'founder');
  try {
    await page.getByTestId('id').fill(media);
    await page.getByTestId('range').click();
    await expect(page.getByTestId('read')).toHaveText('Byte range verified');
  } finally {
    await liveLogout(page);
  }
  await liveLogin(page, 'outsider');
  try {
    await page.getByTestId('id').fill(media);
    await page.getByTestId('range').click();
    await expect(page.getByTestId('read')).toHaveText('Media unavailable');
  } finally {
    await liveLogout(page);
  }
});

test('browser chunks, committed offset, pause, resume and acknowledged cancellation', async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.goto('/dev/transport');
  await liveLogin(page, 'founder');
  const chunk = 4_194_304;
  const body = Buffer.alloc(chunk + 10, 65);
  let holdNextTail = true;
  let requestBlocked: () => void = () => undefined;
  let blocked = new Promise<void>((resolve) => {
    requestBlocked = resolve;
  });
  let unblock: () => void = () => undefined;
  let resume = new Promise<void>((resolve) => {
    unblock = resolve;
  });
  const lengths: number[] = [];
  await page.route('**/api/v1/media/uploads/*?offset=*', async (route) => {
    const req = route.request();
    const offset = Number(new URL(req.url()).searchParams.get('offset'));
    if (offset === chunk && holdNextTail) {
      requestBlocked();
      await resume;
      return route.abort().catch(() => undefined);
    }
    lengths.push(req.postDataBuffer()?.byteLength ?? -1);
    return route.continue();
  });
  const file = page.getByTestId('file');
  try {
    await file.setInputFiles({ name: 'partial.txt', mimeType: 'text/plain', buffer: body });
    await blocked;
    await page.getByTestId('pause').click();
    unblock();
    await page.getByTestId('cancel').click();
    await expect(page.getByTestId('state')).toHaveText('Cancelled');
    blocked = new Promise<void>((resolve) => {
      requestBlocked = resolve;
    });
    resume = new Promise<void>((resolve) => {
      unblock = resolve;
    });
    await file.setInputFiles({ name: 'resumed.txt', mimeType: 'text/plain', buffer: body });
    await blocked;
    await page.getByTestId('pause').click();
    holdNextTail = false;
    unblock();
    const status = page.waitForResponse(
      (r) => r.request().method() === 'GET' && r.url().includes('/media/uploads/'),
    );
    const last = page.waitForResponse(
      (r) => r.request().method() === 'PUT' && r.url().endsWith('?offset=' + chunk),
    );
    await page.getByTestId('resume').click();
    expect((await (await status).json()).received).toBe(chunk);
    const response = await last;
    expect(response.status()).toBe(200);
    expect((await response.json()).state).toBe('processing');
    expect(lengths).toEqual([chunk, chunk, 10]);
  } finally {
    unblock();
    await liveLogout(page);
  }
});
