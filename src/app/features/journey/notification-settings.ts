import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { from } from 'rxjs';
import { SessionCoordinator } from '@core/auth/session';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { BrowserPush } from '@core/operations/browser-push';
import { PrivateRequests } from '@core/operations/private-requests';
import { AccountDomain, mergePreferences } from '@domains/account/index';
import { ScrollAwaken } from '@shared/motion/scroll-awaken';
import { ToastService } from '@shared/ui/feedback';
import { NotificationsEmblem } from './notifications-emblem';

@Component({
  selector: 'oc-notification-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslatePipe, ScrollAwaken, NotificationsEmblem],
  template: ` <details class="tuner-shell" ocScrollAwaken>
    <summary class="tuner-summary">
      <oc-notifications-emblem kind="tuner" [active]="io.busy() || pending()" />
      <span class="summary-copy">
        <strong>{{ 'memories.preferences' | t }}</strong>
        <small>{{ 'memories.inboxPreferencesSub' | t }}</small>
      </span>
    </summary>
    <div class="tuner-body">
      @if (needsName) {
        <label class="field-stack">
          <span>{{ 'settings.displayNameLabel' | t }}</span>
          <input
            class="twilight-input"
            required
            maxlength="120"
            dir="auto"
            [(ngModel)]="displayName"
          />
        </label>
      }
      <div class="channels-grid">
        @for (key of choices; track key) {
          <label class="channel-pill" [class.active]="!muted.has(key)">
            <input type="checkbox" [checked]="!muted.has(key)" (change)="toggle(key)" />
            <span>{{ 'memories.' + key | t }}</span>
          </label>
        }
        <label class="channel-pill" [class.active]="email">
          <input type="checkbox" [(ngModel)]="email" (ngModelChange)="saved.set(false)" />
          <span>{{ 'memories.email' | t }}</span>
        </label>
      </div>
      <div class="tuner-actions">
        <button
          type="button"
          class="oc-btn cta-save"
          (click)="save()"
          [disabled]="io.busy() || (needsName && !displayName.trim())"
        >
          {{ 'memories.save' | t }}
        </button>
        @if (saved()) {
          <span class="saved-badge" role="status">{{ 'memories.saved' | t }}</span>
        }
      </div>

      <div class="push-box">
        <h3>{{ 'memories.push' | t }}</h3>
        @if (enabled() || (key() && !denied())) {
          <button
            type="button"
            class="oc-btn secondary glass-btn"
            (click)="push()"
            [disabled]="pending()"
          >
            {{ (enabled() ? 'memories.disable' : 'memories.enable') | t }}
          </button>
        } @else {
          <p class="push-note">{{ 'memories.pushOff' | t }}</p>
        }
        @if (subscriptions.failed()) {
          <p class="err-note" role="alert">
            {{ 'errors.unavailable' | t }}
            <button
              type="button"
              class="oc-btn secondary glass-btn"
              (click)="subscriptions.bindExisting()"
              [disabled]="pending()"
            >
              {{ 'common.retry' | t }}
            </button>
          </p>
        }
        @if (io.error(); as e) {
          <p class="err-note" role="alert">{{ e | t }}</p>
        }
      </div>
    </div>
  </details>`,
  styles: `
    :host {
      display: block;
    }
    .tuner-shell {
      border-radius: 1.35rem;
      background: var(--glass-bg);
      border: 1px solid var(--glass-border);
      box-shadow: var(--glass-shadow);
      overflow: hidden;
    }
    .tuner-summary {
      display: flex;
      align-items: center;
      gap: 0.9rem;
      padding: 1rem 1.25rem;
      cursor: pointer;
      color: #ffffff;
      list-style: none;
    }
    .tuner-summary::-webkit-details-marker {
      display: none;
    }
    .summary-copy {
      display: grid;
      gap: 0.15rem;
      min-inline-size: 0;
    }
    .summary-copy strong {
      font-family: var(--display);
      font-size: 1.12rem;
      color: #ffffff;
    }
    .summary-copy small {
      color: #c7d2fe;
      font-size: 0.84rem;
    }
    .tuner-body {
      display: grid;
      gap: 1.1rem;
      padding: 0 1.25rem 1.3rem;
      border-block-start: 1px solid rgba(199, 210, 254, 0.14);
      padding-block-start: 1.1rem;
    }
    .field-stack {
      display: grid;
      gap: 0.35rem;
      color: #e0e7ff;
      font-size: 0.875rem;
      font-weight: 600;
    }
    .twilight-input {
      inline-size: 100%;
      min-block-size: var(--target);
      padding: 0.55rem 0.85rem;
      border-radius: 0.85rem;
      border: 1px solid rgba(199, 210, 254, 0.34);
      background: rgba(12, 9, 30, 0.86);
      color: #f8f7ff;
    }
    .channels-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 12.5rem), 1fr));
      gap: 0.6rem;
    }
    .channel-pill {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      min-block-size: var(--target);
      padding: 0.5rem 0.85rem;
      border-radius: 0.9rem;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(199, 210, 254, 0.2);
      color: #e0e7ff;
      cursor: pointer;
      transition:
        background 180ms ease,
        border-color 180ms ease;
    }
    .channel-pill.active {
      background: rgba(124, 58, 237, 0.24);
      border-color: rgba(253, 230, 138, 0.45);
      color: #ffffff;
    }
    .channel-pill input {
      inline-size: 1.15rem;
      block-size: 1.15rem;
      accent-color: #7c3aed;
    }
    .tuner-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.75rem;
    }
    .cta-save {
      background: linear-gradient(135deg, #4338ca 0%, #7c3aed 100%);
      border: 1px solid rgba(253, 230, 138, 0.45);
      color: #ffffff;
      border-radius: 999px;
    }
    .saved-badge {
      padding: 0.25rem 0.75rem;
      border-radius: 999px;
      background: rgba(16, 185, 129, 0.2);
      border: 1px solid rgba(110, 231, 183, 0.5);
      color: #ecfdf5;
      font-size: 0.84rem;
      font-weight: 700;
    }
    .push-box {
      display: grid;
      gap: 0.6rem;
      justify-items: start;
      padding-block-start: 0.9rem;
      border-block-start: 1px solid rgba(199, 210, 254, 0.14);
    }
    .push-box h3 {
      margin: 0;
      font-family: var(--display);
      font-size: 1.08rem;
      color: #fde68a;
    }
    .push-note {
      margin: 0;
      color: #c7d2fe;
      font-size: 0.875rem;
    }
    .glass-btn {
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(199, 210, 254, 0.28);
      color: #f8f7ff;
      border-radius: 999px;
    }
    .err-note {
      margin: 0;
      color: #fecaca;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem;
    }
  `,
})
export class NotificationSettings {
  readonly choices = [
    'memory',
    'comment',
    'reaction',
    'date',
    'rediscovery',
    'capsule',
    'book',
    'joined',
  ];
  private readonly session = inject(SessionCoordinator);
  private readonly i18n = inject(I18n);
  private readonly toast = inject(ToastService);
  readonly subscriptions = inject(BrowserPush);
  private readonly account = inject(AccountDomain);
  readonly needsName = !this.session.account()?.displayName.trim();
  displayName = '';
  readonly muted = new Set(this.session.account()?.muted ?? []);
  email = this.session.account()?.notifyEmail ?? false;
  readonly io = new PrivateRequests(() => {
    this.muted.clear();
    this.displayName = '';
  });
  readonly saved = signal(false);
  readonly key = this.subscriptions.key;
  readonly enabled = this.subscriptions.enabled;
  readonly pending = this.subscriptions.pending;
  readonly denied = this.subscriptions.denied;

  constructor() {
    void this.subscriptions.bindExisting();
  }

  toggle(key: string) {
    if (this.muted.has(key)) this.muted.delete(key);
    else this.muted.add(key);
    this.saved.set(false);
  }

  save() {
    const p = this.session.account();
    if (!p || this.io.busy()) return;
    this.io.write(
      from(
        this.account.updatePreferences(
          mergePreferences(p, {
            displayName: this.needsName ? this.displayName : p.displayName,
            muted: [...this.muted],
            notifyEmail: this.email,
          }),
        ),
      ),
      () => {
        this.saved.set(true);
        this.toast.success(this.i18n.t('memories.saved'), { key: 'notification-prefs-saved' });
        void this.session.revalidate();
      },
    );
  }

  push() {
    void this.subscriptions.toggle();
  }
}
