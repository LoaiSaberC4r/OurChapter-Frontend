import type { Routes } from '@angular/router';
import { authorize, unsavedChangesGuard, type RouteInfo } from '@core/auth/guards';

const info: RouteInfo = {
  access: { kind: 'member' },
  label: 'navigation.media',
  breadcrumb: 'navigation.media',
  title: 'media.pageTitle',
};

export const MEDIA_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    canActivate: [authorize],
    canDeactivate: [unsavedChangesGuard],
    loadComponent: () => import('./media-library.page').then((m) => m.MediaLibraryPage),
    title: info.title,
    data: info,
  },
];
