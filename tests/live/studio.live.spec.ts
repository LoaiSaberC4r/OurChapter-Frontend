import {
  test,
  expect,
  type Page,
  type APIRequestContext,
  type APIResponse,
} from '@playwright/test';
import { liveLogin, liveLogout, liveRequest } from '../fixtures/live';
import { writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const base = '/api/v1/';
const action = () => crypto.randomUUID();
async function checked(response: APIResponse) {
  if (!response.ok()) throw new Error('Live proof returned ' + response.status());
  return response.json();
}
async function show(page: Page, id: string) {
  const navigated = await page.evaluate(
    (book) => window.ocProof.navigate('/dev/studio?book=' + book),
    id,
  );
  expect(navigated).toBe(true);
  await expect(page.locator('[data-live]')).toHaveAttribute('data-live', 'connected', {
    timeout: 25000,
  });
}
const save = (id: string) => base + 'books/' + id + '/canvas';
async function release(...clients: APIRequestContext[]) {
  await Promise.all(clients.map((client) => client.dispose()));
}

test('Two authenticated browser tabs revalidate, conflict, reconcile and recover a missed version', async ({
  page,
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ baseURL }),
    peer = await context.newPage();
  const owner = await liveRequest('founder'),
    partner = await liveRequest('partner'),
    other = await liveRequest('outsider');
  const seen = new Set<string>();
  let leak = false,
    authMissing = false;
  try {
    for (const p of [page, peer]) {
      p.on('request', (req) => {
        const u = new URL(req.url());
        if (!u.pathname.startsWith('/api/v1/live')) return;
        if (
          [...u.searchParams.keys()].some((key) => !['id', '_', 'negotiateVersion'].includes(key))
        )
          leak = true;
        if (!req.headers()['authorization']?.startsWith('Bearer ')) authMissing = true;
        seen.add(req.method() + (u.pathname.endsWith('/negotiate') ? ' negotiate' : ' long poll'));
      });
    }
    const { book } = await liveLogin(page, 'founder');
    await liveLogin(peer, 'partner');
    const path = base + 'books/' + book;
    const before = await checked(await owner.get(path));
    expect((await other.get(path)).status()).toBe(404);
    const start = performance.now();
    await show(page, book);
    await show(peer, book);
    await expect(peer.locator('[data-live]')).toHaveAttribute('data-people', '2');
    const connectedMs = performance.now() - start;
    const first = {
      operation: action(),
      version: before.version,
      design: { ...before.design, title: 'One' },
    };
    const second = {
      operation: action(),
      version: before.version,
      design: { ...before.design, title: 'Two' },
    };
    const writes = await Promise.all([
      owner.put(save(book), { data: first }),
      partner.put(save(book), { data: second }),
    ]);
    expect(writes.map((r) => r.status()).sort()).toEqual([200, 409]);
    const replay = writes[0].ok()
      ? await owner.put(save(book), { data: first })
      : await partner.put(save(book), { data: second });
    expect((await checked(replay)).version).toBe(before.version + 1);
    for (const p of [page, peer])
      await expect(p.locator('[data-live]')).toHaveAttribute(
        'data-head',
        String(before.version + 1),
      );
    await peer.locator('[data-test=disconnect]').click();
    await expect(peer.locator('[data-live]')).toHaveAttribute('data-live', 'stopped');
    const current = await checked(await owner.get(path));
    const missed = {
      operation: action(),
      version: current.version,
      design: { ...current.design, title: 'Missed update' },
    };
    await checked(await owner.put(save(book), { data: missed }));
    await peer.locator('[data-test=caption]').fill('Conflict study · ذكرى');
    await expect(peer.locator('[data-live]')).toHaveAttribute('data-save', 'conflict');
    await expect(peer.locator('.compare')).toContainText('Missed update');
    peer.once('dialog', (d) => d.accept());
    await peer.locator('[data-test=discard]').click();
    await expect(peer.locator('[data-live]')).toHaveAttribute(
      'data-head',
      String(current.version + 1),
    );
    const gap = await checked(await owner.get(path));
    await checked(
      await owner.put(save(book), {
        data: {
          operation: action(),
          version: gap.version,
          design: { ...gap.design, title: 'After reconnect' },
        },
      }),
    );
    await peer.locator('[data-test=reconnect]').click();
    await expect(peer.locator('[data-live]')).toHaveAttribute('data-head', String(gap.version + 1));
    await expect(peer.locator('[data-live]')).toHaveAttribute('data-live', 'connected');
    await liveLogout(peer);
    await expect(peer.locator('[data-art]')).toHaveCount(0);
    await liveLogout(page);
    await expect(page.locator('[data-art]')).toHaveCount(0);
    expect(authMissing).toBe(false);
    expect(leak).toBe(false);
    expect(seen.has('POST negotiate')).toBe(true);
    expect(seen.has('GET long poll')).toBe(true);
    console.info(
      'Live browser observations',
      JSON.stringify({ connectedMs, requests: [...seen], leak, authMissing }),
    );
  } finally {
    await context.close();
    await release(owner, partner, other);
  }
});

test('Schema round trip, protected QR and rendered PDF at the same browser revision', async ({
  page,
}) => {
  const owner = await liveRequest('founder'),
    other = await liveRequest('outsider');
  try {
    const { memory } = await liveLogin(page, 'founder');
    const reference = await checked(
      await owner.post(base + 'qr', { data: { kind: 'memory', target: memory, scale: 8 } }),
    );
    const qr = base + 'qr/' + reference.id;
    expect((await checked(await owner.get(qr))).id).toBe(memory);
    expect((await other.get(qr)).status()).toBe(404);
    const png = await owner.get(qr + '/image');
    expect(png.headers()['content-type']).toContain('image/png');
    const elements = [
      {
        id: action(),
        kind: 'shape',
        x: 100,
        y: 72,
        width: 650,
        height: 370,
        layer: 0,
        icon: 'ellipse',
        color: '#336655',
      },
      {
        id: action(),
        kind: 'decoration',
        x: 600,
        y: 176,
        width: 180,
        height: 180,
        layer: 1,
        icon: 'star',
        color: '#eeb24c',
        rotation: 15,
      },
      {
        id: action(),
        kind: 'text',
        x: 100,
        y: 470,
        width: 810,
        height: 180,
        layer: 2,
        text: 'Chapter · ذِكْرَى · ١٢',
        font: 'serif',
        fontSize: 52,
        rotation: 3,
      },
      {
        id: action(),
        kind: 'qr',
        x: 100,
        y: 670,
        width: 240,
        height: 240,
        layer: 3,
        qr: reference.id,
      },
    ];
    const design = {
      title: 'Proof',
      pages: [
        { id: action(), width: 1000, height: 1000, elements, background: '#fffaf0', schema: 1 },
      ],
      size: 'A4',
      landscape: false,
      language: 'mixed',
    };
    const receipt = await checked(
      await owner.post(base + 'books', { data: { operation: action(), design } }),
    );
    const path = base + 'books/' + receipt.id;
    const revision = await checked(await owner.get(path + '/revisions/1'));
    expect(revision).toMatchObject(design);
    await show(page, receipt.id);
    const paper = page.locator('[data-test=paper]');
    await expect(paper.locator('img')).toHaveCount(1);
    await expect
      .poll(() => paper.locator('img').evaluate((img) => (img as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
    const exportJob = await checked(
      await owner.post(base + 'exports', {
        data: {
          kind: 'pdf',
          target: receipt.id,
          revision: 1,
          operation: action(),
          print: { size: 'A4', landscape: false },
        },
      }),
    );
    const job = base + 'exports/' + exportJob.id;
    await expect
      .poll(async () => (await checked(await owner.get(job))).state, {
        intervals: [500, 1000, 1500, 3000],
        timeout: 60000,
      })
      .toBe('ready');
    const pdf = await owner.get(job + '/download');
    expect(pdf.headers()['content-type']).toContain('application/pdf');
    const bytes = await pdf.body();
    expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
    const evidence = process.env['OC_PRINT_EVIDENCE'];
    if (evidence) {
      await mkdir(evidence, { recursive: true });
      await writeFile(join(evidence, 'proof-a4.pdf'), bytes);
      await paper.screenshot({ path: join(evidence, 'proof-browser.png'), animations: 'disabled' });
    }
    await checked(
      await owner.put(save(receipt.id), {
        data: { operation: action(), version: 1, design: { ...revision, title: 'Later' } },
      }),
    );
    expect((await checked(await owner.get(path + '/revisions/1'))).title).toBe('Proof');
    expect((await other.get(path + '/revisions/1')).status()).toBe(404);
    expect((await owner.delete(qr)).ok()).toBe(true);
    expect((await owner.get(qr)).status()).toBe(404);
    expect((await owner.get(qr + '/image')).status()).toBe(404);
    expect((await owner.delete(job)).ok()).toBe(true);
    expect((await owner.get(job + '/download')).ok()).toBe(false);
    await liveLogout(page);
  } finally {
    await release(owner, other);
  }
});
