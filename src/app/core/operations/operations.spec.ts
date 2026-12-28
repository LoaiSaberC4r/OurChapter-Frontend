import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Lifecycle } from '@core/auth/lifecycle';
import { API_BASE } from '@core/config/config';
import { apiInterceptor } from '@core/http/api-interceptor';
import { Commands } from './commands';
import { Jobs, classify } from './jobs';
import { PagedCollection, type Page } from './pagination';

const base = 'https://private.example/api/v1';
const row = {
  id: 'j',
  state: 'completed',
  progress: 100,
  failure: null,
  version: 2,
  result: null,
  succeeded: 1,
  processed: 2,
  total: 2,
};

describe('scoped operations', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: API_BASE, useValue: base },
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    vi.useRealTimers();
    http.verify();
  });

  it('replays the original operation and head only on explicit resubmission after uncertainty', async () => {
    const input = { path: { id: 'x' }, body: { version: 4 } };
    const ticket = TestBed.inject(Commands).prepare('POST /api/v1/books/{id}/finalize', input);
    input.body.version = 99;
    const pending = firstValueFrom(ticket.send());
    const first = http.expectOne(base + '/books/x/finalize');
    expect(first.request.body).toEqual({ operation: ticket.id, version: 4 });
    await expect(firstValueFrom(ticket.send())).rejects.toThrow('Reconcile');
    first.error(new ProgressEvent('error'));
    await expect(pending).rejects.toMatchObject({ status: 0 });
    const second = firstValueFrom(ticket.send());
    const replay = http.expectOne(base + '/books/x/finalize');
    expect(replay.request.body).toEqual(first.request.body);
    replay.flush({ id: 'x', version: 5 });
    expect(await second).toMatchObject({ version: 5 });
    await expect(firstValueFrom(ticket.send())).rejects.toThrow('Reconcile');
  });

  it('invalidates stale writes on conflict and context changes', async () => {
    const commands = TestBed.inject(Commands);
    const ticket = commands.prepare('POST /api/v1/books/{id}/duplicate', {
      path: { id: 'x' },
      query: {},
    });
    const pending = firstValueFrom(ticket.send());
    http
      .expectOne((r) => r.params.get('operation') === ticket.id)
      .flush({ code: 'operation.conflict' }, { status: 409, statusText: 'Conflict' });
    await expect(pending).rejects.toMatchObject({ kind: 'operation-conflict' });
    await expect(firstValueFrom(ticket.send())).rejects.toThrow('Reconcile');
    const unused = commands.prepare('POST /api/v1/books/{id}/duplicate', {
      path: { id: 'x' },
      query: {},
    });
    TestBed.inject(Lifecycle).clear();
    await expect(firstValueFrom(unused.send())).rejects.toThrow('Reconcile');
  });

  it('preserves an immutable ticket across bounded 429 rate-limit rejections with Retry-After', async () => {
    const commands = TestBed.inject(Commands);
    const ticket = commands.prepare('POST /api/v1/books/{id}/finalize', {
      path: { id: 'x' },
      body: { version: 7 },
    });
    const firstTry = firstValueFrom(ticket.send());
    const req1 = http.expectOne(base + '/books/x/finalize');
    expect(req1.request.body).toEqual({ operation: ticket.id, version: 7 });
    req1.flush(
      { code: 'http.429' },
      { status: 429, statusText: 'Too Many Requests', headers: { 'Retry-After': '3' } },
    );
    await expect(firstTry).rejects.toMatchObject({ status: 429, retryAfterMs: 3000 });

    const secondTry = firstValueFrom(ticket.send());
    const req2 = http.expectOne(base + '/books/x/finalize');
    expect(req2.request.body).toEqual(req1.request.body);
    req2.flush({ id: 'x', version: 8 });
    expect(await secondTry).toMatchObject({ id: 'x', version: 8 });
  });

  it('reads all item outcomes and identifies partial completion after cancellation was requested', async () => {
    vi.useFakeTimers();
    const outcomes: string[] = [];
    TestBed.inject(Jobs)
      .watch('bulk', 'j')
      .subscribe((r) => outcomes.push(r.outcome));
    const path = base + '/memories/bulk-operations/j';
    http.expectOne(path).flush({ ...row, state: 'cancel-requested' });
    expect(outcomes).toEqual(['pending']);
    await vi.advanceTimersByTimeAsync(1000);
    http.expectOne(path).flush(row);
    http.expectOne(path + '/items?offset=0').flush([
      { source: 'x', outcome: 'succeeded' },
      { source: 'y', outcome: 'conflict' },
    ]);
    expect(outcomes).toEqual(['pending', 'partial']);
    expect(() => classify({ ...row, state: 'unknown' }, [])).toThrow();
    expect(classify({ ...row, state: 'cancelled' }, []).outcome).toBe('cancelled');
  });

  it('limits polling attempts and stops watching on teardown', async () => {
    vi.useFakeTimers();
    const jobs = TestBed.inject(Jobs);
    const errors = vi.fn();
    const path = base + '/exports/j';
    jobs.watch('export', 'j', 1).subscribe({ error: errors });
    http.expectOne(path).flush({ id: 'j', state: 'queued' });
    expect(errors).toHaveBeenCalledOnce();
    const watcher = jobs.watch('export', 'j').subscribe();
    http.expectOne(path).flush({ id: 'j', state: 'queued' });
    TestBed.inject(Lifecycle).clear();
    await vi.advanceTimersByTimeAsync(5000);
    expect(watcher.closed).toBe(true);
  });

  it('resets cursors, ignores stale responses, deduplicates and drops tenant rows', () => {
    type Row = { id: string };
    const first = new Subject<Page<Row>>();
    const next = new Subject<Page<Row>>();
    const read = vi.fn((filter: string) => (filter === 'first' ? first : next));
    const pages = new PagedCollection<Row, string>(TestBed.inject(Lifecycle), read);
    pages.reset('first');
    pages.reset('second');
    first.next({ items: [{ id: 'old' }] });
    next.next({ items: [{ id: 'b' }], next: { before: 'x' } });
    pages.more();
    expect(read).toHaveBeenLastCalledWith('second', { before: 'x' });
    next.next({ items: [{ id: 'b' }, { id: 'a' }] });
    expect(pages.items()).toEqual([{ id: 'b' }, { id: 'a' }]);
    TestBed.inject(Lifecycle).clear();
    expect(pages.items()).toEqual([]);
    expect(pages.next()).toBeUndefined();
  });

  it('prepares book creation and PDF export commands without crypto.randomUUID', () => {
    const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    const realCrypto = globalThis.crypto;
    vi.stubGlobal('crypto', {
      getRandomValues: realCrypto.getRandomValues.bind(realCrypto),
    });
    try {
      const commands = TestBed.inject(Commands);
      const bookTicket = commands.prepare('POST /api/v1/books', {
        body: {
          design: { title: 'HTTP Book', size: 'A4', landscape: false, language: 'en', pages: [] },
        },
      });
      const exportTicket = commands.prepare('POST /api/v1/exports', {
        body: { kind: 'pdf', target: '00000000-0000-4000-8000-000000000001' },
      });
      expect(bookTicket.id).toMatch(uuidV4);
      expect(exportTicket.id).toMatch(uuidV4);
      expect(bookTicket.id).not.toBe(exportTicket.id);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
