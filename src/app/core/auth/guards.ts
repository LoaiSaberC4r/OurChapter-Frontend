import { inject } from '@angular/core';
import { Router, type CanActivateFn, type CanDeactivateFn } from '@angular/router';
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

export type Access =
  | { kind: 'public' | 'guest' | 'auth' | 'unpaired' | 'member' }
  | { kind: 'admin'; grant: keyof typeof grantReads };

export type RouteInfo = {
  access: Access;
  label: MessageKey;
  breadcrumb: MessageKey;
  title: MessageKey;
};

export interface HasUnsavedChanges {
  canDeactivate(): boolean | Promise<boolean>;
}

export function safeReturn(value: string | null): string {
  if (!value || value.length > 512 || !/^\/(?!\/)[a-zA-Z0-9/_-]*(?:[?#].*)?$/.test(value))
    return '/';
  const path = value.split(/[?#]/)[0] ?? '/';
  if (/\/\//.test(path) || /(?:^|\/)(?:invite|qr|reset|verify|auth|dev)(?:\/|$)/i.test(path))
    return '/';
  if (path === '/app/memories') {
    const raw = new URLSearchParams(value.split('#')[0]?.split('?')[1] ?? '');
    const allowed: Record<string, RegExp> = {
      filters: /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i,
      page: /^\d{1,7}$/,
      offset: /^\d{1,7}$/,
      count: /^\d{1,2}$/,
      view: /^(?:gallery|timeline|category|book)$/,
      sort: /^(?:newest|oldest|created|title)$/,
      favorite: /^(?:personal|shared)$/,
    };
    const safe = new URLSearchParams();
    for (const [key, pattern] of Object.entries(allowed)) {
      const part = raw.get(key);
      if (part && pattern.test(part)) safe.set(key, part);
    }
    if (safe.size) return path + '?' + safe.toString();
  }
  return path;
}

export function allowed(kind: Access['kind'], context: Membership) {
  switch (kind) {
    case 'public':
    case 'guest':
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

export function defaultAuthenticatedRoute(context: Membership): string {
  if (context.kind === 'pending' || context.kind === 'active') return '/app/home';
  if (context.kind === 'unpaired') return '/onboarding';
  return '/unavailable';
}

function loginRedirect(router: Router, session: SessionCoordinator, url: string) {
  const safe = safeReturn(url);
  const queryParams: Record<string, string> = {};
  if (safe !== '/') queryParams['returnUrl'] = safe;
  if (session.state() === 'reauth-required') queryParams['reason'] = 'expired';
  return router.createUrlTree(['/auth/login'], { queryParams });
}

export const authorize: CanActivateFn = async (route, state) => {
  const router = inject(Router);
  const session = inject(SessionCoordinator);
  const api = inject(ApiClient);
  const life = inject(Lifecycle);
  const access: Access | undefined = route.data['access'];
  const unavailable = router.parseUrl('/unavailable');
  if (!access) return unavailable;
  if (access.kind === 'public') return true;
  if (access.kind === 'guest') {
    if (!session.accessToken()) return true;
    if (session.membership().kind === 'unknown') await session.revalidate();
    const member = session.membership();
    if ('user' in member) return router.parseUrl(defaultAuthenticatedRoute(member));
    return true;
  }
  if (!session.accessToken()) {
    if (access.kind === 'admin') return unavailable;
    return loginRedirect(router, session, state?.url ?? '/');
  }
  if (!(await session.revalidate())) {
    if (access.kind === 'admin') return unavailable;
    if (!session.accessToken()) return loginRedirect(router, session, state?.url ?? '/');
    return unavailable;
  }
  const membership = session.membership();
  if (access.kind === 'member') {
    if (membership.kind === 'pending' || membership.kind === 'active') return true;
    if (membership.kind === 'unpaired') return router.parseUrl('/onboarding');
    return unavailable;
  }
  if (access.kind === 'unpaired') {
    if (membership.kind === 'unpaired') return true;
    if (membership.kind === 'pending' || membership.kind === 'active')
      return router.parseUrl('/app/home');
    return unavailable;
  }
  if (access.kind === 'auth') return allowed('auth', membership) || unavailable;
  if (access.kind !== 'admin') return unavailable;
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

export const unsavedChangesGuard: CanDeactivateFn<HasUnsavedChanges> = (component) =>
  component?.canDeactivate ? component.canDeactivate() : true;
