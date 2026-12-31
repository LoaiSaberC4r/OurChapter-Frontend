import { inject, Injectable } from '@angular/core';
import { AdminPermissionsService } from './permissions';
import { ScanReturn } from './scan-return';
import { SessionCoordinator, type Membership } from './session';

const VALID_ADMIN_SEGMENTS = new Set<string>([
  '',
  'dashboard',
  'accounts',
  'permissions',
  'couples',
  'catalog',
  'catalog/categories',
  'catalog/templates',
  'catalog/themes',
  'catalog/space-themes',
  'catalog/fonts',
  'catalog/frames',
  'catalog/stickers',
  'catalog/decorations',
  'catalog/backgrounds',
  'settings',
  'jobs',
  'storage',
  'backups',
  'security',
  'support',
  'audit',
  'health',
  'search',
  'access-denied',
]);

export function isKnownAdminPath(subPath: string): boolean {
  const normalized = subPath.replace(/^\/+|\/+$/g, '');
  return VALID_ADMIN_SEGMENTS.has(normalized);
}

export function safeReturn(value: string | null): string {
  if (!value || value.length > 512 || !/^\/(?!\/)[a-zA-Z0-9/_-]*(?:[?#].*)?$/.test(value))
    return '/';
  const path = value.split(/[?#]/)[0] ?? '/';
  if (
    /\/\//.test(path) ||
    /(?:^|\/)(?:invite|qr|reset|verify|auth|dev|unavailable)(?:\/|$)/i.test(path) ||
    path === '/admin/access-denied'
  )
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
  if (path.startsWith('/admin')) {
    const sub = path.slice('/admin'.length);
    if (!isKnownAdminPath(sub)) return '/';
    return path;
  }
  return path;
}

export function defaultAuthenticatedRoute(
  context: Membership,
  adminLandingRoute?: string | null,
): string {
  if (adminLandingRoute && 'user' in context) return adminLandingRoute;
  if (context.kind === 'pending' || context.kind === 'active') return '/app/home';
  if (context.kind === 'unpaired') return '/onboarding';
  return '/unavailable';
}

export interface PostAuthNavigationOptions {
  readonly returnUrl?: string | null;
  readonly preferAdmin?: boolean;
  readonly consumeTransientHandoffs?: boolean;
}

@Injectable({ providedIn: 'root' })
export class NavigationResolver {
  private readonly session = inject(SessionCoordinator);
  private readonly permissions = inject(AdminPermissionsService);
  private readonly scan = inject(ScanReturn);

  adminLandingRoute(): string | null {
    if (!this.permissions.isAdmin()) return null;
    return this.permissions.firstAuthorizedRoute() ?? '/admin';
  }

  syncLandingRoute(): string {
    const membership = this.session.membership();
    if (!('user' in membership)) return '/unavailable';
    return defaultAuthenticatedRoute(membership, this.adminLandingRoute());
  }

  async resolvePostAuthDestination(options: PostAuthNavigationOptions = {}): Promise<string> {
    const membership = this.session.membership();
    if (!('user' in membership)) return '/unavailable';

    const consume = options.consumeTransientHandoffs ?? true;
    if (consume && this.session.pendingInvite()) {
      return '/invite';
    }

    const isMember = membership.kind === 'pending' || membership.kind === 'active';
    if (consume && isMember) {
      const scanId = this.scan.take();
      if (scanId) return `/qr/${scanId}`;
    }

    const safeTarget = safeReturn(options.returnUrl ?? null);
    const wantsAdmin =
      !!options.preferAdmin || safeTarget === '/admin' || safeTarget.startsWith('/admin/');

    const permState = await this.permissions.discover();

    // Never redirect unpaired accounts into onboarding on a temporary permission
    // discovery failure — the account may be a dedicated administrator.
    if (permState === 'error') {
      if (wantsAdmin || membership.kind === 'unpaired') {
        return '/admin/access-denied?reason=unavailable';
      }
      if (safeTarget.startsWith('/app/')) return safeTarget;
      return '/app/home';
    }

    if (wantsAdmin) {
      if (this.permissions.isAdmin()) {
        if (safeTarget.startsWith('/admin/') && safeTarget !== '/admin/access-denied') {
          return safeTarget;
        }
        return this.permissions.firstAuthorizedRoute() ?? '/admin';
      }
      return '/admin/access-denied';
    }

    if (safeTarget !== '/') {
      if (
        safeTarget === '/onboarding' &&
        membership.kind === 'unpaired' &&
        !this.permissions.isAdmin()
      ) {
        return '/onboarding';
      }
      if (
        safeTarget.startsWith('/app/settings/profile') ||
        safeTarget.startsWith('/app/settings/security')
      ) {
        return safeTarget;
      }
      if (safeTarget.startsWith('/app/') && isMember) {
        return safeTarget;
      }
    }

    return defaultAuthenticatedRoute(membership, this.adminLandingRoute());
  }
}
