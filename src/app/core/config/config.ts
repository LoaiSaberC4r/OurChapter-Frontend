import { InjectionToken } from '@angular/core';
export const API_BASE = new InjectionToken<string>('Reviewed API base');

export function parseConfig(value: unknown, pageOrigin: string): string {
  if (
    !value ||
    typeof value !== 'object' ||
    Object.keys(value).length !== 1 ||
    !('apiBase' in value) ||
    typeof value.apiBase !== 'string'
  )
    throw new Error('config.schema');
  const source = value.apiBase;
  // A deployable mount prefix is allowed, but the origin comes from the document, never JSON.
  if (
    !/^(?:https?:\/\/[a-zA-Z0-9.[\]:-]+)?(?:\/[a-zA-Z0-9_-]+)*\/api\/v1\/?$/.test(source) ||
    source.split('/api/v1').length !== 2
  )
    throw new Error('config.path');
  const url = new URL(source, pageOrigin);
  if (url.origin !== pageOrigin || (url.protocol !== 'https:' && url.protocol !== 'http:'))
    throw new Error('config.origin');
  return url.href.replace(/\/$/, '');
}

export async function config() {
  const response = await fetch('app-config.json', {
    redirect: 'error',
    cache: 'no-store',
    credentials: 'omit',
    mode: 'same-origin',
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json'))
    throw new Error('config.unavailable');
  return parseConfig(await response.json(), location.origin);
}
