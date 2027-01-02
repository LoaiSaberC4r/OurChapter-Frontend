import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  LucideBookOpen,
  LucideLayoutGrid,
  LucideList,
  LucidePlus,
  LucideRefreshCw,
} from '@lucide/angular';
import { switchMap, timer } from 'rxjs';
import { FeatureAvailabilityService } from '@core/features/feature-availability';
import { TranslatePipe } from '@core/i18n/i18n';
import { LiveResource } from '@core/realtime/live-resource';
import { MemoriesDomain, type MemoryCardModel } from '@domains/memories/index';
import { ScrollAwaken } from '@shared/motion/scroll-awaken';
import { LivingText } from '@shared/typography/living-text';
import { StateView } from '@shared/ui/feedback';
import { Surface } from './base';
import { LibraryEmblem } from './library-emblem';
import type { Schema } from './model';
import { Cover } from './scene';

@Component({
  selector: 'oc-library',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    TranslatePipe,
    Cover,
    ScrollAwaken,
    LivingText,
    StateView,
    LibraryEmblem,
    LucidePlus,
    LucideBookOpen,
    LucideLayoutGrid,
    LucideList,
    LucideRefreshCw,
  ],
  styleUrl: './library.scss',
  template: `@if (!inactive()) {
    <section class="twilight-library" data-testid="books-library-page">
      <header class="sanctuary-header" ocScrollAwaken>
        <div class="header-identity">
          <oc-library-emblem kind="library" [active]="io.loading()" />
          <div class="heading-group">
            <oc-living-text
              class="whisper-line"
              variant="handwritten"
              reveal="ink"
              [durationMs]="1600"
              [text]="'books.libraryWhisper' | t"
            />
            <oc-living-text
              tag="h1"
              class="page-title-living"
              variant="display"
              reveal="curtain"
              [delayMs]="180"
              [durationMs]="1350"
              [text]="'books.library' | t"
            />
            <oc-living-text
              class="lead-living"
              variant="body"
              reveal="rise"
              [delayMs]="340"
              [durationMs]="1200"
              [text]="'books.librarySubtitle' | t"
            />
          </div>
        </div>
        <div class="header-actions">
          <a class="oc-btn cta-create" routerLink="new" data-testid="library-create-btn">
            <svg lucidePlus [size]="16" aria-hidden="true"></svg>
            {{ 'books.create' | t }}
          </a>
        </div>
      </header>

      <div class="intro-stage" [class.solo]="!resume()">
        <article class="chronicle-pedestal" ocScrollAwaken>
          <div class="pedestal-copy">
            <div class="eyebrow-row">
              <oc-library-emblem kind="chronicle" />
              <span class="live-pill">
                <span class="live-dot" aria-hidden="true"></span>
                <svg lucideRefreshCw [size]="14" aria-hidden="true"></svg>
                {{ 'books.live' | t }}
              </span>
            </div>
            <oc-living-text
              tag="h2"
              class="pedestal-title"
              variant="display"
              reveal="curtain"
              [delayMs]="120"
              [durationMs]="1350"
              [text]="'books.automatic' | t"
            />
            @if (first(); as item) {
              <p class="date-span">
                {{ i.civil(item.date) }}
                @if (last(); as end) {
                  – {{ i.civil(end.date) }}
                }
              </p>
            }
            <div class="pedestal-actions">
              <a
                class="oc-btn cta-create"
                routerLink="/app/memories"
                [queryParams]="{ view: 'book', sort: 'oldest' }"
              >
                <svg lucideBookOpen [size]="16" aria-hidden="true"></svg>
                {{ 'books.read' | t }}
              </a>
              @if (generationEnabled()) {
                <a
                  class="oc-btn secondary glass-btn"
                  routerLink="new"
                  [state]="{ quick: true }"
                  data-testid="library-quick-book"
                >
                  {{ 'books.quick' | t }}
                </a>
              }
            </div>
            @if (generationDisabled()) {
              <p class="status-note" role="status" data-testid="library-generation-disabled">
                {{ 'books.generationDisabled' | t }}
              </p>
            }
          </div>
          <div class="pedestal-volume">
            <span class="volume-aura" aria-hidden="true"></span>
            <div class="pedestal-cover-tilt">
              <oc-cover [title]="'books.automatic' | t" [photo]="first()?.primary" />
            </div>
          </div>
        </article>

        @if (resume(); as draft) {
          <aside class="draft-desk" ocScrollAwaken>
            <div class="desk-head">
              <oc-library-emblem kind="draft" />
              <div class="heading-group">
                <span class="desk-kicker">{{ 'books.draftDeskEyebrow' | t }}</span>
                <oc-living-text
                  tag="h3"
                  class="desk-title"
                  variant="display"
                  reveal="curtain"
                  [delayMs]="140"
                  [durationMs]="1300"
                  [text]="'books.continue' | t"
                />
              </div>
            </div>
            <div class="desk-preview">
              <oc-cover [title]="draft.title" [photo]="draft.coverMediaId" />
              <div class="desk-meta">
                <b dir="auto">{{ draft.title }}</b>
                <p>{{ 'books.pages' | t: { count: draft.pageCount ?? 0 } }}</p>
                @if (draft.updated) {
                  <small>{{ i.instant(draft.updated) }}</small>
                }
              </div>
            </div>
            <a class="oc-btn cta-create" [routerLink]="[draft.id, 'studio']">
              {{ 'books.continue' | t }}
            </a>
          </aside>
        }
      </div>

      <section class="collection-bar" ocScrollAwaken aria-labelledby="library-shelf-heading">
        <div class="collection-top">
          <div class="section-head">
            <oc-library-emblem kind="shelf" [active]="io.loading()" />
            <div class="heading-group">
              <oc-living-text
                tag="h2"
                headingId="library-shelf-heading"
                class="section-title"
                variant="display"
                reveal="curtain"
                [delayMs]="100"
                [durationMs]="1350"
                [text]="'books.all' | t"
              />
              <oc-living-text
                class="section-whisper"
                variant="handwritten"
                reveal="ink"
                [delayMs]="260"
                [durationMs]="1550"
                [text]="'books.shelfWhisper' | t"
              />
            </div>
          </div>

          <div class="filter-tabs" role="group" [attr.aria-label]="'books.all' | t">
            @for (tab of tabs; track tab) {
              <button
                type="button"
                class="oc-chip"
                [attr.aria-pressed]="filter() === tab"
                (click)="filter.set(tab); load()"
              >
                {{ 'books.' + tab | t }}
              </button>
            }
          </div>
        </div>

        <div class="controls-row">
          <div class="search-wrap">
            <input
              #searchInput
              class="search-input"
              type="search"
              maxlength="200"
              [placeholder]="'books.search' | t"
              [attr.aria-label]="'books.search' | t"
              [value]="search()"
              (input)="search.set(searchInput.value); load(0, 250)"
            />
          </div>
          <select
            class="sort-select"
            [attr.aria-label]="'books.sort' | t"
            #sortSelect
            [value]="sort()"
            (change)="sort.set(sortSelect.value); load()"
          >
            @for (s of ['recent', 'oldest', 'title']; track s) {
              <option [value]="s">{{ 'books.' + s | t }}</option>
            }
          </select>
          <button
            type="button"
            class="oc-btn secondary icon glass-btn"
            (click)="list.set(!list())"
            [attr.aria-label]="(list() ? 'books.grid' : 'books.list') | t"
          >
            @if (list()) {
              <svg lucideLayoutGrid [size]="18" aria-hidden="true"></svg>
            } @else {
              <svg lucideList [size]="18" aria-hidden="true"></svg>
            }
          </button>
        </div>
      </section>

      @if (io.error(); as err) {
        <div class="alert-bar" role="alert">
          <span>{{ err | t }}</span>
          <button type="button" class="oc-btn secondary glass-btn" (click)="load()">
            {{ 'common.retry' | t }}
          </button>
        </div>
      }
      @if (io.loading()) {
        <oc-state state="loading" [label]="'common.loading' | t" />
      }

      <div class="shelf" [class.list]="list()" ocScrollAwaken>
        @for (row of rows(); track row.id) {
          <article class="volume-card">
            <a class="tile" [routerLink]="[row.id]">
              <div class="frame">
                <oc-cover [title]="row.title" [photo]="row.coverMediaId" />
              </div>
              <div class="tile-meta">
                <h3 dir="auto">{{ row.title }}</h3>
                <div class="meta-row">
                  <span class="state-badge" [class.final]="row.final">
                    {{ (row.final ? 'books.final' : 'books.draft') | t }}
                  </span>
                  <span>{{ 'books.pages' | t: { count: row.pageCount ?? 0 } }}</span>
                </div>
              </div>
            </a>
          </article>
        } @empty {
          @if (!io.loading() && !io.error()) {
            <div class="empty-sanctuary">
              @if (search().trim() || filter() !== 'any') {
                <h3>{{ 'books.empty' | t }}</h3>
                <button
                  type="button"
                  class="oc-btn secondary glass-btn"
                  (click)="search.set(''); filter.set('any'); sort.set('recent'); load()"
                >
                  {{ 'books.reset' | t }}
                </button>
              } @else {
                <h3>{{ 'books.emptyLibraryTitle' | t }}</h3>
                <p>{{ 'books.emptyLibraryBody' | t }}</p>
                <a class="oc-btn cta-create" routerLink="new">
                  <svg lucidePlus [size]="16" aria-hidden="true"></svg>
                  {{ 'books.create' | t }}
                </a>
              }
            </div>
          }
        }
      </div>

      @if (offset() || rows().length === 50) {
        <div class="pager-row">
          @if (offset()) {
            <button type="button" class="oc-btn secondary glass-btn" (click)="load(offset() - 50)">
              {{ 'common.previous' | t }}
            </button>
          }
          @if (rows().length === 50) {
            <button type="button" class="oc-btn secondary glass-btn" (click)="load(offset() + 50)">
              {{ 'common.next' | t }}
            </button>
          }
        </div>
      }
    </section>
  }`,
})
export class Library extends Surface {
  private live = inject(LiveResource);
  private memories = inject(MemoriesDomain);
  readonly features = inject(FeatureAvailabilityService);
  readonly generationEnabled = computed(() => this.features.isEnabled('generation'));
  readonly generationDisabled = computed(() => this.features.isConfirmedDisabled('generation'));
  readonly tabs = ['any', 'draft', 'final'];
  readonly offset = signal(0);
  readonly filter = signal('any');
  readonly search = signal('');
  readonly sort = signal('recent');
  readonly list = signal(false);
  readonly rows = signal<Schema['BookInfo'][]>([]);
  readonly resume = signal<Schema['BookInfo'] | null>(null);
  readonly first = signal<MemoryCardModel | undefined>(undefined);
  readonly last = signal<MemoryCardModel | undefined>(undefined);

  constructor() {
    super();
    void this.features.load();
    effect(() => {
      this.live.revision();
      untracked(() => {
        this.load(this.offset());
        for (const sort of ['oldest', 'newest'] as const)
          this.io.read(
            this.memories.list({ sort, limit: 1 }),
            (p) => (sort === 'oldest' ? this.first : this.last).set(p.items[0]),
            sort,
          );
      });
    });
  }

  load(offset = 0, delay = 0) {
    this.offset.set(offset);
    const unfiltered = this.filter() === 'any' && !this.search() && offset === 0;
    this.io.read(
      timer(delay).pipe(
        switchMap(() =>
          this.api.request('POST /api/v1/books/search', {
            body: {
              search: this.search(),
              sort: this.sort(),
              draft: this.filter() === 'any' ? null : this.filter() === 'draft',
              offset,
            },
          }),
        ),
      ),
      (rows) => {
        this.rows.set(rows);
        if (unfiltered) {
          this.resume.set(rows.find((x) => !x.final) ?? null);
        } else if (!this.resume()) {
          this.io.read(
            this.api.request('POST /api/v1/books/search', { body: { draft: true } }),
            (x) => this.resume.set(x[0] ?? null),
            'draft',
          );
        }
      },
      'main',
      () => this.clear(),
    );
  }

  override clear() {
    this.rows.set([]);
    this.resume.set(null);
    this.first.set(undefined);
    this.last.set(undefined);
  }
}
