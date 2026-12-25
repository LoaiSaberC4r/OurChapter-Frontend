import { chromium } from '@playwright/test';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

// Use the browser's own zoom API in a disposable profile. No host permissions or user profile.
const root = resolve('.tmp');
await mkdir(root, { recursive: true });
const home = await mkdtemp(resolve(root, 'zoom-'));
const ext = resolve(home, 'extension');
await mkdir(ext);
await writeFile(
  resolve(ext, 'manifest.json'),
  JSON.stringify({
    manifest_version: 3,
    name: 'Local reflow check',
    version: '1.0',
    background: { service_worker: 'worker.js' },
  }),
);
await writeFile(resolve(ext, 'worker.js'), 'chrome.runtime.onInstalled.addListener(() => {});');
const context = await chromium.launchPersistentContext(resolve(home, 'profile'), {
  channel: 'chromium',
  headless: true,
  viewport: { width: 1440, height: 900 },
  args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
});
const rows = ['route,locale,browser_zoom,inner_width,scroll_width,result'];
try {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const page = context.pages()[0] ?? (await context.newPage());
  for (const language of ['en', 'ar']) {
    await page.goto('http://localhost:4200');
    await page.evaluate((lang) => localStorage.setItem('oc.locale', lang), language);
    for (const route of [
      '/',
      '/unavailable',
      '/dev/catalog',
      ...['auth', 'workspace', 'reader', 'admin', 'studio'].map((name) => '/dev/catalog/' + name),
      '/dev/studio',
    ]) {
      await page.goto('http://localhost:4200' + route);
      await page.waitForFunction(
        (lang) =>
          !!window.ocProof &&
          document.documentElement.lang === lang &&
          document.body.innerText.length > 5,
        language,
      );
      const zoom = await worker.evaluate(async () => {
        const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
        await chrome.tabs.setZoom(tab.id, 2);
        return chrome.tabs.getZoom(tab.id);
      });
      await page.waitForFunction(() => innerWidth === 720);
      await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      });
      const [view, scroll] = await page.evaluate(() => [
        innerWidth,
        document.documentElement.scrollWidth,
      ]);
      const ok = zoom === 2 && scroll <= view;
      rows.push([route, language, zoom, view, scroll, ok ? 'PASS' : 'FAIL'].join(','));
      if (!ok) process.exitCode = 1;
      await page.screenshot({
        path: resolve(
          home,
          language + '-' + (route.slice(1).replaceAll('/', '-') || 'landing') + '.png',
        ),
      });
    }
  }
  const result = rows.join('\n') + '\n';
  await writeFile('docs/ui-ux/screenshots/browser-zoom.csv', result);
  console.log(result);
} finally {
  await context.close();
}
