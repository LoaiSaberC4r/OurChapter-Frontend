import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { pair, sessionId, spaceId, userId } from '../fixtures/session';
import { solidPng } from '../fixtures/solid-png';

const adminId = '30000000-0000-4000-9000-000000000001';
const targetAccountId = '30000000-0000-4000-9000-000000000002';
const partnerId = '30000000-0000-4000-9000-000000000004';
const photoId = '30000000-0000-4000-9000-000000000010';
const categoryId1 = '30000000-0000-4000-9000-000000000101';
const categoryId2 = '30000000-0000-4000-9000-000000000102';
const jobId = '30000000-0000-4000-9000-000000000201';
const settingId = '30000000-0000-4000-9000-000000000301';

const ALL_PERMISSIONS = [
  'accounts.manage',
  'couples.read',
  'platform.read',
  'settings.manage',
  'audit.read',
  'support.manage',
  'catalog.manage',
  'jobs.retry',
  'jobs.manage',
  'storage.manage',
  'backup.manage',
  'permissions.manage',
  'security.read',
  'search.manage',
] as const;

const SEEDED_PNG_BYTES = solidPng(48, 48, [231, 111, 129]);
const SEEDED_PNG_DATA_URI = `data:image/png;base64,${SEEDED_PNG_BYTES.toString('base64')}`;

interface CatalogItemMock {
  id: string;
  kind: string;
  english: string;
  arabic: string;
  definition: string | null;
  version: number;
  published: boolean;
}

interface AdminMockOptions {
  readonly accountId?: string;
  readonly email?: string;
  readonly displayName?: string;
  readonly spaceId?: string | null;
  readonly permissions?: readonly string[];
  readonly selfPermissionsAllowed?: boolean;
  readonly requireTwoFactor?: boolean;
  readonly catalog?: CatalogItemMock[];
  readonly failNextCatalogPutWith409?: boolean;
  readonly features?: { generation?: boolean; import?: boolean; bulk?: boolean };
}

function defaultSeededCatalog(): CatalogItemMock[] {
  return [
    {
      id: categoryId1,
      kind: 'category',
      english: 'Anniversaries',
      arabic: 'ذكرياتنا السنوية',
      definition: JSON.stringify({
        icon: 'calendar-heart',
        color: '#E76F81',
        description: 'Yearly milestones together',
        artwork: SEEDED_PNG_DATA_URI,
      }),
      version: 1,
      published: true,
    },
    {
      id: categoryId2,
      kind: 'category',
      english: 'Travel',
      arabic: 'السفر',
      definition: JSON.stringify({
        icon: 'plane',
        color: '#4F7CAC',
        description: 'Trips and adventures',
        artwork: SEEDED_PNG_DATA_URI,
      }),
      version: 1,
      published: true,
    },
    {
      id: '30000000-0000-4000-9000-000000000103',
      kind: 'template',
      english: 'Photo and Story',
      arabic: 'صورة وقصة',
      definition: JSON.stringify({
        width: 800,
        height: 1120,
        background: '#FFF5E3',
        elements: [
          {
            id: '30000000-0000-4000-9000-000000000199',
            kind: 'placeholder',
            x: 60,
            y: 60,
            width: 680,
            height: 600,
            layer: 1,
          },
        ],
      }),
      version: 1,
      published: true,
    },
    {
      id: '30000000-0000-4000-9000-000000000104',
      kind: 'theme',
      english: 'Romantic',
      arabic: 'رومانسي',
      definition: JSON.stringify({ background: '#FFF5E3', text: '#794B36', font: 'serif' }),
      version: 1,
      published: true,
    },
    {
      id: '30000000-0000-4000-9000-000000000105',
      kind: 'space-theme',
      english: 'Ocean',
      arabic: 'المحيط',
      definition: JSON.stringify({ background: '#EEF6FB', text: '#1D4E6B', font: 'sans-serif' }),
      version: 1,
      published: true,
    },
    {
      id: '30000000-0000-4000-9000-000000000106',
      kind: 'font',
      english: 'Serif',
      arabic: 'خط كلاسيكي',
      definition: 'serif',
      version: 1,
      published: true,
    },
    {
      id: '30000000-0000-4000-9000-000000000107',
      kind: 'setting',
      english: 'Book Generation',
      arabic: 'إنشاء الكتب',
      definition: JSON.stringify({ key: 'generation', enabled: true }),
      version: 1,
      published: true,
    },
  ];
}

async function installAdminBackend(page: Page, options: AdminMockOptions = {}) {
  const accountId = options.accountId ?? adminId;
  const email = options.email ?? 'admin@example.test';
  const displayName = options.displayName ?? 'Platform Admin';
  const currentSpaceId = options.spaceId === undefined ? null : options.spaceId;
  const granted = new Set<string>(options.permissions ?? ALL_PERMISSIONS);
  const selfPermissionsAllowed =
    options.selfPermissionsAllowed ?? granted.has('permissions.manage');
  let failNextCatalogPutWith409 = options.failNextCatalogPutWith409 ?? false;

  const catalogItems: CatalogItemMock[] = options.catalog
    ? options.catalog.map((x) => ({ ...x }))
    : defaultSeededCatalog();

  const accounts = [
    { id: accountId, email, confirmed: true, suspended: false },
    { id: targetAccountId, email: 'editor@example.test', confirmed: true, suspended: false },
  ];

  const targetPermissions = {
    permissions: ['permissions.manage', 'platform.read'],
    version: 'perm-v4',
  };

  const settingsItems: CatalogItemMock[] = [
    {
      id: settingId,
      kind: 'setting',
      english: 'Book Generation',
      arabic: 'إنشاء الكتب',
      definition: JSON.stringify({ key: 'generation', enabled: true }),
      version: 2,
      published: true,
    },
  ];

  const jobs = [
    {
      id: jobId,
      kind: 'generation',
      state: 'failed',
      attempts: 2,
      error: 'Render timeout',
      created: '2026-12-28T10:00:00Z',
    },
  ];

  const tracked = {
    catalogPuts: [] as Record<string, unknown>[],
    suspensionCalls: [] as string[],
    permissionPuts: [] as Record<string, unknown>[],
    settingPuts: [] as Record<string, unknown>[],
    jobRetries: 0,
    writeProbes: [] as string[],
    adminRequests: [] as string[],
    mePermissionCalls: 0,
  };

  function computeEffectiveFeatures() {
    let generation = options.features?.generation ?? true;
    let imp = options.features?.import ?? true;
    let bulk = options.features?.bulk ?? true;
    for (const s of settingsItems) {
      if (!s.published || !s.definition) continue;
      try {
        const parsed = JSON.parse(s.definition) as { key?: string; enabled?: boolean };
        if (parsed.enabled === false) {
          if (parsed.key === 'generation') generation = false;
          if (parsed.key === 'import') imp = false;
          if (parsed.key === 'bulk') bulk = false;
        }
      } catch {
        /* ignore invalid legacy json */
      }
    }
    return { generation, import: imp, bulk };
  }

  await page.route('**/api/v1/me/permissions', (route) => {
    tracked.mePermissionCalls += 1;
    return route.fulfill({
      json: { isAdmin: granted.size > 0, permissions: [...granted] },
    });
  });
  await page.route('**/api/v1/me/features', (route) =>
    route.fulfill({ json: computeEffectiveFeatures() }),
  );

  await page.route('**/api/v1/auth/login', async (route) => {
    const body = route.request().postDataJSON() as { secondFactor?: string };
    if (options.requireTwoFactor && !body.secondFactor) {
      await route.fulfill({
        status: 401,
        json: {
          status: 401,
          code: 'auth.two_factor_required',
          title: 'Two-factor code required',
        },
      });
      return;
    }
    await route.fulfill({ json: pair(1) });
  });
  await page.route('**/api/v1/auth/refresh', (route) => route.fulfill({ json: pair(2) }));
  await page.route('**/api/v1/auth/logout', (route) => route.fulfill({ status: 200, body: '' }));

  await page.route('**/api/v1/account', (route) =>
    route.fulfill({
      json: {
        id: accountId,
        email,
        displayName,
        language: 'en',
        zone: 'UTC',
        notifyEmail: false,
        twoFactor: !!options.requireTwoFactor,
        spaceId: currentSpaceId,
        muted: [],
      },
    }),
  );
  await page.route('**/api/v1/account/security', (route) =>
    route.fulfill({
      json: {
        currentSession: sessionId,
        verified: true,
        twoFactor: !!options.requireTwoFactor,
        recoveryCodes: 0,
        restricted: false,
        sessions: [],
        events: [],
        signals: [],
      },
    }),
  );
  await page.route('**/api/v1/locale', (route) =>
    route.fulfill({ json: { language: 'en', zone: 'UTC' } }),
  );
  await page.route('**/api/v1/space', (route) => {
    if (!currentSpaceId) {
      return route.fulfill({ status: 404, json: { status: 404, code: 'missing' } });
    }
    return route.fulfill({
      json: {
        id: currentSpaceId,
        name: 'Layla & Omar',
        photoId,
        since: '2020-02-29',
        engagement: null,
        wedding: null,
        specialDate: null,
        story: 'Our private chapter',
        theme: 'Ocean',
        color: '#725448',
        active: true,
        version: 1,
        partners: [accountId, partnerId],
      },
    });
  });

  // Ordinary workspace endpoints (for regression / dual-context checks)
  await page.route('**/api/v1/journey*', (route) =>
    route.fulfill({
      json: {
        summary: {
          memories: 4,
          photos: 8,
          books: 1,
          capsules: 0,
          categories: 2,
          daysTogether: 1000,
        },
        milestones: [],
        anniversaries: [],
        upcoming: [],
      },
    }),
  );
  await page.route('**/api/v1/memories*', (route) =>
    route.fulfill({
      json: {
        items: [
          {
            id: '30000000-0000-4000-9000-000000000501',
            title: 'Sunset by the Nile',
            date: '2026-04-01',
            primary: photoId,
            location: 'Cairo',
            version: 1,
          },
        ],
        total: 1,
        offset: 0,
        count: 24,
      },
    }),
  );
  await page.route('**/api/v1/books*', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/v1/invitations', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/v1/catalog', (route) =>
    route.fulfill({ json: catalogItems.filter((i) => i.kind !== 'setting' && i.published) }),
  );
  await page.route('**/api/v1/categories', (route) =>
    route.fulfill({
      json: [
        {
          id: categoryId1,
          name: 'Anniversaries',
          image: null,
          position: 0,
          hidden: false,
          version: 1,
          icon: 'calendar-heart',
          color: '#E76F81',
          description: 'Yearly milestones together',
          isDefault: true,
          representative: SEEDED_PNG_DATA_URI,
          memoryCount: 2,
        },
      ],
    }),
  );
  await page.route(`**/api/v1/media/${photoId}*`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'image/jpeg',
      headers: { 'Content-Length': String(SEEDED_PNG_BYTES.length) },
      body: SEEDED_PNG_BYTES,
    }),
  );

  // Admin endpoints
  await page.route('**/api/v1/admin/statistics', (route) => {
    tracked.adminRequests.push(route.request().url());
    if (!granted.has('platform.read')) {
      return route.fulfill({ status: 403, json: { status: 403, code: 'forbidden' } });
    }
    return route.fulfill({
      json: {
        accounts: 42,
        spaces: 18,
        memories: 315,
        books: 12,
        bytes: 52428800,
        jobs: 64,
        pendingJobs: 3,
        runningJobs: 1,
        failedJobs: 2,
      },
    });
  });

  await page.route('**/api/v1/admin/health*', (route) => {
    if (!granted.has('platform.read')) {
      return route.fulfill({ status: 403, json: { status: 403, code: 'forbidden' } });
    }
    return route.fulfill({
      json: { database: true, failedJobs: 2, missingObjects: 0 },
    });
  });

  await page.route(/\/api\/v1\/admin\/accounts(?:\?.*)?$/, (route) => {
    if (!granted.has('accounts.manage')) {
      return route.fulfill({ status: 403, json: { status: 403, code: 'forbidden' } });
    }
    return route.fulfill({ json: accounts });
  });

  await page.route(/\/api\/v1\/admin\/accounts\/([^/]+)\/suspension(?:\?.*)?$/, async (route) => {
    if (!granted.has('accounts.manage')) {
      await route.fulfill({ status: 403, json: { status: 403, code: 'forbidden' } });
      return;
    }
    const url = new URL(route.request().url());
    const id = /\/accounts\/([^/]+)\/suspension/.exec(url.pathname)?.[1] ?? '';
    const suspended = url.searchParams.get('suspended') === 'true';
    tracked.suspensionCalls.push(`${id}:${suspended}`);
    const row = accounts.find((a) => a.id === id);
    if (row) row.suspended = suspended;
    await route.fulfill({ status: 200, body: '' });
  });

  await page.route('**/api/v1/admin/permissions', (route) => {
    if (!granted.has('permissions.manage')) {
      return route.fulfill({ status: 403, json: { status: 403, code: 'forbidden' } });
    }
    return route.fulfill({ json: [...ALL_PERMISSIONS] });
  });

  await page.route(/\/api\/v1\/admin\/accounts\/([^/]+)\/permissions$/, async (route) => {
    tracked.adminRequests.push(route.request().url());
    const id = /\/accounts\/([^/]+)\/permissions$/.exec(
      new URL(route.request().url()).pathname,
    )?.[1];
    if (route.request().method() === 'GET') {
      if (id === accountId) {
        if (!selfPermissionsAllowed) {
          await route.fulfill({ status: 403, json: { status: 403, code: 'forbidden' } });
          return;
        }
        await route.fulfill({ json: { permissions: [...granted], version: 'self-v1' } });
        return;
      }
      if (!granted.has('permissions.manage')) {
        await route.fulfill({ status: 403, json: { status: 403, code: 'forbidden' } });
        return;
      }
      await route.fulfill({ json: targetPermissions });
      return;
    }
    if (!granted.has('permissions.manage')) {
      await route.fulfill({ status: 403, json: { status: 403, code: 'forbidden' } });
      return;
    }
    const body = route.request().postDataJSON() as { permissions: string[]; version: string };
    tracked.permissionPuts.push(body);
    targetPermissions.permissions = body.permissions;
    targetPermissions.version = 'perm-v5';
    await route.fulfill({ json: targetPermissions });
  });

  await page.route(/\/api\/v1\/admin\/couples(?:\?.*)?$/, (route) => {
    if (!granted.has('couples.read')) {
      return route.fulfill({ status: 403, json: { status: 403, code: 'forbidden' } });
    }
    return route.fulfill({
      json: [
        {
          id: spaceId,
          active: true,
          restricted: false,
          members: 2,
          memories: 15,
          bytes: 1048576,
        },
      ],
    });
  });

  await page.route(/\/api\/v1\/admin\/catalog(?:\/([^/]+))?$/, async (route) => {
    if (!granted.has('catalog.manage')) {
      await route.fulfill({ status: 403, json: { status: 403, code: 'forbidden' } });
      return;
    }
    if (route.request().method() === 'GET') {
      await route.fulfill({ json: catalogItems });
      return;
    }
    const id = /\/catalog\/([^/]+)$/.exec(new URL(route.request().url()).pathname)?.[1];
    const body = route.request().postDataJSON() as {
      kind: string;
      english: string;
      arabic: string;
      definition?: string | null;
      published: boolean;
      version: number;
      rightsConfirmed: boolean;
    };
    tracked.catalogPuts.push(body);
    if (route.request().method() === 'PUT' && id) {
      if (failNextCatalogPutWith409) {
        failNextCatalogPutWith409 = false;
        const existing = catalogItems.find((i) => i.id === id);
        if (existing) existing.version += 1;
        await route.fulfill({
          status: 409,
          json: { status: 409, code: 'conflict', title: 'Version conflict' },
        });
        return;
      }
      const idx = catalogItems.findIndex((i) => i.id === id);
      if (idx >= 0) {
        const updated: CatalogItemMock = {
          id,
          kind: body.kind,
          english: body.english,
          arabic: body.arabic,
          definition: body.definition ?? null,
          published: body.published,
          version: body.version + 1,
        };
        catalogItems[idx] = updated;
        await route.fulfill({ json: updated });
        return;
      }
    }
    await route.fulfill({ status: 404, json: { status: 404, code: 'missing' } });
  });

  await page.route(/\/api\/v1\/admin\/settings(?:\/([^/]+))?$/, async (route) => {
    if (!granted.has('settings.manage')) {
      await route.fulfill({ status: 403, json: { status: 403, code: 'forbidden' } });
      return;
    }
    if (route.request().method() === 'GET') {
      await route.fulfill({ json: settingsItems });
      return;
    }
    const body = route.request().postDataJSON() as {
      kind: string;
      english: string;
      arabic: string;
      definition?: string | null;
      published: boolean;
      version: number;
    };
    tracked.settingPuts.push(body);
    settingsItems[0] = {
      id: settingId,
      kind: 'setting',
      english: body.english,
      arabic: body.arabic,
      definition: body.definition ?? null,
      published: body.published,
      version: body.version + 1,
    };
    await route.fulfill({ json: settingsItems[0] });
  });

  await page.route(/\/api\/v1\/admin\/jobs(?:\?.*)?$/, (route) => {
    if (!granted.has('jobs.manage')) {
      return route.fulfill({ status: 403, json: { status: 403, code: 'forbidden' } });
    }
    return route.fulfill({ json: jobs });
  });

  await page.route(/\/api\/v1\/admin\/jobs\/([^/]+)\/retry$/, async (route) => {
    tracked.writeProbes.push(route.request().url());
    if (!granted.has('jobs.retry')) {
      await route.fulfill({ status: 403, json: { status: 403, code: 'forbidden' } });
      return;
    }
    tracked.jobRetries += 1;
    await new Promise((r) => setTimeout(r, 80));
    const firstJob = jobs[0];
    if (firstJob) jobs[0] = { ...firstJob, state: 'pending' };
    await route.fulfill({
      status: 202,
      json: { id: jobId, operation: 'retry-1', state: 'pending' },
    });
  });

  await page.route('**/api/v1/admin/storage/health', (route) =>
    route.fulfill(
      granted.has('storage.manage')
        ? { json: { active: 10, bytes: 1024, failedJobs: 0, missing: 0, pendingDeletion: 0 } }
        : { status: 403, json: { status: 403, code: 'forbidden' } },
    ),
  );
  await page.route('**/api/v1/admin/backups', (route) =>
    route.fulfill(
      granted.has('backup.manage')
        ? { json: [] }
        : { status: 403, json: { status: 403, code: 'forbidden' } },
    ),
  );
  await page.route('**/api/v1/admin/security', (route) =>
    route.fulfill(
      granted.has('security.read')
        ? { json: [] }
        : { status: 403, json: { status: 403, code: 'forbidden' } },
    ),
  );
  await page.route('**/api/v1/admin/support', (route) =>
    route.fulfill(
      granted.has('support.manage')
        ? { json: [] }
        : { status: 403, json: { status: 403, code: 'forbidden' } },
    ),
  );
  await page.route('**/api/v1/admin/audit', (route) =>
    route.fulfill(
      granted.has('audit.read')
        ? { json: [] }
        : { status: 403, json: { status: 403, code: 'forbidden' } },
    ),
  );
  await page.route('**/api/v1/admin/search/rebuild', (route) => {
    tracked.writeProbes.push(route.request().url());
    return route.fulfill({ status: 403, json: { status: 403, code: 'forbidden' } });
  });

  return { tracked, setFail409: (v: boolean) => (failNextCatalogPutWith409 = v) };
}

test.describe('OC-FE-MASTER-013 Essential Tests (ET-01..ET-07)', () => {
  test('ET-01 & ET-02: SuperAdmin 2FA routing without Couple Space, partial admin menu filtering, and session-preserving denial', async ({
    page,
  }) => {
    // 1. Dedicated SuperAdmin (no Couple Space) with 2FA routes directly to /admin/dashboard.
    await installAdminBackend(page, {
      spaceId: null,
      permissions: ALL_PERMISSIONS,
      requireTwoFactor: true,
    });
    await page.goto('/auth/login');
    await page.getByTestId('login-email').fill('admin@example.test');
    await page.getByTestId('login-password').fill('ValidPassphrase123!');
    await page.getByTestId('login-submit').click();

    await expect(page).toHaveURL(/\/auth\/2fa$/);
    await page.getByTestId('twofa-code').fill('654321');
    await page.getByTestId('twofa-submit').click();

    await expect(page).toHaveURL(/\/admin\/dashboard$/);
    await expect(page.getByTestId('admin-dashboard')).toBeVisible();
    await expect(page.getByTestId('admin-kpi-section')).toContainText('42');
    await expect(page.getByTestId('health-db-status')).toBeVisible();
    await expect(page.getByTestId('admin-nav-group-overview')).toBeVisible();
    await expect(page.getByTestId('admin-nav-group-governance')).toBeVisible();

    // Logout clears cached permissions and returns to login.
    await page.getByTestId('admin-sidebar-signout').click();
    await expect(page).toHaveURL(/\/auth\/login/);

    // 2. Partial admin with ONLY catalog.manage is recognized automatically on ordinary login (no checkbox, zero admin probes).
    await page.unrouteAll();
    const partial = await installAdminBackend(page, {
      spaceId: null,
      permissions: ['catalog.manage'],
      selfPermissionsAllowed: false,
    });
    await page.goto('/auth/login');
    await page.getByTestId('login-email').fill('catalog@example.test');
    await page.getByTestId('login-password').fill('ValidPassphrase123!');
    await page.getByTestId('login-submit').click();

    await expect(page).toHaveURL(/\/admin\/catalog\/categories$/);
    await expect(page.getByTestId('admin-nav-group-content')).toBeVisible();
    await expect(page.getByTestId('admin-nav-group-overview')).toHaveCount(0);
    await expect(page.getByTestId('admin-nav-group-users')).toHaveCount(0);
    await expect(page.getByTestId('admin-nav-group-operations')).toHaveCount(0);
    await expect(page.getByTestId('admin-nav-group-governance')).toHaveCount(0);
    // Zero admin permission probing requests occurred; only GET /api/v1/me/permissions was used.
    expect(partial.tracked.mePermissionCalls).toBe(1);
    expect(partial.tracked.adminRequests).toEqual([]);
    expect(partial.tracked.writeProbes).toEqual([]);

    // Unauthorized direct admin route denies locally without logging out.
    await page.waitForFunction(() => !!window.ocProof);
    await page.evaluate(() => window.ocProof.navigate('/admin/accounts'));
    await expect(page).toHaveURL(/\/admin\/access-denied$/);
    await expect(page.getByTestId('admin-access-denied')).toBeVisible();
    await page.getByTestId('admin-denied-home').click();
    await expect(page).toHaveURL(/\/admin\/catalog\/categories$/);

    // 3. Ordinary Couple Space member denied admin route keeps their active workspace session with zero admin probes.
    await page.unrouteAll();
    const ordinary = await installAdminBackend(page, {
      accountId: userId,
      email: 'member@example.test',
      displayName: 'Layla',
      spaceId,
      permissions: [],
      selfPermissionsAllowed: false,
    });
    await page.goto('/auth/login');
    await page.getByTestId('login-email').fill('member@example.test');
    await page.getByTestId('login-password').fill('ValidPassphrase123!');
    await page.getByTestId('login-submit').click();
    await expect(page).toHaveURL(/\/app\/home$/);
    expect(ordinary.tracked.adminRequests).toEqual([]);

    await page.waitForFunction(() => !!window.ocProof);
    await page.evaluate(() => window.ocProof.navigate('/admin/accounts'));
    await expect(page).toHaveURL(/\/admin\/access-denied$/);
    await page.getByTestId('admin-denied-workspace').click();
    await expect(page).toHaveURL(/\/app\/home$/);
  });

  test('ET-03: Default Categories preserves artwork, requires rightsConfirmed, recovers 409, and warns on last published', async ({
    page,
  }) => {
    const mock = await installAdminBackend(page, {
      spaceId: null,
      permissions: ALL_PERMISSIONS,
    });

    await page.goto('/auth/login');
    await page.getByTestId('login-email').fill('admin@example.test');
    await page.getByTestId('login-password').fill('ValidPassphrase123!');
    await page.getByTestId('login-submit').click();
    await expect(page).toHaveURL(/\/admin\/dashboard$/);

    await page.getByTestId('admin-nav-catalog-categories').click();
    await expect(page).toHaveURL(/\/admin\/catalog\/categories$/);
    await expect(page.getByTestId(`admin-category-card-${categoryId1}`)).toBeVisible();
    await expect(
      page.getByTestId(`admin-category-card-${categoryId1}`).locator('img'),
    ).toBeVisible();

    // Edit description without touching artwork -> must require rights confirmation before saving.
    await page.getByTestId(`admin-category-edit-${categoryId1}`).click();
    await expect(page.getByTestId('admin-category-editor-form')).toBeVisible();
    await page.getByTestId('admin-cat-desc').fill('Updated milestone description');
    await page.getByTestId('admin-category-save-btn').click();
    await expect(page.getByTestId('admin-category-editor-error')).toBeVisible();

    await page.getByTestId('admin-cat-rights').check();
    await page.getByTestId('admin-category-save-btn').click();
    await expect(page.getByTestId('admin-categories-feedback')).toBeVisible();
    expect(mock.tracked.catalogPuts).toHaveLength(1);
    const savedDef = JSON.parse(String(mock.tracked.catalogPuts[0]?.['definition'])) as Record<
      string,
      unknown
    >;
    expect(savedDef['artwork']).toBe(SEEDED_PNG_DATA_URI);
    expect(savedDef['description']).toBe('Updated milestone description');
    expect(mock.tracked.catalogPuts[0]?.['rightsConfirmed']).toBe(true);

    // HTTP 409 conflict reloads latest authoritative version cleanly.
    mock.setFail409(true);
    await page.getByTestId(`admin-category-edit-${categoryId1}`).click();
    await page.getByTestId('admin-cat-rights').check();
    await page.getByTestId('admin-category-save-btn').click();
    await expect(page.getByTestId('admin-categories-feedback')).toContainText(/updated|reload/i);

    // Unpublish first category, then unpublish the last published category -> warning modal & danger banner.
    await page.getByTestId(`admin-category-toggle-${categoryId2}`).click();
    await page.locator('dialog[open] button.danger').click();
    await expect(page.getByTestId(`admin-category-published-${categoryId2}`)).toContainText(
      /unpublished/i,
    );

    await page.getByTestId(`admin-category-toggle-${categoryId1}`).click();
    await expect(page.getByTestId('admin-unpublish-confirm-body')).toContainText(
      /last published default category/i,
    );
    await page.locator('dialog[open] button.danger').click();
    await expect(page.getByTestId('admin-no-published-categories-warning')).toBeVisible();
  });

  test('ET-04: Seeded category artwork renders in user workspace and Book Wizard isolates book themes/templates from space-themes', async ({
    page,
  }) => {
    await installAdminBackend(page, {
      accountId: userId,
      email: 'member@example.test',
      displayName: 'Layla',
      spaceId,
      permissions: [],
      selfPermissionsAllowed: false,
    });

    await page.goto('/auth/login');
    await page.getByTestId('login-email').fill('member@example.test');
    await page.getByTestId('login-password').fill('ValidPassphrase123!');
    await page.getByTestId('login-submit').click();
    await expect(page).toHaveURL(/\/app\/home$/);

    // User categories page renders seeded inline PNG artwork.
    await page.locator('a[href="/app/categories"]').first().click();
    await expect(page).toHaveURL(/\/app\/categories$/);
    await expect(page.getByTestId(`category-card-${categoryId1}`)).toContainText('Anniversaries');
    await expect(
      page.getByTestId(`category-card-${categoryId1}`).locator('img[src^="blob:"]'),
    ).toBeVisible();

    // Book Wizard step 3 includes Book Theme ('Romantic') and Template ('Photo and Story'), never Space Theme ('Ocean') or Settings.
    await page.waitForFunction(() => !!window.ocProof);
    await page.evaluate(() => window.ocProof.navigate('/app/books/new'));
    await expect(page).toHaveURL(/\/app\/books\/new$/);
    await page.locator('.choice button.primary').click();
    await page.locator('.results article button').first().click();
    await page.locator('footer.dock button.primary').click();
    await page.locator('input[required]').fill('Our First Chapter');
    await page.locator('footer.dock button.primary').click();
    await expect(page.getByText('Romantic')).toBeVisible();
    await expect(page.getByText('Photo and Story')).toBeVisible();
    await expect(page.getByText('Ocean')).toHaveCount(0);
    await expect(page.getByText('Book Generation')).toHaveCount(0);
  });

  test('ET-05: Account suspension confirmation, protected permissions version preservation, settings toggle, and job retry guard', async ({
    page,
  }) => {
    const mock = await installAdminBackend(page, {
      spaceId: null,
      permissions: ALL_PERMISSIONS,
    });

    await page.goto('/auth/login');
    await page.getByTestId('login-email').fill('admin@example.test');
    await page.getByTestId('login-password').fill('ValidPassphrase123!');
    await page.getByTestId('login-submit').click();
    await expect(page).toHaveURL(/\/admin\/dashboard$/);

    // Account management: self-suspension prevented, other account confirmed.
    await page.getByTestId('admin-nav-accounts').click();
    await expect(page.getByTestId(`account-row-${adminId}`)).toBeVisible();
    await expect(page.getByTestId(`toggle-suspend-${adminId}`)).toHaveCount(0);
    await page.getByTestId(`toggle-suspend-${targetAccountId}`).click();
    await expect(page.getByTestId('suspend-confirm-body')).toBeVisible();
    await page.locator('dialog[open] button.danger').click();
    expect(mock.tracked.suspensionCalls).toEqual([`${targetAccountId}:true`]);

    // Permissions management: preserves disabled permissions.manage + exact version.
    await page.getByTestId(`manage-permissions-${targetAccountId}`).click();
    await expect(page).toHaveURL(/\/admin\/permissions/);
    await expect(page.getByTestId('permissions-editor')).toBeVisible();
    await expect(page.getByTestId('perm-check-permissions.manage')).toBeDisabled();
    await expect(page.getByTestId('perm-check-permissions.manage')).toBeChecked();

    await page.getByTestId('perm-check-catalog.manage').check();
    await page.getByTestId('permissions-save-btn').click();
    await page.locator('dialog[open] button.oc-btn:not(.secondary):not(.ghost)').click();
    await expect(page.getByTestId('permissions-feedback')).toBeVisible();
    expect(mock.tracked.permissionPuts).toHaveLength(1);
    expect(mock.tracked.permissionPuts[0]?.['version']).toBe('perm-v4');
    expect(mock.tracked.permissionPuts[0]?.['permissions']).toContain('permissions.manage');
    expect(mock.tracked.permissionPuts[0]?.['permissions']).toContain('catalog.manage');

    // Platform settings toggle displays effective availability and warns when unpublishing a disabled setting.
    await page.getByTestId('admin-nav-settings').click();
    await expect(page.getByTestId('setting-card-generation')).toBeVisible();
    await expect(page.getByTestId('setting-effective-generation')).toContainText(/enabled/i);
    await page.getByTestId('setting-toggle-generation').click();
    await expect(page.getByTestId('setting-confirm-body')).toBeVisible();
    await page.locator('dialog[open] button.oc-btn:not(.secondary):not(.ghost)').click();
    expect(mock.tracked.settingPuts).toHaveLength(1);
    expect(mock.tracked.settingPuts[0]?.['published']).toBe(true);
    expect(JSON.parse(String(mock.tracked.settingPuts[0]?.['definition']))).toEqual({
      key: 'generation',
      enabled: false,
    });
    await expect(page.getByTestId('setting-effective-generation')).toContainText(/disabled/i);

    // Unpublishing a disabled setting displays the required warning and refreshes effective availability to enabled by default.
    await page.getByTestId('setting-publish-generation').click();
    await expect(page.getByTestId('setting-unpublish-warning')).toContainText(
      /Unpublishing this setting may enable the feature again/i,
    );
    await page.locator('dialog[open] button.oc-btn:not(.secondary):not(.ghost)').click();
    await expect(page.getByTestId('setting-effective-generation')).toContainText(/default/i);

    // Jobs: retry allowed when jobs.retry is granted and prevents duplicate submissions.
    await page.getByTestId('admin-nav-jobs').click();
    await expect(page.getByTestId(`job-row-${jobId}`)).toBeVisible();
    await page.getByTestId(`job-retry-${jobId}`).click();
    await expect(page.getByTestId('job-action-confirm-body')).toBeVisible();
    await page.locator('dialog[open] button.oc-btn:not(.secondary):not(.ghost)').click();
    await expect(page.getByTestId('jobs-feedback')).toBeVisible();
    expect(mock.tracked.jobRetries).toBe(1);

    // Partial admin with jobs.manage ONLY (no jobs.retry) logs in automatically without checkbox and cannot invoke retry.
    await page.unrouteAll();
    await installAdminBackend(page, {
      spaceId: null,
      permissions: ['jobs.manage'],
      selfPermissionsAllowed: false,
    });
    await page.goto('/auth/login');
    await page.getByTestId('login-email').fill('ops@example.test');
    await page.getByTestId('login-password').fill('ValidPassphrase123!');
    await page.getByTestId('login-submit').click();
    await expect(page).toHaveURL(/\/admin\/jobs$/);
    await expect(page.getByTestId('jobs-retry-notice')).toBeVisible();
    await expect(page.getByTestId(`job-retry-${jobId}`)).toHaveCount(0);
  });

  test('ET-06: Ordinary user onboarding handles space-theme separation, catalog.unavailable recovery, and invite/QR routes', async ({
    page,
  }) => {
    let publishCategories = false;
    let currentSpaceId: string | null = null;
    await page.route('**/api/v1/auth/login', (route) => route.fulfill({ json: pair(1) }));
    await page.route('**/api/v1/account', (route) =>
      route.fulfill({
        json: {
          id: userId,
          email: 'newuser@example.test',
          displayName: 'Nour',
          language: 'en',
          zone: 'UTC',
          notifyEmail: false,
          twoFactor: false,
          spaceId: currentSpaceId,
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
      route.fulfill({ json: { language: 'en', zone: 'UTC' } }),
    );
    await page.route('**/api/v1/me/permissions', (route) =>
      route.fulfill({ json: { isAdmin: false, permissions: [] } }),
    );
    await page.route('**/api/v1/me/features', (route) =>
      route.fulfill({ json: { generation: true, import: true, bulk: true } }),
    );
    await page.route('**/api/v1/catalog', (route) =>
      route.fulfill({
        json: defaultSeededCatalog().filter(
          (i) => i.kind !== 'setting' && (publishCategories || i.kind !== 'category'),
        ),
      }),
    );
    let uploadSize = SEEDED_PNG_BYTES.length;
    await page.route('**/api/v1/media/uploads', async (route) => {
      const items = route.request().postDataJSON() as { size: number }[];
      uploadSize = items[0]?.size ?? SEEDED_PNG_BYTES.length;
      await route.fulfill({
        json: [
          {
            id: photoId,
            received: 0,
            size: uploadSize,
            state: 'uploading',
            version: 1,
            duplicateOf: null,
          },
        ],
      });
    });
    await page.route(/\/api\/v1\/media\/uploads\/([^/?]+)(?:\?.*)?$/, (route) =>
      route.fulfill({
        json: {
          id: photoId,
          received: uploadSize,
          size: uploadSize,
          state: 'ready',
          version: 2,
          duplicateOf: null,
        },
      }),
    );
    await page.route('**/api/v1/space', async (route) => {
      if (route.request().method() === 'POST') {
        if (!publishCategories) {
          await route.fulfill({
            status: 503,
            json: { status: 503, code: 'catalog.unavailable', title: 'No default categories' },
          });
          return;
        }
        currentSpaceId = spaceId;
        await route.fulfill({ json: { id: spaceId, version: 1 } });
        return;
      }
      if (!currentSpaceId) {
        await route.fulfill({ status: 404, json: { status: 404, code: 'missing' } });
        return;
      }
      await route.fulfill({
        json: {
          id: currentSpaceId,
          name: 'Nour & Karim',
          photoId,
          since: null,
          engagement: null,
          wedding: null,
          specialDate: null,
          story: null,
          theme: 'Ocean',
          color: null,
          active: false,
          version: 1,
          partners: [userId],
        },
      });
    });

    await page.goto('/auth/login');
    await page.getByTestId('login-email').fill('newuser@example.test');
    await page.getByTestId('login-password').fill('ValidPassphrase123!');
    await page.getByTestId('login-submit').click();
    await expect(page).toHaveURL(/\/onboarding$/);

    // Step 0: Space name
    await page.getByTestId('onboarding-name').fill('Nour & Karim');
    await page.getByTestId('onboarding-next').click();

    // Step 1: Space photo upload
    await page.locator('input[type="file"]').setInputFiles({
      name: 'space.png',
      mimeType: 'image/png',
      buffer: SEEDED_PNG_BYTES,
    });
    await expect(page.getByTestId('onboarding-next')).toBeEnabled();
    await page.getByTestId('onboarding-next').click();

    // Step 2: Space theme select only includes 'space-theme' ('Ocean'), never book theme ('Romantic')
    const themeSelect = page.getByTestId('onboarding-theme');
    await expect(themeSelect).toBeVisible();
    await expect(themeSelect.locator('option')).toContainText(['Ocean']);
    expect(await themeSelect.locator('option').allTextContents()).not.toContain('Romantic');
    await themeSelect.selectOption('Ocean');
    await page.getByTestId('onboarding-next').click();

    // Step 3: Create fails with recoverable catalog.unavailable while preserving entered name
    await page.getByTestId('onboarding-create').click();
    await expect(
      page.locator('oc-notice[tone="danger"], oc-notice[tone="warning"]').first(),
    ).toBeVisible();
    await page.getByTestId('onboarding-back').click();
    await page.getByTestId('onboarding-back').click();
    await page.getByTestId('onboarding-back').click();
    await expect(page.getByTestId('onboarding-name')).toHaveValue('Nour & Karim');

    // Once categories are published, onboarding completes cleanly.
    publishCategories = true;
    await page.getByTestId('onboarding-next').click();
    await page.getByTestId('onboarding-next').click();
    await page.getByTestId('onboarding-next').click();
    await page.getByTestId('onboarding-create').click();
    await expect(page.getByTestId('onboarding-success')).toBeVisible();

    // Invitation and QR routes stay reachable.
    await page.goto('/invite#token=synthetic-token');
    await expect(page).toHaveURL(/\/invite$/);
    await page.goto('/qr/30000000-0000-4000-9000-000000000055');
    await expect(page).toHaveURL(/\/qr\/30000000-0000-4000-9000-000000000055$/);
  });

  test('ET-07 @axe: Arabic RTL & English LTR, mobile navigation drawer, direct route refresh recovery, and zero console errors', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('response', (res) => {
      if (res.status() >= 500) errors.push(`HTTP ${res.status()} ${res.url()}`);
    });
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await installAdminBackend(page, {
      spaceId: null,
      permissions: ALL_PERMISSIONS,
    });

    // Direct admin URL while unauthenticated redirects to login with returnUrl, then lands directly on intended route.
    await page.goto('/admin/catalog/categories');
    await expect(page).toHaveURL(/\/auth\/login\?returnUrl=%2Fadmin%2Fcatalog%2Fcategories$/);
    await page.getByTestId('login-email').fill('admin@example.test');
    await page.getByTestId('login-password').fill('ValidPassphrase123!');
    await page.getByTestId('login-submit').click();
    await expect(page).toHaveURL(/\/admin\/catalog\/categories$/);

    // Switch to Arabic RTL and verify direction + accessibility.
    await page.getByTestId('language').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.getByTestId('admin-categories-page')).toBeVisible();

    const axe = await new AxeBuilder({ page }).analyze();
    expect(axe.violations).toEqual([]);

    // Switch back to English LTR and verify mobile navigation drawer at 390px.
    await page.getByTestId('language').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByTestId('admin-mobile-menu').click();
    await expect(page.getByTestId('admin-drawer-nav')).toBeVisible();
    await page.getByTestId('admin-drawer-nav').locator('a[href="/admin/dashboard"]').click();
    await expect(page).toHaveURL(/\/admin\/dashboard$/);
    await expect(page.getByTestId('admin-dashboard')).toBeVisible();

    // Browser refresh of an admin URL recovers cleanly via login returnUrl without errors.
    await page.reload();
    await expect(page).toHaveURL(/\/auth\/login\?returnUrl=%2Fadmin%2Fdashboard$/);
    expect(errors).toEqual([]);
  });

  test('ET-08: Disabled generation and bulk switches block affected actions while preserving manual Studio and ordinary memories', async ({
    page,
  }) => {
    await installAdminBackend(page, {
      accountId: userId,
      email: 'member@example.test',
      displayName: 'Layla',
      spaceId,
      permissions: [],
      features: { generation: false, import: true, bulk: false },
    });

    await page.goto('/auth/login');
    await page.getByTestId('login-email').fill('member@example.test');
    await page.getByTestId('login-password').fill('ValidPassphrase123!');
    await page.getByTestId('login-submit').click();
    await expect(page).toHaveURL(/\/app\/home$/);

    // Book Wizard disables Quick Book generation while keeping manual Creative Studio enabled.
    await page.waitForFunction(() => !!window.ocProof);
    await page.evaluate(() => window.ocProof.navigate('/app/books/new'));
    await expect(page).toHaveURL(/\/app\/books\/new$/);
    await expect(page.getByTestId('wizard-generation-disabled')).toBeVisible();
    await expect(page.getByTestId('wizard-choice-quick')).toBeDisabled();
    await expect(page.getByTestId('wizard-choice-studio')).toBeEnabled();

    // Memories disables bulk actions while preserving ordinary memory cards and browsing.
    await page.evaluate(() => window.ocProof.navigate('/app/memories'));
    await expect(page).toHaveURL(/\/app\/memories$/);
    await expect(page.getByTestId('bulk-feature-disabled')).toBeVisible();
    await expect(page.getByTestId('memories-grid')).toContainText('Sunset by the Nile');
  });
});
