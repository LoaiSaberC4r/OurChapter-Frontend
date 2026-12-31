import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthApi } from '@core/auth/auth-api';
import { authInterceptor } from '@core/auth/interceptor';
import { SessionCoordinator } from '@core/auth/session';
import { API_BASE } from '@core/config/config';
import { fallbackErrorKey, mapApiError } from '@core/http/api-error';
import { I18n } from '@core/i18n/i18n';
import { Commands } from '@core/operations/commands';
import { FeatureAvailabilityService } from './feature-availability';

const base = 'https://oc.example.test/api/v1';
const sessionId = '40000000-0000-4000-9000-000000000001';
const userA = '40000000-0000-4000-9000-000000000002';
const userB = '40000000-0000-4000-9000-000000000003';
const spaceId = '40000000-0000-4000-9000-000000000004';
const creds = { email: 'member@example.test', password: 'synthetic-password' };

function createFixture() {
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
      id: userA,
      email: 'member@example.test',
      displayName: 'Member',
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
      photoId: userA,
      since: null,
      story: null,
      theme: null,
      specialDate: null,
      active: true,
      version: 1,
      partners: [userA, userB],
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
    features: TestBed.inject(FeatureAvailabilityService),
    commands: TestBed.inject(Commands),
    server: TestBed.inject(HttpTestingController),
  };
}

describe('FeatureAvailabilityService & feature-gated commands (FE-ET-03 / FE-ET-04)', () => {
  let f: ReturnType<typeof createFixture>;

  beforeEach(() => {
    f = createFixture();
  });

  afterEach(() => {
    f.server.verify();
    f.session.expire();
    vi.restoreAllMocks();
  });

  it('loads and deduplicates GET /api/v1/me/features, clears on logout, and discards stale cross-account replies', async () => {
    await f.session.login(creds);

    const p1 = f.features.load();
    const p2 = f.features.load();
    const req = f.server.expectOne(`${base}/me/features`);
    expect(req.request.method).toBe('GET');
    req.flush({ generation: false, import: true, bulk: false });

    expect(await p1).toBe('ready');
    expect(await p2).toBe('ready');
    expect(f.features.isEnabled('generation')).toBe(false);
    expect(f.features.isConfirmedDisabled('generation')).toBe(true);
    expect(f.features.isEnabled('import')).toBe(true);
    expect(f.features.isEnabled('bulk')).toBe(false);
    expect(f.features.isConfirmedDisabled('bulk')).toBe(true);

    // Within TTL, subsequent load reuses cached state without another network call.
    expect(await f.features.load()).toBe('ready');

    // Explicit refresh re-queries authoritative server state.
    const refreshPromise = f.features.refresh();
    const pendingRefresh = f.server.expectOne(`${base}/me/features`);

    // Account switches before the refresh finishes -> late response must be discarded.
    f.auth.profile.mockResolvedValue({
      id: userB,
      email: 'other@example.test',
      displayName: 'Other',
      notifyEmail: false,
      twoFactor: false,
      language: 'en',
      zone: 'UTC',
      spaceId: null,
    });
    await f.session.login(creds);

    pendingRefresh.flush({ generation: true, import: true, bulk: true });
    expect(await refreshPromise).toBe('unknown');
    expect(f.features.state()).toBe('unknown');
    expect(f.features.features()).toBeNull();

    // Logout clears state cleanly.
    await f.session.logout();
    expect(f.features.state()).toBe('unknown');
    expect(f.features.features()).toBeNull();
  });

  it('never assumes enabled or confirmed disabled on failure and preserves the active session', async () => {
    await f.session.login(creds);
    const loadPromise = f.features.load();
    f.server
      .expectOne(`${base}/me/features`)
      .flush(
        { status: 503, code: 'http.503', title: 'Unavailable' },
        { status: 503, statusText: 'Service Unavailable' },
      );

    expect(await loadPromise).toBe('error');
    expect(f.features.isEnabled('generation')).toBe(false);
    expect(f.features.isEnabled('import')).toBe(false);
    expect(f.features.isEnabled('bulk')).toBe(false);
    expect(f.features.isConfirmedDisabled('generation')).toBe(false);
    expect(f.session.accessToken()).toBe('access-1');
  });

  it('blocks confirmed-disabled generation/import/bulk commands, allows unrelated commands, and refreshes on 409 feature.disabled', async () => {
    await f.session.login(creds);
    const loadPromise = f.features.load();
    f.server
      .expectOne(`${base}/me/features`)
      .flush({ generation: true, import: false, bulk: false });
    await loadPromise;

    // Confirmed-disabled import and bulk commands fail locally without dispatching HTTP mutations.
    const importId = '40000000-0000-4000-9000-000000000010';
    const importTicket = f.commands.prepare('POST /api/v1/imports/{id}/confirm', {
      path: { id: importId },
      body: { preview: importId, version: 1, mappings: {}, items: [], reuseDuplicates: true },
    });
    await expect(firstValueFrom(importTicket.send())).rejects.toMatchObject({
      status: 409,
      kind: 'feature-disabled',
      code: 'feature.disabled',
    });

    const bulkTicket = f.commands.prepare('POST /api/v1/memories/bulk-operations', {
      body: {
        action: 'softDelete',
        items: [{ id: '40000000-0000-4000-9000-000000000020', version: 1 }],
      },
    });
    await expect(firstValueFrom(bulkTicket.send())).rejects.toMatchObject({
      status: 409,
      kind: 'feature-disabled',
      code: 'feature.disabled',
    });

    // Unrelated manual book creation remains unaffected even while import & bulk are disabled.
    const manualBookTicket = f.commands.prepare('POST /api/v1/books', {
      body: { design: { title: 'Manual Book', pages: [] } },
    });
    const manualPromise = firstValueFrom(manualBookTicket.send());
    f.server
      .expectOne(`${base}/books`)
      .flush({ id: '40000000-0000-4000-9000-000000000099', version: 1 });
    expect((await manualPromise).id).toBe('40000000-0000-4000-9000-000000000099');

    // When backend rejects generation with 409 feature.disabled, error maps distinctly from conflict and refreshes /me/features.
    const genTicket = f.commands.prepare('POST /api/v1/books/generation/jobs', {
      body: { title: 'Auto', strategy: 'completeJourney' },
    });
    const genPromise = firstValueFrom(genTicket.send());
    f.server
      .expectOne(`${base}/books/generation/jobs`)
      .flush(
        { status: 409, code: 'feature.disabled', title: 'This operation is currently disabled' },
        { status: 409, statusText: 'Conflict' },
      );

    let caught: unknown;
    try {
      await genPromise;
    } catch (err) {
      caught = err;
    }
    const mapped = mapApiError(caught);
    expect(mapped.kind).toBe('feature-disabled');
    expect(mapped.code).toBe('feature.disabled');
    expect(fallbackErrorKey(mapped)).toBe('errors.featureDisabled');

    // Automatic refresh triggered by Commands updates generation to false.
    await vi.waitFor(() => {
      const refreshReq = f.server.expectOne(`${base}/me/features`);
      refreshReq.flush({ generation: false, import: false, bulk: false });
    });
    await vi.waitFor(() => expect(f.features.isConfirmedDisabled('generation')).toBe(true));
  });

  it('ET-02: enforces latest-request-wins across out-of-order replies/errors, preserves newer in-flight state, blocks post-invalidation restoration, and deduplicates concurrent error refreshes', async () => {
    await f.session.login(creds);

    // 1. Out-of-order success: Request B (newer) completes first; older Request A completes later and is ignored.
    const reqAPromise = f.features.load();
    const reqBPromise = f.features.refresh();
    const [reqA, reqB] = f.server.match(`${base}/me/features`);
    if (!reqA || !reqB) throw new Error('expected two overlapping feature requests');

    reqB.flush({ generation: false, import: true, bulk: true });
    expect(await reqBPromise).toBe('ready');
    expect(f.features.features()).toEqual({ generation: false, import: true, bulk: true });

    reqA.flush({ generation: true, import: true, bulk: true });
    await reqAPromise;
    expect(f.features.state()).toBe('ready');
    expect(f.features.features()).toEqual({ generation: false, import: true, bulk: true });

    // 2. Older failure after newer success cannot overwrite the newer ready result.
    const reqCPromise = f.features.refresh();
    const reqDPromise = f.features.refresh();
    const [reqC, reqD] = f.server.match(`${base}/me/features`);
    if (!reqC || !reqD) throw new Error('expected two overlapping refresh requests');

    reqD.flush({ generation: true, import: false, bulk: true });
    expect(await reqDPromise).toBe('ready');

    reqC.flush(
      { status: 503, code: 'http.503', title: 'Unavailable' },
      { status: 503, statusText: 'Service Unavailable' },
    );
    await reqCPromise;
    expect(f.features.state()).toBe('ready');
    expect(f.features.features()).toEqual({ generation: true, import: false, bulk: true });

    // 3. Obsolete request completing early cannot clear a newer in-flight request reference.
    const reqEPromise = f.features.refresh();
    const reqFPromise = f.features.refresh();
    const [reqE, reqF] = f.server.match(`${base}/me/features`);
    if (!reqE || !reqF) throw new Error('expected two overlapping in-flight requests');

    reqE.flush({ generation: false, import: false, bulk: false });
    await reqEPromise;
    expect(f.features.state()).toBe('loading');

    // A concurrent load shares Request F instead of dispatching a duplicate Request G.
    const sharedLoad = f.features.load();
    expect(f.server.match(`${base}/me/features`)).toHaveLength(0);

    reqF.flush({ generation: true, import: true, bulk: false });
    expect(await reqFPromise).toBe('ready');
    expect(await sharedLoad).toBe('ready');
    expect(f.features.features()).toEqual({ generation: true, import: true, bulk: false });

    // 4. Invalidation prevents an outstanding request from restoring stale feature state.
    const preInvalidatePromise = f.features.refresh();
    const preInvalidateReq = f.server.expectOne(`${base}/me/features`);
    f.features.invalidate();
    preInvalidateReq.flush({ generation: true, import: true, bulk: true });
    await preInvalidatePromise;
    expect(f.features.state()).toBe('unknown');
    expect(f.features.features()).toBeNull();

    // 5. Concurrent equivalent error-driven refresh triggers (e.g. Commands + UI handler) deduplicate into one request.
    const errRefresh1 = f.features.refresh({ deduplicate: true });
    const errRefresh2 = f.features.refresh({ deduplicate: true });
    const singleErrReq = f.server.expectOne(`${base}/me/features`);
    singleErrReq.flush({ generation: false, import: true, bulk: false });
    expect(await errRefresh1).toBe('ready');
    expect(await errRefresh2).toBe('ready');
    expect(f.features.features()).toEqual({ generation: false, import: true, bulk: false });
  });
});
