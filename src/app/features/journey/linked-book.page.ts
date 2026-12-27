import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslatePipe } from '@core/i18n/i18n';
import { PrivateRequests } from '@core/operations/private-requests';
import { LiveResource } from '@core/realtime/live-resource';
import { WorkspaceDomain } from '@domains/workspace/index';
import { MediaDomain } from '@domains/media/index';
import type { components } from '@generated/api';

@Component({
  selector: 'oc-linked-book',
  imports: [TranslatePipe, RouterLink],
  template: `<section class="oc-journey">
    <a routerLink="/app/journey">{{ 'memories.journey' | t }}</a>
    @if (io.loading()) {
      <p role="status">{{ 'common.loading' | t }}</p>
    }
    @if (io.error(); as error) {
      <p role="alert">
        {{ error | t }} <button (click)="load()">{{ 'common.retry' | t }}</button>
      </p>
    }
    @if (book(); as current) {
      <div class="sheet">
        <small>{{ 'memories.linkedBook' | t }}</small>
        <h1 dir="auto">{{ current.design.title }}</h1>
        <a [routerLink]="['/app/books', current.id, 'read']">{{ 'books.read' | t }}</a>
        <a [routerLink]="['/app/books', current.id]">{{ 'books.details' | t }}</a>
        @if (current.design.dedication) {
          <blockquote class="prose" dir="auto">{{ current.design.dedication }}</blockquote>
        }
        @if (current.design.description) {
          <p dir="auto" class="prose">{{ current.design.description }}</p>
        }
      </div>
      @if (page(); as item) {
        <article class="sheet">
          <div class="actions">
            <button [disabled]="index() === 0" (click)="index.update(previous)">
              {{ 'common.previous' | t }}
            </button>
            <strong role="status">{{
              'memories.pageOf' | t: { page: index() + 1, total: current.design.pages.length }
            }}</strong>
            <button
              [disabled]="index() + 1 >= current.design.pages.length"
              (click)="index.update(next)"
            >
              {{ 'common.next' | t }}
            </button>
          </div>
          @if (item.chapter) {
            <h2 dir="auto">{{ item.chapter }}</h2>
          }
          @if (image()) {
            <img [src]="image()" [alt]="current.design.title" />
          }
          @for (line of text(); track $index) {
            <p dir="auto" class="prose">{{ line }}</p>
          }
          @if (!text().length && !photo() && !item.sourceMemory) {
            <p>{{ 'memories.noExtract' | t }}</p>
          }
          @if (item.sourceMemory) {
            <a [routerLink]="['/app/memories', item.sourceMemory]">{{ 'memories.cardView' | t }}</a>
          }
        </article>
      } @else {
        <p>{{ 'memories.none' | t }}</p>
      }
    }
  </section>`,
  styles: `
    img {
      inline-size: 100%;
      max-block-size: 55dvh;
      object-fit: contain;
    }
    blockquote {
      margin: 0;
      padding-inline-start: var(--s3);
      border-inline-start: 2px solid var(--primary);
    }
  `,
})
export class LinkedBookPage {
  private readonly api = inject(WorkspaceDomain);
  private readonly media = inject(MediaDomain);
  private readonly live = inject(LiveResource);

  private readonly route = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  readonly book = signal<components['schemas']['BookView'] | null>(null);
  readonly index = signal(0);
  readonly page = computed(() => this.book()?.design.pages[this.index()]);
  readonly text = computed(
    () =>
      this.page()
        ?.elements.filter((x) => !x.style?.hidden && x.kind === 'text' && !!x.text)
        .map((x) => x.text) ?? [],
  );
  readonly photo = computed(
    () =>
      this.page()?.elements.find((x) => !x.style?.hidden && x.kind === 'photo' && x.media)?.media ||
      (!this.index() ? this.book()?.design.cover : null),
  );
  readonly image = signal('');
  readonly io = new PrivateRequests(() => this.clear());
  readonly previous = (n: number) => Math.max(0, n - 1);
  readonly next = (n: number) => Math.min((this.book()?.design.pages.length ?? 1) - 1, n + 1);
  constructor() {
    effect(() => {
      this.route();
      this.live.revision();
      untracked(() => this.load());
    });
    effect(() => {
      const id = this.photo();
      this.image.set('');
      if (id)
        untracked(() =>
          this.io.read(
            this.media.acquirePreview(id, 'preview'),
            (url) => {
              if (this.photo() === id) this.image.set(url);
            },
            'photo',
          ),
        );
    });
  }
  clear() {
    this.book.set(null);
    this.index.set(0);
    this.image.set('');
  }
  load() {
    const id = this.route().get('id') ?? '';
    if (id !== this.book()?.id) this.clear();
    this.io.read(
      this.api.linkedBook(id),
      (book) => {
        if (book.id !== id) {
          this.clear();
          this.io.error.set('errors.unavailable');
          return;
        }
        this.index.update((n) => Math.max(0, Math.min(n, book.design.pages.length - 1)));
        this.book.set(book);
      },
      'main',
      () => this.clear(),
    );
  }
}
