import {
  HttpContext,
  HttpErrorResponse,
  HttpHeaders,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_BASE } from '@core/config/config';
import { Lifecycle } from '@core/auth/lifecycle';
import { ApiClient } from './api-client';
import { ANONYMOUS, NO_RETRY, STREAM } from './api-context';
import { applyFieldErrors, mapApiError } from './api-error';
import { apiInterceptor } from './api-interceptor';
import { ApiUrl } from './api-url';

const base = 'https://private.example/api/v1';

describe('typed API transport', () => {
  let api: ApiClient;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: API_BASE, useValue: base },
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(ApiClient);
  });
  afterEach(() => {
    vi.useRealTimers();
    http.verify();
  });

  it('accepts only the configured origin and exact path prefix', () => {
    const trusted = TestBed.inject(ApiUrl);
    for (const invalid of [
      'https://private.example.evil/api/v1/account',
      'https://private.example/api/v10/account',
      base + '/%2fsecret',
      base + '/../secret',
      base + '/path?access_token=x',
      'data:,test',
      'https://guest@private.example/api/v1/account',
    ])
      expect(trusted.trusted(invalid)).toBe(false);
    expect(trusted.build('account')).toBe(base + '/account');
    expect(trusted.build('/api/v1/account')).toBe(base + '/account');
    expect(() => trusted.build('/api/v1/api/v1/account')).toThrow();
    expect(() => trusted.location('//example.test/api/v1/jobs')).toThrow();
    expect(trusted.location('/api/v1/exports/x')).toBe(base + '/exports/x');
  });

  it('sets anonymous from backend metadata, supports empty 202 and empty 200', async () => {
    const receipt = firstValueFrom(
      api.request('POST /api/v1/auth/register', {
        body: { email: 'x@example.invalid', password: 'dummy-for-test', language: 'ar' },
      }),
    );
    const init = http.expectOne(base + '/auth/register');
    expect(init.request.context.get(ANONYMOUS)).toBe(true);
    expect(init.request.redirect).toBe('error');
    init.flush(null, { status: 202, statusText: 'Accepted' });
    expect(await receipt).toBeNull();
    const logout = firstValueFrom(api.request('POST /api/v1/auth/logout'));
    const end = http.expectOne(base + '/auth/logout');
    expect(end.request.context.get(ANONYMOUS)).toBe(false);
    end.flush(null);
    expect(await logout).toBeNull();
  });

  it('preserves query casing, arrays and explicit timeout', () => {
    api
      .request('GET /api/v1/memories', {
        query: { Tags: ['first', 'second'], Offset: 0 },
        timeout: 4200,
      })
      .subscribe();
    const req = http.expectOne((r) => r.url === base + '/memories');
    expect(req.request.params.getAll('Tags')).toEqual(['first', 'second']);
    expect(req.request.timeout).toBe(4200);
    req.flush({ items: [] });
  });

  it('preserves status and rejects an unsafe Location before exposing any receipt', async () => {
    const request = () =>
      firstValueFrom(
        api.response('POST /api/v1/exports', {
          body: { operation: crypto.randomUUID(), kind: 'personal' },
        }),
      );
    const ok = request();
    http
      .expectOne(base + '/exports')
      .flush(
        { id: 'x' },
        { status: 202, statusText: 'Accepted', headers: { Location: '/api/v1/exports/x' } },
      );
    expect((await ok).status).toBe(202);
    const bad = request();
    http.expectOne(base + '/exports').flush(
      { id: 'x' },
      {
        status: 202,
        statusText: 'Accepted',
        headers: { Location: 'https://other.example/api/v1/exports/x' },
      },
    );
    await expect(bad).rejects.toThrow('Untrusted');
  });

  it('turns problem fields into form errors with a summary and correlation, drops untrusted markup', () => {
    const form = new FormGroup({ email: new FormControl('') });
    const e = mapApiError(
      new HttpErrorResponse({
        status: 400,
        headers: new HttpHeaders({ 'X-Correlation-ID': 'trace1' }),
        error: {
          code: 'invalid',
          status: 400,
          title: '<script>',
          errors: { Email: ['عنوان غير صالح'], Unknown: ['Missing'], Unsafe: ['<svg>'] },
          stack: 'private',
        },
      }),
    );
    expect(e.traceId).toBe('trace1');
    expect(e.title).toBe('');
    expect(applyFieldErrors(form, e)).toEqual(['عنوان غير صالح', 'Missing']);
    expect(form.controls.email.errors?.['server']).toEqual(['عنوان غير صالح']);
    expect(JSON.stringify(e)).not.toContain('private');
    expect(
      mapApiError(new HttpErrorResponse({ status: 409, error: { code: 'operation.conflict' } }))
        .kind,
    ).toBe('operation-conflict');
    expect(
      mapApiError(
        new HttpErrorResponse({ status: 429, headers: new HttpHeaders({ 'Retry-After': '999' }) }),
      ).retryAfterMs,
    ).toBe(60_000);
  });

  it('retries reads twice with backoff but never writes or explicitly excluded reads', async () => {
    vi.useFakeTimers();
    const failure = firstValueFrom(api.request('GET /api/v1/account')).catch((e: unknown) =>
      mapApiError(e),
    );
    for (let i = 0; i < 3; i++) {
      http.expectOne(base + '/account').flush(null, { status: 503, statusText: 'Unavailable' });
      await vi.advanceTimersByTimeAsync(1000);
    }
    expect(await failure).toMatchObject({ status: 503 });
    const write = firstValueFrom(api.request('POST /api/v1/auth/logout'));
    http.expectOne(base + '/auth/logout').flush(null, { status: 503, statusText: 'Unavailable' });
    await expect(write).rejects.toMatchObject({ kind: 'service' });
    const read = firstValueFrom(
      api.request('GET /api/v1/account', { context: new HttpContext().set(NO_RETRY, true) }),
    );
    http.expectOne(base + '/account').flush(null, { status: 429, statusText: 'Throttled' });
    await expect(read).rejects.toMatchObject({ kind: 'throttled' });
  });

  it('cancels private reads when context ends, and supports explicit unsubscribe', async () => {
    api.request('GET /api/v1/account').subscribe();
    const req = http.expectOne(base + '/account');
    TestBed.inject(Lifecycle).clear();
    await Promise.resolve();
    expect(req.cancelled).toBe(true);
    const subscription = api
      .request('GET /api/v1/qr/{id}/image', { path: { id: 'x' } })
      .subscribe();
    const binary = http.expectOne(base + '/qr/x/image');
    expect(binary.request.context.get(STREAM)).toBe(true);
    expect(binary.request.responseType).toBe('blob');
    subscription.unsubscribe();
    expect(binary.cancelled).toBe(true);
  });
});
