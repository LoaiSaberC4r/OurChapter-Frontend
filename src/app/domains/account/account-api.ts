import { HttpContext } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiClient, type ApiInput, type ApiOutput } from '@core/http/api-client';
import { HANDLE_DENIAL } from '@core/http/api-context';
import type { components } from '@generated/api';

export type RegisterPayload = ApiInput<'POST /api/v1/auth/register'>['body'];
export type SendCodePayload = ApiInput<'POST /api/v1/auth/verify/request'>['body'];
export type ProofPayload = ApiInput<'POST /api/v1/auth/verify/confirm'>['body'];
export type PreferencesPayload = ApiInput<'PUT /api/v1/account'>['body'];
export type SecurityCredentials = ApiInput<'POST /api/v1/account/password'>['body'];
export type ProfileModel = components['schemas']['Profile'];
export type SecuritySummaryModel = components['schemas']['SecuritySummary'];
export type DeviceSessionModel = components['schemas']['DeviceInfo'];
export type SecurityEventModel = components['schemas']['SecurityEvent'];
export type LocaleModel = ApiOutput<'GET /api/v1/locale'>;

export function mergePreferences(
  current: Pick<ProfileModel, 'displayName' | 'language' | 'zone' | 'notifyEmail' | 'muted'>,
  patch: Partial<PreferencesPayload>,
): PreferencesPayload {
  return {
    displayName: (patch.displayName ?? current.displayName).trim(),
    language: patch.language ?? current.language,
    zone: patch.zone ?? current.zone,
    notifyEmail: patch.notifyEmail ?? current.notifyEmail,
    muted: patch.muted !== undefined ? patch.muted : (current.muted ?? []),
  };
}

@Injectable({ providedIn: 'root' })
export class AccountDomain {
  private readonly api = inject(ApiClient);

  private denialHandled() {
    return new HttpContext().set(HANDLE_DENIAL, true);
  }

  register(body: RegisterPayload) {
    return firstValueFrom(this.api.request('POST /api/v1/auth/register', { body }));
  }

  requestVerification(email: string) {
    return firstValueFrom(
      this.api.request('POST /api/v1/auth/verify/request', { body: { email: email.trim() } }),
    );
  }

  confirmVerification(body: ProofPayload) {
    return firstValueFrom(
      this.api.request('POST /api/v1/auth/verify/confirm', {
        body: { email: body.email.trim(), code: body.code.trim() },
      }),
    );
  }

  requestPasswordReset(email: string) {
    return firstValueFrom(
      this.api.request('POST /api/v1/auth/reset/request', { body: { email: email.trim() } }),
    );
  }

  confirmPasswordReset(body: ProofPayload) {
    return firstValueFrom(
      this.api.request('POST /api/v1/auth/reset/confirm', {
        body: {
          email: body.email.trim(),
          code: body.code.trim(),
          newPassword: body.newPassword ?? '',
        },
      }),
    );
  }

  getProfile() {
    return firstValueFrom(this.api.request('GET /api/v1/account'));
  }

  updatePreferences(body: PreferencesPayload) {
    return firstValueFrom(this.api.request('PUT /api/v1/account', { body }));
  }

  requestEmailChange(email: string) {
    return firstValueFrom(
      this.api.request('POST /api/v1/account/email/request', { body: { email: email.trim() } }),
    );
  }

  confirmEmailChange(email: string, code: string) {
    return firstValueFrom(
      this.api.request('POST /api/v1/account/email/confirm', {
        body: { email: email.trim(), code: code.trim() },
        context: this.denialHandled(),
      }),
    );
  }

  getLocale() {
    return firstValueFrom(this.api.request('GET /api/v1/locale'));
  }

  getSecuritySummary() {
    return firstValueFrom(this.api.request('GET /api/v1/account/security'));
  }

  getSessions() {
    return firstValueFrom(this.api.request('GET /api/v1/account/sessions'));
  }

  getSecurityHistory() {
    return firstValueFrom(this.api.request('GET /api/v1/account/security/history'));
  }

  changePassword(body: SecurityCredentials) {
    return firstValueFrom(
      this.api.request('POST /api/v1/account/password', {
        body,
        context: this.denialHandled(),
      }),
    );
  }

  setupTotp(body: SecurityCredentials) {
    return firstValueFrom(
      this.api.request('POST /api/v1/account/setup', {
        body,
        context: this.denialHandled(),
      }),
    );
  }

  enableTotp(body: SecurityCredentials) {
    return firstValueFrom(
      this.api.request('POST /api/v1/account/enable', {
        body,
        context: this.denialHandled(),
      }),
    );
  }

  disableTotp(body: SecurityCredentials) {
    return firstValueFrom(
      this.api.request('POST /api/v1/account/disable', {
        body,
        context: this.denialHandled(),
      }),
    );
  }

  regenerateRecoveryCodes(body: SecurityCredentials) {
    return firstValueFrom(
      this.api.request('POST /api/v1/account/codes', {
        body,
        context: this.denialHandled(),
      }),
    );
  }

  recoverSecondFactor(body: SecurityCredentials) {
    return firstValueFrom(
      this.api.request('POST /api/v1/account/recover-factor', {
        body,
        context: this.denialHandled(),
      }),
    );
  }

  revokeSession(id: string) {
    return firstValueFrom(
      this.api.request('DELETE /api/v1/account/sessions/{id}', {
        path: { id },
        context: this.denialHandled(),
      }),
    );
  }

  revokeOtherSessions() {
    return firstValueFrom(this.api.request('POST /api/v1/account/sessions/revoke-others'));
  }

  revokeAllSessions() {
    return firstValueFrom(this.api.request('POST /api/v1/account/sessions/revoke-all'));
  }
}
