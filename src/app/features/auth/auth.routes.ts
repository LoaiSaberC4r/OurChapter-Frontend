import type { Routes } from '@angular/router';
import { authorize, type RouteInfo } from '@core/auth/guards';

const guestInfo = (title: RouteInfo['title']): RouteInfo => ({
  access: { kind: 'guest' },
  label: title,
  breadcrumb: title,
  title,
});

const publicInfo = (title: RouteInfo['title']): RouteInfo => ({
  access: { kind: 'public' },
  label: title,
  breadcrumb: title,
  title,
});

export const AUTH_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./living-book-shell').then((m) => m.LivingBookShell),
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'login',
      },
      {
        path: 'register',
        canActivate: [authorize],
        loadComponent: () => import('./register.page').then((m) => m.RegisterPage),
        title: 'auth.registerTitle',
        data: guestInfo('auth.registerTitle'),
      },
      {
        path: 'verify',
        loadComponent: () => import('./verify.page').then((m) => m.VerifyPage),
        title: 'auth.verifyTitle',
        data: publicInfo('auth.verifyTitle'),
      },
      {
        path: 'login',
        canActivate: [authorize],
        loadComponent: () => import('./login.page').then((m) => m.LoginPage),
        title: 'auth.loginTitle',
        data: guestInfo('auth.loginTitle'),
      },
      {
        path: '2fa',
        canActivate: [authorize],
        loadComponent: () => import('./two-factor.page').then((m) => m.TwoFactorPage),
        title: 'auth.twoFactorTitle',
        data: guestInfo('auth.twoFactorTitle'),
      },
      {
        path: 'reset',
        loadComponent: () => import('./reset.page').then((m) => m.ResetPage),
        title: 'auth.resetTitle',
        data: publicInfo('auth.resetTitle'),
      },
    ],
  },
];
