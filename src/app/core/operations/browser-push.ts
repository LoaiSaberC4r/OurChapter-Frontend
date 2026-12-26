import { inject, Injectable } from '@angular/core';
import { Lifecycle } from '@core/auth/lifecycle';

// Credentials belong to the browser. Keep only a live subscription and its
// server receipt during the current authenticated lifecycle.
@Injectable({ providedIn: 'root' })
export class BrowserPush {
  async bindExisting() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !window.isSecureContext)
      return;
    const stamp = this.lifecycle.epoch();
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription && !this.currentPush && stamp === this.lifecycle.epoch())
        this.rememberPush(subscription);
    } catch {
      /* Storage or push may be disabled by the browser. */
    }
  }
  private readonly lifecycle = inject(Lifecycle);
  private releasePush?: () => void;
  private currentPush?: { id?: string; subscription: PushSubscription };
  rememberPush(subscription: PushSubscription, id?: string) {
    const previous = this.currentPush;
    this.releasePush?.();
    this.currentPush = {
      subscription,
      id:
        id ?? (previous?.subscription.endpoint === subscription.endpoint ? previous.id : undefined),
    };
    this.releasePush = this.lifecycle.register(() => {
      this.currentPush = undefined;
      this.releasePush = undefined;
      void subscription.unsubscribe().catch(() => false);
    });
  }
  pushReceipt(endpoint: string) {
    return this.currentPush?.subscription.endpoint === endpoint ? this.currentPush.id : undefined;
  }
  forgetPush() {
    this.releasePush?.();
    this.currentPush = undefined;
    this.releasePush = undefined;
  }
}
