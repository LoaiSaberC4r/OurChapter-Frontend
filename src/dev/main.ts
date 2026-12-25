import { Router, type Routes } from '@angular/router';
import { start } from '../app/app.config';
import { SessionCoordinator } from '@core/auth/session';
import type { Credentials } from '@core/auth/auth-api';
import { ApiClient } from '@core/http/api-client';
import { firstValueFrom } from 'rxjs';
const devRoutes: Routes = [
  {
    path: 'dev/catalog',
    loadChildren: () => import('./catalog/catalog.routes').then((m) => m.CATALOG_ROUTES),
  },
  {
    path: 'dev/transport',
    loadComponent: () => import('./transport/transport-proof').then((m) => m.TransportProof),
  },
  {
    path: 'dev/studio',
    loadComponent: () => import('./studio/studio-proof').then((m) => m.StudioProof),
    canDeactivate: [
      (component, route, current, next) =>
        import('./studio/studio-proof').then((m) => m.studioExit(component, route, current, next)),
    ],
  },
];
void start({ routes: devRoutes, namespaces: ['ui-catalog', 'proof', 'transport'] }).then((app) => {
  if (!app) return;
  const session = app.injector.get(SessionCoordinator);
  const router = app.injector.get(Router);
  const client = app.injector.get(ApiClient);
  Object.defineProperty(window, 'ocProof', {
    value: {
      login: (body: Credentials) => session.login(body),
      logout: () => session.logout(),
      refresh: () => session.refresh(session.generation()),
      revalidate: () => session.revalidate(),
      cooperate: (epoch: string) => session.cooperate(epoch),
      epoch: () => session.cooperationId(),
      state: () => session.state(),
      context: () => session.membership().kind,
      read: () =>
        firstValueFrom(client.request('GET /api/v1/account')).then(
          () => true,
          () => false,
        ),
      navigate: (path: string) => router.navigateByUrl(path),
    },
  });
});
