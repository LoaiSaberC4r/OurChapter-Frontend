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
import { LucideCopy, LucideDownload } from '@lucide/angular';
import { SessionCoordinator, type SessionBanner } from '@core/auth/session';
import { applyFieldErrors, fallbackErrorKey, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe, type MessageKey } from '@core/i18n/i18n';
import {
  AccountDomain,
  type DeviceSessionModel,
  type SecurityEventModel,
  type SecuritySummaryModel,
} from '@domains/account/index';
import { Field } from '@shared/forms/fields';
import { MotionPreferencesService } from '@shared/motion/motion';
import { ScrollAwaken } from '@shared/motion/scroll-awaken';
import { LivingText } from '@shared/typography/living-text';
import { Button } from '@shared/ui/buttons';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';
import { buildTotpUri, encodeQrSvg, formatSetupKey, type QrSvgData } from '@shared/utils/totp-qr';
import {
  matchControlValidator,
  normalizeCode,
  passwordLengthValidator,
} from '@shared/utils/validators';
import { SecurityEmblem } from './security-emblem';
import { SecurityVaultLock, type VaultSectionId } from './security-vault-lock';
import { SettingsNav } from './settings-nav';

type PendingConfirm =
  | { readonly kind: 'regenerate-codes' }
  | { readonly kind: 'disable-totp' }
  | { readonly kind: 'recover-factor' }
  | { readonly kind: 'revoke-session'; readonly session: DeviceSessionModel }
  | { readonly kind: 'revoke-others' }
  | { readonly kind: 'revoke-all' };

const EVENT_KEYS: Readonly<Record<string, MessageKey>> = {
  login: 'settings.eventLogin',
  'login.failed': 'settings.eventLoginFailed',
  logout: 'settings.eventLogout',
  verify: 'settings.eventVerify',
  'verify.failed': 'settings.eventVerifyFailed',
  reset: 'settings.eventReset',
  'reset.failed': 'settings.eventResetFailed',
  change: 'settings.eventChange',
  'change.failed': 'settings.eventChangeFailed',
  password: 'settings.eventPassword',
  setup: 'settings.eventSetup',
  enable: 'settings.eventEnable',
  disable: 'settings.eventDisable',
  codes: 'settings.eventCodes',
  'recover-factor': 'settings.eventRecoverFactor',
  'recovery.failed': 'settings.eventRecoveryFailed',
  'refresh.reuse': 'settings.eventRefreshReuse',
  'sessions.revoked': 'settings.eventSessionsRevoked',
  'sessions.others': 'settings.eventSessionsOthers',
  'security.denied': 'settings.eventSecurityDenied',
  'security.rate': 'settings.eventSecurityRate',
};

const SIGNAL_KEYS: Readonly<Record<string, MessageKey>> = {
  'refresh.reuse': 'settings.signalRefreshReuse',
  'login.failed': 'settings.signalLoginFailed',
  reset: 'settings.signalReset',
  'reset.failed': 'settings.signalResetFailed',
  'recovery.failed': 'settings.signalRecoveryFailed',
  'security.denied': 'settings.signalSecurityDenied',
  'security.rate': 'settings.signalSecurityRate',
  'permissions.changed': 'settings.signalPermissionsChanged',
};

@Component({
  selector: 'oc-security-settings-page',
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    LucideCopy,
    LucideDownload,
    Field,
    ScrollAwaken,
    LivingText,
    Button,
    NoticeView,
    StateView,
    Modal,
    SettingsNav,
    SecurityVaultLock,
    SecurityEmblem,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="settings-page" data-testid="security-settings-page">
      <oc-settings-nav [twilight]="true" />

      <header class="sanctuary-header" ocScrollAwaken>
        <oc-security-emblem kind="vault" [active]="!!busyAction()" />
        <div class="heading-group">
          <oc-living-text
            class="security-whisper"
            variant="handwritten"
            reveal="ink"
            [delayMs]="80"
            [durationMs]="1650"
            [text]="'settings.securityWhisper' | t"
          />
          <h1>
            <oc-living-text
              tag="span"
              variant="inherit"
              reveal="curtain"
              [delayMs]="220"
              [durationMs]="1350"
              [text]="'settings.securityTitle' | t"
            />
          </h1>
          <p class="lead">
            <oc-living-text
              tag="span"
              variant="inherit"
              reveal="rise"
              [delayMs]="380"
              [durationMs]="1250"
              [text]="'settings.securitySubtitle' | t"
            />
          </p>
        </div>
      </header>

      @if (oneTimeCodes().length) {
        <section
          class="codes-panel oc-stack"
          role="region"
          aria-labelledby="recovery-codes-heading"
          data-testid="recovery-codes-panel"
        >
          <h2 id="recovery-codes-heading">{{ 'settings.recoveryCodesTitle' | t }}</h2>
          <oc-notice tone="warning">{{ 'settings.recoveryCodesWarning' | t }}</oc-notice>

          @if (codesCopiedNotice()) {
            <oc-notice tone="success">{{ codesCopiedNotice() }}</oc-notice>
          }

          <ol class="codes-grid" dir="ltr" data-testid="recovery-codes-list">
            @for (code of oneTimeCodes(); track code; let idx = $index) {
              <li [style.--code-i]="idx">
                <code>{{ code }}</code>
              </li>
            }
          </ol>

          <div class="oc-row codes-actions">
            <button
              ocButton
              variant="secondary"
              data-testid="copy-recovery-codes"
              (click)="copyRecoveryCodes()"
            >
              <svg lucideCopy [size]="16" aria-hidden="true"></svg>
              {{ 'settings.recoveryCodesCopy' | t }}
            </button>
            <button
              ocButton
              variant="secondary"
              data-testid="download-recovery-codes"
              (click)="downloadRecoveryCodes()"
            >
              <svg lucideDownload [size]="16" aria-hidden="true"></svg>
              {{ 'settings.recoveryCodesDownload' | t }}
            </button>
            <button ocButton data-testid="finish-recovery-codes" (click)="finishOneTimeCodes()">
              {{ 'settings.recoveryCodesDone' | t }}
            </button>
          </div>
        </section>
      } @else if (loading()) {
        <oc-state state="loading" [label]="'common.loading' | t" />
      } @else if (loadError()) {
        <oc-state
          state="error"
          [label]="'errors.failed' | t"
          [actionLabel]="'common.retry' | t"
          (action)="loadSecurity()"
        />
      } @else if (summary(); as sec) {
        <oc-security-vault-lock
          ocScrollAwaken
          [summary]="sec"
          [sessions]="sessions()"
          [highlightedSessionId]="highlightedSessionId()"
          (jumpTo)="scrollToVaultSection($event)"
        />

        @if (sec.signals.length) {
          <section class="vault-card signals-card oc-stack" aria-labelledby="signals-heading">
            <h2 id="signals-heading">{{ 'settings.securitySignalsTitle' | t }}</h2>
            @for (signalName of sec.signals; track signalName) {
              <oc-notice tone="warning">{{ signalLabel(signalName) }}</oc-notice>
            }
          </section>
        }

        <section
          id="vault-password"
          ocScrollAwaken
          class="vault-card oc-stack"
          aria-labelledby="password-section-heading"
        >
          <div class="section-head">
            <oc-security-emblem kind="password" [active]="busyAction() === 'password'" />
            <div class="heading-group">
              <h2 id="password-section-heading">
                <oc-living-text
                  tag="span"
                  variant="inherit"
                  reveal="curtain"
                  [delayMs]="100"
                  [durationMs]="1350"
                  [text]="'settings.passwordSectionTitle' | t"
                />
              </h2>
              <p class="lead">
                <oc-living-text
                  tag="span"
                  variant="inherit"
                  reveal="ink"
                  [delayMs]="260"
                  [durationMs]="1650"
                  [text]="'settings.passwordSectionSubtitle' | t"
                />
              </p>
            </div>
          </div>

          @if (passwordError()) {
            <oc-notice tone="danger">{{ passwordError() }}</oc-notice>
          }

          <form
            class="oc-stack"
            [formGroup]="passwordForm"
            (ngSubmit)="submitPasswordChange()"
            novalidate
          >
            <oc-field
              id="sec-current-password"
              type="password"
              autocomplete="current-password"
              testId="sec-current-password"
              [label]="'settings.currentPasswordLabel' | t"
              [revealLabel]="'auth.showPassword' | t"
              [control]="passwordForm.controls.password"
              [required]="true"
              [maxLength]="128"
              [error]="fieldErr(passwordForm.controls.password, 'auth.validationPasswordRequired')"
            />
            <oc-field
              id="sec-new-password"
              type="password"
              autocomplete="new-password"
              testId="sec-new-password"
              [label]="'settings.newPasswordLabel' | t"
              [help]="'auth.passwordHelp' | t"
              [revealLabel]="'auth.showPassword' | t"
              [control]="passwordForm.controls.newPassword"
              [required]="true"
              [maxLength]="128"
              [error]="
                fieldErr(passwordForm.controls.newPassword, 'auth.validationPasswordRequired')
              "
            />
            <oc-field
              id="sec-confirm-password"
              type="password"
              autocomplete="new-password"
              testId="sec-confirm-password"
              [label]="'settings.confirmNewPasswordLabel' | t"
              [revealLabel]="'auth.showPassword' | t"
              [control]="passwordForm.controls.confirmPassword"
              [required]="true"
              [maxLength]="128"
              [error]="
                fieldErr(passwordForm.controls.confirmPassword, 'auth.validationPasswordRequired')
              "
            />
            @if (sec.twoFactor) {
              <oc-field
                id="sec-password-factor"
                type="text"
                dir="ltr"
                autocomplete="one-time-code"
                testId="sec-password-factor"
                [label]="'settings.currentFactorLabel' | t"
                [help]="'settings.currentFactorHelp' | t"
                [control]="passwordForm.controls.code"
                [required]="true"
                [maxLength]="64"
                [error]="fieldErr(passwordForm.controls.code, 'auth.validationCodeRequired')"
              />
            }
            <div class="oc-row">
              <button
                ocButton
                kind="submit"
                data-testid="password-change-submit"
                [loading]="busyAction() === 'password'"
              >
                {{ 'settings.changePasswordSubmit' | t }}
              </button>
            </div>
          </form>
        </section>

        <section
          id="vault-totp"
          ocScrollAwaken
          class="vault-card oc-stack"
          aria-labelledby="totp-section-heading"
        >
          <div class="section-head">
            <oc-security-emblem
              kind="totp"
              [active]="busyAction() === 'setup' || busyAction() === 'enable'"
            />
            <div class="heading-group">
              <h2 id="totp-section-heading">
                <oc-living-text
                  tag="span"
                  variant="inherit"
                  reveal="curtain"
                  [delayMs]="100"
                  [durationMs]="1350"
                  [text]="'settings.totpSectionTitle' | t"
                />
              </h2>
              <p class="lead">
                <oc-living-text
                  tag="span"
                  variant="inherit"
                  reveal="ink"
                  [delayMs]="260"
                  [durationMs]="1650"
                  [text]="'settings.totpSectionSubtitle' | t"
                />
              </p>
            </div>
          </div>

          @if (totpMessage()) {
            <oc-notice [tone]="totpTone()">{{ totpMessage() }}</oc-notice>
          }

          @if (!sec.twoFactor) {
            @if (!enrollmentSecret()) {
              <p>{{ 'settings.totpSetupLead' | t }}</p>
              <form
                class="oc-stack"
                [formGroup]="setupForm"
                (ngSubmit)="startTotpSetup()"
                novalidate
              >
                <oc-field
                  id="totp-setup-password"
                  type="password"
                  autocomplete="current-password"
                  testId="totp-setup-password"
                  [label]="'settings.currentPasswordLabel' | t"
                  [revealLabel]="'auth.showPassword' | t"
                  [control]="setupForm.controls.password"
                  [required]="true"
                  [maxLength]="128"
                  [error]="fieldErr(setupForm.controls.password, 'auth.validationPasswordRequired')"
                />
                <div class="oc-row">
                  <button
                    ocButton
                    kind="submit"
                    data-testid="totp-setup-start"
                    [loading]="busyAction() === 'setup'"
                  >
                    {{ 'settings.totpStartSetup' | t }}
                  </button>
                </div>
              </form>
            } @else {
              <div class="enrollment-box oc-stack" data-testid="totp-enrollment">
                <h3>{{ 'settings.totpQrTitle' | t }}</h3>
                @if (enrollmentQr(); as qr) {
                  <div class="qr-frame">
                    <svg
                      class="qr-svg"
                      [attr.viewBox]="qr.viewBox"
                      role="img"
                      [attr.aria-label]="'settings.totpQrAlt' | t"
                    >
                      <rect x="0" y="0" width="100%" height="100%" fill="#ffffff"></rect>
                      <path [attr.d]="qr.path" fill="#1e1b4b"></path>
                    </svg>
                  </div>
                }
                <div class="manual-key oc-stack">
                  <span class="oc-label">{{ 'settings.totpManualKeyLabel' | t }}</span>
                  <div class="oc-row">
                    <code dir="ltr" class="key-text" data-testid="totp-manual-key">{{
                      formattedSecret()
                    }}</code>
                    <button ocButton variant="secondary" (click)="copySetupKey()">
                      <svg lucideCopy [size]="16" aria-hidden="true"></svg>
                      {{ 'settings.totpCopyKey' | t }}
                    </button>
                  </div>
                </div>

                <form
                  class="oc-stack"
                  [formGroup]="enableForm"
                  (ngSubmit)="confirmEnableTotp()"
                  novalidate
                >
                  <oc-field
                    id="totp-enable-code"
                    type="text"
                    dir="ltr"
                    inputMode="numeric"
                    autocomplete="one-time-code"
                    testId="totp-enable-code"
                    [label]="'settings.totpVerifyCodeLabel' | t"
                    [control]="enableForm.controls.code"
                    [required]="true"
                    [maxLength]="16"
                    [error]="fieldErr(enableForm.controls.code, 'auth.validationCodeRequired')"
                  />
                  <small class="oc-metadata">{{ 'settings.totpEnableSessionNote' | t }}</small>
                  <div class="oc-row">
                    <button
                      ocButton
                      kind="submit"
                      data-testid="totp-enable-submit"
                      [loading]="busyAction() === 'enable'"
                    >
                      {{ 'settings.totpEnableSubmit' | t }}
                    </button>
                    <button ocButton variant="ghost" (click)="cancelTotpSetup()">
                      {{ 'settings.totpCancelSetup' | t }}
                    </button>
                  </div>
                </form>
              </div>
            }
          } @else {
            <div class="oc-stack manage-2fa">
              <div class="sub-card oc-stack">
                <h3>{{ 'settings.regenerateCodesTitle' | t }}</h3>
                <p class="oc-metadata">{{ 'settings.regenerateCodesBody' | t }}</p>
                <form
                  class="oc-stack"
                  [formGroup]="regenForm"
                  (ngSubmit)="promptConfirm('regenerate-codes')"
                  novalidate
                >
                  <oc-field
                    id="regen-password"
                    type="password"
                    autocomplete="current-password"
                    testId="regen-password"
                    [label]="'settings.currentPasswordLabel' | t"
                    [revealLabel]="'auth.showPassword' | t"
                    [control]="regenForm.controls.password"
                    [required]="true"
                    [maxLength]="128"
                    [error]="
                      fieldErr(regenForm.controls.password, 'auth.validationPasswordRequired')
                    "
                  />
                  <oc-field
                    id="regen-code"
                    type="text"
                    dir="ltr"
                    autocomplete="one-time-code"
                    testId="regen-code"
                    [label]="'settings.currentFactorLabel' | t"
                    [control]="regenForm.controls.code"
                    [required]="true"
                    [maxLength]="64"
                    [error]="fieldErr(regenForm.controls.code, 'auth.validationCodeRequired')"
                  />
                  <div class="oc-row">
                    <button
                      ocButton
                      variant="secondary"
                      kind="submit"
                      data-testid="regen-codes-submit"
                      [loading]="busyAction() === 'codes'"
                    >
                      {{ 'settings.regenerateCodesAction' | t }}
                    </button>
                  </div>
                </form>
              </div>

              <div class="sub-card oc-stack">
                <h3>{{ 'settings.disableTotpTitle' | t }}</h3>
                <p class="oc-metadata">{{ 'settings.disableTotpBody' | t }}</p>
                <form
                  class="oc-stack"
                  [formGroup]="disableForm"
                  (ngSubmit)="promptConfirm('disable-totp')"
                  novalidate
                >
                  <oc-field
                    id="disable-password"
                    type="password"
                    autocomplete="current-password"
                    testId="disable-password"
                    [label]="'settings.currentPasswordLabel' | t"
                    [revealLabel]="'auth.showPassword' | t"
                    [control]="disableForm.controls.password"
                    [required]="true"
                    [maxLength]="128"
                    [error]="
                      fieldErr(disableForm.controls.password, 'auth.validationPasswordRequired')
                    "
                  />
                  <oc-field
                    id="disable-code"
                    type="text"
                    dir="ltr"
                    autocomplete="one-time-code"
                    testId="disable-code"
                    [label]="'settings.currentFactorLabel' | t"
                    [control]="disableForm.controls.code"
                    [required]="true"
                    [maxLength]="64"
                    [error]="fieldErr(disableForm.controls.code, 'auth.validationCodeRequired')"
                  />
                  <div class="oc-row">
                    <button
                      ocButton
                      variant="danger"
                      kind="submit"
                      data-testid="disable-totp-submit"
                      [loading]="busyAction() === 'disable'"
                    >
                      {{ 'settings.disableTotpAction' | t }}
                    </button>
                  </div>
                </form>
              </div>

              <div class="sub-card oc-stack">
                <h3>{{ 'settings.recoverFactorTitle' | t }}</h3>
                <p class="oc-metadata">{{ 'settings.recoverFactorBody' | t }}</p>
                <form
                  class="oc-stack"
                  [formGroup]="recoverForm"
                  (ngSubmit)="promptConfirm('recover-factor')"
                  novalidate
                >
                  <oc-field
                    id="recover-password"
                    type="password"
                    autocomplete="current-password"
                    testId="recover-password"
                    [label]="'settings.currentPasswordLabel' | t"
                    [revealLabel]="'auth.showPassword' | t"
                    [control]="recoverForm.controls.password"
                    [required]="true"
                    [maxLength]="128"
                    [error]="
                      fieldErr(recoverForm.controls.password, 'auth.validationPasswordRequired')
                    "
                  />
                  <oc-field
                    id="recover-code"
                    type="text"
                    dir="ltr"
                    autocomplete="off"
                    testId="recover-code"
                    [label]="'settings.recoverFactorCodeLabel' | t"
                    [control]="recoverForm.controls.code"
                    [required]="true"
                    [maxLength]="64"
                    [error]="fieldErr(recoverForm.controls.code, 'auth.validationCodeRequired')"
                  />
                  <div class="oc-row">
                    <button
                      ocButton
                      variant="danger"
                      kind="submit"
                      data-testid="recover-factor-submit"
                      [loading]="busyAction() === 'recover'"
                    >
                      {{ 'settings.recoverFactorAction' | t }}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          }
        </section>

        <section
          id="vault-sessions"
          ocScrollAwaken
          class="vault-card oc-stack"
          aria-labelledby="sessions-section-heading"
          data-testid="sessions-section"
        >
          <div class="oc-row oc-between">
            <div class="section-head">
              <oc-security-emblem kind="devices" [active]="refreshingSessions()" />
              <div class="heading-group">
                <h2 id="sessions-section-heading">
                  <oc-living-text
                    tag="span"
                    variant="inherit"
                    reveal="curtain"
                    [delayMs]="100"
                    [durationMs]="1350"
                    [text]="'settings.sessionsTitle' | t"
                  />
                </h2>
                <p class="lead">
                  <oc-living-text
                    tag="span"
                    variant="inherit"
                    reveal="ink"
                    [delayMs]="260"
                    [durationMs]="1650"
                    [text]="'settings.sessionsSubtitle' | t"
                  />
                </p>
              </div>
            </div>
            <button
              ocButton
              variant="secondary"
              [loading]="refreshingSessions()"
              (click)="refreshSessions()"
            >
              {{ 'settings.sessionsRefresh' | t }}
            </button>
          </div>

          @if (sessionMessage()) {
            <oc-notice [tone]="sessionTone()">{{ sessionMessage() }}</oc-notice>
          }

          @if (sessions().length) {
            <ul class="session-list oc-stack">
              @for (item of sessions(); track item.id) {
                <li
                  class="session-item oc-row oc-between"
                  [attr.data-current]="item.current"
                  (mouseenter)="highlightedSessionId.set(item.id)"
                  (mouseleave)="highlightedSessionId.set('')"
                  (focusin)="highlightedSessionId.set(item.id)"
                  (focusout)="highlightedSessionId.set('')"
                >
                  <div class="oc-stack session-meta">
                    <div class="oc-row">
                      <strong
                        ><bdi>{{ item.device }}</bdi></strong
                      >
                      @if (item.current) {
                        <span class="live-badge">
                          <span class="live-dot" aria-hidden="true"></span>
                          {{ 'settings.sessionCurrentBadge' | t }}
                        </span>
                      }
                    </div>
                    <small class="oc-metadata">
                      {{ 'settings.sessionCreated' | t: { date: formatInstant(item.created) } }}
                    </small>
                    @if (item.lastActive) {
                      <small class="oc-metadata">
                        {{
                          'settings.sessionLastActive' | t: { date: formatInstant(item.lastActive) }
                        }}
                      </small>
                    }
                    <small class="oc-metadata">
                      {{ 'settings.sessionExpires' | t: { date: formatInstant(item.until) } }}
                    </small>
                  </div>
                  <button
                    ocButton
                    [variant]="item.current ? 'danger' : 'secondary'"
                    [attr.data-testid]="item.current ? 'revoke-current-session' : 'revoke-session'"
                    [loading]="busyAction() === 'revoke:' + item.id"
                    (click)="promptRevokeSession(item)"
                  >
                    {{ 'settings.sessionRevoke' | t }}
                  </button>
                </li>
              }
            </ul>
          } @else {
            <p class="oc-metadata">{{ 'settings.sessionsEmpty' | t }}</p>
          }

          <div class="oc-row session-bulk">
            <button
              ocButton
              variant="secondary"
              data-testid="revoke-other-sessions"
              [loading]="busyAction() === 'revoke-others'"
              (click)="promptBulk('revoke-others')"
            >
              {{ 'settings.sessionsRevokeOthers' | t }}
            </button>
            <button
              ocButton
              variant="danger"
              data-testid="revoke-all-sessions"
              [loading]="busyAction() === 'revoke-all'"
              (click)="promptBulk('revoke-all')"
            >
              {{ 'settings.sessionsRevokeAll' | t }}
            </button>
          </div>
        </section>

        <section
          id="vault-history"
          ocScrollAwaken
          class="vault-card oc-stack"
          aria-labelledby="history-section-heading"
          data-testid="security-history"
        >
          <div class="section-head">
            <oc-security-emblem kind="ledger" />
            <div class="heading-group">
              <h2 id="history-section-heading">
                <oc-living-text
                  tag="span"
                  variant="inherit"
                  reveal="curtain"
                  [delayMs]="100"
                  [durationMs]="1350"
                  [text]="'settings.historyTitle' | t"
                />
              </h2>
              <p class="lead">
                <oc-living-text
                  tag="span"
                  variant="inherit"
                  reveal="ink"
                  [delayMs]="260"
                  [durationMs]="1650"
                  [text]="'settings.historySubtitle' | t"
                />
              </p>
            </div>
          </div>

          @if (history().length) {
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th scope="col">{{ 'settings.historyColEvent' | t }}</th>
                    <th scope="col">{{ 'settings.historyColTime' | t }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (ev of history(); track ev.at + ev.action) {
                    <tr>
                      <td>{{ eventLabel(ev.action) }}</td>
                      <td>
                        <bdi>{{ formatInstant(ev.at) }}</bdi>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <p class="oc-metadata">{{ 'settings.historyEmpty' | t }}</p>
          }
        </section>
      }

      <oc-modal
        #confirmModal
        [heading]="confirmTitle()"
        [closeLabel]="'common.close' | t"
        [cancelLabel]="'common.cancel' | t"
        [confirmLabel]="confirmActionLabel()"
        [danger]="confirmDanger()"
        (confirmed)="executeConfirmed()"
        (closed)="pendingConfirm.set(null)"
      >
        <p>{{ confirmBody() }}</p>
      </oc-modal>
    </div>
  `,
  styleUrl: './security-settings.page.scss',
})
export class SecuritySettingsPage implements OnInit, OnDestroy {
  private readonly account = inject(AccountDomain);
  private readonly session = inject(SessionCoordinator);
  private readonly i18n = inject(I18n);
  private readonly router = inject(Router);
  private readonly motion = inject(MotionPreferencesService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly confirmModal = viewChild.required<Modal>('confirmModal');

  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly refreshingSessions = signal(false);
  protected readonly busyAction = signal('');
  protected readonly highlightedSessionId = signal('');

  protected readonly summary = signal<SecuritySummaryModel | null>(null);
  protected readonly sessions = signal<readonly DeviceSessionModel[]>([]);
  protected readonly history = signal<readonly SecurityEventModel[]>([]);

  protected readonly passwordError = signal('');
  protected readonly totpMessage = signal('');
  protected readonly totpTone = signal<'info' | 'success' | 'danger' | 'warning'>('info');
  protected readonly sessionMessage = signal('');
  protected readonly sessionTone = signal<'info' | 'success' | 'danger'>('info');

  protected readonly enrollmentSecret = signal('');
  private enrollmentPassword = '';
  protected readonly enrollmentQr = computed<QrSvgData | null>(() => {
    const secret = this.enrollmentSecret();
    if (!secret) return null;
    try {
      const email = this.session.account()?.email ?? 'account';
      return encodeQrSvg(buildTotpUri(secret, email));
    } catch {
      return null;
    }
  });
  protected readonly formattedSecret = computed(() =>
    this.enrollmentSecret() ? formatSetupKey(this.enrollmentSecret()) : '',
  );

  protected readonly oneTimeCodes = signal<readonly string[]>([]);
  protected readonly codesCopiedNotice = signal('');
  private pendingReauthBanner: SessionBanner | null = null;

  protected readonly pendingConfirm = signal<PendingConfirm | null>(null);

  protected readonly passwordForm = new FormGroup({
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(128)],
    }),
    newPassword: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, passwordLengthValidator()],
    }),
    confirmPassword: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, matchControlValidator('newPassword')],
    }),
    code: new FormControl('', { nonNullable: true }),
  });

  protected readonly setupForm = new FormGroup({
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(128)],
    }),
  });

  protected readonly enableForm = new FormGroup({
    code: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  protected readonly regenForm = new FormGroup({
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(128)],
    }),
    code: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  protected readonly disableForm = new FormGroup({
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(128)],
    }),
    code: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  protected readonly recoverForm = new FormGroup({
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(128)],
    }),
    code: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  constructor() {
    this.passwordForm.controls.newPassword.valueChanges.subscribe(() => {
      if (this.passwordForm.controls.confirmPassword.value) {
        this.passwordForm.controls.confirmPassword.updateValueAndValidity({ emitEvent: false });
      }
    });
  }

  async ngOnInit() {
    await this.loadSecurity();
  }

  protected scrollToVaultSection(section: VaultSectionId) {
    const el = this.host.nativeElement.querySelector<HTMLElement>(`#vault-${section}`);
    el?.scrollIntoView({ behavior: this.motion.reduced() ? 'auto' : 'smooth', block: 'start' });
  }

  protected async loadSecurity() {
    this.loading.set(true);
    this.loadError.set(false);
    try {
      const [sec, deviceList, events] = await Promise.all([
        this.account.getSecuritySummary(),
        this.account.getSessions(),
        this.account.getSecurityHistory(),
      ]);
      this.summary.set(sec);
      this.sessions.set(deviceList);
      this.history.set(events);
    } catch {
      this.loadError.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  protected async refreshSessions() {
    if (this.refreshingSessions()) return;
    this.refreshingSessions.set(true);
    try {
      const [deviceList, events] = await Promise.all([
        this.account.getSessions(),
        this.account.getSecurityHistory(),
      ]);
      this.sessions.set(deviceList);
      this.history.set(events);
    } catch (error) {
      const mapped = mapApiError(error);
      this.sessionTone.set('danger');
      this.sessionMessage.set(mapped.title || this.i18n.t(fallbackErrorKey(mapped)));
    } finally {
      this.refreshingSessions.set(false);
    }
  }

  protected formatInstant(value: string): string {
    try {
      return this.i18n.instant(value);
    } catch {
      return value;
    }
  }

  protected eventLabel(action: string): string {
    const key = EVENT_KEYS[action] ?? 'settings.eventOther';
    return this.i18n.t(key);
  }

  protected signalLabel(name: string): string {
    const key = SIGNAL_KEYS[name] ?? 'settings.signalGeneric';
    return this.i18n.t(key);
  }

  protected fieldErr(control: FormControl<string>, requiredKey: MessageKey): string {
    if (!control.touched && !control.dirty) return '';
    if (control.hasError('required')) return this.i18n.t(requiredKey);
    if (control.hasError('passwordMin')) return this.i18n.t('auth.validationPasswordMin');
    if (control.hasError('passwordMax')) return this.i18n.t('auth.validationPasswordMax');
    if (control.hasError('mismatch')) return this.i18n.t('auth.validationPasswordMismatch');
    return '';
  }

  protected async submitPasswordChange() {
    if (this.busyAction()) return;
    this.passwordError.set('');
    this.passwordForm.controls.confirmPassword.updateValueAndValidity();
    const needsFactor = !!this.summary()?.twoFactor;
    if (needsFactor && !normalizeCode(this.passwordForm.controls.code.value)) {
      this.passwordForm.controls.code.setErrors({ required: true });
      this.passwordForm.controls.code.markAsTouched();
    }
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      this.focusInvalid();
      return;
    }
    this.busyAction.set('password');
    try {
      await this.account.changePassword({
        password: this.passwordForm.controls.password.value,
        newPassword: this.passwordForm.controls.newPassword.value,
        code: needsFactor ? normalizeCode(this.passwordForm.controls.code.value) : null,
      });
      this.clearAllSensitiveInputs();
      this.session.clearForReauth('password-changed');
      await this.router.navigate(['/auth/login']);
    } catch (error) {
      const mapped = mapApiError(error);
      const summary = applyFieldErrors(this.passwordForm, mapped);
      this.passwordError.set(
        mapped.kind === 'unauthenticated'
          ? this.i18n.t('settings.credentialDenied')
          : (summary[0] ?? mapped.title ?? this.i18n.t(fallbackErrorKey(mapped))),
      );
    } finally {
      this.busyAction.set('');
    }
  }

  protected async startTotpSetup() {
    if (this.busyAction()) return;
    this.totpMessage.set('');
    if (this.setupForm.invalid) {
      this.setupForm.markAllAsTouched();
      this.focusInvalid();
      return;
    }
    this.busyAction.set('setup');
    const password = this.setupForm.controls.password.value;
    try {
      const result = await this.account.setupTotp({ password });
      const secret = result[0]?.trim() ?? '';
      if (!secret) throw new Error('totp.empty');
      this.enrollmentSecret.set(secret);
      this.enrollmentPassword = password;
      this.setupForm.controls.password.setValue('');
    } catch (error) {
      const mapped = mapApiError(error);
      this.totpTone.set('danger');
      this.totpMessage.set(
        mapped.kind === 'unauthenticated'
          ? this.i18n.t('settings.credentialDenied')
          : mapped.title || this.i18n.t(fallbackErrorKey(mapped)),
      );
    } finally {
      this.busyAction.set('');
    }
  }

  protected cancelTotpSetup() {
    this.enrollmentSecret.set('');
    this.enrollmentPassword = '';
    this.enableForm.controls.code.reset('');
    this.totpMessage.set('');
  }

  protected async copySetupKey() {
    const key = this.enrollmentSecret();
    if (!key) return;
    try {
      await navigator.clipboard.writeText(key);
      this.totpTone.set('success');
      this.totpMessage.set(this.i18n.t('settings.totpKeyCopied'));
    } catch {
      /* clipboard permission optional */
    }
  }

  protected async confirmEnableTotp() {
    if (this.busyAction()) return;
    this.totpMessage.set('');
    const code = normalizeCode(this.enableForm.controls.code.value);
    if (code !== this.enableForm.controls.code.value) {
      this.enableForm.controls.code.setValue(code);
    }
    if (this.enableForm.invalid || !this.enrollmentPassword) {
      this.enableForm.markAllAsTouched();
      this.focusInvalid();
      return;
    }
    this.busyAction.set('enable');
    try {
      const codes = await this.account.enableTotp({
        password: this.enrollmentPassword,
        code,
      });
      this.clearAllSensitiveInputs();
      this.oneTimeCodes.set(codes);
      this.pendingReauthBanner = 'totp-enabled';
    } catch (error) {
      const mapped = mapApiError(error);
      this.totpTone.set('danger');
      this.totpMessage.set(
        mapped.status === 400
          ? this.i18n.t('settings.totpEnableInvalidCode')
          : mapped.kind === 'unauthenticated'
            ? this.i18n.t('settings.credentialDenied')
            : mapped.title || this.i18n.t(fallbackErrorKey(mapped)),
      );
    } finally {
      this.busyAction.set('');
    }
  }

  protected promptConfirm(kind: 'regenerate-codes' | 'disable-totp' | 'recover-factor') {
    this.totpMessage.set('');
    const targetForm =
      kind === 'regenerate-codes'
        ? this.regenForm
        : kind === 'disable-totp'
          ? this.disableForm
          : this.recoverForm;
    if (targetForm.invalid) {
      targetForm.markAllAsTouched();
      this.focusInvalid();
      return;
    }
    this.pendingConfirm.set({ kind });
    this.confirmModal().open();
  }

  protected promptRevokeSession(item: DeviceSessionModel) {
    this.sessionMessage.set('');
    this.pendingConfirm.set({ kind: 'revoke-session', session: item });
    this.confirmModal().open();
  }

  protected promptBulk(kind: 'revoke-others' | 'revoke-all') {
    this.sessionMessage.set('');
    this.pendingConfirm.set({ kind });
    this.confirmModal().open();
  }

  protected confirmTitle(): string {
    const action = this.pendingConfirm();
    switch (action?.kind) {
      case 'regenerate-codes':
        return this.i18n.t('settings.regenerateCodesConfirmTitle');
      case 'disable-totp':
        return this.i18n.t('settings.disableTotpConfirmTitle');
      case 'recover-factor':
        return this.i18n.t('settings.recoverFactorConfirmTitle');
      case 'revoke-session':
        return this.i18n.t('settings.sessionRevokeConfirmTitle');
      case 'revoke-others':
        return this.i18n.t('settings.sessionsRevokeOthersConfirmTitle');
      case 'revoke-all':
        return this.i18n.t('settings.sessionsRevokeAllConfirmTitle');
      default:
        return '';
    }
  }

  protected confirmBody(): string {
    const action = this.pendingConfirm();
    switch (action?.kind) {
      case 'regenerate-codes':
        return this.i18n.t('settings.regenerateCodesConfirmBody');
      case 'disable-totp':
        return this.i18n.t('settings.disableTotpConfirmBody');
      case 'recover-factor':
        return this.i18n.t('settings.recoverFactorConfirmBody');
      case 'revoke-session':
        return action.session.current
          ? this.i18n.t('settings.sessionRevokeCurrentConfirmBody')
          : this.i18n.t('settings.sessionRevokeConfirmBody');
      case 'revoke-others':
        return this.i18n.t('settings.sessionsRevokeOthersConfirmBody');
      case 'revoke-all':
        return this.i18n.t('settings.sessionsRevokeAllConfirmBody');
      default:
        return '';
    }
  }

  protected confirmActionLabel(): string {
    const action = this.pendingConfirm();
    switch (action?.kind) {
      case 'regenerate-codes':
        return this.i18n.t('settings.regenerateCodesAction');
      case 'disable-totp':
        return this.i18n.t('settings.disableTotpAction');
      case 'recover-factor':
        return this.i18n.t('settings.recoverFactorAction');
      case 'revoke-session':
        return this.i18n.t('settings.sessionRevoke');
      case 'revoke-others':
        return this.i18n.t('settings.sessionsRevokeOthers');
      case 'revoke-all':
        return this.i18n.t('settings.sessionsRevokeAll');
      default:
        return '';
    }
  }

  protected confirmDanger(): boolean {
    const action = this.pendingConfirm();
    return (
      action?.kind === 'disable-totp' ||
      action?.kind === 'recover-factor' ||
      action?.kind === 'revoke-all' ||
      action?.kind === 'revoke-session'
    );
  }

  protected async executeConfirmed() {
    const action = this.pendingConfirm();
    this.pendingConfirm.set(null);
    if (!action || this.busyAction()) return;

    switch (action.kind) {
      case 'regenerate-codes':
        await this.runRegenerateCodes();
        break;
      case 'disable-totp':
        await this.runDisableTotp();
        break;
      case 'recover-factor':
        await this.runRecoverFactor();
        break;
      case 'revoke-session':
        await this.runRevokeSession(action.session);
        break;
      case 'revoke-others':
        await this.runRevokeOthers();
        break;
      case 'revoke-all':
        await this.runRevokeAll();
        break;
    }
  }

  private async runRegenerateCodes() {
    this.busyAction.set('codes');
    try {
      const codes = await this.account.regenerateRecoveryCodes({
        password: this.regenForm.controls.password.value,
        code: normalizeCode(this.regenForm.controls.code.value),
      });
      this.clearAllSensitiveInputs();
      this.oneTimeCodes.set(codes);
      this.pendingReauthBanner = 'codes-regenerated';
    } catch (error) {
      const mapped = mapApiError(error);
      this.totpTone.set('danger');
      this.totpMessage.set(
        mapped.kind === 'unauthenticated'
          ? this.i18n.t('settings.credentialDenied')
          : mapped.title || this.i18n.t(fallbackErrorKey(mapped)),
      );
    } finally {
      this.busyAction.set('');
    }
  }

  private async runDisableTotp() {
    this.busyAction.set('disable');
    try {
      await this.account.disableTotp({
        password: this.disableForm.controls.password.value,
        code: normalizeCode(this.disableForm.controls.code.value),
      });
      this.clearAllSensitiveInputs();
      this.session.clearForReauth('totp-disabled');
      await this.router.navigate(['/auth/login']);
    } catch (error) {
      const mapped = mapApiError(error);
      this.totpTone.set('danger');
      this.totpMessage.set(
        mapped.kind === 'unauthenticated'
          ? this.i18n.t('settings.credentialDenied')
          : mapped.title || this.i18n.t(fallbackErrorKey(mapped)),
      );
    } finally {
      this.busyAction.set('');
    }
  }

  private async runRecoverFactor() {
    this.busyAction.set('recover');
    try {
      await this.account.recoverSecondFactor({
        password: this.recoverForm.controls.password.value,
        code: normalizeCode(this.recoverForm.controls.code.value),
      });
      this.clearAllSensitiveInputs();
      this.session.clearForReauth('factor-recovered');
      await this.router.navigate(['/auth/login']);
    } catch (error) {
      const mapped = mapApiError(error);
      this.totpTone.set('danger');
      this.totpMessage.set(
        mapped.kind === 'unauthenticated'
          ? this.i18n.t('settings.credentialDenied')
          : mapped.title || this.i18n.t(fallbackErrorKey(mapped)),
      );
    } finally {
      this.busyAction.set('');
    }
  }

  private async runRevokeSession(item: DeviceSessionModel) {
    this.busyAction.set('revoke:' + item.id);
    try {
      await this.account.revokeSession(item.id);
      if (item.current) {
        this.clearAllSensitiveInputs();
        this.session.clearForReauth('sessions-revoked');
        await this.router.navigate(['/auth/login']);
        return;
      }
      await this.refreshSessions();
      this.sessionTone.set('success');
      this.sessionMessage.set(this.i18n.t('settings.sessionRevoked'));
    } catch (error) {
      const mapped = mapApiError(error);
      this.sessionTone.set('danger');
      this.sessionMessage.set(mapped.title || this.i18n.t(fallbackErrorKey(mapped)));
    } finally {
      this.busyAction.set('');
    }
  }

  private async runRevokeOthers() {
    this.busyAction.set('revoke-others');
    try {
      await this.account.revokeOtherSessions();
      await this.refreshSessions();
      this.sessionTone.set('success');
      this.sessionMessage.set(this.i18n.t('settings.sessionsOthersRevoked'));
    } catch (error) {
      const mapped = mapApiError(error);
      this.sessionTone.set('danger');
      this.sessionMessage.set(mapped.title || this.i18n.t(fallbackErrorKey(mapped)));
    } finally {
      this.busyAction.set('');
    }
  }

  private async runRevokeAll() {
    this.busyAction.set('revoke-all');
    try {
      await this.account.revokeAllSessions();
      this.clearAllSensitiveInputs();
      this.session.clearForReauth('sessions-revoked');
      await this.router.navigate(['/auth/login']);
    } catch (error) {
      const mapped = mapApiError(error);
      this.sessionTone.set('danger');
      this.sessionMessage.set(mapped.title || this.i18n.t(fallbackErrorKey(mapped)));
    } finally {
      this.busyAction.set('');
    }
  }

  protected async copyRecoveryCodes() {
    const codes = this.oneTimeCodes();
    if (!codes.length) return;
    try {
      await navigator.clipboard.writeText(codes.join('\n'));
      this.codesCopiedNotice.set(this.i18n.t('settings.recoveryCodesCopied'));
    } catch {
      /* clipboard permission optional */
    }
  }

  protected downloadRecoveryCodes() {
    const codes = this.oneTimeCodes();
    if (!codes.length) return;
    const blob = new Blob([codes.join('\n') + '\n'], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ourchapter-recovery-codes.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  protected async finishOneTimeCodes() {
    const reason = this.pendingReauthBanner ?? 'totp-enabled';
    this.pendingReauthBanner = null;
    this.oneTimeCodes.set([]);
    this.codesCopiedNotice.set('');
    this.session.clearForReauth(reason);
    await this.router.navigate(['/auth/login']);
  }

  private clearAllSensitiveInputs() {
    this.enrollmentSecret.set('');
    this.enrollmentPassword = '';
    this.passwordForm.reset({ password: '', newPassword: '', confirmPassword: '', code: '' });
    this.setupForm.reset({ password: '' });
    this.enableForm.reset({ code: '' });
    this.regenForm.reset({ password: '', code: '' });
    this.disableForm.reset({ password: '', code: '' });
    this.recoverForm.reset({ password: '', code: '' });
  }

  private focusInvalid() {
    this.host.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }

  ngOnDestroy() {
    this.clearAllSensitiveInputs();
    if (this.pendingReauthBanner) {
      const reason = this.pendingReauthBanner;
      this.pendingReauthBanner = null;
      this.oneTimeCodes.set([]);
      this.session.clearForReauth(reason);
    }
  }
}
