import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Lifecycle } from '@core/auth/lifecycle';
import { ApiClient } from '@core/http/api-client';
import { LiveResource } from '@core/realtime/live-resource';
import { parseHead, type Head, type Sheet } from './design';
import { SerialSave, denied } from './save';

@Injectable()
export class LiveBook {
  private readonly api = inject(ApiClient);
  private readonly lifecycle = inject(Lifecycle);
  private readonly destroy = inject(DestroyRef);
  readonly live = inject(LiveResource);
  readonly save = signal<SerialSave | null>(null);
  readonly failure = signal(false);
  readonly media = signal<ReadonlyMap<string, string>>(new Map());
  readonly recovered = signal(0);
  private readonly epoch = this.lifecycle.epoch();
  private pageSequence = 0;
  private stopped = false;

  constructor() {
    const unregister = this.lifecycle.register(() => this.close());
    this.destroy.onDestroy(() => {
      unregister();
      this.close();
    });
  }
  private current() {
    return !this.stopped && this.epoch === this.lifecycle.epoch();
  }
  close() {
    this.stopped = true;
    this.live.stop('denied');
    this.save()?.clear();
    this.failure.set(true);
    this.release();
  }
  private release() {
    this.pageSequence++;
    for (const url of this.media().values()) URL.revokeObjectURL(url);
    this.media.set(new Map());
  }
  async previews(page: Sheet) {
    this.release();
    const sequence = this.pageSequence;
    // Resolve only the current page, sequentially, so work is bounded even for dense documents.
    for (const e of page.elements) {
      if (!this.current() || this.pageSequence !== sequence) return;
      const id = e.qr ?? e.media;
      if (!id || this.media().has(id) || !['photo', 'video', 'qr'].includes(e.kind)) continue;
      try {
        const blob = await firstValueFrom(
          (e.qr
            ? this.api.request('GET /api/v1/qr/{id}/image', { path: { id } })
            : this.api.request('GET /api/v1/media/{id}', { path: { id }, query: { preview: true } })
          ).pipe(takeUntilDestroyed(this.destroy)),
        );
        if (!this.current() || this.pageSequence !== sequence) return;
        if (!(blob instanceof Blob) || !/^image\/(jpeg|png|webp)$/i.test(blob.type))
          throw new Error('preview.format');
        this.media.update((values) => new Map(values).set(id, URL.createObjectURL(blob)));
      } catch (error) {
        if (this.current() && this.pageSequence === sequence && denied(error)) this.close();
        return;
      }
    }
  }
  async open(id: string) {
    const path = { id };
    const read = async (): Promise<Head> => {
      if (!this.current()) throw new Error('book.closed');
      const raw = await firstValueFrom(
        this.api.request('GET /api/v1/books/{id}', { path }).pipe(takeUntilDestroyed(this.destroy)),
      );
      if (!this.current()) throw new Error('book.closed');
      return parseHead(raw, id);
    };
    try {
      if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) throw new Error('book.id');
      const initial = await read();
      if (!this.current()) return;
      const saver = new SerialSave(
        id,
        initial,
        async (body) => {
          if (!this.current()) throw new Error('book.closed');
          const receipt = await firstValueFrom(
            this.api
              .request('PUT /api/v1/books/{id}/canvas', { path, body })
              .pipe(takeUntilDestroyed(this.destroy)),
          );
          if (receipt.id !== id) throw new Error('book.id');
          return Number(receipt.version);
        },
        read,
      );
      this.save.set(saver);
      await this.connect();
    } catch {
      this.close();
    }
  }
  async connect() {
    const saver = this.save(),
      head = saver?.head();
    if (!saver || !head || !this.current()) return;
    const id = saver.book;
    await this.live.follow(
      { kind: 'book', id, version: head.version },
      async (after) => {
        let latest = after;
        for (;;) {
          if (!this.current()) throw new Error('book.closed');
          const revisions = await firstValueFrom(
            this.api
              .request('GET /api/v1/books/{id}/revisions', {
                path: { id },
                query: { after: latest },
              })
              .pipe(takeUntilDestroyed(this.destroy)),
          );
          if (!this.current()) throw new Error('book.closed');
          for (const revision of revisions) {
            const n = Number(revision.number);
            if (!Number.isSafeInteger(n) || n <= latest) throw new Error('revision.invalid');
            latest = n;
          }
          if (revisions.length < 100) break;
        }
        if (latest > after) {
          await saver.changed(latest);
          if (this.current()) this.recovered.update((n) => n + (latest - after));
        } else {
          // A history cursor is not proof of current access, even with no missed writes.
          const current = await firstValueFrom(
            this.api
              .request('GET /api/v1/books/{id}', { path: { id } })
              .pipe(takeUntilDestroyed(this.destroy)),
          );
          const now = parseHead(current, id);
          await saver.changed(now.version);
          latest = now.version;
        }
        return latest;
      },
      () => this.close(),
    );
  }
}
