import { createServer } from 'node:http';
import { test, expect } from '@playwright/test';

test('Chromium computes the wire Content-Length of each exact Blob slice', async ({ page }) => {
  const observed: Array<[number, number]> = [];
  const server = createServer((req, res) => {
    if (req.method === 'GET') {
      res.writeHead(200, { 'content-type': 'text/html' });
      res.end('<!doctype html>');
      return;
    }
    let received = 0;
    req.on('data', (chunk: Buffer) => {
      received += chunk.length;
    });
    req.on('end', () => {
      observed.push([Number(req.headers['content-length']), received]);
      res.end();
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const address = server.address();
    if (!address || typeof address === 'string') throw Error('No loopback socket');
    await page.goto('http://127.0.0.1:' + address.port);
    await page.evaluate(async () => {
      const blob = new Blob([new Uint8Array(4194309)]);
      for (const start of [0, 4194304]) {
        const response = await fetch('/chunk', {
          method: 'PUT',
          body: blob.slice(start, start + 4194304),
        });
        if (!response.ok) throw Error('Loopback request failed');
      }
    });
    expect(observed).toEqual([
      [4194304, 4194304],
      [5, 5],
    ]);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
