import { HttpHeaders, type HttpResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Lifecycle } from '@core/auth/lifecycle';
import { ApiClient } from '@core/http/api-client';
import { map, type Observable } from 'rxjs';
import { TYPES } from './upload-rules';

export type Mode = 'preview' | 'original' | 'playback';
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

  read(id: string, mode: Mode, range?: ByteRange): Observable<MediaPart> {
    if (!['preview', 'original', 'playback'].includes(mode)) throw new Error('Invalid media mode');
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
    return this.api
      .response('GET /api/v1/media/{id}', {
        path: { id },
        query: { [mode]: true },
        headers,
        maxBytes: range ? range.end - range.start + 1 : 8_000_000,
      })
      .pipe(
        map((response) => {
          if (epoch !== this.lifecycle.epoch()) throw new Error('Expired media authorization');
          return validatePart(response, mode, range);
        }),
      );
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
}
