import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { pair, sessionId, spaceId, userId } from '../fixtures/session';

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const photoId = '10000000-0000-4000-9000-000000000010';
const memoryPhotoId = '10000000-0000-4000-9000-000000000011';
const partnerId = '10000000-0000-4000-9000-000000000004';

interface MockState {
  spaceId: string | null;
  spaceActive: boolean;
  spaceVersion: number;
  spaceName: string;
  spaceStory: string | null;
  spaceSince: string | null;
  spaceColor: string | null;
  spaceTheme: string | null;
  displayName: string;
  language: 'en' | 'ar';
  zone: string;
  notifyEmail: boolean;
  muted: string[];
  twoFactor: boolean;
  recoveryCodes: number;
  email: string;
}

function defaultState(overrides: Partial<MockState> = {}): MockState {
  return {
    spaceId,
    spaceActive: true,
    spaceVersion: 1,
    spaceName: 'Layla & Omar',
    spaceStory: 'From Cairo to the sea.',
    spaceSince: '2020-02-29',
    spaceColor: '#725448',
    spaceTheme: 'Warm Linen',
    displayName: 'Layla',
    language: 'en',
    zone: 'Africa/Cairo',
    notifyEmail: true,
    muted: ['book', 'capsule'],
    twoFactor: false,
    recoveryCodes: 0,
    email: 'layla@example.test',
    ...overrides,
  };
}

async function installMockBackend(page: Page, state: MockState) {
  await page.route('**/api/v1/auth/login', (route) => route.fulfill({ json: pair(1) }));
  await page.route('**/api/v1/auth/refresh', (route) => route.fulfill({ json: pair(2) }));
  await page.route('**/api/v1/auth/logout', (route) => route.fulfill({ status: 200, body: '' }));
  await page.route('**/api/v1/me/permissions', (route) =>
    route.fulfill({ json: { isAdmin: false, permissions: [] } }),
  );
  await page.route('**/api/v1/me/features', (route) =>
    route.fulfill({ json: { generation: true, import: true, bulk: true } }),
  );
  await page.route('**/api/v1/account', async (route) => {
    if (route.request().method() === 'PUT') {
      const body = route.request().postDataJSON() as {
        displayName: string;
        language: 'en' | 'ar';
        zone: string;
        notifyEmail: boolean;
        muted?: string[];
      };
      state.displayName = body.displayName;
      state.language = body.language;
      state.zone = body.zone;
      state.notifyEmail = body.notifyEmail;
      state.muted = body.muted ?? [];
      await route.fulfill({ status: 200, body: '' });
      return;
    }
    await route.fulfill({
      json: {
        id: userId,
        email: state.email,
        displayName: state.displayName,
        language: state.language,
        zone: state.zone,
        notifyEmail: state.notifyEmail,
        twoFactor: state.twoFactor,
        spaceId: state.spaceId,
        muted: state.muted,
      },
    });
  });
  await page.route('**/api/v1/account/security', (route) =>
    route.fulfill({
      json: {
        currentSession: sessionId,
        verified: true,
        twoFactor: state.twoFactor,
        recoveryCodes: state.recoveryCodes,
        restricted: false,
        sessions: [
          {
            id: sessionId,
            device: 'Chrome on Windows',
            created: '2026-12-25T10:00:00Z',
            until: '2026-12-26T10:00:00Z',
            current: true,
            lastActive: '2026-12-25T12:00:00Z',
          },
        ],
        events: [{ action: 'login', at: '2026-12-25T10:00:00Z' }],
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
        {
          id: '10000000-0000-4000-9000-000000000099',
          device: 'Safari on iOS',
          created: '2026-12-24T09:00:00Z',
          until: '2026-12-25T09:00:00Z',
          current: false,
          lastActive: '2026-12-24T18:00:00Z',
        },
      ],
    }),
  );
  await page.route('**/api/v1/account/security/history', (route) =>
    route.fulfill({
      json: [
        { action: 'login', at: '2026-12-25T10:00:00Z' },
        { action: 'verify', at: '2026-12-24T08:00:00Z' },
      ],
    }),
  );
  await page.route('**/api/v1/locale', (route) =>
    route.fulfill({
      json: {
        language: state.language,
        zone: state.zone,
        culture: state.language,
        direction: state.language === 'ar' ? 'rtl' : 'ltr',
        local: '2026-12-25T14:00:00+02:00',
        date: 'December 25, 2026',
        time: '2:00 PM',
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
  await page.route('**/api/v1/space', async (route) => {
    if (route.request().method() === 'POST') {
      const body = route.request().postDataJSON() as {
        name: string;
        story?: string | null;
        since?: string | null;
        color?: string | null;
        theme?: string | null;
      };
      state.spaceId = spaceId;
      state.spaceActive = false;
      state.spaceVersion = 1;
      state.spaceName = body.name;
      state.spaceStory = body.story ?? null;
      state.spaceSince = body.since ?? null;
      state.spaceColor = body.color ?? null;
      state.spaceTheme = body.theme ?? null;
      await route.fulfill({ json: { id: spaceId, version: 1 } });
      return;
    }
    if (route.request().method() === 'PUT') {
      const body = route.request().postDataJSON() as {
        name: string;
        story?: string | null;
        since?: string | null;
        color?: string | null;
        theme?: string | null;
        version: number;
      };
      if (Number(body.version) !== state.spaceVersion) {
        await route.fulfill({
          status: 409,
          json: { status: 409, code: 'conflict', title: 'Update conflict' },
        });
        return;
      }
      state.spaceVersion++;
      state.spaceName = body.name;
      state.spaceStory = body.story ?? null;
      state.spaceSince = body.since ?? null;
      state.spaceColor = body.color ?? null;
      state.spaceTheme = body.theme ?? null;
      await route.fulfill({ json: { id: spaceId, version: state.spaceVersion } });
      return;
    }
    await route.fulfill({
      json: {
        id: spaceId,
        name: state.spaceName,
        photoId,
        since: state.spaceSince,
        story: state.spaceStory,
        theme: state.spaceTheme,
        specialDate: '2024-06-15',
        active: state.spaceActive,
        version: state.spaceVersion,
        partners: state.spaceActive ? [userId, partnerId] : [userId],
        engagement: '2021-05-10',
        wedding: '2022-09-12',
        color: state.spaceColor,
      },
    });
  });
  await page.route('**/api/v1/invitations', (route) =>
    route.fulfill({
      json: {
        hasPendingInvitation: false,
        email: null,
        createdAt: null,
        expiresAt: null,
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
        byYear: { '2025': 7, '2026': 5 },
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
            title: 'Sunset by the Nile',
            date: '2026-04-01',
            primary: memoryPhotoId,
            location: 'Cairo',
            version: 1,
          },
        ],
        offset: 0,
        limit: 6,
      },
    }),
  );
  await page.route('**/api/v1/categories/default-image', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#ffe9db"/></svg>',
    }),
  );
  await page.route('**/api/v1/categories', (route) =>
    route.fulfill({
      json: [
        {
          id: '60000000-0000-4000-9000-000000000001',
          name: 'Journey',
          image: null,
          position: 0,
          hidden: false,
          version: 1,
          icon: 'sparkles',
          color: '#725448',
          description: null,
          isDefault: true,
          representative: '/api/v1/categories/default-image',
          memoryCount: 1,
        },
      ],
    }),
  );
  await page.route('**/api/v1/books*', (route) =>
    route.fulfill({
      json: [
        {
          id: '40000000-0000-4000-9000-000000000001',
          title: 'First Year Together',
          final: false,
          version: 3,
          created: '2026-01-10T10:00:00Z',
          updated: '2026-12-20T18:30:00Z',
        },
      ],
    }),
  );
  await page.route('**/api/v1/media/*', (route) => {
    if (route.request().url().includes('/uploads')) return route.fallback();
    return route.fulfill({
      status: 200,
      contentType: 'image/jpeg',
      headers: { 'Content-Length': String(PNG_1X1.length) },
      body: PNG_1X1,
    });
  });
}

async function signInViaUi(page: Page, email = 'layla@example.test') {
  await page.goto('/auth/login');
  await page.getByTestId('login-email').fill(email);
  await page.getByTestId('login-password').fill('ValidPassphrase123!');
  await page.getByTestId('login-submit').click();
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

test('E2E-17 deterministic failure recovery: 400 validation, 429 rate-limit, 401 denial, 403 revocation, and partial dashboard recovery', async ({
  page,
}) => {
  // 1. Server validation mapping & 429 rate limit on registration
  await page.route('**/api/v1/auth/register', async (route) => {
    const body = route.request().postDataJSON() as { email: string };
    if (body.email === 'rate@example.test') {
      await route.fulfill({
        status: 429,
        headers: { 'Retry-After': '45' },
        json: { status: 429, code: 'http.429', title: 'Too many requests' },
      });
      return;
    }
    await route.fulfill({
      status: 400,
      json: {
        status: 400,
        code: 'invalid',
        title: 'Invalid request',
        errors: { Email: ['Enter a valid email address'] },
      },
    });
  });

  await page.goto('/auth/register');
  await page.getByTestId('register-email').fill('bad@example.test');
  await page.getByTestId('register-password').fill('ValidPassphrase123!');
  await page.getByTestId('register-confirm').fill('ValidPassphrase123!');
  await page.getByTestId('register-submit').click();
  await expect(page.getByRole('alert').first()).toContainText('Enter a valid email address');

  await page.getByTestId('register-email').fill('rate@example.test');
  await page.getByTestId('register-submit').click();
  await expect(page.getByRole('alert').first()).toContainText('45');

  // 2. Neutral 401 login denial on wrong password + automatic /auth/2fa challenge on auth.two_factor_required
  let sawSecondFactor = false;
  const state = defaultState();
  await installMockBackend(page, state);
  await page.route('**/api/v1/auth/login', async (route) => {
    const body = route.request().postDataJSON() as { password?: string; secondFactor?: string };
    if (body.password !== 'ValidPassphrase123!') {
      await route.fulfill({
        status: 401,
        json: {
          status: 401,
          code: 'auth.denied',
          title: 'Check your credentials and verification code',
        },
      });
      return;
    }
    if (!body.secondFactor) {
      await route.fulfill({
        status: 401,
        json: {
          status: 401,
          code: 'auth.two_factor_required',
          title: 'Enter your two-factor verification code',
        },
      });
      return;
    }
    sawSecondFactor = body.secondFactor === '654321';
    await route.fulfill({ json: pair(1) });
  });

  // Partial dashboard failure: journey fails with 503 while memories and books still render
  await page.route('**/api/v1/journey', (route) =>
    route.fulfill({ status: 503, json: { status: 503, code: 'service', title: 'Unavailable' } }),
  );

  // Wrong password stays neutrally on /auth/login
  await page.goto('/auth/login');
  await page.getByTestId('login-email').fill('layla@example.test');
  await page.getByTestId('login-password').fill('WrongPassphrase123!');
  await page.getByTestId('login-submit').click();
  await expect(page).toHaveURL(/\/auth\/login$/);
  await expect(page.getByRole('alert').first()).toBeVisible();

  // Valid primary credentials with 2FA enabled navigate automatically to /auth/2fa
  await page.getByTestId('login-password').fill('ValidPassphrase123!');
  await page.getByTestId('login-submit').click();
  await expect(page).toHaveURL(/\/auth\/2fa$/);
  await page.getByTestId('twofa-code').fill('654321');
  await page.getByTestId('twofa-submit').click();
  await expect(page).toHaveURL(/\/app\/home$/);
  expect(sawSecondFactor).toBe(true);

  // Journey failed independently while recent memories and books still rendered
  await expect(page.getByTestId('journey-section').getByRole('alert')).toBeVisible();
  await expect(page.getByTestId('memories-section')).toContainText('Sunset by the Nile');
  await expect(page.getByTestId('books-section')).toContainText('First Year Together');

  // Verify zero credentials/tokens stored in browser storage
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage)
        .filter((k) => k !== 'oc.locale')
        .concat(Object.keys(sessionStorage)),
    ),
  ).toEqual([]);

  // 3. Simulated 403 revocation immediately clears private workspace view
  await page.route('**/api/v1/books*', (route) =>
    route.fulfill({ status: 403, json: { status: 403, code: 'denied', title: 'Access denied' } }),
  );
  await page.getByTestId('dashboard-refresh').click();
  await expect(page.getByTestId('couple-overview')).toHaveCount(0);

  // 4. Deterministic network failure on login shows safe alert without crash
  await page.route('**/api/v1/auth/login', (route) => route.abort('failed'));
  await page.goto('/auth/login');
  await page.getByTestId('login-email').fill('layla@example.test');
  await page.getByTestId('login-password').fill('ValidPassphrase123!');
  await page.getByTestId('login-submit').click();
  await expect(page.getByRole('alert').first()).toBeVisible();
});

test('E2E-16 keyboard-only navigation reaches auth form controls and workspace navigation', async ({
  page,
}) => {
  const state = defaultState();
  await installMockBackend(page, state);
  await page.goto('/auth/login');
  await page.getByTestId('login-email').focus();
  await page.keyboard.type('layla@example.test');
  await page.keyboard.press('Tab');
  await page.keyboard.type('ValidPassphrase123!');
  await page.getByTestId('login-submit').focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/app\/home$/);

  await page.keyboard.press('Tab');
  const firstFocusableTag = await page.evaluate(() => document.activeElement?.tagName ?? '');
  expect(['A', 'BUTTON', 'INPUT']).toContain(firstFocusableTag);
});

test('couple space settings handles 409 version conflict with field diff and explicit retry', async ({
  page,
}) => {
  const state = defaultState({ spaceVersion: 2, spaceName: 'Initial Name' });
  await installMockBackend(page, state);
  await signInViaUi(page);
  await expect(page).toHaveURL(/\/app\/home$/);

  await spaNavigate(page, '/app/settings/space');
  await expect(page.getByTestId('space-version')).toContainText('2');

  // Partner updates the space concurrently on server
  state.spaceVersion = 3;
  state.spaceName = 'Partner Name';
  state.spaceStory = 'Partner updated story';

  await page.getByTestId('space-name').fill('My Draft Name');
  await page.getByTestId('space-save').click();

  await expect(page.getByTestId('space-conflict')).toBeVisible();
  await expect(page.getByTestId('space-conflict')).toContainText('My Draft Name');
  await expect(page.getByTestId('space-conflict')).toContainText('Partner Name');

  // Retry draft against latest version 3 succeeds
  await page.getByTestId('conflict-retry').click();
  await expect(page.getByTestId('space-conflict')).toHaveCount(0);
  await expect(page.getByTestId('space-version')).toContainText('4');
  expect(state.spaceName).toBe('My Draft Name');
});

test('security settings renders local TOTP QR with zero external requests and presents recovery codes once', async ({
  page,
}) => {
  const state = defaultState();
  await installMockBackend(page, state);
  let externalRequests = 0;
  page.on('request', (req) => {
    const url = new URL(req.url());
    if (url.origin !== 'http://localhost:4200' && url.protocol !== 'blob:') externalRequests++;
  });
  await page.route('**/api/v1/account/setup', (route) =>
    route.fulfill({ json: ['JBSWY3DPEHPK3PXP'] }),
  );
  await page.route('**/api/v1/account/enable', (route) =>
    route.fulfill({
      json: [
        'CODE-0001',
        'CODE-0002',
        'CODE-0003',
        'CODE-0004',
        'CODE-0005',
        'CODE-0006',
        'CODE-0007',
        'CODE-0008',
        'CODE-0009',
        'CODE-0010',
      ],
    }),
  );

  await signInViaUi(page);
  await expect(page).toHaveURL(/\/app\/home$/);
  await spaNavigate(page, '/app/settings/security');
  await page.getByTestId('totp-setup-password').fill('ValidPassphrase123!');
  await page.getByTestId('totp-setup-start').click();

  await expect(page.getByTestId('totp-enrollment')).toBeVisible();
  await expect(page.getByTestId('totp-manual-key')).toContainText('JBSW Y3DP EHPK 3PXP');
  await expect(page.locator('.qr-svg path')).toHaveAttribute('d', /.+/);
  expect(externalRequests).toBe(0);

  await page.getByTestId('totp-enable-code').fill('123456');
  await page.getByTestId('totp-enable-submit').click();

  await expect(page.getByTestId('recovery-codes-panel')).toBeVisible();
  await expect(page.getByTestId('recovery-codes-list').locator('li')).toHaveCount(10);
  await page.getByTestId('finish-recovery-codes').click();
  await expect(page).toHaveURL(/\/auth\/login$/);
});

for (const lang of ['en', 'ar'] as const) {
  test(`@axe E2E-15 & E2E-16 Phase 01 accessibility and responsive reflow in ${lang}`, async ({
    page,
  }) => {
    test.setTimeout(180000);
    await page.addInitScript((locale) => localStorage.setItem('oc.locale', locale), lang);
    const state = defaultState({ language: lang });
    await installMockBackend(page, state);

    // 1. Public & Auth screens
    for (const route of [
      '/auth/register',
      '/auth/verify',
      '/auth/login',
      '/auth/2fa',
      '/auth/reset',
      '/invite/sample-opaque-token',
    ]) {
      await page.setViewportSize({ width: 375, height: 844 });
      await page.goto(route);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect.soft(overflow, `${lang} ${route} @ 375px overflow`).toBeLessThanOrEqual(0);
      const axe = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect
        .soft(
          axe.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
          `${lang} ${route}`,
        )
        .toEqual([]);
    }

    // 2. Onboarding screen (unpaired account)
    state.spaceId = null;
    await signInViaUi(page);
    await expect(page).toHaveURL(/\/onboarding$/);
    for (const width of [320, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect.soft(overflow, `${lang} /onboarding @ ${width}px`).toBeLessThanOrEqual(0);
    }
    const onboardingAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect
      .soft(
        onboardingAxe.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
        `${lang} /onboarding`,
      )
      .toEqual([]);

    // 3. Authenticated member workspace & settings screens
    state.spaceId = spaceId;
    state.spaceActive = false;
    await signInViaUi(page);
    await expect(page).toHaveURL(/\/app\/home$/);

    for (const [route, widths] of [
      ['/app/home', [320, 375, 768, 1024, 1440]],
      ['/app/settings/profile', [375, 1024]],
      ['/app/settings/security', [375, 1440]],
      ['/app/settings/space', [375, 1440]],
    ] as const) {
      await spaNavigate(page, route);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      for (const width of widths) {
        await page.setViewportSize({ width, height: 900 });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect.soft(overflow, `${lang} ${route} @ ${width}px`).toBeLessThanOrEqual(0);
      }
      await page.evaluate(() => document.fonts.ready);
      const axe = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect
        .soft(
          axe.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
          `${lang} ${route}`,
        )
        .toEqual([]);
    }
  });
}

test('fragment-based backend invitation link (/invite#token=...) scrubs URL history and completes login handoff', async ({
  page,
}) => {
  const state = defaultState({ spaceId: null });
  let acceptedToken = '';
  await installMockBackend(page, state);
  await page.route('**/api/v1/invitations/accept', async (route) => {
    const body = (route.request().postDataJSON() ?? {}) as { token?: string };
    acceptedToken = body.token ?? '';
    state.spaceId = spaceId;
    state.spaceActive = true;
    await route.fulfill({ status: 200, json: { id: spaceId, version: 2 } });
  });

  await page.goto('/invite#token=backend-fragment-secret-token');
  await expect(page.getByTestId('invite-go-login')).toBeVisible();
  expect(await page.evaluate(() => window.location.hash)).toBe('');
  expect(await page.evaluate(() => window.location.pathname)).toBe('/invite');

  await page.getByTestId('invite-go-login').click();
  await expect(page).toHaveURL(/\/auth\/login$/);
  await page.getByTestId('login-email').fill('partner@example.test');
  await page.getByTestId('login-password').fill('ValidPassword!2026');
  await page.getByTestId('login-submit').click();

  await expect(page).toHaveURL(/\/invite$/);
  expect(await page.evaluate(() => window.location.hash)).toBe('');
  await page.getByTestId('invite-accept').click();
  await expect(page).toHaveURL(/\/app\/home$/);
  expect(acceptedToken).toBe('backend-fragment-secret-token');
});

test('OC-DESIGN-002 Living Book: Arabic default, page-corner navigation, recovery toast, reduced motion and zero pre-auth private calls', async ({
  page,
}) => {
  const privateCalls: string[] = [];
  page.on('request', (req) => {
    if (
      /\/api\/v1\/(?:space|memories|books|media|journey|capsules|notifications)/.test(req.url())
    ) {
      privateCalls.push(req.url());
    }
  });
  await page.route('**/api/v1/auth/reset/request', (route) =>
    route.fulfill({ status: 202, body: '' }),
  );

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/auth/login');

  // Arabic First default without saved oc.locale
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByTestId('living-book')).toBeVisible();
  await expect(page.locator('oc-book-emotional-page img').first()).toBeVisible();
  expect(privateCalls).toEqual([]);

  // Interactive page corner curls from Login -> Register and back to Login
  await page.getByTestId('auth-page-corner').click();
  await expect(page).toHaveURL(/\/auth\/register$/);
  await page.getByTestId('auth-page-corner').click();
  await expect(page).toHaveURL(/\/auth\/login$/);

  // Recovery step emits neutral toast and advances into Reset Password chapter
  await page.goto('/auth/reset');
  await page.getByTestId('reset-request-email').fill('partner@example.test');
  await page.getByTestId('reset-request-submit').click();
  await expect(page.getByTestId('toast-info')).toBeVisible();
  await expect(page.getByTestId('reset-code')).toBeVisible();

  // Language switch persists explicit English LTR preference
  await page.getByTestId('language').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  expect(privateCalls).toEqual([]);
});

test('OC-DESIGN-004 & OC-DESIGN-005: Living Book onboarding mirror, Celestial Profile timepiece, and Concentric Vault Lock', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('oc.locale', 'ar'));
  const state = defaultState({ spaceId: null, language: 'ar' });
  await installMockBackend(page, state);

  await signInViaUi(page);
  await expect(page).toHaveURL(/\/onboarding$/);
  await expect(page.locator('oc-onboarding-mirror-page')).toBeVisible();

  // Typing space name mirrors live onto the facing dedication page inside the open book
  await page.getByTestId('onboarding-name').fill('ليلى وعمر');
  await page.getByTestId('onboarding-story').fill('من أول غروب هادئ عند البحر');
  await expect(page.locator('oc-onboarding-mirror-page')).toContainText('ليلى وعمر');
  await expect(page.locator('oc-onboarding-mirror-page')).toContainText('من أول غروب هادئ');

  // Navigate to Profile Settings -> Living Celestial Timepiece reacts to live name & timezone, then saves cleanly
  await spaNavigate(page, '/app/settings/profile');
  await expect(page.locator('oc-celestial-timepiece')).toBeVisible();
  await page.getByTestId('profile-display-name').fill('ليلى');
  await expect(page.locator('oc-celestial-timepiece')).toContainText('ليلى');
  await expect(page.locator('oc-celestial-timepiece')).toContainText('Africa/Cairo');
  await page.getByTestId('profile-save').click();
  await expect(page.locator('oc-notice [data-tone="success"]')).toBeVisible();

  // Navigate to Security Settings -> Concentric Vault Lock renders exact active device orbs
  await spaNavigate(page, '/app/settings/security');
  await expect(page.locator('oc-security-vault-lock')).toBeVisible();
  await expect(page.locator('oc-security-vault-lock .device-orb')).toHaveCount(2);
  await expect(page.getByTestId('totp-status-badge')).toBeVisible();
});

test('OC-DESIGN-006 Living Memory Sanctuary Home & Velvet Shell: spotlight switching, constellation star coupling, capsule beacon, 3D shelf, AR/EN toggle', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('oc.locale', 'ar'));
  const state = defaultState({ language: 'ar', spaceActive: true });
  await installMockBackend(page, state);
  await page.route('**/api/v1/memories*', (route) =>
    route.fulfill({
      json: {
        items: [
          {
            id: '44444444-4444-4444-4444-444444444441',
            title: 'غروب على النيل',
            date: '2025-10-12',
            location: 'القاهرة',
            primary: null,
          },
          {
            id: '44444444-4444-4444-4444-444444444442',
            title: 'صباح الإسكندرية',
            date: '2025-11-04',
            location: 'الإسكندرية',
            primary: null,
          },
        ],
        total: 2,
      },
    }),
  );
  await page.route('**/api/v1/capsules*', (route) =>
    route.fulfill({
      json: [
        {
          id: '77777777-7777-4777-8777-777777777771',
          title: 'رسالة العام الأول',
          state: 'available',
          available: true,
        },
      ],
    }),
  );

  await page.setViewportSize({ width: 1440, height: 900 });
  await signInViaUi(page);
  await expect(page).toHaveURL(/\/app\/home$/);

  // Velvet Sanctuary Shell & Living Hearth Hero
  await expect(page.locator('oc-navigation-frame > .frame.sanctuary > aside')).toBeVisible();
  await expect(page.locator('oc-sanctuary-hero')).toBeVisible();
  await expect(page.getByTestId('couple-overview')).toContainText(state.spaceName);
  await expect(page.getByTestId('capsule-ready-beacon')).toBeVisible();
  await expect(page.locator('.phase-note')).toHaveCount(0);

  // Interactive Living Memory Spotlight cycles across memories
  await expect(page.getByTestId('memory-spotlight')).toContainText('غروب على النيل');
  await page.getByTestId('spotlight-next').click();
  await expect(page.getByTestId('memory-spotlight')).toContainText('صباح الإسكندرية');
  await page.getByTestId('spotlight-prev').click();
  await expect(page.getByTestId('memory-spotlight')).toContainText('غروب على النيل');

  // Interactive Journey Constellation & 3D Bookshelf
  const firstStat = page.locator('oc-journey-constellation .stat-pill').first();
  await firstStat.click();
  await expect(firstStat).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('oc-tactile-bookshelf .book-volume')).toHaveCount(1);

  // Instant in-place AR RTL -> EN LTR toggle preserves route and live sections
  await page.getByTestId('language').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByTestId('memory-spotlight')).toContainText('غروب على النيل');
});

test('OC-DESIGN-007 Twilight Canopy Header v2, Animated Home Emblems & Living Space Settings Atelier', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('oc.locale', 'ar'));
  const state = defaultState({
    language: 'ar',
    spaceActive: true,
    displayName: '',
    email: 'NOOR.KAREEM@EXAMPLE.TEST',
  });
  await installMockBackend(page, state);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  await signInViaUi(page);
  await expect(page).toHaveURL(/\/app\/home$/);

  // Route-scoped Full-Twilight canvas + Canopy Header v2 (compact lowercase handle, never ALL CAPS email)
  await expect(page.locator('oc-navigation-frame > .frame.sanctuary.twilight')).toBeVisible();
  const accountBtn = page.locator('oc-menu .canopy-trigger');
  await expect(accountBtn).toContainText('noor.kareem');
  await expect(accountBtn).not.toContainText('NOOR.KAREEM');
  await expect(accountBtn).not.toContainText('@example.test');
  await expect(page.locator('oc-sanctuary-emblem').first()).toBeVisible();
  // DD-017: Slow calligraphic LivingText + Enter/Exit ScrollAwaken active across Home blocks
  await expect(page.locator('oc-living-text[data-reveal="ink"]').first()).toBeVisible();
  await expect(page.locator('oc-living-text[data-reveal="curtain"]').first()).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(page.locator('oc-sanctuary-hero.is-departing-top')).toHaveCount(1);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(page.locator('oc-sanctuary-hero.is-awake')).toHaveCount(1);

  // Opening Velvet Identity Popover shows full lowercase email and iconified items
  await accountBtn.click();
  await expect(page.locator('.velvet-panel .pop-email')).toContainText('noor.kareem@example.test');
  await expect(page.locator('.velvet-panel .icon-well')).toHaveCount(4);
  await page.keyboard.press('Escape');

  // Navigate to Space Settings -> Full-Twilight Living Sanctuary Atelier
  await spaNavigate(page, '/app/settings/space');
  await expect(page.locator('oc-navigation-frame > .frame.sanctuary.twilight')).toBeVisible();
  await expect(page.locator('oc-space-stage')).toBeVisible();
  await expect(page.locator('oc-atelier-emblem')).toHaveCount(5);

  // Live manuscript mirror, 3D color orb aurora & milestone constellation days badge
  await page.getByTestId('space-name').fill('نور وكريم للأبد');
  await expect(page.locator('oc-space-stage')).toContainText('نور وكريم للأبد');
  await page.getByTestId('space-since').fill('2023-06-14');
  await expect(page.getByTestId('space-days-together')).toBeVisible();
  await page.locator('oc-space-atmosphere .color-orb[data-orb-hex="#D97706"]').click();
  await expect(page.getByTestId('space-color')).toHaveValue('#D97706');

  // Save seals cleanly and increments version
  await page.getByTestId('space-save').click();
  await expect(page.locator('.save-bar oc-notice [data-tone="success"]')).toBeVisible();
  await expect(page.getByTestId('space-version')).toContainText('2');

  // Profile & Security Settings are unified under Full-Twilight (DD-019) with bespoke emblems & DD-017 living choreography
  await spaNavigate(page, '/app/settings/profile');
  await expect(page.locator('oc-navigation-frame > .frame.sanctuary.twilight')).toBeVisible();
  await expect(page.locator('oc-profile-emblem')).toHaveCount(3);
  await expect(page.locator('oc-living-text[data-reveal="ink"]').first()).toBeVisible();
  const evidenceDir = process.env['OC_SYNTHETIC_EVIDENCE'];
  if (evidenceDir) {
    await page.screenshot({
      path: `${evidenceDir}/ar-profile-1440.png`,
      fullPage: true,
      animations: 'disabled',
    });
  }

  await spaNavigate(page, '/app/settings/security');
  await expect(page.locator('oc-navigation-frame > .frame.sanctuary.twilight')).toBeVisible();
  await expect(page.locator('oc-security-emblem')).toHaveCount(5);
  await expect(page.locator('oc-living-text[data-reveal="ink"]').first()).toBeVisible();
  if (evidenceDir) {
    await page.screenshot({
      path: `${evidenceDir}/ar-security-1440.png`,
      fullPage: true,
      animations: 'disabled',
    });
  }
});
