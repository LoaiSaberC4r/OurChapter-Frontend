import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  OnDestroy,
  signal,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { SessionCoordinator } from '@core/auth/session';
import { applyFieldErrors, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { AccountDomain } from '@domains/account/index';
import { Field } from '@shared/forms/fields';
import { Button } from '@shared/ui/buttons';
import { NoticeView } from '@shared/ui/feedback';
import { emailValidator, normalizeCode } from '@shared/utils/validators';
import { authApiMessage, focusFirstInvalid, requiredFieldError } from './auth-helpers';

@Component({
  selector: 'oc-verify-page',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, Field, Button, NoticeView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="auth-card oc-stack oc-panel" aria-labelledby="verify-heading">
      <div class="oc-stack heading-group">
        <h1 id="verify-heading">{{ 'auth.verifyTitle' | t }}</h1>
        <p class="lead">{{ 'auth.verifySubtitle' | t }}</p>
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

      <footer class="auth-links oc-row oc-between">
        <a routerLink="/auth/login">{{ 'auth.verifyBackToLogin' | t }}</a>
        <a routerLink="/auth/register">{{ 'auth.createAccount' | t }}</a>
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
export class VerifyPage implements OnDestroy {
  private readonly account = inject(AccountDomain);
  private readonly session = inject(SessionCoordinator);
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
      await this.router.navigate(['/auth/login']);
    } catch (error) {
      const mapped = mapApiError(error);
      const summary = applyFieldErrors(this.form, mapped);
      this.errorMessage.set(
        mapped.kind === 'unauthenticated' || mapped.kind === 'throttled'
          ? authApiMessage(mapped, 'auth.verifyDenied', this.i18n)
          : (summary[0] ?? authApiMessage(mapped, 'auth.verifyDenied', this.i18n)),
      );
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
      this.session.setPendingEmail(email);
      this.infoMessage.set(this.i18n.t('auth.verifyResentNotice'));
    } catch (error) {
      const mapped = mapApiError(error);
      this.errorMessage.set(authApiMessage(mapped, 'errors.failed', this.i18n));
    } finally {
      this.resending.set(false);
    }
  }

  ngOnDestroy() {
    this.form.controls.code.setValue('');
  }
}
