import { ScanReturn } from '@core/auth/scan-return';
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
import { Router } from '@angular/router';
import { defaultAuthenticatedRoute } from '@core/auth/guards';
import { SessionCoordinator } from '@core/auth/session';
import { applyFieldErrors, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { Field, type Option } from '@shared/forms/fields';
import { Button } from '@shared/ui/buttons';
import { NoticeView } from '@shared/ui/feedback';
import { Segments } from '@shared/ui/selection';
import { defaultDeviceLabel, emailValidator, normalizeCode } from '@shared/utils/validators';
import { authApiMessage, focusFirstInvalid, requiredFieldError } from './auth-helpers';

@Component({
  selector: 'oc-two-factor-page',
  imports: [ReactiveFormsModule, TranslatePipe, Field, Button, NoticeView, Segments],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="auth-card oc-stack oc-panel" aria-labelledby="twofa-heading">
      <div class="oc-stack heading-group">
        <h1 id="twofa-heading">{{ 'auth.twoFactorTitle' | t }}</h1>
        <p class="lead">{{ 'auth.twoFactorSubtitle' | t }}</p>
      </div>

      @if (hasInvite()) {
        <oc-notice tone="info">{{ 'auth.loginInviteContext' | t }}</oc-notice>
      }

      @if (challenged()) {
        <oc-notice tone="info">{{ 'auth.twoFactorChallengeNotice' | t }}</oc-notice>
      }

      @if (handoffEmail()) {
        <div class="account-pill oc-row">
          <small class="oc-metadata">{{ 'auth.emailLabel' | t }}:</small>
          <bdi dir="ltr">{{ handoffEmail() }}</bdi>
        </div>
      } @else {
        <oc-notice tone="info">{{ 'auth.twoFactorMissingCredentials' | t }}</oc-notice>
      }

      @if (errorMessage()) {
        <oc-notice tone="danger">{{ errorMessage() }}</oc-notice>
      }

      <oc-segments
        id="twofa-mode"
        [tabs]="true"
        [label]="'auth.twoFactorModeLabel' | t"
        [options]="modeOptions()"
        [(value)]="mode"
      >
        <form class="oc-stack mode-form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
          @if (!handoffEmail()) {
            <oc-field
              id="twofa-email"
              type="email"
              autocomplete="email"
              testId="twofa-email"
              [label]="'auth.emailLabel' | t"
              [hint]="'auth.emailPlaceholder' | t"
              [control]="form.controls.email"
              [required]="true"
              [maxLength]="256"
              [error]="emailError()"
            />
            <oc-field
              id="twofa-password"
              type="password"
              autocomplete="current-password"
              testId="twofa-password"
              [label]="'auth.passwordLabel' | t"
              [revealLabel]="'auth.showPassword' | t"
              [control]="form.controls.password"
              [required]="true"
              [maxLength]="128"
              [error]="passwordError()"
            />
          }

          <oc-field
            id="twofa-code"
            type="text"
            dir="ltr"
            testId="twofa-code"
            [inputMode]="mode() === 'totp' ? 'numeric' : 'text'"
            [autocomplete]="mode() === 'totp' ? 'one-time-code' : 'off'"
            [label]="
              (mode() === 'totp' ? 'auth.twoFactorTotpLabel' : 'auth.twoFactorRecoveryLabel') | t
            "
            [help]="
              (mode() === 'totp' ? 'auth.twoFactorTotpHelp' : 'auth.twoFactorRecoveryHelp') | t
            "
            [control]="form.controls.code"
            [required]="true"
            [maxLength]="64"
            [error]="codeError()"
          />

          <div class="oc-stack actions">
            <button ocButton kind="submit" data-testid="twofa-submit" [loading]="submitting()">
              {{ 'auth.twoFactorSubmit' | t }}
            </button>
            <button
              ocButton
              variant="secondary"
              data-testid="twofa-back"
              [blocked]="submitting()"
              (click)="goBack()"
            >
              {{ 'auth.twoFactorBack' | t }}
            </button>
          </div>
        </form>
      </oc-segments>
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
    .account-pill {
      padding: var(--s2) var(--s3);
      background: var(--surface-alt);
      border-radius: var(--r8);
    }
    .mode-form {
      padding-block-start: var(--s4);
    }
    .actions {
      gap: var(--s3);
    }
  `,
})
export class TwoFactorPage implements OnDestroy {
  private readonly session = inject(SessionCoordinator);
  private readonly scan = inject(ScanReturn);
  private readonly i18n = inject(I18n);
  private readonly router = inject(Router);
  private readonly host = inject(ElementRef<HTMLElement>);

  protected readonly mode = signal('totp');
  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly handoffEmail = computed(() => this.session.loginHandoff()?.email ?? '');
  protected readonly challenged = computed(() => !!this.session.loginHandoff()?.challenged);
  protected readonly hasInvite = computed(() => !!this.session.pendingInvite());
  private destroyed = false;

  protected readonly modeOptions = computed<readonly Option[]>(() => [
    { value: 'totp', label: this.i18n.t('auth.twoFactorModeTotp') },
    { value: 'recovery', label: this.i18n.t('auth.twoFactorModeRecovery') },
  ]);

  protected readonly form = new FormGroup({
    email: new FormControl(this.session.loginHandoff()?.email ?? '', {
      nonNullable: true,
      validators: [Validators.required, emailValidator()],
    }),
    password: new FormControl(this.session.loginHandoff()?.password ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(128)],
    }),
    code: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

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

  protected codeError() {
    return requiredFieldError(this.form.controls.code, 'auth.validationCodeRequired', this.i18n);
  }

  protected goBack() {
    this.clearSensitive();
    void this.router.navigate(['/auth/login']);
  }

  protected async submit() {
    if (this.submitting()) return;
    this.errorMessage.set('');
    const handoff = this.session.loginHandoff();
    const code = normalizeCode(this.form.controls.code.value);
    if (code !== this.form.controls.code.value) {
      this.form.controls.code.setValue(code);
    }
    if (handoff) {
      this.form.controls.email.setValue(handoff.email);
      this.form.controls.password.setValue(handoff.password);
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      focusFirstInvalid(this.host.nativeElement);
      return;
    }
    this.submitting.set(true);
    const email = this.form.controls.email.value.trim();
    const password = this.form.controls.password.value;
    const remember = handoff?.remember ?? false;
    const device = handoff?.device ?? defaultDeviceLabel();
    const returnUrl = handoff?.returnUrl ?? '/';
    try {
      const ok = await this.session.login({
        email,
        password,
        secondFactor: code,
        remember,
        device,
      });
      this.clearSensitive();
      this.session.clearPendingEmail();
      if (this.destroyed) return;
      if (!ok) {
        const member = this.session.membership();
        if (member.kind === 'offline') {
          this.errorMessage.set(this.i18n.t('errors.offline'));
        } else {
          await this.router.navigate(['/unavailable']);
        }
        return;
      }
      const invite = this.session.pendingInvite();
      if (invite) {
        await this.router.navigate(['/invite']);
        return;
      }
      const membership = this.session.membership();
      const scan = this.scan.take();
      if (scan && (membership.kind === 'active' || membership.kind === 'pending')) {
        await this.router.navigate(['/qr', scan], { replaceUrl: true });
        return;
      }

      if (returnUrl !== '/') {
        const isMember = membership.kind === 'pending' || membership.kind === 'active';
        if (
          (returnUrl === '/onboarding' && membership.kind === 'unpaired') ||
          returnUrl.startsWith('/app/settings/profile') ||
          returnUrl.startsWith('/app/settings/security') ||
          (returnUrl.startsWith('/app/') && isMember)
        ) {
          await this.router.navigateByUrl(returnUrl);
          return;
        }
      }
      await this.router.navigateByUrl(defaultAuthenticatedRoute(membership));
    } catch (error) {
      if (this.destroyed) {
        this.clearSensitive();
        return;
      }
      if (handoff) {
        this.session.setLoginHandoff(handoff);
      }
      const mapped = mapApiError(error);
      const summary = applyFieldErrors(this.form, mapped);
      const deniedKey =
        mapped.code === 'auth.two_factor_required'
          ? 'auth.twoFactorRequired'
          : 'auth.twoFactorDenied';
      this.errorMessage.set(
        mapped.kind === 'unauthenticated' || mapped.kind === 'throttled'
          ? authApiMessage(mapped, deniedKey, this.i18n)
          : (summary[0] ?? authApiMessage(mapped, deniedKey, this.i18n)),
      );
      this.form.controls.code.setValue('');
      focusFirstInvalid(this.host.nativeElement);
    } finally {
      this.submitting.set(false);
    }
  }

  private clearSensitive() {
    this.session.clearLoginHandoff();
    this.form.controls.password.setValue('');
    this.form.controls.code.setValue('');
  }

  ngOnDestroy() {
    this.destroyed = true;
    this.clearSensitive();
  }
}
