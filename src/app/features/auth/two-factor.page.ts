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
import { Router } from '@angular/router';
import { NavigationResolver } from '@core/auth/navigation-resolver';
import { SessionCoordinator } from '@core/auth/session';
import { applyFieldErrors, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { Field, type Option } from '@shared/forms/fields';
import { MotionPreferencesService } from '@shared/motion/motion';
import { LivingText } from '@shared/typography/living-text';
import { Button } from '@shared/ui/buttons';
import { NoticeView, ToastService } from '@shared/ui/feedback';
import { Segments } from '@shared/ui/selection';
import { defaultDeviceLabel, emailValidator, normalizeCode } from '@shared/utils/validators';
import { AuthBookStateService } from './auth-book.state';
import { authApiMessage, focusFirstInvalid, requiredFieldError } from './auth-helpers';

@Component({
  selector: 'oc-two-factor-page',
  imports: [ReactiveFormsModule, TranslatePipe, Field, LivingText, Button, NoticeView, Segments],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="oc-book-form-page" aria-labelledby="twofa-heading">
      <div class="oc-book-page-header">
        <span class="oc-book-chapter-kicker">{{ 'auth.chapterTwoFactorBadge' | t }}</span>
        <h1 id="twofa-heading">
          <oc-living-text
            tag="span"
            variant="inherit"
            reveal="curtain"
            [delayMs]="100"
            [durationMs]="1350"
            [text]="'auth.twoFactorTitle' | t"
          />
        </h1>
        <p class="oc-book-lead">
          <oc-living-text
            tag="span"
            variant="inherit"
            reveal="ink"
            [delayMs]="340"
            [durationMs]="1750"
            [text]="'auth.twoFactorSubtitle' | t"
          />
        </p>
      </div>

      @if (hasInvite()) {
        <oc-notice tone="info">{{ 'auth.loginInviteContext' | t }}</oc-notice>
      }

      @if (challenged()) {
        <oc-notice tone="info">{{ 'auth.twoFactorChallengeNotice' | t }}</oc-notice>
      }

      @if (handoffEmail()) {
        <div class="account-pill oc-row">
          <small class="oc-meta">{{ 'auth.emailLabel' | t }}:</small>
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
    .account-pill {
      padding: var(--s2) var(--s3);
      background: var(--surface-alt);
      border: 1px solid var(--border);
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
export class TwoFactorPage implements OnInit, OnDestroy {
  private readonly session = inject(SessionCoordinator);
  private readonly resolver = inject(NavigationResolver);
  private readonly book = inject(AuthBookStateService);
  private readonly motion = inject(MotionPreferencesService);
  private readonly toasts = inject(ToastService);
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

  ngOnInit() {
    this.book.enterChapter('twofa');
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
    const preferAdmin = handoff?.preferAdmin ?? false;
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
          const msg = this.i18n.t('errors.offline');
          this.errorMessage.set(msg);
          this.toasts.error(msg, { key: 'auth-twofa-error' });
        } else {
          await this.router.navigate(['/unavailable']);
        }
        return;
      }
      const destination = await this.resolver.resolvePostAuthDestination({
        returnUrl,
        preferAdmin,
      });
      if (this.destroyed) return;
      const isAdminRoute = destination.startsWith('/admin');
      this.book.triggerAction('guardian-unlocked', !isAdminRoute);
      if (isAdminRoute) {
        this.book.beginWorldTransition('admin');
        this.toasts.success(this.i18n.t('auth.toastAdminSignedIn'), { key: 'auth-twofa-ok' });
      } else {
        this.book.beginWorldTransition('member');
        this.toasts.success(this.i18n.t('auth.toastTwoFactorUnlocked'), { key: 'auth-twofa-ok' });
        if (!this.motion.reduced()) {
          await new Promise((resolve) => setTimeout(resolve, 280));
        }
      }
      if (this.destroyed) return;
      await this.router.navigateByUrl(destination, {
        replaceUrl: destination.startsWith('/qr/'),
      });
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
      const message =
        mapped.kind === 'unauthenticated' || mapped.kind === 'throttled'
          ? authApiMessage(mapped, deniedKey, this.i18n)
          : (summary[0] ?? authApiMessage(mapped, deniedKey, this.i18n));
      this.errorMessage.set(message);
      this.toasts.error(message, { key: 'auth-twofa-error' });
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
    this.book.resetWorldTransition();
    this.clearSensitive();
  }
}
