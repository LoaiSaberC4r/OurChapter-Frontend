import { expect, it } from 'vitest';
import { parseConfig } from './config';
it('requires an exact origin and a single API root with no credentials, query or traversal', () => {
  const origin = 'https://app.example.test';
  for (const apiBase of [
    'http://app.example.test/api/v1',
    '//evil/api/v1',
    'https://evil/api/v1',
    '/../api/v1',
    '/api/v1/api/v1',
    '/api/v1?secret=test',
    'https://user@app.example.test/api/v1',
    '/%2e/api/v1',
    'api/v1',
    '',
  ])
    expect(() => parseConfig({ apiBase }, origin)).toThrow();
  expect(() => parseConfig({ apiBase: '/api/v1', secret: 'oops' }, origin)).toThrow();
  expect(parseConfig({ apiBase: '/mount/api/v1/' }, origin)).toBe(origin + '/mount/api/v1');
});
it('local HTTP must be explicit and loopback only', () => {
  expect(parseConfig({ apiBase: '/api/v1' }, 'http://localhost:4200', true)).toBe(
    'http://localhost:4200/api/v1',
  );
  expect(() => parseConfig({ apiBase: '/api/v1' }, 'http://localhost:4200')).toThrow();
  expect(() => parseConfig({ apiBase: '/api/v1' }, 'http://external', true)).toThrow();
});
