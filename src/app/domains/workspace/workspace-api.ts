import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClient } from '@core/http/api-client';
import type { components } from '@generated/api';

export type NoticeModel = components['schemas']['NoticeView'];
export type JourneyStatsModel = components['schemas']['JourneyStats'];
export type MemoryCardModel = components['schemas']['MemoryCard'];
export type MemoryPageModel = components['schemas']['PageOfMemoryCard'];
export type BookSummaryModel = components['schemas']['BookInfo'];

export function bookCoverMediaId(book: BookSummaryModel): string | null {
  return typeof book.coverMediaId === 'string' && book.coverMediaId.trim()
    ? book.coverMediaId
    : null;
}

@Injectable({ providedIn: 'root' })
export class WorkspaceDomain {
  private readonly api = inject(ApiClient);

  journeyStats(): Observable<JourneyStatsModel> {
    return this.api.request('GET /api/v1/journey');
  }

  journeyDiscover(
    mode: 'today' | 'anniversary' | 'engagement' | 'wedding' | 'special',
    offset = 0,
  ): Observable<MemoryCardModel[]> {
    return this.api.request('GET /api/v1/journey/{mode}', {
      path: { mode },
      query: { offset },
    });
  }

  review(year: number, offset: number) {
    return this.api.request('GET /api/v1/journey/review/{year}', {
      path: { year },
      query: { offset },
    });
  }
  places(search: string, offset: number, pins: boolean) {
    return this.api.request('GET /api/v1/journey/places', { query: { search, offset, pins } });
  }
  notices(unread = false, offset = 0) {
    return this.api.request('GET /api/v1/notifications', { query: { unread, offset } });
  }
  unread() {
    return this.api.request('GET /api/v1/notifications/unread');
  }
  target(id: string) {
    return this.api.request('GET /api/v1/notifications/{id}/target', { path: { id } });
  }
  read(id: string) {
    return this.api.request('POST /api/v1/notifications/{id}/read', { path: { id } });
  }
  readAll() {
    return this.api.request('POST /api/v1/notifications/read-all');
  }
  dismiss(id: string) {
    return this.api.request('DELETE /api/v1/notifications/{id}', { path: { id } });
  }
  pushKey() {
    return this.api.request('GET /api/v1/notifications/push');
  }
  subscribe(body: components['schemas']['Subscribe']) {
    return this.api.request('POST /api/v1/notifications/push', { body });
  }
  unsubscribe(id: string) {
    return this.api.request('DELETE /api/v1/notifications/push/{id}', { path: { id } });
  }
  capsules(offset = 0) {
    return this.api.request('GET /api/v1/capsules', { query: { offset } });
  }
  contents(id: string) {
    return this.api.request('GET /api/v1/capsules/{id}/contents', { path: { id } });
  }
  saveCapsule(body: components['schemas']['DraftCapsule'], id?: string) {
    return id
      ? this.api.request('PUT /api/v1/capsules/{id}', { path: { id }, body })
      : this.api.request('POST /api/v1/capsules', { body });
  }
  seal(id: string, version: number) {
    return this.api.request('POST /api/v1/capsules/{id}/seal', {
      path: { id },
      query: { version },
    });
  }
  recentMemories(limit = 6): Observable<MemoryPageModel> {
    return this.api.request('GET /api/v1/memories', {
      query: { Offset: 0, Limit: limit, View: 'gallery', Sort: 'newest' },
    });
  }

  linkedBook(id: string) {
    return this.api.request('GET /api/v1/books/{id}', { path: { id } });
  }
  recentBooks(offset = 0): Observable<BookSummaryModel[]> {
    return this.api.request('GET /api/v1/books', {
      query: { offset },
    });
  }
}
