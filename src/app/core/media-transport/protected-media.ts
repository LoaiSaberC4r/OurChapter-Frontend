import { HttpContext, HttpHeaders, type HttpResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Lifecycle } from '@core/auth/lifecycle';
import { ApiClient } from '@core/http/api-client';
import { REFRESH_MEDIA_READ } from '@core/http/api-context';
import { firstValueFrom, map, Observable, Subject, takeUntil } from 'rxjs';
import { TYPES } from './upload-rules';

export type Mode = 'preview' | 'original' | 'playback';
export type PreviewSize = 'small' | 'preview';
export interface ByteRange {
  start: number;
  end: number;
}
export interface MediaPart {
  blob: Blob;
  mime: string;
  total: number;
  start: number;
  end: number;
}
export interface PrivateUrl {
  url: string;
  release(): void;
}
const accepted = Object.values(TYPES).flat();

export function validatePart(
  result: HttpResponse<Blob>,
  mode: Mode,
  request?: ByteRange,
): MediaPart {
  const blob = result.body;
  const mime = result.headers.get('Content-Type')?.split(';')[0]?.trim().toLowerCase();
  const declared = result.headers.get('Content-Length');
  if (
    !blob ||
    !blob.size ||
    !mime ||
    !accepted.includes(mime) ||
    (blob.type && blob.type.split(';')[0] !== mime) ||
    (mode === 'playback' && !['audio/mpeg', 'video/mp4'].includes(mime)) ||
    (mode === 'preview' && !['audio/mpeg', 'image/jpeg'].includes(mime)) ||
    (declared !== null && Number(declared) !== blob.size)
  )
    throw new Error('Unexpected media response');
  if (result.status === 200 && !request)
    return { blob, mime, start: 0, end: blob.size - 1, total: blob.size };
  const match = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(result.headers.get('Content-Range') ?? '');
  if (result.status !== 206 || !request || !match) throw new Error('Range was not honored');
  const start = Number(match[1]),
    end = Number(match[2]),
    total = Number(match[3]);
  if (
    !Number.isSafeInteger(total) ||
    start !== request.start ||
    end !== Math.min(total - 1, request.end) ||
    end - start + 1 !== blob.size
  )
    throw new Error('Unexpected media range');
  return { blob, mime, start, end, total };
}

@Injectable({ providedIn: 'root' })
export class ProtectedMedia {
  private readonly lifecycle = inject(Lifecycle);
  private readonly api = inject(ApiClient);

  epoch(): number {
    return this.lifecycle.epoch();
  }

  onAccessLoss(release: () => void): () => void {
    return this.lifecycle.register(release);
  }

  read(id: string, mode: Mode, range?: ByteRange, size?: PreviewSize): Observable<MediaPart> {
    if (!['preview', 'original', 'playback'].includes(mode)) throw new Error('Invalid media mode');
    if (size && mode !== 'preview') throw new Error('Preview size requires preview mode');
    if (
      range &&
      (!Number.isSafeInteger(range.start) ||
        !Number.isSafeInteger(range.end) ||
        range.start < 0 ||
        range.end < range.start ||
        range.end - range.start >= 4_194_304)
    )
      throw new RangeError('Invalid byte range');
    const epoch = this.lifecycle.epoch();
    const headers = range
      ? new HttpHeaders({ Range: 'bytes=' + range.start + '-' + range.end })
      : undefined;
    const query =
      mode === 'preview' && size ? { size } : ({ [mode]: true } as Record<string, boolean>);
    return this.api
      .response('GET /api/v1/media/{id}', {
        path: { id },
        query,
        headers,
        context: new HttpContext().set(REFRESH_MEDIA_READ, true),
        maxBytes: range ? range.end - range.start + 1 : 8_000_000,
      })
      .pipe(
        map((response) => {
          if (epoch !== this.lifecycle.epoch()) throw new Error('Expired media authorization');
          return validatePart(response, mode, range);
        }),
      );
  }

  // Reads larger playback derivatives or original downloads via bounded sequential range chunks.
  readBounded(
    id: string,
    mode: Extract<Mode, 'original' | 'playback'>,
    options?: {
      capsule?: string;
      chunkBytes?: number;
      maxTotalBytes?: number;
      onProgress?: (loaded: number, total: number) => void;
    },
  ): Observable<MediaPart> {
    const chunkBytes = Math.min(4_194_304, Math.max(65_536, options?.chunkBytes ?? 2_097_152));
    const maxTotalBytes = options?.maxTotalBytes ?? 150_000_000;
    return new Observable<MediaPart>((subscriber) => {
      const epoch = this.lifecycle.epoch();
      const cancel$ = new Subject<void>();
      let stopped = false;
      const stop = () => {
        if (stopped) return;
        stopped = true;
        cancel$.next();
        cancel$.complete();
      };
      const unregister = this.lifecycle.register(stop);
      void (async () => {
        try {
          const chunks: Blob[] = [];
          let offset = 0;
          let total: number | undefined;
          let mime = '';
          while (!stopped) {
            if (epoch !== this.lifecycle.epoch()) throw new Error('Expired media authorization');
            const part = await firstValueFrom(
              (options?.capsule
                ? this.api
                    .response('GET /api/v1/capsules/{id}/media/{file}', {
                      path: { id: options.capsule, file: id },
                      headers: new HttpHeaders({
                        Range: 'bytes=' + offset + '-' + (offset + chunkBytes - 1),
                      }),
                      maxBytes: chunkBytes,
                      context: new HttpContext().set(REFRESH_MEDIA_READ, true),
                    })
                    .pipe(
                      map((response) =>
                        validatePart(response, 'original', {
                          start: offset,
                          end: offset + chunkBytes - 1,
                        }),
                      ),
                    )
                : this.read(id, mode, { start: offset, end: offset + chunkBytes - 1 })
              ).pipe(takeUntil(cancel$)),
            );
            if (stopped) return;
            if (part.total > maxTotalBytes) throw new RangeError('Media exceeds download budget');
            if (total !== undefined && (part.total !== total || part.mime !== mime)) {
              throw new Error('Inconsistent media stream');
            }
            total = part.total;
            mime = part.mime;
            chunks.push(part.blob);
            offset = part.end + 1;
            options?.onProgress?.(offset, total);
            if (offset >= total) break;
          }
          if (stopped) return;
          const combined = new Blob(chunks, { type: mime });
          if (total === undefined || combined.size !== total) {
            throw new Error('Incomplete media response');
          }
          subscriber.next({
            blob: combined,
            mime,
            start: 0,
            end: combined.size - 1,
            total: combined.size,
          });
          subscriber.complete();
        } catch (error) {
          if (!stopped) subscriber.error(error);
        } finally {
          unregister();
        }
      })();
      return () => {
        stop();
        unregister();
      };
    });
  }

  objectUrl(blob: Blob | MediaSource): PrivateUrl {
    if (blob instanceof Blob && !accepted.includes(blob.type.split(';')[0] ?? ''))
      throw new Error('Unsupported media type');
    const url = URL.createObjectURL(blob);
    let active = true;
    const release = () => {
      if (!active) return;
      active = false;
      URL.revokeObjectURL(url);
      unregister();
    };
    const unregister = this.lifecycle.register(release);
    return { url, release };
  }

  /**
   * Creates an ephemeral object URL for trusted server-served SVG category fallback artwork.
   * Rendered exclusively via <img> where script execution is disabled by the browser.
   */
  svgObjectUrl(blob: Blob): PrivateUrl {
    const mime = blob.type.split(';')[0]?.trim().toLowerCase() ?? '';
    if (mime !== 'image/svg+xml' || blob.size === 0 || blob.size > 65_536) {
      throw new Error('Unsupported SVG artwork');
    }
    const url = URL.createObjectURL(blob);
    let active = true;
    const release = () => {
      if (!active) return;
      active = false;
      URL.revokeObjectURL(url);
      unregister();
    };
    const unregister = this.lifecycle.register(release);
    return { url, release };
  }
}
