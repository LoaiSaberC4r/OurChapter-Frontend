import { inject } from '@angular/core';
import { Router, type CanActivateFn, type CanDeactivateFn, type CanMatchFn } from '@angular/router';
import type { MessageKey } from '@core/i18n/i18n';
import {
  defaultAuthenticatedRoute,
  isKnownAdminPath,
  NavigationResolver,
  safeReturn,
} from './navigation-resolver';
import { AdminPermissionsService, isAdminPermission, type AdminPermission } from './permissions';
import { SessionCoordinator, type Membership } from './session';

export { defaultAuthenticatedRoute, safeReturn };

export type Access =
  | { kind: 'public' | 'guest' | 'auth' | 'unpaired' | 'member' }
  | { kind: 'admin'; grant?: AdminPermission };

export type RouteInfo = {
  access: Access;
  label: MessageKey;
  breadcrumb: MessageKey;
  title: MessageKey;
};

export interface HasUnsavedChanges {
  canDeactivate(): boolean | Promise<boolean>;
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

function loginRedirect(router: Router, session: SessionCoordinator, url: string) {
  const safe = safeReturn(url);
  const queryParams: Record<string, string> = {};
  if (safe !== '/') queryParams['returnUrl'] = safe;
  if (session.state() === 'reauth-required') queryParams['reason'] = 'expired';
  return router.createUrlTree(['/auth/login'], { queryParams });
}

/**
 * Prevents loading lazy Admin Portal feature bundles for unauthenticated visitors
 * or invalid `/admin/*` paths. Valid admin paths redirect unauthenticated users to
 * `/auth/login?returnUrl=...`; unknown admin paths fall through to `/unavailable`.
 */
export const adminRouteCanMatch: CanMatchFn = (_route, segments) => {
  const subPath = segments
    .slice(1)
    .map((s) => s.path)
    .join('/');
  if (!isKnownAdminPath(subPath)) return false;

  const session = inject(SessionCoordinator);
  if (!session.accessToken()) {
    const router = inject(Router);
    const target = subPath ? `/admin/${subPath}` : '/admin';
    return loginRedirect(router, session, target);
  }
  return true;
};

export const authorize: CanActivateFn = async (route, state) => {
  const router = inject(Router);
  const session = inject(SessionCoordinator);
  const permissions = inject(AdminPermissionsService);
  const resolver = inject(NavigationResolver);
  const access: Access | undefined = route.data['access'];
  const unavailable = router.parseUrl('/unavailable');
  if (!access) return unavailable;
  if (access.kind === 'public') return true;
  if (access.kind === 'guest') {
    if (!session.accessToken()) return true;
    if (session.membership().kind === 'unknown') await session.revalidate();
    const member = session.membership();
    if ('user' in member) {
      if (permissions.isAdmin()) {
        if (!permissions.isFresh()) {
          const target = await resolver.resolvePostAuthDestination({
            consumeTransientHandoffs: false,
          });
          return router.parseUrl(target);
        }
        return router.parseUrl(resolver.adminLandingRoute() ?? '/admin');
      }
      if (member.kind === 'unpaired' && !permissions.isFresh()) {
        const target = await resolver.resolvePostAuthDestination({
          consumeTransientHandoffs: false,
        });
        return router.parseUrl(target);
      }
      return router.parseUrl(defaultAuthenticatedRoute(member));
    }
    return true;
  }
  if (!session.accessToken()) {
    return loginRedirect(router, session, state?.url ?? '/');
  }
  if (!(await session.revalidate())) {
    if (!session.accessToken()) return loginRedirect(router, session, state?.url ?? '/');
    return unavailable;
  }
  const membership = session.membership();
  if (access.kind === 'member') {
    if (membership.kind === 'pending' || membership.kind === 'active') return true;
    if (membership.kind === 'unpaired') {
      if (permissions.state() === 'error') {
        return router.parseUrl('/admin/access-denied?reason=unavailable');
      }
      if (permissions.isAdmin()) {
        if (!permissions.isFresh()) {
          const refreshed = await permissions.discover();
          if (refreshed === 'error') {
            return router.parseUrl('/admin/access-denied?reason=unavailable');
          }
          if (!permissions.isAdmin()) {
            return router.parseUrl('/onboarding');
          }
        }
        return router.parseUrl(resolver.adminLandingRoute() ?? '/admin');
      }
      return router.parseUrl('/onboarding');
    }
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

  // Admin entry / access-denied routes require an authenticated session and resolve locally.
  if (!access.grant) return 'user' in membership || unavailable;

  if (!isAdminPermission(access.grant)) return unavailable;

  // Evaluate required grant against authoritative current-user permissions (GET /api/v1/me/permissions).
  const outcome = await permissions.verifyGrant(access.grant);
  if (outcome === 'allowed') return true;
  if (outcome === 'error') return router.parseUrl('/admin/access-denied?reason=unavailable');
  return router.parseUrl('/admin/access-denied');
};

export const unsavedChangesGuard: CanDeactivateFn<HasUnsavedChanges> = (component) =>
  component?.canDeactivate ? component.canDeactivate() : true;
