import { DestroyRef, inject, signal } from '@angular/core';
import { type Observable, Subscription, finalize } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { type ApiError, fallbackErrorKey, mapApiError } from '@core/http/api-error';
import type { MessageKey } from '@core/i18n/i18n';

// Scoped to its consumer. Only replace outstanding reads. Mutations remain
// single-flight and require an explicit user action for each submission.
export class PrivateRequests {
  private readonly active = new Map<string, Subscription>();
  private readonly life = inject(Lifecycle);
  private readonly epoch = this.life.epoch();
  private stopped = false;
  readonly busy = signal(false);
  readonly loading = signal(false);
  readonly error = signal<MessageKey | null>(null);
  constructor(clear: () => void) {
    const stop = () => {
      if (this.stopped) return;
      this.stopped = true;
      for (const sub of this.active.values()) sub.unsubscribe();
      this.active.clear();
      clear();
    };
    const unregister = this.life.register(stop);
    inject(DestroyRef).onDestroy(() => {
      unregister();
      stop();
    });
  }
  cancel(key: string) {
    this.active.get(key)?.unsubscribe();
  }
  read<T>(
    request: Observable<T>,
    accept: (result: T) => void,
    key = 'main',
    fail?: (error: ApiError) => void,
  ) {
    if (this.stopped || this.life.epoch() !== this.epoch) return;
    this.active.get(key)?.unsubscribe();
    if (key === 'main') {
      this.loading.set(true);
      this.error.set(null);
    }
    const entry = new Subscription();
    this.active.set(key, entry);
    const sub = request
      .pipe(
        finalize(() => {
          if (this.active.get(key) !== entry) return;
          this.active.delete(key);
          if (key === 'main') this.loading.set(false);
          if (key === 'write') this.busy.set(false);
        }),
      )
      .subscribe({
        next: (x) => {
          if (!this.stopped && this.life.epoch() === this.epoch) accept(x);
        },
        error: (reason: unknown) => {
          const error = mapApiError(reason);
          this.error.set(fallbackErrorKey(error));
          fail?.(error);
        },
      });
    entry.add(sub);
  }
  write<T>(request: Observable<T>, accept: (result: T) => void, fail?: (error: ApiError) => void) {
    if (this.stopped || this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    this.read(request, accept, 'write', fail);
  }
}
