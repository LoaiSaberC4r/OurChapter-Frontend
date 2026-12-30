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
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_BASE } from '@core/config/config';
import { HANDLE_DENIAL, NO_RETRY } from '@core/http/api-context';
import { I18n } from '@core/i18n/i18n';
import { AuthApi } from './auth-api';
import { adminRouteCanMatch, authorize } from './guards';
import { authInterceptor } from './interceptor';
import { isKnownAdminPath, NavigationResolver, safeReturn } from './navigation-resolver';
import { AdminPermissionsService, ALL_ADMIN_PERMISSIONS } from './permissions';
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
    session: TestBed.inject(SessionCoordinator),
    permissions: TestBed.inject(AdminPermissionsService),
    resolver: TestBed.inject(NavigationResolver),
    router: TestBed.inject(Router),
    server: TestBed.inject(HttpTestingController),
  };
}

describe('AdminPermissionsService & NavigationResolver (ET-01 / ET-02)', () => {
  let f: ReturnType<typeof createFixture>;

  beforeEach(() => {
    f = createFixture(null);
  });

  afterEach(() => {
    f.server.verify();
    f.session.expire();
    vi.restoreAllMocks();
  });

  it('discovers all 14 SuperAdmin permissions once, routes unpaired SuperAdmin to /admin/dashboard, and clears on logout', async () => {
    expect(ALL_ADMIN_PERMISSIONS).toHaveLength(14);
    await f.session.login(body);
    expect(f.session.membership()).toEqual({ kind: 'unpaired', user: adminId });

    // Parallel calls deduplicate to a single self-permissions request.
    const first = f.resolver.resolvePostAuthDestination();
    const second = f.permissions.discover();
    const req = f.server.expectOne(`${base}/admin/accounts/${adminId}/permissions`);
    expect(req.request.method).toBe('GET');
    expect(req.request.context.get(HANDLE_DENIAL)).toBe(true);
    expect(req.request.context.get(NO_RETRY)).toBe(true);
    req.flush({ permissions: [...ALL_ADMIN_PERMISSIONS], version: 'v1' });

    expect(await first).toBe('/admin/dashboard');
    expect(await second).toBe('ready');
    expect(f.permissions.isAdmin()).toBe(true);
    expect(f.permissions.hasAllPermissions(ALL_ADMIN_PERMISSIONS)).toBe(true);
    expect(f.permissions.discoverySource()).toBe('self-permissions');

    // Write-only grants resolve from cached authoritative permission set without issuing POSTs.
    expect(await f.permissions.verifyGrant('search.manage')).toBe('allowed');
    expect(await f.permissions.verifyGrant('jobs.retry')).toBe('allowed');

    await f.session.logout();
    expect(f.permissions.state()).toBe('unknown');
    expect(f.permissions.isAdmin()).toBe(false);
    expect(f.permissions.permissions()).toEqual([]);
  });

  it('routes partial admins via read-only probes without probing write-only grants and lands on first authorized module', async () => {
    await f.session.login(body);
    const destPromise = f.resolver.resolvePostAuthDestination({ preferAdmin: true });

    const selfReq = f.server.expectOne(`${base}/admin/accounts/${adminId}/permissions`);
    selfReq.flush(null, { status: 403, statusText: 'Forbidden' });

    const probeEndpoints = [
      '/admin/statistics',
      '/admin/accounts',
      '/admin/couples',
      '/admin/catalog',
      '/admin/settings',
      '/admin/jobs',
      '/admin/storage/health',
      '/admin/backups',
      '/admin/security',
      '/admin/support',
      '/admin/audit',
    ];
    await vi.waitFor(() => {
      for (const path of probeEndpoints) {
        const req = f.server.expectOne(`${base}${path}`);
        expect(req.request.method).toBe('GET');
        if (path === '/admin/catalog') req.flush([]);
        else req.flush(null, { status: 403, statusText: 'Forbidden' });
      }
    });

    // No POSTs to /admin/search/rebuild or /admin/jobs/.../retry were made.
    expect(await destPromise).toBe('/admin/catalog/categories');
    expect(f.permissions.hasPermission('catalog.manage')).toBe(true);
    expect(f.permissions.hasPermission('platform.read')).toBe(false);
    expect(f.permissions.hasPermission('jobs.retry')).toBe(false);
    expect(f.permissions.hasPermission('search.manage')).toBe(false);
    expect(f.session.membership().kind).toBe('unpaired');

    // Write-only grant verification denies safely without executing any state-changing request.
    expect(await f.permissions.verifyGrant('search.manage')).toBe('denied');
  });

  it('routes ordinary unpaired users to /onboarding and preserves session when admin access is denied', async () => {
    await f.session.login(body);
    const destPromise = f.resolver.resolvePostAuthDestination();
    f.server
      .expectOne(`${base}/admin/accounts/${adminId}/permissions`)
      .flush(null, { status: 403, statusText: 'Forbidden' });

    expect(await destPromise).toBe('/onboarding');
    expect(f.permissions.isAdmin()).toBe(false);
    expect(f.session.membership().kind).toBe('unpaired');
    expect(f.session.accessToken()).toBe('access-1');
  });

  it('supports dual-context admins with a Couple Space and rejects unsafe/unknown admin return URLs', async () => {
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
      .expectOne(`${base}/admin/accounts/${adminId}/permissions`)
      .flush({ permissions: ['platform.read', 'catalog.manage'], version: 'v2' });

    expect(await dest).toBe('/app/memories');
    expect(f.permissions.isAdmin()).toBe(true);
    expect(f.permissions.firstAuthorizedRoute()).toBe('/admin/dashboard');

    expect(safeReturn('/admin/catalog/categories')).toBe('/admin/catalog/categories');
    expect(safeReturn('/admin/unknown-page')).toBe('/');
    expect(safeReturn('/admin/access-denied')).toBe('/');
    expect(isKnownAdminPath('catalog/categories')).toBe(true);
    expect(isKnownAdminPath('unknown-page')).toBe(false);
  });

  it('discards stale permission responses after an account change and blocks unauthenticated admin bundle loading', async () => {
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
    const pendingReq = f.server.expectOne(`${base}/admin/accounts/${adminId}/permissions`);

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

    pendingReq.flush({ permissions: ['platform.read'], version: 'stale' });
    expect(await pendingDiscovery).toBe('unknown');
    expect(f.permissions.isAdmin()).toBe(false);

    const snapshot = f.router.routerState.snapshot;
    snapshot.root.data = { access: { kind: 'admin', grant: 'platform.read' } };
    const guardPromise = TestBed.runInInjectionContext(() =>
      authorize(snapshot.root, { ...snapshot, url: '/admin/dashboard' } as typeof snapshot),
    );
    await vi.waitFor(() =>
      f.server
        .expectOne(`${base}/admin/statistics`)
        .flush(null, { status: 403, statusText: 'Forbidden' }),
    );
    expect(String(await guardPromise)).toBe('/admin/access-denied');
    expect(f.session.membership()).toEqual({ kind: 'unpaired', user: secondId });
  });
});
