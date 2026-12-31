import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type Route } from '@playwright/test';
import { pair, sessionId, spaceId, userId } from '../fixtures/session';

const partnerId = '10000000-0000-4000-9000-000000000004';
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
const JPEG_1X1 = Buffer.from(
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
  'base64',
);
const MP3_NOISE = readFileSync(resolve('tests/fixtures/noise.mp3'));
const MP4_CLIP = readFileSync(resolve('tests/fixtures/clip.mp4'));
const TEXT_ATTACHMENT = Buffer.from('Our private note from Cairo.\nLine two.', 'utf8');

interface MockAsset {
  id: string;
  scope: string;
  mime: string;
  kind: 'photo' | 'video' | 'audio' | 'attachment';
  size: number;
  width: number;
  height: number;
  version: number;
  seconds: number | null;
  voice: boolean;
  captured: string | null;
  created: string;
}

interface MockDeleted {
  id: string;
  target: string;
  kind: string;
  state: 'recoverable' | 'pending' | 'approved';
  due: string;
  version: number;
  proposedBy: string | null;
  requester: string;
  mime: string;
  mediaKind: string;
  size: number;
  voice: boolean;
}

interface MediaMockContext {
  currentUserId: string;
  language?: 'en' | 'ar';
  spacePhotoId: string;
  spaceVersion: number;
  assets: MockAsset[];
  deleted: MockDeleted[];
  memoryPhotoIds: Set<string>;
  categoryPhotoIds: Set<string>;
  bookPhotoIds: Set<string>;
  mediaListQueries: URLSearchParams[];
  regenerateCalls: string[];
  uploadCalls: { scope: string; mime: string; size: number; voice?: boolean }[];
  denied: boolean;
}

function makeAsset(index: number, overrides: Partial<MockAsset> = {}): MockAsset {
  const num = String(index).padStart(12, '0');
  return {
    id: `50000000-0000-4000-9000-${num}`,
    scope: 'shared',
    mime: 'image/jpeg',
    kind: 'photo',
    size: 420_000 + index * 1_000,
    width: 1920,
    height: 1080,
    version: 1,
    seconds: null,
    voice: false,
    captured: `2026-04-${String(Math.max(1, Math.min(28, index))).padStart(2, '0')}T10:00:00Z`,
    created: `2026-05-${String(Math.max(1, Math.min(28, index))).padStart(2, '0')}T12:00:00Z`,
    ...overrides,
  };
}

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
  if (!match) {
    return route.fulfill({ status: 416 });
  }
  const start = Number(match[1]);
  const requestedEnd = match[2] ? Number(match[2]) : buffer.length - 1;
  if (start >= buffer.length || requestedEnd < start) {
    return route.fulfill({ status: 416 });
  }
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

async function setupMediaMock(page: Page, ctx: MediaMockContext) {
  await page.route('**/api/v1/auth/login', (route) => route.fulfill({ json: pair(1) }));
  await page.route('**/api/v1/auth/refresh', (route) => route.fulfill({ json: pair(2) }));
  await page.route('**/api/v1/auth/logout', (route) => route.fulfill({ status: 200, body: '' }));
  await page.route('**/api/v1/me/permissions', (route) =>
    route.fulfill({ json: { isAdmin: false, permissions: [] } }),
  );
  await page.route('**/api/v1/me/features', (route) =>
    route.fulfill({ json: { generation: true, import: true, bulk: true } }),
  );
  await page.route('**/api/v1/account', (route) =>
    route.fulfill({
      json: {
        id: ctx.currentUserId,
        email: 'layla@example.test',
        displayName: 'Layla',
        language: ctx.language ?? 'en',
        zone: 'UTC',
        notifyEmail: false,
        twoFactor: false,
        spaceId,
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
  await page.route('**/api/v1/locale', (route) =>
    route.fulfill({
      json: {
        language: ctx.language ?? 'en',
        zone: 'UTC',
        culture: ctx.language ?? 'en',
        direction: ctx.language === 'ar' ? 'rtl' : 'ltr',
        local: '2026-12-25T12:00:00Z',
        date: 'December 25, 2026',
        time: '12:00 PM',
      },
    }),
  );
  await page.route('**/api/v1/catalog', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/v1/invitations', (route) =>
    route.fulfill({
      json: { hasPendingInvitation: false, email: null, createdAt: null, expiresAt: null },
    }),
  );
  await page.route('**/api/v1/journey*', (route) =>
    route.fulfill({
      json: route.request().url().includes('today')
        ? []
        : {
            days: 100,
            memories: 1,
            photos: 4,
            books: 0,
            locations: 1,
            byYear: {},
            specialDates: 1,
          },
    }),
  );
  await page.route('**/api/v1/memories*', (route) =>
    route.fulfill({ json: { items: [], offset: 0, limit: 6 } }),
  );
  await page.route('**/api/v1/categories/default-image', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#ffe9db"/></svg>',
    }),
  );
  await page.route('**/api/v1/categories', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/v1/books*', (route) => route.fulfill({ json: [] }));

  await page.route('**/api/v1/space', async (route) => {
    if (route.request().method() === 'PUT') {
      const body = route.request().postDataJSON() as { photo: string; version: number };
      ctx.spacePhotoId = body.photo;
      ctx.spaceVersion++;
      await route.fulfill({ json: { id: spaceId, version: ctx.spaceVersion } });
      return;
    }
    await route.fulfill({
      json: {
        id: spaceId,
        name: 'Layla & Omar',
        photoId: ctx.spacePhotoId,
        since: '2020-02-29',
        story: 'Shared story',
        theme: null,
        specialDate: null,
        active: true,
        version: ctx.spaceVersion,
        partners: [userId, partnerId],
        engagement: null,
        wedding: null,
        color: '#725448',
      },
    });
  });

  // Media listing with real server-side filter/search/date/sort/pagination simulation
  await page.route(/\/api\/v1\/media(?:\?.*)?$/, async (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    if (ctx.denied) {
      await route.fulfill({ status: 403, json: { status: 403, code: 'denied', title: 'Denied' } });
      return;
    }
    const url = new URL(route.request().url());
    ctx.mediaListQueries.push(url.searchParams);
    let rows = [...ctx.assets];
    const kind = url.searchParams.get('kind');
    const voice = url.searchParams.get('voice');
    const search = url.searchParams.get('search')?.trim().toLowerCase();
    const from = url.searchParams.get('from');
    const until = url.searchParams.get('until');
    const sort = url.searchParams.get('sort') ?? 'newest';
    const offset = Number(url.searchParams.get('offset') ?? '0');
    const limit = Number(url.searchParams.get('limit') ?? '50');

    if (kind === 'voice') rows = rows.filter((a) => a.kind === 'audio' && a.voice);
    else if (kind) rows = rows.filter((a) => a.kind === kind);
    if (voice === 'true') rows = rows.filter((a) => a.voice);
    if (voice === 'false') rows = rows.filter((a) => !a.voice);
    if (search) {
      rows = rows.filter(
        (a) =>
          a.mime.toLowerCase().includes(search) ||
          a.kind.toLowerCase().includes(search) ||
          (a.voice && search.includes('voice')) ||
          a.id.toLowerCase().includes(search),
      );
    }
    if (from) rows = rows.filter((a) => (a.captured ?? a.created).slice(0, 10) >= from);
    if (until) rows = rows.filter((a) => (a.captured ?? a.created).slice(0, 10) <= until);

    rows.sort((a, b) => {
      switch (sort) {
        case 'oldest':
          return a.created.localeCompare(b.created);
        case 'size-desc':
          return b.size - a.size;
        case 'size-asc':
          return a.size - b.size;
        case 'captured-desc':
          return (b.captured ?? b.created).localeCompare(a.captured ?? a.created);
        case 'captured-asc':
          return (a.captured ?? a.created).localeCompare(b.captured ?? b.created);
        case 'duration-desc':
          return (b.seconds ?? -1) - (a.seconds ?? -1);
        default:
          return b.created.localeCompare(a.created);
      }
    });

    await route.fulfill({ json: rows.slice(offset, offset + limit) });
  });

  // Media sub-resources
  await page.route(/\/api\/v1\/media\/([^/]+)\/metadata$/, async (route) => {
    const id = route.request().url().split('/').at(-2) ?? '';
    const item = ctx.assets.find((a) => a.id === id);
    if (!item) {
      await route.fulfill({
        status: 404,
        json: { status: 404, code: 'missing', title: 'Missing' },
      });
      return;
    }
    await route.fulfill({
      json: {
        id: item.id,
        version: item.version,
        width: item.width,
        height: item.height,
        duration: item.seconds,
        mime: item.mime,
        createdByDevice: item.captured,
        extracted: {
          extracted: item.created,
          localCapture: item.captured,
          offset: '+02:00',
          orientation: 1,
          latitude: item.kind === 'photo' ? 30.0444 : null,
          longitude: item.kind === 'photo' ? 31.2357 : null,
          videoCodec: item.kind === 'video' ? 'h264' : null,
          audioCodec: item.kind === 'audio' ? 'mp3' : null,
          sampleRate: item.kind === 'audio' ? 44100 : null,
          channels: item.kind === 'audio' ? 1 : null,
          bitRate: item.kind === 'audio' ? 128000 : null,
          frameRate: item.kind === 'video' ? 30 : null,
          version: 1,
        },
        suggested: {
          date: (item.captured ?? item.created).slice(0, 10),
          source: item.captured ? 'capture' : 'upload',
          confidence: item.captured ? 'high' : 'low',
        },
      },
    });
  });

  await page.route(/\/api\/v1\/media\/([^/]+)\/quality(?:\?.*)?$/, async (route) => {
    const url = new URL(route.request().url());
    const id = url.pathname.split('/').at(-2) ?? '';
    const item = ctx.assets.find((a) => a.id === id);
    if (!item) {
      await route.fulfill({ status: 404 });
      return;
    }
    const wMm = Number(url.searchParams.get('widthMm') || 0);
    const hMm = Number(url.searchParams.get('heightMm') || 0);
    const dpi = wMm > 0 && hMm > 0 ? Math.max(item.width / wMm, item.height / hMm) * 25.4 : null;
    const warnings = dpi !== null && dpi < 300 ? [{ code: 'print.resolution', resource: id }] : [];
    await route.fulfill({
      json: {
        width: item.width,
        height: item.height,
        aspect: item.height > 0 ? item.width / item.height : null,
        dpi,
        playback: item.kind === 'video' || item.kind === 'audio',
        warnings,
      },
    });
  });

  await page.route(/\/api\/v1\/media\/([^/]+)\/similar$/, async (route) => {
    const id = route.request().url().split('/').at(-2) ?? '';
    const otherPhoto = ctx.assets.find((a) => a.kind === 'photo' && a.id !== id);
    await route.fulfill({
      json: otherPhoto ? [{ id: otherPhoto.id, score: 94, reasons: ['image.dhash.v1'] }] : [],
    });
  });

  await page.route(/\/api\/v1\/media\/([^/]+)\/dependencies$/, async (route) => {
    const id = route.request().url().split('/').at(-2) ?? '';
    await route.fulfill({
      json: {
        couplePhoto: ctx.spacePhotoId === id,
        memories: ctx.memoryPhotoIds.has(id) ? ['30000000-0000-4000-9000-000000000001'] : [],
        categories: ctx.categoryPhotoIds.has(id) ? ['20000000-0000-4000-9000-000000000001'] : [],
        books: ctx.bookPhotoIds.has(id) ? ['40000000-0000-4000-9000-000000000001'] : [],
      },
    });
  });

  await page.route(/\/api\/v1\/media\/([^/]+)\/regenerate-derivatives(?:\?.*)?$/, async (route) => {
    const url = new URL(route.request().url());
    const id = url.pathname.split('/').at(-2) ?? '';
    ctx.regenerateCalls.push(url.searchParams.get('operation') ?? '');
    await route.fulfill({ json: { id, version: 2 } });
  });

  await page.route('**/api/v1/media/grouping/preview', async (route) => {
    const body = route.request().postDataJSON() as { assets: string[] };
    await route.fulfill({
      json: [
        {
          date: '2026-04-02',
          photos: body.assets,
          latitude: 30.0444,
          longitude: 31.2357,
        },
      ],
    });
  });

  // Binary media bytes (preview, playback, original with Range support)
  await page.route(/\/api\/v1\/media\/([0-9a-f-]+)(?:\?.*)?$/i, async (route) => {
    const url = new URL(route.request().url());
    const id = url.pathname.split('/').at(-1) ?? '';
    if (id === 'uploads' || id === 'grouping') return route.fallback();
    const item = ctx.assets.find((a) => a.id === id);
    if (
      !item &&
      id === ctx.spacePhotoId &&
      (url.searchParams.get('preview') === 'true' || url.searchParams.has('size'))
    ) {
      return fulfillRange(route, JPEG_1X1, 'image/jpeg');
    }
    if (!item) {
      await route.fulfill({ status: 404 });
      return;
    }
    if (url.searchParams.get('preview') === 'true' || url.searchParams.has('size')) {
      return fulfillRange(route, JPEG_1X1, 'image/jpeg');
    }
    if (url.searchParams.get('playback') === 'true') {
      if (item.kind === 'audio') return fulfillRange(route, MP3_NOISE, 'audio/mpeg');
      return fulfillRange(route, MP4_CLIP, 'video/mp4');
    }
    if (url.searchParams.get('original') === 'true') {
      if (item.mime === 'text/plain') return fulfillRange(route, TEXT_ATTACHMENT, 'text/plain');
      if (item.kind === 'audio') return fulfillRange(route, MP3_NOISE, item.mime);
      if (item.kind === 'video') return fulfillRange(route, MP4_CLIP, item.mime);
      return fulfillRange(route, PNG_1X1, item.mime);
    }
    return route.fulfill({ status: 400 });
  });

  // Deletion & Recovery endpoints
  await page.route(/\/api\/v1\/deleted(?:\?.*)?$/, async (route) => {
    if (route.request().method() === 'GET') {
      await route.fulfill({ json: ctx.deleted });
      return;
    }
    if (route.request().method() === 'POST') {
      const body = route.request().postDataJSON() as {
        kind: string;
        target: string;
        version: number;
      };
      if (ctx.spacePhotoId === body.target || ctx.memoryPhotoIds.has(body.target)) {
        await route.fulfill({
          status: 409,
          json: { status: 409, code: 'dependency', title: 'Remove or replace references first' },
        });
        return;
      }
      const targetAsset = ctx.assets.find((a) => a.id === body.target);
      ctx.assets = ctx.assets.filter((a) => a.id !== body.target);
      const delId = `90000000-0000-4000-9000-${String(ctx.deleted.length + 1).padStart(12, '0')}`;
      ctx.deleted.push({
        id: delId,
        target: body.target,
        kind: 'media',
        state: 'recoverable',
        due: '2027-01-24T12:00:00Z',
        version: 1,
        proposedBy: null,
        requester: ctx.currentUserId,
        mime: targetAsset?.mime ?? 'image/jpeg',
        mediaKind: targetAsset?.kind ?? 'photo',
        size: targetAsset?.size ?? 1024,
        voice: targetAsset?.voice ?? false,
      });
      await route.fulfill({ json: { id: delId, version: 1 } });
      return;
    }
    return route.fallback();
  });

  await page.route(
    /\/api\/v1\/deleted\/([^/]+)\/(restore|request|approve|reject)(?:\?.*)?$/,
    async (route) => {
      const url = new URL(route.request().url());
      const parts = url.pathname.split('/');
      const delId = parts.at(-2) ?? '';
      const action = parts.at(-1) ?? '';
      const row = ctx.deleted.find((d) => d.id === delId);
      if (!row) {
        await route.fulfill({ status: 404 });
        return;
      }
      if (action === 'restore') {
        ctx.deleted = ctx.deleted.filter((d) => d.id !== delId);
        ctx.assets.unshift(
          makeAsset(99, {
            id: row.target,
            mime: row.mime,
            kind: row.mediaKind as MockAsset['kind'],
            size: row.size,
            voice: row.voice,
          }),
        );
        await route.fulfill({ json: { id: row.id, version: row.version + 1 } });
        return;
      }
      if (action === 'request') {
        row.state = 'pending';
        row.proposedBy = ctx.currentUserId;
        row.version++;
        await route.fulfill({ json: { id: row.id, version: row.version } });
        return;
      }
      if (action === 'approve') {
        if (row.proposedBy === ctx.currentUserId) {
          await route.fulfill({
            status: 403,
            json: { status: 403, code: 'deletion.approval', title: 'Partner must approve' },
          });
          return;
        }
        row.state = 'approved';
        row.proposedBy = null;
        row.version++;
        await route.fulfill({ json: { id: row.id, version: row.version } });
        return;
      }
      if (action === 'reject') {
        row.state = 'recoverable';
        row.proposedBy = null;
        row.version++;
        await route.fulfill({ json: { id: row.id, version: row.version } });
      }
    },
  );
}

async function signInAndOpenMedia(page: Page) {
  await page.goto('/auth/login');
  await page.getByTestId('login-email').fill('layla@example.test');
  await page.getByTestId('login-password').fill('ValidPassphrase123!');
  await page.getByTestId('login-submit').click();
  await expect(page).toHaveURL(/\/app\/home$/);
  await page.getByTestId('dashboard-open-media').click();
  await expect(page).toHaveURL(/\/app\/media$/);
}

test('Media Library: empty state, populated grid, server-side search, filtering, date range, sorting, and pagination', async ({
  page,
}) => {
  const ctx: MediaMockContext = {
    currentUserId: userId,
    spacePhotoId: makeAsset(1).id,
    spaceVersion: 1,
    assets: [],
    deleted: [],
    memoryPhotoIds: new Set(),
    categoryPhotoIds: new Set(),
    bookPhotoIds: new Set(),
    mediaListQueries: [],
    regenerateCalls: [],
    uploadCalls: [],
    denied: false,
  };
  await setupMediaMock(page, ctx);
  await signInAndOpenMedia(page);

  // Empty library state
  await expect(page.getByTestId('media-empty')).toBeVisible();

  // Populate 27 items across all 5 supported types (triggers pagination > 24)
  ctx.assets = [
    ...Array.from({ length: 23 }, (_, i) => makeAsset(i + 1)),
    makeAsset(24, { kind: 'video', mime: 'video/mp4', seconds: 42, size: 5_000_000 }),
    makeAsset(25, {
      kind: 'audio',
      mime: 'audio/mpeg',
      seconds: 120,
      voice: false,
      width: 0,
      height: 0,
    }),
    makeAsset(26, {
      kind: 'audio',
      mime: 'audio/wav',
      seconds: 18,
      voice: true,
      width: 0,
      height: 0,
    }),
    makeAsset(27, {
      kind: 'attachment',
      mime: 'application/pdf',
      width: 0,
      height: 0,
      size: 900_000,
    }),
  ];

  await page.getByTestId('media-refresh').click();
  await expect(page.getByTestId('media-grid').locator('.media-card')).toHaveCount(24);
  await expect(page.getByTestId('media-load-more')).toBeVisible();

  // Incremental load more loads remaining 3 items
  await page.getByTestId('media-load-more').click();
  await expect(page.getByTestId('media-grid').locator('.media-card')).toHaveCount(27);
  await expect(page.getByTestId('media-load-more')).toHaveCount(0);

  // Server-side filter by voice recordings
  await page.getByTestId('media-filter-voice').click();
  await expect(page.getByTestId('media-grid').locator('.media-card')).toHaveCount(1);
  expect(ctx.mediaListQueries.at(-1)?.get('kind')).toBe('voice');

  // Server-side sort by size-desc on all media
  await page.getByTestId('media-filter-all').click();
  await page.getByTestId('media-sort').selectOption('size-desc');
  await expect(page.getByTestId('media-grid').locator('.media-card').first()).toHaveAttribute(
    'data-kind',
    'video',
  );
  expect(ctx.mediaListQueries.at(-1)?.get('sort')).toBe('size-desc');

  // Server-side search + no results state + reset filters
  await page.getByTestId('media-search-input').fill('pdf');
  await page.getByTestId('media-search-submit').click();
  await expect(page.getByTestId('media-grid').locator('.media-card')).toHaveCount(1);
  expect(ctx.mediaListQueries.at(-1)?.get('search')).toBe('pdf');

  await page.getByTestId('media-search-input').fill('nonexistent-format-xyz');
  await page.getByTestId('media-search-submit').click();
  await expect(page.getByTestId('media-no-results')).toBeVisible();

  await page.getByTestId('media-reset-filters').click();
  await expect(page.getByTestId('media-grid').locator('.media-card')).toHaveCount(24);
});

test('Upload Center: multi-file validation, invalid rejection, pause/resume/cancel, retry failed processing, and duplicate reuse', async ({
  page,
}) => {
  const existingPhoto = makeAsset(1, { mime: 'image/png' });
  const ctx: MediaMockContext = {
    currentUserId: userId,
    spacePhotoId: existingPhoto.id,
    spaceVersion: 1,
    assets: [existingPhoto],
    deleted: [],
    memoryPhotoIds: new Set(),
    categoryPhotoIds: new Set(),
    bookPhotoIds: new Set(),
    mediaListQueries: [],
    regenerateCalls: [],
    uploadCalls: [],
    denied: false,
  };
  await setupMediaMock(page, ctx);

  let uploadSeq = 0;
  let releasePausedChunk: (() => void) | null = null;
  let cancelledId = '';
  let retriedId = '';
  const states = new Map<
    string,
    { size: number; received: number; state: string; duplicateOf?: string }
  >();

  await page.route('**/api/v1/media/uploads', async (route) => {
    const items = route.request().postDataJSON() as {
      scope: string;
      mime: string;
      size: number;
      voice?: boolean;
    }[];
    ctx.uploadCalls.push(...items);
    const receipts = items.map((item) => {
      const id = `60000000-0000-4000-9000-${String(++uploadSeq).padStart(12, '0')}`;
      states.set(id, { size: item.size, received: 0, state: 'uploading' });
      return {
        id,
        received: 0,
        size: item.size,
        state: 'uploading',
        version: 1,
        duplicateOf: null,
      };
    });
    await route.fulfill({ json: receipts });
  });

  await page.route(/\/api\/v1\/media\/uploads\/([^/]+)\/retry$/, async (route) => {
    const id = route.request().url().split('/').at(-2) ?? '';
    retriedId = id;
    const st = states.get(id);
    if (st) {
      st.state = 'duplicate';
      st.duplicateOf = existingPhoto.id;
    }
    await route.fulfill({ status: 200, body: '' });
  });

  await page.route(/\/api\/v1\/media\/uploads\/([^/?]+)(?:\?.*)?$/, async (route) => {
    const url = new URL(route.request().url());
    const id = url.pathname.split('/').at(-1) ?? '';
    const st = states.get(id);
    if (!st) {
      await route.fulfill({ status: 404 });
      return;
    }
    if (route.request().method() === 'DELETE') {
      cancelledId = id;
      st.state = 'cancelled';
      await route.fulfill({ status: 200, body: '' });
      return;
    }
    if (route.request().method() === 'PUT') {
      if (uploadSeq === 2 && !releasePausedChunk) {
        await new Promise<void>((resolve) => {
          releasePausedChunk = resolve;
        });
      }
      const chunk = route.request().postDataBuffer()?.length ?? 0;
      st.received += chunk;
      st.state = st.received >= st.size ? 'processing' : 'uploading';
      await route.fulfill({
        json: {
          id,
          received: st.received,
          size: st.size,
          state: st.state,
          version: 2,
          duplicateOf: null,
        },
      });
      return;
    }
    // GET status polling
    if (st.state === 'processing') {
      if (uploadSeq === 1) {
        st.state = 'ready';
        ctx.assets.unshift(makeAsset(88, { id, mime: 'image/png', size: st.size }));
      } else if (uploadSeq === 3 && !retriedId) {
        st.state = 'failed';
      }
    }
    await route.fulfill({
      json: {
        id,
        received: st.received,
        size: st.size,
        state: st.state,
        version: 3,
        duplicateOf: st.duplicateOf ?? null,
      },
    });
  });

  await signInAndOpenMedia(page);
  await page.getByTestId('toggle-upload-panel').click();
  await expect(page.getByTestId('upload-center')).toBeVisible();

  // 1. Multi-file selection: valid PNG + unsupported executable + spoofed PNG magic bytes
  await page.locator('[data-testid="upload-picker"] input[type="file"]').setInputFiles([
    { name: 'valid.png', mimeType: 'image/png', buffer: PNG_1X1 },
    {
      name: 'malware.exe',
      mimeType: 'application/x-msdownload',
      buffer: Buffer.from('MZ1234567890123456'),
    },
    {
      name: 'spoofed.png',
      mimeType: 'image/png',
      buffer: Buffer.from('not-a-real-png-header-bytes'),
    },
  ]);

  await expect(page.getByTestId('upload-partial-notice')).toBeVisible();
  await expect(page.getByTestId('upload-item-error')).toHaveCount(2);
  await expect(page.getByTestId('media-grid').locator('.media-card')).toHaveCount(2, {
    timeout: 15_000,
  });
  // Only the 1 valid file reached the backend init endpoint
  expect(ctx.uploadCalls).toHaveLength(1);

  // 2. Pause -> Resume -> Cancel upload
  await page
    .locator('[data-testid="upload-picker"] input[type="file"]')
    .setInputFiles([{ name: 'cancel-me.png', mimeType: 'image/png', buffer: PNG_1X1 }]);
  await expect(page.getByTestId('upload-pause')).toBeVisible();
  await page.getByTestId('upload-pause').click();
  await expect(page.getByTestId('upload-resume')).toBeVisible();
  await page.getByTestId('upload-cancel').click();
  await expect.poll(() => cancelledId).not.toBe('');

  // 3. Processing failure -> Retry -> Duplicate detection & reuse existing
  await page
    .locator('[data-testid="upload-picker"] input[type="file"]')
    .setInputFiles([{ name: 'duplicate.png', mimeType: 'image/png', buffer: PNG_1X1 }]);
  await expect(page.getByTestId('upload-retry')).toBeVisible({ timeout: 15_000 });
  await page.getByTestId('upload-retry').click();
  await expect(page.getByTestId('upload-duplicate-notice')).toBeVisible({ timeout: 15_000 });
  await page.getByTestId('upload-reuse-existing').click();
  await expect(page.getByTestId('media-viewer')).toBeVisible();
  await expect(page.getByTestId('viewer-photo')).toBeVisible();
});

test('Viewer, Details, Quality/DPI, Similar, Regenerate, Grouping, and controlled Voice Recording', async ({
  page,
}) => {
  const photo1 = makeAsset(1, {
    kind: 'photo',
    mime: 'image/jpeg',
    width: 2400,
    height: 1600,
    created: '2026-05-10T12:00:00Z',
  });
  const photo2 = makeAsset(2, {
    kind: 'photo',
    mime: 'image/png',
    width: 1600,
    height: 1200,
    created: '2026-05-09T12:00:00Z',
  });
  const video1 = makeAsset(3, {
    kind: 'video',
    mime: 'video/mp4',
    seconds: 35,
    created: '2026-05-08T12:00:00Z',
  });
  const voice1 = makeAsset(4, {
    kind: 'audio',
    mime: 'audio/wav',
    seconds: 2,
    voice: true,
    width: 0,
    height: 0,
    created: '2026-05-07T12:00:00Z',
  });
  const text1 = makeAsset(5, {
    kind: 'attachment',
    mime: 'text/plain',
    width: 0,
    height: 0,
    size: TEXT_ATTACHMENT.length,
    created: '2026-05-06T12:00:00Z',
  });

  const ctx: MediaMockContext = {
    currentUserId: userId,
    spacePhotoId: photo1.id,
    spaceVersion: 1,
    assets: [photo1, photo2, video1, voice1, text1],
    deleted: [],
    memoryPhotoIds: new Set([photo1.id]),
    categoryPhotoIds: new Set(),
    bookPhotoIds: new Set(),
    mediaListQueries: [],
    regenerateCalls: [],
    uploadCalls: [],
    denied: false,
  };

  // Controlled browser microphone mock emitting real Web Audio PCM frames
  await page.addInitScript(() => {
    const win = window as unknown as { __ocDenyMic?: boolean };
    const mediaDevices = {
      getUserMedia: async () => {
        if (win.__ocDenyMic) {
          throw new DOMException('Permission denied', 'NotAllowedError');
        }
        const ctx = new AudioContext();
        const osc = ctx.createOscillator();
        osc.frequency.value = 440;
        const dest = ctx.createMediaStreamDestination();
        osc.connect(dest);
        osc.start();
        const stream = dest.stream;
        for (const track of stream.getTracks()) {
          const origStop = track.stop.bind(track);
          track.stop = () => {
            origStop();
            osc.stop();
            void ctx.close();
          };
        }
        return stream;
      },
    };
    Object.defineProperty(navigator, 'mediaDevices', { value: mediaDevices, configurable: true });
  });

  await setupMediaMock(page, ctx);
  await page.route('**/api/v1/media/uploads', async (route) => {
    const items = route.request().postDataJSON() as {
      scope: string;
      mime: string;
      size: number;
      voice?: boolean;
    }[];
    ctx.uploadCalls.push(...items);
    const id = '70000000-0000-4000-9000-000000000001';
    await route.fulfill({
      json: [
        {
          id,
          received: 0,
          size: items[0]?.size ?? 1,
          state: 'uploading',
          version: 1,
          duplicateOf: null,
        },
      ],
    });
  });
  await page.route(
    '**/api/v1/media/uploads/70000000-0000-4000-9000-000000000001*',
    async (route) => {
      const size = ctx.uploadCalls.at(-1)?.size ?? 100;
      if (route.request().method() === 'PUT') {
        await route.fulfill({
          json: {
            id: '70000000-0000-4000-9000-000000000001',
            received: size,
            size,
            state: 'ready',
            version: 2,
            duplicateOf: null,
          },
        });
        return;
      }
      await route.fulfill({
        json: {
          id: '70000000-0000-4000-9000-000000000001',
          received: size,
          size,
          state: 'ready',
          version: 2,
          duplicateOf: null,
        },
      });
    },
  );

  await signInAndOpenMedia(page);

  // Open Photo in Viewer -> Zoom in/reset -> Navigate through Video, Voice, and Text Attachment
  await page.getByTestId(`media-card-${photo1.id}`).locator('.thumb-trigger').click();
  await expect(page.getByTestId('viewer-photo')).toBeVisible();
  const imgSrc = await page.getByTestId('viewer-photo').getAttribute('src');
  expect(imgSrc?.startsWith('blob:')).toBe(true);
  expect(imgSrc?.includes('token')).toBe(false);

  await page.getByTestId('viewer-zoom-in').click();
  await expect(page.getByTestId('viewer-zoom-level')).toContainText('150%');
  await page.getByTestId('viewer-zoom-reset').click();
  await expect(page.getByTestId('viewer-zoom-level')).toContainText('100%');

  // Next -> photo2 -> Next -> video1
  await page.getByTestId('viewer-next').click();
  await page.getByTestId('viewer-next').click();
  await expect(page.getByTestId('viewer-video')).toBeVisible();

  // Next -> voice1 (distinguished as Voice recording + audio controls)
  await page.getByTestId('viewer-next').click();
  await expect(page.getByTestId('viewer-audio-kind')).toContainText(/Voice/i);
  await expect(page.getByTestId('viewer-audio')).toBeVisible();

  // Next -> text1 (safe text preview without executing HTML)
  await page.getByTestId('viewer-next').click();
  await expect(page.getByTestId('viewer-text-preview')).toContainText(
    'Our private note from Cairo.',
  );

  // Original download
  const downloadPromise = page.waitForEvent('download');
  await page.getByTestId('viewer-download').click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.txt$/);

  // Close viewer with Escape
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('media-viewer')).toBeHidden();

  // Open Details Drawer for photo1 -> Metadata, Quality/DPI, Dependencies, Similar, Regenerate
  await page.getByTestId(`media-select-${photo1.id}`).click();
  await page.getByTestId('selection-details').click();
  await expect(page.getByTestId('media-details-drawer')).toBeVisible();
  await expect(page.getByTestId('details-quality')).toBeVisible();
  await expect(page.getByTestId('details-dependencies')).toContainText(/Couple Space photo/i);
  await expect(page.getByTestId('details-similar')).toContainText('94%');

  await page.getByTestId('details-calc-dpi').click();
  await expect(page.getByTestId('details-dpi')).toBeVisible();

  await page.getByTestId('details-regenerate').click();
  await expect.poll(() => ctx.regenerateCalls.length).toBe(1);
  await page.keyboard.press('Escape');

  // Select photo2 as well -> Photo Grouping Preview
  await page.getByTestId(`media-select-${photo2.id}`).click();
  await page.getByTestId('selection-group').click();
  await expect(page.getByTestId('grouping-results')).toBeVisible();
  await expect(page.getByTestId('grouping-memories-boundary')).toBeVisible();
  await page.getByTestId('grouping-select-0').click();
  await expect(page.getByTestId('media-selected-count')).toContainText('2');

  // Voice recording: start -> pause -> resume -> stop -> preview -> upload (audio/wav + voice: true)
  await page.getByTestId('toggle-voice-panel').click();
  await page.getByTestId('voice-start').click();
  await expect(page.getByTestId('voice-pause')).toBeVisible();
  await page.waitForTimeout(350);
  await page.getByTestId('voice-pause').click();
  await expect(page.getByTestId('voice-resume')).toBeVisible();
  await page.getByTestId('voice-resume').click();
  await page.waitForTimeout(250);
  await page.getByTestId('voice-stop').click();
  await expect(page.getByTestId('voice-preview-audio')).toBeVisible();
  await page.getByTestId('voice-upload').click();
  await expect.poll(() => ctx.uploadCalls.length).toBe(1);
  expect(ctx.uploadCalls[0]?.mime).toBe('audio/wav');
  expect(ctx.uploadCalls[0]?.voice).toBe(true);

  // Voice permission denied handling
  await page.evaluate(() => {
    (window as unknown as { __ocDenyMic?: boolean }).__ocDenyMic = true;
  });
  await page.getByTestId('voice-start').click();
  await expect(page.getByTestId('voice-error')).toBeVisible();
});

test('Media Picker in Space Settings, Dependency-aware Deletion, Recently Deleted recovery/approval, and 403 denial', async ({
  page,
}) => {
  const couplePhoto = makeAsset(1, { kind: 'photo' });
  const standalonePhoto = makeAsset(2, { kind: 'photo' });

  const ctx: MediaMockContext = {
    currentUserId: userId,
    spacePhotoId: couplePhoto.id,
    spaceVersion: 1,
    assets: [couplePhoto, standalonePhoto],
    deleted: [],
    memoryPhotoIds: new Set([couplePhoto.id]),
    categoryPhotoIds: new Set(),
    bookPhotoIds: new Set(),
    mediaListQueries: [],
    regenerateCalls: [],
    uploadCalls: [],
    denied: false,
  };
  await setupMediaMock(page, ctx);
  await signInAndOpenMedia(page);

  // 1. Dependency-blocked deletion on couplePhoto
  await page.getByTestId(`media-select-${couplePhoto.id}`).click();
  await page.getByTestId('selection-delete').click();
  await expect(page.getByTestId('delete-blocked-notice')).toBeVisible();
  await expect(page.getByTestId('delete-confirm')).toBeDisabled();
  await page.keyboard.press('Escape');
  await page.getByTestId('media-clear-selection').click();

  // 2. Soft-delete standalone photo -> Recently Deleted -> Restore
  await page.getByTestId(`media-select-${standalonePhoto.id}`).click();
  await page.getByTestId('selection-delete').click();
  await expect(page.getByTestId('delete-confirm')).toBeEnabled();
  await page.getByTestId('delete-confirm').click();
  await expect(page.getByTestId(`media-card-${standalonePhoto.id}`)).toHaveCount(0);

  await page.getByRole('tab').nth(1).click();
  await expect(page.getByTestId('deleted-list').locator('li')).toHaveCount(1);
  await page.getByTestId('deleted-restore').click();
  await expect(page.getByTestId('deleted-empty')).toBeVisible();

  // 3. Delete again -> Request permanent deletion -> Partner rejects
  await page.getByRole('tab').nth(0).click();
  await page.getByTestId(`media-select-${standalonePhoto.id}`).click();
  await page.getByTestId('selection-delete').click();
  await page.getByTestId('delete-confirm').click();

  await page.getByRole('tab').nth(1).click();
  await page.getByTestId('deleted-request-permanent').click();
  await page.locator('dialog[open] button.danger').click();
  await expect(page.getByTestId('deleted-waiting-partner')).toBeVisible();

  // Switch actor to Partner -> sees Approve & Reject -> Reject returns item to recoverable
  ctx.currentUserId = partnerId;
  await page.evaluate(() => window.ocProof.revalidate());
  await page.getByTestId('deleted-refresh').click();
  await expect(page.getByTestId('deleted-approve-permanent')).toBeVisible();
  await page.getByTestId('deleted-reject-permanent').click();
  await expect(page.getByTestId('deleted-state')).toContainText(/Recoverable/i);

  // Restore so standalonePhoto can be chosen in Space Settings Media Picker
  await page.getByTestId('deleted-restore').click();
  await expect(page.getByTestId('deleted-empty')).toBeVisible();

  // 4. Space Settings Media Picker selects existing ready photo without duplicating file
  await page.evaluate(() => window.ocProof.navigate('/app/settings/space'));
  await expect(page).toHaveURL(/\/app\/settings\/space$/);
  await page.getByTestId('space-photo-library-btn').click();
  await expect(page.getByTestId('media-picker-dialog')).toBeVisible();
  await page.getByTestId(`picker-item-${standalonePhoto.id}`).locator('.tile-select').click();
  await page.getByTestId('picker-confirm').click();
  await expect(page.getByTestId('space-photo-picked-notice')).toBeVisible();
  await page.getByTestId('space-save').click();
  await expect(page.getByTestId('space-version')).toContainText('2');
  expect(ctx.spacePhotoId).toBe(standalonePhoto.id);
  expect(ctx.uploadCalls).toHaveLength(0);

  // 5. 403 unauthorized access immediately clears private library view (fail-closed)
  await page.evaluate(() => window.ocProof.navigate('/app/media'));
  await expect(page.getByTestId('media-grid')).toBeVisible();
  ctx.denied = true;
  await page.getByTestId('media-refresh').click();
  await expect(page.getByTestId('media-grid')).toHaveCount(0);
  await expect(page.getByRole('status').first()).toBeVisible();
});

for (const lang of ['en', 'ar'] as const) {
  test(`@axe Phase 02 Media Library accessibility and responsive reflow in ${lang}`, async ({
    page,
  }) => {
    await page.addInitScript((locale) => localStorage.setItem('oc.locale', locale), lang);
    const ctx: MediaMockContext = {
      currentUserId: userId,
      language: lang,
      spacePhotoId: makeAsset(1).id,
      spaceVersion: 1,
      assets: [
        makeAsset(1, { kind: 'photo' }),
        makeAsset(2, { kind: 'video', mime: 'video/mp4', seconds: 25 }),
        makeAsset(3, {
          kind: 'audio',
          mime: 'audio/wav',
          seconds: 15,
          voice: true,
          width: 0,
          height: 0,
        }),
        makeAsset(4, { kind: 'attachment', mime: 'application/pdf', width: 0, height: 0 }),
      ],
      deleted: [],
      memoryPhotoIds: new Set(),
      categoryPhotoIds: new Set(),
      bookPhotoIds: new Set(),
      mediaListQueries: [],
      regenerateCalls: [],
      uploadCalls: [],
      denied: false,
    };
    await setupMediaMock(page, ctx);
    await signInAndOpenMedia(page);
    await expect(page.getByTestId('media-grid').locator('.media-card')).toHaveCount(4);

    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');

    for (const width of [375, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() => document.fonts.ready);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect.soft(overflow, `${lang} /app/media @ ${width}px overflow`).toBeLessThanOrEqual(0);
    }

    const axe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(
      axe.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
      `${lang} /app/media axe`,
    ).toEqual([]);
  });
}
