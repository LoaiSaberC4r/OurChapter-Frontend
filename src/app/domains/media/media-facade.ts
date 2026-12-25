import { inject, Injectable } from '@angular/core';
import { map, type Observable } from 'rxjs';
import { ProtectedMedia, type PrivateUrl } from '@core/media-transport/protected-media';
import {
  CHUNK_BYTES,
  FILE_LIMITS,
  TYPES,
  type Checkpoint,
  type Scope,
  type Selection,
} from '@core/media-transport/upload-rules';
import { Uploads, type UploadTask } from '@core/media-transport/uploads';

export const PHOTO_ACCEPT = TYPES.photo.join(',');
export const PHOTO_MAX_BYTES = FILE_LIMITS.photo;
export const UPLOAD_CHUNK_BYTES = CHUNK_BYTES;

export type PhotoScope = Extract<Scope, 'staged' | 'shared'>;
export type PhotoUploadTask = UploadTask;
export type PhotoCheckpoint = Checkpoint;
export type PrivateMediaHandle = PrivateUrl;

export function validatePhotoFile(file: Blob): 'media.unsupported' | 'media.limit' | null {
  if (!TYPES.photo.includes(file.type)) return 'media.unsupported';
  if (!Number.isSafeInteger(file.size) || file.size < 1 || file.size > PHOTO_MAX_BYTES)
    return 'media.limit';
  return null;
}

@Injectable({ providedIn: 'root' })
export class MediaDomain {
  private readonly uploads = inject(Uploads);
  private readonly media = inject(ProtectedMedia);

  startPhotoUpload(file: Blob, scope: PhotoScope, chunkBytes = CHUNK_BYTES): UploadTask {
    const selection: Selection = { file, scope };
    const [task] = this.uploads.select([selection], chunkBytes);
    if (!task) throw new Error('upload.init');
    return task;
  }

  recoverPhotoUpload(checkpoint: Checkpoint, file: Blob): Promise<UploadTask> {
    return this.uploads.recover(checkpoint, { file, scope: checkpoint.scope });
  }

  loadPreview(id: string): Observable<PrivateUrl> {
    return this.media.read(id, 'preview').pipe(map((part) => this.media.objectUrl(part.blob)));
  }

  createLocalPreview(file: Blob): PrivateUrl {
    return this.media.objectUrl(file);
  }
}
