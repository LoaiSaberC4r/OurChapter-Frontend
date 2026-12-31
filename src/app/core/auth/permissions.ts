import { HttpContext } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiClient } from '@core/http/api-client';
import { HANDLE_DENIAL } from '@core/http/api-context';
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

export type PermissionDiscoverySource = 'none' | 'me-permissions';

export interface AdministrativeAccess {
  readonly isAdmin: boolean;
  readonly permissions: readonly AdminPermission[];
}

export type GrantVerificationOutcome = 'allowed' | 'denied' | 'error';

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

  readonly isAdmin = computed(
    () => !!this.session.accessToken() && this.permissionsSignal().length > 0,
  );

  readonly access = computed<AdministrativeAccess>(() => ({
    isAdmin: this.isAdmin(),
    permissions: this.permissionsSignal(),
  }));

  private activeEpoch = -1;
  private activeUserId = '';
  private inFlight?: {
    readonly epoch: number;
    readonly userId: string;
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
   * Authoritatively loads the authenticated user's administrative permissions via
   * `GET /api/v1/me/permissions` without probing `/api/v1/admin/*` endpoints.
   *
   * An ordinary user receiving `{ isAdmin: false, permissions: [] }` is a valid
   * `'ready'` result; network/server errors resolve to `'error'` and are never
   * confused with ordinary-user status.
   */
  discover(options: { force?: boolean } = {}): Promise<PermissionState> {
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
      if (currentState === 'ready' || currentState === 'denied') {
        return Promise.resolve(currentState);
      }
      if (this.inFlight && this.inFlight.epoch === epoch && this.inFlight.userId === userId) {
        return this.inFlight.promise;
      }
    }

    this.activeEpoch = epoch;
    this.activeUserId = userId;
    this.stateSignal.set('loading');

    const promise = this.runDiscovery(userId, epoch).finally(() => {
      if (this.inFlight?.promise === promise) {
        this.inFlight = undefined;
      }
    });
    this.inFlight = { epoch, userId, promise };
    return promise;
  }

  refresh(): Promise<PermissionState> {
    return this.discover({ force: true });
  }

  /**
   * Evaluates a required administrative permission against authoritative current-user
   * permissions without issuing per-route administrative data probes.
   */
  async verifyGrant(
    grant: AdminPermission,
    options: { force?: boolean } = {},
  ): Promise<GrantVerificationOutcome> {
    const token = this.session.accessToken();
    const userId = this.session.account()?.id ?? '';
    const epoch = this.lifecycle.epoch();
    if (!token || !userId) return 'denied';

    const state = await this.discover({
      force: options.force ?? (this.stateSignal() === 'unknown' || this.stateSignal() === 'error'),
    });
    if (this.isStale(epoch, userId)) return 'denied';
    if (state === 'error') return 'error';
    if (state === 'denied') return 'denied';
    return this.hasPermission(grant) ? 'allowed' : 'denied';
  }

  invalidate(): void {
    this.inFlight = undefined;
    this.stateSignal.set('unknown');
    this.permissionsSignal.set([]);
    this.sourceSignal.set('none');
  }

  clear(): void {
    this.activeEpoch = -1;
    this.activeUserId = '';
    this.inFlight = undefined;
    this.stateSignal.set('unknown');
    this.permissionsSignal.set([]);
    this.sourceSignal.set('none');
  }

  private isStale(epoch: number, userId: string): boolean {
    return (
      this.lifecycle.epoch() !== epoch ||
      !this.session.accessToken() ||
      this.session.account()?.id !== userId
    );
  }

  private async runDiscovery(userId: string, epoch: number): Promise<PermissionState> {
    try {
      const result = await firstValueFrom(
        this.api.request('GET /api/v1/me/permissions', {
          context: new HttpContext().set(HANDLE_DENIAL, true),
        }),
      );
      if (this.isStale(epoch, userId)) return 'unknown';
      if (!result || typeof result.isAdmin !== 'boolean' || !Array.isArray(result.permissions)) {
        this.permissionsSignal.set([]);
        this.sourceSignal.set('none');
        this.stateSignal.set('error');
        return 'error';
      }
      const grants = normalizePermissions(result.permissions);
      this.permissionsSignal.set(grants);
      this.sourceSignal.set('me-permissions');
      this.stateSignal.set('ready');
      return 'ready';
    } catch (error) {
      if (this.isStale(epoch, userId)) return 'unknown';
      const mapped = mapApiError(error);
      this.permissionsSignal.set([]);
      this.sourceSignal.set('none');
      if (isDenialStatus(mapped.status)) {
        this.stateSignal.set('denied');
        return 'denied';
      }
      this.stateSignal.set('error');
      return 'error';
    }
  }
}
