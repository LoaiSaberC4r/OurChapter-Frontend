import {
  HttpHeaders,
  HttpResponse,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Lifecycle } from '@core/auth/lifecycle';
import { API_BASE } from '@core/config/config';
import { apiInterceptor } from '@core/http/api-interceptor';
import { ProtectedMedia, validatePart } from './protected-media';
import { CHUNK_BYTES, descriptors, type Selection } from './upload-rules';
import { Uploads } from './uploads';

const base = 'https://private.example/api/v1';
const init = base + '/media/uploads';
const path = init + '/asset';
const selection: Selection = {
  file: new Blob(['abcdef'], { type: 'text/plain' }),
  scope: 'personal',
};
function receipt(received: number, state = 'uploading') {
  return { id: 'asset', size: 6, version: 1, state, received };
}
const tick = async () => {
  await Promise.resolve();
  await Promise.resolve();
};

describe('private file transport', () => {
  let service: Uploads;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: API_BASE, useValue: base },
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(Uploads);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    http.verify();
  });

  it('checks decimal limits, descriptor count, voice duration and explicit capsule scope', () => {
    for (const [type, max] of [
      ['image/png', 25_000_000],
      ['video/mp4', 500_000_000],
      ['audio/ogg', 100_000_000],
      ['application/pdf', 50_000_000],
    ] as const) {
      // No large test allocation is necessary to validate descriptor limits.
      const file = new Blob([], { type });
      Object.defineProperty(file, 'size', { value: max, configurable: true });
      expect(descriptors([{ file, scope: 'capsule' }])[0]?.scope).toBe('capsule');
      Object.defineProperty(file, 'size', { value: max + 1 });
      expect(() => descriptors([{ file, scope: 'shared' }])).toThrow('media.limit');
    }
    expect(descriptors(Array.from({ length: 20 }, () => selection))).toHaveLength(20);
    expect(() => descriptors(Array.from({ length: 21 }, () => selection))).toThrow('upload.batch');
    const audio = new Blob(['test'], { type: 'audio/mpeg' });
    expect(descriptors([{ file: audio, scope: 'shared', voiceSeconds: 1800 }])[0]?.voice).toBe(
      true,
    );
    expect(() => descriptors([{ file: audio, scope: 'shared', voiceSeconds: 1801 }])).toThrow(
      'media.duration',
    );
    expect(() => descriptors([{ ...selection, voiceSeconds: 30 }])).toThrow('media.duration');
    expect(() => service.select([selection], CHUNK_BYTES + 1)).toThrow();
  });

  it('checks the committed offset on disconnection, replays the same immutable slice and polls until ready', async () => {
    vi.useFakeTimers();
    const [task] = service.select([selection], 4);
    http.expectOne(init).flush([receipt(0)]);
    const first = http.expectOne(path + '?offset=0');
    expect(first.request.headers.has('Content-Length')).toBe(false);
    expect(first.request.body.size).toBe(4);
    expect(first.request.body.type).toBe('application/octet-stream');
    first.error(new ProgressEvent('error'));
    await tick();
    expect(task?.state()).toBe('paused');
    task?.resume();
    http.expectOne(path).flush(receipt(0));
    await tick();
    const replay = http.expectOne(path + '?offset=0');
    expect(replay.request.body.size).toBe(4);
    replay.flush(receipt(4));
    await tick();
    expect(task?.received()).toBe(4);
    const final = http.expectOne(path + '?offset=4');
    expect(final.request.body.size).toBe(2);
    final.flush(receipt(6, 'processing'));
    await tick();
    expect(task?.state()).toBe('processing');
    await vi.advanceTimersByTimeAsync(500);
    http.expectOne(path).flush(receipt(6, 'ready'));
    await tick();
    expect(task?.assetId).toBe('asset');
  });

  it('skips an already committed chunk, retries eligible processing and handles duplicates', async () => {
    vi.useFakeTimers();
    const [task] = service.select([selection], 4);
    http.expectOne(init).flush([receipt(0)]);
    const first = http.expectOne(path + '?offset=0');
    task?.pause();
    expect(first.cancelled).toBe(true);
    task?.resume();
    http.expectOne(path).flush(receipt(4));
    await tick();
    http.expectOne(path + '?offset=4').flush(receipt(6, 'processing'));
    await vi.advanceTimersByTimeAsync(501);
    http.expectOne(path).flush(receipt(6, 'failed'));
    await tick();
    expect(task?.canRetryProcessing).toBe(true);
    task?.retryProcessing();
    http.expectOne(path + '/retry').flush(null);
    await tick();
    http.expectOne(path).flush({ ...receipt(6, 'duplicate'), duplicateOf: 'existing' });
    await tick();
    expect(task?.assetId).toBe('existing');
    expect(task?.canRetryProcessing).toBe(false);
  });

  it('waits for acknowledged cancellation and clears state on access loss', async () => {
    const [task] = service.select([selection], 4);
    http.expectOne(init).flush([receipt(0)]);
    const first = http.expectOne(path + '?offset=0');
    const request = task?.cancel();
    expect(first.cancelled).toBe(true);
    expect(task?.state()).not.toBe('cancelled');
    http.expectOne({ method: 'DELETE', url: path }).flush(null);
    await request;
    expect(task?.state()).toBe('cancelled');
    TestBed.inject(Lifecycle).clear();
    expect(task?.state()).toBe('denied');
    expect(task?.assetId).toBeUndefined();
  });

  it('bounds simultaneous uploads and rejects cross-context access', async () => {
    const tasks = service.select([selection, selection, selection], 4);
    http.expectOne(init).flush(['a', 'b', 'c'].map((id) => ({ ...receipt(0), id })));
    const requests = http.match((req) => req.method === 'PUT');
    expect(requests).toHaveLength(2);
    requests[0]?.flush(null, { status: 404, statusText: 'Unavailable' });
    await tick();
    expect(tasks[0]?.state()).toBe('denied');
    TestBed.inject(Lifecycle).clear();
    await tick();
    http.match((req) => req.method === 'PUT');
    expect(requests[1]?.cancelled).toBe(true);
    expect(tasks.every((task) => task.state() === 'denied')).toBe(true);
  });

  it('validates MIME, 200, 206, content range, exact length and range denial', async () => {
    const body = new Blob(['abc'], { type: 'image/jpeg' });
    const headers = new HttpHeaders({
      'Content-Type': 'image/jpeg',
      'Content-Range': 'bytes 2-4/5',
      'Content-Length': '3',
    });
    const response = new HttpResponse({ body, status: 206, headers });
    expect(validatePart(response, 'preview', { start: 2, end: 9 })).toMatchObject({
      start: 2,
      end: 4,
      total: 5,
    });
    expect(validatePart(response.clone({ status: 200 }), 'preview').total).toBe(3);
    expect(() => validatePart(response, 'playback', { start: 2, end: 9 })).toThrow();
    expect(() => validatePart(response, 'preview', { start: 0, end: 2 })).toThrow();
    expect(() =>
      validatePart(response.clone({ headers: headers.set('Content-Length', '4') }), 'preview', {
        start: 2,
        end: 9,
      }),
    ).toThrow();
    const media = TestBed.inject(ProtectedMedia);
    const pending = firstValueFrom(media.read('asset', 'original', { start: 8, end: 10 }));
    const req = http.expectOne(base + '/media/asset?original=true');
    expect(req.request.headers.get('Range')).toBe('bytes=8-10');
    req.flush(null, { status: 416, statusText: 'Range Not Satisfiable' });
    await expect(pending).rejects.toMatchObject({ kind: 'range' });
  });
});
