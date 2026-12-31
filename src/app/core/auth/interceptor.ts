import { inject } from '@angular/core';
import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { catchError, from, mergeMap, throwError, map } from 'rxjs';
import { ApiUrl } from '@core/http/api-url';
import { API_BASE } from '@core/config/config';
import {
  ANONYMOUS,
  HANDLE_DENIAL,
  NO_RETRY,
  REFRESH_MEDIA_READ,
  STREAM,
} from '@core/http/api-context';
import { I18n } from '@core/i18n/i18n';
import { Lifecycle } from './lifecycle';
import { AdminPermissionsService } from './permissions';
import { SessionCoordinator } from './session';

function problemCode(error: HttpErrorResponse): string | undefined {
  const body: unknown = error.error;
  if (body && typeof body === 'object' && 'code' in body && typeof body.code === 'string') {
    return body.code;
  }
  return undefined;
}

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const urls = inject(ApiUrl);
  const headers = request.headers.delete('Authorization');
  if (!urls.trusted(request.urlWithParams)) return next(request.clone({ headers }));
  const session = inject(SessionCoordinator);
  const lifecycle = inject(Lifecycle);
  const permissions = inject(AdminPermissionsService, { optional: true });
  const epoch = lifecycle.epoch();
  const generation = session.generation();
  const suffix = new URL(request.url).pathname.slice(new URL(inject(API_BASE)).pathname.length);
  const anonymous =
    request.context.get(ANONYMOUS) ||
    /^\/auth\/(?:register|login|refresh|(?:verify|reset)\/(?:request|confirm))\/?$/i.test(suffix);
  const logout = request.url === urls.build('auth/logout');
  const handleDenial = request.context.get(HANDLE_DENIAL);
  const language = inject(I18n).locale();
  function send(replay: boolean): ReturnType<typeof next> {
    const token = anonymous ? null : session.accessToken();
    const local = headers.set('Accept-Language', language);
    const req = request.clone({
      headers: token ? local.set('Authorization', 'Bearer ' + token) : local,
      redirect: 'error',
      credentials: 'omit',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
    });
    if (anonymous || !token || logout) return next(req);
    return next(req).pipe(
      map((event) => {
        if (lifecycle.epoch() !== epoch) throw new Error('stale');
        return event;
      }),
      catchError((error: unknown) => {
        if (error instanceof HttpErrorResponse && lifecycle.epoch() === epoch) {
          if (error.status === 403 && handleDenial && /^\/admin(?:\/|$)/i.test(suffix)) {
            permissions?.handleAdminDenial();
          }
          if ((error.status === 403 || error.status === 404) && !handleDenial) session.deny();
          if (error.status === 401) {
            if (problemCode(error) === 'auth.two_factor_required') {
              return throwError(() => error);
            }
            if (replay) {
              session.expire();
              return throwError(() => error);
            }
            // A credential challenge may itself be denied (e.g. wrong current password or TOTP).
            // Replaying a write, even with fresh credentials, is a caller decision.
            // Idempotent read-only protected media range reads opt in via REFRESH_MEDIA_READ so
            // long video/audio playback refreshes expired access tokens transparently.
            const refreshableMediaRead =
              request.method === 'GET' && request.context.get(REFRESH_MEDIA_READ);
            if (
              !refreshableMediaRead &&
              (request.method !== 'GET' ||
                request.context.get(NO_RETRY) ||
                request.context.get(STREAM))
            ) {
              if (handleDenial && problemCode(error) === 'auth.denied') {
                return throwError(() => error);
              }
              if (handleDenial && problemCode(error) === 'http.401') {
                session.expire();
                return throwError(() => error);
              }
              // A denied non-replayable operation must also release existing private views.
              session.deny();
              return throwError(() => error);
            }
            return from(session.refresh(generation)).pipe(
              mergeMap((ok) =>
                ok && epoch === lifecycle.epoch() ? send(true) : throwError(() => error),
              ),
            );
          }
        }
        return throwError(() => error);
      }),
    );
  }
  return send(false);
};
