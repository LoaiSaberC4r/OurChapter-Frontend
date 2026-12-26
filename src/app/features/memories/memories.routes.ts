import type { Routes } from '@angular/router';
import { authorize, unsavedChangesGuard, type RouteInfo } from '@core/auth/guards';

const listInfo: RouteInfo = {
  access: { kind: 'member' },
  label: 'navigation.memories',
  breadcrumb: 'navigation.memories',
  title: 'memories.pageTitle',
};

const createInfo: RouteInfo = {
  access: { kind: 'member' },
  label: 'memories.composerCreateTitle',
  breadcrumb: 'memories.composerCreateTitle',
  title: 'memories.composerCreateTitle',
};

const editInfo: RouteInfo = {
  access: { kind: 'member' },
  label: 'memories.composerEditTitle',
  breadcrumb: 'memories.composerEditTitle',
  title: 'memories.composerEditTitle',
};

const detailInfo: RouteInfo = {
  access: { kind: 'member' },
  label: 'memories.detailTitle',
  breadcrumb: 'memories.detailTitle',
  title: 'memories.detailTitle',
};

// Static routes ('new') MUST stay ahead of parameterized routes (':id', ':id/edit').
export const RECOVERY_ROUTES: Routes = [
  {
    path: '',
    canActivate: [authorize],
    title: 'memories.recovery',
    data: {
      ...listInfo,
      title: 'memories.recovery',
      label: 'memories.recovery',
      breadcrumb: 'memories.recovery',
    },
    loadComponent: () => import('./recovery.page').then((m) => m.RecoveryPage),
  },
];
export const MEMORIES_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    canActivate: [authorize],
    loadComponent: () => import('./memories-list.page').then((m) => m.MemoriesListPage),
    title: listInfo.title,
    data: listInfo,
  },
  {
    path: 'new',
    pathMatch: 'full',
    canActivate: [authorize],
    canDeactivate: [unsavedChangesGuard],
    loadComponent: () => import('./memory-composer.page').then((m) => m.MemoryComposerPage),
    title: createInfo.title,
    data: createInfo,
  },
  {
    path: ':id/edit',
    canActivate: [authorize],
    canDeactivate: [unsavedChangesGuard],
    loadComponent: () => import('./memory-composer.page').then((m) => m.MemoryComposerPage),
    title: editInfo.title,
    data: editInfo,
  },
  {
    path: ':id',
    canActivate: [authorize],
    loadComponent: () => import('./memory-detail.page').then((m) => m.MemoryDetailPage),
    title: detailInfo.title,
    data: detailInfo,
  },
];
