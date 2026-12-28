import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import {
  catchError,
  defer,
  from,
  map,
  mergeMap,
  Observable,
  of,
  retry,
  takeUntil,
  throwError,
  timer,
} from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { ANONYMOUS, NO_RETRY, STREAM } from './api-context';
import { mapApiError } from './api-error';
import { ApiUrl } from './api-url';

function errorPayload(error: unknown): Observable<unknown> {
  // Revocation is synchronous. Do not race a cancelled private stream against Blob decoding.
  if (error instanceof HttpErrorResponse && [403, 404].includes(error.status)) return of(undefined);
  const body: unknown = error instanceof HttpErrorResponse ? error.error : undefined;
  if (
    body instanceof Blob &&
    body.size < 64 * 1024 &&
    /^application\/(?:problem\+)?json\b/i.test(body.type)
  ) {
    return from(body.text()).pipe(
      map((text): unknown => JSON.parse(text)),
      catchError(() => of(undefined)),
    );
  }
  return of(undefined);
}

export const apiInterceptor: HttpInterceptorFn = (request, next) => {
  if (!inject(ApiUrl).trusted(request.urlWithParams)) return next(request);
  const lifecycle = inject(Lifecycle);
  const anonymous = request.context.get(ANONYMOUS);
  const cancel = !anonymous && !request.url.endsWith('/auth/logout');
  const epoch = lifecycle.epoch();
  const cancelled = new Observable<void>((subscriber) => {
    if (cancel) return lifecycle.register(() => queueMicrotask(() => subscriber.next()));
    return undefined;
  });
  const safeRead =
    request.method === 'GET' && !request.context.get(NO_RETRY) && !request.context.get(STREAM);
  return defer(() => {
    if (cancel && lifecycle.epoch() !== epoch) throw new Error('Expired context');
    return next(request);
  }).pipe(
    retry({
      count: safeRead ? 2 : 0,
      delay: (error: unknown, attempt) => {
        const mapped = mapApiError(error);
        if (![429, 500, 502, 503, 504].includes(mapped.status)) return throwError(() => error);
        const baseDelay =
          mapped.retryAfterMs !== undefined
            ? Math.max(250, mapped.retryAfterMs) + Math.floor(Math.random() * 250)
            : 250 * 2 ** (attempt - 1) + Math.floor(Math.random() * 100);
        return timer(baseDelay);
      },
    }),
    catchError((error: unknown) =>
      errorPayload(error).pipe(mergeMap((body) => throwError(() => mapApiError(error, body)))),
    ),
    takeUntil(cancelled),
  );
};
