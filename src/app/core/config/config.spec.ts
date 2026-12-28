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

it('accepts valid same-origin HTTP and HTTPS hosts and rejects cross-origin targets', () => {
  for (const pageOrigin of [
    'http://localhost:4200',
    'http://127.0.0.1:5188',
    'http://192.168.1.10',
    'http://192.168.1.10:5188',
    'http://ourchapter.example.test',
    'https://ourchapter.example.test',
  ]) {
    expect(parseConfig({ apiBase: '/api/v1' }, pageOrigin)).toBe(pageOrigin + '/api/v1');
    expect(parseConfig({ apiBase: pageOrigin + '/api/v1' }, pageOrigin)).toBe(
      pageOrigin + '/api/v1',
    );
  }
  expect(() =>
    parseConfig({ apiBase: 'https://192.168.1.10/api/v1' }, 'http://192.168.1.10'),
  ).toThrow();
  expect(() =>
    parseConfig({ apiBase: 'http://192.168.1.11/api/v1' }, 'http://192.168.1.10'),
  ).toThrow();
  expect(() => parseConfig({ apiBase: '/api/v1' }, 'file://')).toThrow();
});
