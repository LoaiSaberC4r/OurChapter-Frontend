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
import { inspectMp4Header } from './range-player';
import { CHUNK_BYTES, descriptors, fingerprint, type Selection } from './upload-rules';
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

  it('parses fragmented MP4 moov/avcC/mp4a and sidx segment byte offsets', () => {
    const box = (type: string, payload: Uint8Array): Uint8Array => {
      const out = new Uint8Array(8 + payload.length);
      new DataView(out.buffer).setUint32(0, out.length, false);
      for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
      out.set(payload, 8);
      return out;
    };
    const concat = (...parts: Uint8Array[]): Uint8Array => {
      const len = parts.reduce((sum, p) => sum + p.length, 0);
      const out = new Uint8Array(len);
      let pos = 0;
      for (const p of parts) {
        out.set(p, pos);
        pos += p.length;
      }
      return out;
    };
    const avcC = box('avcC', new Uint8Array([1, 0x4d, 0x40, 0x1f]));
    const avc1Body = concat(new Uint8Array(78), avcC);
    const avc1 = box('avc1', avc1Body);
    const mp4a = box('mp4a', new Uint8Array(28));
    const stsdHeader = new Uint8Array(8);
    new DataView(stsdHeader.buffer).setUint32(4, 2, false);
    const stsd = box('stsd', concat(stsdHeader, avc1, mp4a));
    const moov = box('moov', concat(box('mvex', new Uint8Array(8)), box('trak', stsd)));
    const ftyp = box('ftyp', new Uint8Array(12));

    // Build version-0 sidx with 2 segments (timescale 1000, firstOffset 0)
    const sidxPayload = new Uint8Array(4 + 4 + 4 + 4 + 4 + 4 + 2 * 12);
    const sv = new DataView(sidxPayload.buffer);
    sv.setUint32(4, 1, false); // track_id
    sv.setUint32(8, 1000, false); // timescale
    sv.setUint32(12, 0, false); // earliest
    sv.setUint32(16, 0, false); // firstOffset
    sv.setUint16(22, 2, false); // refCount
    sv.setUint32(24, 5000, false); // seg 0 size
    sv.setUint32(28, 2000, false); // seg 0 dur = 2s
    sv.setUint32(36, 7000, false); // seg 1 size
    sv.setUint32(40, 3000, false); // seg 1 dur = 3s
    const sidx = box('sidx', sidxPayload);

    const fileBytes = concat(ftyp, moov, sidx);
    const info = inspectMp4Header(fileBytes.buffer as ArrayBuffer);
    expect(info.fragmented).toBe(true);
    expect(info.codecMime).toBe('video/mp4; codecs="avc1.4d401f, mp4a.40.2"');
    expect(info.duration).toBe(5);
    expect(info.segments).toEqual([
      {
        startTime: 0,
        endTime: 2,
        byteStart: fileBytes.length,
        byteEnd: fileBytes.length + 4999,
      },
      {
        startTime: 2,
        endTime: 5,
        byteStart: fileBytes.length + 5000,
        byteEnd: fileBytes.length + 11999,
      },
    ]);

    const nonFrag = concat(ftyp, box('moov', box('trak', stsd)));
    expect(inspectMp4Header(nonFrag.buffer as ArrayBuffer).fragmented).toBe(false);
  });

  it('produces identical SHA-256 fingerprints with Web Crypto and fallback across single and multi-chunk files', async () => {
    const singleFile = new Blob(['ourchapter-http-fingerprint-check'], { type: 'text/plain' });
    const multiBytes = new Uint8Array(CHUNK_BYTES + 1024);
    for (let i = 0; i < multiBytes.length; i++) multiBytes[i] = (i * 31 + 7) & 0xff;
    const multiFile = new Blob([multiBytes], { type: 'application/octet-stream' });

    const nativeSingle = await fingerprint(singleFile);
    const nativeMulti = await fingerprint(multiFile);
    expect(nativeSingle).toMatch(/^[0-9a-f]{64}$/);
    expect(nativeMulti).toMatch(/^[0-9a-f]{64}$/);

    const realCrypto = globalThis.crypto;
    vi.stubGlobal('crypto', {
      getRandomValues: realCrypto.getRandomValues.bind(realCrypto),
    });
    try {
      expect(await fingerprint(singleFile)).toBe(nativeSingle);
      expect(await fingerprint(multiFile)).toBe(nativeMulti);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('recovers the original file and rejects a different file when crypto.subtle is unavailable', async () => {
    const realCrypto = globalThis.crypto;
    vi.stubGlobal('crypto', {
      getRandomValues: realCrypto.getRandomValues.bind(realCrypto),
    });
    try {
      const [task] = service.select([selection], 4);
      if (!task) throw new Error('missing task');
      http.expectOne(init).flush([receipt(0)]);
      const first = http.expectOne(path + '?offset=0');
      task.pause();
      expect(first.cancelled).toBe(true);
      const checkpoint = await task.checkpoint();
      expect(checkpoint.fingerprint).toMatch(/^[0-9a-f]{64}$/);

      const wrongFile: Selection = {
        file: new Blob(['abcdeg'], { type: 'text/plain' }),
        scope: 'personal',
      };
      await expect(service.recover(checkpoint, wrongFile)).rejects.toThrow(
        'File identity could not be verified',
      );

      const recovering = service.recover(checkpoint, selection);
      await vi.waitFor(() => {
        http.expectOne(path).flush(receipt(4));
      });
      const recovered = await recovering;
      await vi.waitFor(() => {
        http.expectOne(path + '?offset=4').flush(receipt(6, 'ready'));
      });
      await tick();
      expect(recovered.assetId).toBe('asset');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
