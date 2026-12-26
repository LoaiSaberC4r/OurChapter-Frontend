import { inject, Injectable } from '@angular/core';
import { ApiClient } from '@core/http/api-client';
import { Commands, type CommandTicket } from '@core/operations/commands';
import {
  ProtectedMedia,
  type MediaPart,
  type PreviewSize,
  type PrivateUrl,
} from '@core/media-transport/protected-media';
import {
  RangePlayer,
  type ProgressivePlaybackOptions,
  type StreamMode,
} from '@core/media-transport/range-player';
import { UploadCheckpointStore } from '@core/media-transport/upload-checkpoints';
import {
  ALL_ACCEPT,
  CHUNK_BYTES,
  FILE_LIMITS,
  MAX_BATCH,
  MAX_VOICE_SECONDS,
  TYPES,
  type Checkpoint,
  type Scope,
  type Selection,
} from '@core/media-transport/upload-rules';
import { Uploads, type UploadTask } from '@core/media-transport/uploads';
import type { components } from '@generated/api';
import { finalize, map, Observable, of, shareReplay, switchMap } from 'rxjs';
import type {
  DeletedMediaItem,
  MediaDependencies,
  MediaGroupInput,
  MediaListPage,
  MediaListQuery,
  MediaMatch,
  MediaMetadata,
  MediaProposedGroup,
  MediaQualityInfo,
  MediaReceipt,
} from './media-models';
import { MediaUploadManager } from './upload-manager';

export const PHOTO_ACCEPT = TYPES.photo.join(',');
export const MEDIA_ACCEPT = ALL_ACCEPT;
export const PHOTO_MAX_BYTES = FILE_LIMITS.photo;
export const UPLOAD_CHUNK_BYTES = CHUNK_BYTES;
export const MEDIA_MAX_BATCH = MAX_BATCH;
export const VOICE_MAX_SECONDS = MAX_VOICE_SECONDS;

export type PhotoScope = Extract<Scope, 'staged' | 'shared'>;
export type { ProgressivePlaybackOptions, StreamMode };
export type PhotoUploadTask = UploadTask;
export type PhotoCheckpoint = Checkpoint;
export type PrivateMediaHandle = PrivateUrl;

export function validatePhotoFile(file: Blob): 'media.unsupported' | 'media.limit' | null {
  if (!TYPES.photo.includes(file.type)) return 'media.unsupported';
  if (!Number.isSafeInteger(file.size) || file.size < 1 || file.size > PHOTO_MAX_BYTES)
    return 'media.limit';
  return null;
}

const PREVIEW_CACHE_LIMIT = 96;

@Injectable({ providedIn: 'root' })
export class MediaDomain {
  private readonly api = inject(ApiClient);
  private readonly commands = inject(Commands);
  private readonly uploads = inject(Uploads);
  private readonly media = inject(ProtectedMedia);
  private readonly rangePlayer = inject(RangePlayer);
  private readonly checkpointStore = inject(UploadCheckpointStore);

  private readonly previewPool = new Map<string, PrivateUrl>();
  private readonly inFlightPreviews = new Map<string, Observable<string>>();

  constructor() {
    this.media.onAccessLoss(() => this.clearPreviewCache());
  }

  startPhotoUpload(file: Blob, scope: PhotoScope, chunkBytes = CHUNK_BYTES): UploadTask {
    const selection: Selection = { file, scope };
    const [task] = this.uploads.select([selection], chunkBytes);
    if (!task) throw new Error('upload.init');
    return task;
  }

  recoverPhotoUpload(checkpoint: Checkpoint, file: Blob): Promise<UploadTask> {
    return this.uploads.recover(checkpoint, { file, scope: checkpoint.scope });
  }

  capsuleUploads() {
    return new MediaUploadManager(this.uploads, this.media);
  }
  capsuleMedia(capsule: string, file: string) {
    return this.media
      .readBounded(file, 'original', { capsule, maxTotalBytes: 500_000_000 })
      .pipe(map((part) => ({ handle: this.media.objectUrl(part.blob), mime: part.mime })));
  }
  createUploadManager(): MediaUploadManager {
    return new MediaUploadManager(this.uploads, this.media, this.checkpointStore);
  }

  loadPreview(id: string, size?: PreviewSize): Observable<PrivateUrl> {
    return this.media
      .read(id, 'preview', undefined, size)
      .pipe(map((part) => this.media.objectUrl(part.blob)));
  }

  /**
   * Deduplicated, bounded LRU preview URL pool cleared automatically on logout/access loss.
   * Ideal for media grids, pickers, and similarity strips.
   */
  acquirePreview(id: string, size?: PreviewSize): Observable<string> {
    const cacheKey = `${id}:${size ?? 'thumb'}`;
    const cached = this.previewPool.get(cacheKey);
    if (cached) {
      // Refresh LRU order.
      this.previewPool.delete(cacheKey);
      this.previewPool.set(cacheKey, cached);
      return of(cached.url);
    }
    const existing = this.inFlightPreviews.get(cacheKey);
    if (existing) return existing;

    const requestEpoch = this.media.epoch();
    const request$ = this.media.read(id, 'preview', undefined, size).pipe(
      map((part) => {
        if (requestEpoch !== this.media.epoch()) throw new Error('Expired media authorization');
        const handle = this.media.objectUrl(part.blob);
        this.putCachedPreview(cacheKey, handle);
        return handle.url;
      }),
      finalize(() => {
        this.inFlightPreviews.delete(cacheKey);
      }),
      shareReplay(1),
    );
    this.inFlightPreviews.set(cacheKey, request$);
    return request$;
  }

  invalidatePreview(id: string): void {
    for (const suffix of ['thumb', 'small', 'preview']) {
      const key = `${id}:${suffix}`;
      this.previewPool.get(key)?.release();
      this.previewPool.delete(key);
    }
  }

  clearPreviewCache(): void {
    this.inFlightPreviews.clear();
    for (const handle of this.previewPool.values()) {
      handle.release();
    }
    this.previewPool.clear();
  }

  createLocalPreview(file: Blob): PrivateUrl {
    return this.media.objectUrl(file);
  }

  list(query: MediaListQuery = {}): Observable<MediaListPage> {
    const offset = Math.max(0, query.offset ?? 0);
    const limit = Math.min(99, Math.max(1, query.limit ?? 24));
    // Request limit + 1 to determine exact hasMore without changing the AssetInfo[] wire shape.
    const requestLimit = Math.min(100, limit + 1);
    return this.api
      .request('GET /api/v1/media', {
        query: {
          offset,
          limit: requestLimit,
          kind: query.kind,
          voice: query.voice,
          scope: query.scope ?? 'shared',
          search: query.search?.trim() || undefined,
          from: query.from || undefined,
          until: query.until || undefined,
          sort: query.sort,
        },
      })
      .pipe(
        map((rows) => {
          const hasMore = rows.length > limit;
          const items = hasMore ? rows.slice(0, limit) : rows;
          return { items, offset, limit, hasMore };
        }),
      );
  }

  metadata(id: string): Observable<MediaMetadata> {
    return this.api.request('GET /api/v1/media/{id}/metadata', { path: { id } });
  }

  quality(
    id: string,
    dimensions?: { widthMm: number; heightMm: number },
  ): Observable<MediaQualityInfo> {
    return this.api.request('GET /api/v1/media/{id}/quality', {
      path: { id },
      query: dimensions
        ? { widthMm: dimensions.widthMm, heightMm: dimensions.heightMm }
        : undefined,
    });
  }

  similar(id: string): Observable<readonly MediaMatch[]> {
    return this.api.request('GET /api/v1/media/{id}/similar', { path: { id } });
  }

  dependencies(id: string): Observable<MediaDependencies> {
    return this.api.request('GET /api/v1/media/{id}/dependencies', { path: { id } });
  }

  prepareRegenerateDerivatives(id: string, version: number): CommandTicket<MediaReceipt> {
    return this.commands.prepare('POST /api/v1/media/{id}/regenerate-derivatives', {
      path: { id },
      query: { version },
    });
  }

  groupingPreview(input: MediaGroupInput): Observable<readonly MediaProposedGroup[]> {
    return this.api.request('POST /api/v1/media/grouping/preview', { body: input });
  }

  /**
   * Preserves the Phase 03 Memories integration boundary for POST /api/v1/media/grouping/accept.
   * Creating a full memory requires mandatory title, date, categories, and primary photo.
   */
  prepareAcceptGrouping(
    content: components['schemas']['MemoryContent'],
  ): CommandTicket<MediaReceipt> {
    return this.commands.prepare('POST /api/v1/media/grouping/accept', {
      body: { content },
    });
  }

  loadPlaybackUrl(
    id: string,
    onProgress?: (loaded: number, total: number) => void,
  ): Observable<PrivateUrl> {
    return this.media
      .readBounded(id, 'playback', {
        chunkBytes: 1_048_576,
        maxTotalBytes: 250_000_000,
        onProgress,
      })
      .pipe(map((part) => this.media.objectUrl(part.blob)));
  }

  supportsAudioRangeStream(): boolean {
    return this.rangePlayer.supported();
  }

  playAudioRangeStream(element: HTMLAudioElement, id: string, onFailure: () => void): () => void {
    return this.rangePlayer.play(element, id, onFailure);
  }

  attachProgressivePlayback(
    element: HTMLMediaElement,
    id: string,
    options: ProgressivePlaybackOptions,
  ): () => void {
    return this.rangePlayer.attachProgressive(element, id, options);
  }

  downloadOriginal(
    id: string,
    onProgress?: (loaded: number, total: number) => void,
  ): Observable<MediaPart> {
    return this.media.readBounded(id, 'original', {
      chunkBytes: 2_097_152,
      maxTotalBytes: 500_000_000,
      onProgress,
    });
  }

  loadTextAttachment(id: string): Observable<string> {
    return this.media
      .readBounded(id, 'original', { chunkBytes: 524_288, maxTotalBytes: 2_000_000 })
      .pipe(switchMap((part) => part.blob.text()));
  }

  loadPdfAttachmentUrl(id: string): Observable<PrivateUrl> {
    return this.media
      .readBounded(id, 'original', { chunkBytes: 2_097_152, maxTotalBytes: 50_000_000 })
      .pipe(map((part) => this.media.objectUrl(part.blob)));
  }

  listDeleted(
    offset = 0,
    kind: 'media' | undefined = 'media',
  ): Observable<readonly DeletedMediaItem[]> {
    return this.api.request('GET /api/v1/deleted', {
      query: { offset, kind },
    });
  }

  softDeleteMedia(targetId: string, version: number): Observable<MediaReceipt> {
    return this.api.request('POST /api/v1/deleted', {
      body: { kind: 'media', target: targetId, version },
    });
  }

  restoreDeleted(deletionId: string, version: number): Observable<MediaReceipt> {
    return this.api.request('POST /api/v1/deleted/{id}/restore', {
      path: { id: deletionId },
      query: { version },
    });
  }

  requestPermanentDelete(deletionId: string, version: number): Observable<MediaReceipt> {
    return this.api.request('POST /api/v1/deleted/{id}/request', {
      path: { id: deletionId },
      query: { version },
    });
  }

  approvePermanentDelete(deletionId: string, version: number): Observable<MediaReceipt> {
    return this.api.request('POST /api/v1/deleted/{id}/approve', {
      path: { id: deletionId },
      query: { version },
    });
  }

  rejectPermanentDelete(deletionId: string, version: number): Observable<MediaReceipt> {
    return this.api.request('POST /api/v1/deleted/{id}/reject', {
      path: { id: deletionId },
      query: { version },
    });
  }

  private putCachedPreview(key: string, handle: PrivateUrl): void {
    const previous = this.previewPool.get(key);
    if (previous) {
      previous.release();
      this.previewPool.delete(key);
    }
    while (this.previewPool.size >= PREVIEW_CACHE_LIMIT) {
      const oldestKey = this.previewPool.keys().next().value;
      if (!oldestKey) break;
      this.previewPool.get(oldestKey)?.release();
      this.previewPool.delete(oldestKey);
    }
    this.previewPool.set(key, handle);
  }
}
