// Local review aid. The reference boards remain outside the application and Git.
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
if (!process.argv[2]) throw new Error('Supply the extracted Phase 05 pack directory.');
const pack = resolve(process.argv[2]);
const { frames } = JSON.parse(await readFile(join(pack, 'ui', 'frames.json'), 'utf8'));
const home = await mkdtemp(join(tmpdir(), 'oc-book-review-'));
const url = (path) => pathToFileURL(path).href;
const safe = (text) =>
  String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const page = [
  `<!doctype html><html lang="en"><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src file:; style-src 'unsafe-inline'">
<title>Studio visual review</title>
<style>
*{box-sizing:border-box}body{margin:10px;color:#20150d;background:#eee9e3;font:16px system-ui}
header{background:#fffdf9;padding:12px}a{color:#68432e;display:inline-block;margin:6px}
h2{margin:10px 0;font-size:18px}section{break-inside:avoid;margin:20px auto;max-width:2100px}
.row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.phone{max-width:1140px}figure{min-width:0;margin:0}figcaption{margin-bottom:4px}
.shot{overflow:hidden;position:relative;background:#fff}
img{position:absolute;max-width:none;width:100%}
i{position:absolute;outline:1px solid #d80761;background:#ec197815}
i:hover{background:#ef287933;outline-width:2px}
#guides:not(:checked)~section i{display:none}
</style><header><strong>Studio visual review</strong>
<p>Compare the individual Arabic crop, the Arabic implementation and the English adaptation. Hover a guide to identify it. Guides scale to each viewport and mirror across the English chrome. Check artwork in its saved coordinates. Aspect ratios and device chrome can differ. Reviewers must assess alignment, controls and type in context.</p>
<nav>${frames.map((f) => '<a href="#' + safe(f.id) + '">' + safe(f.id) + '</a>').join(' ')}</nav></header>
<input type="checkbox" id="guides" checked><label for="guides">Show reference bounds</label>`,
];
const captures = resolve(process.argv[3] || 'docs/ui-ux/screenshots/phase05');
for (const f of frames) {
  if (!/^\d\d[A-Z]$/.test(f.id) || !/^design\/[\w-]+\.png$/.test(f.board))
    throw new Error('Invalid frame');
  const [x, y, w, h] = f.cropXYWH;
  const [sw, sh] = f.sourceWH;
  const [vw, vh] = f.referenceViewport;
  if (
    ![x, y, w, h, sw, sh, vw, vh].every(Number.isFinite) ||
    w <= 0 ||
    h <= 0 ||
    x < 0 ||
    y < 0 ||
    x + w > sw ||
    y + h > sh
  )
    throw new Error('Invalid crop');
  const bounds = (mirror) =>
    Object.entries(f.landmarksPercentXYWH)
      .map(([name, box]) => {
        const [l, t, a, b] = box.map(Number);
        return `<i title="${safe(name)}" style="left:${mirror ? 100 - l - a : l}%;top:${t}%;width:${a}%;height:${b}%"></i>`;
      })
      .join('');
  const photo = (source, style = '') =>
    `<img alt="" loading="lazy" style="${style}" src="${safe(url(source))}">`;
  const tile = (caption, width, height, body) =>
    `<figure><figcaption>${caption}</figcaption><div class="shot" style="aspect-ratio:${width}/${height}">${body}</div></figure>`;
  const board = photo(
    join(pack, f.board),
    `width:${(100 * sw) / w}%;left:${(-100 * x) / w}%;top:${(-100 * y) / h}%`,
  );
  page.push(
    `<section class="${vw < 720 ? 'phone' : 'desktop'}" id="${f.id}"><h2>${f.id} · ${safe(f.label)}</h2><div class="row">`,
    tile('Reference crop', w, h, board + bounds(false)),
  );
  for (const language of ['ar', 'en']) {
    const path = join(captures, f.id + '-' + language + '-' + vw + '.png');
    page.push(
      tile(
        language + ' · ' + vw + ' × ' + vh,
        vw,
        vh,
        existsSync(path) ? photo(path) + bounds(language === 'en') : 'No matching capture',
      ),
    );
  }
  page.push('</div></section>');
}
const index = join(home, 'index.html');
await writeFile(index, page.join('\n') + '</html>');
console.log(index);
