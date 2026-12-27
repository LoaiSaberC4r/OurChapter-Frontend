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
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { defaultAuthenticatedRoute, safeReturn } from '@core/auth/guards';
import { SessionCoordinator } from '@core/auth/session';
import { applyFieldErrors, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { Choice, Field } from '@shared/forms/fields';
import { Button } from '@shared/ui/buttons';
import { NoticeView } from '@shared/ui/feedback';
import { defaultDeviceLabel, emailValidator, trimmedTextValidator } from '@shared/utils/validators';
import {
  authApiMessage,
  bannerMessageKey,
  focusFirstInvalid,
  requiredFieldError,
} from './auth-helpers';

@Component({
  selector: 'oc-login-page',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, Field, Choice, Button, NoticeView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="auth-card oc-stack oc-panel" aria-labelledby="login-heading">
      <div class="oc-stack heading-group">
        <h1 id="login-heading">{{ 'auth.loginTitle' | t }}</h1>
        <p class="lead">{{ 'auth.loginSubtitle' | t }}</p>
      </div>

      @if (bannerText()) {
        <oc-notice [tone]="bannerTone()">{{ bannerText() }}</oc-notice>
      }

      @if (hasInvite()) {
        <oc-notice tone="info">{{ 'auth.loginInviteContext' | t }}</oc-notice>
      }

      @if (errorMessage()) {
        <oc-notice tone="danger">{{ errorMessage() }}</oc-notice>
      }

      <form class="oc-stack" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <oc-field
          id="login-email"
          type="email"
          autocomplete="email"
          testId="login-email"
          [label]="'auth.emailLabel' | t"
          [hint]="'auth.emailPlaceholder' | t"
          [control]="form.controls.email"
          [required]="true"
          [maxLength]="256"
          [error]="emailError()"
        />

        <oc-field
          id="login-password"
          type="password"
          autocomplete="current-password"
          testId="login-password"
          [label]="'auth.passwordLabel' | t"
          [revealLabel]="'auth.showPassword' | t"
          [control]="form.controls.password"
          [required]="true"
          [maxLength]="128"
          [error]="passwordError()"
        />

        <oc-field
          id="login-device"
          type="text"
          testId="login-device"
          [label]="'auth.loginDeviceLabel' | t"
          [help]="'auth.loginDeviceHelp' | t"
          [control]="form.controls.device"
          [maxLength]="160"
          [error]="deviceError()"
        />

        <div class="oc-stack remember-group">
          <oc-choice
            kind="checkbox"
            testId="login-remember"
            [label]="'auth.loginRemember' | t"
            [checked]="form.controls.remember"
          />
          <small class="oc-metadata">{{ 'auth.loginRememberHelp' | t }}</small>
        </div>

        <div class="oc-stack actions">
          <button ocButton kind="submit" data-testid="login-submit" [loading]="submitting()">
            {{ (submitting() ? 'auth.loginSubmitting' : 'auth.loginSubmit') | t }}
          </button>
          <button
            ocButton
            variant="secondary"
            data-testid="login-to-2fa"
            [blocked]="submitting()"
            (click)="continueToTwoFactor()"
          >
            {{ 'auth.loginUseTwoFactor' | t }}
          </button>
        </div>
      </form>

      <footer class="auth-links oc-stack">
        <div class="oc-row oc-between">
          <a routerLink="/auth/reset">{{ 'auth.loginForgotPassword' | t }}</a>
          <a routerLink="/auth/verify">{{ 'auth.loginVerifyLink' | t }}</a>
        </div>
        <div class="oc-row oc-between">
          <span>{{ 'auth.loginNeedAccount' | t }}</span>
          <a routerLink="/auth/register">{{ 'auth.createAccount' | t }}</a>
        </div>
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
    .remember-group {
      gap: var(--s1);
    }
    .actions {
      gap: var(--s3);
    }
    .auth-links {
      padding-block-start: var(--s3);
      border-block-start: 1px solid var(--border);
      font-size: 0.9375rem;
      gap: var(--s2);
    }
  `,
})
export class LoginPage implements OnDestroy {
  private readonly session = inject(SessionCoordinator);
  private readonly scan = inject(ScanReturn);
  private readonly i18n = inject(I18n);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly host = inject(ElementRef<HTMLElement>);

  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly hasInvite = computed(() => !!this.session.pendingInvite());
  private destroyed = false;
  private readonly initialBanner = this.resolveInitialBanner();
  protected readonly bannerTone = computed<'info' | 'success' | 'warning'>(() =>
    this.initialBanner === 'session-expired'
      ? 'warning'
      : this.initialBanner === 'signed-out'
        ? 'info'
        : 'success',
  );
  protected readonly bannerText = computed(() =>
    this.initialBanner ? this.i18n.t(bannerMessageKey(this.initialBanner)) : '',
  );

  private readonly returnUrl = safeReturn(this.route.snapshot.queryParamMap.get('returnUrl'));

  protected readonly form = new FormGroup({
    email: new FormControl(this.session.pendingEmail(), {
      nonNullable: true,
      validators: [Validators.required, emailValidator()],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(128)],
    }),
    device: new FormControl(defaultDeviceLabel(), {
      nonNullable: true,
      validators: [trimmedTextValidator(160, false)],
    }),
    remember: new FormControl(false, { nonNullable: true }),
  });

  private resolveInitialBanner() {
    const consumed = this.session.consumeBanner();
    if (consumed) return consumed;
    if (this.route.snapshot.queryParamMap.get('reason') === 'expired') {
      return 'session-expired' as const;
    }
    return null;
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

  protected deviceError() {
    return requiredFieldError(this.form.controls.device, 'errors.invalid', this.i18n);
  }

  protected continueToTwoFactor() {
    this.errorMessage.set('');
    const email = this.form.controls.email.value.trim();
    const password = this.form.controls.password.value;
    if (email && password) {
      this.session.setLoginHandoff({
        email,
        password,
        remember: this.form.controls.remember.value,
        device: this.form.controls.device.value.trim() || defaultDeviceLabel(),
        returnUrl: this.returnUrl,
      });
    } else {
      this.session.clearLoginHandoff();
    }
    this.form.controls.password.setValue('');
    void this.router.navigate(['/auth/2fa']);
  }

  protected async submit() {
    if (this.submitting()) return;
    this.errorMessage.set('');
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      focusFirstInvalid(this.host.nativeElement);
      return;
    }
    this.submitting.set(true);
    const email = this.form.controls.email.value.trim();
    const password = this.form.controls.password.value;
    const device = this.form.controls.device.value.trim() || defaultDeviceLabel();
    const remember = this.form.controls.remember.value;
    try {
      const ok = await this.session.login({ email, password, remember, device });
      this.form.controls.password.setValue('');
      this.session.clearLoginHandoff();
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
      await this.navigateAfterLogin();
    } catch (error) {
      if (this.destroyed) return;
      const mapped = mapApiError(error);
      if (mapped.status === 401 && mapped.code === 'auth.two_factor_required') {
        this.session.setLoginHandoff({
          email,
          password,
          remember,
          device,
          returnUrl: this.returnUrl,
          challenged: true,
        });
        this.form.controls.password.setValue('');
        await this.router.navigate(['/auth/2fa']);
        return;
      }
      const summary = applyFieldErrors(this.form, mapped);
      this.errorMessage.set(
        mapped.kind === 'unauthenticated' || mapped.kind === 'throttled'
          ? authApiMessage(mapped, 'auth.loginDenied', this.i18n)
          : (summary[0] ?? authApiMessage(mapped, 'auth.loginDenied', this.i18n)),
      );
      focusFirstInvalid(this.host.nativeElement);
    } finally {
      this.submitting.set(false);
    }
  }

  private async navigateAfterLogin() {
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

    if (this.returnUrl !== '/') {
      const isMember = membership.kind === 'pending' || membership.kind === 'active';
      if (this.returnUrl === '/onboarding' && membership.kind === 'unpaired') {
        await this.router.navigateByUrl('/onboarding');
        return;
      }
      if (
        this.returnUrl.startsWith('/app/settings/profile') ||
        this.returnUrl.startsWith('/app/settings/security')
      ) {
        await this.router.navigateByUrl(this.returnUrl);
        return;
      }
      if (this.returnUrl.startsWith('/app/') && isMember) {
        await this.router.navigateByUrl(this.returnUrl);
        return;
      }
    }
    await this.router.navigateByUrl(defaultAuthenticatedRoute(membership));
  }

  ngOnDestroy() {
    this.destroyed = true;
    this.form.controls.password.setValue('');
  }
}
