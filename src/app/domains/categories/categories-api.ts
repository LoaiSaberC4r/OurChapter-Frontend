import { HttpContext } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { finalize, map, Observable, of, shareReplay } from 'rxjs';
import { ApiClient } from '@core/http/api-client';
import { HANDLE_DENIAL } from '@core/http/api-context';
import { ProtectedMedia, type PrivateUrl } from '@core/media-transport/protected-media';
import type {
  CategoryImpactModel,
  CategoryInputModel,
  CategoryModel,
  CategoryOrderItemModel,
  CategoryReceiptModel,
  DeletedCategoryItem,
} from './categories-models';

const PNG_DATA_URI_PREFIX = 'data:image/png;base64,';

@Injectable({ providedIn: 'root' })
export class CategoriesDomain {
  private readonly api = inject(ApiClient);
  private readonly media = inject(ProtectedMedia);

  private defaultImageHandle?: PrivateUrl;
  private inFlightDefault?: Observable<string>;
  private readonly artworkPool = new Map<string, PrivateUrl>();

  constructor() {
    this.media.onAccessLoss(() => this.clearArtworkCache());
  }

  private denialHandled(): HttpContext {
    return new HttpContext().set(HANDLE_DENIAL, true);
  }

  list(): Observable<readonly CategoryModel[]> {
    return this.api.request('GET /api/v1/categories');
  }

  create(body: CategoryInputModel): Observable<CategoryReceiptModel> {
    return this.api.request('POST /api/v1/categories', { body });
  }

  update(id: string, body: CategoryInputModel): Observable<CategoryReceiptModel> {
    return this.api.request('PUT /api/v1/categories/{id}', {
      path: { id },
      body,
      context: this.denialHandled(),
    });
  }

  reorder(items: readonly CategoryOrderItemModel[]): Observable<readonly CategoryModel[]> {
    return this.api.request('PUT /api/v1/categories/reorder', {
      body: { items: [...items] },
    });
  }

  reset(id: string, version: number): Observable<CategoryReceiptModel> {
    return this.api.request('POST /api/v1/categories/{id}/reset', {
      path: { id },
      query: { version },
      context: this.denialHandled(),
    });
  }

  impact(id: string): Observable<CategoryImpactModel> {
    return this.api.request('GET /api/v1/categories/{id}/impact', {
      path: { id },
      context: this.denialHandled(),
    });
  }

  softDelete(
    target: string,
    version: number,
    replacement?: string | null,
  ): Observable<CategoryReceiptModel> {
    return this.api.request('POST /api/v1/deleted', {
      body: {
        kind: 'category',
        target,
        version,
        replacement: replacement ?? null,
      },
      context: this.denialHandled(),
    });
  }

  listDeleted(offset = 0): Observable<readonly DeletedCategoryItem[]> {
    return this.api.request('GET /api/v1/deleted', {
      query: { offset, kind: 'category' },
    });
  }

  restoreDeleted(id: string, version: number): Observable<CategoryReceiptModel> {
    return this.api.request('POST /api/v1/deleted/{id}/restore', {
      path: { id },
      query: { version },
      context: this.denialHandled(),
    });
  }

  requestPermanentDelete(id: string, version: number): Observable<CategoryReceiptModel> {
    return this.api.request('POST /api/v1/deleted/{id}/request', {
      path: { id },
      query: { version },
      context: this.denialHandled(),
    });
  }

  approvePermanentDelete(id: string, version: number): Observable<CategoryReceiptModel> {
    return this.api.request('POST /api/v1/deleted/{id}/approve', {
      path: { id },
      query: { version },
      context: this.denialHandled(),
    });
  }

  rejectPermanentDelete(id: string, version: number): Observable<CategoryReceiptModel> {
    return this.api.request('POST /api/v1/deleted/{id}/reject', {
      path: { id },
      query: { version },
      context: this.denialHandled(),
    });
  }

  loadDefaultImage(): Observable<string> {
    if (this.defaultImageHandle) {
      return of(this.defaultImageHandle.url);
    }
    if (this.inFlightDefault) {
      return this.inFlightDefault;
    }
    const epoch = this.media.epoch();
    const request$ = this.api
      .request('GET /api/v1/categories/default-image', { maxBytes: 65_536 })
      .pipe(
        map((blob) => {
          if (epoch !== this.media.epoch()) throw new Error('Expired media authorization');
          const typed =
            blob.type && blob.type.startsWith('image/svg+xml')
              ? blob
              : new Blob([blob], { type: 'image/svg+xml' });
          this.defaultImageHandle?.release();
          this.defaultImageHandle = this.media.svgObjectUrl(typed);
          return this.defaultImageHandle.url;
        }),
        finalize(() => {
          this.inFlightDefault = undefined;
        }),
        shareReplay(1),
      );
    this.inFlightDefault = request$;
    return request$;
  }

  /**
   * Decodes server-validated inline PNG catalog artwork into an ephemeral same-origin blob URL
   * so all category cards satisfy localPreview() without binding raw data URIs directly.
   */
  resolveInlineArtwork(dataUri: string): string | null {
    if (!dataUri.startsWith(PNG_DATA_URI_PREFIX) || dataUri.length > 65_536) {
      return null;
    }
    const cached = this.artworkPool.get(dataUri);
    if (cached) return cached.url;
    try {
      const raw = atob(dataUri.slice(PNG_DATA_URI_PREFIX.length));
      const bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) {
        bytes[i] = raw.charCodeAt(i);
      }
      const handle = this.media.objectUrl(new Blob([bytes], { type: 'image/png' }));
      this.artworkPool.set(dataUri, handle);
      return handle.url;
    } catch {
      return null;
    }
  }

  clearArtworkCache(): void {
    this.inFlightDefault = undefined;
    this.defaultImageHandle?.release();
    this.defaultImageHandle = undefined;
    for (const handle of this.artworkPool.values()) {
      handle.release();
    }
    this.artworkPool.clear();
  }
}
