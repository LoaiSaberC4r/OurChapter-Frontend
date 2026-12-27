import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { from } from 'rxjs';
import { BrowserPush } from '@core/operations/browser-push';
import { SessionCoordinator } from '@core/auth/session';
import { TranslatePipe } from '@core/i18n/i18n';
import { PrivateRequests } from '@core/operations/private-requests';
import { AccountDomain, mergePreferences } from '@domains/account/index';

@Component({
  selector: 'oc-notification-settings',
  imports: [FormsModule, TranslatePipe],
  template: ` <details class="sheet">
    <summary>{{ 'memories.preferences' | t }}</summary>
    @if (needsName) {
      <label
        >{{ 'settings.displayNameLabel' | t
        }}<input required maxlength="120" dir="auto" [(ngModel)]="displayName"
      /></label>
    }
    <div class="flow">
      @for (key of choices; track key) {
        <label
          ><input type="checkbox" [checked]="!muted.has(key)" (change)="toggle(key)" />{{
            'memories.' + key | t
          }}</label
        >
      }
      <label
        ><input type="checkbox" [(ngModel)]="email" (ngModelChange)="saved.set(false)" />{{
          'memories.email' | t
        }}</label
      >
    </div>
    <div class="actions">
      <button
        class="accent"
        (click)="save()"
        [disabled]="io.busy() || (needsName && !displayName.trim())"
      >
        {{ 'memories.save' | t }}
      </button>
      @if (saved()) {
        <span role="status">{{ 'memories.saved' | t }}</span>
      }
    </div>
    <h3>{{ 'memories.push' | t }}</h3>
    @if (enabled() || (key() && !denied())) {
      <button (click)="push()" [disabled]="pending()">
        {{ (enabled() ? 'memories.disable' : 'memories.enable') | t }}
      </button>
    } @else {
      <p>{{ 'memories.pushOff' | t }}</p>
    }
    @if (subscriptions.failed()) {
      <p role="alert">
        {{ 'errors.unavailable' | t }}
        <button (click)="subscriptions.bindExisting()" [disabled]="pending()">
          {{ 'common.retry' | t }}
        </button>
      </p>
    }
    @if (io.error(); as e) {
      <p role="alert">{{ e | t }}</p>
    }
  </details>`,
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
        void this.session.revalidate();
      },
    );
  }
  push() {
    void this.subscriptions.toggle();
  }
}
