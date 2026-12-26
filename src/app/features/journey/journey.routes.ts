import type { Routes } from '@angular/router';
import { authorize, unsavedChangesGuard, type RouteInfo } from '@core/auth/guards';
function screen(title: RouteInfo['title']) {
  const data: RouteInfo = { access: { kind: 'member' }, title, label: title, breadcrumb: title };
  return { data, title, canActivate: [authorize] };
}
const capsule = screen('memories.capsules');
const loadCapsule = () => import('./capsules.page').then((m) => m.CapsulesPage);
const editor = {
  ...capsule,
  loadComponent: loadCapsule,
  canDeactivate: [unsavedChangesGuard],
  data: { ...capsule.data, compose: true },
};
export const JOURNEY_ROUTES: Routes = [
  {
    path: 'journey',
    ...screen('memories.journey'),
    loadComponent: () => import('./journey.page').then((m) => m.JourneyPage),
  },
  {
    path: 'notifications',
    ...screen('memories.inbox'),
    loadComponent: () => import('./notifications.page').then((m) => m.NotificationsPage),
  },
  {
    path: 'journey/linked-book/:id',
    ...screen('memories.linkedBook'),
    loadComponent: () => import('./linked-book.page').then((m) => m.LinkedBookPage),
  },
  { path: 'capsules', ...capsule, loadComponent: loadCapsule },
  { path: 'capsules/new', ...editor },
  { path: 'capsules/:id/edit', ...editor },
  { path: 'capsules/:id', ...capsule, loadComponent: loadCapsule },
];
