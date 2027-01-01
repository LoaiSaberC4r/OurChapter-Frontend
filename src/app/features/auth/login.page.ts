import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { safeReturn } from '@core/auth/guards';
import { NavigationResolver } from '@core/auth/navigation-resolver';
import { SessionCoordinator } from '@core/auth/session';
import { applyFieldErrors, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { Choice, Field } from '@shared/forms/fields';
import { MotionPreferencesService } from '@shared/motion/motion';
import { LivingText } from '@shared/typography/living-text';
import { Button } from '@shared/ui/buttons';
import { NoticeView, ToastService } from '@shared/ui/feedback';
import { defaultDeviceLabel, emailValidator, trimmedTextValidator } from '@shared/utils/validators';
import { AuthBookStateService } from './auth-book.state';
import {
  authApiMessage,
  bannerMessageKey,
  focusFirstInvalid,
  requiredFieldError,
} from './auth-helpers';

@Component({
  selector: 'oc-login-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    TranslatePipe,
    Field,
    Choice,
    LivingText,
    Button,
    NoticeView,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="oc-book-form-page" aria-labelledby="login-heading">
      <div class="oc-book-page-header">
        <span class="oc-book-chapter-kicker">{{ 'auth.chapterLoginBadge' | t }}</span>
        <h1 id="login-heading">
          <oc-living-text
            tag="span"
            variant="inherit"
            reveal="curtain"
            [delayMs]="100"
            [durationMs]="1350"
            [text]="'auth.loginWelcomeHeading' | t"
          />
        </h1>
        <p class="oc-book-lead">
          <oc-living-text
            tag="span"
            variant="inherit"
            reveal="ink"
            [delayMs]="340"
            [durationMs]="1750"
            [text]="'auth.loginWelcomeSubtitle' | t"
          />
        </p>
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

        <div class="oc-stack remember-group">
          <oc-choice
            kind="checkbox"
            testId="login-remember"
            [label]="'auth.loginRemember' | t"
            [checked]="form.controls.remember"
          />
          <small class="oc-meta">{{ 'auth.loginRememberHelp' | t }}</small>
        </div>

        <details class="oc-book-details" [open]="advancedOpen()">
          <summary>{{ 'auth.loginAdvancedOptions' | t }}</summary>
          <div class="oc-book-details-body">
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
                testId="login-admin-portal"
                [label]="'auth.loginAdminPortal' | t"
                [checked]="form.controls.preferAdmin"
              />
              <small class="oc-meta">{{ 'auth.loginAdminPortalHelp' | t }}</small>
            </div>
          </div>
        </details>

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

      <footer class="oc-book-links">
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
    .remember-group {
      gap: var(--s1);
    }
    .actions {
      gap: var(--s3);
    }
  `,
})
export class LoginPage implements OnInit, OnDestroy {
  private readonly session = inject(SessionCoordinator);
  private readonly resolver = inject(NavigationResolver);
  private readonly book = inject(AuthBookStateService);
  private readonly motion = inject(MotionPreferencesService);
  private readonly toasts = inject(ToastService);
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
  private readonly initialPreferAdmin =
    this.route.snapshot.queryParamMap.get('portal') === 'admin' ||
    this.returnUrl === '/admin' ||
    this.returnUrl.startsWith('/admin/');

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
    preferAdmin: new FormControl(this.initialPreferAdmin, { nonNullable: true }),
  });

  protected readonly advancedOpen = signal(this.initialPreferAdmin);

  ngOnInit() {
    this.book.enterChapter('login');
  }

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
        preferAdmin: this.form.controls.preferAdmin.value,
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
      if (this.form.controls.device.invalid) this.advancedOpen.set(true);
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
          const msg = this.i18n.t('errors.offline');
          this.errorMessage.set(msg);
          this.toasts.error(msg, { key: 'auth-login-error' });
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
          preferAdmin: this.form.controls.preferAdmin.value,
        });
        this.form.controls.password.setValue('');
        await this.router.navigate(['/auth/2fa']);
        return;
      }
      const summary = applyFieldErrors(this.form, mapped);
      if (this.form.controls.device.invalid) this.advancedOpen.set(true);
      const message =
        mapped.kind === 'unauthenticated' || mapped.kind === 'throttled'
          ? authApiMessage(mapped, 'auth.loginDenied', this.i18n)
          : (summary[0] ?? authApiMessage(mapped, 'auth.loginDenied', this.i18n));
      this.errorMessage.set(message);
      this.toasts.error(message, { key: 'auth-login-error' });
      focusFirstInvalid(this.host.nativeElement);
    } finally {
      this.submitting.set(false);
    }
  }

  private async navigateAfterLogin() {
    const destination = await this.resolver.resolvePostAuthDestination({
      returnUrl: this.returnUrl,
      preferAdmin: this.form.controls.preferAdmin.value,
    });
    if (this.destroyed) return;
    const isAdminRoute = destination.startsWith('/admin');
    if (isAdminRoute) {
      this.book.beginWorldTransition('admin');
      this.toasts.success(this.i18n.t('auth.toastAdminSignedIn'), { key: 'auth-login-ok' });
    } else {
      this.book.beginWorldTransition('member');
      this.toasts.success(this.i18n.t('auth.toastWelcomeBack'), { key: 'auth-login-ok' });
      if (!this.motion.reduced()) {
        await new Promise((resolve) => setTimeout(resolve, 260));
      }
    }
    if (this.destroyed) return;
    await this.router.navigateByUrl(destination, {
      replaceUrl: destination.startsWith('/qr/'),
    });
  }

  ngOnDestroy() {
    this.destroyed = true;
    this.book.resetWorldTransition();
    this.form.controls.password.setValue('');
  }
}
