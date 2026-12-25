import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { API_BASE } from '@core/config/config';
import { HANDLE_DENIAL } from '@core/http/api-context';
import { AccountDomain, mergePreferences } from './index';

const base = 'https://oc.example.test/api/v1';

describe('AccountDomain', () => {
  let domain: AccountDomain;
  let server: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE, useValue: base },
      ],
    });
    domain = TestBed.inject(AccountDomain);
    server = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    server.verify();
  });

  it('preserves existing preferences including muted channels when updating a subset', () => {
    const merged = mergePreferences(
      {
        displayName: 'Layla',
        language: 'en',
        zone: 'Africa/Cairo',
        notifyEmail: true,
        muted: ['book', 'capsule'],
      },
      { language: 'ar', zone: 'Asia/Riyadh' },
    );
    expect(merged).toEqual({
      displayName: 'Layla',
      language: 'ar',
      zone: 'Asia/Riyadh',
      notifyEmail: true,
      muted: ['book', 'capsule'],
    });
  });

  it('marks credential challenge mutations with HANDLE_DENIAL so domain 401 does not wipe workspace', async () => {
    const pending = domain.changePassword({
      password: 'OldPassword123!',
      newPassword: 'NewPassword123!',
      code: null,
    });
    const req = server.expectOne(base + '/account/password');
    expect(req.request.method).toBe('POST');
    expect(req.request.context.get(HANDLE_DENIAL)).toBe(true);
    req.flush([]);
    await expect(pending).resolves.toEqual([]);
  });

  it('issues canonical registration, verification, and session revocation requests', async () => {
    const reg = domain.register({
      email: 'user@example.test',
      password: 'StrongPassword123!',
      language: 'en',
    });
    const regReq = server.expectOne(base + '/auth/register');
    expect(regReq.request.body).toEqual({
      email: 'user@example.test',
      password: 'StrongPassword123!',
      language: 'en',
    });
    regReq.flush(null, { status: 202, statusText: 'Accepted' });
    await expect(reg).resolves.toBeNull();

    const revoke = domain.revokeSession('10000000-0000-4000-9000-000000000001');
    const revReq = server.expectOne(
      base + '/account/sessions/10000000-0000-4000-9000-000000000001',
    );
    expect(revReq.request.method).toBe('DELETE');
    expect(revReq.request.context.get(HANDLE_DENIAL)).toBe(true);
    revReq.flush(null);
    await expect(revoke).resolves.toBeNull();
  });
});
