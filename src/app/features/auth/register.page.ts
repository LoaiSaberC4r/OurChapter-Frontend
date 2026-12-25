import {
  ChangeDetectionStrategy,
  Component,
  computed,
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
import { Field, type Option } from '@shared/forms/fields';
import { Button } from '@shared/ui/buttons';
import { NoticeView } from '@shared/ui/feedback';
import {
  emailValidator,
  matchControlValidator,
  passwordLengthValidator,
} from '@shared/utils/validators';
import { authApiMessage, focusFirstInvalid, requiredFieldError } from './auth-helpers';

@Component({
  selector: 'oc-register-page',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, Field, Button, NoticeView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="auth-card oc-stack oc-panel" aria-labelledby="register-heading">
      <div class="oc-stack heading-group">
        <h1 id="register-heading">{{ 'auth.registerTitle' | t }}</h1>
        <p class="lead">{{ 'auth.registerSubtitle' | t }}</p>
      </div>

      @if (hasInvite()) {
        <oc-notice tone="info">{{ 'auth.registerInviteContext' | t }}</oc-notice>
      }

      @if (errorMessage()) {
        <oc-notice tone="danger">{{ errorMessage() }}</oc-notice>
      }

      <form class="oc-stack" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <oc-field
          id="register-email"
          type="email"
          autocomplete="email"
          testId="register-email"
          [label]="'auth.emailLabel' | t"
          [hint]="'auth.emailPlaceholder' | t"
          [control]="form.controls.email"
          [required]="true"
          [maxLength]="256"
          [error]="emailError()"
        />

        <oc-field
          id="register-password"
          type="password"
          autocomplete="new-password"
          testId="register-password"
          [label]="'auth.passwordLabel' | t"
          [help]="'auth.passwordHelp' | t"
          [revealLabel]="'auth.showPassword' | t"
          [control]="form.controls.password"
          [required]="true"
          [maxLength]="128"
          [error]="passwordError()"
        />

        <oc-field
          id="register-confirm"
          type="password"
          autocomplete="new-password"
          testId="register-confirm"
          [label]="'auth.confirmPasswordLabel' | t"
          [revealLabel]="'auth.showPassword' | t"
          [control]="form.controls.confirmPassword"
          [required]="true"
          [maxLength]="128"
          [error]="confirmError()"
        />

        <oc-field
          id="register-language"
          type="select"
          testId="register-language"
          [label]="'auth.languageLabel' | t"
          [control]="form.controls.language"
          [options]="languageOptions()"
        />

        <button ocButton kind="submit" data-testid="register-submit" [loading]="submitting()">
          {{ (submitting() ? 'auth.registerSubmitting' : 'auth.registerSubmit') | t }}
        </button>
      </form>

      <footer class="auth-links oc-row oc-between">
        <span>{{ 'auth.registerHaveAccount' | t }}</span>
        <a routerLink="/auth/login">{{ 'auth.signIn' | t }}</a>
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
    .auth-links {
      padding-block-start: var(--s3);
      border-block-start: 1px solid var(--border);
      font-size: 0.9375rem;
    }
  `,
})
export class RegisterPage implements OnDestroy {
  private readonly account = inject(AccountDomain);
  private readonly session = inject(SessionCoordinator);
  private readonly i18n = inject(I18n);
  private readonly router = inject(Router);
  private readonly host = inject(ElementRef<HTMLElement>);

  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly hasInvite = computed(() => !!this.session.pendingInvite());

  protected readonly form = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, emailValidator()],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, passwordLengthValidator()],
    }),
    confirmPassword: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, matchControlValidator('password')],
    }),
    language: new FormControl<'en' | 'ar'>(this.i18n.locale(), { nonNullable: true }),
  });

  protected readonly languageOptions = computed<readonly Option[]>(() => [
    { value: 'en', label: this.i18n.t('auth.languageEn') },
    { value: 'ar', label: this.i18n.t('auth.languageAr') },
  ]);

  constructor() {
    this.form.controls.password.valueChanges.subscribe(() => {
      if (this.form.controls.confirmPassword.value) {
        this.form.controls.confirmPassword.updateValueAndValidity({ emitEvent: false });
      }
    });
  }

  protected emailError() {
    return requiredFieldError(this.form.controls.email, 'auth.validationEmailRequired', this.i18n);
  }

  protected passwordError() {
    return requiredFieldError(
      this.form.controls.password,
      'auth.validationPasswordRequired',
      this.i18n,
    );
  }

  protected confirmError() {
    return requiredFieldError(
      this.form.controls.confirmPassword,
      'auth.validationPasswordRequired',
      this.i18n,
    );
  }

  protected async submit() {
    if (this.submitting()) return;
    this.errorMessage.set('');
    this.form.controls.confirmPassword.updateValueAndValidity();
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      focusFirstInvalid(this.host.nativeElement);
      return;
    }
    this.submitting.set(true);
    const email = this.form.controls.email.value.trim();
    const password = this.form.controls.password.value;
    const language = this.form.controls.language.value;
    try {
      await this.account.register({ email, password, language });
      this.clearSecrets();
      this.session.setPendingEmail(email);
      await this.router.navigate(['/auth/verify'], { queryParams: { sent: '1' } });
    } catch (error) {
      const mapped = mapApiError(error);
      const summary = applyFieldErrors(this.form, mapped);
      this.errorMessage.set(
        mapped.kind === 'throttled'
          ? authApiMessage(mapped, 'errors.failed', this.i18n)
          : (summary[0] ?? authApiMessage(mapped, 'errors.failed', this.i18n)),
      );
      focusFirstInvalid(this.host.nativeElement);
    } finally {
      this.submitting.set(false);
    }
  }

  private clearSecrets() {
    this.form.controls.password.setValue('');
    this.form.controls.confirmPassword.setValue('');
  }

  ngOnDestroy() {
    this.clearSecrets();
  }
}
