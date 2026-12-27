import { HttpContext } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { ApiClient } from '@core/http/api-client';
import { HANDLE_DENIAL } from '@core/http/api-context';
import { mapApiError } from '@core/http/api-error';

// Only the native browser holds a persistent subscription. A registration
// from a different account must never be treated as current consent.
@Injectable({ providedIn: 'root' })
export class BrowserPush {
  private readonly api = inject(ApiClient);
  private readonly lifecycle = inject(Lifecycle);
  private device?: { id: string; subscription: PushSubscription };
  private cleanup?: () => void;
  private generation = 0;
  private active?: Promise<void>;
  readonly enabled = signal(false);
  readonly pending = signal(false);
  readonly denied = signal(false);
  readonly key = signal('');
  readonly failed = signal(false);

  bindExisting() {
    if (
      !('serviceWorker' in navigator) ||
      !('PushManager' in window) ||
      !('Notification' in window) ||
      !window.isSecureContext
    )
      return;
    if (!this.cleanup) {
      const refresh = () => void this.bindExisting();
      window.addEventListener('focus', refresh);
      this.cleanup = this.lifecycle.register(() => {
        window.removeEventListener('focus', refresh);
        this.cleanup = undefined;
        this.generation++;
        this.active = undefined;
        this.pending.set(false);
        this.key.set('');
        this.failed.set(false);
        const old = this.device?.subscription;
        this.clear();
        if (old) void old.unsubscribe().catch(() => false);
      });
    }
    return this.run('check');
  }

  toggle() {
    return this.run(this.enabled() ? 'off' : 'on');
  }

  private clear() {
    this.device = undefined;
    this.enabled.set(false);
  }

  private run(mode: 'check' | 'on' | 'off') {
    if (this.active) return this.active;
    const stamp = this.generation;
    this.pending.set(true);
    this.failed.set(false);
    this.active = this.update(mode, () => this.generation === stamp)
      .catch(() => {
        if (this.generation === stamp) this.failed.set(true);
      })
      .finally(() => {
        if (this.generation === stamp) {
          this.active = undefined;
          this.pending.set(false);
        }
      });
    return this.active;
  }

  private async remove(id: string) {
    await firstValueFrom(
      this.api.request('DELETE /api/v1/notifications/push/{id}', { path: { id } }),
    );
  }
  private async update(mode: 'check' | 'on' | 'off', current: () => boolean) {
    const consent = mode === 'on';
    if (consent && (await Notification.requestPermission()) !== 'granted') {
      if (current()) this.denied.set(true);
      return;
    }
    if (!current()) return;
    this.denied.set(Notification.permission === 'denied');
    if (mode === 'check') {
      const config = await firstValueFrom(this.api.request('GET /api/v1/notifications/push'));
      if (!current()) return;
      this.key.set(config.publicKey ?? '');
    }
    const registration = consent
      ? await navigator.serviceWorker.register('/push-worker.js', { updateViaCache: 'none' })
      : await navigator.serviceWorker.getRegistration();
    if (consent) await navigator.serviceWorker.ready;
    let sub = await registration?.pushManager.getSubscription();
    if (!current()) return;
    if (this.device && this.device.subscription.endpoint !== sub?.endpoint) {
      await this.remove(this.device.id);
      if (!current()) return;
      this.clear();
    }
    if (!sub && consent && registration) {
      sub = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: this.key(),
      });
      if (!current()) {
        await sub.unsubscribe();
        return;
      }
    }
    if (!sub) return;
    let id = this.device?.id;
    const expired = sub.expirationTime !== null && sub.expirationTime <= Date.now();
    const serverKey = sub.options.applicationServerKey;
    const encoded = serverKey
      ? btoa(String.fromCharCode(...new Uint8Array(serverKey)))
          .replace(/\+/g, '-')
          .replace(/\//g, '_')
          .replace(/=+$/, '')
      : '';
    const revoke =
      mode === 'off' ||
      Notification.permission !== 'granted' ||
      expired ||
      !!(encoded && this.key() && encoded !== this.key().replace(/=+$/, ''));
    if (!revoke || !id) {
      const keys = sub.toJSON().keys;
      if (!keys?.['auth'] || !keys['p256dh']) throw Error();
      const body = { endpoint: sub.endpoint, auth: keys['auth'], p256dh: keys['p256dh'] };
      try {
        const receipt = await firstValueFrom(
          this.api.request(
            consent
              ? 'POST /api/v1/notifications/push'
              : 'POST /api/v1/notifications/push/reconcile',
            {
              body,
              context: new HttpContext().set(HANDLE_DENIAL, true),
            },
          ),
        );
        id = receipt.id;
      } catch (e) {
        if (current() && (consent || revoke || [404, 409].includes(mapApiError(e).status))) {
          this.clear();
          await sub.unsubscribe();
          if (!consent && mapApiError(e).status === 404) return;
        }
        throw e;
      }
    }
    if (!current()) {
      await sub.unsubscribe();
      return;
    }
    if (revoke) {
      if (id) await this.remove(id);
      if (!current()) return;
      this.clear();
      await sub.unsubscribe();
    } else if (id) {
      this.device = { id, subscription: sub };
      this.enabled.set(true);
    }
  }
}
