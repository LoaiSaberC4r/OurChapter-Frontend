import { HttpContext } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Lifecycle } from '@core/auth/lifecycle';
import { ApiClient } from '@core/http/api-client';
import { HANDLE_DENIAL } from '@core/http/api-context';
import { mapApiError } from '@core/http/api-error';
import type { components } from '@generated/api';
import { firstValueFrom, type Observable, Subject, takeUntil, timer } from 'rxjs';
import {
  CHUNK_BYTES,
  descriptors,
  fingerprint,
  type Checkpoint,
  type Selection,
} from './upload-rules';

type Receipt = components['schemas']['UploadState'];
type State =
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
type Run = () => Promise<void>;

// One scheduler per batch, including concurrent explicit resumes. A file never has parallel chunks.
class Queue {
  private active = 0;
  private readonly waiting: Run[] = [];
  enqueue(run: Run) {
    this.waiting.push(run);
    this.pump();
  }
  private pump() {
    while (this.active < 2 && this.waiting.length) {
      const run = this.waiting.shift();
      if (!run) break;
      this.active++;
      void run().finally(() => {
        this.active--;
        this.pump();
      });
    }
  }
}

export class UploadTask {
  private readonly current = signal<State>('selected');
  readonly state = this.current.asReadonly();
  private readonly completedBytes = signal(0);
  readonly received = this.completedBytes.asReadonly();
  readonly failure = signal<string | undefined>(undefined);
  readonly busy = signal(false);
  readonly size: number;
  private id?: string;
  private duplicate?: string;
  private pending = 0;
  private processingFailed = false;
  private readonly interrupt = new Subject<void>();
  private readonly unregister: () => void;
  private readonly epoch: number;
  private source?: Selection;
  private upperBound = 0;

  constructor(
    private readonly api: ApiClient,
    private readonly lifecycle: Lifecycle,
    private readonly queue: Queue,
    selection: Selection,
    private readonly chunkBytes: number,
  ) {
    this.source = { ...selection };
    this.size = selection.file.size;
    this.epoch = lifecycle.epoch();
    this.unregister = lifecycle.register(() => this.dispose());
  }

  get uploadId() {
    return this.id;
  }
  get duplicateOf() {
    return this.duplicate;
  }
  get assetId() {
    return this.state() === 'duplicate'
      ? this.duplicate
      : this.state() === 'ready'
        ? this.id
        : undefined;
  }
  get canRetryProcessing() {
    return this.processingFailed && this.state() === 'failed';
  }
  get canCancel() {
    return !!this.id && ['paused', 'uploading'].includes(this.state());
  }
  get canPause() {
    return this.state() === 'uploading';
  }
  get canResume() {
    return this.state() === 'paused' && !this.busy();
  }
  get canCheck() {
    return this.state() === 'processing' && !this.busy();
  }

  validating() {
    this.current.set('validating');
  }
  initializing() {
    this.current.set('initializing');
  }
  reject(error: unknown) {
    const mapped = mapApiError(error);
    if (this.state() === 'denied' || mapped.kind === 'unavailable' || mapped.status === 401) {
      this.dispose();
      return;
    }
    this.failure.set(
      error instanceof RangeError || error instanceof TypeError ? error.message : mapped.code,
    );
    this.current.set('failed');
  }

  start(receipt: Receipt, recovered = false) {
    if (this.epoch !== this.lifecycle.epoch() || this.state() === 'denied') return;
    if (
      !receipt.id ||
      Number(receipt.size) !== this.size ||
      (!recovered && Number(receipt.received) !== 0)
    )
      throw new Error('Invalid initial offset');
    this.id = receipt.id;
    this.upperBound = recovered ? this.size : 0;
    this.accept(receipt);
    if (this.state() === 'uploading' || this.state() === 'processing') this.schedule(false);
  }

  pause() {
    if (this.state() !== 'uploading') return;
    this.stop();
    this.current.set('paused');
  }
  resume() {
    if (this.state() !== 'paused' || this.busy()) return;
    this.schedule(true);
  }
  retryProcessing() {
    if (!this.canRetryProcessing || this.busy()) return;
    this.schedule(true, true);
  }
  check() {
    if (this.state() === 'processing' && !this.busy()) this.schedule(true);
  }

  async checkpoint(): Promise<Checkpoint> {
    const source = this.source;
    const id = this.id;
    if (!source || !id || !this.canCancel) throw new Error('No resumable upload');
    const fingerprintValue = await fingerprint(source.file);
    if (this.source !== source || !this.canCancel) throw new Error('Upload changed');
    return {
      id,
      scope: source.scope,
      mime: source.file.type,
      size: this.size,
      chunkBytes: this.chunkBytes,
      fingerprint: fingerprintValue,
    };
  }

  async cancel() {
    const id = this.id;
    if (!id || !this.canCancel) return;
    this.stop();
    const run = this.pending;
    this.current.set('paused');
    this.busy.set(true);
    try {
      await this.call(this.api.request('DELETE /api/v1/media/uploads/{id}', { path: { id } }));
      if (!this.active(run)) return;
      this.source = undefined;
      this.current.set('cancelled');
    } catch (error) {
      if (!this.active(run)) return;
      const mapped = mapApiError(error);
      if (mapped.status === 403 || mapped.status === 404 || mapped.status === 401) this.dispose();
      else this.failure.set(mapped.code);
    } finally {
      if (this.active(run)) this.busy.set(false);
    }
  }

  dispose() {
    this.stop();
    this.source = undefined;
    this.id = undefined;
    this.duplicate = undefined;
    this.completedBytes.set(0);
    this.failure.set(undefined);
    this.current.set('denied');
    this.unregister();
  }

  private stop() {
    this.pending++;
    this.interrupt.next();
    this.busy.set(false);
  }
  private active(run: number) {
    return (
      this.pending === run && this.epoch === this.lifecycle.epoch() && this.state() !== 'denied'
    );
  }
  private call<T>(source: Observable<T>): Promise<T> {
    return firstValueFrom(source.pipe(takeUntil(this.interrupt)));
  }
  private accept(receipt: Receipt) {
    const next = Number(receipt.received);
    if (
      receipt.id !== this.id ||
      Number(receipt.size) !== this.size ||
      !Number.isSafeInteger(next) ||
      next < this.received() ||
      next > this.upperBound ||
      (next !== this.received() && next !== this.upperBound && next % this.chunkBytes !== 0)
    )
      throw new Error('Inconsistent server offset');
    const state = receipt.state;
    if (state === 'duplicate') {
      if (!receipt.duplicateOf || receipt.duplicateOf === this.id)
        throw new Error('Invalid duplicate');
      this.duplicate = receipt.duplicateOf;
    }
    switch (state) {
      case 'uploading':
      case 'cancelled':
      case 'ready':
      case 'processing':
      case 'duplicate':
      case 'failed':
        if (
          (state === 'uploading' && next >= this.size) ||
          (state !== 'uploading' && state !== 'cancelled' && next !== this.size)
        )
          throw new Error('Inconsistent upload state');
        this.current.set(state);
        break;
      default:
        throw new Error('Unexpected upload state');
    }
    this.failure.set(undefined);
    this.completedBytes.set(next);
    this.processingFailed = state === 'failed';
    if (state !== 'uploading') this.source = undefined;
  }

  private schedule(refresh: boolean, retry = false) {
    const id = this.id;
    if (!id || this.busy()) return;
    this.busy.set(true);
    const run = ++this.pending;
    this.queue.enqueue(async () => {
      if (!this.active(run)) return;
      const path = { id };
      try {
        if (retry) {
          await this.call(this.api.request('POST /api/v1/media/uploads/{id}/retry', { path }));
          if (!this.active(run)) return;
        }
        if (refresh) {
          const receipt = await this.call(
            this.api.request('GET /api/v1/media/uploads/{id}', { path }),
          );
          if (!this.active(run)) return;
          this.accept(receipt);
        }
        while (this.active(run) && this.state() === 'uploading' && this.source) {
          const offset = this.received();
          const body = this.source.file.slice(
            offset,
            offset + this.chunkBytes,
            'application/octet-stream',
          );
          this.upperBound = offset + body.size;
          const receipt = await this.call(
            this.api.request('PUT /api/v1/media/uploads/{id}', { path, query: { offset }, body }),
          );
          if (!this.active(run)) return;
          if (Number(receipt.received) !== this.upperBound)
            throw new Error('Chunk was not acknowledged');
          this.accept(receipt);
        }
        for (let n = 0; n < 16 && this.active(run) && this.state() === 'processing'; n++) {
          await this.call(timer(Math.min(8_000, 500 * 2 ** n)));
          if (!this.active(run)) return;
          const receipt = await this.call(
            this.api.request('GET /api/v1/media/uploads/{id}', { path }),
          );
          if (!this.active(run)) return;
          this.accept(receipt);
        }
      } catch (error) {
        if (!this.active(run)) return;
        const e = mapApiError(error);
        if ([401, 403, 404].includes(e.status)) this.dispose();
        else if ([0, 409, 429, 500, 502, 503, 504].includes(e.status)) {
          this.current.set(this.source ? 'paused' : 'processing');
          this.failure.set(e.code);
        } else this.reject(e);
      } finally {
        if (this.active(run)) this.busy.set(false);
      }
    });
  }
}

@Injectable({ providedIn: 'root' })
export class Uploads {
  private readonly api = inject(ApiClient);
  private readonly lifecycle = inject(Lifecycle);

  onAccessLoss(release: () => void): () => void {
    return this.lifecycle.register(release);
  }

  /**
   * Probes server upload status for a previously persisted checkpoint without triggering
   * session-wide denial on 403/404 for expired or unauthorized uploads.
   */
  async probeStatus(id: string): Promise<Receipt | null> {
    const epoch = this.lifecycle.epoch();
    try {
      const receipt = await firstValueFrom(
        this.api.request('GET /api/v1/media/uploads/{id}', {
          path: { id },
          context: new HttpContext().set(HANDLE_DENIAL, true),
        }),
      );
      if (epoch !== this.lifecycle.epoch() || receipt.id !== id) return null;
      return receipt;
    } catch {
      return null;
    }
  }

  select(selections: readonly Selection[], chunkBytes = CHUNK_BYTES) {
    if (!Number.isInteger(chunkBytes) || chunkBytes <= 0 || chunkBytes > CHUNK_BYTES)
      throw new RangeError('chunk.size');
    if (!selections.length || selections.length > 20) throw new RangeError('upload.batch');
    const queue = new Queue();
    const tasks = selections.map(
      (source) => new UploadTask(this.api, this.lifecycle, queue, source, chunkBytes),
    );
    tasks.forEach((t) => t.validating());
    try {
      const body = descriptors(selections);
      tasks.forEach((t) => t.initializing());
      const init = this.api.request('POST /api/v1/media/uploads', { body }).subscribe({
        next: (responses) => {
          try {
            if (responses.length !== tasks.length) throw new Error('Incomplete upload receipts');
            responses.forEach((row, index) => tasks[index]?.start(row));
          } catch (error) {
            tasks.forEach((t) => t.reject(error));
          }
        },
        error: (error: unknown) => tasks.forEach((t) => t.reject(error)),
      });
      init.add(this.lifecycle.register(() => init.unsubscribe()));
    } catch (error) {
      tasks.forEach((t) => t.reject(error));
    }
    return tasks;
  }

  // A previous checkpoint must be supplied explicitly. There is no upload-discovery endpoint.
  async recover(checkpoint: Checkpoint, selection: Selection) {
    const epoch = this.lifecycle.epoch();
    descriptors([selection]);
    const { file, scope } = selection;
    if (
      !Number.isInteger(checkpoint.chunkBytes) ||
      checkpoint.chunkBytes < 1 ||
      checkpoint.chunkBytes > CHUNK_BYTES ||
      file.size !== checkpoint.size ||
      file.type !== checkpoint.mime ||
      scope !== checkpoint.scope ||
      (await fingerprint(file)) !== checkpoint.fingerprint ||
      epoch !== this.lifecycle.epoch()
    )
      throw new Error('File identity could not be verified');
    const status = await firstValueFrom(
      this.api.request('GET /api/v1/media/uploads/{id}', { path: { id: checkpoint.id } }),
    );
    if (epoch !== this.lifecycle.epoch() || status.id !== checkpoint.id)
      throw new Error('Upload no longer available');
    const task = new UploadTask(
      this.api,
      this.lifecycle,
      new Queue(),
      selection,
      checkpoint.chunkBytes,
    );
    task.start(status, true);
    return task;
  }
}
