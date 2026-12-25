import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
const root = 'dist/frontend/browser';
const files = readdirSync(root, { recursive: true, withFileTypes: true }).filter((d) => d.isFile());
const body = (d) => readFileSync(join(d.parentPath, d.name));
const index = readFileSync(join(root, 'index.html'), 'utf8');
let raw = 0,
  gzip = 0,
  assets = 0,
  total = 0;
for (const file of files) {
  const bytes = body(file);
  total += bytes.length;
  if (/(?:ui-catalog|proof|transport)\.json$|\.map$/.test(file.name))
    throw Error('Development asset ' + file.name);
  if (!/\.(js|css)$/.test(file.name)) {
    assets += bytes.length;
    continue;
  }
  if (
    /ocProof|dev\/(?:catalog|studio|transport)|synthetic@example\.test|StudioProof|TransportProof|access-test-|refresh-test-|localhost:5188/.test(
      bytes.toString(),
    )
  )
    throw Error('Development marker in ' + file.name);
  if (index.includes(file.name)) {
    raw += bytes.length;
    gzip += gzipSync(bytes, { level: 9 }).length;
  }
}
if (raw === 0 || raw > 1048576) throw Error('Invalid initial bundle size');
if (raw > 750 * 1024) console.warn('Initial bundle exceeds engineering target');
console.log(
  JSON.stringify({
    initialRawBytes: raw,
    initialGzipBytes: gzip,
    nonCodeAssets: assets,
    totalBrowserBytes: total,
    files: files.length,
  }),
);
