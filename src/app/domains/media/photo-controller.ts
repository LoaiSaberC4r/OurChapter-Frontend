import { computed, signal } from '@angular/core';
import {
  MediaDomain,
  validatePhotoFile,
  type PhotoScope,
  type PhotoUploadTask,
  type PrivateMediaHandle,
} from './media-facade';

export type UploadUiStatus =
  | 'idle'
  | 'selected'
  | 'validating'
  | 'initializing'
  | 'uploading'
  | 'paused'
  | 'processing'
  | 'duplicate'
  | 'ready'
  | 'failed'
  | 'cancelled'
  | 'denied';

export class PhotoUploadController {
  private readonly taskSignal = signal<PhotoUploadTask | null>(null);
  private readonly localPreview = signal('');
  private readonly selectedName = signal('');
  private readonly validationFailure = signal('');
  private previewHandle?: PrivateMediaHandle;

  constructor(private readonly media: MediaDomain) {}

  readonly fileName = this.selectedName.asReadonly();
  readonly previewUrl = this.localPreview.asReadonly();

  readonly status = computed<UploadUiStatus>(() => {
    const task = this.taskSignal();
    if (!task) return this.validationFailure() ? 'failed' : 'idle';
    return task.state();
  });

  readonly percent = computed<number | null>(() => {
    const task = this.taskSignal();
    if (!task) return null;
    const state = task.state();
    if (state === 'ready' || state === 'duplicate') return 100;
    if (state === 'processing') return null;
    if (state === 'uploading' || state === 'paused') {
      return task.size > 0 ? Math.round((task.received() / task.size) * 100) : 0;
    }
    return null;
  });

  readonly readyAssetId = computed<string | null>(() => {
    const task = this.taskSignal();
    if (!task) return null;
    const state = task.state();
    return state === 'ready' || state === 'duplicate' ? (task.assetId ?? null) : null;
  });

  readonly errorCode = computed(() => {
    const local = this.validationFailure();
    if (local) return local;
    return this.taskSignal()?.failure() ?? '';
  });

  readonly canCancel = computed(() => {
    const task = this.taskSignal();
    if (!task) return false;
    void task.state();
    return task.canCancel;
  });

  readonly canRetry = computed(() => {
    const task = this.taskSignal();
    if (!task) return false;
    void task.state();
    return task.canRetryProcessing;
  });

  readonly inProgress = computed(() => {
    const s = this.status();
    return (
      s === 'selected' ||
      s === 'validating' ||
      s === 'initializing' ||
      s === 'uploading' ||
      s === 'paused' ||
      s === 'processing'
    );
  });

  pick(files: readonly File[], scope: PhotoScope) {
    const file = files[0];
    if (!file) return;
    this.releaseTask();
    this.validationFailure.set('');
    this.selectedName.set(file.name);

    const invalid = validatePhotoFile(file);
    if (invalid) {
      this.releasePreview();
      this.validationFailure.set(invalid);
      return;
    }

    this.releasePreview();
    try {
      this.previewHandle = this.media.createLocalPreview(file);
      this.localPreview.set(this.previewHandle.url);
    } catch {
      this.localPreview.set('');
    }

    const task = this.media.startPhotoUpload(file, scope);
    this.taskSignal.set(task);
  }

  pause() {
    this.taskSignal()?.pause();
  }

  resume() {
    this.taskSignal()?.resume();
  }

  async cancel() {
    const task = this.taskSignal();
    if (!task) return;
    await task.cancel();
    if (task.state() === 'cancelled') {
      this.releasePreview();
    }
  }

  retry() {
    this.taskSignal()?.retryProcessing();
  }

  check() {
    this.taskSignal()?.check();
  }

  reset() {
    this.releaseTask();
    this.releasePreview();
    this.selectedName.set('');
    this.validationFailure.set('');
  }

  dispose() {
    this.reset();
  }

  private releaseTask() {
    const current = this.taskSignal();
    if (current) {
      const state = current.state();
      if (state !== 'ready' && state !== 'duplicate' && state !== 'cancelled') {
        current.dispose();
      }
      this.taskSignal.set(null);
    }
  }

  private releasePreview() {
    this.previewHandle?.release();
    this.previewHandle = undefined;
    this.localPreview.set('');
  }
}
