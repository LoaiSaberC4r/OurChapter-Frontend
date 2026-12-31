import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  Router,
  UrlTree,
  type PartialMatchRouteSnapshot,
  type Route,
  type UrlSegment,
} from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_BASE } from '@core/config/config';
import { ApiClient } from '@core/http/api-client';
import { HANDLE_DENIAL } from '@core/http/api-context';
import { I18n } from '@core/i18n/i18n';
import { AuthApi } from './auth-api';
import { adminRouteCanMatch, authorize } from './guards';
import { authInterceptor } from './interceptor';
import { isKnownAdminPath, NavigationResolver, safeReturn } from './navigation-resolver';
import {
  AdminPermissionsService,
  ALL_ADMIN_PERMISSIONS,
  PERMISSIONS_FRESHNESS_TTL_MS,
} from './permissions';
import { SessionCoordinator } from './session';

const base = 'https://oc.example.test/api/v1';
const sessionId = '20000000-0000-4000-9000-000000000001';
const adminId = '20000000-0000-4000-9000-000000000002';
const secondId = '20000000-0000-4000-9000-000000000009';
const spaceId = '20000000-0000-4000-9000-000000000003';
const body = { email: 'admin@example.test', password: 'synthetic-password' };

function createFixture(space: string | null = null) {
  const locale = { language: 'en', zone: 'UTC' };
  const auth = {
    login: vi.fn(async () => ({
      sessionId,
      expires: '2099-01-01T10:00:00Z',
      accessToken: 'access-1',
      refreshToken: 'refresh-1',
    })),
    refresh: vi.fn(async () => ({
      sessionId,
      expires: '2099-01-01T10:00:00Z',
      accessToken: 'access-2',
      refreshToken: 'refresh-2',
    })),
    logout: vi.fn(async () => true),
    profile: vi.fn(async () => ({
      id: adminId,
      email: 'admin@example.test',
      displayName: 'Admin',
      notifyEmail: false,
      twoFactor: false,
      ...locale,
      spaceId: space as string | null,
    })),
    security: vi.fn(async () => ({
      verified: true,
      restricted: false,
      twoFactor: false,
      recoveryCodes: 0,
      currentSession: sessionId,
      sessions: [],
      events: [],
      signals: [],
    })),
    locale: vi.fn(async () => locale),
    space: vi.fn(async () => ({
      id: spaceId,
      name: 'Couple Home',
      photoId: adminId,
      since: null,
      story: null,
      theme: null,
      specialDate: null,
      active: true,
      version: 1,
      partners: [adminId, secondId],
      engagement: null,
      wedding: null,
      color: null,
    })),
  };

  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([authInterceptor])),
      provideHttpClientTesting(),
      { provide: API_BASE, useValue: base },
      { provide: AuthApi, useValue: auth },
      { provide: I18n, useValue: { locale: () => 'en', reset: vi.fn(), account: vi.fn() } },
    ],
  });

  return {
    auth,
    api: TestBed.inject(ApiClient),
    session: TestBed.inject(SessionCoordinator),
    permissions: TestBed.inject(AdminPermissionsService),
    resolver: TestBed.inject(NavigationResolver),
    router: TestBed.inject(Router),
    server: TestBed.inject(HttpTestingController),
  };
}

describe('AdminPermissionsService & NavigationResolver (FE-ET-01 / FE-ET-04)', () => {
  let f: ReturnType<typeof createFixture>;

  beforeEach(() => {
    f = createFixture(null);
  });

  afterEach(() => {
    f.server.verify();
    f.session.expire();
    vi.restoreAllMocks();
  });

  it('discovers all 14 SuperAdmin permissions once via GET /api/v1/me/permissions, deduplicates parallel callers, and clears on logout', async () => {
    expect(ALL_ADMIN_PERMISSIONS).toHaveLength(14);
    await f.session.login(body);
    expect(f.session.membership()).toEqual({ kind: 'unpaired', user: adminId });

    // Parallel calls from resolver, discover, and verifyGrant share a single /me/permissions request.
    const first = f.resolver.resolvePostAuthDestination();
    const second = f.permissions.discover();
    const third = f.permissions.verifyGrant('search.manage');

    const req = f.server.expectOne(`${base}/me/permissions`);
    expect(req.request.method).toBe('GET');
    expect(req.request.context.get(HANDLE_DENIAL)).toBe(true);
    req.flush({ isAdmin: true, permissions: [...ALL_ADMIN_PERMISSIONS] });

    expect(await first).toBe('/admin/dashboard');
    expect(await second).toBe('ready');
    expect(await third).toBe('allowed');
    expect(f.permissions.isAdmin()).toBe(true);
    expect(f.permissions.hasAllPermissions(ALL_ADMIN_PERMISSIONS)).toBe(true);
    expect(f.permissions.discoverySource()).toBe('me-permissions');
    expect(await f.permissions.verifyGrant('jobs.retry')).toBe('allowed');

    await f.session.logout();
    expect(f.permissions.state()).toBe('unknown');
    expect(f.permissions.isAdmin()).toBe(false);
    expect(f.permissions.permissions()).toEqual([]);
  });

  it.each([
    { perms: ['catalog.manage'], expected: '/admin/catalog/categories' },
    { perms: ['search.manage'], expected: '/admin/search' },
    { perms: ['jobs.retry'], expected: '/admin' },
    { perms: ['platform.read', 'audit.read'], expected: '/admin/dashboard' },
  ])(
    'automatically routes partial and write-only admins (%o) on ordinary login with zero admin probes',
    async ({ perms, expected }) => {
      await f.session.login(body);
      const destPromise = f.resolver.resolvePostAuthDestination();

      const req = f.server.expectOne(`${base}/me/permissions`);
      req.flush({ isAdmin: true, permissions: perms });

      expect(await destPromise).toBe(expected);
      expect(f.permissions.isAdmin()).toBe(true);
      expect(f.permissions.state()).toBe('ready');
      // HttpTestingController.verify() in afterEach guarantees zero /api/v1/admin/* probe requests.
    },
  );

  it('routes ordinary unpaired users to /onboarding and keeps session alive on admin route denial', async () => {
    await f.session.login(body);
    const destPromise = f.resolver.resolvePostAuthDestination();
    f.server.expectOne(`${base}/me/permissions`).flush({ isAdmin: false, permissions: [] });

    expect(await destPromise).toBe('/onboarding');
    expect(f.permissions.state()).toBe('ready');
    expect(f.permissions.isAdmin()).toBe(false);
    expect(f.session.membership().kind).toBe('unpaired');
    expect(f.session.accessToken()).toBe('access-1');

    // Direct navigation to an admin route denies locally without issuing admin data requests or logging out.
    const snapshot = f.router.routerState.snapshot;
    snapshot.root.data = { access: { kind: 'admin', grant: 'accounts.manage' } };
    const guardResult = await TestBed.runInInjectionContext(() =>
      authorize(snapshot.root, { ...snapshot, url: '/admin/accounts' } as typeof snapshot),
    );
    expect(String(guardResult)).toBe('/admin/access-denied');
    expect(f.session.accessToken()).toBe('access-1');
  });

  it('does not redirect administrators to onboarding on temporary permission discovery failure', async () => {
    await f.session.login(body);
    const destPromise = f.resolver.resolvePostAuthDestination();

    f.server
      .expectOne(`${base}/me/permissions`)
      .flush(
        { status: 503, code: 'http.503', title: 'Unavailable' },
        { status: 503, statusText: 'Service Unavailable' },
      );

    expect(await destPromise).toBe('/admin/access-denied?reason=unavailable');
    expect(f.permissions.state()).toBe('error');
    expect(f.permissions.isAdmin()).toBe(false);
    expect(f.session.accessToken()).toBe('access-1');
  });

  it('supports dual-context admins, authorized admin deep links, and rejects unsafe/unknown admin return URLs', async () => {
    f.auth.profile.mockResolvedValue({
      id: adminId,
      email: 'dual@example.test',
      displayName: 'Dual',
      notifyEmail: false,
      twoFactor: false,
      language: 'en',
      zone: 'UTC',
      spaceId,
    });
    await f.session.login(body);
    expect(f.session.membership()).toEqual({ kind: 'active', user: adminId, space: spaceId });

    const dest = f.resolver.resolvePostAuthDestination({ returnUrl: '/app/memories' });
    f.server
      .expectOne(`${base}/me/permissions`)
      .flush({ isAdmin: true, permissions: ['platform.read', 'catalog.manage'] });

    expect(await dest).toBe('/app/memories');
    expect(f.permissions.isAdmin()).toBe(true);
    expect(f.permissions.firstAuthorizedRoute()).toBe('/admin/dashboard');

    const adminDeepLink = await f.resolver.resolvePostAuthDestination({
      returnUrl: '/admin/catalog/categories',
    });
    expect(adminDeepLink).toBe('/admin/catalog/categories');

    expect(safeReturn('/admin/catalog/categories')).toBe('/admin/catalog/categories');
    expect(safeReturn('/admin/unknown-page')).toBe('/');
    expect(safeReturn('/admin/access-denied')).toBe('/');
    expect(isKnownAdminPath('catalog/categories')).toBe(true);
    expect(isKnownAdminPath('unknown-page')).toBe(false);
  });

  it('discards stale cross-account responses, invalidates cached grants on local admin 403, and protects unauthenticated admin routes', async () => {
    const seg = (path: string) => ({ path }) as UrlSegment;
    const partialSnapshot = {} as PartialMatchRouteSnapshot;
    const anonMatch = TestBed.runInInjectionContext(() =>
      adminRouteCanMatch({} as Route, [seg('admin'), seg('dashboard')], partialSnapshot),
    );
    expect(anonMatch).toBeInstanceOf(UrlTree);
    expect(String(anonMatch)).toBe('/auth/login?returnUrl=%2Fadmin%2Fdashboard');

    const badMatch = TestBed.runInInjectionContext(() =>
      adminRouteCanMatch({} as Route, [seg('admin'), seg('nonexistent')], partialSnapshot),
    );
    expect(badMatch).toBe(false);

    await f.session.login(body);
    const pendingDiscovery = f.permissions.discover();
    const pendingReq = f.server.expectOne(`${base}/me/permissions`);

    f.auth.profile.mockResolvedValue({
      id: secondId,
      email: 'user@example.test',
      displayName: 'User',
      notifyEmail: false,
      twoFactor: false,
      language: 'en',
      zone: 'UTC',
      spaceId: null,
    });
    await f.session.login(body);

    // Late response for previous account must be ignored.
    pendingReq.flush({ isAdmin: true, permissions: ['platform.read'] });
    expect(await pendingDiscovery).toBe('unknown');
    expect(f.permissions.isAdmin()).toBe(false);

    // Populate grants for new account, then receive genuine 403 on an admin API call -> invalidates stale permissions while keeping session alive.
    const secondDiscovery = f.permissions.discover();
    f.server
      .expectOne(`${base}/me/permissions`)
      .flush({ isAdmin: true, permissions: ['audit.read'] });
    expect(await secondDiscovery).toBe('ready');
    expect(f.permissions.hasPermission('audit.read')).toBe(true);

    const adminCall = firstValueFrom(
      f.api.request('GET /api/v1/admin/audit', {
        context: new (await import('@angular/common/http')).HttpContext().set(HANDLE_DENIAL, true),
      }),
    );
    f.server
      .expectOne(`${base}/admin/audit`)
      .flush({ status: 403, code: 'denied' }, { status: 403, statusText: 'Forbidden' });
    await expect(adminCall).rejects.toBeDefined();

    expect(f.permissions.state()).toBe('unknown');
    expect(f.permissions.permissions()).toEqual([]);
    expect(f.session.accessToken()).toBe('access-1');
  });

  it('ET-01: revalidates expired permissions (including empty sets), deduplicates concurrent revalidation, reflects revocations/grants, and blocks stale lifecycle restoration', async () => {
    let now = 1_700_000_000_000;
    vi.spyOn(Date, 'now').mockImplementation(() => now);

    await f.session.login(body);

    // 1. Initial discovery caches permissions for the 60s TTL window.
    const initial = f.permissions.discover();
    f.server
      .expectOne(`${base}/me/permissions`)
      .flush({ isAdmin: true, permissions: ['catalog.manage'] });
    expect(await initial).toBe('ready');
    expect(f.permissions.isFresh()).toBe(true);
    expect(f.permissions.hasPermission('catalog.manage')).toBe(true);

    // 2. Repeated discovery before TTL expiration reuses cached permissions with zero network calls.
    now += PERMISSIONS_FRESHNESS_TTL_MS - 1_000;
    expect(await f.permissions.discover()).toBe('ready');
    expect(await f.permissions.verifyGrant('catalog.manage')).toBe('allowed');
    f.server.expectNone(`${base}/me/permissions`);

    // 3. Advancing beyond TTL triggers one shared revalidation across concurrent callers.
    now += 2_000;
    expect(f.permissions.isFresh()).toBe(false);
    const revalA = f.permissions.discover();
    const revalB = f.permissions.verifyGrant('audit.read');
    const revalC = f.permissions.verifyGrant('catalog.manage');

    const revalReq = f.server.expectOne(`${base}/me/permissions`);
    revalReq.flush({ isAdmin: true, permissions: ['audit.read'] });

    expect(await revalA).toBe('ready');
    expect(await revalB).toBe('allowed');
    expect(await revalC).toBe('denied');
    expect(f.permissions.hasPermission('catalog.manage')).toBe(false);
    expect(f.permissions.hasPermission('audit.read')).toBe(true);

    // 4. Empty ordinary-user permission results also expire after TTL so newly granted permissions appear.
    now += PERMISSIONS_FRESHNESS_TTL_MS + 1;
    const emptyFetch = f.permissions.discover();
    f.server.expectOne(`${base}/me/permissions`).flush({ isAdmin: false, permissions: [] });
    expect(await emptyFetch).toBe('ready');
    expect(f.permissions.isAdmin()).toBe(false);
    expect(f.permissions.isFresh()).toBe(true);

    now += PERMISSIONS_FRESHNESS_TTL_MS - 500;
    expect(await f.permissions.discover()).toBe('ready');
    f.server.expectNone(`${base}/me/permissions`);

    now += 1_000;
    expect(f.permissions.isFresh()).toBe(false);
    const promoted = f.permissions.discover();
    f.server
      .expectOne(`${base}/me/permissions`)
      .flush({ isAdmin: true, permissions: ['search.manage'] });
    expect(await promoted).toBe('ready');
    expect(f.permissions.isAdmin()).toBe(true);
    expect(f.permissions.hasPermission('search.manage')).toBe(true);

    // 5. Lifecycle invalidation (logout) resets freshness and prevents in-flight responses from restoring stale permissions.
    now += PERMISSIONS_FRESHNESS_TTL_MS + 1;
    const staleReval = f.permissions.discover();
    const staleReq = f.server.expectOne(`${base}/me/permissions`);
    await f.session.logout();
    staleReq.flush({ isAdmin: true, permissions: ['platform.read'] });

    expect(await staleReval).toBe('unknown');
    expect(f.permissions.state()).toBe('unknown');
    expect(f.permissions.isFresh()).toBe(false);
    expect(f.permissions.isAdmin()).toBe(false);
    expect(f.permissions.permissions()).toEqual([]);
  });
});
