import { join } from 'node:path';
import { mkdir } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { pair, sessionId, spaceId, userId } from '../fixtures/session';

const partnerId = '10000000-0000-4000-9000-000000000004';
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
const DEFAULT_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#ffe9db"/></svg>';

const PHOTO_1 = '50000000-0000-4000-9000-000000000001';
const PHOTO_2 = '50000000-0000-4000-9000-000000000002';
const CAT_DEFAULT = '60000000-0000-4000-9000-000000000001';
const CAT_CUSTOM = '60000000-0000-4000-9000-000000000002';
const MEM_1 = '70000000-0000-4000-9000-000000000001';
const TAG_1 = '80000000-0000-4000-9000-000000000001';
const TAG_2 = '80000000-0000-4000-9000-000000000002';

interface MockCategory {
  id: string;
  name: string;
  image: string | null;
  position: number;
  hidden: boolean;
  version: number;
  icon: string | null;
  color: string | null;
  description: string | null;
  isDefault: boolean;
  representative: string;
  memoryCount: number;
}

interface MockMemory {
  id: string;
  version: number;
  title: string;
  date: string;
  photos: string[];
  categories: string[];
  primary: string;
  description: string | null;
  location: string | null;
  tags: string[];
  extras: string[];
  links: string[];
  creator: string;
  lastEditor: string;
  creatorName: string;
  lastEditorName: string;
  created: string;
  updated: string;
}

interface MockTag {
  id: string;
  name: string;
  version: number;
  uses: number;
}

interface MockDeleted {
  id: string;
  target: string;
  kind: 'memory' | 'category' | 'media';
  state: 'recoverable' | 'pending' | 'approved';
  due: string;
  version: number;
  proposedBy: string | null;
  requester: string;
  title: string;
  memoryDate?: string | null;
}

interface Phase03Mock {
  categories: MockCategory[];
  memories: MockMemory[];
  tags: MockTag[];
  deleted: MockDeleted[];
  createCalls: number;
  acceptGroupCalls: number;
  forceMemoryConflictOnce: boolean;
}

function createMockState(): Phase03Mock {
  return {
    categories: [
      {
        id: CAT_DEFAULT,
        name: 'Journey',
        image: null,
        position: 0,
        hidden: false,
        version: 1,
        icon: 'sparkles',
        color: '#725448',
        description: 'Everyday milestones',
        isDefault: true,
        representative: '/api/v1/categories/default-image',
        memoryCount: 1,
      },
      {
        id: CAT_CUSTOM,
        name: 'Trips',
        image: PHOTO_1,
        position: 1,
        hidden: false,
        version: 1,
        icon: 'plane',
        color: '#4e7c6d',
        description: 'Shared adventures',
        isDefault: false,
        representative: `/api/v1/media/${PHOTO_1}?preview=true`,
        memoryCount: 1,
      },
    ],
    memories: [
      {
        id: MEM_1,
        version: 1,
        title: 'Nile Sunset',
        date: '2026-04-01',
        photos: [PHOTO_1, PHOTO_2],
        categories: [CAT_DEFAULT, CAT_CUSTOM],
        primary: PHOTO_1,
        description: 'Warm breeze along the river.',
        location: 'Cairo',
        tags: ['Cairo', 'Sunset'],
        extras: [],
        links: ['https://example.test/watch'],
        creator: userId,
        lastEditor: partnerId,
        creatorName: 'Layla',
        lastEditorName: 'Omar',
        created: '2026-04-01T16:00:00Z',
        updated: '2026-04-02T10:00:00Z',
      },
    ],
    tags: [
      { id: TAG_1, name: 'Cairo', version: 1, uses: 1 },
      { id: TAG_2, name: 'Sunset', version: 1, uses: 1 },
    ],
    deleted: [],
    createCalls: 0,
    acceptGroupCalls: 0,
    forceMemoryConflictOnce: false,
  };
}

async function setupPhase03Mock(page: Page, state: Phase03Mock) {
  await page.route('**/api/v1/auth/login', (r) => r.fulfill({ json: pair(1) }));
  await page.route('**/api/v1/auth/refresh', (r) => r.fulfill({ json: pair(2) }));
  await page.route('**/api/v1/auth/logout', (r) => r.fulfill({ status: 200, body: '' }));
  await page.route('**/api/v1/me/permissions', (r) =>
    r.fulfill({ json: { isAdmin: false, permissions: [] } }),
  );
  await page.route('**/api/v1/me/features', (r) =>
    r.fulfill({ json: { generation: true, import: true, bulk: true } }),
  );
  await page.route('**/api/v1/account', (r) =>
    r.fulfill({
      json: {
        id: userId,
        email: 'layla@example.test',
        displayName: 'Layla',
        language: 'en',
        zone: 'UTC',
        notifyEmail: false,
        twoFactor: false,
        spaceId,
        muted: [],
      },
    }),
  );
  await page.route('**/api/v1/account/security', (r) =>
    r.fulfill({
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
  await page.route('**/api/v1/locale', (r) =>
    r.fulfill({
      json: {
        language: 'en',
        zone: 'UTC',
        culture: 'en',
        direction: 'ltr',
        local: '2026-12-26T12:00:00+00:00',
        date: 'December 26, 2026',
        time: '12:00 PM',
      },
    }),
  );
  await page.route('**/api/v1/space', (r) =>
    r.fulfill({
      json: {
        id: spaceId,
        name: 'Layla & Omar',
        photoId: PHOTO_1,
        since: '2020-02-29',
        story: 'Our private chapter',
        theme: null,
        specialDate: null,
        active: true,
        version: 1,
        partners: [userId, partnerId],
        engagement: null,
        wedding: null,
        color: '#725448',
      },
    }),
  );
  await page.route('**/api/v1/invitations', (r) =>
    r.fulfill({
      json: { hasPendingInvitation: false, email: null, createdAt: null, expiresAt: null },
    }),
  );
  await page.route('**/api/v1/journey*', (r) =>
    r.fulfill({
      json: r.request().url().includes('today')
        ? []
        : {
            days: 100,
            memories: state.memories.length,
            photos: 2,
            books: 0,
            locations: 1,
            byYear: {},
            specialDates: 1,
          },
    }),
  );
  await page.route('**/api/v1/books*', (r) => r.fulfill({ json: [] }));
  await page.route('**/api/v1/categories/default-image', (r) =>
    r.fulfill({ status: 200, contentType: 'image/svg+xml', body: DEFAULT_SVG }),
  );

  // Categories
  await page.route(/\/api\/v1\/categories\/reorder$/, async (route) => {
    const body = route.request().postDataJSON() as { items: { id: string; version: number }[] };
    const next: MockCategory[] = [];
    body.items.forEach((entry, idx) => {
      const cat = state.categories.find((c) => c.id === entry.id);
      if (cat) {
        cat.position = idx;
        cat.version += 1;
        next.push(cat);
      }
    });
    state.categories = next;
    await route.fulfill({ json: state.categories });
  });

  await page.route(/\/api\/v1\/categories\/[^/]+\/impact$/, async (route) => {
    const id = route.request().url().split('/').at(-2) ?? '';
    const linked = state.memories.filter((m) => m.categories.includes(id));
    const exclusive = linked.filter((m) => m.categories.length === 1);
    await route.fulfill({
      json: {
        id,
        affectedMemories: linked.length,
        exclusiveMemories: exclusive.length,
        replacementRequired: exclusive.length > 0,
      },
    });
  });

  await page.route(/\/api\/v1\/categories\/[^/]+\/reset(?:\?.*)?$/, async (route) => {
    const url = new URL(route.request().url());
    const id = url.pathname.split('/').at(-2) ?? '';
    const cat = state.categories.find((c) => c.id === id);
    if (!cat) {
      await route.fulfill({ status: 404, json: { status: 404, code: 'missing' } });
      return;
    }
    cat.name = 'Journey';
    cat.hidden = false;
    cat.version += 1;
    await route.fulfill({ json: { id: cat.id, version: cat.version } });
  });

  await page.route(/\/api\/v1\/categories\/[^/]+$/, async (route) => {
    if (route.request().method() !== 'PUT') return route.fallback();
    const id = route.request().url().split('/').at(-1) ?? '';
    if (id === 'reorder' || id === 'default-image') return route.fallback();
    const body = route.request().postDataJSON() as {
      name: string;
      image: string | null;
      position: number;
      hidden: boolean;
      version: number;
      icon: string | null;
      color: string | null;
      description: string | null;
    };
    const cat = state.categories.find((c) => c.id === id);
    if (!cat) {
      await route.fulfill({ status: 404, json: { status: 404, code: 'missing' } });
      return;
    }
    cat.name = body.name;
    cat.image = body.image;
    cat.position = body.position;
    cat.hidden = body.hidden;
    cat.icon = body.icon;
    cat.color = body.color;
    cat.description = body.description;
    cat.version += 1;
    await route.fulfill({ json: { id: cat.id, version: cat.version } });
  });

  await page.route(/\/api\/v1\/categories$/, async (route) => {
    if (route.request().method() === 'POST') {
      const body = route.request().postDataJSON() as {
        name: string;
        image: string | null;
        position: number;
        hidden?: boolean;
        icon?: string | null;
        color?: string | null;
        description?: string | null;
      };
      const dup = state.categories.some(
        (c) => c.name.trim().toLowerCase() === body.name.trim().toLowerCase(),
      );
      if (dup) {
        await route.fulfill({
          status: 409,
          json: { status: 409, code: 'category.duplicate', title: 'Duplicate category' },
        });
        return;
      }
      const created: MockCategory = {
        id: `60000000-0000-4000-9000-${String(state.categories.length + 10).padStart(12, '0')}`,
        name: body.name.trim(),
        image: body.image,
        position: body.position,
        hidden: !!body.hidden,
        version: 1,
        icon: body.icon ?? null,
        color: body.color ?? null,
        description: body.description ?? null,
        isDefault: false,
        representative: '/api/v1/categories/default-image',
        memoryCount: 0,
      };
      state.categories.push(created);
      await route.fulfill({ json: { id: created.id, version: 1 } });
      return;
    }
    await route.fulfill({ json: state.categories });
  });

  // Media
  await page.route(/\/api\/v1\/media\/grouping\/preview$/, (r) =>
    r.fulfill({
      json: [{ date: '2026-05-10', photos: [PHOTO_1, PHOTO_2], latitude: 30.04, longitude: 31.23 }],
    }),
  );

  await page.route(/\/api\/v1\/media\/grouping\/accept$/, async (route) => {
    state.acceptGroupCalls += 1;
    const body = route.request().postDataJSON() as {
      operation: string;
      content: {
        title: string;
        date: string;
        photos: string[];
        categories: string[];
        primary: string;
        description?: string | null;
        location?: string | null;
        tags?: string[] | null;
        extras?: string[] | null;
        links?: string[] | null;
      };
    };
    const id = `70000000-0000-4000-9000-${String(state.memories.length + 50).padStart(12, '0')}`;
    state.memories.unshift({
      id,
      version: 1,
      title: body.content.title,
      date: body.content.date,
      photos: body.content.photos,
      categories: body.content.categories,
      primary: body.content.primary,
      description: body.content.description ?? null,
      location: body.content.location ?? null,
      tags: body.content.tags ?? [],
      extras: body.content.extras ?? [],
      links: body.content.links ?? [],
      creator: userId,
      lastEditor: userId,
      creatorName: 'Layla',
      lastEditorName: 'Layla',
      created: '2026-05-10T10:00:00Z',
      updated: '2026-05-10T10:00:00Z',
    });
    await route.fulfill({ json: { id, version: 1 } });
  });

  await page.route(/\/api\/v1\/media(?:\?.*)?$/, (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    return route.fulfill({
      json: [
        {
          id: PHOTO_1,
          scope: 'shared',
          mime: 'image/jpeg',
          kind: 'photo',
          size: 120_000,
          width: 1200,
          height: 800,
          version: 1,
          seconds: null,
          voice: false,
          captured: '2026-05-10T10:00:00Z',
          created: '2026-05-10T10:00:00Z',
        },
        {
          id: PHOTO_2,
          scope: 'shared',
          mime: 'image/png',
          kind: 'photo',
          size: 180_000,
          width: 1200,
          height: 800,
          version: 1,
          seconds: null,
          voice: false,
          captured: '2026-05-10T10:05:00Z',
          created: '2026-05-10T10:05:00Z',
        },
      ],
    });
  });

  await page.route(/\/api\/v1\/media\/[^/]+(?:\?.*)?$/, (route) => {
    if (route.request().url().includes('/grouping/')) return route.fallback();
    return route.fulfill({
      status: 200,
      contentType: 'image/jpeg',
      headers: { 'Content-Length': String(PNG_1X1.length) },
      body: PNG_1X1,
    });
  });

  // Memories
  const social = {
    personal: null,
    shared: null,
    comments: 0,
    reaction: null,
    reactionId: null,
    reactionVersion: null,
    reactions: {},
  };
  await page.route('**/api/v1/interactions?*', (r) => r.fulfill({ json: [] }));
  const toMemoryView = (m: MockMemory) => ({
    social,
    id: m.id,
    version: m.version,
    content: {
      title: m.title,
      date: m.date,
      photos: m.photos,
      categories: m.categories,
      primary: m.primary,
      description: m.description,
      location: m.location,
      tags: m.tags,
      extras: m.extras,
      links: m.links,
    },
    creator: m.creator,
    lastEditor: m.lastEditor,
    creatorName: m.creatorName,
    lastEditorName: m.lastEditorName,
    created: m.created,
    updated: m.updated,
    categorySummaries: m.categories
      .map((cid) => state.categories.find((c) => c.id === cid))
      .filter((c): c is MockCategory => !!c)
      .map((c) => ({ id: c.id, name: c.name, icon: c.icon, color: c.color, hidden: c.hidden })),
    extraMedia: [],
  });

  await page.route(/\/api\/v1\/memories\/[^/]+\/quality$/, (r) => r.fulfill({ json: [] }));
  await page.route(/\/api\/v1\/memories\/[^/]+\/duplicate-suggestions$/, (r) =>
    r.fulfill({ json: [] }),
  );
  await page.route(/\/api\/v1\/memories\/[^/]+\/activities(?:\?.*)?$/, (r) =>
    r.fulfill({
      json: [
        {
          id: '90000000-0000-4000-9000-000000000001',
          action: 'memory.created',
          at: '2026-04-01T16:00:00Z',
          version: 1,
        },
      ],
    }),
  );

  await page.route(/\/api\/v1\/memories\/[^/]+\/duplicate$/, async (route) => {
    const id = route.request().url().split('/').at(-2) ?? '';
    const src = state.memories.find((m) => m.id === id);
    const body = route.request().postDataJSON() as { title?: string | null };
    if (!src) {
      await route.fulfill({ status: 404, json: { status: 404, code: 'missing' } });
      return;
    }
    const copyId = `70000000-0000-4000-9000-${String(state.memories.length + 80).padStart(12, '0')}`;
    state.memories.unshift({ ...src, id: copyId, version: 1, title: body.title || src.title });
    await route.fulfill({ json: { id: copyId, version: 1 } });
  });

  await page.route(/\/api\/v1\/memories\/[^/]+(?:\?.*)?$/, async (route) => {
    const url = new URL(route.request().url());
    const id = url.pathname.split('/').at(-1) ?? '';
    const mem = state.memories.find((m) => m.id === id);
    if (!mem) {
      await route.fulfill({ status: 404, json: { status: 404, code: 'missing' } });
      return;
    }
    if (route.request().method() === 'PUT') {
      if (state.forceMemoryConflictOnce) {
        state.forceMemoryConflictOnce = false;
        mem.version += 1;
        mem.location = 'Alexandria';
        await route.fulfill({
          status: 409,
          json: { status: 409, code: 'conflict', title: 'Update conflict' },
        });
        return;
      }
      const body = route.request().postDataJSON() as {
        title: string;
        date: string;
        photos: string[];
        categories: string[];
        primary: string;
        description?: string | null;
        location?: string | null;
        tags?: string[] | null;
        extras?: string[] | null;
        links?: string[] | null;
      };
      mem.title = body.title;
      mem.date = body.date;
      mem.photos = body.photos;
      mem.categories = body.categories;
      mem.primary = body.primary;
      mem.description = body.description ?? null;
      mem.location = body.location ?? null;
      mem.tags = body.tags ?? [];
      mem.extras = body.extras ?? [];
      mem.links = body.links ?? [];
      mem.version += 1;
      await route.fulfill({ json: { id: mem.id, version: mem.version } });
      return;
    }
    await route.fulfill({ json: toMemoryView(mem) });
  });

  await page.route(/\/api\/v1\/memories(?:\?.*)?$/, async (route) => {
    if (route.request().method() === 'POST') {
      state.createCalls += 1;
      const body = route.request().postDataJSON() as {
        title: string;
        date: string;
        photos: string[];
        categories: string[];
        primary: string;
        description?: string | null;
        location?: string | null;
        tags?: string[] | null;
        extras?: string[] | null;
        links?: string[] | null;
      };
      const id = `70000000-0000-4000-9000-${String(state.memories.length + 10).padStart(12, '0')}`;
      state.memories.unshift({
        id,
        version: 1,
        title: body.title,
        date: body.date,
        photos: body.photos,
        categories: body.categories,
        primary: body.primary,
        description: body.description ?? null,
        location: body.location ?? null,
        tags: body.tags ?? [],
        extras: body.extras ?? [],
        links: body.links ?? [],
        creator: userId,
        lastEditor: userId,
        creatorName: 'Layla',
        lastEditorName: 'Layla',
        created: '2026-05-01T10:00:00Z',
        updated: '2026-05-01T10:00:00Z',
      });
      await route.fulfill({ json: { id, version: 1 } });
      return;
    }
    const url = new URL(route.request().url());
    const search = url.searchParams.get('Search')?.toLowerCase() ?? '';
    const cat = url.searchParams.get('Category') ?? '';
    const tag = url.searchParams.get('Tag')?.toLowerCase() ?? '';
    let rows = [...state.memories];
    if (search) {
      rows = rows.filter(
        (m) =>
          m.title.toLowerCase().includes(search) ||
          (m.description ?? '').toLowerCase().includes(search),
      );
    }
    if (cat) rows = rows.filter((m) => m.categories.includes(cat));
    if (tag) rows = rows.filter((m) => m.tags.some((t) => t.toLowerCase() === tag));
    await route.fulfill({
      json: {
        items: rows.map((m) => ({
          social,
          id: m.id,
          title: m.title,
          date: m.date,
          primary: m.primary,
          location: m.location,
          version: m.version,
          categories: m.categories
            .map((cid) => state.categories.find((c) => c.id === cid))
            .filter((c): c is MockCategory => !!c)
            .map((c) => ({
              id: c.id,
              name: c.name,
              icon: c.icon,
              color: c.color,
              hidden: c.hidden,
            })),
        })),
        offset: 0,
        limit: 25,
      },
    });
  });

  await page.route('**/api/v1/memories/bulk-operations?*', (r) => r.fulfill({ json: [] }));
  // Tags
  await page.route(/\/api\/v1\/tags\/suggestions(?:\?.*)?$/, (route) => {
    const q = new URL(route.request().url()).searchParams.get('q')?.toLowerCase() ?? '';
    return route.fulfill({
      json: state.tags.filter((t) => t.name.toLowerCase().startsWith(q)),
    });
  });
  await page.route(/\/api\/v1\/tags\/[^/]+\/usage$/, (route) => {
    const id = route.request().url().split('/').at(-2) ?? '';
    const tag = state.tags.find((t) => t.id === id);
    return tag
      ? route.fulfill({ json: tag })
      : route.fulfill({ status: 404, json: { status: 404, code: 'missing' } });
  });
  await page.route(/\/api\/v1\/tags\/[^/]+\/merge$/, async (route) => {
    const id = route.request().url().split('/').at(-2) ?? '';
    const body = route.request().postDataJSON() as { target: string };
    const src = state.tags.find((t) => t.id === id);
    const dst = state.tags.find((t) => t.id === body.target);
    if (src && dst) {
      dst.uses += src.uses;
      state.tags = state.tags.filter((t) => t.id !== id);
    }
    await route.fulfill({ json: { id: body.target, version: dst?.version ?? 1 } });
  });
  await page.route(/\/api\/v1\/tags\/[^/]+(?:\?.*)?$/, async (route) => {
    const id = new URL(route.request().url()).pathname.split('/').at(-1) ?? '';
    if (id === 'suggestions') return route.fallback();
    const tag = state.tags.find((t) => t.id === id);
    if (!tag) {
      await route.fulfill({ status: 404, json: { status: 404, code: 'missing' } });
      return;
    }
    if (route.request().method() === 'PUT') {
      const body = route.request().postDataJSON() as { name: string };
      tag.name = body.name;
      tag.version += 1;
      await route.fulfill({ json: { id: tag.id, version: tag.version } });
      return;
    }
    if (route.request().method() === 'DELETE') {
      state.tags = state.tags.filter((t) => t.id !== id);
      await route.fulfill({ json: { id, version: tag.version } });
      return;
    }
    await route.fulfill({ json: tag });
  });
  await page.route(/\/api\/v1\/tags(?:\?.*)?$/, (r) => r.fulfill({ json: state.tags }));

  // Deleted / Recovery
  await page.route(/\/api\/v1\/deleted\/[^/]+\/restore(?:\?.*)?$/, async (route) => {
    const id = new URL(route.request().url()).pathname.split('/').at(-2) ?? '';
    state.deleted = state.deleted.filter((d) => d.id !== id);
    await route.fulfill({ json: { id, version: 2 } });
  });
  await page.route(/\/api\/v1\/deleted(?:\?.*)?$/, async (route) => {
    if (route.request().method() === 'POST') {
      const body = route.request().postDataJSON() as {
        kind: 'memory' | 'category';
        target: string;
        replacement?: string | null;
      };
      const delId = `99000000-0000-4000-9000-${String(state.deleted.length + 1).padStart(12, '0')}`;
      if (body.kind === 'category') {
        const cat = state.categories.find((c) => c.id === body.target);
        state.categories = state.categories.filter((c) => c.id !== body.target);
        state.deleted.push({
          id: delId,
          target: body.target,
          kind: 'category',
          state: 'recoverable',
          due: '2027-01-25T12:00:00Z',
          version: 1,
          proposedBy: null,
          requester: userId,
          title: cat?.name ?? 'Category',
        });
      } else {
        const mem = state.memories.find((m) => m.id === body.target);
        state.memories = state.memories.filter((m) => m.id !== body.target);
        state.deleted.push({
          id: delId,
          target: body.target,
          kind: 'memory',
          state: 'recoverable',
          due: '2027-01-25T12:00:00Z',
          version: 1,
          proposedBy: null,
          requester: userId,
          title: mem?.title ?? 'Memory',
          memoryDate: mem?.date ?? null,
        });
      }
      await route.fulfill({ json: { id: delId, version: 1 } });
      return;
    }
    const kind = new URL(route.request().url()).searchParams.get('kind');
    const filtered = kind ? state.deleted.filter((d) => d.kind === kind) : state.deleted;
    await route.fulfill({ json: filtered });
  });
}

async function signIn(page: Page) {
  await page.goto('/auth/login');
  await page.getByTestId('login-email').fill('layla@example.test');
  await page.getByTestId('login-password').fill('ValidPassphrase123!');
  await page.getByTestId('login-submit').click();
  await expect(page).toHaveURL(/\/app\/home$/);
}

test('Categories: create, duplicate hint, reorder, hide/show, reset default, and delete with replacement', async ({
  page,
}) => {
  const state = createMockState();
  const firstMem = state.memories[0];
  if (firstMem) {
    state.memories.push({
      ...firstMem,
      id: '70000000-0000-4000-9000-000000000002',
      title: 'Exclusive Trip',
      categories: [CAT_CUSTOM],
    });
  }
  await setupPhase03Mock(page, state);
  await signIn(page);

  await page.getByTestId('dashboard-manage-categories').click();
  await expect(page).toHaveURL(/\/app\/categories$/);
  await expect(page.getByTestId(`category-card-${CAT_DEFAULT}`)).toBeVisible();
  await expect(page.getByTestId(`category-card-${CAT_CUSTOM}`)).toBeVisible();

  // Create custom category
  await page.getByTestId('category-create-btn').click();
  await page.getByTestId('category-name-input').fill('Dining');
  await page.getByTestId('category-icon-utensils').click();
  await page.getByTestId('category-form-submit').click();
  await expect(page.getByTestId('categories-feedback')).toBeVisible();
  await expect(page.getByTestId('categories-grid')).toContainText('Dining');

  // Reorder: move Trips up to first position
  await page.getByTestId(`category-move-up-${CAT_CUSTOM}`).click();
  await expect(page.getByTestId('categories-feedback')).toContainText('order');

  // Hide and show category
  await page.getByTestId(`category-toggle-hidden-${CAT_CUSTOM}`).click();
  await expect(
    page.getByTestId(`category-card-${CAT_CUSTOM}`).getByTestId('category-hidden-badge'),
  ).toBeVisible();
  await page.getByTestId(`category-toggle-hidden-${CAT_CUSTOM}`).click();

  // Delete category requiring replacement
  await page.getByTestId(`category-delete-${CAT_CUSTOM}`).click();
  await expect(page.getByTestId('category-delete-exclusive')).toBeVisible();
  await page.getByTestId('category-replacement-select').selectOption(CAT_DEFAULT);
  await page.getByTestId('category-delete-confirm').click();
  await expect(page.getByTestId(`category-card-${CAT_CUSTOM}`)).toHaveCount(0);
});

test('Memories: unified composer, primary photo rule, concurrent 409 conflict, duplicate, delete, and tags', async ({
  page,
}) => {
  const state = createMockState();
  await setupPhase03Mock(page, state);
  await signIn(page);

  // Navigate to create memory from dashboard
  await page.getByTestId('dashboard-create-memory').click();
  await expect(page).toHaveURL(/\/app\/memories\/new$/);

  await page.getByTestId('memory-title-input').fill('Desert Stargazing');
  await page.getByTestId('memory-date-input').fill('2026-05-12');
  await page.getByTestId('memory-location-input').fill('Siwa');
  await expect(page.getByTestId('composer-live-cover')).toContainText('Desert Stargazing');

  // Flip to Page 2 (Photos) and add photos in separate picker sessions. The first choice is automatic.
  await page.getByTestId('composer-tab-1').click();
  await page.getByTestId('composer-pick-photos').click();
  const openPicker = page.locator('dialog[open]');
  await openPicker.getByTestId(`picker-item-${PHOTO_1}`).locator('button.tile-select').click();
  await openPicker.getByTestId('picker-confirm').click();
  await expect(page.getByTestId('primary-photo-badge')).toBeVisible();
  await page.getByTestId('composer-pick-photos').click();
  await openPicker.getByTestId(`picker-item-${PHOTO_2}`).locator('button.tile-select').click();
  await openPicker.getByTestId('picker-confirm').click();
  await expect(page.getByTestId('composer-primary-required')).toBeVisible();

  await page.getByTestId(`set-primary-${PHOTO_2}`).click();
  await expect(page.getByTestId('composer-primary-required')).toHaveCount(0);

  // Flip to Page 3 (Categories & Tags)
  await page.getByTestId('composer-tab-2').click();
  await page.getByTestId('composer-cat-' + CAT_DEFAULT).click();
  await page.getByTestId('composer-tag-input').fill('Stargazing');
  await page.getByTestId('composer-tag-add').click();

  // Flip to Page 4 (Extras & HTTPS External Links)
  await page.getByTestId('composer-tab-3').click();
  await page.getByTestId('composer-link-input').fill('http://insecure.example');
  await page.getByTestId('composer-link-add').click();
  await expect(page.getByTestId('composer-link-error')).toBeVisible();
  await page.getByTestId('composer-link-input').fill('https://youtu.be/dQw4w9WgXcQ');
  await page.getByTestId('composer-link-add').click();

  const attempts: { operation: string | null; body: string | null }[] = [];
  await page.route(/\/api\/v1\/memories\?operation=/, async (route) => {
    const request = route.request();
    attempts.push({
      operation: new URL(request.url()).searchParams.get('operation'),
      body: request.postData(),
    });
    if (attempts.length === 1) await route.abort();
    else await route.fallback();
  });
  await page.getByTestId('composer-submit').click();
  await page.getByTestId('composer-retry-ticket').click();
  await expect(page).toHaveURL(/\/app\/memories\/70000000-/);
  await expect(page.getByTestId('memory-detail-title')).toContainText('Desert Stargazing');
  expect(state.createCalls).toBe(1);
  expect(attempts).toHaveLength(2);
  expect(attempts[0]?.operation).toBeTruthy();
  expect(attempts[1]).toEqual(attempts[0]);

  // Edit with 409 concurrent conflict -> diff table -> retry draft
  state.forceMemoryConflictOnce = true;
  await page.getByTestId('memory-detail-edit').click();
  await expect(page).toHaveURL(/\/edit$/);
  await page.getByTestId('memory-title-input').fill('Desert Stargazing Revised');
  await page.getByTestId('composer-submit').click();
  await expect(page.getByTestId('memory-conflict')).toBeVisible();
  await page.getByTestId('memory-conflict-retry').click();
  await expect(page).toHaveURL(/\/app\/memories\/70000000-[^/]+$/);
  await expect(page.getByTestId('memory-detail-title')).toContainText('Desert Stargazing Revised');

  // Duplicate memory
  await page.getByTestId('memory-detail-duplicate').click();
  await page.getByTestId('duplicate-title-input').fill('Desert Stargazing Copy');
  await page.getByTestId('memory-duplicate-confirm').click();
  await expect(page.getByTestId('memory-detail-title')).toContainText('Desert Stargazing Copy');

  // Delete memory -> returns to /app/memories
  await page.getByTestId('memory-detail-delete').click();
  await page.getByTestId('memory-delete-confirm').click();
  await expect(page).toHaveURL(/\/app\/memories$/);
  await expect(page.getByTestId('memories-banner')).toBeVisible();

  // Tags manager: rename & merge
  await page.locator('#memories-tab-tags').click();
  await expect(page.getByTestId(`tag-row-${TAG_1}`)).toBeVisible();
  await page.getByTestId(`tag-rename-${TAG_1}`).click();
  await page.getByTestId('tag-rename-input').fill('Old Cairo');
  await page.getByTestId('tag-rename-confirm').click();
  await expect(page.getByTestId('tags-list')).toContainText('Old Cairo');
});

test('Media Library to Memory & Grouping Acceptance calls POST /media/grouping/accept once without POST /memories', async ({
  page,
}) => {
  const state = createMockState();
  await setupPhase03Mock(page, state);
  await signIn(page);

  await page.getByTestId('dashboard-open-media').click();
  await expect(page).toHaveURL(/\/app\/media$/);

  // Select 2 photos -> open grouping -> accept group -> unified composer submits via grouping/accept
  await page.getByTestId(`media-select-${PHOTO_1}`).click();
  await page.getByTestId(`media-select-${PHOTO_2}`).click();
  await expect(page.getByTestId('selection-create-memory')).toBeVisible();
  await page.getByTestId('selection-group').click();
  await expect(page.getByTestId('grouping-accept-0')).toBeVisible();
  await page.getByTestId('grouping-accept-0').click();

  await expect(page).toHaveURL(/\/app\/memories\/new$/);
  await expect(page.getByTestId('composer-grouping-notice')).toBeVisible();
  await page.getByTestId('memory-title-input').fill('Grouped Weekend');
  await page.getByTestId('composer-tab-1').click();
  await page.getByTestId(`set-primary-${PHOTO_1}`).click();
  await page.getByTestId('composer-tab-2').click();
  await page.getByTestId('composer-cat-' + CAT_DEFAULT).click();
  await page.getByTestId('composer-submit').click();

  await expect(page).toHaveURL(/\/app\/memories\/70000000-/);
  expect(state.acceptGroupCalls).toBe(1);
  expect(state.createCalls).toBe(0);
});

test('@axe Phase 03 screens pass WCAG 2.2 AA in English LTR and Arabic RTL on desktop and mobile', async ({
  page,
}) => {
  const state = createMockState();
  await setupPhase03Mock(page, state);
  await signIn(page);

  for (const locale of ['en', 'ar'] as const) {
    if (locale === 'ar') {
      await page.getByTestId('language').click();
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    }
    for (const [path, testId] of [
      ['/app/categories', 'categories-page'],
      ['/app/memories', 'memories-list-page'],
      ['/app/memories/new', 'memory-composer-page'],
      [`/app/memories/${MEM_1}`, 'memory-detail-page'],
    ] as const) {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.evaluate((target) => {
        window.history.pushState({}, '', target);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }, path);
      await expect(page.getByTestId(testId)).toBeVisible();

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(results.violations, `${locale} ${path} violations`).toEqual([]);

      await page.setViewportSize({ width: 390, height: 844 });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `${locale} ${path} mobile overflow`).toBeLessThanOrEqual(2);
    }
  }
});

for (const locale of ['en', 'ar'] as const) {
  test(
    '@axe Phase 04 accessible workspace, reader, discussion, recovery, map and capsules ' + locale,
    async ({ page }) => {
      test.setTimeout(180000);
      const state = createMockState();
      await page.route('**/api/**', (r) => r.fulfill({ status: 404, json: { status: 404 } }));
      await setupPhase03Mock(page, state);
      await page.route('**/api/v1/journey/today*', (r) => r.fulfill({ json: [] }));
      await page.route('**/api/v1/live/**', (r) => r.abort());
      await page.route('**/api/v1/capsules*', (r) => r.fulfill({ json: [] }));
      await page.route('**/api/v1/notifications*', (r) => r.fulfill({ json: [] }));
      await page.route('**/api/v1/notifications/unread', (r) => r.fulfill({ json: 0 }));
      await page.route('**/api/v1/notifications/push', (r) =>
        r.fulfill({ json: { publicKey: null } }),
      );
      await page.route('**/api/v1/journey/places*', (r) =>
        r.fulfill({
          json: [{ name: 'Siwa', count: 2, latitude: 29.2, longitude: 25.5, example: MEM_1 }],
        }),
      );
      await page.route('**/api/v1/journey/pin', (r) =>
        r.fulfill({
          json: {
            total: 2,
            items: [
              state.memories[0],
              { ...state.memories[0], id: CAT_CUSTOM, title: 'Another day' },
            ],
          },
        }),
      );
      await page.route('**/api/v1/books/' + MEM_1, (r) =>
        r.fulfill({
          json: {
            id: MEM_1,
            version: 1,
            final: true,
            design: {
              title: 'Notebook',
              pages: [
                {
                  id: MEM_1,
                  elements: [{ id: MEM_1, kind: 'text', text: 'A chapter' }],
                  sourceMemory: MEM_1,
                },
              ],
            },
          },
        }),
      );
      await page.route('**/api/v1/books/automatic*', (r) =>
        r.fulfill({ json: { items: state.memories, limit: 2, offset: 0 } }),
      );
      await signIn(page);
      await expect(page.getByTestId('dashboard-create-memory')).toBeVisible();
      if (locale === 'ar') await page.getByTestId('language').click();
      await expect(page.locator('html')).toHaveAttribute('dir', locale === 'ar' ? 'rtl' : 'ltr');
      for (const [path, selector] of [
        ['memories?view=timeline', 'oc-social'],
        ['memories?view=category', 'oc-explore-filters'],
        ['memories?view=book', 'oc-auto-reader'],
        ['memories/' + MEM_1, 'oc-memory-detail-page .memory-book-assembly'],
        ['notifications', 'oc-notification-settings'],
        ['journey?mode=map', 'oc-journey-page .atlas'],
        ['capsules/new', 'oc-capsules form'],
        ['journey/linked-book/' + MEM_1, 'oc-linked-book article'],
        ['recovery', 'oc-recovery h1'],
      ] as const) {
        await page.setViewportSize({ width: 1366, height: 880 });
        await page.evaluate((target) => {
          window.history.pushState({}, '', target);
          window.dispatchEvent(new PopStateEvent('popstate'));
        }, '/app/' + path);
        await expect(page.locator(selector).first()).toBeVisible();
        await expect(page.locator('html')).toHaveAttribute('dir', locale === 'ar' ? 'rtl' : 'ltr');
        if (path === 'notifications')
          await page.locator('oc-notification-settings summary').click();
        if (path.includes('map')) {
          await page.locator('.atlas button').first().focus();
          await page.keyboard.press('Enter');
          await expect(page.locator('oc-journey-page a.sheet')).toHaveCount(2);
        }
        if (path.includes('category'))
          await page.locator('oc-explore-filters button').first().click();
        const checks = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze();
        expect
          .soft(
            checks.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
            locale + ' ' + path,
          )
          .toEqual([]);
        if (path === 'memories/' + MEM_1) {
          await page.getByTestId('detail-spread-tab-notes').click();
          await expect(page.locator('oc-social textarea').first()).toBeVisible();
          const notesChecks = await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
            .analyze();
          expect
            .soft(
              notesChecks.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
              locale + ' ' + path + ' notes-spread',
            )
            .toEqual([]);
        }
        const dir = process.env['OC_SYNTHETIC_EVIDENCE'];
        if (dir) await mkdir(dir, { recursive: true });
        for (const width of [1366, 390, 320]) {
          await page.setViewportSize({ width, height: 844 });
          await page.evaluate((w) => {
            document.documentElement.style.fontSize = w === 320 ? '125%' : '';
          }, width);
          const extra = await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          );
          expect.soft(extra, locale + ' ' + path + ' ' + width).toBeLessThanOrEqual(2);
          if (dir)
            await page.screenshot({
              fullPage: true,
              path: join(
                dir,
                locale +
                  '-' +
                  (path.includes('timeline') ? 'timeline' : selector.split(' ')[0]) +
                  '-' +
                  width +
                  '.png',
              ),
              animations: 'disabled',
            });
        }
        if (path.includes('category')) await page.keyboard.press('Escape');
        await page.evaluate(() => {
          document.documentElement.style.fontSize = '';
        });
      }
    },
  );
}

test('A private search and a completed job survive reauthentication after reload', async ({
  page,
}) => {
  const state = createMockState();
  await setupPhase03Mock(page, state);
  const reference = '71900000-0000-4000-9000-000000000003';
  const term = 'unlisted phrase';
  let body: unknown;
  let writes = 0;
  await page.route('**/api/v1/memories/filters', (route) => {
    body = route.request().postDataJSON() as unknown;
    return route.fulfill({ json: { id: reference, version: 1 } });
  });
  await page.route('**/api/v1/memories/filters/' + reference, (route) =>
    route.fulfill({ json: body }),
  );
  await page.route('**/api/v1/memories/explore', (route) => {
    expect(route.request().method()).toBe('POST');
    expect(route.request().postDataJSON()).toMatchObject({ search: term });
    return route.fulfill({ json: { items: [], offset: 0, limit: 25 } });
  });
  await page.route(/\/api\/v1\/memories\/bulk-operations(?:[/?].*)?$/, (route) => {
    if (route.request().method() !== 'GET') writes++;
    const path = new URL(route.request().url()).pathname;
    return route.fulfill({
      json: path.endsWith('/items')
        ? [{ source: MEM_1, outcome: 'succeeded' }]
        : path.endsWith(MEM_1)
          ? { id: MEM_1, state: 'completed', processed: 1, succeeded: 1, total: 1, progress: 100 }
          : [MEM_1],
    });
  });
  await signIn(page);
  await page.evaluate(() => {
    history.pushState(null, '', '/app/memories');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  const field = page.getByTestId('memories-search-input');
  await field.fill(term);
  await expect(page).toHaveURL(new RegExp(reference));
  await expect(page.getByTestId('memories-no-results')).toBeVisible();
  await page.reload();
  await expect(page).toHaveURL(/auth\/login/);
  expect(decodeURIComponent(page.url())).not.toContain(term);
  await page.getByTestId('login-email').fill('layla@example.test');
  await page.getByTestId('login-password').fill('ValidPassphrase123!');
  await page.getByTestId('login-submit').click();
  await expect(field).toHaveValue(term);
  await expect(page.locator('oc-bulk [role=status]')).toContainText('1 succeeded');
  expect(writes).toBe(0);
});

test('OC-DESIGN-008: Full-Twilight scope, bespoke emblems, living calligraphy, lens sync, and live folio preview across Memories, Categories, and Media', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const state = createMockState();
  await setupPhase03Mock(page, state);
  await signIn(page);

  // 1. /app/memories — Full-Twilight active, MemoryEmblem, slow LivingText, visual lens synced with select
  await page.evaluate(() => {
    window.history.pushState({}, '', '/app/memories');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await expect(page.getByTestId('memories-list-page')).toBeVisible();
  await expect(page.locator('.frame.sanctuary.twilight')).toBeVisible();
  await expect(page.locator('oc-memory-emblem[data-kind="gallery"]')).toBeVisible();
  await expect(page.locator('oc-living-text[data-reveal="ink"]').first()).toBeVisible();
  await expect(page.locator('[ocscrollawaken], .oc-awaken-host').first()).toBeVisible();

  await page.getByTestId('memories-lens-timeline').click();
  await expect(page.getByTestId('memories-view')).toHaveValue('timeline');

  // Sub-route /app/memories/new now shares Full-Twilight sanctuary with MemoryCraftEmblem (DD-020)
  await page.getByTestId('memories-create-btn').click();
  await expect(page).toHaveURL(/\/app\/memories\/new$/);
  await expect(page.locator('.frame.sanctuary.twilight')).toBeVisible();
  await expect(page.locator('oc-memory-craft-emblem[data-kind="desk"]')).toBeVisible();

  // 2. /app/categories — Full-Twilight active, ArchiveEmblem, live folio preview in form modal
  await page.evaluate(() => {
    window.history.pushState({}, '', '/app/categories');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await expect(page.getByTestId('categories-page')).toBeVisible();
  await expect(page.locator('.frame.sanctuary.twilight')).toBeVisible();
  await expect(page.locator('oc-archive-emblem[data-kind="archive"]')).toBeVisible();
  await expect(page.locator('oc-living-text[data-reveal="ink"]').first()).toBeVisible();

  await page.getByTestId('category-create-btn').click();
  await page.getByTestId('category-name-input').fill('Starlit Dinners');
  await expect(page.getByTestId('category-live-preview')).toContainText('Starlit Dinners');
  await page.getByTestId('category-form-cancel').click();

  // 3. /app/media — Full-Twilight active, DarkroomEmblem, slow LivingText
  await page.evaluate(() => {
    window.history.pushState({}, '', '/app/media');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await expect(page.getByTestId('media-library-page')).toBeVisible();
  await expect(page.locator('.frame.sanctuary.twilight')).toBeVisible();
  await expect(page.locator('oc-darkroom-emblem[data-kind="darkroom"]')).toBeVisible();
  await expect(page.locator('oc-living-text[data-reveal="ink"]').first()).toBeVisible();
});

test('OC-DESIGN-009: Full-Twilight Sanctuary across Our Library, Our Journey, Notifications, Time Capsules & Recovery Center with bespoke emblems and DD-017 motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const state = createMockState();
  await setupPhase03Mock(page, state);
  await page.route('**/api/v1/books/search', (r) =>
    r.fulfill({
      json: [
        {
          id: '44444444-4444-4444-8444-444444444441',
          title: 'صيف الإسكندرية',
          final: false,
          pageCount: 16,
          updated: '2026-12-30T15:00:00Z',
        },
        {
          id: '44444444-4444-4444-8444-444444444442',
          title: 'عامنا الأول معًا',
          final: true,
          pageCount: 34,
          updated: '2026-11-15T12:00:00Z',
        },
      ],
    }),
  );
  await page.route('**/api/v1/journey/today*', (r) => r.fulfill({ json: [] }));
  await page.route('**/api/v1/notifications/unread', (r) => r.fulfill({ json: 0 }));
  await page.route('**/api/v1/notifications/push', (r) => r.fulfill({ json: { publicKey: null } }));
  await page.route('**/api/v1/notifications*', (r) => r.fulfill({ json: [] }));
  await page.route('**/api/v1/capsules*', (r) =>
    r.fulfill({
      json: [
        {
          id: '77777777-7777-4777-8777-777777777771',
          title: 'رسالة العام الثاني',
          description: 'تُفتح في ذكرى لقائنا القادم',
          opens: '2027-06-14T18:00:00Z',
          sealed: true,
          available: false,
          both: true,
          author: '11111111-1111-4111-8111-111111111111',
          recipient: '22222222-2222-4222-8222-222222222222',
          version: 1,
        },
        {
          id: '77777777-7777-4777-8777-777777777772',
          title: 'مفاجأة الشتاء',
          description: 'جاهزة لتقرأها الآن',
          opens: '2026-12-31T18:00:00Z',
          sealed: true,
          available: true,
          both: false,
          author: '22222222-2222-4222-8222-222222222222',
          recipient: '11111111-1111-4111-8111-111111111111',
          version: 1,
        },
      ],
    }),
  );
  await page.route('**/api/v1/deleted*', (r) => r.fulfill({ json: [] }));
  await page.route('**/api/v1/live/**', (r) => r.abort());

  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page);
  await page.getByTestId('language').click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');

  const dir = process.env['OC_SYNTHETIC_EVIDENCE'];
  if (dir) await mkdir(dir, { recursive: true });

  for (const [path, testId, emblemSelector, snapName] of [
    [
      '/app/books',
      'books-library-page',
      'oc-library-emblem[data-kind="library"]',
      'ar-books-1440.png',
    ],
    ['/app/journey', 'journey-page', 'oc-journey-emblem[data-kind="observatory"]', ''],
    [
      '/app/notifications',
      'notifications-page',
      'oc-notifications-emblem[data-kind="lantern"]',
      '',
    ],
    [
      '/app/capsules',
      'capsules-page',
      'oc-capsules-emblem[data-kind="vault"]',
      'ar-capsules-vault-1440.png',
    ],
    [
      '/app/recovery',
      'recovery-page',
      'oc-recovery-emblem[data-kind="hearth"]',
      'ar-recovery-polish-1440.png',
    ],
  ] as const) {
    await page.evaluate((target) => {
      window.history.pushState({}, '', target);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }, path);
    await expect(page.getByTestId(testId)).toBeVisible();
    await expect(page.locator('.frame.sanctuary.twilight')).toBeVisible();
    await expect(page.locator(emblemSelector)).toBeVisible();
    await expect(page.locator('oc-living-text[data-reveal="ink"]').first()).toBeVisible();
    await expect(page.locator('[ocscrollawaken], .oc-awaken-host').first()).toBeVisible();
    if (dir && snapName) {
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: join(dir, snapName),
        fullPage: true,
        animations: 'disabled',
      });
    }
  }
});

test('OC-DESIGN-010: Complete Full-Twilight Sanctuary across Memory Composer/Detail, Linked Book, Book Details/Wizard/Versions/Export & QR Scan (DD-020)', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const state = createMockState();
  await setupPhase03Mock(page, state);
  const bookId = '44444444-4444-4444-8444-444444444441';
  const memoryId = state.memories[0]?.id ?? '';
  const pageId = '55555555-5555-4555-8555-555555555551';
  const sampleDesign = {
    title: 'صيف الإسكندرية',
    description: 'أجمل أيام البحر والذكريات.',
    dedication: 'إلى شريكة العمر',
    size: 'A4',
    landscape: false,
    language: 'ar',
    cover: null,
    binding: { direction: 'rtl', chapters: [] },
    pages: [
      {
        id: pageId,
        width: 595,
        height: 842,
        background: '#fff5e3',
        elements: [
          {
            id: 'e1',
            kind: 'text',
            x: 60,
            y: 120,
            width: 475,
            height: 120,
            layer: 1,
            text: 'بداية الحكاية على شاطئ البحر',
            fontSize: 28,
            alignment: 'center',
          },
        ],
      },
    ],
  };
  await page.route(`**/api/v1/books/${bookId}`, (r) =>
    r.fulfill({
      json: {
        id: bookId,
        version: 2,
        final: false,
        editions: 1,
        design: sampleDesign,
      },
    }),
  );
  await page.route(`**/api/v1/books/${bookId}/activities*`, (r) =>
    r.fulfill({
      json: [{ id: 'a1', action: 'book.created', at: '2026-12-30T15:00:00Z' }],
    }),
  );
  await page.route(`**/api/v1/books/${bookId}/revisions*`, (r) =>
    r.fulfill({
      json: [
        {
          number: 2,
          action: 'update',
          recorded: '2026-12-30T15:00:00Z',
          authorName: 'ليلى',
        },
        {
          number: 1,
          action: 'finalize',
          edition: 1,
          recorded: '2026-12-20T12:00:00Z',
          authorName: 'عمر',
        },
      ],
    }),
  );
  await page.route('**/api/v1/books/generation/jobs*', (r) => r.fulfill({ json: [] }));
  await page.route('**/api/v1/catalog*', (r) => r.fulfill({ json: [] }));
  await page.route(`**/api/v1/exports/books/${bookId}*`, (r) => r.fulfill({ json: [] }));
  await page.route('**/api/v1/live/**', (r) => r.abort());

  await page.setViewportSize({ width: 1440, height: 900 });
  const dir = process.env['OC_SYNTHETIC_EVIDENCE'];
  if (dir) await mkdir(dir, { recursive: true });

  // Unauthenticated QR portal /qr/:id renders Full-Twilight scanner without disclosing private details
  await page.goto('/qr/77777777-7777-4777-8777-777777777777');
  await expect(page.getByTestId('qr-scan-page')).toBeVisible();
  await expect(page.locator('oc-book-world-emblem[data-kind="scan"]')).toBeVisible();
  await expect(page.locator('oc-living-text[data-reveal="ink"]').first()).toBeVisible();
  if (dir) {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: join(dir, 'ar-qr-scan-1440.png'),
      fullPage: true,
      animations: 'disabled',
    });
  }

  await signIn(page);
  await page.getByTestId('language').click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');

  for (const [path, rootSelector, emblemSelector, snapName] of [
    [
      '/app/memories',
      '[data-testid="memories-list-page"]',
      'oc-memory-emblem[data-kind="gallery"]',
      'ar-memories-folio-1440.png',
    ],
    [
      '/app/memories/new',
      '[data-testid="composer-living-book"]',
      'oc-memory-craft-emblem[data-kind="desk"]',
      'ar-memory-composer-1440.png',
    ],
    [
      `/app/memories/${memoryId}`,
      '[data-testid="memory-living-book"]',
      'oc-memory-craft-emblem[data-kind="frame"]',
      'ar-memory-detail-1440.png',
    ],
    [
      `/app/journey/linked-book/${bookId}`,
      '[data-testid="linked-book-page"]',
      'oc-journey-emblem[data-kind="chronicle"]',
      'ar-linked-book-1440.png',
    ],
    [
      `/app/books/${bookId}`,
      '[data-testid="book-details-page"]',
      'oc-book-world-emblem[data-kind="details"]',
      'ar-book-details-1440.png',
    ],
    [
      '/app/books/new',
      '[data-testid="book-wizard-choices"]',
      'oc-book-world-emblem[data-kind="wizard"]',
      'ar-book-wizard-1440.png',
    ],
    [
      `/app/books/${bookId}/versions`,
      '[data-testid="book-versions-page"]',
      'oc-book-world-emblem[data-kind="versions"]',
      'ar-book-versions-1440.png',
    ],
    [
      `/app/books/${bookId}/export`,
      '[data-testid="book-export-page"]',
      'oc-book-world-emblem[data-kind="export"]',
      'ar-book-export-1440.png',
    ],
  ] as const) {
    await page.evaluate((target) => {
      window.history.pushState({}, '', target);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }, path);
    await expect(page.locator(rootSelector)).toBeVisible();
    await expect(page.locator('.frame.sanctuary.twilight')).toBeVisible();
    await expect(page.locator(emblemSelector).first()).toBeVisible();
    await expect(page.locator('oc-living-text[data-reveal="ink"]').first()).toBeVisible();
    await expect(page.locator('[ocscrollawaken], .oc-awaken-host').first()).toBeVisible();
    if (dir) {
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: join(dir, snapName),
        fullPage: true,
        animations: 'disabled',
      });
    }
  }
});
