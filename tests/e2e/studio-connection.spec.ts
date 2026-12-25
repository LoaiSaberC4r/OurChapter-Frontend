import { test, expect } from '@playwright/test';
import { mockLogin } from '../fixtures/session';

test('Browser SignalR client confines authenticated negotiation, polls and sends to the hub', async ({
  page,
}) => {
  const book = crypto.randomUUID(),
    id = crypto.randomUUID();
  const pageId = crypto.randomUUID(),
    marker = '\u001e';
  let version = 1;
  const design = () => ({
    title: 'Study',
    pages: [
      {
        id: pageId,
        width: 1000,
        height: 1000,
        elements: [
          {
            id,
            kind: 'text',
            x: 50,
            y: 50,
            width: 900,
            height: 150,
            layer: 1,
            text: 'Head ' + version,
          },
        ],
      },
    ],
  });
  const observations: string[] = [];
  let unsafe = false,
    polls = 0;
  const queue: string[] = [];
  let release: (() => void) | undefined;
  const send = (data: unknown) => {
    queue.push(JSON.stringify(data) + marker);
    release?.();
  };
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await mockLogin(page);
  await page.route('**/api/v1/books/' + book, (route) =>
    route.fulfill({ json: { id: book, version, final: false, design: design() } }),
  );
  await page.route('**/api/v1/books/' + book + '/revisions?*', (route) => {
    const after = Number(new URL(route.request().url()).searchParams.get('after'));
    return route.fulfill({ json: after < version ? [{ number: version, action: 'save' }] : [] });
  });
  await page.route('**/api/v1/live**', async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      method = req.method();
    if (
      (await req.headerValue('authorization')) !== 'Bearer access-test-1' ||
      [...url.searchParams.keys()].some((key) => !['negotiateVersion', 'id', '_'].includes(key))
    )
      unsafe = true;
    if (url.pathname.endsWith('/negotiate')) {
      observations.push('negotiate');
      return route.fulfill({
        json: {
          negotiateVersion: 1,
          connectionId: 'fixture',
          connectionToken: 'opaque-id',
          availableTransports: [
            { transport: 'WebSockets', transferFormats: ['Text'] },
            { transport: 'LongPolling', transferFormats: ['Text'] },
          ],
        },
      });
    }
    observations.push(method);
    if (method === 'POST') {
      for (const raw of (req.postData() ?? '').split(marker).filter(Boolean)) {
        const frame = JSON.parse(raw);
        if (frame.protocol === 'json') send({});
        if (frame.target === 'Subscribe' && frame.arguments[0] === book)
          send({ type: 3, invocationId: frame.invocationId, result: 2 });
        if (frame.target === 'WatchNotifications')
          send({ type: 2, invocationId: frame.invocationId, item: 3 });
      }
    } else if (method === 'GET' && polls++ > 0) {
      if (!queue.length)
        await new Promise<void>((resolve) => {
          release = resolve;
          setTimeout(resolve, 900);
        });
      release = undefined;
      return route.fulfill({ body: queue.splice(0).join('') });
    }
    return route.fulfill({ body: '' });
  });
  try {
    await page.evaluate((value) => window.ocProof.navigate('/dev/studio?book=' + value), book);
    await expect(page.locator('[data-live]')).toHaveAttribute('data-live', 'connected');
    await expect(page.locator('[data-live]')).toHaveAttribute('data-people', '2');
    await expect(page.locator('[data-live]')).toContainText('Unread · 3');
    version = 3;
    send({ type: 1, target: 'changed', arguments: [book, 3, 'save'] });
    await expect(page.locator('[data-live]')).toHaveAttribute('data-head', '3');
    await expect(page.locator('[data-art]')).toContainText('Head 3');
    send({ type: 1, target: 'changed', arguments: [book, 0, 'left'] });
    await expect(page.locator('[data-live]')).not.toHaveAttribute('data-people', '2');
    await page.locator('[data-test=disconnect]').click();
    await expect.poll(() => observations.includes('DELETE')).toBe(true);
    expect(unsafe).toBe(false);
    expect(observations).toContain('negotiate');
    expect(observations).toContain('GET');
    expect(observations).toContain('POST');
    await page.evaluate(() => window.ocProof.logout());
    await expect(page.locator('[data-art]')).toHaveCount(0);
  } finally {
    release?.();
  }
});
