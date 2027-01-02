import { TestBed } from '@angular/core/testing';
import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { I18n } from '@core/i18n/i18n';
import { API_BASE } from '@core/config/config';
import { HANDLE_DENIAL, NO_RETRY, REFRESH_MEDIA_READ, STREAM } from '@core/http/api-context';
import { SessionCoordinator } from './session';
import { Lifecycle } from './lifecycle';
import { AuthApi } from './auth-api';
import { authInterceptor } from './interceptor';
import { Router, UrlTree } from '@angular/router';
import { allowed, authorize, defaultAuthenticatedRoute, safeReturn } from './guards';

const base = 'https://oc.example.test/api/v1';
const sessionId = '10000000-0000-4000-9000-000000000001';
const user = '10000000-0000-4000-9000-000000000002';
const spaceId = '10000000-0000-4000-9000-000000000003';
const tokens = (n = 1) => ({
  sessionId,
  expires: '2099-01-01T10:00:00Z',
  accessToken: 'access-' + n,
  refreshToken: 'refresh-' + n,
});
const locale = { language: 'ar', zone: 'Africa/Cairo' };
const body = { email: 'fixture@example.test', password: 'synthetic input' };
function fixture() {
  const auth = {
    login: vi.fn(async () => tokens()),
    refresh: vi.fn(async () => tokens(2)),
    logout: vi.fn(async () => true),
    profile: vi.fn(async () => ({
      id: user,
      email: 'fixture@example.test',
      displayName: 'Fixture',
      notifyEmail: false,
      twoFactor: false,
      ...locale,
      spaceId: spaceId as string | null,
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
      name: 'Our Home',
      photoId: user,
      since: null,
      story: null,
      theme: null,
      specialDate: null,
      active: true,
      version: 1,
      partners: [user, sessionId],
      engagement: null,
      wedding: null,
      color: null,
    })),
  };
  const i18n = { locale: () => 'ar', reset: vi.fn(), account: vi.fn() };
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([authInterceptor])),
      provideHttpClientTesting(),
      { provide: API_BASE, useValue: base },
      { provide: AuthApi, useValue: auth },
      { provide: I18n, useValue: i18n },
    ],
  });
  return {
    auth,
    i18n,
    session: TestBed.inject(SessionCoordinator),
    life: TestBed.inject(Lifecycle),
    http: TestBed.inject(HttpClient),
    server: TestBed.inject(HttpTestingController),
  };
}
describe('private context', () => {
  let f: ReturnType<typeof fixture>;
  beforeEach(() => {
    f = fixture();
  });
  afterEach(() => {
    f.server.verify();
    f.session.expire();
    vi.restoreAllMocks();
  });
  it('verifies account, session, language, membership and active partners before granting access', async () => {
    expect(f.session.bootstrapState()).toBe('anonymous');
    expect(allowed('member', f.session.membership())).toBe(false);
    expect(await f.session.login(body)).toBe(true);
    expect(f.i18n.account).toHaveBeenCalledWith('ar', 'Africa/Cairo');
    expect(f.session.membership()).toEqual({ kind: 'active', user, space: spaceId });
    expect(f.session.bootstrapState()).toBe('active-member');
    expect(f.session.account()?.id).toBe(user);
    expect(f.session.space()?.id).toBe(spaceId);
    expect(f.session.security()?.currentSession).toBe(sessionId);
    expect(allowed('admin', f.session.membership())).toBe(false);
  });
  it('preserves the header language across revalidation of the same account settings', async () => {
    await f.session.login(body);
    expect(await f.session.revalidate()).toBe(true);
    expect(f.i18n.account).toHaveBeenCalledTimes(1);
    const changed = { ...locale, language: 'en' };
    const profile = await f.auth.profile();
    f.auth.profile.mockResolvedValue({ ...profile, ...changed });
    f.auth.locale.mockResolvedValue(changed);
    expect(await f.session.revalidate()).toBe(true);
    expect(f.i18n.account).toHaveBeenLastCalledWith('en', locale.zone);
  });
  it('only permits unpaired after successful null space plus unrestricted account', async () => {
    f.auth.profile.mockResolvedValue({
      id: user,
      email: 'fixture@example.test',
      displayName: 'Fixture',
      notifyEmail: false,
      twoFactor: false,
      ...locale,
      spaceId: null,
    });
    expect(await f.session.login(body)).toBe(true);
    expect(f.session.membership().kind).toBe('unpaired');
    expect(f.session.bootstrapState()).toBe('unpaired');
    f.auth.security.mockResolvedValue({
      verified: true,
      restricted: true,
      twoFactor: false,
      recoveryCodes: 0,
      currentSession: sessionId,
      sessions: [],
      events: [],
      signals: [],
    });
    expect(await f.session.revalidate()).toBe(false);
    expect(f.session.membership().kind).toBe('restricted');
    expect(f.session.bootstrapState()).toBe('access-unavailable');
    expect(f.session.account()).toBeNull();
    expect(f.auth.space).not.toHaveBeenCalled();
  });
  it.each([403, 404, 0])('does not infer unpaired on status %i', async (status) => {
    f.auth.space.mockRejectedValue({ status });
    expect(await f.session.login(body)).toBe(false);
    expect(f.session.membership().kind).toBe(status ? 'unavailable' : 'offline');
    expect(f.session.bootstrapState()).toBe(status ? 'access-unavailable' : 'recoverable-failure');
    expect(f.session.space()).toBeNull();
  });
  it('validates pending founder and clears stale data on changed membership', async () => {
    f.auth.space.mockResolvedValue({
      id: spaceId,
      name: 'Our Home',
      photoId: user,
      since: null,
      story: null,
      theme: null,
      specialDate: null,
      active: false,
      version: 1,
      partners: [user],
      engagement: null,
      wedding: null,
      color: null,
    });
    await f.session.login(body);
    expect(f.session.membership().kind).toBe('pending');
    expect(f.session.bootstrapState()).toBe('pending-founder');
    const release = vi.fn();
    f.life.register(release);
    f.auth.profile.mockResolvedValue({
      id: user,
      email: 'fixture@example.test',
      displayName: 'Fixture',
      notifyEmail: false,
      twoFactor: false,
      ...locale,
      spaceId: null,
    });
    await f.session.revalidate();
    expect(release).toHaveBeenCalledTimes(1);
    expect(f.session.space()).toBeNull();
  });
  it('rejects inconsistent security and malformed credential responses', async () => {
    f.auth.login.mockResolvedValueOnce({ ...tokens(), refreshToken: '' });
    await expect(f.session.login(body)).rejects.toThrow();
    expect(f.session.accessToken()).toBeNull();
    f.auth.security.mockResolvedValueOnce({
      currentSession: user,
      verified: true,
      restricted: false,
      twoFactor: false,
      recoveryCodes: 0,
      sessions: [],
      events: [],
      signals: [],
    });
    expect(await f.session.login(body)).toBe(false);
    expect(f.session.membership().kind).toBe('unavailable');
  });
  it('a burst of 401 reads rotates once and replays with the new access only', async () => {
    await f.session.login(body);
    const generation = f.session.generation();
    const calls = [1, 2, 3].map(() => firstValueFrom(f.http.get(base + '/space')));
    const unauthorized = f.server.match(base + '/space');
    expect(unauthorized).toHaveLength(3);
    for (const req of unauthorized) {
      expect(req.request.headers.get('Authorization')).toBe('Bearer access-1');
      req.flush(null, { status: 401, statusText: 'denied' });
    }
    await vi.waitFor(() => expect(f.session.accessToken()).toBe('access-2'));
    const replay = f.server.match(base + '/space');
    expect(replay).toHaveLength(3);
    for (const req of replay) {
      expect(req.request.headers.get('Authorization')).toBe('Bearer access-2');
      req.flush({});
    }
    await Promise.all(calls);
    expect(await f.session.refresh(generation)).toBe(true);
    expect(f.auth.refresh).toHaveBeenCalledTimes(1);
    expect(f.auth.refresh).toHaveBeenCalledWith('refresh-1');
  });
  it('does not replay a mutation on 401', async () => {
    await f.session.login(body);
    const release = vi.fn();
    f.life.register(release);
    const result = firstValueFrom(f.http.post(base + '/books', {}));
    f.server.expectOne(base + '/books').flush(null, { status: 401, statusText: 'denied' });
    await expect(result).rejects.toBeDefined();
    expect(f.auth.refresh).not.toHaveBeenCalled();
    expect(release).toHaveBeenCalledOnce();
    expect(f.session.membership().kind).toBe('unavailable');
  });
  it('refreshes expired token on 401 for idempotent protected media range reads', async () => {
    await f.session.login(body);
    const context = new HttpContext()
      .set(STREAM, true)
      .set(NO_RETRY, true)
      .set(REFRESH_MEDIA_READ, true);
    const call = firstValueFrom(
      f.http.get(base + '/media/10000000-0000-4000-9000-000000000099?playback=true', {
        context,
        headers: { Range: 'bytes=0-65535' },
        responseType: 'blob',
      }),
    );
    const first = f.server.expectOne(
      base + '/media/10000000-0000-4000-9000-000000000099?playback=true',
    );
    expect(first.request.headers.get('Authorization')).toBe('Bearer access-1');
    first.flush(null, { status: 401, statusText: 'Unauthorized' });
    await vi.waitFor(() => expect(f.session.accessToken()).toBe('access-2'));
    const replay = f.server.expectOne(
      base + '/media/10000000-0000-4000-9000-000000000099?playback=true',
    );
    expect(replay.request.headers.get('Authorization')).toBe('Bearer access-2');
    expect(replay.request.headers.get('Range')).toBe('bytes=0-65535');
    replay.flush(new Blob(['ok'], { type: 'video/mp4' }));
    const blob = await call;
    expect(blob.size).toBe(2);
    expect(f.auth.refresh).toHaveBeenCalledTimes(1);
  });
  it('preserves session on opt-in domain credential/invitation denials while expiring on http.401', async () => {
    await f.session.login(body);
    const context = new HttpContext().set(HANDLE_DENIAL, true);
    const wrongCred = firstValueFrom(f.http.post(base + '/account/password', {}, { context }));
    f.server
      .expectOne(base + '/account/password')
      .flush({ status: 401, code: 'auth.denied' }, { status: 401, statusText: 'Unauthorized' });
    await expect(wrongCred).rejects.toBeDefined();
    expect(f.session.membership().kind).toBe('active');
    expect(f.session.accessToken()).toBe('access-1');

    const missingInvite = firstValueFrom(f.http.delete(base + '/invitations', { context }));
    f.server
      .expectOne(base + '/invitations')
      .flush({ status: 404, code: 'missing' }, { status: 404, statusText: 'Not Found' });
    await expect(missingInvite).rejects.toBeDefined();
    expect(f.session.membership().kind).toBe('active');

    const expiredJwt = firstValueFrom(f.http.post(base + '/account/password', {}, { context }));
    f.server
      .expectOne(base + '/account/password')
      .flush({ status: 401, code: 'http.401' }, { status: 401, statusText: 'Unauthorized' });
    await expect(expiredJwt).rejects.toBeDefined();
    expect(f.session.state()).toBe('reauth-required');
    expect(f.session.accessToken()).toBeNull();
  });
  function guard(access: unknown, url = '/app/home') {
    const router = TestBed.inject(Router);
    const snapshot = router.routerState.snapshot;
    snapshot.root.data = { access };
    return TestBed.runInInjectionContext(() =>
      authorize(snapshot.root, { ...snapshot, url } as typeof snapshot),
    );
  }
  it('returns neutral URL for missing metadata and safe login redirect for anonymous protected/admin routes', async () => {
    const missingMeta = await guard(undefined, '/admin/audit');
    expect(missingMeta).toBeInstanceOf(UrlTree);
    expect(String(missingMeta)).toBe('/unavailable');

    const adminRedirect = await guard({ kind: 'admin', grant: 'audit.read' }, '/admin/audit');
    expect(adminRedirect).toBeInstanceOf(UrlTree);
    expect(String(adminRedirect)).toBe('/auth/login?returnUrl=%2Fadmin%2Faudit');

    const memberRedirect = await guard({ kind: 'member' }, '/app/home');
    expect(memberRedirect).toBeInstanceOf(UrlTree);
    expect(String(memberRedirect)).toBe('/auth/login?returnUrl=%2Fapp%2Fhome');

    const unsafeReturn = await guard({ kind: 'member' }, '/invite/secret-token');
    expect(unsafeReturn).toBeInstanceOf(UrlTree);
    expect(String(unsafeReturn)).toBe('/auth/login');

    expect(await guard({ kind: 'public' })).toBe(true);
    expect(await guard({ kind: 'guest' })).toBe(true);
  });
  it('prevents duplicate onboarding and redirects unpaired users away from member routes', async () => {
    await f.session.login(body);
    const onboardingWhenMember = await guard({ kind: 'unpaired' }, '/onboarding');
    expect(String(onboardingWhenMember)).toBe('/app/home');
    const guestWhenMember = await guard({ kind: 'guest' }, '/auth/login');
    expect(String(guestWhenMember)).toBe('/app/home');

    f.auth.profile.mockResolvedValue({
      id: user,
      email: 'fixture@example.test',
      displayName: 'Fixture',
      notifyEmail: false,
      twoFactor: false,
      ...locale,
      spaceId: null,
    });
    const memberWhenUnpaired = await guard({ kind: 'member' }, '/app/home');
    expect(String(memberWhenUnpaired)).toBe('/onboarding');
    expect(await guard({ kind: 'unpaired' }, '/onboarding')).toBe(true);
    expect(await guard({ kind: 'auth' }, '/app/settings/profile')).toBe(true);
    expect(defaultAuthenticatedRoute(f.session.membership())).toBe('/onboarding');
  });
  it('does not use membership as an admin grant, refuses unsupported grants, and preserves ordinary session on 403', async () => {
    await f.session.login(body);
    expect(await guard({ kind: 'member' })).toBe(true);
    expect(await guard({ kind: 'admin', grant: 'invented' })).toBeInstanceOf(UrlTree);
    const result = guard({ kind: 'admin', grant: 'audit.read' });
    await vi.waitFor(() =>
      f.server.expectOne(base + '/me/permissions').flush({
        isAdmin: false,
        permissions: [],
      }),
    );
    const resolved = await result;
    expect(resolved).toBeInstanceOf(UrlTree);
    expect(String(resolved)).toBe('/admin/access-denied');
    expect(f.session.membership().kind).toBe('active');
  });
  it('evaluates grants from authoritative current-user permissions and drops a late response after logout', async () => {
    await f.session.login(body);
    const access = { kind: 'admin', grant: 'platform.read' };
    const first = guard(access);
    await vi.waitFor(() =>
      f.server.expectOne(base + '/me/permissions').flush({
        isAdmin: true,
        permissions: ['platform.read'],
      }),
    );
    expect(await first).toBe(true);
    // Subsequent navigation reuses authoritative in-memory permissions without extra probes.
    expect(await guard(access)).toBe(true);

    // After logout and a new login, a late permission response from the prior session is discarded.
    await f.session.logout();
    await f.session.login(body);
    const second = guard(access);
    const request = await vi.waitFor(() => f.server.expectOne(base + '/me/permissions'));
    await f.session.logout();
    request.flush({ isAdmin: true, permissions: ['platform.read'] });
    expect(await second).toBeInstanceOf(UrlTree);
  });
  it('lost rotation response fails closed and never retries the old credential', async () => {
    await f.session.login(body);
    f.auth.refresh.mockRejectedValue(new Error('dropped'));
    const generation = f.session.generation();
    expect(await f.session.refresh(generation)).toBe(false);
    expect(await f.session.refresh(generation)).toBe(false);
    expect(f.auth.refresh).toHaveBeenCalledTimes(1);
    expect(f.session.state()).toBe('reauth-required');
    expect(f.session.bootstrapState()).toBe('session-expired');
  });
  it('logout during rotation discards late credentials and tears down even if offline', async () => {
    await f.session.login(body);
    f.session.setPendingInvite('invite-token-1');
    const release = vi.fn();
    f.life.register(() => {
      throw Error();
    });
    f.life.register(release);
    let finish: (value: ReturnType<typeof tokens>) => void = () => {
      throw Error('not pending');
    };
    f.auth.refresh.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const rotation = f.session.refresh(f.session.generation());
    f.auth.logout.mockRejectedValue({ status: 0 });
    expect(await f.session.logout()).toBe(false);
    finish(tokens(2));
    expect(await rotation).toBe(false);
    expect(f.session.accessToken()).toBeNull();
    expect(f.session.pendingInvite()).toBeNull();
    expect(f.session.account()).toBeNull();
    expect(release).toHaveBeenCalledOnce();
  });
  it('a late read from a previous account cannot populate a new context', async () => {
    await f.session.login(body);
    const result = firstValueFrom(f.http.get(base + '/books'));
    const pending = f.server.expectOne(base + '/books');
    f.auth.profile.mockResolvedValue({
      id: sessionId,
      email: 'other@example.test',
      displayName: 'Other',
      notifyEmail: false,
      twoFactor: false,
      ...locale,
      spaceId: null,
    });
    await f.session.login(body);
    pending.flush({ id: 'private' });
    await expect(result).rejects.toThrow('stale');
    expect(f.session.membership()).toEqual({ kind: 'unpaired', user: sessionId });
  });
  it('limits credentials and language headers to trusted, protected requests', async () => {
    await f.session.login(body);
    for (const url of [
      base + '/auth/refresh',
      base + '/auth/login',
      'https://oc.example.test/api/v10/space',
      'https://oc.example.test.evil.test/api/v1/account',
      '/assets/icon.svg',
    ]) {
      const result = firstValueFrom(f.http.get(url));
      const request = f.server.expectOne(url);
      expect(request.request.headers.has('Authorization')).toBe(false);
      request.flush({});
      await result;
    }
    const result = firstValueFrom(f.http.get(base + '/space'));
    const request = f.server.expectOne(base + '/space');
    expect(request.request.headers.get('Accept-Language')).toBe('ar');
    expect(request.request.redirect).toBe('error');
    request.flush(null, { status: 403, statusText: 'forbidden' });
    await expect(result).rejects.toBeDefined();
    expect(f.session.membership().kind).toBe('unavailable');
  });
  it('scrubs private return destinations and manages ephemeral handoffs safely', () => {
    for (const value of [
      '//evil',
      'https://outside',
      '/invite/token',
      '/qr/private',
      '/%2e%2e/',
      '/a\\b',
      '/foo/../bar',
      '/dev/catalog',
    ])
      expect(safeReturn(value)).toBe('/');
    const reference = '/app/memories?filters=3e42647d-a527-4404-a760-7982233ffe04&page=2&view=book';
    expect(safeReturn(reference + '&location=private&sort=secret#data')).toBe(reference);
    expect(safeReturn('/app/memories?q=private#secret')).toBe('/app/memories');
    expect(safeReturn('/app/settings/profile')).toBe('/app/settings/profile');

    f.session.setPendingInvite('  opaque-token-123  ');
    expect(f.session.pendingInvite()).toBe('opaque-token-123');
    f.session.clearPendingInvite();
    expect(f.session.pendingInvite()).toBeNull();
  });
  it('proactively rotates expiring access tokens in memory before idle writes fail', async () => {
    vi.useFakeTimers();
    try {
      const soon = new Date(Date.now() + 20_000).toISOString();
      f.auth.login.mockResolvedValueOnce({ ...tokens(1), expires: soon });
      f.auth.refresh.mockResolvedValueOnce({
        ...tokens(2),
        expires: new Date(Date.now() + 3_600_000).toISOString(),
      });
      await f.session.login(body);
      expect(f.session.accessToken()).toBe('access-1');
      await vi.advanceTimersByTimeAsync(15_000);
      expect(f.auth.refresh).toHaveBeenCalledWith('refresh-1');
      expect(f.session.accessToken()).toBe('access-2');
    } finally {
      vi.useRealTimers();
    }
  });
});
