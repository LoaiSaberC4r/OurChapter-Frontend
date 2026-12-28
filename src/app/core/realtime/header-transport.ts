import {
  AbortError,
  HttpClient,
  HttpError,
  HttpResponse,
  TimeoutError,
  type HttpRequest,
} from '@microsoft/signalr';

export function hubEndpoint(base: string, raw: string) {
  const url = new URL(raw),
    hub = new URL(base + '/live');
  if (
    url.origin !== hub.origin ||
    url.username ||
    url.password ||
    url.hash ||
    ![hub.pathname, hub.pathname + '/negotiate'].includes(url.pathname) ||
    Array.from(url.searchParams.keys()).some(
      (key) => !['id', '_', 'negotiateVersion', 'useStatefulReconnect'].includes(key),
    )
  )
    throw new Error('live.url');
  return url;
}

// LongPolling supports Authorization on negotiation, polls, sends and close. SignalR's normal
// fetch implementation follows redirects. Keep the bearer inside a validated API boundary.
export class HeaderTransport extends HttpClient {
  constructor(
    private readonly base: string,
    private readonly token: (closing: boolean) => string | null,
  ) {
    super();
  }
  override async send(request: HttpRequest) {
    const url = hubEndpoint(this.base, request.url ?? '');
    const closing = request.method === 'DELETE';
    const bearer = this.token(closing);
    if (!bearer) throw new HttpError('denied', 401);
    const abort = new AbortController();
    let timedOut = false;
    if (request.abortSignal?.aborted) throw new AbortError();
    if (request.abortSignal) request.abortSignal.onabort = () => abort.abort();
    const timeout = request.timeout
      ? setTimeout(() => {
          timedOut = true;
          abort.abort();
        }, request.timeout)
      : undefined;
    const headers = new Headers(request.headers);
    headers.set('Authorization', 'Bearer ' + bearer);
    headers.set(
      'Content-Type',
      typeof request.content === 'string' ? 'text/plain;charset=UTF-8' : 'application/octet-stream',
    );
    try {
      const response = await fetch(url, {
        method: request.method,
        headers,
        body: request.content,
        credentials: 'omit',
        signal: abort.signal,
        redirect: 'error',
        cache: 'no-store',
        referrerPolicy: 'no-referrer',
      });
      if (!response.ok) {
        const err = new HttpError('live.http', response.status) as HttpError & {
          retryAfterMs?: number;
        };
        const retry = response.headers.get('Retry-After');
        if (retry) {
          const ms = /^\d+$/.test(retry) ? Number(retry) * 1000 : Date.parse(retry) - Date.now();
          if (Number.isFinite(ms)) err.retryAfterMs = Math.max(500, Math.min(ms, 60_000));
        }
        throw err;
      }
      const data =
        request.responseType === 'arraybuffer'
          ? await response.arrayBuffer()
          : await response.text();
      if (!this.token(closing)) throw new HttpError('denied', 401);
      if (url.pathname.endsWith('/negotiate')) {
        if (typeof data !== 'string') throw new Error('live.negotiation');
        const reply: unknown = JSON.parse(data);
        if (
          !reply ||
          typeof reply !== 'object' ||
          'url' in reply ||
          'accessToken' in reply ||
          'error' in reply
        )
          throw new Error('live.negotiation');
      }
      return new HttpResponse(response.status, response.statusText, data);
    } catch (error) {
      if (timedOut) throw new TimeoutError();
      if (abort.signal.aborted) throw new AbortError();
      throw error;
    } finally {
      clearTimeout(timeout);
      if (request.abortSignal) request.abortSignal.onabort = null;
    }
  }
}
