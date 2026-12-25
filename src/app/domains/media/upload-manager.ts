import { computed, signal, type Signal } from '@angular/core';
import { ProtectedMedia, type PrivateUrl } from '@core/media-transport/protected-media';
import {
  CHUNK_BYTES,
  MAX_BATCH,
  mediaKindForMime,
  validateSelectionFile,
  verifyFileSignature,
  type Checkpoint,
  type MediaKind,
  type Scope,
  type Selection,
} from '@core/media-transport/upload-rules';
import { Uploads, type UploadTask } from '@core/media-transport/uploads';

export type ManagedUploadStatus =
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

export interface ManagedUploadEntry {
  readonly key: string;
  readonly name: string;
  readonly mime: string;
  readonly size: number;
  readonly kind: MediaKind | null;
  readonly scope: Scope;
  readonly voiceSeconds?: number;
  readonly previewUrl: Signal<string>;
  readonly status: Signal<ManagedUploadStatus>;
  readonly received: Signal<number>;
  readonly percent: Signal<number | null>;
  readonly errorCode: Signal<string>;
  readonly assetId: Signal<string | null>;
  readonly duplicateOf: Signal<string | null>;
  readonly checkpoint: Signal<Checkpoint | null>;
  readonly canPause: Signal<boolean>;
  readonly canResume: Signal<boolean>;
  readonly canCancel: Signal<boolean>;
  readonly canRetry: Signal<boolean>;
  readonly canCheck: Signal<boolean>;
  readonly canCheckpoint: Signal<boolean>;
  readonly busy: Signal<boolean>;
}

interface InternalEntry extends ManagedUploadEntry {
  file: File;
  readonly task: ReturnType<typeof signal<UploadTask | null>>;
  readonly localStatus: ReturnType<typeof signal<ManagedUploadStatus>>;
  readonly localError: ReturnType<typeof signal<string>>;
  readonly localPreview: ReturnType<typeof signal<string>>;
  readonly savedCheckpoint: ReturnType<typeof signal<Checkpoint | null>>;
  previewHandle?: PrivateUrl;
  chunkBytes: number;
}

/**
 * Multi-file upload coordinator built on top of Uploads and UploadTask.
 * Enforces per-file MIME/size/duration/signature validation, splits selections > 20
 * into supported descriptor batches, tracks individual and overall progress,
 * supports pause/resume/cancel/retry/checkpoint recovery, and releases all
 * temporary previews and checkpoints on dismissal, disposal, or access loss.
 */
export class MediaUploadManager {
  private readonly entriesSignal = signal<readonly InternalEntry[]>([]);
  private readonly unregisterAccessLoss: () => void;
  private nextId = 1;
  private disposed = false;

  readonly entries = computed<readonly ManagedUploadEntry[]>(() => this.entriesSignal());

  readonly totalCount = computed(() => this.entriesSignal().length);

  readonly activeCount = computed(
    () =>
      this.entriesSignal().filter((e) => {
        const s = e.status();
        return (
          s === 'selected' ||
          s === 'validating' ||
          s === 'initializing' ||
          s === 'uploading' ||
          s === 'paused' ||
          s === 'processing'
        );
      }).length,
  );

  readonly uploadingCount = computed(
    () =>
      this.entriesSignal().filter((e) => {
        const s = e.status();
        return s === 'initializing' || s === 'uploading' || s === 'processing';
      }).length,
  );

  readonly completedCount = computed(
    () => this.entriesSignal().filter((e) => e.status() === 'ready').length,
  );

  readonly duplicateCount = computed(
    () => this.entriesSignal().filter((e) => e.status() === 'duplicate').length,
  );

  readonly failedCount = computed(
    () => this.entriesSignal().filter((e) => e.status() === 'failed' || e.status() === 'denied').length,
  );

  readonly hasActiveUploads = computed(() => this.activeCount() > 0);

  readonly overallPercent = computed<number>(() => {
    const list = this.entriesSignal().filter(
      (e) => e.status() !== 'cancelled' && e.status() !== 'failed' && e.status() !== 'denied',
    );
    if (!list.length) return 0;
    let totalBytes = 0;
    let doneBytes = 0;
    for (const item of list) {
      totalBytes += item.size;
      const st = item.status();
      if (st === 'ready' || st === 'duplicate') {
        doneBytes += item.size;
      } else {
        doneBytes += Math.min(item.size, item.received());
      }
    }
    if (totalBytes <= 0) return 0;
    return Math.min(100, Math.round((doneBytes / totalBytes) * 100));
  });

  readonly readyAssetIds = computed<readonly string[]>(() => {
    const ids: string[] = [];
    for (const item of this.entriesSignal()) {
      if (item.status() === 'ready') {
        const id = item.assetId();
        if (id) ids.push(id);
      }
    }
    return ids;
  });

  constructor(
    private readonly uploads: Uploads,
    private readonly media: ProtectedMedia,
  ) {
    this.unregisterAccessLoss = this.uploads.onAccessLoss(() => this.clearAll(true));
  }

  async addFiles(
    files: readonly File[],
    scope: Scope = 'shared',
    options?: { voiceSeconds?: number; chunkBytes?: number },
  ): Promise<void> {
    if (this.disposed || !files.length) return;
    const chunkBytes = options?.chunkBytes ?? CHUNK_BYTES;
    const created: InternalEntry[] = files.map((file) =>
      this.createEntry(file, scope, chunkBytes, options?.voiceSeconds),
    );
    this.entriesSignal.update((current) => [...created, ...current]);

    const validEntries: InternalEntry[] = [];
    for (const entry of created) {
      if (this.disposed) return;
      entry.localStatus.set('validating');
      const basicError = validateSelectionFile(entry.file, entry.voiceSeconds);
      if (basicError) {
        entry.localError.set(basicError);
        entry.localStatus.set('failed');
        this.releaseEntryPreview(entry);
        continue;
      }
      let sigValid: boolean;
      try {
        sigValid = await verifyFileSignature(entry.file);
      } catch {
        sigValid = false;
      }
      if (this.disposed) return;
      if (!sigValid) {
        entry.localError.set('media.signature');
        entry.localStatus.set('failed');
        this.releaseEntryPreview(entry);
        continue;
      }
      validEntries.push(entry);
    }

    // Respect backend descriptor batch cap (20) by splitting larger selections automatically.
    for (let offset = 0; offset < validEntries.length; offset += MAX_BATCH) {
      if (this.disposed) return;
      const batch = validEntries.slice(offset, offset + MAX_BATCH);
      const selections: Selection[] = batch.map((e) => ({
        file: e.file,
        scope: e.scope,
        voiceSeconds: e.voiceSeconds,
        filename: e.file.name || undefined,
      }));
      try {
        const tasks = this.uploads.select(selections, chunkBytes);
        batch.forEach((entry, idx) => {
          const task = tasks[idx];
          if (task) {
            entry.task.set(task);
          } else {
            entry.localError.set('upload.init');
            entry.localStatus.set('failed');
          }
        });
      } catch (error) {
        const code =
          error instanceof RangeError || error instanceof TypeError ? error.message : 'upload.init';
        batch.forEach((entry) => {
          entry.localError.set(code);
          entry.localStatus.set('failed');
        });
      }
    }
  }

  pause(key: string): void {
    const entry = this.find(key);
    entry?.task()?.pause();
  }

  resume(key: string): void {
    const entry = this.find(key);
    entry?.task()?.resume();
  }

  pauseAll(): void {
    for (const entry of this.entriesSignal()) {
      if (entry.canPause()) entry.task()?.pause();
    }
  }

  resumeAll(): void {
    for (const entry of this.entriesSignal()) {
      if (entry.canResume()) entry.task()?.resume();
    }
  }

  async cancel(key: string): Promise<void> {
    const entry = this.find(key);
    if (!entry) return;
    const task = entry.task();
    if (!task) return;
    await task.cancel();
    if (task.state() === 'cancelled') {
      entry.savedCheckpoint.set(null);
      this.releaseEntryPreview(entry);
    }
  }

  retry(key: string): void {
    const entry = this.find(key);
    if (!entry) return;
    const task = entry.task();
    if (task?.canRetryProcessing) {
      task.retryProcessing();
      return;
    }
    if (task?.canResume) {
      task.resume();
      return;
    }
    // Only re-initialize if the previous attempt failed before reaching ready/duplicate and passed client validation.
    if (
      entry.status() === 'failed' &&
      !['media.unsupported', 'media.limit', 'media.duration', 'media.signature'].includes(
        entry.errorCode(),
      )
    ) {
      task?.dispose();
      entry.task.set(null);
      entry.localError.set('');
      try {
        const [fresh] = this.uploads.select(
          [{ file: entry.file, scope: entry.scope, voiceSeconds: entry.voiceSeconds }],
          entry.chunkBytes,
        );
        if (fresh) entry.task.set(fresh);
      } catch (error) {
        entry.localError.set(
          error instanceof RangeError || error instanceof TypeError ? error.message : 'upload.init',
        );
        entry.localStatus.set('failed');
      }
    }
  }

  check(key: string): void {
    this.find(key)?.task()?.check();
  }

  async captureCheckpoint(key: string): Promise<Checkpoint | null> {
    const entry = this.find(key);
    const task = entry?.task();
    if (!entry || !task || !task.canCancel) return null;
    try {
      const cp = await task.checkpoint();
      entry.savedCheckpoint.set(cp);
      return cp;
    } catch {
      return null;
    }
  }

  async recoverWithFile(checkpoint: Checkpoint, file: File): Promise<boolean> {
    if (this.disposed) return false;
    try {
      const task = await this.uploads.recover(checkpoint, { file, scope: checkpoint.scope });
      const entry = this.createEntry(file, checkpoint.scope, checkpoint.chunkBytes);
      entry.task.set(task);
      entry.savedCheckpoint.set(checkpoint);
      this.entriesSignal.update((current) => [entry, ...current]);
      return true;
    } catch {
      return false;
    }
  }

  dismiss(key: string): void {
    const entry = this.find(key);
    if (!entry) return;
    const task = entry.task();
    if (task) {
      const st = task.state();
      if (st !== 'ready' && st !== 'duplicate' && st !== 'cancelled') {
        task.dispose();
      }
    }
    this.releaseEntryPreview(entry);
    entry.savedCheckpoint.set(null);
    this.entriesSignal.update((list) => list.filter((item) => item.key !== key));
  }

  clearFinished(): void {
    const keep: InternalEntry[] = [];
    for (const entry of this.entriesSignal()) {
      const st = entry.status();
      if (st === 'ready' || st === 'duplicate' || st === 'cancelled') {
        this.releaseEntryPreview(entry);
        entry.savedCheckpoint.set(null);
      } else {
        keep.push(entry);
      }
    }
    this.entriesSignal.set(keep);
  }

  clearAll(fromAccessLoss = false): void {
    for (const entry of this.entriesSignal()) {
      const task = entry.task();
      if (task) {
        const st = task.state();
        if (fromAccessLoss || (st !== 'ready' && st !== 'duplicate' && st !== 'cancelled')) {
          task.dispose();
        }
      }
      this.releaseEntryPreview(entry);
      entry.savedCheckpoint.set(null);
    }
    this.entriesSignal.set([]);
  }

  dispose(): void {
    this.disposed = true;
    this.unregisterAccessLoss();
    this.clearAll(false);
  }

  private find(key: string): InternalEntry | undefined {
    return this.entriesSignal().find((e) => e.key === key);
  }

  private releaseEntryPreview(entry: InternalEntry): void {
    entry.previewHandle?.release();
    entry.previewHandle = undefined;
    entry.localPreview.set('');
  }

  private createEntry(
    file: File,
    scope: Scope,
    chunkBytes: number,
    voiceSeconds?: number,
  ): InternalEntry {
    const key = `upload-${this.nextId++}`;
    const kind = mediaKindForMime(file.type);
    const task = signal<UploadTask | null>(null);
    const localStatus = signal<ManagedUploadStatus>('selected');
    const localError = signal('');
    const localPreview = signal('');
    const savedCheckpoint = signal<Checkpoint | null>(null);

    let previewHandle: PrivateUrl | undefined;
    if (kind === 'photo') {
      try {
        previewHandle = this.media.objectUrl(file);
        localPreview.set(previewHandle.url);
      } catch {
        previewHandle = undefined;
      }
    }

    const status = computed<ManagedUploadStatus>(() => {
      const t = task();
      return t ? t.state() : localStatus();
    });

    const received = computed<number>(() => {
      const t = task();
      return t ? t.received() : 0;
    });

    const percent = computed<number | null>(() => {
      const st = status();
      if (st === 'ready' || st === 'duplicate') return 100;
      if (st === 'processing' || st === 'validating' || st === 'initializing') return null;
      if (st === 'uploading' || st === 'paused') {
        return file.size > 0 ? Math.min(100, Math.round((received() / file.size) * 100)) : 0;
      }
      return null;
    });

    const errorCode = computed<string>(() => localError() || task()?.failure() || '');

    const assetId = computed<string | null>(() => {
      const t = task();
      if (!t) return null;
      void t.state();
      return t.assetId ?? null;
    });

    const duplicateOf = computed<string | null>(() => {
      const t = task();
      if (!t) return null;
      return t.state() === 'duplicate' ? (t.duplicateOf ?? t.assetId ?? null) : null;
    });

    const canPause = computed<boolean>(() => {
      const t = task();
      if (!t) return false;
      void t.state();
      return t.canPause;
    });

    const canResume = computed<boolean>(() => {
      const t = task();
      if (!t) return false;
      void t.state();
      void t.busy();
      return t.canResume;
    });

    const canCancel = computed<boolean>(() => {
      const t = task();
      if (!t) return false;
      void t.state();
      return t.canCancel;
    });

    const canRetry = computed<boolean>(() => {
      const t = task();
      if (t) {
        void t.state();
        void t.busy();
        if (t.canRetryProcessing) return true;
      }
      return (
        status() === 'failed' &&
        !['media.unsupported', 'media.limit', 'media.duration', 'media.signature'].includes(
          errorCode(),
        )
      );
    });

    const canCheck = computed<boolean>(() => {
      const t = task();
      if (!t) return false;
      void t.state();
      void t.busy();
      return t.canCheck;
    });

    const canCheckpoint = computed<boolean>(() => {
      const t = task();
      if (!t) return false;
      void t.state();
      return t.canCancel;
    });

    const busy = computed<boolean>(() => task()?.busy() ?? false);

    return {
      key,
      name: file.name || key,
      mime: file.type,
      size: file.size,
      kind,
      scope,
      voiceSeconds,
      file,
      task,
      localStatus,
      localError,
      localPreview,
      savedCheckpoint,
      previewHandle,
      chunkBytes,
      previewUrl: localPreview.asReadonly(),
      status,
      received,
      percent,
      errorCode,
      assetId,
      duplicateOf,
      checkpoint: savedCheckpoint.asReadonly(),
      canPause,
      canResume,
      canCancel,
      canRetry,
      canCheck,
      canCheckpoint,
      busy,
    };
  }
}
