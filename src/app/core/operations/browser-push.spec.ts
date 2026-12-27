import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { ApiClient } from '@core/http/api-client';
import { Lifecycle } from '@core/auth/lifecycle';
import { BrowserPush } from './browser-push';

function setup(foreign = false, expirationTime: number | null = null) {
  const unsubscribe = vi.fn(async () => true);
  const device = {
    endpoint: 'https://example.test/device',
    expirationTime,
    options: {},
    unsubscribe,
    toJSON: () => ({ keys: { auth: 'synthetic', p256dh: 'synthetic' } }),
  };
  const browser = { pushManager: { getSubscription: async () => device } };
  vi.stubGlobal('isSecureContext', true);
  vi.stubGlobal('PushManager', class {});
  vi.stubGlobal('Notification', { permission: 'granted' });
  vi.stubGlobal('navigator', { serviceWorker: { getRegistration: async () => browser } });
  const request = vi.fn((op: string) => {
    if (op === 'GET /api/v1/notifications/push') return of({ publicKey: 'test' });
    if (foreign) return throwError(() => new HttpErrorResponse({ status: 404 }));
    return of({ id: 'owned' });
  });
  TestBed.configureTestingModule({ providers: [{ provide: ApiClient, useValue: { request } }] });
  return { push: TestBed.inject(BrowserPush), request, unsubscribe };
}
describe('browser push restoration', () => {
  afterEach(() => {
    TestBed.inject(Lifecycle).clear();
    vi.unstubAllGlobals();
  });
  it('recovers the reference on refresh and revokes the current device only', async () => {
    const { push, request, unsubscribe } = setup();
    await Promise.all([push.bindExisting(), push.bindExisting()]);
    expect(push.enabled()).toBe(true);
    expect(request.mock.calls.filter(([op]) => op.endsWith('/reconcile'))).toHaveLength(1);
    await push.toggle();
    expect(request).toHaveBeenCalledWith('DELETE /api/v1/notifications/push/{id}', {
      path: { id: 'owned' },
    });
    expect(unsubscribe).toHaveBeenCalledOnce();
    expect(push.enabled()).toBe(false);
  });
  it('never opts in an unrelated account on refresh', async () => {
    const { push, request, unsubscribe } = setup(true);
    await push.bindExisting();
    expect(push.enabled()).toBe(false);
    expect(unsubscribe).toHaveBeenCalledOnce();
    expect(request.mock.calls.some(([op]) => op === 'POST /api/v1/notifications/push')).toBe(false);
  });
  it('retires expired registrations without enrolling again', async () => {
    const { push, request, unsubscribe } = setup(false, Date.now() - 1000);
    await push.bindExisting();
    expect(push.enabled()).toBe(false);
    expect(request).toHaveBeenCalledWith('DELETE /api/v1/notifications/push/{id}', {
      path: { id: 'owned' },
    });
    expect(unsubscribe).toHaveBeenCalledOnce();
  });
  it('clears the current device on account teardown', async () => {
    const { push, unsubscribe } = setup();
    await push.bindExisting();
    TestBed.inject(Lifecycle).clear();
    expect(push.enabled()).toBe(false);
    expect(push.key()).toBe('');
    expect(unsubscribe).toHaveBeenCalledOnce();
  });
  it('removes a previously authorized device on permission loss', async () => {
    const { push, request, unsubscribe } = setup();
    await push.bindExisting();
    vi.stubGlobal('Notification', { permission: 'denied' });
    await push.bindExisting();
    expect(push.enabled()).toBe(false);
    expect(request).toHaveBeenCalledWith('DELETE /api/v1/notifications/push/{id}', {
      path: { id: 'owned' },
    });
    expect(unsubscribe).toHaveBeenCalledOnce();
  });
});
