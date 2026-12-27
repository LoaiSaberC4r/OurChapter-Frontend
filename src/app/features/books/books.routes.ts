import type { Routes } from '@angular/router';
import { authorize, unsavedChangesGuard, type RouteInfo } from '@core/auth/guards';
function route(
  path: string,
  title: RouteInfo['title'],
  loadComponent: Routes[number]['loadComponent'],
) {
  const data: RouteInfo = { access: { kind: 'member' }, label: title, title, breadcrumb: title };
  return {
    path,
    title,
    data: { ...data, documentScope: true },
    canActivate: [authorize],
    canDeactivate: [unsavedChangesGuard],
    loadComponent,
  };
}
export const BOOK_ROUTES: Routes = [
  route('', 'books.library', () => import('./library').then((m) => m.Library)),
  route('new', 'books.create', () => import('./wizard').then((m) => m.Wizard)),
  route(':id/studio', 'books.studio', () => import('./studio').then((m) => m.Studio)),
  route(':id/read', 'books.read', () => import('./reader').then((m) => m.Reader)),
  route(':id/versions', 'books.history', () => import('./versions').then((m) => m.Versions)),
  route(':id/export', 'books.export', () => import('./print').then((m) => m.Print)),
  route(':id', 'books.details', () => import('./details').then((m) => m.Details)),
];
