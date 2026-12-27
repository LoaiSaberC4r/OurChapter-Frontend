import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { API_BASE } from '@core/config/config';
import { apiInterceptor } from '@core/http/api-interceptor';
import { ProtectedMedia } from '@core/media-transport/protected-media';
import { MemoriesDomain } from './memories-api';
import { MemoryComposerHandoff } from './memories-draft';
import {
  deduplicateTags,
  diffMemoryChanges,
  normalizeTagKey,
  reconcilePrimaryPhoto,
  reorderMemoryPhotos,
  type MemoryContentModel,
} from './memories-models';
import { TagsDomain } from './tags-api';

const base = 'https://private.example/api/v1';

const sampleContent: MemoryContentModel = {
  title: 'Evening Walk',
  date: '2026-04-01',
  photos: ['p1', 'p2'],
  categories: ['c1'],
  primary: 'p1',
  description: 'By the river',
  location: 'Cairo',
  tags: ['Cairo', 'Sunset'],
  extras: null,
  links: ['https://example.test/watch'],
};

describe('MemoriesDomain, TagsDomain, and business rules', () => {
  let http: HttpTestingController;
  let memories: MemoriesDomain;
  let tags: TagsDomain;
  let handoff: MemoryComposerHandoff;

  let onAccessLossCallbacks: (() => void)[];

  beforeEach(() => {
    onAccessLossCallbacks = [];
    TestBed.configureTestingModule({
      providers: [
        { provide: API_BASE, useValue: base },
        {
          provide: ProtectedMedia,
          useValue: {
            onAccessLoss: (cb: () => void) => {
              onAccessLossCallbacks.push(cb);
              return () => {};
            },
          },
        },
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    memories = TestBed.inject(MemoriesDomain);
    tags = TestBed.inject(TagsDomain);
    handoff = TestBed.inject(MemoryComposerHandoff);
  });

  afterEach(() => {
    http.verify();
  });

  it('keeps criteria out of request URLs across all views', async () => {
    for (const view of ['gallery', 'category', 'timeline', 'book'] as const) {
      const result = firstValueFrom(
        memories.list({ search: 'secret phrase', location: 'somewhere', view }),
      );
      const req = http.expectOne(base + '/memories/explore');
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toMatchObject({
        view,
        search: 'secret phrase',
        location: 'somewhere',
      });
      req.flush({ items: [], offset: 0, limit: 24 });
      await result;
    }
  });
  it('enforces primary photo rules across single, multiple, reorder, and removal', () => {
    expect(reconcilePrimaryPhoto([], null)).toBeNull();
    expect(reconcilePrimaryPhoto(['p1'], null)).toBe('p1');
    expect(reconcilePrimaryPhoto(['p1', 'p2'], null)).toBeNull();
    expect(reconcilePrimaryPhoto(['p1', 'p2'], 'p2')).toBe('p2');
    // Reordering preserves primary photo
    const reordered = reorderMemoryPhotos(['p1', 'p2', 'p3'], 2, 0);
    expect(reordered).toEqual(['p3', 'p1', 'p2']);
    expect(reconcilePrimaryPhoto(reordered, 'p2')).toBe('p2');
    // Removing primary among 3 photos forces explicit reselection
    expect(reconcilePrimaryPhoto(['p3', 'p1'], 'p2')).toBeNull();
    // Removing down to 1 photo auto-selects remaining photo
    expect(reconcilePrimaryPhoto(['p3'], 'p2')).toBe('p3');
  });

  it('normalizes and deduplicates English and Arabic tags', () => {
    expect(normalizeTagKey('  إسكندرية  ')).toBe(normalizeTagKey('اسكندرية'));
    expect(deduplicateTags(['Cairo', '  cairo ', 'إسكندرية', 'اسكندرية', '   '])).toEqual([
      'Cairo',
      'إسكندرية',
    ]);
  });

  it('computes field diffs for 409 concurrent edit conflicts', () => {
    const server: MemoryContentModel = {
      ...sampleContent,
      title: 'Evening Walk Updated',
      location: 'Alexandria',
    };
    const diffs = diffMemoryChanges(sampleContent, server);
    expect(diffs.map((d) => d.field)).toEqual(['title', 'location']);
  });

  it('uses one idempotent operation UUID on POST /memories and replays safely on network failure', async () => {
    const ticket = memories.prepareCreate(sampleContent);
    const firstAttempt = firstValueFrom(ticket.send());
    const req1 = http.expectOne((r) => r.url === base + '/memories');
    expect(req1.request.method).toBe('POST');
    expect(req1.request.params.get('operation')).toBe(ticket.id);
    req1.error(new ProgressEvent('error'));
    await expect(firstAttempt).rejects.toMatchObject({ status: 0 });

    const secondAttempt = firstValueFrom(ticket.send());
    const req2 = http.expectOne((r) => r.url === base + '/memories');
    expect(req2.request.params.get('operation')).toBe(ticket.id);
    req2.flush({ id: 'mem-1', version: 1 });
    expect(await secondAttempt).toEqual({ id: 'mem-1', version: 1 });
  });

  it('sends one operation UUID to POST /media/grouping/accept without calling POST /memories', async () => {
    const ticket = memories.prepareAcceptGrouping(sampleContent);
    const promise = firstValueFrom(ticket.send());
    const req = http.expectOne(base + '/media/grouping/accept');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ operation: ticket.id, content: sampleContent });
    req.flush({ id: 'mem-grouped', version: 1 });
    expect(await promise).toEqual({ id: 'mem-grouped', version: 1 });
  });

  it('clears ephemeral handoff state on access loss', () => {
    handoff.setMediaSelection([
      { id: 'p1', kind: 'photo', mime: 'image/jpeg' },
      { id: 'v1', kind: 'video', mime: 'video/mp4' },
    ]);
    handoff.saveListQuery({ search: 'Cairo' });
    for (const cb of onAccessLossCallbacks) cb();
    expect(handoff.consumeSeed()).toBeNull();
    expect(handoff.lastListQuery()).toBeNull();
  });

  it('calls tag rename, merge, and delete with exact versions', async () => {
    const renameP = firstValueFrom(tags.rename('t1', 2, 'New Name'));
    const renameReq = http.expectOne(base + '/tags/t1');
    expect(renameReq.request.method).toBe('PUT');
    expect(renameReq.request.body).toEqual({ version: 2, name: 'New Name' });
    renameReq.flush({ id: 't1', version: 3 });
    expect(await renameP).toEqual({ id: 't1', version: 3 });

    const mergeP = firstValueFrom(tags.merge('t1', 3, 't2', 5));
    const mergeReq = http.expectOne(base + '/tags/t1/merge');
    expect(mergeReq.request.method).toBe('POST');
    expect(mergeReq.request.body).toEqual({ version: 3, target: 't2', targetVersion: 5 });
    mergeReq.flush({ id: 't2', version: 5 });
    expect(await mergeP).toEqual({ id: 't2', version: 5 });

    const deleteP = firstValueFrom(tags.delete('t2', 5));
    const deleteReq = http.expectOne(base + '/tags/t2?version=5');
    expect(deleteReq.request.method).toBe('DELETE');
    deleteReq.flush({ id: 't2', version: 5 });
    expect(await deleteP).toEqual({ id: 't2', version: 5 });
  });
});
