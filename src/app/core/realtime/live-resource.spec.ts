import { afterEach, describe, expect, it, vi } from 'vitest';
import { HeaderTransport, hubEndpoint } from './header-transport';
import { hint } from './live-resource';

const base = 'https://api.example.test/prefix/api/v1';
afterEach(() => vi.unstubAllGlobals());

describe('header-only SignalR transport', () => {
  it('rejects URL credentials, forbidden redirects, alternate paths and extra query keys', () => {
    expect(hubEndpoint(base, base + '/live?id=x&_=1').pathname).toBe('/prefix/api/v1/live');
    for (const url of [
      base + '/live?access_token=secret',
      base + '/live/negotiate?token=x',
      base + '/live/#fragment',
      base + '/auth',
      base.replace('api.', 'a@api.') + '/live',
      'https://evil.test/live',
    ]) {
      expect(() => hubEndpoint(base, url)).toThrow();
    }
  });
  it('confines all requests to the hub and rejects negotiation redirects before following them', async () => {
    let calls = 0;
    vi.stubGlobal('fetch', async (url: URL, options: RequestInit) => {
      calls++;
      expect(url.searchParams.has('access_token')).toBe(false);
      expect(options.redirect).toBe('error');
      expect(options.credentials).toBe('omit');
      expect(options.cache).toBe('no-store');
      expect(new Headers(options.headers).has('Authorization')).toBe(true);
      return new Response(JSON.stringify({ url: 'https://untrusted.example.test/' }), {
        status: 200,
      });
    });
    const http = new HeaderTransport(base, () => 'fixture');
    await expect(http.post(base + '/live/negotiate?negotiateVersion=1')).rejects.toThrow(
      'live.negotiation',
    );
    expect(calls).toBe(1);
  });
  it('drops a pending poll result on session rotation or access loss', async () => {
    let authorized = true;
    vi.stubGlobal('fetch', async () => {
      authorized = false;
      return new Response('data');
    });
    const http = new HeaderTransport(base, () => (authorized ? 'fixture' : null));
    await expect(http.get(base + '/live?id=cid')).rejects.toMatchObject({ statusCode: 401 });
    await expect(http.post(base + '/live?id=cid')).rejects.toMatchObject({ statusCode: 401 });
  });
  it('deduplicates versions, isolates resources and treats presence separately from interaction hints', () => {
    const resource = { id: 'A', kind: 'memory' as const, version: 5 };
    expect(hint(resource, 'B', 6, 'updated')).toBe('ignore');
    expect(hint(resource, 'A', 0, 'joined')).toBe('presence');
    expect(hint(resource, 'A', 0, 'left')).toBe('presence');
    expect(hint(resource, 'A', 5, 'updated')).toBe('ignore');
    expect(hint(resource, 'A', 5, 'comment')).toBe('refresh');
    expect(hint(resource, 'A', 8, 'updated')).toBe('refresh');
    expect(hint(resource, 'A', Number.NaN, 'updated')).toBe('ignore');
  });
  it('propagates Retry-After on 429 SignalR hub rejections', async () => {
    vi.stubGlobal(
      'fetch',
      async () =>
        new Response('rate limited', {
          status: 429,
          statusText: 'Too Many Requests',
          headers: { 'Retry-After': '4' },
        }),
    );
    const http = new HeaderTransport(base, () => 'fixture');
    await expect(http.post(base + '/live/negotiate?negotiateVersion=1')).rejects.toMatchObject({
      statusCode: 429,
      retryAfterMs: 4000,
    });
  });
});
