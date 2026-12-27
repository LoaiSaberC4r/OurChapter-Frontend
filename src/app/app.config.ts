import { type ApplicationRef, ErrorHandler } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  BaseRouteReuseStrategy,
  RouteReuseStrategy,
  type ActivatedRouteSnapshot,
  provideRouter,
  TitleStrategy,
  withInMemoryScrolling,
  type Routes,
} from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { API_BASE, config } from '@core/config/config';
import { applyDirection, initialLocale, MESSAGES, messages } from '@core/i18n/i18n';
import { LocalizedTitle } from '@core/i18n/titles';
import { authInterceptor } from '@core/auth/interceptor';
import { apiInterceptor } from '@core/http/api-interceptor';
import { App } from './app';
import { routes } from './app.routes';

// A private document must never inherit another route's subscription or draft.
class ScopedRoutes extends BaseRouteReuseStrategy {
  override shouldReuseRoute(next: ActivatedRouteSnapshot, current: ActivatedRouteSnapshot) {
    return (
      super.shouldReuseRoute(next, current) &&
      (!next.data['documentScope'] || next.paramMap.get('id') === current.paramMap.get('id'))
    );
  }
}
function fallback(ar: boolean) {
  const container = document.createElement('main');
  container.className = 'startup-error';
  const title = document.createElement('h1');
  title.textContent = ar ? 'تعذّر فتح OurChapter' : 'OurChapter could not start';
  const explanation = document.createElement('p');
  explanation.textContent = ar
    ? 'تعذّر تحميل إعدادات التطبيق. تحقق من الاتصال ثم أعد المحاولة.'
    : 'The app settings could not be loaded. Check your connection and try again.';
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = ar ? 'حاول مرة أخرى' : 'Try again';
  button.onclick = () => location.reload();
  container.append(title, explanation, button);
  document.body.replaceChildren(container);
  button.focus();
}
class PrivateErrorHandler implements ErrorHandler {
  handleError() {
    console.error('OurChapter encountered an unexpected error.');
  }
}
export async function start(extras?: {
  routes: Routes;
  namespaces: string[];
}): Promise<ApplicationRef | undefined> {
  const locale = initialLocale();
  applyDirection(document, locale);
  try {
    const [base, dictionary] = await Promise.all([config(!!extras), messages(extras?.namespaces)]);
    return await bootstrapApplication(App, {
      providers: [
        { provide: API_BASE, useValue: base },
        { provide: MESSAGES, useValue: dictionary },
        { provide: RouteReuseStrategy, useClass: ScopedRoutes },
        { provide: TitleStrategy, useClass: LocalizedTitle },
        { provide: ErrorHandler, useClass: PrivateErrorHandler },
        provideHttpClient(withInterceptors([apiInterceptor, authInterceptor])),
        provideRouter(
          [...(extras?.routes ?? []), ...routes],
          withInMemoryScrolling({
            scrollPositionRestoration: 'enabled',
            anchorScrolling: 'enabled',
          }),
        ),
      ],
    });
  } catch {
    fallback(locale === 'ar');
    return undefined;
  }
}
