import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClient } from '@core/http/api-client';
import type { components } from '@generated/api';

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

  recentMemories(limit = 6): Observable<MemoryPageModel> {
    return this.api.request('GET /api/v1/memories', {
      query: { Offset: 0, Limit: limit, View: 'gallery', Sort: 'newest' },
    });
  }

  recentBooks(): Observable<BookSummaryModel[]> {
    return this.api.request('GET /api/v1/books', {
      query: { offset: 0 },
    });
  }
}
