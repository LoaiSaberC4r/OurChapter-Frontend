import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  OnDestroy,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { LucideHeart } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { SessionCoordinator } from '@core/auth/session';
import { fallbackErrorKey, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { CoupleDomain, type PendingInvitationModel } from '@domains/couple/index';
import { Field } from '@shared/forms/fields';
import { LivingText } from '@shared/typography/living-text';
import { Button } from '@shared/ui/buttons';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';
import { emailValidator } from '@shared/utils/validators';

type LoadState = 'idle' | 'loading' | 'loaded' | 'error';

@Component({
  selector: 'oc-partner-invitation-panel',
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    LucideHeart,
    Field,
    LivingText,
    Button,
    NoticeView,
    StateView,
    Modal,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="invite-panel oc-stack"
      [class.oc-panel]="variant() === 'workspace'"
      [class.atelier]="variant() === 'atelier'"
      [class.twilight]="variant() === 'twilight'"
      aria-labelledby="partner-invite-heading"
    >
      <div class="atelier-top">
        <div class="oc-stack heading-group">
          @if (variant() === 'atelier' || variant() === 'twilight') {
            <oc-living-text
              class="atelier-whisper"
              variant="handwritten"
              reveal="ink"
              [delayMs]="100"
              [durationMs]="1700"
              [text]="'workspace.inviteAtelierWhisper' | t"
            />
          }
          <oc-living-text
            tag="h2"
            headingId="partner-invite-heading"
            class="invite-title"
            variant="display"
            reveal="curtain"
            [delayMs]="260"
            [durationMs]="1350"
            [text]="'workspace.inviteSectionTitle' | t"
          />
          <oc-living-text
            class="lead"
            variant="body"
            reveal="ink"
            [delayMs]="460"
            [durationMs]="1850"
            [text]="
              (isActive() ? 'workspace.inviteActiveTitle' : 'workspace.invitePendingLead') | t
            "
          />
        </div>
        @if (variant() === 'atelier' || variant() === 'twilight') {
          <div class="wax-medallion" [class.stamped]="stampPulse()" aria-hidden="true">
            <svg lucideHeart [size]="20"></svg>
          </div>
        }
      </div>

      <div
        class="oc-stack"
        [class.atelier-paper]="variant() === 'atelier'"
        [class.twilight-paper]="variant() === 'twilight'"
      >
        @if (isActive()) {
          <oc-notice tone="success">{{ 'workspace.inviteActiveBody' | t }}</oc-notice>
        } @else {
          @if (statusMessage()) {
            <oc-notice [tone]="statusTone()">{{ statusMessage() }}</oc-notice>
          }

          @if (loadState() === 'loading') {
            <oc-state state="loading" [label]="'workspace.inviteLoading' | t" />
          } @else if (loadState() === 'error') {
            <oc-state
              state="error"
              [label]="loadErrorMessage() || ('workspace.inviteLoadUnavailable' | t)"
              [actionLabel]="'common.retry' | t"
              (action)="loadPendingInvitation()"
            />
          } @else if (currentPending(); as invitation) {
            <div class="pending-card oc-stack" data-testid="pending-invitation-card">
              <div class="oc-row oc-between">
                <span class="pending-badge" data-testid="pending-invitation-status">
                  {{ 'workspace.invitePendingStatus' | t }}
                </span>
              </div>

              <dl class="pending-details">
                @if (invitation.email) {
                  <div class="detail-row">
                    <dt>{{ 'workspace.inviteInvitedEmailLabel' | t }}</dt>
                    <dd data-testid="pending-invitation-email">
                      <bdi dir="ltr">{{ invitation.email.trim().toLowerCase() }}</bdi>
                    </dd>
                  </div>
                }
                @if (formattedCreatedAt(); as createdAt) {
                  <div class="detail-row">
                    <dt>{{ 'workspace.inviteCreatedLabel' | t }}</dt>
                    <dd data-testid="pending-invitation-created">
                      <bdi>{{ createdAt }}</bdi>
                    </dd>
                  </div>
                }
                @if (formattedExpiresAt(); as expiresAt) {
                  <div class="detail-row">
                    <dt>{{ 'workspace.inviteExpiresLabel' | t }}</dt>
                    <dd data-testid="pending-invitation-expires">
                      <bdi>{{ expiresAt }}</bdi>
                    </dd>
                  </div>
                }
              </dl>

              <div class="oc-row">
                <button
                  ocButton
                  variant="secondary"
                  data-testid="invite-resend"
                  [loading]="resending()"
                  [blocked]="busy()"
                  (click)="resendModal().open()"
                >
                  {{ 'workspace.inviteResend' | t }}
                </button>
                <button
                  ocButton
                  variant="danger"
                  data-testid="invite-cancel"
                  [loading]="cancelling()"
                  [blocked]="busy()"
                  (click)="cancelModal().open()"
                >
                  {{ 'workspace.inviteCancel' | t }}
                </button>
              </div>
            </div>
          } @else if (loadState() === 'loaded') {
            <form
              class="oc-stack"
              data-testid="invite-form"
              [formGroup]="form"
              (ngSubmit)="send()"
              novalidate
            >
              <oc-field
                id="partner-invite-email"
                type="email"
                autocomplete="email"
                testId="invite-email"
                [label]="'workspace.inviteEmailLabel' | t"
                [hint]="'workspace.inviteEmailPlaceholder' | t"
                [control]="form.controls.email"
                [required]="true"
                [maxLength]="256"
                [error]="emailError()"
              />

              <div class="oc-row">
                <button
                  ocButton
                  kind="submit"
                  data-testid="invite-send"
                  [loading]="sending()"
                  [blocked]="busy()"
                >
                  {{ (sending() ? 'workspace.inviteSending' : 'workspace.inviteSend') | t }}
                </button>
              </div>
            </form>
          }
        }
      </div>

      <oc-modal
        #resendDialog
        [heading]="'workspace.inviteResendConfirmTitle' | t"
        [closeLabel]="'common.close' | t"
        [cancelLabel]="'common.cancel' | t"
        [confirmLabel]="'workspace.inviteResend' | t"
        (confirmed)="resend()"
      >
        <p>{{ 'workspace.inviteResendConfirmBody' | t }}</p>
      </oc-modal>

      <oc-modal
        #cancelDialog
        [heading]="'workspace.inviteCancelConfirmTitle' | t"
        [closeLabel]="'common.close' | t"
        [cancelLabel]="'common.cancel' | t"
        [confirmLabel]="'workspace.inviteCancel' | t"
        [danger]="true"
        (confirmed)="cancel()"
      >
        <p>{{ 'workspace.inviteCancelConfirmBody' | t }}</p>
      </oc-modal>
    </section>
  `,
  styleUrl: './partner-invitation-panel.scss',
})
export class PartnerInvitationPanel implements OnDestroy {
  private readonly couple = inject(CoupleDomain);
  private readonly session = inject(SessionCoordinator);
  private readonly lifecycle = inject(Lifecycle);
  private readonly i18n = inject(I18n);

  readonly active = input(false);
  readonly variant = input<'workspace' | 'atelier' | 'twilight'>('workspace');
  readonly membershipChanged = output<void>();

  protected readonly resendModal = viewChild.required<Modal>('resendDialog');
  protected readonly cancelModal = viewChild.required<Modal>('cancelDialog');

  protected readonly loadState = signal<LoadState>('idle');
  protected readonly loadErrorMessage = signal('');
  protected readonly pendingInvitation = signal<PendingInvitationModel | null>(null);
  protected readonly sending = signal(false);
  protected readonly resending = signal(false);
  protected readonly cancelling = signal(false);
  protected readonly stampPulse = signal(false);
  protected readonly statusMessage = signal('');
  protected readonly statusTone = signal<'success' | 'info' | 'warning' | 'danger'>('info');

  protected readonly isActive = computed(
    () => this.active() || this.session.space()?.active === true,
  );
  protected readonly busy = computed(() => this.sending() || this.resending() || this.cancelling());

  protected readonly currentPending = computed(() => {
    if (this.isActive() || this.loadState() !== 'loaded') return null;
    const invitation = this.pendingInvitation();
    return invitation?.hasPendingInvitation ? invitation : null;
  });

  protected readonly formattedCreatedAt = computed(() =>
    this.formatInstant(this.currentPending()?.createdAt),
  );

  protected readonly formattedExpiresAt = computed(() =>
    this.formatInstant(this.currentPending()?.expiresAt),
  );

  protected readonly form = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, emailValidator()],
    }),
  });

  protected readonly ownEmail = computed(() =>
    (this.session.account()?.email ?? '').trim().toUpperCase(),
  );

  private pendingSub?: Subscription;
  private loadSeq = 0;
  private destroyed = false;
  private stampTimer: ReturnType<typeof setTimeout> | null = null;
  private unregisterLifecycle?: () => void;

  constructor() {
    this.unregisterLifecycle = this.lifecycle.register(() => this.clearInvitationState());
    effect(() => {
      const activeSpace = this.isActive();
      this.session.space();
      untracked(() => {
        if (activeSpace) {
          this.clearInvitationState();
        } else {
          void this.fetchPendingInvitation(true);
        }
      });
    });
  }

  private pulseWaxStamp() {
    this.stampPulse.set(false);
    if (this.stampTimer) clearTimeout(this.stampTimer);
    this.stampTimer = setTimeout(() => {
      this.stampPulse.set(true);
      this.stampTimer = setTimeout(() => this.stampPulse.set(false), 620);
    }, 16);
  }

  protected loadPendingInvitation(): Promise<boolean> {
    return this.fetchPendingInvitation(true);
  }

  private fetchPendingInvitation(showLoading: boolean): Promise<boolean> {
    this.pendingSub?.unsubscribe();
    this.pendingSub = undefined;
    if (this.isActive() || this.destroyed) {
      this.clearInvitationState();
      return Promise.resolve(false);
    }
    const seq = ++this.loadSeq;
    if (showLoading) {
      this.loadState.set('loading');
      this.loadErrorMessage.set('');
    }
    return new Promise<boolean>((resolve) => {
      let settled = false;
      const done = (ok: boolean) => {
        if (settled) return;
        settled = true;
        resolve(ok);
      };
      const sub = this.couple.pendingInvitation().subscribe({
        next: (result) => {
          if (seq !== this.loadSeq || this.isActive() || this.destroyed) {
            done(false);
            return;
          }
          if (!result || typeof result.hasPendingInvitation !== 'boolean') {
            this.pendingInvitation.set(null);
            this.loadErrorMessage.set(this.i18n.t('workspace.inviteLoadUnavailable'));
            this.loadState.set('error');
            done(false);
            return;
          }
          this.pendingInvitation.set(result);
          this.loadErrorMessage.set('');
          this.loadState.set('loaded');
          done(true);
        },
        error: (error) => {
          if (seq !== this.loadSeq || this.isActive() || this.destroyed) {
            done(false);
            return;
          }
          const mapped = mapApiError(error);
          this.pendingInvitation.set(null);
          this.loadErrorMessage.set(mapped.title || this.i18n.t('workspace.inviteLoadUnavailable'));
          this.loadState.set('error');
          done(false);
        },
      });
      this.pendingSub = sub;
      sub.add(() => {
        if (this.pendingSub === sub) this.pendingSub = undefined;
        done(false);
      });
    });
  }

  private clearInvitationState() {
    this.loadSeq++;
    this.pendingSub?.unsubscribe();
    this.pendingSub = undefined;
    this.pendingInvitation.set(null);
    this.loadErrorMessage.set('');
    this.loadState.set('idle');
    this.form.controls.email.reset('');
  }

  private formatInstant(value: string | null | undefined): string {
    if (!value) return '';
    try {
      return this.i18n.instant(value);
    } catch {
      return '';
    }
  }

  protected emailError(): string {
    const control = this.form.controls.email;
    if (!control.touched && !control.dirty) return '';
    if (control.hasError('required')) return this.i18n.t('auth.validationEmailRequired');
    if (control.hasError('emailFormat')) return this.i18n.t('auth.validationEmailInvalid');
    if (control.hasError('sameEmail')) return this.i18n.t('workspace.inviteSameEmail');
    return '';
  }

  protected async send() {
    if (this.busy() || this.isActive() || this.loadState() !== 'loaded' || this.currentPending()) {
      return;
    }
    this.statusMessage.set('');
    const email = this.form.controls.email.value.trim();
    if (email && email.toUpperCase() === this.ownEmail()) {
      this.form.controls.email.setErrors({ sameEmail: true });
      this.form.controls.email.markAsTouched();
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.sending.set(true);
    try {
      await this.couple.sendInvitation(email);
      if (this.destroyed || this.isActive()) return;
      this.form.controls.email.reset('');
      this.statusTone.set('success');
      this.statusMessage.set(this.i18n.t('workspace.inviteSentBanner'));
      this.pulseWaxStamp();
      await this.fetchPendingInvitation(false);
    } catch (error) {
      await this.handleError(error);
    } finally {
      this.sending.set(false);
    }
  }

  protected async resend() {
    if (this.busy() || this.isActive() || !this.currentPending()) return;
    this.statusMessage.set('');
    this.resending.set(true);
    try {
      await this.couple.resendInvitation();
      if (this.destroyed || this.isActive()) return;
      this.statusTone.set('success');
      this.statusMessage.set(this.i18n.t('workspace.inviteResentBanner'));
      this.pulseWaxStamp();
      await this.fetchPendingInvitation(false);
    } catch (error) {
      await this.handleError(error);
    } finally {
      this.resending.set(false);
    }
  }

  protected async cancel() {
    if (this.busy() || this.isActive() || !this.currentPending()) return;
    this.statusMessage.set('');
    this.cancelling.set(true);
    try {
      await this.couple.cancelInvitation();
      if (this.destroyed || this.isActive()) return;
      this.statusTone.set('info');
      this.statusMessage.set(this.i18n.t('workspace.inviteCancelledBanner'));
      await this.fetchPendingInvitation(false);
    } catch (error) {
      await this.handleError(error);
    } finally {
      this.cancelling.set(false);
    }
  }

  private async handleError(error: unknown) {
    if (this.destroyed) return;
    const mapped = mapApiError(error);
    if (mapped.code === 'space.full') {
      this.clearInvitationState();
      await this.session.revalidate();
      this.membershipChanged.emit();
      this.statusTone.set('info');
      this.statusMessage.set(this.i18n.t('workspace.inviteAlreadyFull'));
      return;
    }
    if (mapped.status === 404 || mapped.code === 'missing') {
      this.statusTone.set('warning');
      this.statusMessage.set(this.i18n.t('workspace.inviteNonePending'));
      await this.fetchPendingInvitation(false);
      return;
    }
    if (mapped.code === 'invitation.closed') {
      await this.session.revalidate();
      this.membershipChanged.emit();
      this.statusTone.set('warning');
      this.statusMessage.set(mapped.title || this.i18n.t('workspace.inviteNonePending'));
      if (!this.isActive()) {
        await this.fetchPendingInvitation(false);
      }
      return;
    }
    this.statusTone.set('danger');
    this.statusMessage.set(mapped.title || this.i18n.t(fallbackErrorKey(mapped)));
  }

  ngOnDestroy() {
    this.destroyed = true;
    if (this.stampTimer) clearTimeout(this.stampTimer);
    this.unregisterLifecycle?.();
    this.clearInvitationState();
  }
}
