import { HttpContext } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { SessionCoordinator } from '@core/auth/session';
import { ApiClient } from '@core/http/api-client';
import { HANDLE_DENIAL } from '@core/http/api-context';
import type { components } from '@generated/api';

export type PlatformFeatureKey = 'generation' | 'import' | 'bulk';
export type FeatureAvailabilityState = 'unknown' | 'loading' | 'ready' | 'error';
export type FeatureAvailabilitySnapshot = components['schemas']['CurrentUserFeatures'];

export interface FeatureLoadOptions {
  readonly force?: boolean;
  readonly deduplicate?: boolean;
}

export const FEATURES_FRESHNESS_TTL_MS = 60_000;

function isValidSnapshot(value: unknown): value is FeatureAvailabilitySnapshot {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record['generation'] === 'boolean' &&
    typeof record['import'] === 'boolean' &&
    typeof record['bulk'] === 'boolean'
  );
}

@Injectable({ providedIn: 'root' })
export class FeatureAvailabilityService {
  private readonly api = inject(ApiClient);
  private readonly session = inject(SessionCoordinator);
  private readonly lifecycle = inject(Lifecycle);

  private readonly stateSignal = signal<FeatureAvailabilityState>('unknown');
  readonly state = this.stateSignal.asReadonly();

  private readonly featuresSignal = signal<FeatureAvailabilitySnapshot | null>(null);
  readonly features = this.featuresSignal.asReadonly();

  private activeEpoch = -1;
  private activeUserId = '';
  private lastLoadedAt = 0;
  private requestSeq = 0;
  private inFlight?: {
    readonly seq: number;
    readonly epoch: number;
    readonly userId: string;
    readonly forced: boolean;
    readonly promise: Promise<FeatureAvailabilityState>;
  };

  private unregisterLifecycle: (() => void) | null = null;

  constructor() {
    this.bindLifecycle();
  }

  private bindLifecycle(): void {
    this.unregisterLifecycle?.();
    this.unregisterLifecycle = this.lifecycle.register(() => {
      this.unregisterLifecycle = null;
      this.clear();
      this.bindLifecycle();
    });
  }

  isEnabled(feature: PlatformFeatureKey): boolean {
    if (!this.session.accessToken()) return false;
    if (this.stateSignal() !== 'ready') return false;
    const current = this.featuresSignal();
    return current !== null && current[feature] === true;
  }

  isConfirmedDisabled(feature: PlatformFeatureKey): boolean {
    if (!this.session.accessToken()) return false;
    if (this.stateSignal() !== 'ready') return false;
    const current = this.featuresSignal();
    return current !== null && current[feature] === false;
  }

  isFresh(): boolean {
    const token = this.session.accessToken();
    const userId = this.session.account()?.id ?? '';
    const epoch = this.lifecycle.epoch();
    if (!token || !userId || this.activeUserId !== userId || this.activeEpoch !== epoch) {
      return false;
    }
    return (
      this.stateSignal() === 'ready' &&
      this.featuresSignal() !== null &&
      this.lastLoadedAt > 0 &&
      Date.now() - this.lastLoadedAt < FEATURES_FRESHNESS_TTL_MS
    );
  }

  load(options: FeatureLoadOptions = {}): Promise<FeatureAvailabilityState> {
    const force = options.force ?? false;
    const deduplicate = options.deduplicate ?? false;
    const token = this.session.accessToken();
    const userId = this.session.account()?.id ?? '';
    const epoch = this.lifecycle.epoch();
    if (!token || !userId) {
      this.clear();
      return Promise.resolve('unknown');
    }

    if (this.activeUserId && (this.activeUserId !== userId || this.activeEpoch !== epoch)) {
      this.clear();
    }

    const matchingInFlight =
      this.inFlight && this.inFlight.epoch === epoch && this.inFlight.userId === userId
        ? this.inFlight
        : undefined;

    if (!force) {
      if (this.isFresh()) {
        return Promise.resolve('ready');
      }
      if (matchingInFlight) {
        return matchingInFlight.promise;
      }
    } else if (deduplicate && matchingInFlight?.forced) {
      return matchingInFlight.promise;
    }

    const seq = ++this.requestSeq;
    this.activeEpoch = epoch;
    this.activeUserId = userId;
    this.stateSignal.set('loading');

    const promise = this.fetchFeatures(seq, userId, epoch).finally(() => {
      if (this.inFlight?.seq === seq) {
        this.inFlight = undefined;
      }
    });
    this.inFlight = { seq, epoch, userId, forced: force, promise };
    return promise;
  }

  refresh(options: { deduplicate?: boolean } = {}): Promise<FeatureAvailabilityState> {
    return this.load({ force: true, deduplicate: options.deduplicate ?? false });
  }

  invalidate(): void {
    this.requestSeq++;
    this.lastLoadedAt = 0;
    this.inFlight = undefined;
    this.stateSignal.set('unknown');
    this.featuresSignal.set(null);
  }

  clear(): void {
    this.requestSeq++;
    this.activeEpoch = -1;
    this.activeUserId = '';
    this.lastLoadedAt = 0;
    this.inFlight = undefined;
    this.stateSignal.set('unknown');
    this.featuresSignal.set(null);
  }

  private isSessionStale(epoch: number, userId: string): boolean {
    return (
      this.lifecycle.epoch() !== epoch ||
      !this.session.accessToken() ||
      this.session.account()?.id !== userId
    );
  }

  private isStale(seq: number, epoch: number, userId: string): boolean {
    return this.requestSeq !== seq || this.isSessionStale(epoch, userId);
  }

  private async fetchFeatures(
    seq: number,
    userId: string,
    epoch: number,
  ): Promise<FeatureAvailabilityState> {
    try {
      const result = await firstValueFrom(
        this.api.request('GET /api/v1/me/features', {
          context: new HttpContext().set(HANDLE_DENIAL, true),
        }),
      );
      if (this.isStale(seq, epoch, userId)) {
        return this.isSessionStale(epoch, userId) ? 'unknown' : this.stateSignal();
      }
      if (!isValidSnapshot(result)) {
        this.featuresSignal.set(null);
        this.lastLoadedAt = 0;
        this.stateSignal.set('error');
        return 'error';
      }
      this.featuresSignal.set({
        generation: result.generation,
        import: result.import,
        bulk: result.bulk,
      });
      this.lastLoadedAt = Date.now();
      this.stateSignal.set('ready');
      return 'ready';
    } catch {
      if (this.isStale(seq, epoch, userId)) {
        return this.isSessionStale(epoch, userId) ? 'unknown' : this.stateSignal();
      }
      this.featuresSignal.set(null);
      this.lastLoadedAt = 0;
      this.stateSignal.set('error');
      return 'error';
    }
  }
}
