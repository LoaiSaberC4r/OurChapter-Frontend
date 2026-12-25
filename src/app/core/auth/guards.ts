import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiClient } from '@core/http/api-client';
import type { MessageKey } from '@core/i18n/i18n';
import { SessionCoordinator, type Membership } from './session';
import { Lifecycle } from './lifecycle';
const grantReads = {
  'platform.read': 'GET /api/v1/admin/statistics',
  'catalog.manage': 'GET /api/v1/admin/catalog',
  'permissions.manage': 'GET /api/v1/admin/permissions',
  'accounts.manage': 'GET /api/v1/admin/accounts',
  'audit.read': 'GET /api/v1/admin/audit',
  'couples.read': 'GET /api/v1/admin/couples',
  'jobs.manage': 'GET /api/v1/admin/jobs',
  'settings.manage': 'GET /api/v1/admin/settings',
  'storage.manage': 'GET /api/v1/admin/storage/health',
  'security.read': 'GET /api/v1/admin/security',
  'support.manage': 'GET /api/v1/admin/support',
  'backup.manage': 'GET /api/v1/admin/backups',
} as const;
type Access =
  | { kind: 'public' | 'auth' | 'unpaired' | 'member' }
  | { kind: 'admin'; grant: keyof typeof grantReads };
export type RouteInfo = {
  access: Access;
  label: MessageKey;
  breadcrumb: MessageKey;
  title: MessageKey;
};
export function safeReturn(value: string | null): string {
  if (!value || value.length > 512 || !/^\/(?!\/)[a-zA-Z0-9/_-]*(?:[?#].*)?$/.test(value))
    return '/';
  const path = value.split(/[?#]/)[0] ?? '/';
  if (/\/\//.test(path) || /(?:^|\/)(?:invite|qr|reset|verify|auth|dev)(?:\/|$)/i.test(path))
    return '/';
  return path;
}
export function allowed(kind: Access['kind'], context: Membership) {
  switch (kind) {
    case 'public':
      return true;
    case 'member':
      return context.kind === 'pending' || context.kind === 'active';
    case 'unpaired':
      return context.kind === 'unpaired';
    case 'auth':
      return 'user' in context;
    case 'admin':
      return false;
  }
}
export const authorize: CanActivateFn = async (route) => {
  const router = inject(Router);
  const session = inject(SessionCoordinator);
  const api = inject(ApiClient);
  const life = inject(Lifecycle);
  const access: Access | undefined = route.data['access'];
  const unavailable = router.parseUrl('/unavailable');
  if (!access) return unavailable;
  if (access.kind === 'public') return true;
  if (!(await session.revalidate())) return unavailable;
  if (access.kind !== 'admin') return allowed(access.kind, session.membership()) || unavailable;
  // Permissions are read from the server on every check. The JWT contains no grants.
  const epoch = life.epoch();
  try {
    const read = grantReads[access.grant];
    if (!read) return unavailable;
    await firstValueFrom(api.request(read, {}));
    return life.epoch() === epoch || unavailable;
  } catch {
    return unavailable;
  }
};
