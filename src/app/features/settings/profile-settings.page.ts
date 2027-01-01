import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  OnDestroy,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import type { HasUnsavedChanges } from '@core/auth/guards';
import { SessionCoordinator } from '@core/auth/session';
import { applyFieldErrors, fallbackErrorKey, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { AccountDomain, mergePreferences, type ProfileModel } from '@domains/account/index';
import { Choice, Field, type Option } from '@shared/forms/fields';
import { ScrollAwaken } from '@shared/motion/scroll-awaken';
import { LivingText } from '@shared/typography/living-text';
import { Button } from '@shared/ui/buttons';
import { NoticeView, StateView, ToastService } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';
import { browserTimeZone, supportedTimeZones } from '@shared/utils/timezones';
import { emailValidator, normalizeCode, trimmedTextValidator } from '@shared/utils/validators';
import { CelestialTimepiece } from './celestial-timepiece';
import { ProfileEmblem } from './profile-emblem';
import { SettingsNav } from './settings-nav';

@Component({
  selector: 'oc-profile-settings-page',
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    Field,
    Choice,
    ScrollAwaken,
    LivingText,
    Button,
    NoticeView,
    StateView,
    Modal,
    SettingsNav,
    CelestialTimepiece,
    ProfileEmblem,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="settings-page" data-testid="profile-settings-page">
      <oc-settings-nav [twilight]="true" />

      <header class="sanctuary-header" ocScrollAwaken>
        <oc-profile-emblem kind="observatory" [active]="savingProfile()" />
        <div class="heading-group">
          <oc-living-text
            class="profile-whisper"
            variant="handwritten"
            reveal="ink"
            [delayMs]="80"
            [durationMs]="1650"
            [text]="'settings.profileWhisper' | t"
          />
          <h1>
            <oc-living-text
              tag="span"
              variant="inherit"
              reveal="curtain"
              [delayMs]="220"
              [durationMs]="1350"
              [text]="'settings.profileTitle' | t"
            />
          </h1>
          <p class="lead">
            <oc-living-text
              tag="span"
              variant="inherit"
              reveal="rise"
              [delayMs]="380"
              [durationMs]="1250"
              [text]="'settings.profileSubtitle' | t"
            />
          </p>
        </div>
      </header>

      @if (loading()) {
        <oc-state state="loading" [label]="'common.loading' | t" />
      } @else if (loadError()) {
        <oc-state
          state="error"
          [label]="'errors.failed' | t"
          [actionLabel]="'common.retry' | t"
          (action)="loadProfile()"
        />
      } @else {
        <div class="profile-grid">
          <div class="profile-cards">
            <section
              class="sanctuary-card oc-stack"
              ocScrollAwaken
              aria-labelledby="profile-form-heading"
            >
              <div class="section-head">
                <oc-profile-emblem kind="signature" [active]="savingProfile()" />
                <div class="heading-group">
                  <h2 id="profile-form-heading">
                    <oc-living-text
                      tag="span"
                      variant="inherit"
                      reveal="curtain"
                      [delayMs]="100"
                      [durationMs]="1350"
                      [text]="'settings.profileIdentityTitle' | t"
                    />
                  </h2>
                  <p class="lead">
                    <oc-living-text
                      tag="span"
                      variant="inherit"
                      reveal="ink"
                      [delayMs]="260"
                      [durationMs]="1600"
                      [text]="'settings.profileIdentitySub' | t"
                    />
                  </p>
                </div>
              </div>

              @if (profileMessage()) {
                <oc-notice [tone]="profileTone()">{{ profileMessage() }}</oc-notice>
              }

              @if (hasUnsavedProfileChanges()) {
                <oc-notice tone="warning">{{ 'settings.unsavedNotice' | t }}</oc-notice>
              }

              <div class="readonly-row oc-stack">
                <span class="oc-label">{{ 'settings.currentEmailLabel' | t }}</span>
                <bdi dir="ltr" data-testid="profile-current-email">{{
                  currentProfile()?.email
                }}</bdi>
              </div>

              <form
                class="oc-stack"
                [formGroup]="profileForm"
                (ngSubmit)="saveProfile()"
                novalidate
              >
                <oc-field
                  id="profile-display-name"
                  type="text"
                  testId="profile-display-name"
                  [label]="'settings.displayNameLabel' | t"
                  [help]="'settings.displayNameHelp' | t"
                  [control]="profileForm.controls.displayName"
                  [required]="true"
                  [maxLength]="120"
                  [error]="displayNameError()"
                />

                <oc-field
                  id="profile-language"
                  type="select"
                  testId="profile-language"
                  [label]="'settings.languageLabel' | t"
                  [control]="profileForm.controls.language"
                  [options]="languageOptions()"
                />

                <oc-field
                  id="profile-zone-filter"
                  type="search"
                  testId="profile-zone-filter"
                  [label]="'settings.zoneFilterLabel' | t"
                  [hint]="'settings.zoneFilterPlaceholder' | t"
                  [control]="zoneFilter"
                />

                <oc-field
                  id="profile-zone"
                  type="select"
                  testId="profile-zone"
                  [label]="'settings.zoneLabel' | t"
                  [help]="'settings.zoneHelp' | t"
                  [control]="profileForm.controls.zone"
                  [options]="filteredZoneOptions()"
                />

                <div class="oc-stack switch-group">
                  <oc-choice
                    kind="switch"
                    testId="profile-notify-email"
                    [label]="'settings.notifyEmailLabel' | t"
                    [checked]="profileForm.controls.notifyEmail"
                  />
                  <small class="oc-metadata">{{ 'settings.notifyEmailHelp' | t }}</small>
                </div>

                <div class="oc-row">
                  <button
                    ocButton
                    kind="submit"
                    data-testid="profile-save"
                    [loading]="savingProfile()"
                  >
                    {{ (savingProfile() ? 'settings.savingProfile' : 'settings.saveProfile') | t }}
                  </button>
                </div>
              </form>
            </section>

            <section
              class="sanctuary-card oc-stack"
              ocScrollAwaken
              aria-labelledby="email-change-heading"
            >
              <div class="section-head">
                <oc-profile-emblem
                  kind="mailbox"
                  [active]="requestingEmail() || confirmingEmail()"
                />
                <div class="heading-group">
                  <h2 id="email-change-heading">
                    <oc-living-text
                      tag="span"
                      variant="inherit"
                      reveal="curtain"
                      [delayMs]="100"
                      [durationMs]="1350"
                      [text]="'settings.emailChangeTitle' | t"
                    />
                  </h2>
                  <p class="lead">
                    <oc-living-text
                      tag="span"
                      variant="inherit"
                      reveal="ink"
                      [delayMs]="260"
                      [durationMs]="1600"
                      [text]="'settings.emailChangeSubtitle' | t"
                    />
                  </p>
                </div>
              </div>

              @if (emailNotice()) {
                <oc-notice [tone]="emailTone()">{{ emailNotice() }}</oc-notice>
              }

              <form
                class="oc-stack"
                [formGroup]="emailRequestForm"
                (ngSubmit)="requestEmailChange()"
                novalidate
              >
                <oc-field
                  id="profile-new-email"
                  type="email"
                  autocomplete="email"
                  testId="profile-new-email"
                  [label]="'settings.newEmailLabel' | t"
                  [hint]="'auth.emailPlaceholder' | t"
                  [control]="emailRequestForm.controls.email"
                  [required]="true"
                  [maxLength]="256"
                  [error]="newEmailError()"
                />

                <div class="oc-row">
                  <button
                    ocButton
                    variant="secondary"
                    kind="submit"
                    data-testid="email-request-submit"
                    [loading]="requestingEmail()"
                  >
                    {{ 'settings.requestEmailCode' | t }}
                  </button>
                </div>
              </form>

              @if (emailCodeRequested()) {
                <form
                  class="oc-stack confirm-email-box"
                  [formGroup]="emailConfirmForm"
                  (ngSubmit)="confirmEmailChange()"
                  novalidate
                >
                  <oc-field
                    id="profile-email-code"
                    type="text"
                    dir="ltr"
                    inputMode="numeric"
                    autocomplete="one-time-code"
                    testId="profile-email-code"
                    [label]="'settings.emailCodeLabel' | t"
                    [control]="emailConfirmForm.controls.code"
                    [required]="true"
                    [maxLength]="32"
                    [error]="emailCodeError()"
                  />
                  <small class="oc-metadata">{{ 'settings.emailChangeSessionNote' | t }}</small>
                  <div class="oc-row">
                    <button
                      ocButton
                      kind="submit"
                      data-testid="email-confirm-submit"
                      [loading]="confirmingEmail()"
                    >
                      {{ 'settings.confirmEmailChange' | t }}
                    </button>
                  </div>
                </form>
              }
            </section>
          </div>

          <div class="observatory-col" ocScrollAwaken>
            <oc-celestial-timepiece
              [displayName]="liveDisplayName()"
              [email]="currentProfile()?.email ?? ''"
              [language]="liveLanguage()"
              [zone]="liveZone()"
              [notifyEmail]="liveNotifyEmail()"
              [savedSeq]="savedSeq()"
            />
          </div>
        </div>
      }

      <oc-modal
        #unsavedModal
        [heading]="'settings.unsavedConfirmTitle' | t"
        [closeLabel]="'common.close' | t"
        [cancelLabel]="'settings.unsavedStay' | t"
        [confirmLabel]="'settings.unsavedLeave' | t"
        [danger]="true"
        (confirmed)="resolveLeave(true)"
        (closed)="resolveLeave(false)"
      >
        <p>{{ 'settings.unsavedConfirmBody' | t }}</p>
      </oc-modal>
    </div>
  `,
  styleUrl: './profile-settings.page.scss',
})
export class ProfileSettingsPage implements OnInit, OnDestroy, HasUnsavedChanges {
  private readonly account = inject(AccountDomain);
  private readonly session = inject(SessionCoordinator);
  private readonly i18n = inject(I18n);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly unsavedModal = viewChild.required<Modal>('unsavedModal');

  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly currentProfile = signal<ProfileModel | null>(null);

  protected readonly savingProfile = signal(false);
  protected readonly profileMessage = signal('');
  protected readonly profileTone = signal<'success' | 'danger' | 'info'>('info');
  protected readonly savedSeq = signal(0);

  protected readonly requestingEmail = signal(false);
  protected readonly confirmingEmail = signal(false);
  protected readonly emailCodeRequested = signal(false);
  protected readonly emailNotice = signal('');
  protected readonly emailTone = signal<'info' | 'success' | 'danger'>('info');
  private pendingNewEmail = '';

  protected readonly liveDisplayName = signal('');
  protected readonly liveLanguage = signal<'en' | 'ar'>('ar');
  protected readonly liveZone = signal('UTC');
  protected readonly liveNotifyEmail = signal(false);

  protected readonly zoneFilter = new FormControl('', { nonNullable: true });
  private readonly zoneFilterTerm = signal('');
  private readonly allZones = signal<readonly string[]>(supportedTimeZones([browserTimeZone()]));

  protected readonly profileForm = new FormGroup({
    displayName: new FormControl('', {
      nonNullable: true,
      validators: [trimmedTextValidator(120, true)],
    }),
    language: new FormControl<'en' | 'ar'>('en', { nonNullable: true }),
    zone: new FormControl('UTC', { nonNullable: true, validators: [Validators.required] }),
    notifyEmail: new FormControl(false, { nonNullable: true }),
  });

  protected readonly emailRequestForm = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, emailValidator()],
    }),
  });

  protected readonly emailConfirmForm = new FormGroup({
    code: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  protected readonly languageOptions = computed<readonly Option[]>(() => [
    { value: 'en', label: this.i18n.t('settings.languageEn') },
    { value: 'ar', label: this.i18n.t('settings.languageAr') },
  ]);

  protected readonly filteredZoneOptions = computed<readonly Option[]>(() => {
    const query = this.zoneFilterTerm().trim().toLowerCase();
    const selected = this.liveZone();
    const list = this.allZones().filter(
      (zone) => !query || zone.toLowerCase().includes(query) || zone === selected,
    );
    return list.map((zone) => ({ value: zone, label: zone }));
  });

  private leaveResolver?: (allow: boolean) => void;
  private readonly subs = [
    this.zoneFilter.valueChanges.subscribe((value) => this.zoneFilterTerm.set(value)),
    this.profileForm.controls.displayName.valueChanges.subscribe((v) =>
      this.liveDisplayName.set(v),
    ),
    this.profileForm.controls.language.valueChanges.subscribe((v) => this.liveLanguage.set(v)),
    this.profileForm.controls.zone.valueChanges.subscribe((v) => this.liveZone.set(v)),
    this.profileForm.controls.notifyEmail.valueChanges.subscribe((v) =>
      this.liveNotifyEmail.set(v),
    ),
  ];

  async ngOnInit() {
    await this.loadProfile();
  }

  protected async loadProfile() {
    this.loading.set(true);
    this.loadError.set(false);
    try {
      const profile = await this.account.getProfile();
      this.currentProfile.set(profile);
      this.allZones.set(supportedTimeZones([profile.zone, browserTimeZone()]));
      const next = {
        displayName: profile.displayName ?? '',
        language: (profile.language === 'ar' ? 'ar' : 'en') as 'en' | 'ar',
        zone: profile.zone || 'UTC',
        notifyEmail: !!profile.notifyEmail,
      };
      this.profileForm.reset(next);
      this.liveDisplayName.set(next.displayName);
      this.liveLanguage.set(next.language);
      this.liveZone.set(next.zone);
      this.liveNotifyEmail.set(next.notifyEmail);
    } catch {
      this.loadError.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  protected hasUnsavedProfileChanges(): boolean {
    const baseline = this.currentProfile();
    if (!baseline) return false;
    return (
      this.profileForm.controls.displayName.value !== (baseline.displayName ?? '') ||
      this.profileForm.controls.language.value !== (baseline.language === 'ar' ? 'ar' : 'en') ||
      this.profileForm.controls.zone.value !== (baseline.zone || 'UTC') ||
      this.profileForm.controls.notifyEmail.value !== !!baseline.notifyEmail
    );
  }

  canDeactivate(): boolean | Promise<boolean> {
    if (!this.hasUnsavedProfileChanges()) return true;
    return new Promise<boolean>((resolve) => {
      this.leaveResolver = resolve;
      this.unsavedModal().open();
    });
  }

  protected resolveLeave(allow: boolean) {
    const finish = this.leaveResolver;
    this.leaveResolver = undefined;
    finish?.(allow);
  }

  protected displayNameError(): string {
    const control = this.profileForm.controls.displayName;
    if (!control.touched && !control.dirty) return '';
    if (control.hasError('required') || control.hasError('maxLength')) {
      return this.i18n.t('settings.displayNameRequired');
    }
    return '';
  }

  protected newEmailError(): string {
    const control = this.emailRequestForm.controls.email;
    if (!control.touched && !control.dirty) return '';
    if (control.hasError('required')) return this.i18n.t('auth.validationEmailRequired');
    if (control.hasError('emailFormat')) return this.i18n.t('auth.validationEmailInvalid');
    if (control.hasError('sameEmail')) return this.i18n.t('settings.emailSameError');
    return '';
  }

  protected emailCodeError(): string {
    const control = this.emailConfirmForm.controls.code;
    if (!control.touched && !control.dirty) return '';
    return control.hasError('required') ? this.i18n.t('auth.validationCodeRequired') : '';
  }

  protected async saveProfile() {
    if (this.savingProfile()) return;
    this.profileMessage.set('');
    const current = this.currentProfile();
    if (!current) return;
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      this.host.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }
    this.savingProfile.set(true);
    const payload = mergePreferences(current, {
      displayName: this.profileForm.controls.displayName.value.trim(),
      language: this.profileForm.controls.language.value,
      zone: this.profileForm.controls.zone.value,
      notifyEmail: this.profileForm.controls.notifyEmail.value,
    });
    try {
      await this.account.updatePreferences(payload);
      await this.session.revalidate();
      const updated = this.session.account() ?? (await this.account.getProfile());
      this.currentProfile.set(updated);
      const next = {
        displayName: updated.displayName ?? '',
        language: (updated.language === 'ar' ? 'ar' : 'en') as 'en' | 'ar',
        zone: updated.zone || 'UTC',
        notifyEmail: !!updated.notifyEmail,
      };
      this.profileForm.reset(next);
      this.liveDisplayName.set(next.displayName);
      this.liveLanguage.set(next.language);
      this.liveZone.set(next.zone);
      this.liveNotifyEmail.set(next.notifyEmail);
      this.savedSeq.update((s) => s + 1);
      this.profileTone.set('success');
      this.profileMessage.set(this.i18n.t('settings.profileSaved'));
      this.toast.success(this.i18n.t('settings.profileSaved'), { key: 'profile-saved' });
    } catch (error) {
      const mapped = mapApiError(error);
      const summary = applyFieldErrors(this.profileForm, mapped);
      this.profileTone.set('danger');
      this.profileMessage.set(summary[0] ?? mapped.title ?? this.i18n.t(fallbackErrorKey(mapped)));
    } finally {
      this.savingProfile.set(false);
    }
  }

  protected async requestEmailChange() {
    if (this.requestingEmail()) return;
    this.emailNotice.set('');
    const nextEmail = this.emailRequestForm.controls.email.value.trim();
    const currentEmail = (this.currentProfile()?.email ?? '').trim().toUpperCase();
    if (nextEmail && nextEmail.toUpperCase() === currentEmail) {
      this.emailRequestForm.controls.email.setErrors({ sameEmail: true });
      this.emailRequestForm.controls.email.markAsTouched();
      return;
    }
    if (this.emailRequestForm.invalid) {
      this.emailRequestForm.markAllAsTouched();
      return;
    }
    this.requestingEmail.set(true);
    try {
      await this.account.requestEmailChange(nextEmail);
      this.pendingNewEmail = nextEmail;
      this.emailCodeRequested.set(true);
      this.emailTone.set('info');
      this.emailNotice.set(this.i18n.t('settings.emailCodeSent'));
    } catch (error) {
      const mapped = mapApiError(error);
      this.emailTone.set('danger');
      this.emailNotice.set(mapped.title || this.i18n.t(fallbackErrorKey(mapped)));
    } finally {
      this.requestingEmail.set(false);
    }
  }

  protected async confirmEmailChange() {
    if (this.confirmingEmail()) return;
    this.emailNotice.set('');
    const code = normalizeCode(this.emailConfirmForm.controls.code.value);
    if (code !== this.emailConfirmForm.controls.code.value) {
      this.emailConfirmForm.controls.code.setValue(code);
    }
    if (this.emailConfirmForm.invalid) {
      this.emailConfirmForm.markAllAsTouched();
      return;
    }
    const targetEmail = this.pendingNewEmail || this.emailRequestForm.controls.email.value.trim();
    if (!targetEmail) return;
    this.confirmingEmail.set(true);
    try {
      await this.account.confirmEmailChange(targetEmail, code);
      this.emailConfirmForm.controls.code.setValue('');
      this.profileForm.markAsPristine();
      this.currentProfile.set(null);
      this.session.setPendingEmail(targetEmail);
      this.session.clearForReauth('email-changed');
      await this.router.navigate(['/auth/login']);
    } catch (error) {
      const mapped = mapApiError(error);
      this.emailTone.set('danger');
      this.emailNotice.set(
        mapped.kind === 'unauthenticated'
          ? this.i18n.t('settings.emailConfirmDenied')
          : mapped.title || this.i18n.t(fallbackErrorKey(mapped)),
      );
    } finally {
      this.confirmingEmail.set(false);
    }
  }

  ngOnDestroy() {
    for (const sub of this.subs) sub.unsubscribe();
    this.emailConfirmForm.controls.code.setValue('');
  }
}
