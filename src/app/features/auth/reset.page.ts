import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { SessionCoordinator } from '@core/auth/session';
import { applyFieldErrors, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { AccountDomain } from '@domains/account/index';
import { Field } from '@shared/forms/fields';
import { MotionPreferencesService } from '@shared/motion/motion';
import { LivingText } from '@shared/typography/living-text';
import { Button } from '@shared/ui/buttons';
import { NoticeView, ToastService } from '@shared/ui/feedback';
import {
  emailValidator,
  matchControlValidator,
  normalizeCode,
  passwordLengthValidator,
} from '@shared/utils/validators';
import { AuthBookStateService } from './auth-book.state';
import { authApiMessage, focusFirstInvalid, requiredFieldError } from './auth-helpers';

@Component({
  selector: 'oc-reset-page',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, Field, LivingText, Button, NoticeView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="oc-book-form-page" aria-labelledby="reset-heading">
      <div class="oc-book-page-header">
        <span class="oc-book-chapter-kicker">
          {{ (step() === 'request' ? 'auth.chapterForgotBadge' : 'auth.chapterResetBadge') | t }}
        </span>
        <h1 id="reset-heading">
          <oc-living-text
            tag="span"
            variant="inherit"
            reveal="curtain"
            [delayMs]="100"
            [durationMs]="1350"
            [text]="(step() === 'request' ? 'auth.resetStepRequest' : 'auth.resetStepConfirm') | t"
          />
        </h1>
        <p class="oc-book-lead">
          <oc-living-text
            tag="span"
            variant="inherit"
            reveal="ink"
            [delayMs]="340"
            [durationMs]="1750"
            [text]="'auth.resetSubtitle' | t"
          />
        </p>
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
              variant="secondary"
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

          <small class="oc-meta">{{ 'auth.resetTwoFactorNote' | t }}</small>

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

      <footer class="oc-book-links">
        <div class="oc-row oc-between">
          <a routerLink="/auth/login">{{ 'auth.verifyBackToLogin' | t }}</a>
          @if (step() === 'confirm') {
            <button type="button" class="oc-btn ghost" (click)="returnToRequestStep()">
              {{ 'auth.resetRequestAnother' | t }}
            </button>
          }
        </div>
      </footer>
    </section>
  `,
  styles: `
    .actions {
      gap: var(--s3);
    }
  `,
})
export class ResetPage implements OnInit, OnDestroy {
  private readonly account = inject(AccountDomain);
  private readonly session = inject(SessionCoordinator);
  private readonly book = inject(AuthBookStateService);
  private readonly motion = inject(MotionPreferencesService);
  private readonly toasts = inject(ToastService);
  private readonly i18n = inject(I18n);
  private readonly router = inject(Router);
  private readonly host = inject(ElementRef<HTMLElement>);

  protected readonly step = signal<'request' | 'confirm'>('request');
  protected readonly submitting = signal(false);
  protected readonly resending = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly infoMessage = signal('');
  private destroyed = false;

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

  ngOnInit() {
    this.book.enterChapter('forgot');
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
    this.book.enterChapter('reset', true);
  }

  protected returnToRequestStep() {
    this.errorMessage.set('');
    this.step.set('request');
    this.book.enterChapter('forgot', true);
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
      if (this.destroyed) return;
      this.confirmForm.controls.email.setValue(email);
      this.book.triggerAction('envelope-opened', false);
      const notice = this.i18n.t('auth.resetSentNotice');
      this.infoMessage.set(notice);
      this.toasts.info(this.i18n.t('auth.toastEnvelopeSent'), { key: 'auth-reset-sent' });
      if (!this.motion.reduced()) {
        await new Promise((resolve) => setTimeout(resolve, 420));
      }
      if (this.destroyed) return;
      this.step.set('confirm');
      this.book.enterChapter('reset', true);
    } catch (error) {
      if (this.destroyed) return;
      const mapped = mapApiError(error);
      const message = authApiMessage(mapped, 'errors.failed', this.i18n);
      this.errorMessage.set(message);
      this.toasts.error(message, { key: 'auth-reset-error' });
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
      if (this.destroyed) return;
      const notice = this.i18n.t('auth.resetSentNotice');
      this.infoMessage.set(notice);
      this.toasts.info(this.i18n.t('auth.toastEnvelopeSent'), { key: 'auth-reset-sent' });
    } catch (error) {
      if (this.destroyed) return;
      const mapped = mapApiError(error);
      const message = authApiMessage(mapped, 'errors.failed', this.i18n);
      this.errorMessage.set(message);
      this.toasts.error(message, { key: 'auth-reset-error' });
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
      if (this.destroyed) return;
      this.book.triggerAction('key-unlocked', true);
      this.toasts.success(this.i18n.t('auth.toastResetUnlocked'), { key: 'auth-reset-ok' });
      if (!this.motion.reduced()) {
        await new Promise((resolve) => setTimeout(resolve, 360));
      }
      if (this.destroyed) return;
      await this.router.navigate(['/auth/login']);
    } catch (error) {
      if (this.destroyed) return;
      const mapped = mapApiError(error);
      const summary = applyFieldErrors(this.confirmForm, mapped);
      const message =
        mapped.kind === 'unauthenticated' || mapped.kind === 'throttled'
          ? authApiMessage(mapped, 'auth.resetDenied', this.i18n)
          : (summary[0] ?? authApiMessage(mapped, 'auth.resetDenied', this.i18n));
      this.errorMessage.set(message);
      this.toasts.error(message, { key: 'auth-reset-error' });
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
    this.destroyed = true;
    this.clearSecrets();
  }
}
