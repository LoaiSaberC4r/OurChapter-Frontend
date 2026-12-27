// Usage: node scripts/resource-report.mjs <fresh OC_SAMPLE_DIR>
// Read only numeric samples and fixed stage labels. Never collect process command lines.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const dir = process.argv[2];
if (!dir) throw Error('Pass the temporary fixture sample directory.');
const lines = (file) => readFileSync(join(dir, file), 'utf8').trim().split(/\r?\n/);
const files = readdirSync(dir).filter((f) => /^api-\d+\.csv$/.test(f));
if (!files.length) throw Error('No API samples.');
const groups = new Map();
const add = (name, s) => {
  if (!groups.has(name)) groups.set(name, []);
  groups.get(name).push(s);
};
const summary = [];
for (const file of files) {
  const [header, ...records] = lines(file);
  const fields = header.split(',');
  let last;
  for (const row of records) {
    const data = row.split(',');
    if (data.length !== fields.length) continue;
    const s = Object.fromEntries(
      fields.map((key, i) => [key, key === 'stage' ? data[i] : Number(data[i])]),
    );
    if (!/^[A-Za-z0-9-]+$/.test(s.stage) || !Number.isFinite(s.private))
      throw Error('Invalid fixture data');
    s.elapsed = s.ms - (last?.ms ?? 0);
    s.sqlDelta = s.sql - (last?.sql ?? 0);
    s.alloc = s.allocated - (last?.allocated ?? 0);
    for (const key of ['gen0', 'gen1', 'gen2', 'byteTicks', 'stringTicks'])
      s[key + 'Delta'] = s[key] - (last?.[key] ?? 0);
    s.cpu = s.cpuMs - (last?.cpuMs ?? 0);
    s.total = s.chromium >= 0 && s.ffmpeg >= 0 ? s.private + s.chromium + s.ffmpeg : NaN;
    add(s.stage, s);
    summary.push(s);
    last = s;
  }
  if (last)
    console.log(
      'Process ending stage',
      last.stage,
      'elapsed ms',
      last.ms,
      'CPU ms',
      last.cpuMs,
      'GC counts',
      last.gen0,
      last.gen1,
      last.gen2,
    );
}
function pct(values, p) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * p) - 1];
}
groups.set('overall', summary);
console.log(
  '|Stage|Samples|Seconds|CPU s|Private p50|Private max|RSS max|Managed max|FFmpeg max|Chromium max|Concurrent p95|Concurrent max|',
);
console.log('|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
for (const [stage, rows] of groups) {
  const seconds = (key) => (rows.reduce((n, s) => n + s[key], 0) / 1000).toFixed(1);
  const mib = (key, p = 1) =>
    (
      pct(
        rows.map((r) => r[key]),
        p,
      ) / 1048576
    ).toFixed(1);
  console.log(
    '|' +
      [
        stage,
        rows.length,
        seconds('elapsed'),
        seconds('cpu'),
        mib('private', 0.5),
        mib('private'),
        mib('rss'),
        mib('managed'),
        mib('ffmpeg'),
        mib('chromium'),
        mib('total', 0.95),
        mib('total'),
      ].join('|') +
      '|',
  );
}
console.log(
  'OS reported peak RSS MiB',
  (
    pct(
      summary.map((s) => s.peakRss),
      1,
    ) / 1048576
  ).toFixed(1),
);
if (existsSync(join(dir, 'requests.csv'))) {
  const events = new Map();
  for (const line of lines('requests.csv')) {
    const [key, ms] = line.split(',');
    if (!/^[a-z-]+$/.test(key) || !Number.isFinite(Number(ms))) throw Error('Bad duration');
    if (!events.has(key)) events.set(key, []);
    events.get(key).push(+ms);
  }
  for (const [key, ms] of events)
    console.log(key, 'n', ms.length, 'p50 ms', pct(ms, 0.5), 'p95 ms', pct(ms, 0.95));
}

if (existsSync(join(dir, 'http.csv'))) {
  const rows = lines('http.csv').map((s) => s.split(','));
  for (const type of ['read', 'write']) {
    const group = rows.filter(([kind]) => kind === type);
    const ok = group
      .filter(([, status, state]) => state === 'finished' && +status >= 200 && +status < 300)
      .map((r) => Number(r[3]));
    const errors = group.filter(([, status]) => +status >= 500);
    console.log(
      type,
      '2xx',
      ok.length,
      'p50 ms',
      pct(ok, 0.5),
      'p95 ms',
      pct(ok, 0.95),
      '5xx',
      errors.length,
      'of which aborted',
      errors.filter((r) => r[2] === 'aborted').length,
    );
  }
}

if (Number.isFinite(summary[0]?.loh)) {
  console.log(
    '|Stage|Allocated MiB/s|SQL commands|LOH after GC max MiB|Temporary peak MiB|Concurrent p50 MiB|GC 0/1/2 delta|Large byte samples MiB|Large string samples MiB|',
  );
  console.log('|---|---:|---:|---:|---:|---:|---|---:|---:|');
  const mb = (n) => (n / 1048576).toFixed(1);
  for (const [name, rows] of groups) {
    if (name === 'overall') continue;
    const sum = (k) => rows.reduce((n, r) => n + r[k], 0);
    const maximum = (k) =>
      mb(
        pct(
          rows.map((r) => r[k]),
          1,
        ),
      );
    const gc = [0, 1, 2].map((i) => sum('gen' + i + 'Delta')).join('/');
    console.log(
      '|' +
        [
          name,
          mb((1000 * sum('alloc')) / sum('elapsed')),
          sum('sqlDelta'),
          maximum('loh'),
          maximum('tempBytes'),
          mb(
            pct(
              rows.map((r) => r.total),
              0.5,
            ),
          ),
          gc,
          mb(sum('byteTicksDelta')),
          mb(sum('stringTicksDelta')),
        ].join('|') +
        '|',
    );
  }
  const rest = groups.get('rest');
  if (rest) {
    console.log(
      '|Rest s|Private MiB|RSS MiB|Managed MiB|LOH MiB|GC committed MiB|Fragmentation MiB|Gen 0/1/2|Children|Temp files|',
    );
    console.log('|---|---:|---:|---:|---:|---:|---:|---|---:|---:|');
    for (const seconds of [0, 10, 30, 60, 120, 300]) {
      const s = rest.find((r) => r.ms >= rest[0].ms + seconds * 1000);
      if (s)
        console.log(
          '|' +
            [
              seconds,
              ...['private', 'rss', 'managed', 'loh', 'committed', 'fragmented'].map((k) =>
                mb(s[k]),
              ),
              [s.gen0, s.gen1, s.gen2].join('/'),
              s.children,
              s.tempCount,
            ].join('|') +
            '|',
        );
    }
  }
}
