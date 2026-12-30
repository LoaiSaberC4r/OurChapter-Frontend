import { HttpContext } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiClient } from '@core/http/api-client';
import { HANDLE_DENIAL, NO_RETRY } from '@core/http/api-context';
import { mapApiError } from '@core/http/api-error';
import { Lifecycle } from './lifecycle';
import { SessionCoordinator } from './session';

export const ALL_ADMIN_PERMISSIONS = [
  'accounts.manage',
  'couples.read',
  'platform.read',
  'settings.manage',
  'audit.read',
  'support.manage',
  'catalog.manage',
  'jobs.retry',
  'jobs.manage',
  'storage.manage',
  'backup.manage',
  'permissions.manage',
  'security.read',
  'search.manage',
] as const;

export type AdminPermission = (typeof ALL_ADMIN_PERMISSIONS)[number];

export type PermissionState = 'unknown' | 'loading' | 'ready' | 'denied' | 'error';

export type PermissionDiscoverySource = 'none' | 'self-permissions' | 'read-probes';

export interface AdministrativeAccess {
  readonly isAdmin: boolean;
  readonly permissions: readonly AdminPermission[];
}

export type GrantVerificationOutcome = 'allowed' | 'denied' | 'error';

/**
 * Authoritative read-only backend endpoints used to verify individual grants.
 * Write-only permissions (`jobs.retry`, `search.manage`) are deliberately omitted
 * and are NEVER probed via state-changing endpoints.
 */
export const ADMIN_READ_PROBES = {
  'platform.read': 'GET /api/v1/admin/statistics',
  'accounts.manage': 'GET /api/v1/admin/accounts',
  'permissions.manage': 'GET /api/v1/admin/permissions',
  'couples.read': 'GET /api/v1/admin/couples',
  'catalog.manage': 'GET /api/v1/admin/catalog',
  'settings.manage': 'GET /api/v1/admin/settings',
  'jobs.manage': 'GET /api/v1/admin/jobs',
  'storage.manage': 'GET /api/v1/admin/storage/health',
  'backup.manage': 'GET /api/v1/admin/backups',
  'security.read': 'GET /api/v1/admin/security',
  'support.manage': 'GET /api/v1/admin/support',
  'audit.read': 'GET /api/v1/admin/audit',
} as const;

export type ReadableAdminPermission = keyof typeof ADMIN_READ_PROBES;

export const ADMIN_LANDING_ORDER: readonly {
  readonly permission: AdminPermission;
  readonly route: string;
}[] = [
  { permission: 'platform.read', route: '/admin/dashboard' },
  { permission: 'accounts.manage', route: '/admin/accounts' },
  { permission: 'permissions.manage', route: '/admin/permissions' },
  { permission: 'couples.read', route: '/admin/couples' },
  { permission: 'catalog.manage', route: '/admin/catalog/categories' },
  { permission: 'settings.manage', route: '/admin/settings' },
  { permission: 'jobs.manage', route: '/admin/jobs' },
  { permission: 'storage.manage', route: '/admin/storage' },
  { permission: 'backup.manage', route: '/admin/backups' },
  { permission: 'security.read', route: '/admin/security' },
  { permission: 'support.manage', route: '/admin/support' },
  { permission: 'audit.read', route: '/admin/audit' },
  { permission: 'search.manage', route: '/admin/search' },
];

const KNOWN_PERMISSION_SET = new Set<string>(ALL_ADMIN_PERMISSIONS);

export function isAdminPermission(value: unknown): value is AdminPermission {
  return typeof value === 'string' && KNOWN_PERMISSION_SET.has(value);
}

export function isReadableAdminPermission(
  permission: AdminPermission,
): permission is ReadableAdminPermission {
  return Object.hasOwn(ADMIN_READ_PROBES, permission);
}

function normalizePermissions(values: readonly string[]): readonly AdminPermission[] {
  const unique = new Set<AdminPermission>();
  for (const item of values) {
    if (isAdminPermission(item)) unique.add(item);
  }
  return ALL_ADMIN_PERMISSIONS.filter((p) => unique.has(p));
}

function isDenialStatus(status: number): boolean {
  return status === 403 || status === 404;
}

@Injectable({ providedIn: 'root' })
export class AdminPermissionsService {
  private readonly api = inject(ApiClient);
  private readonly session = inject(SessionCoordinator);
  private readonly lifecycle = inject(Lifecycle);

  private readonly stateSignal = signal<PermissionState>('unknown');
  readonly state = this.stateSignal.asReadonly();

  private readonly permissionsSignal = signal<readonly AdminPermission[]>([]);
  readonly permissions = this.permissionsSignal.asReadonly();

  private readonly sourceSignal = signal<PermissionDiscoverySource>('none');
  readonly discoverySource = this.sourceSignal.asReadonly();

  readonly isAdmin = computed(() => this.permissionsSignal().length > 0);
  readonly access = computed<AdministrativeAccess>(() => ({
    isAdmin: this.permissionsSignal().length > 0,
    permissions: this.permissionsSignal(),
  }));

  private activeEpoch = -1;
  private activeUserId = '';
  private probedReadableForSession = false;
  private inFlight?: {
    readonly epoch: number;
    readonly probeReadable: boolean;
    readonly promise: Promise<PermissionState>;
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

  hasPermission(permission: string): boolean {
    if (!this.session.accessToken()) return false;
    return this.permissionsSignal().includes(permission as AdminPermission);
  }

  hasAnyPermission(permissions: readonly string[]): boolean {
    if (!this.session.accessToken() || !permissions.length) return false;
    const current = this.permissionsSignal();
    return permissions.some((p) => current.includes(p as AdminPermission));
  }

  hasAllPermissions(permissions: readonly string[]): boolean {
    if (!this.session.accessToken() || !permissions.length) return false;
    const current = this.permissionsSignal();
    return permissions.every((p) => current.includes(p as AdminPermission));
  }

  firstAuthorizedRoute(): string | null {
    const current = this.permissionsSignal();
    for (const entry of ADMIN_LANDING_ORDER) {
      if (current.includes(entry.permission)) return entry.route;
    }
    return null;
  }

  /**
   * Discovers current-user administrative permissions without relying on JWT claims
   * or persistent browser storage.
   *
   * Because `GET /api/v1/me/permissions` is not yet present in backend PR #14:
   * 1. Queries `GET /api/v1/admin/accounts/{authenticatedProfileId}/permissions` first.
   *    For the bootstrap SuperAdmin (and any administrator with `permissions.manage`),
   *    this authoritatively returns all assigned permissions including write-only grants
   *    (`jobs.retry`, `search.manage`) in a single request.
   * 2. When `probeReadable` is explicitly enabled (admin portal entry or direct `/admin/*`
   *    navigation) and step 1 returns 403, safely probes only read-only GET endpoints
   *    with `HANDLE_DENIAL` so partial administrators can enter their authorized modules
   *    while ordinary user sessions stay untouched.
   */
  discover(options: { probeReadable?: boolean; force?: boolean } = {}): Promise<PermissionState> {
    const probeReadable = options.probeReadable ?? false;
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

    const currentState = this.stateSignal();
    if (!force) {
      if (currentState === 'ready') {
        if (
          !probeReadable ||
          this.sourceSignal() === 'self-permissions' ||
          this.probedReadableForSession
        ) {
          return Promise.resolve('ready');
        }
      }
      if (currentState === 'denied' && (!probeReadable || this.probedReadableForSession)) {
        return Promise.resolve('denied');
      }
      if (
        this.inFlight &&
        this.inFlight.epoch === epoch &&
        (this.inFlight.probeReadable || !probeReadable)
      ) {
        return this.inFlight.promise;
      }
    }

    this.activeEpoch = epoch;
    this.activeUserId = userId;
    this.stateSignal.set('loading');

    const promise = this.runDiscovery(userId, epoch, probeReadable).finally(() => {
      if (this.inFlight?.promise === promise) {
        this.inFlight = undefined;
      }
    });
    this.inFlight = { epoch, probeReadable, promise };
    return promise;
  }

  /**
   * Authoritatively verifies a single administrative grant with the backend.
   * Always passes `HANDLE_DENIAL` so a 403 denial never logs out an ordinary user.
   */
  async verifyGrant(grant: AdminPermission): Promise<GrantVerificationOutcome> {
    const token = this.session.accessToken();
    const userId = this.session.account()?.id ?? '';
    const epoch = this.lifecycle.epoch();
    if (!token || !userId) return 'denied';

    if (this.activeUserId && (this.activeUserId !== userId || this.activeEpoch !== epoch)) {
      this.clear();
    }
    this.activeEpoch = epoch;
    this.activeUserId = userId;

    if (!isReadableAdminPermission(grant)) {
      // Never probe write-only permissions (`jobs.retry`, `search.manage`) with mutations.
      const state = await this.discover({
        probeReadable: false,
        force: this.stateSignal() === 'unknown' || this.stateSignal() === 'error',
      });
      if (this.isStale(epoch, userId)) return 'denied';
      if (state === 'error') return 'error';
      return this.hasPermission(grant) ? 'allowed' : 'denied';
    }

    try {
      await firstValueFrom(
        this.api.request(ADMIN_READ_PROBES[grant], {
          context: this.probeContext(),
        }),
      );
      if (this.isStale(epoch, userId)) return 'denied';
      this.addVerifiedGrant(grant);
      return 'allowed';
    } catch (error) {
      if (this.isStale(epoch, userId)) return 'denied';
      const mapped = mapApiError(error);
      if (isDenialStatus(mapped.status)) {
        this.revokeCachedGrant(grant);
        return 'denied';
      }
      return 'error';
    }
  }

  revokeCachedGrant(grant: AdminPermission): void {
    const next = this.permissionsSignal().filter((p) => p !== grant);
    this.permissionsSignal.set(next);
    if (next.length === 0 && this.stateSignal() === 'ready') {
      this.stateSignal.set('denied');
    }
  }

  invalidate(): void {
    this.probedReadableForSession = false;
    this.inFlight = undefined;
    this.stateSignal.set('unknown');
    this.permissionsSignal.set([]);
    this.sourceSignal.set('none');
  }

  clear(): void {
    this.activeEpoch = -1;
    this.activeUserId = '';
    this.probedReadableForSession = false;
    this.inFlight = undefined;
    this.stateSignal.set('unknown');
    this.permissionsSignal.set([]);
    this.sourceSignal.set('none');
  }

  private probeContext(): HttpContext {
    return new HttpContext().set(HANDLE_DENIAL, true).set(NO_RETRY, true);
  }

  private isStale(epoch: number, userId: string): boolean {
    return (
      this.lifecycle.epoch() !== epoch ||
      !this.session.accessToken() ||
      this.session.account()?.id !== userId
    );
  }

  private addVerifiedGrant(grant: AdminPermission): void {
    const current = this.permissionsSignal();
    if (!current.includes(grant)) {
      this.permissionsSignal.set(normalizePermissions([...current, grant]));
    }
    this.stateSignal.set('ready');
    if (this.sourceSignal() === 'none') {
      this.sourceSignal.set('read-probes');
    }
  }

  private async runDiscovery(
    userId: string,
    epoch: number,
    probeReadable: boolean,
  ): Promise<PermissionState> {
    try {
      const result = await firstValueFrom(
        this.api.request('GET /api/v1/admin/accounts/{id}/permissions', {
          path: { id: userId },
          context: this.probeContext(),
        }),
      );
      if (this.isStale(epoch, userId)) return 'unknown';
      const grants = normalizePermissions(result.permissions ?? []);
      this.permissionsSignal.set(grants);
      this.sourceSignal.set(grants.length ? 'self-permissions' : 'none');
      this.probedReadableForSession = true;
      const next: PermissionState = grants.length > 0 ? 'ready' : 'denied';
      this.stateSignal.set(next);
      return next;
    } catch (error) {
      if (this.isStale(epoch, userId)) return 'unknown';
      const mapped = mapApiError(error);
      if (!isDenialStatus(mapped.status)) {
        this.permissionsSignal.set([]);
        this.sourceSignal.set('none');
        this.stateSignal.set('error');
        return 'error';
      }
      if (!probeReadable) {
        this.permissionsSignal.set([]);
        this.sourceSignal.set('none');
        this.stateSignal.set('denied');
        return 'denied';
      }
    }

    // Fallback for partial administrators who do not possess `permissions.manage`:
    // probe only read-only GET endpoints, never write-only grants (`jobs.retry`, `search.manage`).
    const readableGrants = (Object.keys(ADMIN_READ_PROBES) as ReadableAdminPermission[]).filter(
      (grant) => grant !== 'permissions.manage',
    );
    const outcomes = await Promise.all(
      readableGrants.map(async (grant) => {
        try {
          await firstValueFrom(
            this.api.request(ADMIN_READ_PROBES[grant], {
              context: this.probeContext(),
            }),
          );
          return { grant, outcome: 'allowed' as const };
        } catch (err) {
          const mapped = mapApiError(err);
          return {
            grant,
            outcome: isDenialStatus(mapped.status) ? ('denied' as const) : ('error' as const),
          };
        }
      }),
    );

    if (this.isStale(epoch, userId)) return 'unknown';

    const allowedGrants = outcomes
      .filter((entry) => entry.outcome === 'allowed')
      .map((entry) => entry.grant);
    const hadError = outcomes.some((entry) => entry.outcome === 'error');

    if (allowedGrants.length > 0) {
      this.permissionsSignal.set(normalizePermissions(allowedGrants));
      this.sourceSignal.set('read-probes');
      this.probedReadableForSession = true;
      this.stateSignal.set('ready');
      return 'ready';
    }

    this.permissionsSignal.set([]);
    this.sourceSignal.set('none');
    if (hadError) {
      this.stateSignal.set('error');
      return 'error';
    }
    this.probedReadableForSession = true;
    this.stateSignal.set('denied');
    return 'denied';
  }
}
