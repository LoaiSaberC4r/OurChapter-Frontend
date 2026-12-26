import type { components } from '@generated/api';
import { HttpContext } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClient } from '@core/http/api-client';
import { HANDLE_DENIAL } from '@core/http/api-context';
import { Commands, type CommandTicket } from '@core/operations/commands';
import type {
  DeletedMemoryItem,
  MemoryAuditModel,
  MemoryContentModel,
  MemoryListQuery,
  MemoryMatchModel,
  MemoryPageModel,
  MemoryReceiptModel,
  MemoryViewModel,
  MemoryWarningModel,
} from './memories-models';

@Injectable({ providedIn: 'root' })
export class MemoriesDomain {
  private readonly api = inject(ApiClient);
  private readonly commands = inject(Commands);

  private denialHandled(): HttpContext {
    return new HttpContext().set(HANDLE_DENIAL, true);
  }

  list(query: MemoryListQuery = {}): Observable<MemoryPageModel> {
    const offset = Math.max(0, query.offset ?? 0);
    const limit = Math.min(100, Math.max(1, query.limit ?? 24));
    return this.api.request(
      query.view === 'book' ? 'GET /api/v1/books/automatic' : 'GET /api/v1/memories',
      {
        query: {
          Search: query.search?.trim() || undefined,
          Category: query.category || undefined,
          Tag: query.tag?.trim() || undefined,
          Location: query.location?.trim() || undefined,
          From: query.from || undefined,
          Until: query.until || undefined,
          Categories: query.categories,
          Tags: query.tags,
          AllCategories: query.allCategories,
          AllTags: query.allTags,
          ModifiedFrom: query.modifiedFrom,
          ModifiedUntil: query.modifiedUntil,
          Creator: query.creator,
          MediaType: query.mediaType,
          Favorite: query.favorite,
          Favorites: query.favorites,
          Book: query.book,
          After: query.after,
          Offset: query.after ? 0 : offset,
          Limit: limit,
          View: query.view ?? 'gallery',
          Sort: query.sort ?? 'newest',
        },
      },
    );
  }

  get(id: string): Observable<MemoryViewModel> {
    return this.api.request('GET /api/v1/memories/{id}', {
      path: { id },
      context: this.denialHandled(),
    });
  }

  interactions(target: string, offset = 0) {
    return this.api.request('GET /api/v1/interactions', {
      query: { target, resource: 'memory', offset },
    });
  }
  interact(input: Omit<components['schemas']['InteractionInput'], 'resource'>) {
    return this.api.request('POST /api/v1/interactions', {
      body: { ...input, resource: 'memory' },
    });
  }
  editComment(id: string, version: number, body: string) {
    return this.api.request('PUT /api/v1/interactions/{id}', {
      path: { id },
      body: { version, body },
    });
  }
  removeInteraction(id: string, version?: number) {
    return this.api.request('DELETE /api/v1/interactions/{id}', {
      path: { id },
      query: { version },
    });
  }
  bulk(body: Omit<components['schemas']['BulkRequest'], 'operation'>) {
    return this.commands.prepare('POST /api/v1/memories/bulk-operations', { body });
  }
  bulkStatus(id: string) {
    return this.api.request('GET /api/v1/memories/bulk-operations/{id}', { path: { id } });
  }
  bulkCancel(id: string) {
    return this.api.request('POST /api/v1/memories/bulk-operations/{id}/cancel', { path: { id } });
  }
  bulkItems(id: string, offset: number) {
    return this.api.request('GET /api/v1/memories/bulk-operations/{id}/items', {
      path: { id },
      query: { offset },
    });
  }
  deleted(offset: number, kind?: string) {
    return this.api.request('GET /api/v1/deleted', { query: { kind, offset } });
  }

  prepareCreate(content: MemoryContentModel): CommandTicket<MemoryReceiptModel> {
    return this.commands.prepare('POST /api/v1/memories', {
      body: content,
    });
  }

  prepareAcceptGrouping(content: MemoryContentModel): CommandTicket<MemoryReceiptModel> {
    return this.commands.prepare('POST /api/v1/media/grouping/accept', {
      body: { content },
    });
  }

  update(id: string, version: number, content: MemoryContentModel): Observable<MemoryReceiptModel> {
    return this.api.request('PUT /api/v1/memories/{id}', {
      path: { id },
      query: { version },
      body: content,
      context: this.denialHandled(),
    });
  }

  prepareDuplicate(
    id: string,
    version: number,
    title?: string | null,
  ): CommandTicket<MemoryReceiptModel> {
    return this.commands.prepare('POST /api/v1/memories/{id}/duplicate', {
      path: { id },
      body: { version, title: title?.trim() || null },
    });
  }

  duplicateSuggestions(id: string): Observable<readonly MemoryMatchModel[]> {
    return this.api.request('GET /api/v1/memories/{id}/duplicate-suggestions', {
      path: { id },
      context: this.denialHandled(),
    });
  }

  quality(id: string): Observable<readonly MemoryWarningModel[]> {
    return this.api.request('GET /api/v1/memories/{id}/quality', {
      path: { id },
      context: this.denialHandled(),
    });
  }

  activities(id: string, before?: string): Observable<readonly MemoryAuditModel[]> {
    return this.api.request('GET /api/v1/memories/{id}/activities', {
      path: { id },
      query: before ? { before } : undefined,
      context: this.denialHandled(),
    });
  }

  softDelete(target: string, version: number): Observable<MemoryReceiptModel> {
    return this.api.request('POST /api/v1/deleted', {
      body: { kind: 'memory', target, version },
      context: this.denialHandled(),
    });
  }

  listDeleted(offset = 0): Observable<readonly DeletedMemoryItem[]> {
    return this.api.request('GET /api/v1/deleted', {
      query: { offset, kind: 'memory' },
    });
  }

  restoreDeleted(id: string, version: number): Observable<MemoryReceiptModel> {
    return this.api.request('POST /api/v1/deleted/{id}/restore', {
      path: { id },
      query: { version },
      context: this.denialHandled(),
    });
  }

  requestPermanentDelete(id: string, version: number): Observable<MemoryReceiptModel> {
    return this.api.request('POST /api/v1/deleted/{id}/request', {
      path: { id },
      query: { version },
      context: this.denialHandled(),
    });
  }

  approvePermanentDelete(id: string, version: number): Observable<MemoryReceiptModel> {
    return this.api.request('POST /api/v1/deleted/{id}/approve', {
      path: { id },
      query: { version },
      context: this.denialHandled(),
    });
  }

  rejectPermanentDelete(id: string, version: number): Observable<MemoryReceiptModel> {
    return this.api.request('POST /api/v1/deleted/{id}/reject', {
      path: { id },
      query: { version },
      context: this.denialHandled(),
    });
  }
}
