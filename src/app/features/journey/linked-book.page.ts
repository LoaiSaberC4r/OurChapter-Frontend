import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe } from '@core/i18n/i18n';
import { PrivateRequests } from '@core/operations/private-requests';
import { LiveResource } from '@core/realtime/live-resource';
import { MediaDomain } from '@domains/media/index';
import { WorkspaceDomain } from '@domains/workspace/index';
import type { components } from '@generated/api';
import { BookSwipe } from '@shared/motion/book-swipe';
import { ScrollAwaken } from '@shared/motion/scroll-awaken';
import { LivingText } from '@shared/typography/living-text';
import { StateView } from '@shared/ui/feedback';
import { JourneyEmblem } from './journey-emblem';

@Component({
  selector: 'oc-linked-book',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TranslatePipe,
    RouterLink,
    BookSwipe,
    ScrollAwaken,
    LivingText,
    StateView,
    JourneyEmblem,
  ],
  template: `<section class="linked-sanctuary" data-testid="linked-book-page">
    <a class="back-pill" routerLink="/app/journey">{{ 'memories.journey' | t }}</a>
    @if (io.loading()) {
      <oc-state state="loading" [label]="'common.loading' | t" />
    }
    @if (io.error(); as error) {
      <div class="alert-bar" role="alert">
        <span>{{ error | t }}</span>
        <button type="button" class="oc-btn secondary" (click)="load()">
          {{ 'common.retry' | t }}
        </button>
      </div>
    }
    @if (book(); as current) {
      <header class="glass-panel" ocScrollAwaken>
        <div class="head-row">
          <oc-journey-emblem kind="chronicle" />
          <div class="head-copy">
            <oc-living-text
              class="kicker"
              variant="handwritten"
              reveal="ink"
              [durationMs]="1500"
              [text]="'memories.linkedBook' | t"
            />
            <oc-living-text
              tag="h1"
              class="book-title"
              variant="display"
              reveal="curtain"
              [delayMs]="160"
              [durationMs]="1350"
              [text]="current.design.title"
            />
          </div>
        </div>
        <div class="actions-row">
          <a class="oc-btn cta-btn" [routerLink]="['/app/books', current.id, 'read']">{{
            'books.read' | t
          }}</a>
          <a class="oc-btn secondary" [routerLink]="['/app/books', current.id]">{{
            'books.details' | t
          }}</a>
        </div>
        @if (current.design.dedication) {
          <blockquote class="prose" dir="auto">{{ current.design.dedication }}</blockquote>
        }
        @if (current.design.description) {
          <p dir="auto" class="prose">{{ current.design.description }}</p>
        }
      </header>
      @if (page(); as item) {
        <article
          class="glass-panel"
          ocScrollAwaken
          ocBookSwipe
          (swipeNext)="index.update(next)"
          (swipePrev)="index.update(previous)"
        >
          <div class="actions-row">
            <button
              type="button"
              class="oc-btn secondary"
              [disabled]="index() === 0"
              (click)="index.update(previous)"
            >
              {{ 'common.previous' | t }}
            </button>
            <strong class="page-badge" role="status">{{
              'memories.pageOf' | t: { page: index() + 1, total: current.design.pages.length }
            }}</strong>
            <button
              type="button"
              class="oc-btn secondary"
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
            <p class="muted-note">{{ 'memories.noExtract' | t }}</p>
          }
          @if (item.sourceMemory) {
            <a class="oc-btn secondary" [routerLink]="['/app/memories', item.sourceMemory]">{{
              'memories.cardView' | t
            }}</a>
          }
        </article>
      } @else {
        <p class="muted-note">{{ 'memories.none' | t }}</p>
      }
    }
  </section>`,
  styles: `
    .linked-sanctuary {
      display: grid;
      gap: 1.35rem;
      max-inline-size: 56rem;
      min-inline-size: 0;
    }
    .back-pill {
      justify-self: start;
      display: inline-flex;
      align-items: center;
      min-block-size: var(--target);
      padding-inline: 1rem;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(253, 230, 138, 0.34);
      color: #fde68a;
      font-weight: 700;
      text-decoration: none;
    }
    .glass-panel {
      display: grid;
      gap: 1rem;
      padding: clamp(1.15rem, 2.6vw, 1.7rem);
      border-radius: 1.4rem;
      background: var(--glass-bg);
      border: 1px solid var(--glass-border);
      box-shadow: var(--glass-shadow);
      color: #f8f7ff;
    }
    .head-row {
      display: flex;
      align-items: flex-start;
      gap: 0.9rem;
    }
    .head-copy {
      display: grid;
      gap: 0.25rem;
    }
    .kicker {
      color: #fde68a;
      font-size: 1.05rem;
    }
    .book-title {
      color: #ffffff;
      font-size: clamp(1.5rem, 2.8vw, 2.2rem);
    }
    .actions-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.65rem;
    }
    .cta-btn {
      background: linear-gradient(135deg, #4338ca 0%, #7c3aed 100%);
      border: 1px solid rgba(253, 230, 138, 0.45);
      color: #ffffff;
      border-radius: 999px;
    }
    .page-badge {
      padding: 0.28rem 0.8rem;
      border-radius: 999px;
      background: rgba(253, 230, 138, 0.14);
      border: 1px solid rgba(253, 230, 138, 0.4);
      color: #fde68a;
    }
    img {
      inline-size: 100%;
      max-block-size: 55dvh;
      object-fit: contain;
      border-radius: 1rem;
    }
    blockquote {
      margin: 0;
      padding-inline-start: 1rem;
      border-inline-start: 3px solid #fde68a;
      color: #e0e7ff;
    }
    .prose {
      margin: 0;
      white-space: pre-wrap;
      line-height: 1.8;
      font-family: var(--editorial);
    }
    .muted-note {
      margin: 0;
      color: #c7d2fe;
    }
    .alert-bar {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      align-items: center;
      padding: 1rem;
      border-radius: 1rem;
      background: rgba(180, 35, 24, 0.22);
      border: 1px solid rgba(252, 165, 165, 0.5);
      color: #fecaca;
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
