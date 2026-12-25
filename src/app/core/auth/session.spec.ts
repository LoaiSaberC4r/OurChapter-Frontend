import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { I18n } from '@core/i18n/i18n';
import { API_BASE } from '@core/config/config';
import { SessionCoordinator } from './session';
import { Lifecycle } from './lifecycle';
import { AuthApi } from './auth-api';
import { authInterceptor } from './interceptor';
import { Router, UrlTree } from '@angular/router';
import { allowed, authorize, safeReturn } from './guards';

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
    profile: vi.fn(async () => ({ id: user, ...locale, spaceId: spaceId as string | null })),
    security: vi.fn(async () => ({ verified: true, restricted: false, currentSession: sessionId })),
    locale: vi.fn(async () => locale),
    space: vi.fn(async () => ({ id: spaceId, active: true, partners: [user, sessionId] })),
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
    expect(allowed('member', f.session.membership())).toBe(false);
    expect(await f.session.login(body)).toBe(true);
    expect(f.i18n.account).toHaveBeenCalledWith('ar', 'Africa/Cairo');
    expect(f.session.membership()).toEqual({ kind: 'active', user, space: spaceId });
    expect(allowed('admin', f.session.membership())).toBe(false);
  });
  it('only permits unpaired after successful null space plus unrestricted account', async () => {
    f.auth.profile.mockResolvedValue({ ...locale, id: user, spaceId: null });
    expect(await f.session.login(body)).toBe(true);
    expect(f.session.membership().kind).toBe('unpaired');
    f.auth.security.mockResolvedValue({
      verified: true,
      restricted: true,
      currentSession: sessionId,
    });
    expect(await f.session.revalidate()).toBe(false);
    expect(f.session.membership().kind).toBe('restricted');
    expect(f.auth.space).not.toHaveBeenCalled();
  });
  it.each([403, 404, 0])('does not infer unpaired on status %i', async (status) => {
    f.auth.space.mockRejectedValue({ status });
    expect(await f.session.login(body)).toBe(false);
    expect(f.session.membership().kind).toBe(status ? 'unavailable' : 'offline');
  });
  it('validates pending founder and clears stale data on changed membership', async () => {
    f.auth.space.mockResolvedValue({ id: spaceId, active: false, partners: [user] });
    await f.session.login(body);
    expect(f.session.membership().kind).toBe('pending');
    const release = vi.fn();
    f.life.register(release);
    f.auth.profile.mockResolvedValue({ ...locale, id: user, spaceId: null });
    await f.session.revalidate();
    expect(release).toHaveBeenCalledTimes(1);
  });
  it('rejects inconsistent security and malformed credential responses', async () => {
    f.auth.login.mockResolvedValueOnce({ ...tokens(), refreshToken: '' });
    await expect(f.session.login(body)).rejects.toThrow();
    expect(f.session.accessToken()).toBeNull();
    f.auth.security.mockResolvedValueOnce({
      currentSession: user,
      verified: true,
      restricted: false,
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
  function guard(access: unknown) {
    const snapshot = TestBed.inject(Router).routerState.snapshot;
    snapshot.root.data = { access };
    return TestBed.runInInjectionContext(() => authorize(snapshot.root, snapshot));
  }
  it('returns a neutral URL for anonymous private routes or missing metadata', async () => {
    for (const data of [undefined, { kind: 'member' }, { kind: 'admin', grant: 'audit.read' }]) {
      const result = await guard(data);
      expect(result).toBeInstanceOf(UrlTree);
      expect(String(result)).toBe('/unavailable');
    }
    expect(await guard({ kind: 'public' })).toBe(true);
  });
  it('does not use membership as an admin grant and refuses unsupported grants', async () => {
    await f.session.login(body);
    expect(await guard({ kind: 'member' })).toBe(true);
    expect(await guard({ kind: 'admin', grant: 'invented' })).toBeInstanceOf(UrlTree);
    const result = guard({ kind: 'admin', grant: 'audit.read' });
    await vi.waitFor(() =>
      f.server.expectOne(base + '/admin/audit').flush(null, {
        status: 403,
        statusText: 'Forbidden',
      }),
    );
    expect(await result).toBeInstanceOf(UrlTree);
    expect(f.session.membership().kind).toBe('unavailable');
  });
  it('consults the exact grant on every navigation and drops a late grant after logout', async () => {
    await f.session.login(body);
    const access = { kind: 'admin', grant: 'platform.read' };
    const first = guard(access);
    await vi.waitFor(() => f.server.expectOne(base + '/admin/statistics').flush({}));
    expect(await first).toBe(true);
    const second = guard(access);
    const request = await vi.waitFor(() => f.server.expectOne(base + '/admin/statistics'));
    await f.session.logout();
    request.flush({});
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
  });
  it('logout during rotation discards late credentials and tears down even if offline', async () => {
    await f.session.login(body);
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
    expect(release).toHaveBeenCalledOnce();
  });
  it('a late read from a previous account cannot populate a new context', async () => {
    await f.session.login(body);
    const result = firstValueFrom(f.http.get(base + '/books'));
    const pending = f.server.expectOne(base + '/books');
    f.auth.profile.mockResolvedValue({ ...locale, id: sessionId, spaceId: null });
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
  it('scrubs private return destinations', () => {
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
    expect(safeReturn('/app/memories?q=private#secret')).toBe('/app/memories');
  });
});
