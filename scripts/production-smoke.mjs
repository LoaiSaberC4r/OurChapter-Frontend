import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';

// Supply actual production bytes to an intercepted HTTPS test origin. No listener or deployment.
const root = resolve('dist/frontend/browser');
const files = new Map(
  readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((file) => file.isFile())
    .map((file) => {
      const absolute = resolve(file.parentPath, file.name);
      return [absolute.slice(root.length).replaceAll('\\', '/'), absolute];
    }),
);
assert(files.has('/index.html'));
for (const path of files.keys())
  assert.doesNotMatch(
    path,
    /studio-(motion|coast)|\/dev\/|\.(mp3|webm|map)$|\/(proof|ui-catalog|transport)\.json$/,
  );
const origin = 'https://ourchapter.example.test';
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  let denied = 0;
  const page = await context.newPage();
  await context.route('**/*', (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const file = files.get(request.isNavigationRequest() ? '/index.html' : url.pathname);
    if (
      url.origin !== origin ||
      !file ||
      request.method() !== 'GET' ||
      request.headers()['authorization']
    ) {
      denied++;
      return route.abort();
    }
    return route.fulfill({ path: file, headers: { 'cache-control': 'no-store' } });
  });
  await page.goto(origin);
  await page.locator('oc-landing h1').waitFor();
  assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
  await page.getByTestId('language').click();
  assert.equal(await page.locator('html').getAttribute('dir'), 'ltr');
  await page.getByTestId('language').click();
  assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');

  for (const path of ['/dev/catalog', '/dev/studio', '/dev/transport', '/admin/nonexistent']) {
    await page.goto(origin + path);
    await page.locator('oc-unavailable h1').waitFor();
    assert.equal(await page.evaluate(() => 'ocProof' in window), false);
    assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
    assert.equal(await page.evaluate(() => Object.keys(sessionStorage).length), 0);
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage)), ['oc.locale']);
  }

  for (const path of [
    '/app/home',
    '/app/categories',
    '/app/memories',
    '/app/memories/new',
    '/onboarding',
    '/app/settings/profile',
    '/admin',
    '/admin/dashboard',
    '/admin/catalog/categories',
    '/admin/accounts',
    '/admin/settings',
  ]) {
    await page.goto(origin + path);
    await page.locator('oc-login-page h1').waitFor();
    assert(new URL(page.url()).pathname === '/auth/login');
    assert.equal(await page.evaluate(() => 'ocProof' in window), false);
    assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
    assert.equal(await page.evaluate(() => Object.keys(sessionStorage).length), 0);
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage)), ['oc.locale']);
  }

  assert.equal(denied, 0);
  console.log(
    'Production entry, auth routes, and language switch passed. Dev/admin paths recovered neutrally; protected paths redirected to login with zero unexpected requests.',
  );
} finally {
  await browser.close();
}
