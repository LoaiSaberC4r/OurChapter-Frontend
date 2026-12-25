import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  OnDestroy,
  signal,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { SessionCoordinator } from '@core/auth/session';
import { applyFieldErrors, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { AccountDomain } from '@domains/account/index';
import { Field } from '@shared/forms/fields';
import { Button } from '@shared/ui/buttons';
import { NoticeView } from '@shared/ui/feedback';
import {
  emailValidator,
  matchControlValidator,
  normalizeCode,
  passwordLengthValidator,
} from '@shared/utils/validators';
import { authApiMessage, focusFirstInvalid, requiredFieldError } from './auth-helpers';

@Component({
  selector: 'oc-reset-page',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, Field, Button, NoticeView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="auth-card oc-stack oc-panel" aria-labelledby="reset-heading">
      <div class="oc-stack heading-group">
        <h1 id="reset-heading">{{ 'auth.resetTitle' | t }}</h1>
        <p class="lead">{{ 'auth.resetSubtitle' | t }}</p>
      </div>

      @if (infoMessage()) {
        <oc-notice tone="info">{{ infoMessage() }}</oc-notice>
      }

      @if (errorMessage()) {
        <oc-notice tone="danger">{{ errorMessage() }}</oc-notice>
      }

      @if (step() === 'request') {
        <form class="oc-stack" [formGroup]="requestForm" (ngSubmit)="requestCode()" novalidate>
          <oc-field
            id="reset-request-email"
            type="email"
            autocomplete="email"
            testId="reset-request-email"
            [label]="'auth.emailLabel' | t"
            [hint]="'auth.emailPlaceholder' | t"
            [control]="requestForm.controls.email"
            [required]="true"
            [maxLength]="256"
            [error]="requestEmailError()"
          />

          <div class="oc-stack actions">
            <button
              ocButton
              kind="submit"
              data-testid="reset-request-submit"
              [loading]="submitting()"
            >
              {{ 'auth.resetSendCode' | t }}
            </button>
            <button
              ocButton
              variant="ghost"
              data-testid="reset-have-code"
              (click)="openConfirmStep()"
            >
              {{ 'auth.resetAlreadyHaveCode' | t }}
            </button>
          </div>
        </form>
      } @else {
        <form class="oc-stack" [formGroup]="confirmForm" (ngSubmit)="confirmReset()" novalidate>
          <oc-field
            id="reset-confirm-email"
            type="email"
            autocomplete="email"
            testId="reset-confirm-email"
            [label]="'auth.emailLabel' | t"
            [hint]="'auth.emailPlaceholder' | t"
            [control]="confirmForm.controls.email"
            [required]="true"
            [maxLength]="256"
            [error]="confirmEmailError()"
          />

          <oc-field
            id="reset-code"
            type="text"
            dir="ltr"
            inputMode="numeric"
            autocomplete="one-time-code"
            testId="reset-code"
            [label]="'auth.resetCodeLabel' | t"
            [control]="confirmForm.controls.code"
            [required]="true"
            [maxLength]="32"
            [error]="codeError()"
          />

          <oc-field
            id="reset-new-password"
            type="password"
            autocomplete="new-password"
            testId="reset-new-password"
            [label]="'auth.resetNewPasswordLabel' | t"
            [help]="'auth.passwordHelp' | t"
            [revealLabel]="'auth.showPassword' | t"
            [control]="confirmForm.controls.newPassword"
            [required]="true"
            [maxLength]="128"
            [error]="newPasswordError()"
          />

          <oc-field
            id="reset-confirm-password"
            type="password"
            autocomplete="new-password"
            testId="reset-confirm-password"
            [label]="'auth.resetConfirmPasswordLabel' | t"
            [revealLabel]="'auth.showPassword' | t"
            [control]="confirmForm.controls.confirmPassword"
            [required]="true"
            [maxLength]="128"
            [error]="confirmPasswordError()"
          />

          <small class="oc-metadata">{{ 'auth.resetTwoFactorNote' | t }}</small>

          <div class="oc-stack actions">
            <button
              ocButton
              kind="submit"
              data-testid="reset-confirm-submit"
              [loading]="submitting()"
            >
              {{ 'auth.resetSubmit' | t }}
            </button>
            <button
              ocButton
              variant="secondary"
              data-testid="reset-resend"
              [loading]="resending()"
              (click)="resendCode()"
            >
              {{ 'auth.resetResendCode' | t }}
            </button>
          </div>
        </form>
      }

      <footer class="auth-links oc-row oc-between">
        <a routerLink="/auth/login">{{ 'auth.verifyBackToLogin' | t }}</a>
        @if (step() === 'confirm') {
          <button type="button" class="oc-btn ghost" (click)="step.set('request')">
            {{ 'auth.resetRequestAnother' | t }}
          </button>
        }
      </footer>
    </section>
  `,
  styles: `
    .auth-card {
      max-inline-size: 30rem;
      margin-inline: auto;
      padding: clamp(1.25rem, 4vw, 2.5rem);
    }
    .heading-group {
      gap: var(--s2);
    }
    .lead {
      color: var(--muted);
    }
    .actions {
      gap: var(--s3);
    }
    .auth-links {
      padding-block-start: var(--s3);
      border-block-start: 1px solid var(--border);
      font-size: 0.9375rem;
    }
  `,
})
export class ResetPage implements OnDestroy {
  private readonly account = inject(AccountDomain);
  private readonly session = inject(SessionCoordinator);
  private readonly i18n = inject(I18n);
  private readonly router = inject(Router);
  private readonly host = inject(ElementRef<HTMLElement>);

  protected readonly step = signal<'request' | 'confirm'>('request');
  protected readonly submitting = signal(false);
  protected readonly resending = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly infoMessage = signal('');

  protected readonly requestForm = new FormGroup({
    email: new FormControl(this.session.pendingEmail(), {
      nonNullable: true,
      validators: [Validators.required, emailValidator()],
    }),
  });

  protected readonly confirmForm = new FormGroup({
    email: new FormControl(this.session.pendingEmail(), {
      nonNullable: true,
      validators: [Validators.required, emailValidator()],
    }),
    code: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    newPassword: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, passwordLengthValidator()],
    }),
    confirmPassword: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, matchControlValidator('newPassword')],
    }),
  });

  constructor() {
    this.confirmForm.controls.newPassword.valueChanges.subscribe(() => {
      if (this.confirmForm.controls.confirmPassword.value) {
        this.confirmForm.controls.confirmPassword.updateValueAndValidity({ emitEvent: false });
      }
    });
  }

  protected requestEmailError() {
    return requiredFieldError(
      this.requestForm.controls.email,
      'auth.validationEmailRequired',
      this.i18n,
    );
  }

  protected confirmEmailError() {
    return requiredFieldError(
      this.confirmForm.controls.email,
      'auth.validationEmailRequired',
      this.i18n,
    );
  }

  protected codeError() {
    return requiredFieldError(
      this.confirmForm.controls.code,
      'auth.validationCodeRequired',
      this.i18n,
    );
  }

  protected newPasswordError() {
    return requiredFieldError(
      this.confirmForm.controls.newPassword,
      'auth.validationPasswordRequired',
      this.i18n,
    );
  }

  protected confirmPasswordError() {
    return requiredFieldError(
      this.confirmForm.controls.confirmPassword,
      'auth.validationPasswordRequired',
      this.i18n,
    );
  }

  protected openConfirmStep() {
    this.errorMessage.set('');
    const email = this.requestForm.controls.email.value.trim();
    if (email) this.confirmForm.controls.email.setValue(email);
    this.step.set('confirm');
  }

  protected async requestCode() {
    if (this.submitting()) return;
    this.errorMessage.set('');
    this.infoMessage.set('');
    if (this.requestForm.invalid) {
      this.requestForm.markAllAsTouched();
      focusFirstInvalid(this.host.nativeElement);
      return;
    }
    this.submitting.set(true);
    const email = this.requestForm.controls.email.value.trim();
    try {
      await this.account.requestPasswordReset(email);
      this.confirmForm.controls.email.setValue(email);
      this.infoMessage.set(this.i18n.t('auth.resetSentNotice'));
      this.step.set('confirm');
    } catch (error) {
      const mapped = mapApiError(error);
      this.errorMessage.set(authApiMessage(mapped, 'errors.failed', this.i18n));
    } finally {
      this.submitting.set(false);
    }
  }

  protected async resendCode() {
    if (this.resending()) return;
    this.errorMessage.set('');
    this.infoMessage.set('');
    this.confirmForm.controls.email.markAsTouched();
    if (this.confirmForm.controls.email.invalid) {
      focusFirstInvalid(this.host.nativeElement);
      return;
    }
    this.resending.set(true);
    try {
      await this.account.requestPasswordReset(this.confirmForm.controls.email.value.trim());
      this.infoMessage.set(this.i18n.t('auth.resetSentNotice'));
    } catch (error) {
      const mapped = mapApiError(error);
      this.errorMessage.set(authApiMessage(mapped, 'errors.failed', this.i18n));
    } finally {
      this.resending.set(false);
    }
  }

  protected async confirmReset() {
    if (this.submitting()) return;
    this.errorMessage.set('');
    const code = normalizeCode(this.confirmForm.controls.code.value);
    if (code !== this.confirmForm.controls.code.value) {
      this.confirmForm.controls.code.setValue(code);
    }
    this.confirmForm.controls.confirmPassword.updateValueAndValidity();
    if (this.confirmForm.invalid) {
      this.confirmForm.markAllAsTouched();
      focusFirstInvalid(this.host.nativeElement);
      return;
    }
    this.submitting.set(true);
    const email = this.confirmForm.controls.email.value.trim();
    const newPassword = this.confirmForm.controls.newPassword.value;
    try {
      await this.account.confirmPasswordReset({ email, code, newPassword });
      this.clearSecrets();
      this.session.setPendingEmail(email);
      this.session.setBanner('password-reset');
      await this.router.navigate(['/auth/login']);
    } catch (error) {
      const mapped = mapApiError(error);
      const summary = applyFieldErrors(this.confirmForm, mapped);
      this.errorMessage.set(
        mapped.kind === 'unauthenticated' || mapped.kind === 'throttled'
          ? authApiMessage(mapped, 'auth.resetDenied', this.i18n)
          : (summary[0] ?? authApiMessage(mapped, 'auth.resetDenied', this.i18n)),
      );
      focusFirstInvalid(this.host.nativeElement);
    } finally {
      this.submitting.set(false);
    }
  }

  private clearSecrets() {
    this.confirmForm.controls.code.setValue('');
    this.confirmForm.controls.newPassword.setValue('');
    this.confirmForm.controls.confirmPassword.setValue('');
  }

  ngOnDestroy() {
    this.clearSecrets();
  }
}
