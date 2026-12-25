import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { SessionCoordinator } from '@core/auth/session';
import { fallbackErrorKey, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { CoupleDomain } from '@domains/couple/index';
import { Field } from '@shared/forms/fields';
import { Button } from '@shared/ui/buttons';
import { NoticeView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';
import { emailValidator } from '@shared/utils/validators';

@Component({
  selector: 'oc-partner-invitation-panel',
  imports: [ReactiveFormsModule, TranslatePipe, Field, Button, NoticeView, Modal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="oc-panel oc-stack" aria-labelledby="partner-invite-heading">
      <div class="oc-stack heading-group">
        <h2 id="partner-invite-heading">{{ 'workspace.inviteSectionTitle' | t }}</h2>
        @if (active()) {
          <p class="lead">{{ 'workspace.inviteActiveTitle' | t }}</p>
        } @else {
          <p class="lead">{{ 'workspace.invitePendingLead' | t }}</p>
        }
      </div>

      @if (active()) {
        <oc-notice tone="success">{{ 'workspace.inviteActiveBody' | t }}</oc-notice>
      } @else {
        @if (statusMessage()) {
          <oc-notice [tone]="statusTone()">{{ statusMessage() }}</oc-notice>
        }

        <form class="oc-stack" [formGroup]="form" (ngSubmit)="send()" novalidate>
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
            <button ocButton kind="submit" data-testid="invite-send" [loading]="sending()">
              {{ (sending() ? 'workspace.inviteSending' : 'workspace.inviteSend') | t }}
            </button>
            <button
              ocButton
              variant="secondary"
              data-testid="invite-resend"
              [loading]="resending()"
              [blocked]="sending() || cancelling()"
              (click)="resendModal().open()"
            >
              {{ 'workspace.inviteResend' | t }}
            </button>
            <button
              ocButton
              variant="danger"
              data-testid="invite-cancel"
              [loading]="cancelling()"
              [blocked]="sending() || resending()"
              (click)="cancelModal().open()"
            >
              {{ 'workspace.inviteCancel' | t }}
            </button>
          </div>
        </form>

        <small class="oc-metadata">{{ 'workspace.inviteReadBoundaryNote' | t }}</small>
      }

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
  styles: `
    .heading-group {
      gap: var(--s2);
    }
    .lead {
      color: var(--muted);
    }
  `,
})
export class PartnerInvitationPanel {
  private readonly couple = inject(CoupleDomain);
  private readonly session = inject(SessionCoordinator);
  private readonly i18n = inject(I18n);

  readonly active = input(false);
  readonly membershipChanged = output<void>();

  protected readonly resendModal = viewChild.required<Modal>('resendDialog');
  protected readonly cancelModal = viewChild.required<Modal>('cancelDialog');

  protected readonly sending = signal(false);
  protected readonly resending = signal(false);
  protected readonly cancelling = signal(false);
  protected readonly statusMessage = signal('');
  protected readonly statusTone = signal<'success' | 'info' | 'warning' | 'danger'>('info');

  protected readonly form = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, emailValidator()],
    }),
  });

  protected readonly ownEmail = computed(() =>
    (this.session.account()?.email ?? '').trim().toUpperCase(),
  );

  protected emailError(): string {
    const control = this.form.controls.email;
    if (!control.touched && !control.dirty) return '';
    if (control.hasError('required')) return this.i18n.t('auth.validationEmailRequired');
    if (control.hasError('emailFormat')) return this.i18n.t('auth.validationEmailInvalid');
    if (control.hasError('sameEmail')) return this.i18n.t('workspace.inviteSameEmail');
    return '';
  }

  protected async send() {
    if (this.sending() || this.active()) return;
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
      this.form.controls.email.reset('');
      this.statusTone.set('success');
      this.statusMessage.set(this.i18n.t('workspace.inviteSentBanner'));
    } catch (error) {
      await this.handleError(error);
    } finally {
      this.sending.set(false);
    }
  }

  protected async resend() {
    if (this.resending() || this.active()) return;
    this.statusMessage.set('');
    this.resending.set(true);
    try {
      await this.couple.resendInvitation();
      this.statusTone.set('success');
      this.statusMessage.set(this.i18n.t('workspace.inviteResentBanner'));
    } catch (error) {
      await this.handleError(error);
    } finally {
      this.resending.set(false);
    }
  }

  protected async cancel() {
    if (this.cancelling() || this.active()) return;
    this.statusMessage.set('');
    this.cancelling.set(true);
    try {
      await this.couple.cancelInvitation();
      this.statusTone.set('info');
      this.statusMessage.set(this.i18n.t('workspace.inviteCancelledBanner'));
    } catch (error) {
      await this.handleError(error);
    } finally {
      this.cancelling.set(false);
    }
  }

  private async handleError(error: unknown) {
    const mapped = mapApiError(error);
    if (mapped.code === 'space.full') {
      await this.session.revalidate();
      this.membershipChanged.emit();
      this.statusTone.set('info');
      this.statusMessage.set(this.i18n.t('workspace.inviteAlreadyFull'));
      return;
    }
    if (mapped.status === 404 || mapped.code === 'missing') {
      this.statusTone.set('warning');
      this.statusMessage.set(this.i18n.t('workspace.inviteNonePending'));
      return;
    }
    if (mapped.code === 'invitation.closed') {
      await this.session.revalidate();
      this.membershipChanged.emit();
      this.statusTone.set('warning');
      this.statusMessage.set(mapped.title || this.i18n.t('workspace.inviteNonePending'));
      return;
    }
    this.statusTone.set('danger');
    this.statusMessage.set(mapped.title || this.i18n.t(fallbackErrorKey(mapped)));
  }
}
