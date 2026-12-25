import type { AbstractControl } from '@angular/forms';
import { ApiError, fallbackErrorKey } from '@core/http/api-error';
import type { I18n, MessageKey } from '@core/i18n/i18n';
import type { SessionBanner } from '@core/auth/session';

export function fieldErrorText(control: AbstractControl, i18n: I18n): string {
  if (!control.touched && !control.dirty) return '';
  const errors = control.errors;
  if (!errors) return '';
  if (Array.isArray(errors['server']) && errors['server'].length > 0) {
    return String(errors['server'][0]);
  }
  if (errors['required']) return i18n.t('errors.invalid');
  if (errors['emailFormat']) return i18n.t('auth.validationEmailInvalid');
  if (errors['passwordMin']) return i18n.t('auth.validationPasswordMin');
  if (errors['passwordMax']) return i18n.t('auth.validationPasswordMax');
  if (errors['mismatch']) return i18n.t('auth.validationPasswordMismatch');
  if (errors['maxLength']) return i18n.t('auth.validationDeviceMax');
  return i18n.t('errors.invalid');
}

export function requiredFieldError(
  control: AbstractControl,
  requiredKey: MessageKey,
  i18n: I18n,
): string {
  if (!control.touched && !control.dirty) return '';
  const errors = control.errors;
  if (!errors) return '';
  if (Array.isArray(errors['server']) && errors['server'].length > 0) {
    return String(errors['server'][0]);
  }
  if (errors['required']) return i18n.t(requiredKey);
  return fieldErrorText(control, i18n);
}

export function authApiMessage(error: ApiError, deniedKey: MessageKey, i18n: I18n): string {
  if (error.kind === 'unauthenticated') return i18n.t(deniedKey);
  if (error.kind === 'throttled') {
    if (error.retryAfterMs && error.retryAfterMs >= 1000) {
      return i18n.t('auth.rateLimitedSeconds', {
        seconds: Math.ceil(error.retryAfterMs / 1000),
      });
    }
    return i18n.t('auth.rateLimited');
  }
  if (error.title) return error.title;
  return i18n.t(fallbackErrorKey(error));
}

export function bannerMessageKey(banner: SessionBanner): MessageKey {
  switch (banner) {
    case 'verified':
      return 'auth.bannerVerified';
    case 'password-reset':
      return 'auth.bannerPasswordReset';
    case 'password-changed':
      return 'auth.bannerPasswordChanged';
    case 'email-changed':
      return 'auth.bannerEmailChanged';
    case 'totp-enabled':
      return 'auth.bannerTotpEnabled';
    case 'totp-disabled':
      return 'auth.bannerTotpDisabled';
    case 'codes-regenerated':
      return 'auth.bannerCodesRegenerated';
    case 'factor-recovered':
      return 'auth.bannerFactorRecovered';
    case 'sessions-revoked':
      return 'auth.bannerSessionsRevoked';
    case 'session-expired':
      return 'auth.bannerSessionExpired';
    case 'signed-out':
      return 'auth.bannerSignedOut';
    case 'invitation-accepted':
      return 'auth.bannerInvitationAccepted';
  }
}

export function focusFirstInvalid(host: HTMLElement | null) {
  const first = host?.querySelector<HTMLElement>('[aria-invalid="true"]');
  first?.focus();
}
