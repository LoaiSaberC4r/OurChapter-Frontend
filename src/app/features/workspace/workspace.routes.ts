import type { Routes } from '@angular/router';
import { authorize, type RouteInfo } from '@core/auth/guards';

const info: RouteInfo = {
  access: { kind: 'member' },
  label: 'workspace.homeTitle',
  breadcrumb: 'workspace.homeTitle',
  title: 'workspace.homeTitle',
};

export const WORKSPACE_ROUTES: Routes = [
  {
    path: '',
    canActivate: [authorize],
    loadComponent: () => import('./dashboard.page').then((m) => m.DashboardPage),
    title: 'workspace.homeTitle',
    data: info,
  },
];
