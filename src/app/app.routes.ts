import type { Routes } from '@angular/router';
import { adminRouteCanMatch, type RouteInfo } from '@core/auth/guards';

const info = (title: RouteInfo['title']): RouteInfo => ({
  access: { kind: 'public' },
  label: title,
  breadcrumb: title,
  title,
});

const unavailable = () =>
  import('./layouts/public-shell/public-shell').then((m) => m.UnavailablePage);
const authLayout = () => import('./layouts/auth-shell/auth-shell').then((m) => m.AuthLayout);
const workspaceLayout = () =>
  import('./layouts/workspace-shell/workspace-layout').then((m) => m.WorkspaceLayout);
const adminLayout = () => import('./layouts/admin-shell/admin-layout').then((m) => m.AdminLayout);

export const routes: Routes = [
  {
    path: 'auth',
    loadComponent: authLayout,
    loadChildren: () => import('./features/auth/auth.routes').then((m) => m.AUTH_ROUTES),
  },
  {
    path: 'onboarding',
    loadComponent: authLayout,
    loadChildren: () =>
      import('./features/onboarding/onboarding.routes').then((m) => m.ONBOARDING_ROUTES),
  },
  {
    path: 'invite',
    loadComponent: authLayout,
    loadChildren: () =>
      import('./features/invitations/invitations.routes').then((m) => m.INVITATION_ROUTES),
  },
  {
    path: 'qr/:id',
    loadComponent: () => import('./features/books/scan.routes').then((m) => m.ScanPage),
    title: 'books.private',
    data: { ...info('books.private'), documentScope: true },
  },
  {
    path: 'app',
    loadComponent: workspaceLayout,
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'home',
      },
      {
        path: 'books',
        loadChildren: () => import('./features/books/books.routes').then((m) => m.BOOK_ROUTES),
      },
      {
        path: 'home',
        loadChildren: () =>
          import('./features/workspace/workspace.routes').then((m) => m.WORKSPACE_ROUTES),
      },
      {
        path: '',
        loadChildren: () =>
          import('./features/journey/journey.routes').then((m) => m.JOURNEY_ROUTES),
      },
      {
        path: 'categories',
        loadChildren: () =>
          import('./features/categories/categories.routes').then((m) => m.CATEGORIES_ROUTES),
      },
      {
        path: 'recovery',
        loadChildren: () =>
          import('./features/memories/memories.routes').then((m) => m.RECOVERY_ROUTES),
      },
      {
        path: 'memories',
        loadChildren: () =>
          import('./features/memories/memories.routes').then((m) => m.MEMORIES_ROUTES),
      },
      {
        path: 'media',
        loadChildren: () => import('./features/media/media.routes').then((m) => m.MEDIA_ROUTES),
      },
      {
        path: 'settings',
        loadChildren: () =>
          import('./features/settings/settings.routes').then((m) => m.SETTINGS_ROUTES),
      },
    ],
  },
  {
    path: 'admin',
    canMatch: [adminRouteCanMatch],
    loadComponent: adminLayout,
    loadChildren: () => import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES),
  },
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
