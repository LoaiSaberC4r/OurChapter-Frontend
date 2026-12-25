import type { Routes } from '@angular/router';
import { authorize, unsavedChangesGuard, type RouteInfo } from '@core/auth/guards';

const authInfo = (title: RouteInfo['title']): RouteInfo => ({
  access: { kind: 'auth' },
  label: title,
  breadcrumb: title,
  title,
});

const memberInfo = (title: RouteInfo['title']): RouteInfo => ({
  access: { kind: 'member' },
  label: title,
  breadcrumb: title,
  title,
});

export const SETTINGS_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'profile',
  },
  {
    path: 'profile',
    canActivate: [authorize],
    canDeactivate: [unsavedChangesGuard],
    loadComponent: () => import('./profile-settings.page').then((m) => m.ProfileSettingsPage),
    title: 'settings.profileTitle',
    data: authInfo('settings.profileTitle'),
  },
  {
    path: 'security',
    canActivate: [authorize],
    loadComponent: () => import('./security-settings.page').then((m) => m.SecuritySettingsPage),
    title: 'settings.securityTitle',
    data: authInfo('settings.securityTitle'),
  },
  {
    path: 'space',
    canActivate: [authorize],
    canDeactivate: [unsavedChangesGuard],
    loadComponent: () => import('./space-settings.page').then((m) => m.SpaceSettingsPage),
    title: 'settings.spaceTitle',
    data: memberInfo('settings.spaceTitle'),
  },
];
