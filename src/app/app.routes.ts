import type { Routes } from '@angular/router';
import type { RouteInfo } from '@core/auth/guards';
const info = (title: RouteInfo['title']): RouteInfo => ({
  access: { kind: 'public' },
  label: title,
  breadcrumb: title,
  title,
});
const unavailable = () =>
  import('./layouts/public-shell/public-shell').then((m) => m.UnavailablePage);
export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./layouts/public-shell/public-shell').then((m) => m.PublicShell),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () =>
          import('./layouts/public-shell/public-shell').then((m) => m.LandingPage),
        title: 'common.title',
        data: info('common.title'),
      },
      {
        path: 'unavailable',
        loadComponent: unavailable,
        title: 'common.unavailable',
        data: info('common.unavailable'),
      },
      {
        path: '**',
        loadComponent: unavailable,
        title: 'common.unavailable',
        data: info('common.unavailable'),
      },
    ],
  },
];
