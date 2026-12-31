import { HttpContext } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { ApiClient } from '@core/http/api-client';
import { HANDLE_DENIAL } from '@core/http/api-context';
import { ProtectedMedia, type PrivateUrl } from '@core/media-transport/protected-media';
import { decodePngDataUri } from '@shared/utils/catalog-artwork';
import type { AdminReceiptModel, CatalogInputModel, CatalogViewModel } from './admin-models';

@Injectable({ providedIn: 'root' })
export class AdminCatalogDomain {
  private readonly api = inject(ApiClient);
  private readonly media = inject(ProtectedMedia);

  private readonly artworkPool = new Map<string, PrivateUrl>();

  private unregisterAccessLoss: (() => void) | null = null;

  constructor() {
    this.bindAccessLoss();
  }

  private bindAccessLoss(): void {
    this.unregisterAccessLoss?.();
    this.unregisterAccessLoss = this.media.onAccessLoss(() => {
      this.unregisterAccessLoss = null;
      this.clearArtworkCache();
      this.bindAccessLoss();
    });
  }

  private localDenial(): HttpContext {
    return new HttpContext().set(HANDLE_DENIAL, true);
  }

  list(): Observable<readonly CatalogViewModel[]> {
    return this.api.request('GET /api/v1/admin/catalog', {
      context: this.localDenial(),
    });
  }

  create(body: CatalogInputModel): Observable<AdminReceiptModel> {
    return this.api.request('POST /api/v1/admin/catalog', {
      body,
      context: this.localDenial(),
    });
  }

  update(id: string, body: CatalogInputModel): Observable<AdminReceiptModel> {
    return this.api.request('PUT /api/v1/admin/catalog/{id}', {
      path: { id },
      body,
      context: this.localDenial(),
    });
  }

  /**
   * Decodes server-validated inline PNG artwork into a same-origin ephemeral blob URL
   * managed by ProtectedMedia so it is automatically revoked on logout or context loss.
   */
  resolveArtworkPreview(dataUri: string | null | undefined): string | null {
    if (!dataUri) return null;
    const cached = this.artworkPool.get(dataUri);
    if (cached) return cached.url;
    const bytes = decodePngDataUri(dataUri);
    if (!bytes) return null;
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const handle = this.media.objectUrl(new Blob([copy], { type: 'image/png' }));
    this.artworkPool.set(dataUri, handle);
    return handle.url;
  }

  createTemporaryPreview(bytes: Uint8Array): PrivateUrl {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    return this.media.objectUrl(new Blob([copy], { type: 'image/png' }));
  }

  clearArtworkCache(): void {
    for (const handle of this.artworkPool.values()) {
      handle.release();
    }
    this.artworkPool.clear();
  }
}
