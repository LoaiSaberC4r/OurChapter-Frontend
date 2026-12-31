import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  LucidePlus,
  LucideBookOpen,
  LucideLayoutGrid,
  LucideList,
  LucideRefreshCw,
} from '@lucide/angular';
import { switchMap, timer } from 'rxjs';
import { FeatureAvailabilityService } from '@core/features/feature-availability';
import { TranslatePipe } from '@core/i18n/i18n';
import { LiveResource } from '@core/realtime/live-resource';
import { MemoriesDomain, type MemoryCardModel } from '@domains/memories/index';
import { Surface } from './base';
import { Cover } from './scene';
import type { Schema } from './model';
@Component({
  selector: 'oc-library',
  imports: [
    RouterLink,
    TranslatePipe,
    Cover,
    LucidePlus,
    LucideBookOpen,
    LucideLayoutGrid,
    LucideList,
    LucideRefreshCw,
  ],
  template: `@if (!inactive()) {
    <section class="bookspace stack">
      <header class="row split">
        <h1>{{ 'books.library' | t }}</h1>
        <a class="primary" routerLink="new"><svg lucidePlus></svg>{{ 'books.create' | t }}</a>
      </header>
      <div class="intro" [class.solo]="!resume()">
        <article class="hero pane">
          <div>
            <small><svg lucideRefreshCw [size]="16"></svg> {{ 'books.live' | t }}</small>
            <h2>{{ 'books.automatic' | t }}</h2>
            @if (first(); as item) {
              <p>
                {{ i.civil(item.date) }}
                @if (last(); as end) {
                  – {{ i.civil(end.date) }}
                }
              </p>
            }
            <div class="row">
              <a
                class="primary"
                routerLink="/app/memories"
                [queryParams]="{ view: 'book', sort: 'oldest' }"
                ><svg lucideBookOpen></svg>{{ 'books.read' | t }}</a
              >
              @if (generationEnabled()) {
                <a routerLink="new" [state]="{ quick: true }" data-testid="library-quick-book">{{
                  'books.quick' | t
                }}</a>
              }
            </div>
            @if (generationDisabled()) {
              <p role="status" data-testid="library-generation-disabled">
                {{ 'books.generationDisabled' | t }}
              </p>
            }
          </div>
          <oc-cover [title]="'books.automatic' | t" [photo]="first()?.primary" />
        </article>
        @if (resume(); as draft) {
          <aside class="pane stack">
            <h3>{{ 'books.continue' | t }}</h3>
            <div class="row">
              <oc-cover [title]="draft.title" [photo]="draft.coverMediaId" />
              <div>
                <b dir="auto">{{ draft.title }}</b>
                <p>{{ 'books.pages' | t: { count: draft.pageCount ?? 0 } }}</p>
                @if (draft.updated) {
                  <small>{{ i.instant(draft.updated) }}</small>
                }
              </div>
            </div>
            <a [routerLink]="[draft.id, 'studio']">{{ 'books.continue' | t }}</a>
          </aside>
        }
      </div>
      <div class="row split">
        <div class="row">
          <h2>{{ 'books.all' | t }}</h2>
          @for (tab of tabs; track tab) {
            <button
              class="plain"
              [attr.aria-pressed]="filter() === tab"
              (click)="filter.set(tab); load()"
            >
              {{ 'books.' + tab | t }}
            </button>
          }
        </div>
        <div class="row">
          <input
            type="search"
            maxlength="200"
            [placeholder]="'books.search' | t"
            [attr.aria-label]="'books.search' | t"
            [value]="search()"
            (input)="search.set($event.target.value); load(0, 250)"
          />
          <select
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
            (click)="list.set(!list())"
            [attr.aria-label]="(list() ? 'books.grid' : 'books.list') | t"
          >
            @if (list()) {
              <svg lucideLayoutGrid></svg>
            } @else {
              <svg lucideList></svg>
            }
          </button>
        </div>
      </div>
      @if (io.error(); as err) {
        <p role="alert">
          {{ err | t }} <button (click)="load()">{{ 'common.retry' | t }}</button>
        </p>
      }
      @if (io.loading()) {
        <p role="status">{{ 'common.loading' | t }}</p>
      }
      <div class="shelf" [class.list]="list()">
        @for (row of rows(); track row.id) {
          <article>
            <a class="tile plain" [routerLink]="[row.id]"
              ><div class="frame"><oc-cover [title]="row.title" [photo]="row.coverMediaId" /></div>
              <div>
                <h3 dir="auto">{{ row.title }}</h3>
                <small
                  >{{ (row.final ? 'books.final' : 'books.draft') | t }} ·
                  {{ 'books.pages' | t: { count: row.pageCount ?? 0 } }}</small
                >
              </div></a
            >
          </article>
        } @empty {
          @if (!io.loading() && !io.error()) {
            <div class="pane">
              <h3>{{ 'books.empty' | t }}</h3>
              <button (click)="search.set(''); filter.set('any'); sort.set('recent'); load()">
                {{ 'books.reset' | t }}
              </button>
            </div>
          }
        }
      </div>
      <div class="row">
        @if (offset()) {
          <button (click)="load(offset() - 50)">{{ 'common.previous' | t }}</button>
        }
        @if (rows().length === 50) {
          <button (click)="load(offset() + 50)">{{ 'common.next' | t }}</button>
        }
      </div>
    </section>
  }`,
  styles: `
    .intro {
      display: grid;
      grid-template-columns: minmax(0, 68fr) minmax(260px, 28fr);
      gap: 20px;
    }
    .solo {
      grid-template-columns: 1fr;
    }
    .hero {
      display: grid;
      grid-template-columns: 1fr 46%;
      align-items: center;
      background: linear-gradient(135deg, #f3e7d5, #e8d6be);
      padding: clamp(20px, 2.8vw, 40px);
      gap: 20px;
    }
    .hero h2 {
      font-size: clamp(28px, 3.4vw, 46px);
      margin-block: 10px;
    }
    .hero oc-cover {
      transform: rotate(-7deg);
      max-inline-size: 310px;
      margin: auto;
    }
    aside oc-cover {
      inline-size: 46%;
    }
    aside .row > div {
      flex: 1;
    }
    .shelf {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 20px;
    }
    .list {
      grid-template-columns: 1fr;
    }
    .tile {
      display: flex;
      flex-direction: column;
      align-items: start;
      inline-size: 100%;
      text-align: start;
    }
    .frame {
      background: #e8e2df;
      inline-size: 100%;
      aspect-ratio: 1.15;
      border-radius: 10px;
      display: grid;
      place-items: center;
      padding: 12px;
    }
    .frame oc-cover {
      inline-size: 78%;
    }
    .list .tile {
      flex-direction: row;
      align-items: center;
      justify-content: start;
      gap: 24px;
    }
    .list .frame {
      inline-size: 112px;
    }
    .bookspace input[type='search'] {
      inline-size: min(240px, 100%);
    }
    .bookspace select {
      inline-size: auto;
    }
    @media (max-width: 1199px) {
      .shelf:not(.list) {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
      .hero {
        grid-template-columns: 1fr;
      }
      .hero oc-cover {
        max-inline-size: 170px;
      }
    }
    @media (max-width: 767px) {
      .intro {
        grid-template-columns: 1fr;
      }
      .shelf:not(.list) {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px;
      }
      .hero oc-cover {
        grid-row: 1;
      }
    }
    @media (max-width: 359px) {
      .shelf:not(.list) {
        grid-template-columns: 1fr;
      }
    }
  `,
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
