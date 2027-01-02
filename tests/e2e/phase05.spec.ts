import { readFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium, test, expect, type Page, type Route } from '@playwright/test';
import { mockLogin, userId } from '../fixtures/session';
import enBooks from '../../public/i18n/en/books.json' with { type: 'json' };
import arBooks from '../../public/i18n/ar/books.json' with { type: 'json' };

const MP3_NOISE = readFileSync(resolve('tests/fixtures/noise.mp3'));
const MP4_CLIP = readFileSync(resolve('tests/fixtures/clip.mp4'));

function fulfillRange(route: Route, buffer: Buffer, contentType: string) {
  const rangeHeader = route.request().headers()['range'];
  if (!rangeHeader) {
    return route.fulfill({
      status: 200,
      contentType,
      headers: { 'Content-Length': String(buffer.length), 'Accept-Ranges': 'bytes' },
      body: buffer,
    });
  }
  const match = /^bytes=(\d+)-(\d*)$/.exec(rangeHeader);
  if (!match) return route.fulfill({ status: 416 });
  const start = Number(match[1]);
  const requestedEnd = match[2] ? Number(match[2]) : buffer.length - 1;
  if (start >= buffer.length || requestedEnd < start) return route.fulfill({ status: 416 });
  const end = Math.min(buffer.length - 1, requestedEnd);
  const slice = buffer.subarray(start, end + 1);
  return route.fulfill({
    status: 206,
    contentType,
    headers: {
      'Content-Length': String(slice.length),
      'Content-Range': `bytes ${start}-${end}/${buffer.length}`,
      'Accept-Ranges': 'bytes',
    },
    body: slice,
  });
}

const key = (n: number) => '30000000-0000-4000-9000-' + String(n).padStart(12, '0');
const id = key(1),
  root = 'books/' + id;
const chapter = 'A day by the sea · يوم على البحر';
const chapterTwo = 'Autumn walk · نزهة الخريف';
const audioId = key(81);
const videoId = key(82);

const pages = Array.from({ length: 8 }, (_, i) => ({
  id: key(40 + i),
  schema: 2,
  width: 800,
  height: 1132,
  background: i % 2 ? '#fffdfa' : '#fff5e3',
  chapter: i < 5 ? chapter : chapterTwo,
  sourceMemory: i === 0 ? key(1) : null,
  details: { chapterId: i < 5 ? key(9) : key(10) },
  elements: [
    {
      id: key(50 + i),
      layer: 0,
      kind: 'photo',
      media: key(20 + i),
      sourceField: i === 0 ? 'photo' : null,
      x: 70,
      y: 70,
      width: 660,
      height: 540,
      style: { fit: 'cover', radius: 18 },
    },
    {
      id: key(60 + i),
      layer: 1,
      kind: 'text',
      text: i < 5 ? chapter : chapterTwo,
      sourceField: i === 0 ? 'title' : null,
      x: 40,
      y: 650,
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
      y: 890,
      width: 100,
      height: 100,
      color: '#794B36',
      attachments: i === 0 ? [{ id: audioId, kind: 'audio' }] : [],
    },
    ...(i === 0
      ? [
          {
            id: key(78),
            layer: 3,
            kind: 'audio',
            media: audioId,
            icon: 'mic',
            x: 110,
            y: 890,
            width: 110,
            height: 110,
            color: '#794B36',
          },
          {
            id: key(79),
            layer: 4,
            kind: 'video',
            media: videoId,
            x: 580,
            y: 890,
            width: 130,
            height: 110,
            color: '#794B36',
          },
        ]
      : []),
  ],
}));

const catalogItems = [
  {
    id: key(201),
    kind: 'theme',
    published: true,
    english: 'Warm Linen',
    arabic: 'كتان دافئ',
    definition: JSON.stringify({ background: '#faf7f2', accent: '#794b36', text: '#30231c' }),
  },
  {
    id: key(202),
    kind: 'theme',
    published: true,
    english: 'Olive Keepsake',
    arabic: 'تذكار زيتوني',
    definition: JSON.stringify({ background: '#f2f4ec', accent: '#4f6242', text: '#263022' }),
  },
  {
    id: key(203),
    kind: 'theme',
    published: true,
    english: 'Evening Velvet',
    arabic: 'مخمل المساء',
    definition: JSON.stringify({ background: '#f6eff4', accent: '#7837ba', text: '#2e1d3b' }),
  },
  {
    id: key(204),
    kind: 'template',
    published: true,
    english: 'Editorial Spread',
    arabic: 'صفحة تحريرية',
    definition: JSON.stringify({ background: '#fff5e3', accent: '#b8893f' }),
  },
  {
    id: key(205),
    kind: 'template',
    published: true,
    english: 'Photo Collage',
    arabic: 'كولاج الصور',
    definition: JSON.stringify({ background: '#fffdfa', accent: '#794b36' }),
  },
  {
    id: key(206),
    kind: 'sticker',
    published: true,
    english: 'Golden Heart',
    arabic: 'قلب ذهبي',
    definition: JSON.stringify({ icon: 'heart', color: '#b8893f' }),
  },
  {
    id: key(207),
    kind: 'frame',
    published: true,
    english: 'Arch Frame',
    arabic: 'إطار مقوس',
    definition: JSON.stringify({ radius: 24, color: '#794b36' }),
  },
  {
    id: key(208),
    kind: 'decoration',
    published: true,
    english: 'Botanical Divider',
    arabic: 'فاصل نباتي',
    definition: JSON.stringify({ symbol: '❧', color: '#794b36' }),
  },
];

const design = {
  title: 'Summer · صيف',
  cover: key(20),
  pages,
  size: 'A4',
  language: 'ar',
  binding: {
    chapters: [
      { id: key(9), title: chapter },
      { id: key(10), title: chapterTwo },
    ],
    direction: 'rtl',
  },
};
const book = {
  id,
  version: 2,
  final: false,
  editions: 1,
  canUndo: false,
  canRedo: false,
  design,
};
const rows = Array.from({ length: 4 }, (_, j) => ({
  id: key(j + 1),
  version: 2,
  title: ['Summer · صيف', 'At the museum', 'سنة معًا', 'The garden'][j],
  final: j % 2 === 1,
  coverMediaId: key(20 + j),
  pageCount: 8,
  chapterCount: 2,
  updated: '2026-07-0' + (j + 1) + 'T18:30:00Z',
}));

type HubControls = {
  setRoom: (room: unknown) => void;
  setMedia: (media: unknown) => void;
  setPointer: (pointer: unknown) => void;
  push: (target: string, ...args: unknown[]) => void;
};

type PrepareResult = {
  readyExport: () => void;
  setConflictMode: (on: boolean) => void;
  setQrKind: (kind: 'book' | 'audio') => void;
  hub: HubControls;
};

async function prepare(page: Page): Promise<PrepareResult> {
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

  let releasing = false;
  let conflictMode = false;
  let bookVersion = 2;
  let qrKind: 'book' | 'audio' = 'audio';
  let currentRoom: unknown = null;
  let currentMedia: unknown = null;
  let currentPointer: unknown = null;
  let nextConn = 0;
  const RS = '\u001e';
  type Conn = { queue: string[]; wake?: () => void; firstGet: boolean; bookSub: boolean };
  const conns = new Map<string, Conn>();

  const enqueueTo = (c: Conn, frame: Record<string, unknown>) => {
    c.queue.push(JSON.stringify(frame) + RS);
    const w = c.wake;
    c.wake = undefined;
    if (w) w();
  };
  const broadcastBook = (frame: Record<string, unknown>) => {
    for (const c of conns.values()) {
      if (c.bookSub) enqueueTo(c, frame);
    }
  };

  const hub: HubControls = {
    setRoom: (r) => {
      currentRoom = r;
      broadcastBook({ type: 1, target: 'reading', arguments: [id, r] });
    },
    setMedia: (m) => {
      currentMedia = m;
      broadcastBook({ type: 1, target: 'readingMedia', arguments: [id, m] });
    },
    setPointer: (p) => {
      currentPointer = p;
      broadcastBook({ type: 1, target: 'pointer', arguments: [id, p] });
    },
    push: (target, ...args) => {
      broadcastBook({ type: 1, target, arguments: args });
    },
  };

  const firstPage = pages[0];
  const proposedSourcePage = firstPage
    ? {
        ...firstPage,
        elements: firstPage.elements.map((e) =>
          e.kind === 'text' ? { ...e, text: 'Updated sea breeze · نسيم البحر المحدّث' } : e,
        ),
      }
    : null;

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
    ['books/generation/jobs/' + key(101) + '/proposals']: {
      choices: [{ style: 'balanced', design, warnings: [] }],
    },
    ['books/generation/jobs/' + key(101) + '/accept']: { id },
    'books/playback': {
      requiresGesture: true,
      exclusiveAudio: true,
      pauseSoundtrackDuringPageAudio: true,
      resumePreviousSoundtrack: true,
    },
    exports: { id: key(102) },
    [root]: book,
    books: rows,
    'books/search': rows,
    'books/generation/jobs': [],
    catalog: catalogItems,
    categories: [],
    media: [
      ...pages.map((_, i) => ({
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
      {
        id: audioId,
        scope: 'shared',
        mime: 'audio/mpeg',
        kind: 'audio',
        size: MP3_NOISE.length,
        width: 0,
        height: 0,
        version: 1,
        seconds: 12,
        voice: true,
        created: '2026-05-06T12:05:00Z',
      },
      {
        id: videoId,
        scope: 'shared',
        mime: 'video/mp4',
        kind: 'video',
        size: MP4_CLIP.length,
        width: 640,
        height: 360,
        version: 1,
        seconds: 18,
        voice: false,
        created: '2026-05-06T12:10:00Z',
      },
    ],
    [root + '/manifest']: {
      ...book,
      title: design.title,
      binding: design.binding,
      pages: pages.map((p) => ({ id: p.id, width: p.width, height: p.height, chapter: p.chapter })),
    },
    [root + '/revisions']: [
      {
        number: 1,
        author: userId,
        authorName: 'Layla',
        action: 'finalize',
        edition: 1,
        recorded: '2026-06-14T15:00:00Z',
      },
      {
        number: 2,
        author: userId,
        authorName: 'Omar',
        action: 'save',
        edition: null,
        recorded: '2026-07-02T19:45:00Z',
      },
    ],
    [root + '/revisions/1']: { ...design, title: 'First draft · المسودة الأولى' },
    [root + '/revisions/2']: design,
    [root + '/versions/compare']: [
      { kind: 'book', change: 'modified', fields: ['title'] },
      { kind: 'page', change: 'modified', fields: ['elements'] },
    ],
    [root + '/activities']: [
      { id: key(301), action: 'book.created', at: '2026-06-14T14:50:00Z' },
      { id: key(302), action: 'book.updated', at: '2026-07-02T19:45:00Z' },
    ],
    [root + '/quality']: [],
    ...(firstPage && proposedSourcePage
      ? {
          [root + '/pages/' + firstPage.id + '/source']: {
            version: 2,
            sourceVersion: 3,
            current: firstPage,
            proposed: proposedSourcePage,
          },
        }
      : {}),
    ['exports/books/' + id]: [],
    memories: {
      items: rows.map((b, n) => ({ ...b, primary: b.coverMediaId, date: '2026-07-0' + (n + 1) })),
    },
    ...Object.fromEntries(pages.map((p) => [root + '/pages/' + p.id, p])),
  };

  await page.route('**/api/v1/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname.slice('/api/v1/'.length);

    // Deterministic per-connection SignalR LongPolling mock for live hub exercises.
    if (path === 'live/negotiate') {
      const cid = 'sim-' + ++nextConn;
      conns.set(cid, { queue: [], firstGet: true, bookSub: false });
      await route.fulfill({
        json: {
          negotiateVersion: 1,
          connectionId: cid,
          connectionToken: cid,
          availableTransports: [{ transport: 'LongPolling', transferFormats: ['Text'] }],
        },
      });
      return;
    }
    if (path === 'live') {
      const cid = url.searchParams.get('id') ?? '';
      const conn = conns.get(cid);
      if (req.method() === 'DELETE') {
        if (conn?.wake) conn.wake();
        conns.delete(cid);
        await route.fulfill({ status: 204, body: '' });
        return;
      }
      if (!conn) {
        await route.fulfill({ status: 404, body: '' });
        return;
      }
      if (req.method() === 'POST') {
        const raw = req.postData() ?? '';
        for (const chunk of raw.split(RS).filter(Boolean)) {
          const msg = JSON.parse(chunk) as {
            protocol?: string;
            type?: number;
            invocationId?: string;
            target?: string;
            arguments?: unknown[];
          };
          if (msg.protocol) {
            enqueueTo(conn, {});
            continue;
          }
          if (msg.type === 1 && msg.invocationId) {
            let result: unknown = null;
            if (msg.target === 'Subscribe' || msg.target === 'SubscribeMemory') {
              conn.bookSub = true;
              result = 2;
            } else if (msg.target === 'ReadTogether') result = currentRoom;
            else if (msg.target === 'ReadMedia') result = currentMedia;
            else if (msg.target === 'Point') result = currentPointer;
            enqueueTo(conn, { type: 3, invocationId: msg.invocationId, result });
          } else if (msg.type === 4 && msg.invocationId) {
            enqueueTo(conn, { type: 2, invocationId: msg.invocationId, item: 0 });
          }
        }
        await route.fulfill({ status: 200, body: '' });
        return;
      }
      if (req.method() === 'GET') {
        if (conn.firstGet) {
          conn.firstGet = false;
          await route.fulfill({ status: 200, contentType: 'text/plain', body: '' });
          return;
        }
        if (!conn.queue.length) {
          await new Promise<void>((resolve) => {
            const t = setTimeout(() => {
              conn.wake = undefined;
              resolve();
            }, 350);
            conn.wake = () => {
              clearTimeout(t);
              resolve();
            };
          });
        }
        const body = conn.queue.splice(0).join('');
        await route.fulfill({
          status: 200,
          contentType: 'text/plain',
          body: body || JSON.stringify({ type: 6 }) + RS,
        });
        return;
      }
    }

    if ((path === root + '/canvas' || path === root + '/pages') && req.method() === 'PUT') {
      if (conflictMode) {
        await route.fulfill({ status: 409, json: { code: 'book.version' } });
      } else {
        bookVersion++;
        await route.fulfill({ json: { id, version: bookVersion } });
      }
      return;
    }
    if (path === root && req.method() === 'GET' && conflictMode) {
      await route.fulfill({
        json: {
          ...book,
          version: bookVersion + 1,
          design: { ...design, title: 'Partner title · عنوان الشريك' },
        },
      });
      return;
    }
    if (path === 'qr/' + key(110)) {
      await route.fulfill({
        json:
          qrKind === 'audio'
            ? { id: audioId, kind: 'media', version: 1 }
            : { id, kind: 'book', version: 1 },
      });
      return;
    }
    if (path === 'books/generation/jobs' && req.method() === 'POST') {
      await route.fulfill({ json: { id: key(101) } });
    } else if (path === 'exports/' + key(102) + '/download') {
      await route.fulfill({
        status: 200,
        contentType: 'application/pdf',
        body: Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n'),
      });
    } else if (path === 'exports/' + key(102)) {
      await route.fulfill({
        json: {
          id: key(102),
          kind: 'pdf',
          state: releasing ? 'ready' : 'queued',
          until: '2033-02-01T12:00:00Z',
        },
      });
    } else if (path === 'media/' + audioId) {
      await fulfillRange(route, MP3_NOISE, 'audio/mpeg');
    } else if (path === 'media/' + videoId) {
      if (url.searchParams.get('playback') === 'true') {
        await fulfillRange(route, MP4_CLIP, 'video/mp4');
      } else {
        await route.fulfill({
          contentType: 'image/jpeg',
          body: Buffer.from(photos[0] ?? '', 'base64'),
        });
      }
    } else if (path.startsWith('media/') && path.endsWith('/metadata')) {
      const mid = path.split('/')[1] ?? '';
      await route.fulfill({
        json:
          mid === audioId
            ? { id: mid, mime: 'audio/mpeg', width: 0, height: 0, version: 1 }
            : mid === videoId
              ? { id: mid, mime: 'video/mp4', width: 640, height: 360, version: 1 }
              : { id: mid, mime: 'image/jpeg', width: 3000, height: 2000, version: 1 },
      });
    } else if (path.startsWith('media/')) {
      const n = Number(path.split('/')[1]?.slice(-1)) || 0;
      await route.fulfill({
        contentType: 'image/jpeg',
        body: Buffer.from(photos[n % 4] ?? '', 'base64'),
      });
    } else {
      await route.fulfill({ json: fixture[path] ?? [] });
    }
  });
  await page.goto('/');
  await mockLogin(page);
  return {
    readyExport: () => {
      releasing = true;
    },
    setConflictMode: (on: boolean) => {
      conflictMode = on;
    },
    setQrKind: (k: 'book' | 'audio') => {
      qrKind = k;
    },
    hub,
  };
}

async function go(page: Page, path: string, ready: string) {
  expect(await page.evaluate((p) => window.ocProof.navigate('/app/' + p), path)).toBe(true);
  await expect(page.locator(ready).first()).toBeVisible();
}

for (const locale of ['en', 'ar'])
  test('Book surfaces and private note isolation in ' + locale, async ({ page }) => {
    test.setTimeout(240000);
    const capture = process.env['OC_BOOK_PROOF'] === '1';
    const captureDir = process.env['OC_BOOK_PROOF_DIR'] || 'docs/ui-ux/screenshots/phase05-1';
    if (capture) await mkdir(captureDir, { recursive: true });
    const env = await prepare(page);
    await go(page, 'books', 'oc-library .shelf .tile');
    if (locale === 'ar') await page.getByTestId('language').click();
    await expect(page.locator('html')).toHaveAttribute('dir', locale === 'ar' ? 'rtl' : 'ltr');

    const landmarksLog: Record<string, unknown> = {};

    async function proof(frame: string, holdDrag = false) {
      const reference: Record<string, [number, number]> = {
        '07D': [1586, 992],
        '12D': [1200, 840],
        '16D': [1200, 840],
      };
      const original =
        reference[frame] ?? (/^(0[1-6]|10|13)D$/.test(frame) ? ([1536, 1024] as const) : null);
      const viewports: readonly (readonly [number, number])[] = holdDrag
        ? [...(original ? [original] : []), [1440, 960], [390, 844]]
        : [
            ...(original ? [original] : []),
            [1440, 960],
            [390, 844],
            [320, 700],
            [768, 1024],
            [1024, 768],
            [844, 390],
            [820, 1024],
          ];
      for (const [width, height] of viewports) {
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
            .toEqual({ paper: '#fff5e3', primary: '#4f46e5', small: [] });
        }
        if (holdDrag) {
          const spread = page.locator('oc-book-reader .spread');
          const box = await spread.boundingBox();
          if (box) {
            const startX = box.x + box.width * 0.14;
            const endX = box.x + box.width * 0.62;
            const y = box.y + box.height * 0.72;
            await page.mouse.move(startX, y);
            await page.mouse.down();
            await page.mouse.move(endX, y, { steps: 6 });
            await expect(spread).toHaveAttribute('data-turn-state', 'dragging');
          }
        }
        if (capture && (width === 1440 || width === 390 || width === original?.[0])) {
          await page.screenshot({
            path: join(captureDir, frame + '-' + locale + '-' + width + '.png'),
            animations: 'disabled',
          });
          if (width === (original?.[0] ?? 390)) {
            landmarksLog[frame + '-' + locale] = await page.evaluate(() => ({
              w: innerWidth,
              h: innerHeight,
              overflow: document.documentElement.scrollWidth - innerWidth,
              hasSidebar: !!document.querySelector('oc-navigation-frame > .frame > aside'),
            }));
          }
        }
        if (holdDrag) {
          await page.mouse.move(10, 10);
          await page.mouse.up();
        }
      }
    }

    // 01D–06D, 18R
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
    await expect(page.locator('oc-wizard oc-scene').first()).toBeVisible();
    await proof('06D');
    await page.locator('oc-wizard footer .primary').click();
    await expect(page.locator('oc-wizard article.choices')).toBeVisible();
    await proof('18R');

    // 15R, 15C, 15L
    await go(page, root, 'oc-details oc-cover');
    await proof('15R');
    await go(page, root + '/versions', 'oc-versions input');
    await proof('15C');
    for (const checkbox of await page.locator('oc-versions input').all()) await checkbox.check();
    await page.locator('oc-versions .compare .primary').click();
    await expect(page.locator('.compare oc-scene')).toHaveCount(2);
    await proof('15L');

    // 13D, 14R, 14C, 14L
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
    env.readyExport();
    await expect(settings.locator('.good')).toBeVisible({ timeout: 20000 });
    await proof('14L');

    // Studio: 07D, 20R, 08R, 08L, 23R, 16D, 09R, 22R, 22C, 23L, 09C, 09L, 20C, 08C, 20L, 23C, 18C, 19R, 19L, 19C
    await go(page, root + '/studio', 'oc-studio .paper-wrap .hit');
    await expect(page.locator('oc-studio .tools.start')).toBeVisible();
    await proof('07D');
    await expect(page.locator('oc-studio .catalog-grid button').first()).toBeVisible();
    await proof('20R');
    const tools = page.locator('oc-studio .rail button');
    await tools.first().click();
    await expect(page.locator('oc-studio .tools')).toHaveCount(0);
    await proof('08R');
    await tools.first().click();
    const t = (k: keyof typeof enBooks) => (locale === 'ar' ? arBooks[k] : enBooks[k]);
    const insert = page.locator('oc-studio .tools.start');
    await insert.getByRole('button', { name: t('media'), exact: true }).click();
    const picker = page.locator('dialog[open]').getByTestId('media-picker-dialog');
    await expect(picker.locator('.tile-thumb img')).toHaveCount(9);
    await picker.locator('.tile-select').first().click();
    await expect(picker.locator('.tile-select').first()).toHaveAttribute('aria-pressed', 'true');
    await proof('08L');
    await picker.getByTestId('picker-cancel').click();
    await insert.getByRole('button', { name: t('record'), exact: true }).click();
    await expect(page.locator('dialog[open] oc-voice-recorder')).toBeVisible();
    await proof('23R');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: t('qr'), exact: true }).click();
    await expect(page.locator('dialog[open] oc-qr-designer')).toBeVisible();
    await proof('16D');
    await page.keyboard.press('Escape');
    await tools.nth(3).click();
    await proof('09R');
    await page
      .getByRole('button', { name: t('renameChapter'), exact: true })
      .first()
      .focus();
    await proof('22C');
    await page.locator('oc-studio .tools.end select').first().focus();
    await proof('23L');
    // 22R: Cover editor (switch to Front Cover)
    await page.getByRole('button', { name: t('front'), exact: true }).click();
    await expect(page.locator('oc-studio .tools.end input[type=checkbox]').first()).toBeVisible();
    await proof('22R');
    // Return to page 2 (the original page 0 with all media elements)
    await page.locator('oc-studio .strip button').nth(1).click();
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
    await expect(page.locator('oc-studio .tools.end input[type=range]').first()).toBeVisible();
    await proof('08C');
    await page.locator('oc-studio .tools.end details[open] input[type=range]').first().focus();
    await page.getByRole('button', { name: t('crop'), exact: true }).click();
    await expect(page.locator('oc-studio .crop-grid')).toBeVisible();
    await proof('20L');
    await page.getByRole('button', { name: t('cropCancel'), exact: true }).click();
    await page.locator('.paper-wrap [data-kind=note] .hit').press('Enter');
    await expect(page.locator('oc-studio textarea')).toHaveValue(/Until next summer/);
    await proof('23C');
    await page.getByRole('button', { name: t('review'), exact: true }).click();
    await expect(page.locator('oc-studio .tools.end input[type=checkbox]').first()).toBeVisible();
    await proof('18C');

    // 19R: Live partner pointer pushed via SignalR (canvas unobstructed)
    await page.keyboard.press('Escape');
    await expect(page.locator('oc-studio header')).toContainText(t('online'), { timeout: 6000 });
    env.hub.setPointer({
      page: pages[0]?.id,
      element: pages[0]?.elements[0]?.id,
      x: 0.62,
      y: 0.34,
      author: 'Nour',
    });
    await expect(page.locator('oc-studio .paper-wrap .peer')).toBeVisible({ timeout: 5000 });
    await proof('19R');

    // 19L: Source refresh side-by-side
    await tools.nth(3).click();
    await page.getByRole('button', { name: t('source'), exact: true }).click();
    await expect(page.locator('oc-studio .tools.end oc-scene')).toHaveCount(2);
    await proof('19L');

    // 19C: Conflict side-by-side + merged preview + local copy
    env.setConflictMode(true);
    await page.locator('oc-studio input.name').fill('My local title · تعديلي المحلي');
    await expect(page.locator('oc-studio .conflict')).toBeVisible({ timeout: 10000 });
    await proof('19C');
    env.setConflictMode(false);
    await page.locator('oc-studio .conflict button').nth(1).click();

    // Reader: 10D, 11R, 11C, 11L, 12D, 12M, 21R, 17R, 17C, 17L, 21C, 21L
    await go(page, root + '/read', 'oc-book-reader .paper');
    await proof('10D');
    await page.locator('oc-book-reader [data-kind=audio] button').first().click();
    await expect(page.locator('dialog[open] oc-player')).toBeVisible();
    await page.locator('dialog[open] oc-player button').first().click();
    await expect(page.locator('dialog[open] audio')).toBeVisible();
    await proof('11R');
    await page.keyboard.press('Escape');

    await page.locator('oc-book-reader [data-kind=video] button').first().click();
    await expect(page.locator('dialog[open] oc-player')).toBeVisible();
    await page.locator('dialog[open] oc-player button').first().click();
    await expect(page.locator('dialog[open] video')).toBeVisible();
    await proof('11C');
    await page.keyboard.press('Escape');

    await expect(page.locator('oc-book-reader')).not.toContainText('Until next summer');
    await page.locator('oc-book-reader [data-kind=note] button').first().click();
    await expect(page.locator('dialog[open] .letter')).toContainText('Until next summer');
    await proof('11L');
    await page.keyboard.press('Escape');

    // 12D & 12M: Curved pointer-driven page turn half-turn capture
    await proof('12D', true);
    await proof('12M', true);

    // 21R: Start shared reading modal
    await page.getByRole('button', { name: t('together'), exact: true }).click();
    await expect(page.locator('oc-book-reader dialog[open]')).toBeVisible();
    await proof('21R');
    await page.keyboard.press('Escape');

    // 17R: Invitation received
    const baseRoom = {
      id: key(500),
      revision: 2,
      page: pages[0]?.id,
      joined: false,
      sequence: 1,
      until: '2033-02-01T12:00:00Z',
      request: null,
    };
    env.hub.setRoom({ room: baseRoom, host: false, controls: false });
    await expect(page.locator('oc-book-reader .room button')).toBeVisible({ timeout: 6000 });
    await page.locator('oc-book-reader .room button').click();
    await expect(page.locator('oc-book-reader dialog[open]')).toBeVisible();
    await proof('17R');
    await page.keyboard.press('Escape');

    // 17C: Synchronized immersive session (dark) + media sync active
    env.hub.setRoom({
      room: { ...baseRoom, joined: true, sequence: 2 },
      host: false,
      controls: false,
    });
    env.hub.setMedia({
      session: key(500),
      optedIn: true,
      partnerOptedIn: true,
      active: true,
      sequence: 2,
      page: pages[0]?.id,
      element: key(78),
      state: 'paused',
      position: 0,
      updatedBy: null,
      at: '2026-07-02T20:00:00Z',
    });
    await expect(page.locator('oc-book-reader .sync-pill.active')).toBeVisible({ timeout: 6000 });
    await proof('17C');

    // 17L: Host controls (dark) with transfer control request
    env.hub.setRoom({
      room: { ...baseRoom, joined: true, sequence: 3, request: key(999) },
      host: true,
      controls: true,
    });
    await page.locator('oc-book-reader .room button').click();
    await expect(page.locator('oc-book-reader dialog[open]')).toBeVisible();
    await proof('17L');
    await page.keyboard.press('Escape');

    // 21C: Light reading session active
    await page.getByRole('button', { name: t('sessionThemeLight'), exact: true }).click();
    await expect(page.locator('oc-book-reader .reader.light')).toBeVisible();
    await proof('21C');

    // 21L: Light follower sheet
    env.hub.setRoom({
      room: { ...baseRoom, joined: true, sequence: 4, request: null },
      host: false,
      controls: false,
    });
    await page.locator('oc-book-reader .room button').click();
    await expect(page.locator('oc-book-reader dialog[open]')).toBeVisible();
    await proof('21L');
    await page.keyboard.press('Escape');

    // 22L: Panorama spread with 5mm fold guide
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
    await page.locator('oc-studio .tools.end button.panorama').click();
    const crop = page.locator('.panorama-preview');
    await expect(crop.locator('img')).toHaveCount(2);
    await expect(crop.locator('.fold')).toBeVisible();
    await expect(crop).toHaveAttribute('dir', 'rtl');
    await proof('22L');
    await page.keyboard.press('Escape');
    await expect(page.locator('.spread-editor')).toHaveCount(0);

    // 18L: Finalized edition
    await page.route('**/api/v1/' + root, (route) =>
      route.fulfill({ json: { ...book, final: true, editions: 2 } }),
    );
    await go(page, root, 'oc-details oc-cover');
    await go(page, root + '/studio', 'oc-studio h1');
    await proof('18L');

    // 16M: Private audio QR landing (with waveform + controls loaded)
    env.setQrKind('audio');
    await page.evaluate((code) => window.ocProof.navigate('/qr/' + code), key(110));
    await expect(page.locator('oc-scan oc-player')).toBeVisible();
    await page.locator('oc-scan oc-player button').first().click();
    await expect(page.locator('oc-scan audio')).toBeVisible();
    await proof('16M');

    if (process.env['OC_LANDMARKS_OUT']) {
      await writeFile(
        process.env['OC_LANDMARKS_OUT'] + '-' + locale + '.json',
        JSON.stringify(landmarksLog, null, 2),
      );
    }

    await page.evaluate(() => window.ocProof.logout());
    await expect(page.locator('oc-studio .paper')).toHaveCount(0);
    await expect(page.locator('oc-book-reader .paper')).toHaveCount(0);
  });

test('Studio, playback, curved page turn and private QR work across browsers @smoke', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const env = await prepare(page);
  await go(page, root + '/studio', 'oc-studio .paper-wrap .hit');
  await expect(page.locator('oc-studio .tools.start')).toBeVisible();
  // Custom Twilight prompt modal replaces native browser prompt() for Hidden message.
  await page
    .locator('oc-studio .tools.start')
    .getByRole('button', { name: 'Hidden message', exact: true })
    .click();
  await expect(page.getByTestId('oc-dialog')).toBeVisible();
  await page.getByTestId('oc-dialog-input').fill('A secret sunset promise');
  if (process.env['OC_BOOK_PROOF_DIR']) {
    await page.screenshot({
      path: join(process.env['OC_BOOK_PROOF_DIR'], 'studio-custom-note-dialog-en-1280.png'),
      animations: 'disabled',
    });
  }
  await page.getByTestId('oc-dialog-confirm').click();
  await expect(page.getByTestId('oc-dialog')).not.toBeVisible();
  await page.locator('oc-studio header button.history').first().click();
  // On 1280px laptop viewport, only one panel opens at a time; selecting text opens Edit + on-canvas handles.
  await page.locator('.paper-wrap [data-kind=text] .hit').click();
  await expect(page.locator('oc-studio .tools.end')).toBeVisible();
  await expect(page.locator('oc-studio .font-picker .font-choice')).toHaveCount(3);
  const seHandle = page.locator('oc-studio [data-handle="se"]');
  const rotHandle = page.locator('oc-studio [data-handle="rotate"]');
  await expect(seHandle).toBeVisible();
  await expect(rotHandle).toBeVisible();
  const seBox = await seHandle.boundingBox();
  if (!seBox) throw new Error('Resize handle missing');
  await page.mouse.move(seBox.x + seBox.width / 2, seBox.y + seBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(seBox.x + seBox.width / 2 + 28, seBox.y + seBox.height / 2 + 18, {
    steps: 4,
  });
  await page.mouse.up();
  await expect(page.locator('oc-studio header button.history').first()).toBeEnabled();
  const rotBox = await rotHandle.boundingBox();
  if (!rotBox) throw new Error('Rotate handle missing');
  await page.mouse.move(rotBox.x + rotBox.width / 2, rotBox.y + rotBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(rotBox.x + rotBox.width / 2 + 26, rotBox.y + rotBox.height / 2 + 6, {
    steps: 4,
  });
  await page.mouse.up();
  // Undo twice and let autosave settle before navigating to Reader.
  await page.locator('oc-studio header button.history').first().click();
  await page.locator('oc-studio header button.history').first().click();
  await expect(page.locator('oc-studio header [role=status]')).toHaveText('Saved', {
    timeout: 8000,
  });

  await go(page, root + '/read', 'oc-book-reader .paper');
  const spread = page.locator('oc-book-reader .spread');
  const status = page.locator('oc-book-reader footer [role=status]');
  await expect(status).toContainText('1 / 8');

  // Slow short drag (< 35% and velocity <= 0.55 px/ms) cancels cleanly in 180ms without changing pages.
  const box = await spread.boundingBox();
  if (!box) throw new Error('Spread missing');
  await page.mouse.move(box.x + box.width * 0.15, box.y + box.height * 0.7);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.7, { steps: 6 });
  await expect(spread).toHaveAttribute('data-turn-state', 'dragging');
  await page.waitForTimeout(380);
  await page.mouse.up();
  await expect(spread).toHaveAttribute('data-turn-state', 'idle', { timeout: 2000 });
  await expect(status).toContainText('1 / 8');

  // Committed drag (> 35%) advances to the next spread and settles cleanly.
  await page.mouse.move(box.x + box.width * 0.12, box.y + box.height * 0.7);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.62, box.y + box.height * 0.7, { steps: 8 });
  await expect(spread).toHaveAttribute('data-turn-state', 'dragging');
  await page.mouse.up();
  await expect(spread).toHaveAttribute('data-turn-state', 'idle', { timeout: 2000 });
  await expect(status).toContainText('3 / 8');
  // Return to page 1 for inline audio check.
  await page.keyboard.press('Home');
  await expect(status).toContainText('1 / 8');

  // Audio playback opens cleanly inside reader.
  await page.locator('oc-book-reader [data-kind=audio] button').first().click();
  await page.locator('dialog[open] oc-player button').first().click();
  await expect(page.locator('dialog[open] audio')).toBeVisible();
  await page.keyboard.press('Escape');

  // Direct Book Details -> Review & Finalize entry opens Studio directly on the Review panel.
  await go(page, root, 'oc-details oc-cover');
  await expect(page.getByTestId('book-review-finalize')).toBeVisible();
  if (process.env['OC_BOOK_PROOF_DIR']) {
    await page.screenshot({
      path: join(process.env['OC_BOOK_PROOF_DIR'], 'book-details-review-cta-en-1280.png'),
      animations: 'disabled',
    });
  }
  await page.getByTestId('book-review-finalize').click();
  await expect(page.locator('oc-studio .tools.end .checks')).toBeVisible();
  await page.locator('oc-studio .tools.end input[type=checkbox]').first().check();
  await expect(page.locator('oc-studio .tools.end button.primary')).toBeEnabled();

  // End-to-end PDF export creation, status polling, and real .pdf browser download.
  await go(page, root + '/export', 'oc-print oc-scene');
  await page.locator('oc-print .pane button.primary').click();
  await expect(page.locator('oc-print progress')).toBeVisible();
  env.readyExport();
  await expect(page.getByTestId('export-download-pdf')).toBeVisible({ timeout: 20000 });
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('export-download-pdf').click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/\.pdf$/i);

  // Private QR audio scan landing renders player only after auth.
  env.setQrKind('audio');
  await page.evaluate((code) => window.ocProof.navigate('/qr/' + code), key(110));
  await expect(page.locator('oc-scan oc-player')).toBeVisible();
  await page.evaluate(() => window.ocProof.logout());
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
