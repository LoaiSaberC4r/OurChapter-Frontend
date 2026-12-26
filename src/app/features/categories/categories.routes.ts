import type { Routes } from '@angular/router';
import { authorize, type RouteInfo } from '@core/auth/guards';

const info: RouteInfo = {
  access: { kind: 'member' },
  label: 'navigation.categories',
  breadcrumb: 'navigation.categories',
  title: 'categories.pageTitle',
};

export const CATEGORIES_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    canActivate: [authorize],
    loadComponent: () => import('./categories.page').then((m) => m.CategoriesPage),
    title: info.title,
    data: info,
  },
];
