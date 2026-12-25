import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

const root = 'docs/ui-ux/screenshots';
await mkdir(root, { recursive: true });

function warmEditorialPng(width = 96, height = 96) {
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crcTable[n] = c >>> 0;
  }
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (const b of buf) c = (crcTable[(c ^ b) & 0xff] ?? 0) ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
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
    const t = y / Math.max(1, height - 1);
    const r = Math.round(180 + (228 - 180) * t);
    const g = Math.round(145 + (214 - 145) * t);
    const b = Math.round(123 + (200 - 123) * t);
    for (let x = 0; x < width; x++) {
      raw[rowStart + 1 + x * 3] = r;
      raw[rowStart + 2 + x * 3] = g;
      raw[rowStart + 3 + x * 3] = b;
    }
  }
  const blocks = [Buffer.from([0x78, 0x01])];
  for (let off = 0; off < raw.length; off += 65535) {
    const slice = raw.subarray(off, Math.min(raw.length, off + 65535));
    const hdr = Buffer.alloc(5);
    hdr[0] = off + slice.length >= raw.length ? 1 : 0;
    hdr.writeUInt16LE(slice.length, 1);
    hdr.writeUInt16LE(~slice.length & 0xffff, 3);
    blocks.push(hdr, slice);
  }
  let s1 = 1;
  let s2 = 0;
  for (const byte of raw) {
    s1 = (s1 + byte) % 65521;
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

const PNG_PLACEHOLDER = warmEditorialPng();

const userId = '10000000-0000-4000-9000-000000000002';
const spaceId = '10000000-0000-4000-9000-000000000003';
const sessionId = '10000000-0000-4000-9000-000000000001';
const photoId = '10000000-0000-4000-9000-000000000010';
const memPhotoId = '10000000-0000-4000-9000-000000000011';

const browser = await chromium.launch(process.env.OC_CHROME ? { channel: 'chrome' } : {});
const rows = ['screen,route,locale,css_width,css_height,overflow_px,result,file'];

try {
  for (const locale of ['en', 'ar']) {
    const page = await browser.newPage({ locale, reducedMotion: 'reduce' });
    page.setDefaultTimeout(30000);
    await page.addInitScript((value) => localStorage.setItem('oc.locale', value), locale);

    let mode = 'active';
    const isAr = locale === 'ar';

    await page.route('**/api/v1/auth/login', (route) =>
      route.fulfill({
        json: {
          accessToken: 'screenshot-ephemeral-token',
          refreshToken: 'screenshot-ephemeral-refresh',
          sessionId,
          expires: '2099-01-01T10:00:00Z',
        },
      }),
    );
    await page.route('**/api/v1/auth/logout', (route) => route.fulfill({ status: 200, body: '' }));
    await page.route('**/api/v1/account', (route) =>
      route.fulfill({
        json: {
          id: userId,
          email: 'demo-user@example.test',
          displayName: isAr ? 'ليلى' : 'Layla',
          language: locale,
          zone: 'Africa/Cairo',
          notifyEmail: true,
          twoFactor: false,
          spaceId: mode === 'unpaired' ? null : spaceId,
          muted: [],
        },
      }),
    );
    await page.route('**/api/v1/account/security', (route) =>
      route.fulfill({
        json: {
          currentSession: sessionId,
          verified: true,
          twoFactor: false,
          recoveryCodes: 0,
          restricted: false,
          sessions: [],
          events: [],
          signals: [],
        },
      }),
    );
    await page.route('**/api/v1/account/sessions', (route) =>
      route.fulfill({
        json: [
          {
            id: sessionId,
            device: 'Chrome on Windows',
            created: '2026-12-25T10:00:00Z',
            until: '2026-12-26T10:00:00Z',
            current: true,
            lastActive: '2026-12-25T12:00:00Z',
          },
        ],
      }),
    );
    await page.route('**/api/v1/account/security/history', (route) =>
      route.fulfill({
        json: [
          { action: 'login', at: '2026-12-25T10:00:00Z' },
          { action: 'verify', at: '2026-12-24T09:00:00Z' },
        ],
      }),
    );
    await page.route('**/api/v1/locale', (route) =>
      route.fulfill({
        json: {
          language: locale,
          zone: 'Africa/Cairo',
          culture: locale,
          direction: isAr ? 'rtl' : 'ltr',
          local: '2026-12-25T14:00:00+02:00',
          date: '2026-12-25',
          time: '14:00',
        },
      }),
    );
    await page.route('**/api/v1/catalog', (route) =>
      route.fulfill({
        json: [
          {
            id: '20000000-0000-4000-9000-000000000001',
            kind: 'category',
            english: 'Journey',
            arabic: 'رحلة',
            definition: null,
            version: 1,
            published: true,
          },
          {
            id: '20000000-0000-4000-9000-000000000002',
            kind: 'space-theme',
            english: 'Warm Linen',
            arabic: 'كتان دافئ',
            definition: null,
            version: 1,
            published: true,
          },
        ],
      }),
    );
    await page.route('**/api/v1/space', (route) =>
      route.fulfill({
        json: {
          id: spaceId,
          name: isAr ? 'ليلى وعمر' : 'Layla & Omar',
          photoId,
          since: '2020-02-29',
          story: isAr
            ? 'حكاية دافئة بدأت على شاطئ البحر وجمعتنا في كتاب ذكريات.'
            : 'A quiet story that started by the coast and grew into a shared book of memories.',
          theme: 'Warm Linen',
          specialDate: '2024-06-15',
          active: mode === 'active',
          version: 2,
          partners: mode === 'active' ? [userId, '10000000-0000-4000-9000-000000000004'] : [userId],
          engagement: '2021-05-10',
          wedding: '2022-09-12',
          color: '#725448',
        },
      }),
    );
    await page.route('**/api/v1/journey', (route) =>
      route.fulfill({
        json: {
          days: 2491,
          memories: 12,
          photos: 28,
          books: 2,
          locations: 4,
          byYear: { 2026: 12 },
          specialDates: 4,
        },
      }),
    );
    await page.route('**/api/v1/journey/today*', (route) => route.fulfill({ json: [] }));
    await page.route('**/api/v1/memories*', (route) =>
      route.fulfill({
        json: {
          items: [
            {
              id: '30000000-0000-4000-9000-000000000001',
              title: isAr ? 'غروب على النيل' : 'Sunset by the Nile',
              date: '2026-04-01',
              primary: memPhotoId,
              location: isAr ? 'القاهرة' : 'Cairo',
              version: 1,
            },
          ],
          offset: 0,
          limit: 6,
        },
      }),
    );
    await page.route('**/api/v1/books*', (route) =>
      route.fulfill({
        json: [
          {
            id: '40000000-0000-4000-9000-000000000001',
            title: isAr ? 'عامنا الأول معًا' : 'First Year Together',
            final: false,
            version: 3,
            created: '2026-01-10T10:00:00Z',
            updated: '2026-12-20T18:30:00Z',
          },
        ],
      }),
    );
    await page.route('**/api/v1/media/*', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'image/jpeg',
        headers: { 'Content-Length': String(PNG_PLACEHOLDER.length) },
        body: PNG_PLACEHOLDER,
      }),
    );

    const capture = async (name, routePath, authenticated = false) => {
      if (authenticated) {
        const current = new URL(page.url()).pathname;
        if (current !== routePath) {
          await page.waitForFunction(() => !!window.ocProof);
          const ok = await page.evaluate((target) => window.ocProof.navigate(target), routePath);
          if (!ok) throw new Error(`Failed SPA navigation to ${routePath}`);
        }
        await page.waitForURL((url) => url.pathname === routePath);
      } else {
        await page.goto('http://localhost:4200' + routePath);
      }
      await page.waitForSelector('h1');
      await page.evaluate(() => document.fonts.ready);
      for (const width of [1440, 390]) {
        const height = width < 640 ? 844 : 900;
        await page.setViewportSize({ width, height });
        await page.mouse.move(0, 0);
        await page.evaluate(
          () =>
            new Promise((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
            ),
        );
        const diff = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        const filename = `phase01-${name}-${locale}-${width}-100.png`;
        await page.screenshot({
          path: `${root}/${filename}`,
          animations: 'disabled',
          fullPage: false,
        });
        rows.push(
          [name, routePath, locale, width, height, diff, diff > 0 ? 'FAIL' : 'PASS', filename].join(
            ',',
          ),
        );
        if (diff > 0) process.exitCode = 1;
      }
    };

    const signIn = async (nextMode) => {
      mode = nextMode;
      await page.goto('http://localhost:4200/auth/login');
      await page.waitForSelector('[data-testid="login-email"]');
      await page.getByTestId('login-email').fill('demo-user@example.test');
      await page.getByTestId('login-password').fill('SyntheticVisualPass123!');
      await page.getByTestId('login-submit').click();
      await page.waitForURL(nextMode === 'unpaired' ? /\/onboarding$/ : /\/app\/home$/);
    };

    // Public/Auth screens
    await capture('register', '/auth/register');
    await capture('verify', '/auth/verify');
    await capture('login', '/auth/login');
    await capture('invite-landing', '/invite/non-usable-sample-preview');

    // Onboarding (unpaired)
    await signIn('unpaired');
    await capture('onboarding', '/onboarding', true);

    // Pending founder (dashboard with invitation management)
    await page.evaluate(() => window.ocProof.logout());
    await signIn('pending');
    await capture('invitation-manage', '/app/home', true);

    // Active member workspace & settings
    await page.evaluate(() => window.ocProof.logout());
    await signIn('active');
    await capture('dashboard', '/app/home', true);
    await capture('settings-profile', '/app/settings/profile', true);
    await capture('settings-security', '/app/settings/security', true);
    await capture('settings-space', '/app/settings/space', true);

    await page.close();
  }
  await writeFile(root + '/phase01-manifest.csv', rows.join('\n') + '\n');
  console.log(`Captured ${rows.length - 1} Phase 01 visual evidence screenshots.`);
} finally {
  await browser.close();
}
