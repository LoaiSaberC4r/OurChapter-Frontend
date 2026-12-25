import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
const root = 'docs/ui-ux/screenshots';
await mkdir(root, { recursive: true });
const browser = await chromium.launch(process.env.OC_CHROME ? { channel: 'chrome' } : {});
const rows = ['screen,route,locale,css_width,css_height,zoom_percent,overflow_px,result,file'];
try {
  for (const locale of ['en', 'ar']) {
    const page = await browser.newPage({ locale, reducedMotion: 'reduce' });
    page.setDefaultTimeout(40000);
    await page.addInitScript((value) => localStorage.setItem('oc.locale', value), locale);
    const routes = {
      landing: '/',
      unavailable: '/unavailable',
      catalog: '/dev/catalog',
      auth: '/dev/catalog/auth',
      workspace: '/dev/catalog/workspace',
      studio: '/dev/catalog/studio',
      reader: '/dev/catalog/reader',
      admin: '/dev/catalog/admin',
      editor: '/dev/studio',
    };
    for (const [screen, path] of Object.entries(routes)) {
      await page.goto('http://localhost:4200' + path);
      await page.waitForFunction(
        (l) =>
          document.documentElement.lang === l &&
          !!window.ocProof &&
          document.body.innerText.trim().length > 5,
        locale,
      );
      await page.evaluate(() => document.fonts.ready);
      for (const [width, zoom] of [
        [320, 100],
        [360, 100],
        [390, 100],
        [768, 100],
        [1024, 100],
        [1440, 100],
        [720, 200],
      ]) {
        const height = zoom === 200 ? 450 : width < 640 ? 844 : 900;
        await page.setViewportSize({ width, height });
        await page.evaluate(
          () =>
            new Promise((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
            ),
        );
        const diff = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        const filename = screen + '-' + locale + '-' + width + '-' + zoom + '.png';
        const retain =
          width === 390 ||
          width === 1440 ||
          (width === 768 && ['workspace', 'studio', 'catalog'].includes(screen)) ||
          diff > 0;
        await page.screenshot({
          path: (retain ? root : '.tmp/screenshots') + '/' + filename,
          animations: 'disabled',
          fullPage: screen === 'catalog' && width > 1024,
        });
        rows.push(
          [
            screen,
            path,
            locale,
            width,
            height,
            zoom,
            diff,
            diff > 0 ? 'FAIL' : 'PASS',
            retain ? filename : '.tmp/screenshots/' + filename,
          ].join(','),
        );
        if (diff > 0) process.exitCode = 1;
      }
      console.log(locale, screen, rows.length - 1);
      await writeFile(root + '/manifest.csv', rows.join('\n') + '\n');
    }
    await page.close();
  }
} finally {
  await browser.close();
}
