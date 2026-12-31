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

const FRESHNESS_TTL_MS = 60_000;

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
  private inFlight?: {
    readonly epoch: number;
    readonly userId: string;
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

  load(options: { force?: boolean } = {}): Promise<FeatureAvailabilityState> {
    const force = options.force ?? false;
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

    if (!force) {
      const currentState = this.stateSignal();
      if (
        currentState === 'ready' &&
        this.featuresSignal() !== null &&
        Date.now() - this.lastLoadedAt < FRESHNESS_TTL_MS
      ) {
        return Promise.resolve('ready');
      }
      if (this.inFlight && this.inFlight.epoch === epoch && this.inFlight.userId === userId) {
        return this.inFlight.promise;
      }
    }

    this.activeEpoch = epoch;
    this.activeUserId = userId;
    this.stateSignal.set('loading');

    const promise = this.fetchFeatures(userId, epoch).finally(() => {
      if (this.inFlight?.promise === promise) {
        this.inFlight = undefined;
      }
    });
    this.inFlight = { epoch, userId, promise };
    return promise;
  }

  refresh(): Promise<FeatureAvailabilityState> {
    return this.load({ force: true });
  }

  invalidate(): void {
    this.lastLoadedAt = 0;
    this.inFlight = undefined;
    this.stateSignal.set('unknown');
    this.featuresSignal.set(null);
  }

  clear(): void {
    this.activeEpoch = -1;
    this.activeUserId = '';
    this.lastLoadedAt = 0;
    this.inFlight = undefined;
    this.stateSignal.set('unknown');
    this.featuresSignal.set(null);
  }

  private isStale(epoch: number, userId: string): boolean {
    return (
      this.lifecycle.epoch() !== epoch ||
      !this.session.accessToken() ||
      this.session.account()?.id !== userId
    );
  }

  private async fetchFeatures(userId: string, epoch: number): Promise<FeatureAvailabilityState> {
    try {
      const result = await firstValueFrom(
        this.api.request('GET /api/v1/me/features', {
          context: new HttpContext().set(HANDLE_DENIAL, true),
        }),
      );
      if (this.isStale(epoch, userId)) return 'unknown';
      if (!isValidSnapshot(result)) {
        this.featuresSignal.set(null);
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
      if (this.isStale(epoch, userId)) return 'unknown';
      this.featuresSignal.set(null);
      this.lastLoadedAt = 0;
      this.stateSignal.set('error');
      return 'error';
    }
  }
}
