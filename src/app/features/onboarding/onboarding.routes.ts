import type { Routes } from '@angular/router';
import { authorize, type RouteInfo } from '@core/auth/guards';

const info: RouteInfo = {
  access: { kind: 'unpaired' },
  label: 'onboarding.title',
  breadcrumb: 'onboarding.title',
  title: 'onboarding.title',
};

export const ONBOARDING_ROUTES: Routes = [
  {
    path: '',
    canActivate: [authorize],
    loadComponent: () => import('./onboarding.page').then((m) => m.OnboardingPage),
    title: 'onboarding.title',
    data: info,
  },
];
