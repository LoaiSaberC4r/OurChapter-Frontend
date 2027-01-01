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
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { SessionCoordinator } from '@core/auth/session';
import { applyFieldErrors, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { AccountDomain } from '@domains/account/index';
import { Field } from '@shared/forms/fields';
import { MotionPreferencesService } from '@shared/motion/motion';
import { LivingText } from '@shared/typography/living-text';
import { Button } from '@shared/ui/buttons';
import { NoticeView, ToastService } from '@shared/ui/feedback';
import { emailValidator, normalizeCode } from '@shared/utils/validators';
import { AuthBookStateService } from './auth-book.state';
import { authApiMessage, focusFirstInvalid, requiredFieldError } from './auth-helpers';

@Component({
  selector: 'oc-verify-page',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, Field, LivingText, Button, NoticeView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="oc-book-form-page" aria-labelledby="verify-heading">
      <div class="oc-book-page-header">
        <span class="oc-book-chapter-kicker">{{ 'auth.chapterVerifyBadge' | t }}</span>
        <h1 id="verify-heading">
          <oc-living-text
            tag="span"
            variant="inherit"
            reveal="curtain"
            [delayMs]="100"
            [durationMs]="1350"
            [text]="'auth.verifyTitle' | t"
          />
        </h1>
        <p class="oc-book-lead">
          <oc-living-text
            tag="span"
            variant="inherit"
            reveal="ink"
            [delayMs]="340"
            [durationMs]="1750"
            [text]="'auth.verifySubtitle' | t"
          />
        </p>
      </div>

      @if (infoMessage()) {
        <oc-notice tone="info">{{ infoMessage() }}</oc-notice>
      }

      @if (errorMessage()) {
        <oc-notice tone="danger">{{ errorMessage() }}</oc-notice>
      }

      <form class="oc-stack" [formGroup]="form" (ngSubmit)="confirm()" novalidate>
        <oc-field
          id="verify-email"
          type="email"
          autocomplete="email"
          testId="verify-email"
          [label]="'auth.emailLabel' | t"
          [hint]="'auth.emailPlaceholder' | t"
          [control]="form.controls.email"
          [required]="true"
          [maxLength]="256"
          [error]="emailError()"
        />

        <oc-field
          id="verify-code"
          type="text"
          dir="ltr"
          inputMode="numeric"
          autocomplete="one-time-code"
          testId="verify-code"
          [label]="'auth.verifyCodeLabel' | t"
          [help]="'auth.verifyCodeHelp' | t"
          [control]="form.controls.code"
          [required]="true"
          [maxLength]="32"
          [error]="codeError()"
        />

        <div class="oc-stack actions">
          <button ocButton kind="submit" data-testid="verify-submit" [loading]="submitting()">
            {{ 'auth.verifySubmit' | t }}
          </button>
          <button
            ocButton
            variant="secondary"
            data-testid="verify-resend"
            [loading]="resending()"
            (click)="resend()"
          >
            {{ (resending() ? 'auth.verifyResending' : 'auth.verifyResend') | t }}
          </button>
        </div>
      </form>

      <footer class="oc-book-links">
        <div class="oc-row oc-between">
          <a routerLink="/auth/login">{{ 'auth.verifyBackToLogin' | t }}</a>
          <a routerLink="/auth/register">{{ 'auth.createAccount' | t }}</a>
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
export class VerifyPage implements OnInit, OnDestroy {
  private readonly account = inject(AccountDomain);
  private readonly session = inject(SessionCoordinator);
  private readonly book = inject(AuthBookStateService);
  private readonly motion = inject(MotionPreferencesService);
  private readonly toasts = inject(ToastService);
  private readonly i18n = inject(I18n);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly host = inject(ElementRef<HTMLElement>);

  protected readonly submitting = signal(false);
  protected readonly resending = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly infoMessage = signal(
    this.route.snapshot.queryParamMap.get('sent') === '1'
      ? this.i18n.t('auth.verifySentNotice')
      : '',
  );
  private destroyed = false;

  protected readonly form = new FormGroup({
    email: new FormControl(this.session.pendingEmail(), {
      nonNullable: true,
      validators: [Validators.required, emailValidator()],
    }),
    code: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  ngOnInit() {
    this.book.enterChapter('verify');
  }

  protected emailError() {
    return requiredFieldError(this.form.controls.email, 'auth.validationEmailRequired', this.i18n);
  }

  protected codeError() {
    return requiredFieldError(this.form.controls.code, 'auth.validationCodeRequired', this.i18n);
  }

  protected async confirm() {
    if (this.submitting()) return;
    this.errorMessage.set('');
    const normalized = normalizeCode(this.form.controls.code.value);
    if (normalized !== this.form.controls.code.value) {
      this.form.controls.code.setValue(normalized);
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      focusFirstInvalid(this.host.nativeElement);
      return;
    }
    this.submitting.set(true);
    const email = this.form.controls.email.value.trim();
    const code = normalized;
    try {
      await this.account.confirmVerification({ email, code });
      this.form.controls.code.setValue('');
      this.session.setPendingEmail(email);
      this.session.setBanner('verified');
      if (this.destroyed) return;
      this.book.triggerAction('email-sealed', true);
      this.toasts.success(this.i18n.t('auth.toastEmailSealed'), { key: 'auth-verify-ok' });
      if (!this.motion.reduced()) {
        await new Promise((resolve) => setTimeout(resolve, 360));
      }
      if (this.destroyed) return;
      await this.router.navigate(['/auth/login']);
    } catch (error) {
      if (this.destroyed) return;
      const mapped = mapApiError(error);
      const summary = applyFieldErrors(this.form, mapped);
      const message =
        mapped.kind === 'unauthenticated' || mapped.kind === 'throttled'
          ? authApiMessage(mapped, 'auth.verifyDenied', this.i18n)
          : (summary[0] ?? authApiMessage(mapped, 'auth.verifyDenied', this.i18n));
      this.errorMessage.set(message);
      this.toasts.error(message, { key: 'auth-verify-error' });
      focusFirstInvalid(this.host.nativeElement);
    } finally {
      this.submitting.set(false);
    }
  }

  protected async resend() {
    if (this.resending()) return;
    this.errorMessage.set('');
    this.infoMessage.set('');
    this.form.controls.email.markAsTouched();
    if (this.form.controls.email.invalid) {
      focusFirstInvalid(this.host.nativeElement);
      return;
    }
    this.resending.set(true);
    try {
      const email = this.form.controls.email.value.trim();
      await this.account.requestVerification(email);
      if (this.destroyed) return;
      this.session.setPendingEmail(email);
      const notice = this.i18n.t('auth.verifyResentNotice');
      this.infoMessage.set(notice);
      this.toasts.info(notice, { key: 'auth-verify-resent' });
    } catch (error) {
      if (this.destroyed) return;
      const mapped = mapApiError(error);
      const message = authApiMessage(mapped, 'errors.failed', this.i18n);
      this.errorMessage.set(message);
      this.toasts.error(message, { key: 'auth-verify-error' });
    } finally {
      this.resending.set(false);
    }
  }

  ngOnDestroy() {
    this.destroyed = true;
    this.form.controls.code.setValue('');
  }
}
