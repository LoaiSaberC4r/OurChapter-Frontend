import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, test, expect, type Page } from '@playwright/test';
import { mockLogin, userId } from '../fixtures/session';

const key = (n: number) => '30000000-0000-4000-9000-' + String(n).padStart(12, '0');
const id = key(1),
  root = 'books/' + id;
const chapter = 'A day by the sea · يوم على البحر';
const pages = Array.from({ length: 8 }, (_, i) => ({
  id: key(40 + i),
  schema: 2,
  width: 800,
  height: 1132,
  background: i % 2 ? '#fffdfa' : '#fff5e3',
  chapter,
  details: { chapterId: key(9) },
  elements: [
    {
      id: key(50 + i),
      layer: 0,
      kind: 'photo',
      media: key(20 + i),
      x: 70,
      y: 70,
      width: 660,
      height: 650,
      style: { fit: 'cover', radius: 18 },
    },
    {
      id: key(60 + i),
      layer: 1,
      kind: 'text',
      text: chapter,
      x: 40,
      y: 760,
      width: 720,
      height: 120,
      alignment: 'center',
      font: 'serif',
      fontSize: 40,
    },
    {
      id: key(70 + i),
      layer: 2,
      kind: 'note',
      text: 'Until next summer · إلى الصيف القادم',
      x: 350,
      y: 932,
      width: 100,
      height: 100,
      color: '#794B36',
    },
  ],
}));
const design = {
  title: 'Summer · صيف',
  pages,
  size: 'A4',
  binding: { chapters: [{ id: key(9), title: chapter }], direction: 'rtl' },
};
const book = { id, version: 2, final: false, design };
const rows = Array.from({ length: 4 }, (_, j) => ({
  id: key(j + 1),
  version: 2,
  title: ['Summer · صيف', 'At the museum', 'سنة معًا', 'The garden'][j],
  final: j % 2 === 1,
  coverMediaId: key(20 + j),
  pageCount: 8,
  chapterCount: 1,
}));
async function prepare(page: Page) {
  // Pure synthetic JPEGs exercise the production preview MIME checks.
  const photos = await page.evaluate(() =>
    ['#D78A63', '#879993', '#B27261', '#C49151'].map((color, n) => {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 540;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Synthetic scene unavailable');
      const sky = ctx.createLinearGradient(0, 0, 0, 400);
      sky.addColorStop(0, color);
      sky.addColorStop(1, '#ffdfae');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 640, 540);
      ctx.fillStyle = '#fff2c9';
      ctx.beginPath();
      ctx.arc(412 - n * 52, 183 + n * 7, 61, 0, Math.PI * 2);
      ctx.fill();
      for (let j = 0; j < 4; j++) {
        ctx.fillStyle = ['#a78272', '#8c6d5b', '#526667', '#334747'][j] ?? '#334747';
        ctx.beginPath();
        ctx.moveTo(0, 540);
        for (let i = 0; i <= 640; i++)
          ctx.lineTo(
            i,
            289 + 50 * j + 36 * Math.sin(i / 119 + n + j * 2) + 9 * Math.cos(i / 36 + j),
          );
        ctx.lineTo(640, 540);
        ctx.fill();
      }
      return canvas.toDataURL('image/jpeg', 0.85).split(',')[1] ?? '';
    }),
  );
  const fixture: Record<string, unknown> = {
    'books/generation/preview': { id: key(100) },
    ['books/generation/jobs/' + key(101)]: {
      id: key(101),
      state: 'completed',
      processed: 1,
      total: 1,
      succeeded: 1,
    },
    ['books/generation/jobs/' + key(101) + '/items']: [{ outcome: 'succeeded' }],
    ['books/generation/jobs/' + key(101) + '/proposals']: { choices: [{ design, warnings: [] }] },
    ['books/generation/jobs/' + key(101) + '/accept']: { id },
    ['qr/' + key(110)]: { id, kind: 'book', version: 1 },
    exports: { id: key(102) },
    [root]: book,
    books: rows,
    'books/search': rows,
    'books/generation/jobs': [],
    catalog: [],
    categories: [],
    media: pages.map((_, i) => ({
      id: key(20 + i),
      scope: 'shared',
      mime: 'image/jpeg',
      kind: 'photo',
      size: Math.round((photos[i % 4]?.length ?? 0) * 0.75),
      width: 640,
      height: 540,
      version: 1,
      seconds: null,
      voice: false,
      created: '2026-05-06T12:00:00Z',
    })),
    [root + '/manifest']: {
      ...book,
      title: design.title,
      binding: design.binding,
      pages: pages.map((p) => ({ id: p.id, width: p.width, height: p.height, chapter })),
    },
    [root + '/revisions']: [1, 2].map((number) => ({
      number,
      author: userId,
      action: number === 1 ? 'draft' : 'save',
    })),
    [root + '/revisions/1']: { ...design, title: 'First draft' },
    [root + '/revisions/2']: design,
    [root + '/versions/compare']: [],
    ['exports/books/' + id]: [],
    memories: {
      items: rows.map((b, n) => ({ ...b, primary: b.coverMediaId, date: '2026-07-0' + (n + 1) })),
    },
    ...Object.fromEntries(pages.map((p) => [root + '/pages/' + p.id, p])),
  };
  let releasing = false;
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname.slice('/api/v1/'.length);
    if (path === 'books/generation/jobs' && route.request().method() === 'POST') {
      await route.fulfill({ json: { id: key(101) } });
    } else if (path === 'exports/' + key(102)) {
      await route.fulfill({
        json: {
          id: key(102),
          kind: 'pdf',
          state: releasing ? 'ready' : 'queued',
          until: '2033-02-01T12:00:00Z',
        },
      });
    } else if (path.startsWith('media/') && path.endsWith('/metadata')) {
      await route.fulfill({ json: { id: path.split('/')[1], width: 3000, height: 2000 } });
    } else if (path.startsWith('media/')) {
      const n = Number(path.split('/')[1]?.slice(-1)) || 0;
      await route.fulfill({
        contentType: 'image/jpeg',
        body: Buffer.from(photos[n % 4] ?? '', 'base64'),
      });
    } else await route.fulfill({ json: fixture[path] ?? [] });
  });
  await page.goto('/');
  await mockLogin(page);
  return () => {
    releasing = true;
  };
}
async function go(page: Page, path: string, ready: string) {
  expect(await page.evaluate((path) => window.ocProof.navigate('/app/' + path), path)).toBe(true);
  await expect(page.locator(ready).first()).toBeVisible();
}
for (const locale of ['en', 'ar'])
  test('Book surfaces and private note isolation in ' + locale, async ({ page }) => {
    test.setTimeout(110000);
    const capture = process.env['OC_BOOK_PROOF'] === '1';
    const ready = await prepare(page);
    await go(page, 'books', 'oc-library .shelf .tile');
    if (locale === 'ar') await page.getByTestId('language').click();
    await expect(page.locator('html')).toHaveAttribute('dir', locale === 'ar' ? 'rtl' : 'ltr');
    async function proof(frame: string) {
      const reference: Record<string, [number, number]> = {
        '07D': [1586, 992],
        '16D': [1200, 840],
      };
      const original =
        reference[frame] ?? (/^(0[1-6]|10|13)D$/.test(frame) ? ([1536, 1024] as const) : null);
      for (const [width, height] of [
        ...(original ? [original] : []),
        [1440, 960],
        [390, 844],
        [320, 700],
        [768, 1024],
        [1024, 768],
        [844, 390],
        [820, 1024],
      ] as const) {
        await page.setViewportSize({ width, height });
        await page.evaluate(async () => {
          await document.fonts.ready;
          await new Promise<void>((r) =>
            requestAnimationFrame(() => requestAnimationFrame(() => r())),
          );
        });
        if (frame === '22C') {
          await page
            .locator('oc-studio .tools [dir=auto]')
            .first()
            .evaluate((el) => el.scrollIntoView({ block: 'center' }));
        }
        if (frame.startsWith('14')) {
          await page
            .locator('oc-print .pane')
            .evaluate((panel) => panel.scrollIntoView({ block: 'start' }));
        }
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        );
        expect.soft(overflow, frame + ' at ' + width).toBeLessThanOrEqual(2);
        if (frame === '08R' && width <= 390) {
          const rail = await page.locator('oc-studio .rail').boundingBox();
          const strip = await page.locator('oc-studio .strip').boundingBox();
          if (!rail || !strip) throw new Error('Missing mobile controls');
          expect(strip.y + strip.height).toBeLessThanOrEqual(rail.y + 1);
          expect(rail.y + rail.height).toBeLessThanOrEqual(height + 1);
        }
        if (frame === '08L' && width <= 390) {
          const grid = await page.locator('dialog[open] .picker-grid').evaluate((el) => ({
            columns: getComputedStyle(el).gridTemplateColumns.split(' ').length,
            height: el.querySelector('.tile-thumb')?.getBoundingClientRect().height ?? 0,
            tile: el.querySelector('.picker-tile')?.getBoundingClientRect().height ?? 0,
          }));
          expect(grid.columns).toBe(3);
          expect(grid.height).toBeGreaterThan(54);
          expect(grid.tile).toBeGreaterThan(grid.height);
        }
        if (frame === '07D' && (width === 390 || width === 320 || height === 390)) {
          const result = await page.locator('oc-studio').evaluate((el) => {
            const theme = getComputedStyle(el.querySelector('.bookspace') ?? el);
            const small = Array.from(
              el.querySelectorAll('header button, .rail button, .tools button, .strip button'),
            ).filter((b) => {
              const box = b.getBoundingClientRect();
              return box.width < 44 || box.height < 44;
            });
            return {
              paper: theme.getPropertyValue('--bk-paper').trim(),
              primary: theme.getPropertyValue('--bk-primary').trim(),
              small: small.map((b) => b.getAttribute('aria-label') || b.textContent?.trim()),
            };
          });
          expect
            .soft(result, locale + ' ' + width)
            .toEqual({ paper: '#fff5e3', primary: '#794b36', small: [] });
        }
        if (capture && (width === 1440 || width === 390 || width === original?.[0]))
          await page.screenshot({
            path: 'docs/ui-ux/screenshots/phase05/' + frame + '-' + locale + '-' + width + '.png',
            animations: 'disabled',
          });
      }
    }
    await expect(page.locator('oc-library .shelf img').first()).toBeVisible();
    await proof('01D');
    await go(page, 'books/new', 'oc-wizard .choice');
    await proof('02D');
    await page.locator('oc-wizard .choice button').first().click();
    await expect(page.locator('.results article').first()).toBeVisible();
    await page.locator('.results article button').first().click();
    await proof('03D');
    await page.locator('oc-wizard footer .primary').click();
    await page.locator('oc-wizard input[maxlength="200"]').fill(design.title);
    await proof('04D');
    await page.locator('oc-wizard footer .primary').click();
    await proof('05D');
    await page.locator('oc-wizard footer .primary').click();
    await expect(page.locator('oc-wizard oc-scene')).toBeVisible();
    await proof('06D');
    await page.locator('oc-wizard footer .primary').click();
    await expect(page.locator('oc-wizard article.choices')).toBeVisible();
    await proof('18R');
    await go(page, root, 'oc-details oc-cover');
    await proof('15R');
    await go(page, root + '/versions', 'oc-versions input');
    await proof('15C');
    for (const checkbox of await page.locator('oc-versions input').all()) await checkbox.check();
    await page.locator('oc-versions .compare .primary').click();
    await expect(page.locator('.compare oc-scene')).toHaveCount(2);
    await proof('15L');
    await go(page, root + '/export', 'oc-print oc-scene');
    await proof('13D');
    const settings = page.locator('oc-print .pane');
    await settings.locator('input[type=text]').fill('2-3');
    await settings.locator('select').selectOption('A5');
    await settings.locator('input[type=checkbox]').nth(1).check();
    await page.locator('oc-print .zoom button').nth(2).click();
    await expect(page.locator('oc-print .zoom')).toContainText(/125|١٢٥/);
    await page.locator('oc-print .zoom button').nth(1).click();
    await expect(page.locator('oc-print .strip button')).toHaveCount(2);
    await proof('14R');
    await settings.locator('button.primary').click();
    await expect(settings.locator('progress')).toBeVisible();
    await proof('14C');
    ready();
    await expect(settings.locator('.good')).toBeVisible({ timeout: 20000 });
    await proof('14L');
    await go(page, root + '/studio', 'oc-studio .paper-wrap .hit');
    await proof('07D');
    const tools = page.locator('oc-studio .rail button');
    await tools.first().click();
    await expect(page.locator('oc-studio .tools')).toHaveCount(0);
    await proof('08R');
    await tools.first().click();
    const insert = page.locator('oc-studio .tools');
    await insert
      .getByRole('button', { name: locale === 'ar' ? 'الوسائط' : 'Media', exact: true })
      .click();
    const picker = page.locator('dialog[open]').getByTestId('media-picker-dialog');
    await expect(picker.locator('.tile-thumb img')).toHaveCount(8);
    await picker.locator('.tile-select').first().click();
    await expect(picker.locator('.tile-select').first()).toHaveAttribute('aria-pressed', 'true');
    await proof('08L');
    await picker.getByTestId('picker-cancel').click();
    await insert
      .getByRole('button', { name: locale === 'ar' ? 'تسجيل صوتي' : 'Record voice', exact: true })
      .click();
    await expect(page.locator('dialog[open] oc-voice-recorder')).toBeVisible();
    await proof('23R');
    await page.keyboard.press('Escape');
    await page
      .getByRole('button', { name: locale === 'ar' ? 'رمز QR' : 'QR code', exact: true })
      .click();
    await expect(page.locator('dialog[open] oc-qr-designer')).toBeVisible();
    await proof('16D');
    await page.keyboard.press('Escape');
    await tools.nth(3).click();
    await proof('09R');
    await page
      .getByRole('button', {
        name: locale === 'ar' ? 'تغيير اسم الفصل' : 'Rename chapter',
        exact: true,
      })
      .focus();
    await proof('22C');
    await page.locator('oc-studio .tools select').first().focus();
    await proof('23L');
    await tools.nth(2).click();
    await proof('09C');
    await tools.nth(4).click();
    await proof('09L');
    await tools.nth(4).click();
    await tools.nth(2).click();
    await page.locator('.paper-wrap [data-kind=text] .hit').press('Enter');
    await expect(page.locator('oc-studio textarea')).toBeVisible();
    await proof('20C');
    await page.locator('.paper-wrap [data-kind=photo] .hit').press('Enter');
    await expect(page.locator('oc-studio .tools input[type=range]').first()).toBeVisible();
    await proof('08C');
    await page.locator('oc-studio .tools details[open] input[type=range]').first().focus();
    await proof('20L');
    await page.locator('.paper-wrap [data-kind=note] .hit').press('Enter');
    await expect(page.locator('oc-studio textarea')).toHaveValue(/Until next summer/);
    await proof('23C');
    await page
      .getByRole('button', { name: locale === 'ar' ? 'المراجعة' : 'Review', exact: true })
      .click();
    await expect(page.locator('oc-studio .tools input[type=checkbox]').first()).toBeVisible();
    await proof('18C');
    await go(page, root + '/read', 'oc-book-reader .paper');
    await proof('10D');
    await page
      .getByRole('button', {
        name: locale === 'ar' ? 'القراءة معًا' : 'Reading together',
        exact: true,
      })
      .click();
    await expect(page.locator('oc-book-reader dialog[open]')).toBeVisible();
    await proof('21R');
    await page.keyboard.press('Escape');
    await expect(page.locator('oc-book-reader')).not.toContainText('Until next summer');
    await page.locator('oc-book-reader [data-kind=note] button').first().click();
    await expect(page.locator('dialog[open] .letter')).toContainText('Until next summer');
    await proof('11L');
    await page.keyboard.press('Escape');
    await page.route('**/api/v1/' + root, (route) =>
      route.fulfill({
        json: {
          ...book,
          design: {
            ...design,
            pages: pages.slice(0, 2).map((p, n) => ({
              ...p,
              details: { ...p.details, spread: key(90) },
              elements: [
                {
                  ...p.elements[0],
                  media: key(20),
                  panorama: true,
                  style: { fit: 'cover', locked: true, panX: 0.5, panY: 0.5, zoom: 1 },
                  x: n === 0 ? -800 : 0,
                  y: 0,
                  width: 1600,
                  height: 1132,
                },
              ],
            })),
          },
        },
      }),
    );
    await go(page, root + '/studio', 'oc-studio .paper-wrap .hit');
    await tools.nth(3).click();
    await page.locator('oc-studio .tools button.panorama').click();
    const crop = page.locator('.panorama-preview');
    await expect(crop.locator('img')).toHaveCount(2);
    await expect(crop.locator('.fold')).toBeVisible();
    await expect(crop).toHaveAttribute('dir', 'rtl');
    await proof('22L');
    await page.keyboard.press('Escape');
    await expect(page.locator('.spread-editor')).toHaveCount(0);
    await page.route('**/api/v1/' + root, (route) =>
      route.fulfill({ json: { ...book, final: true } }),
    );
    await go(page, root, 'oc-details oc-cover');
    await go(page, root + '/studio', 'oc-studio h1');
    await proof('18L');
    await page.evaluate((code) => window.ocProof.navigate('/qr/' + code), key(110));
    await expect(page.locator('oc-scan a')).toBeVisible();
    await proof('16M');
    await page.evaluate(() => window.ocProof.logout());
    await expect(page.locator('oc-studio .paper')).toHaveCount(0);
    await expect(page.locator('oc-book-reader .paper')).toHaveCount(0);
  });

test('Two touches zoom and pan the paper without moving artwork or saving a draft', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    baseURL,
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  try {
    await prepare(page);
    await go(page, root + '/studio', 'oc-studio .paper-wrap .hit');
    await page.locator('oc-studio .rail button').first().click();
    const paper = page.locator('oc-studio .paper-wrap');
    const client = await context.newCDPSession(page);
    const rect = await paper.boundingBox();
    if (!rect) throw new Error('The artboard should be visible');
    const x = rect.x + rect.width / 2,
      y = rect.y + rect.height * 0.35;
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', r = 0, offset = 0) =>
      client.send('Input.dispatchTouchEvent', {
        type,
        touchPoints:
          type === 'touchEnd'
            ? []
            : [
                { id: 1, x: x - r + offset, y },
                { id: 2, x: x + r + offset, y },
              ],
      });
    await touch('touchStart', 24);
    await touch('touchMove', 72);
    await expect
      .poll(async () => (await paper.boundingBox())?.width ?? 0)
      .toBeGreaterThan(rect.width * 2.5);
    await touch('touchMove', 72, -24);
    await expect
      .poll(() => page.locator('oc-studio .viewport').evaluate((el) => el.scrollLeft))
      .toBeGreaterThan(0);
    await touch('touchEnd');
    await expect(page.locator('oc-studio header [role=status]')).toHaveText('Saved');
    await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
    await expect(page.locator('oc-studio .tools')).toHaveCount(0);
    await page.evaluate(() => window.ocProof.logout());
  } finally {
    await context.close();
  }
});

// Exercise Chromium's actual tab zoom with the same isolated extension pattern as scripts/zoom.mjs.
test('Book navigation and keyboard editing reflow at 200% in both languages', async ({
  baseURL,
}, info) => {
  const ext = info.outputPath('zoom-extension');
  await mkdir(ext, { recursive: true });
  await writeFile(
    join(ext, 'manifest.json'),
    JSON.stringify({
      manifest_version: 3,
      name: 'Book reflow check',
      version: '1.0',
      background: { service_worker: 'worker.js' },
    }),
  );
  await writeFile(join(ext, 'worker.js'), 'chrome.runtime.onInstalled.addListener(() => {});');
  const context = await chromium.launchPersistentContext(info.outputPath('zoom-profile'), {
    channel: 'chromium',
    headless: true,
    baseURL,
    reducedMotion: 'reduce',
    viewport: { width: 1440, height: 960 },
    args: ['--disable-extensions-except=' + ext, '--load-extension=' + ext],
  });
  try {
    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
    const page = context.pages()[0] ?? (await context.newPage());
    await page.bringToFront();
    await prepare(page);
    await go(page, 'books', 'oc-library .shelf');
    const zoom = await worker.evaluate(async () => {
      const { tabs } = (
        globalThis as unknown as {
          chrome: {
            tabs: {
              query: (q: {
                active: boolean;
                lastFocusedWindow: boolean;
              }) => Promise<{ id: number }[]>;
              setZoom: (id: number, value: number) => Promise<void>;
              getZoom: (id: number) => Promise<number>;
            };
          };
        }
      ).chrome;
      const [tab] = await tabs.query({ active: true, lastFocusedWindow: true });
      if (!tab) throw new Error('The test window must be active');
      await tabs.setZoom(tab.id, 2);
      return tabs.getZoom(tab.id);
    });
    expect(zoom).toBe(2);
    await page.waitForFunction(() => innerWidth === 720);
    const check = async () => {
      await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise<void>((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => r())),
        );
      });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(720);
    };
    for (const dir of ['ltr', 'rtl']) {
      if (dir === 'rtl') {
        await go(page, 'books', 'oc-library .shelf');
        await page.getByTestId('language').click();
      }
      await expect(page.locator('html')).toHaveAttribute('dir', dir);
      await check();
      await go(page, root + '/export', 'oc-print oc-scene');
      await check();
      await go(page, root + '/read', 'oc-book-reader .paper');
      await check();
      await go(page, root + '/studio', 'oc-studio .paper-wrap .hit');
      await page.locator('.paper-wrap [data-kind=text] .hit').press('Enter');
      const text = page.locator('oc-studio textarea');
      await text.focus();
      await expect(text).toBeFocused();
      await expect(text).toBeInViewport();
      await check();
    }
    await page.evaluate(() => window.ocProof.logout());
  } finally {
    await context.close();
  }
});
