import type { Routes } from '@angular/router';

export const CATALOG_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'ui-catalog.title',
    loadComponent: () => import('./catalog').then((m) => m.Catalog),
  },
  ...['auth', 'workspace', 'memories', 'books', 'create', 'studio', 'reader', 'admin'].map(
    (path) => ({
      path,
      title: ['memories', 'books', 'create'].includes(path)
        ? 'navigation.' + path
        : 'ui-catalog.' + path,
      loadComponent: () => import('./examples').then((m) => m.Examples),
    }),
  ),
];
