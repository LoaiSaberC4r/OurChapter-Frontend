import type { Routes } from '@angular/router';
import type { RouteInfo } from '@core/auth/guards';

const publicInfo = (title: RouteInfo['title']): RouteInfo => ({
  access: { kind: 'public' },
  label: title,
  breadcrumb: title,
  title,
});

export const INVITATION_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./invite-landing.page').then((m) => m.InviteLandingPage),
    title: 'auth.inviteLandingTitle',
    data: publicInfo('auth.inviteLandingTitle'),
  },
  {
    path: ':token',
    loadComponent: () => import('./invite-landing.page').then((m) => m.InviteLandingPage),
    title: 'auth.inviteLandingTitle',
    data: publicInfo('auth.inviteLandingTitle'),
  },
];
