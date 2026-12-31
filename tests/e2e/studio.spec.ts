import { test, expect, type Page } from '@playwright/test';

async function open(page: Page) {
  await page.goto('/dev/studio');
  await expect(page.locator('[data-test=paper]')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}
async function capture(page: Page, name: string) {
  if (process.env['OC_STUDIO_EVIDENCE'] === '1') {
    await page.screenshot({
      path: 'docs/pocs/' + name + '.png',
      fullPage: true,
      animations: 'disabled',
    });
  }
}
test('Studio preserves positions through keyboard, locale, paper changes and local history @smoke', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await open(page);
  const x = page.locator('[data-field=x]'),
    art = page.locator('[data-kind=text]').first();
  const start = Number(await x.inputValue());
  await art.focus();
  await art.press('Shift+ArrowRight');
  await expect(x).toHaveValue(String(start + 10));
  await page.locator('[data-test=undo]').click();
  await expect(x).toHaveValue(String(start));
  await page.locator('[data-test=redo]').click();
  await expect(x).toHaveValue(String(start + 10));
  const left = await art.evaluate((e) => e.getAttribute('style'));
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await capture(page, 'studio-ar');
  await page.locator('[data-test=language]').click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  expect(await art.evaluate((e) => e.getAttribute('style'))).toBe(left);
  await capture(page, 'studio-en');
  await page.locator('[data-test=language]').click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.locator('[data-size=A5]').click();
  await expect(x).toHaveValue(String(start + 10));
  await page.locator('[data-field=rotation]').fill('18');
  await page.locator('[data-field=rotation]').press('Tab');
  await expect(art).toHaveCSS('transform', /^matrix\(/);
  await page.locator('[data-test=caption]').fill('يَوْم · 2026 <b>Photo</b>');
  await expect(art).toContainText('<b>Photo</b>');
  await expect(art.locator('b')).toHaveCount(0);
  for (const kind of ['photo', 'shape', 'frame', 'decoration', 'text']) {
    const n = await page.locator('[data-art]').count();
    await page.locator('[data-add=' + kind + ']').click();
    await expect(page.locator('[data-art]')).toHaveCount(n + 1);
  }
  await page.locator('[data-test=roundtrip]').click();
  await expect(page.locator('[data-test=feedback]')).toContainText('تطابق');
});

test('Studio pinch and drag preserve the model and expose numeric alternatives', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await capture(page, 'studio-mobile');
  const viewport = page.locator('[data-test=viewport]'),
    paper = page.locator('[data-test=paper]');
  const box = await viewport.boundingBox();
  if (!box) throw new Error('viewport');
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
  const touch = async (type: 'touchStart' | 'touchMove' | 'touchEnd', xs: number[]) => {
    await cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: xs.map((x, i) => ({ x, y: box.y + box.height / 2, id: i + 1 })),
    });
  };
  const original = await paper.boundingBox();
  await touch('touchStart', [155, 235]);
  await touch('touchMove', [120, 270]);
  await touch('touchEnd', []);
  await expect
    .poll(async () => Number((await paper.boundingBox())?.width))
    .toBeGreaterThan(original?.width ?? 0);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false });
  await page.getByRole('button', { name: /إعادة ضبط العرض|Reset view/ }).click();
  // Wait for Angular to apply the reset before hit-testing the next pointer target.
  await expect.poll(async () => (await paper.boundingBox())?.width).toBe(original?.width);
  const item = page.locator('[data-kind=text]').first();
  await item.hover();
  const rect = await item.boundingBox();
  if (!rect) throw new Error('text');
  const x = rect.x + rect.width / 2,
    y = rect.y + rect.height / 2;
  const left = await item.evaluate((el) => (el as HTMLElement).style.left);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 20, y + 5, { steps: 5 });
  await page.mouse.up();
  await expect.poll(() => item.evaluate((el) => (el as HTMLElement).style.left)).not.toBe(left);
  await page.getByRole('button', { name: /الخصائص|Properties/ }).click();
  await expect(page.locator('[data-field=width]')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});

test('Studio mounts only one dense page, records local DOM and canvas measurements, and gates playback', async ({
  page,
  browser,
}) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await open(page);
  const bed = page.locator('[data-test=bed]'),
    clip = page.locator('[data-test=clip]');
  await expect(bed).toHaveAttribute('aria-pressed', 'false');
  await bed.click();
  await expect(bed).toHaveAttribute('aria-pressed', 'true');
  await clip.click();
  await expect(clip).toHaveAttribute('aria-pressed', 'true');
  await expect(bed).toHaveAttribute('aria-pressed', 'false');
  await expect(bed).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-test=motion]').click();
  await expect(page.locator('video')).toBeVisible();
  await expect(page.locator('[data-test=motion]')).toHaveAttribute('aria-pressed', 'true');
  await expect(bed).toHaveAttribute('aria-pressed', 'false');
  await expect(bed).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-test=silence]').click();
  await expect(bed).toHaveAttribute('aria-pressed', 'false');
  const result = await page.evaluate(async () => {
    const paint = () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
    const heap = () =>
      'memory' in performance
        ? (performance.memory as { usedJSHeapSize: number }).usedJSHeapSize
        : null;
    const memoryBefore = heap(),
      start = performance.now();
    document.querySelector<HTMLElement>('[data-test=dense]')?.click();
    await paint();
    const rendered = performance.now(),
      art = [...document.querySelectorAll<HTMLButtonElement>('[data-art]')];
    art[0]?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await paint();
    const edited = performance.now();
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 1131;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas');
    const drawStart = performance.now();
    ctx.font = '13px sans-serif';
    for (const [i, e] of art.entries())
      ctx.fillText(e.textContent ?? '', 10 + (i % 20) * 39, 25 + Math.floor(i / 20) * 44);
    const drawMs = performance.now() - drawStart;
    return {
      count: art.length,
      memoryBefore,
      memoryAfter: heap(),
      mountMs: rendered - start,
      keyboardCommitMs: edited - rendered,
      canvasDrawOnlyMs: drawMs,
    };
  });
  expect(result.count).toBe(500);
  expect(await page.locator('.page-list button').count()).toBe(7);
  console.info('Studio synthetic benchmark', browser.version(), JSON.stringify(result));
  await capture(page, 'studio-dense');
  await page.locator('.page-list button').nth(1).click();
  await expect(page.locator('[data-art]')).toHaveCount(0);
});
