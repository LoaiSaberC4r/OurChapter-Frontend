import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom, from } from 'rxjs';
import { BrowserPush } from '@core/operations/browser-push';
import { Lifecycle } from '@core/auth/lifecycle';
import { SessionCoordinator } from '@core/auth/session';
import { TranslatePipe } from '@core/i18n/i18n';
import { PrivateRequests } from '@core/operations/private-requests';
import { AccountDomain, mergePreferences } from '@domains/account/index';
import { WorkspaceDomain } from '@domains/workspace/index';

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
  private readonly api = inject(WorkspaceDomain);
  private readonly subscriptions = inject(BrowserPush);
  private readonly account = inject(AccountDomain);
  private readonly life = inject(Lifecycle);
  readonly needsName = !this.session.account()?.displayName.trim();
  displayName = '';
  readonly muted = new Set(this.session.account()?.muted ?? []);
  email = this.session.account()?.notifyEmail ?? false;
  readonly io = new PrivateRequests(() => {
    this.muted.clear();
    this.displayName = '';
  });
  readonly saved = signal(false);
  readonly key = signal('');
  readonly enabled = signal(false);
  readonly pending = signal(false);
  readonly denied = signal(false);
  constructor() {
    if (
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window &&
      window.isSecureContext
    ) {
      this.denied.set(Notification.permission === 'denied');
      this.io.read(this.api.pushKey(), (r) => {
        this.key.set(r.publicKey ?? '');
      });
      this.io.read(
        from(
          navigator.serviceWorker.getRegistration().then((r) => r?.pushManager.getSubscription()),
        ),
        (s) => {
          if (s) {
            this.enabled.set(true);
            this.subscriptions.rememberPush(s);
          }
        },
        'push',
      );
    }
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
  async push() {
    if (this.pending()) return;
    this.pending.set(true);
    let created: PushSubscription | undefined;
    const epoch = this.life.epoch();
    try {
      if (this.enabled()) {
        const registration = await navigator.serviceWorker.getRegistration();
        const subscription = await registration?.pushManager.getSubscription();
        if (epoch !== this.life.epoch()) return;
        const id = subscription && this.subscriptions.pushReceipt(subscription.endpoint);
        if (subscription && !(await subscription.unsubscribe())) throw Error();
        if (epoch !== this.life.epoch()) return;
        this.enabled.set(false);
        this.subscriptions.forgetPush();
        if (id) await firstValueFrom(this.api.unsubscribe(id));
        return;
      }
      if ((await Notification.requestPermission()) !== 'granted') {
        this.denied.set(true);
        return;
      }
      const registration = await navigator.serviceWorker.register('/push-worker.js', {
        updateViaCache: 'none',
      });
      await navigator.serviceWorker.ready;
      if (epoch !== this.life.epoch()) return;
      const subscription =
        (await registration.pushManager.getSubscription()) ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: this.key(),
        }));
      if (epoch !== this.life.epoch()) {
        await subscription.unsubscribe();
        return;
      }
      const keys = subscription.toJSON().keys;
      if (!keys?.['auth'] || !keys['p256dh']) throw Error();
      created = subscription;
      this.subscriptions.rememberPush(subscription);
      const receipt = await firstValueFrom(
        this.api.subscribe({
          endpoint: subscription.endpoint,
          auth: keys['auth'],
          p256dh: keys['p256dh'],
        }),
      );
      if (epoch !== this.life.epoch()) return;
      this.subscriptions.rememberPush(subscription, receipt.id);
      this.enabled.set(true);
    } catch {
      if (created && this.life.epoch() === epoch) {
        this.subscriptions.forgetPush();
        await created.unsubscribe().catch(() => false);
      }
      this.io.error.set('errors.unavailable');
    } finally {
      this.pending.set(false);
    }
  }
}
