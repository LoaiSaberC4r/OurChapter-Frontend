import {
  HttpClient,
  HttpContext,
  HttpEventType,
  HttpHeaders,
  HttpParams,
  HttpResponse,
} from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { defer, filter, map, Observable, tap } from 'rxjs';
import {
  anonymous,
  binaryRequest,
  binaryResponse,
  emptyResponse,
  type ApiOperations,
  type OperationName,
} from '@generated/operations';
import { ANONYMOUS, NO_RETRY, STREAM } from './api-context';
import { ApiUrl } from './api-url';

export interface TransportOptions {
  context?: HttpContext;
  headers?: HttpHeaders;
  timeout?: number;
  maxBytes?: number;
}
export type ApiInput<K extends OperationName> = ApiOperations[K]['input'] & TransportOptions;
export type ApiOutput<K extends OperationName> = ApiOperations[K]['output'];
type ArgumentsOf<K extends OperationName> = object extends ApiOperations[K]['input']
  ? [options?: ApiInput<K>]
  : [options: ApiInput<K>];

interface RawOptions extends TransportOptions {
  path?: Record<string, string | number>;
  query?: Record<
    string,
    string | number | boolean | readonly (string | number | boolean)[] | undefined
  >;
  body?: unknown;
}

function expand(template: string, args: RawOptions) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => {
    const value = args.path?.[key];
    if (value === undefined || !/^[\w-]+$/.test(String(value)))
      throw new Error('Missing or invalid route parameter');
    return encodeURIComponent(String(value));
  });
}

@Injectable({ providedIn: 'root' })
export class ApiClient {
  private readonly http = inject(HttpClient);
  private readonly urls = inject(ApiUrl);

  request<K extends OperationName>(
    operation: K,
    ...args: ArgumentsOf<K>
  ): Observable<ApiOutput<K>> {
    return this.response<K>(operation, ...args).pipe(
      map((response) => {
        const value = response.body;
        if (value === null && !emptyResponse.has(operation))
          throw new Error('Missing response body');
        return value as ApiOutput<K>;
      }),
    );
  }

  response<K extends OperationName>(
    operation: K,
    ...args: ArgumentsOf<K>
  ): Observable<HttpResponse<ApiOutput<K>>> {
    return defer(() => {
      const options: RawOptions = args[0] ?? {};
      const split = operation.indexOf(' ');
      const method = operation.slice(0, split);
      const url = this.urls.build(expand(operation.slice(split + 1), options));
      const context = (options.context ?? new HttpContext()).set(
        ANONYMOUS,
        anonymous.has(operation),
      );
      const stream = binaryRequest.has(operation) || binaryResponse.has(operation);
      if (stream) context.set(STREAM, true).set(NO_RETRY, true);
      let params = new HttpParams();
      for (const [key, value] of Object.entries(options.query ?? {})) {
        if (value === undefined) continue;
        for (const item of Array.isArray(value) ? value : [value])
          params = params.append(key, item);
      }
      let headers = options.headers ?? new HttpHeaders();
      if (binaryRequest.has(operation) && !headers.has('Content-Type'))
        headers = headers.set('Content-Type', 'application/octet-stream');
      const common = {
        body: options.body,
        context,
        headers,
        params,
        observe: 'response' as const,
        redirect: 'error' as const,
        timeout: options.timeout ?? (stream ? 120_000 : 30_000),
        cache: 'no-store' as const,
        credentials: 'omit' as const,
      };
      // Problem Details can be larger than the requested byte range. Keep a
      // separate small error budget so a 403/404 still reaches invalidation.
      let budget = options.maxBytes;
      const response: Observable<HttpResponse<unknown>> = binaryResponse.has(operation)
        ? this.http
            .request(method, url, {
              ...common,
              responseType: 'blob',
              observe: 'events',
              reportProgress: true,
            })
            .pipe(
              tap((event) => {
                if (event.type === HttpEventType.ResponseHeader && !event.ok) budget = 65536;
                if (budget === undefined) return;
                if (
                  (event.type === HttpEventType.ResponseHeader &&
                    Number(event.headers.get('Content-Length')) > budget) ||
                  (event.type === HttpEventType.DownloadProgress && event.loaded > budget) ||
                  (event.type === HttpEventType.Response && (event.body?.size ?? 0) > budget)
                )
                  throw new RangeError('Response exceeds byte budget');
              }),
              filter((event): event is HttpResponse<Blob> => event.type === HttpEventType.Response),
            )
        : this.http.request<unknown>(method, url, { ...common, responseType: 'json' });
      return response.pipe(
        map((result) => {
          const location = result.headers.get('Location');
          if (location !== null) this.urls.location(location);
          if (result.redirected) throw new Error('Redirected API response');
          return result as HttpResponse<ApiOutput<K>>;
        }),
      );
    });
  }
}
