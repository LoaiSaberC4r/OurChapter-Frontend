import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  LucideCalendar,
  LucideFolderOpen,
  LucideImage,
  LucideMapPin,
  LucidePencil,
  LucidePlus,
  LucideRefreshCw,
  LucideX,
} from '@lucide/angular';
import { debounceTime, distinctUntilChanged, Subject, Subscription, switchMap } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { CategoriesDomain, type CategoryModel } from '@domains/categories/index';
import { MediaDomain } from '@domains/media/index';
import {
  MemoriesDomain,
  MemoryComposerHandoff,
  type MemoryCardModel,
  type MemoryListQuery,
  type MemorySort,
  type MemoryViewMode,
} from '@domains/memories/index';
import type { Option } from '@shared/forms/fields';
import { Button } from '@shared/ui/buttons';
import { localPreview } from '@shared/ui/cards';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Chip, Segments } from '@shared/ui/selection';
import { MemoryRecoveryPanelComponent } from './memory-recovery-panel.component';
import { TagsManagerComponent } from './tags-manager.component';

const PAGE_SIZE = 24;
const SKELETON_SLOTS = [0, 1, 2, 3, 4, 5] as const;

@Component({
  selector: 'oc-memories-list-page',
  imports: [
    RouterLink,
    TranslatePipe,
    LucidePlus,
    LucideFolderOpen,
    LucideRefreshCw,
    LucideX,
    LucideCalendar,
    LucideMapPin,
    LucideImage,
    LucidePencil,
    Button,
    NoticeView,
    StateView,
    Segments,
    Chip,
    TagsManagerComponent,
    MemoryRecoveryPanelComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="memories-page oc-stack" data-testid="memories-list-page">
      <header class="page-header oc-row oc-between">
        <div class="oc-stack heading-group">
          <h1>{{ 'memories.pageTitle' | t }}</h1>
          <p class="lead">{{ 'memories.pageSubtitle' | t }}</p>
        </div>

        <div class="oc-row header-actions">
          <a routerLink="/app/memories/new" class="oc-btn" data-testid="memories-create-btn">
            <svg lucidePlus [size]="16" aria-hidden="true"></svg>
            {{ 'memories.createAction' | t }}
          </a>
          <a
            routerLink="/app/categories"
            class="oc-btn secondary"
            data-testid="memories-manage-categories"
          >
            <svg lucideFolderOpen [size]="16" aria-hidden="true"></svg>
            {{ 'memories.manageCategoriesAction' | t }}
          </a>
          <button
            ocButton
            variant="ghost"
            data-testid="memories-refresh"
            [loading]="refreshing()"
            (click)="refresh()"
          >
            <svg lucideRefreshCw [size]="16" aria-hidden="true"></svg>
            {{ (refreshing() ? 'memories.refreshing' : 'memories.refreshAction') | t }}
          </button>
        </div>
      </header>

      <oc-segments
        id="memories-tab"
        [label]="'memories.viewTabsLabel' | t"
        [options]="tabOptions()"
        [tabs]="true"
        [value]="activeTab()"
        (valueChange)="switchTab($event)"
      />

      @if (bannerMessage()) {
        <oc-notice
          tone="success"
          [dismissLabel]="'common.close' | t"
          (dismiss)="bannerMessage.set('')"
          data-testid="memories-banner"
        >
          {{ bannerMessage() }}
        </oc-notice>
      }

      @if (activeTab() === 'memories') {
        <section
          class="filter-bar oc-panel oc-stack"
          [attr.aria-label]="'memories.searchLabel' | t"
        >
          <div class="search-row">
            <label class="oc-sr" for="memories-search-input">
              {{ 'memories.searchLabel' | t }}
            </label>
            <input
              id="memories-search-input"
              type="search"
              class="text-input search-input"
              data-testid="memories-search-input"
              [value]="searchText()"
              [placeholder]="'memories.searchPlaceholder' | t"
              (input)="onSearchInput($event)"
            />
            @if (searchText()) {
              <button
                ocButton
                variant="ghost"
                data-testid="memories-search-clear"
                [iconLabel]="'memories.searchClear' | t"
                (click)="clearSearch()"
              >
                <svg lucideX [size]="18" aria-hidden="true"></svg>
              </button>
            }
          </div>

          <div class="filters-grid">
            <div class="filter-field">
              <label for="memories-category-filter">{{ 'memories.filterCategoryLabel' | t }}</label>
              <select
                id="memories-category-filter"
                class="text-input"
                data-testid="memories-filter-category"
                [value]="categoryFilter()"
                (change)="onCategoryChange($event)"
              >
                <option value="">{{ 'memories.filterCategoryAll' | t }}</option>
                @for (cat of visibleCategories(); track cat.id) {
                  <option [value]="cat.id">{{ cat.name }}</option>
                }
              </select>
            </div>

            <div class="filter-field">
              <label for="memories-tag-filter">{{ 'memories.filterTagLabel' | t }}</label>
              <input
                id="memories-tag-filter"
                type="text"
                class="text-input"
                data-testid="memories-filter-tag"
                [value]="tagFilter()"
                [placeholder]="'memories.filterTagPlaceholder' | t"
                (input)="onTagFilterInput($event)"
              />
            </div>

            <div class="filter-field">
              <label for="memories-location-filter">
                {{ 'memories.filterLocationLabel' | t }}
              </label>
              <input
                id="memories-location-filter"
                type="text"
                class="text-input"
                data-testid="memories-filter-location"
                [value]="locationFilter()"
                [placeholder]="'memories.filterLocationPlaceholder' | t"
                (input)="onLocationInput($event)"
              />
            </div>

            <div class="filter-field">
              <label for="memories-from-date">{{ 'memories.filterFromLabel' | t }}</label>
              <input
                id="memories-from-date"
                type="date"
                class="text-input"
                data-testid="memories-filter-from"
                [value]="fromDate()"
                (change)="onFromChange($event)"
              />
            </div>

            <div class="filter-field">
              <label for="memories-until-date">{{ 'memories.filterUntilLabel' | t }}</label>
              <input
                id="memories-until-date"
                type="date"
                class="text-input"
                data-testid="memories-filter-until"
                [value]="untilDate()"
                (change)="onUntilChange($event)"
              />
            </div>

            <div class="filter-field">
              <label for="memories-sort-select">{{ 'memories.filterSortLabel' | t }}</label>
              <select
                id="memories-sort-select"
                class="text-input"
                data-testid="memories-sort"
                [value]="sortMode()"
                (change)="onSortChange($event)"
              >
                <option value="newest">{{ 'memories.sortNewest' | t }}</option>
                <option value="oldest">{{ 'memories.sortOldest' | t }}</option>
                <option value="title">{{ 'memories.sortTitle' | t }}</option>
                <option value="created">{{ 'memories.sortCreated' | t }}</option>
              </select>
            </div>

            <div class="filter-field">
              <label for="memories-view-select">{{ 'memories.filterViewLabel' | t }}</label>
              <select
                id="memories-view-select"
                class="text-input"
                data-testid="memories-view"
                [value]="viewMode()"
                (change)="onViewChange($event)"
              >
                <option value="gallery">{{ 'memories.viewGallery' | t }}</option>
                <option value="timeline">{{ 'memories.viewTimeline' | t }}</option>
                <option value="category">{{ 'memories.viewCategory' | t }}</option>
              </select>
            </div>
          </div>

          @if (dateRangeError()) {
            <p role="alert" class="range-error" data-testid="memories-date-error">
              {{ 'memories.dateRangeError' | t }}
            </p>
          }

          @if (hasActiveFilters()) {
            <div class="oc-row active-chips">
              @if (activeCategoryName(); as catName) {
                <oc-chip
                  [label]="'memories.activeCategoryChip' | t: { category: catName }"
                  [removeLabel]="'memories.removeCategoryFilter' | t: { category: catName }"
                  (remove)="clearCategoryFilter()"
                />
              }
              @if (tagFilter().trim(); as activeTag) {
                <oc-chip
                  [label]="'memories.activeTagChip' | t: { tag: activeTag }"
                  [removeLabel]="'memories.removeTagFilter' | t: { tag: activeTag }"
                  (remove)="clearTagFilter()"
                />
              }
              <button
                ocButton
                variant="ghost"
                data-testid="memories-clear-filters"
                (click)="clearFilters()"
              >
                {{ 'memories.clearFilters' | t }}
              </button>
            </div>
          }
        </section>

        @if (loading()) {
          <div class="skeleton-grid" aria-busy="true" data-testid="memories-loading">
            <span class="oc-sr" role="status">{{ 'memories.loadingList' | t }}</span>
            @for (slot of skeletonSlots; track slot) {
              <div class="skeleton-card" aria-hidden="true">
                <div class="skeleton-photo"></div>
                <div class="skeleton-line"></div>
                <div class="skeleton-line short"></div>
              </div>
            }
          </div>
        } @else if (unauthorized()) {
          <oc-state
            state="unavailable"
            [label]="'memories.unauthorizedError' | t"
            data-testid="memories-unauthorized"
          />
        } @else if (loadError()) {
          <oc-state
            state="error"
            [label]="'memories.loadError' | t"
            [actionLabel]="'common.retry' | t"
            (action)="reloadNow()"
            data-testid="memories-error"
          />
        } @else if (!items().length) {
          @if (hasActiveFilters()) {
            <div class="oc-panel empty-state oc-stack" data-testid="memories-no-results">
              <h2>{{ 'memories.noResultsTitle' | t }}</h2>
              <p class="oc-metadata">{{ 'memories.noResultsBody' | t }}</p>
              <button ocButton variant="secondary" (click)="clearFilters()">
                {{ 'memories.clearFilters' | t }}
              </button>
            </div>
          } @else {
            <div class="oc-panel empty-state oc-stack" data-testid="memories-empty">
              <h2>{{ 'memories.emptyTitle' | t }}</h2>
              <p class="oc-metadata">{{ 'memories.emptyBody' | t }}</p>
              <div class="oc-row">
                <a routerLink="/app/memories/new" class="oc-btn">
                  <svg lucidePlus [size]="16" aria-hidden="true"></svg>
                  {{ 'memories.createAction' | t }}
                </a>
              </div>
            </div>
          }
        } @else {
          <div class="oc-row oc-between results-meta">
            <span class="oc-metadata" role="status" data-testid="memories-loaded-count">
              {{ 'memories.loadedCount' | t: { count: items().length } }}
            </span>
          </div>

          <div
            class="memories-grid"
            [class.timeline-layout]="viewMode() === 'timeline'"
            data-testid="memories-grid"
          >
            @for (item of items(); track item.id) {
              <article
                class="memory-card oc-panel oc-stack"
                [attr.data-testid]="'memory-card-' + item.id"
              >
                <a
                  class="photo-link"
                  [routerLink]="['/app/memories', item.id]"
                  (click)="rememberContext()"
                >
                  <div class="photo-box">
                    @if (previewOf(item.primary); as src) {
                      <img
                        [src]="src"
                        [alt]="'memories.cardPhotoAlt' | t: { title: item.title }"
                        loading="lazy"
                      />
                    } @else {
                      <svg lucideImage [size]="32" aria-hidden="true"></svg>
                    }
                  </div>
                </a>

                <div class="card-body oc-stack">
                  <a
                    class="title-link"
                    [routerLink]="['/app/memories', item.id]"
                    (click)="rememberContext()"
                  >
                    <h2 class="card-title">
                      <bdi>{{ item.title }}</bdi>
                    </h2>
                  </a>

                  <div class="oc-row oc-metadata meta-row">
                    <span class="meta-item">
                      <svg lucideCalendar [size]="14" aria-hidden="true"></svg>
                      <time [attr.datetime]="item.date">{{ formatCivil(item.date) }}</time>
                    </span>
                    @if (item.location) {
                      <span class="meta-item">
                        <svg lucideMapPin [size]="14" aria-hidden="true"></svg>
                        <bdi>{{ item.location }}</bdi>
                      </span>
                    }
                  </div>

                  @if (item.categories?.length) {
                    <div class="oc-row cat-badges" data-testid="memory-card-categories">
                      @for (cat of item.categories ?? []; track cat.id) {
                        <span class="cat-badge" [style.border-color]="cat.color || null">
                          <bdi>{{ cat.name }}</bdi>
                        </span>
                      }
                    </div>
                  }

                  <div class="oc-row card-actions">
                    <a
                      class="oc-btn secondary"
                      [routerLink]="['/app/memories', item.id]"
                      [attr.data-testid]="'memory-open-' + item.id"
                      (click)="rememberContext()"
                    >
                      {{ 'memories.cardView' | t }}
                    </a>
                    <a
                      class="oc-btn ghost"
                      [routerLink]="['/app/memories', item.id, 'edit']"
                      [attr.data-testid]="'memory-edit-' + item.id"
                      (click)="rememberContext()"
                    >
                      <svg lucidePencil [size]="15" aria-hidden="true"></svg>
                      {{ 'memories.cardEdit' | t }}
                    </a>
                  </div>
                </div>
              </article>
            }
          </div>

          @if (hasMore()) {
            <div class="load-more-row">
              <button
                ocButton
                variant="secondary"
                data-testid="memories-load-more"
                [loading]="loadingMore()"
                (click)="loadMore()"
              >
                {{ (loadingMore() ? 'memories.loadingMore' : 'memories.loadMore') | t }}
              </button>
            </div>
          }
        }
      } @else if (activeTab() === 'tags') {
        <oc-tags-manager (filterByTag)="applyTagFromManager($event)" (tagsChanged)="reloadNow()" />
      } @else {
        <oc-memory-recovery-panel (restored)="reloadNow()" />
      }
    </div>
  `,
  styles: `
    .memories-page {
      gap: var(--s4);
    }
    .heading-group {
      gap: var(--s1);
    }
    .lead {
      color: var(--muted);
    }
    .filter-bar {
      gap: var(--s3);
    }
    .search-row {
      display: flex;
      gap: var(--s2);
      align-items: center;
    }
    .text-input {
      inline-size: 100%;
      min-block-size: var(--target);
      padding-inline: var(--s3);
      border: 1px solid var(--control-outline);
      border-radius: var(--r8);
      background: var(--surface);
      color: var(--text);
      font: inherit;
    }
    .search-input {
      flex: 1 1 auto;
    }
    .filters-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 11.5rem), 1fr));
      gap: var(--s3);
    }
    .filter-field {
      display: grid;
      gap: var(--s1);
    }
    .filter-field label {
      font-size: 0.875rem;
      color: var(--muted);
    }
    .range-error {
      color: var(--danger);
      margin: 0;
      font-size: 0.875rem;
    }
    .active-chips {
      gap: var(--s2);
    }
    .skeleton-grid,
    .memories-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 19rem), 1fr));
      gap: var(--s4);
    }
    .memories-grid.timeline-layout {
      grid-template-columns: minmax(0, 44rem);
    }
    .skeleton-card {
      padding: var(--s4);
      border-radius: var(--r16);
      border: 1px solid var(--border);
      background: var(--surface);
      display: grid;
      gap: var(--s3);
    }
    .skeleton-photo {
      aspect-ratio: 4 / 3;
      border-radius: var(--r12);
      background: var(--surface-alt);
    }
    .skeleton-line {
      block-size: 1rem;
      border-radius: var(--r8);
      background: var(--surface-alt);
    }
    .skeleton-line.short {
      inline-size: 55%;
    }
    .memory-card {
      padding: 0;
      overflow: hidden;
      gap: 0;
    }
    .photo-link {
      display: block;
      text-decoration: none;
    }
    .photo-box {
      aspect-ratio: 4 / 3;
      background: var(--surface-alt);
      color: var(--primary);
      display: grid;
      place-items: center;
      overflow: hidden;
    }
    .photo-box img {
      inline-size: 100%;
      block-size: 100%;
      object-fit: cover;
      transition: transform var(--motion);
    }
    .photo-link:hover .photo-box img {
      transform: scale(1.02);
    }
    .card-body {
      padding: var(--s4);
      gap: var(--s3);
    }
    .title-link {
      text-decoration: none;
      color: var(--text);
    }
    .title-link:hover {
      color: var(--primary);
    }
    .card-title {
      font-size: 1.15rem;
      margin: 0;
    }
    .meta-row {
      gap: var(--s3);
    }
    .meta-item {
      display: inline-flex;
      align-items: center;
      gap: var(--s1);
    }
    .cat-badges {
      gap: var(--s1);
    }
    .cat-badge {
      display: inline-flex;
      align-items: center;
      padding: 0.12rem 0.55rem;
      border-radius: 2rem;
      font-size: 0.78rem;
      font-weight: 600;
      background: var(--surface);
      border: 1px solid var(--border);
      color: var(--text);
    }
    .card-actions {
      gap: var(--s2);
      padding-block-start: var(--s2);
      border-block-start: 1px solid var(--border);
    }
    .load-more-row {
      display: flex;
      justify-content: center;
      padding-block: var(--s2);
    }
    .empty-state {
      gap: var(--s3);
      align-items: flex-start;
    }
  `,
})
export class MemoriesListPage implements OnInit, OnDestroy {
  private readonly memoriesDomain = inject(MemoriesDomain);
  private readonly categoriesDomain = inject(CategoriesDomain);
  private readonly media = inject(MediaDomain);
  private readonly handoff = inject(MemoryComposerHandoff);
  private readonly lifecycle = inject(Lifecycle);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18n);

  protected readonly skeletonSlots = SKELETON_SLOTS;
  protected readonly activeTab = signal<'memories' | 'tags' | 'deleted'>('memories');

  protected readonly searchText = signal('');
  protected readonly categoryFilter = signal('');
  protected readonly tagFilter = signal('');
  protected readonly locationFilter = signal('');
  protected readonly fromDate = signal('');
  protected readonly untilDate = signal('');
  protected readonly sortMode = signal<MemorySort>('newest');
  protected readonly viewMode = signal<MemoryViewMode>('gallery');

  protected readonly categories = signal<readonly CategoryModel[]>([]);
  protected readonly items = signal<readonly MemoryCardModel[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadingMore = signal(false);
  protected readonly refreshing = signal(false);
  protected readonly loadError = signal(false);
  protected readonly unauthorized = signal(false);
  protected readonly hasMore = signal(false);
  protected readonly bannerMessage = signal('');

  private readonly previewUrls = signal<Readonly<Record<string, string>>>({});
  private readonly searchDebounce$ = new Subject<void>();
  private readonly queryTrigger$ = new Subject<MemoryListQuery>();
  private readonly subs = new Set<Subscription>();
  private readonly unregisterLifecycle: () => void;

  protected readonly tabOptions = computed<readonly Option[]>(() => [
    { value: 'memories', label: this.i18n.t('memories.viewMemories') },
    { value: 'tags', label: this.i18n.t('memories.viewTags') },
    { value: 'deleted', label: this.i18n.t('memories.viewDeleted') },
  ]);

  protected readonly visibleCategories = computed(() => this.categories().filter((c) => !c.hidden));

  protected readonly activeCategoryName = computed(() => {
    const id = this.categoryFilter();
    if (!id) return '';
    return this.categories().find((c) => c.id === id)?.name ?? '';
  });

  protected readonly dateRangeError = computed(() => {
    const from = this.fromDate();
    const until = this.untilDate();
    return Boolean(from && until && until < from);
  });

  protected readonly hasActiveFilters = computed(() =>
    Boolean(
      this.searchText().trim() ||
      this.categoryFilter() ||
      this.tagFilter().trim() ||
      this.locationFilter().trim() ||
      this.fromDate() ||
      this.untilDate() ||
      this.sortMode() !== 'newest' ||
      this.viewMode() !== 'gallery',
    ),
  );

  constructor() {
    this.unregisterLifecycle = this.lifecycle.register(() => {
      this.cancelSubs();
      this.items.set([]);
      this.categories.set([]);
      this.previewUrls.set({});
    });
  }

  ngOnInit(): void {
    const banner = this.handoff.consumeListBanner();
    if (banner) this.bannerMessage.set(banner);

    this.hydrateFiltersFromRoute();
    this.loadCategories();

    // Cancel stale list requests automatically via switchMap.
    const listSub = this.queryTrigger$
      .pipe(
        switchMap((query) => {
          this.loading.set(true);
          this.loadError.set(false);
          this.unauthorized.set(false);
          return this.memoriesDomain.list({ ...query, offset: 0, limit: PAGE_SIZE + 1 });
        }),
      )
      .subscribe({
        next: (page) => {
          const rows = page.items;
          const more = rows.length > PAGE_SIZE;
          const bounded = more ? rows.slice(0, PAGE_SIZE) : rows;
          this.items.set(bounded);
          this.hasMore.set(more);
          this.loading.set(false);
          this.refreshing.set(false);
          this.hydratePreviews(bounded);
        },
        error: (err: unknown) => {
          const mapped = mapApiError(err);
          this.loading.set(false);
          this.refreshing.set(false);
          if (mapped.status === 401 || mapped.status === 403) {
            this.unauthorized.set(true);
          } else {
            this.loadError.set(true);
          }
        },
      });
    this.track(listSub);

    const debounceSub = this.searchDebounce$
      .pipe(
        debounceTime(280),
        distinctUntilChanged(() => false),
      )
      .subscribe(() => {
        this.syncUrlAndLoad();
      });
    this.track(debounceSub);

    this.triggerLoad();
  }

  protected switchTab(tab: string): void {
    if (tab === 'tags' || tab === 'deleted') {
      this.activeTab.set(tab);
    } else {
      this.activeTab.set('memories');
    }
  }

  protected refresh(): void {
    if (this.refreshing()) return;
    this.refreshing.set(true);
    this.loadCategories();
    this.triggerLoad();
  }

  protected reloadNow(): void {
    this.loadCategories();
    this.triggerLoad();
  }

  protected onSearchInput(event: Event): void {
    this.searchText.set((event.target as HTMLInputElement).value);
    this.searchDebounce$.next();
  }

  protected clearSearch(): void {
    this.searchText.set('');
    this.syncUrlAndLoad();
  }

  protected onCategoryChange(event: Event): void {
    this.categoryFilter.set((event.target as HTMLSelectElement).value);
    this.syncUrlAndLoad();
  }

  protected clearCategoryFilter(): void {
    this.categoryFilter.set('');
    this.syncUrlAndLoad();
  }

  protected onTagFilterInput(event: Event): void {
    this.tagFilter.set((event.target as HTMLInputElement).value);
    this.searchDebounce$.next();
  }

  protected clearTagFilter(): void {
    this.tagFilter.set('');
    this.syncUrlAndLoad();
  }

  protected onLocationInput(event: Event): void {
    this.locationFilter.set((event.target as HTMLInputElement).value);
    this.searchDebounce$.next();
  }

  protected onFromChange(event: Event): void {
    this.fromDate.set((event.target as HTMLInputElement).value);
    if (!this.dateRangeError()) this.syncUrlAndLoad();
  }

  protected onUntilChange(event: Event): void {
    this.untilDate.set((event.target as HTMLInputElement).value);
    if (!this.dateRangeError()) this.syncUrlAndLoad();
  }

  protected onSortChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    if (val === 'newest' || val === 'oldest' || val === 'title' || val === 'created') {
      this.sortMode.set(val);
      this.syncUrlAndLoad();
    }
  }

  protected onViewChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    if (val === 'gallery' || val === 'timeline' || val === 'category') {
      this.viewMode.set(val);
      this.syncUrlAndLoad();
    }
  }

  protected clearFilters(): void {
    this.searchText.set('');
    this.categoryFilter.set('');
    this.tagFilter.set('');
    this.locationFilter.set('');
    this.fromDate.set('');
    this.untilDate.set('');
    this.sortMode.set('newest');
    this.viewMode.set('gallery');
    this.syncUrlAndLoad();
  }

  protected applyTagFromManager(tagName: string): void {
    this.tagFilter.set(tagName);
    this.activeTab.set('memories');
    this.syncUrlAndLoad();
  }

  protected rememberContext(): void {
    this.handoff.saveListQuery(this.currentQuery());
  }

  protected loadMore(): void {
    if (this.loadingMore() || !this.hasMore() || this.dateRangeError()) return;
    this.loadingMore.set(true);
    const offset = this.items().length;
    const sub = this.memoriesDomain
      .list({ ...this.currentQuery(), offset, limit: PAGE_SIZE + 1 })
      .subscribe({
        next: (page) => {
          const rows = page.items;
          const more = rows.length > PAGE_SIZE;
          const slice = more ? rows.slice(0, PAGE_SIZE) : rows;
          const existingIds = new Set(this.items().map((x) => x.id));
          const merged = [...this.items(), ...slice.filter((x) => !existingIds.has(x.id))];
          this.items.set(merged);
          this.hasMore.set(more);
          this.loadingMore.set(false);
          this.hydratePreviews(slice);
        },
        error: () => {
          this.loadingMore.set(false);
          this.loadError.set(true);
        },
      });
    this.track(sub);
  }

  protected previewOf(assetId: string): string | null {
    const url = this.previewUrls()[assetId];
    return url ? localPreview(url) : null;
  }

  protected formatCivil(value: string): string {
    try {
      return this.i18n.civil(value);
    } catch {
      return value;
    }
  }

  private currentQuery(): MemoryListQuery {
    return {
      search: this.searchText().trim() || undefined,
      category: this.categoryFilter() || undefined,
      tag: this.tagFilter().trim() || undefined,
      location: this.locationFilter().trim() || undefined,
      from: this.fromDate() || undefined,
      until: this.untilDate() || undefined,
      sort: this.sortMode(),
      view: this.viewMode(),
    };
  }

  private hydrateFiltersFromRoute(): void {
    const qp = this.route.snapshot.queryParamMap;
    const tab = qp.get('tab');
    if (tab === 'tags' || tab === 'deleted') this.activeTab.set(tab);

    const hasUrlFilters =
      qp.has('search') ||
      qp.has('category') ||
      qp.has('tag') ||
      qp.has('location') ||
      qp.has('from') ||
      qp.has('until') ||
      qp.has('sort') ||
      qp.has('view');

    if (hasUrlFilters) {
      this.searchText.set(qp.get('search') ?? '');
      this.categoryFilter.set(qp.get('category') ?? '');
      this.tagFilter.set(qp.get('tag') ?? '');
      this.locationFilter.set(qp.get('location') ?? '');
      this.fromDate.set(qp.get('from') ?? '');
      this.untilDate.set(qp.get('until') ?? '');
      const sort = qp.get('sort');
      if (sort === 'newest' || sort === 'oldest' || sort === 'title' || sort === 'created') {
        this.sortMode.set(sort);
      }
      const view = qp.get('view');
      if (view === 'gallery' || view === 'timeline' || view === 'category') {
        this.viewMode.set(view);
      }
      return;
    }

    const saved = this.handoff.lastListQuery();
    if (saved) {
      this.searchText.set(saved.search ?? '');
      this.categoryFilter.set(saved.category ?? '');
      this.tagFilter.set(saved.tag ?? '');
      this.locationFilter.set(saved.location ?? '');
      this.fromDate.set(saved.from ?? '');
      this.untilDate.set(saved.until ?? '');
      this.sortMode.set(saved.sort ?? 'newest');
      this.viewMode.set(saved.view ?? 'gallery');
    }
  }

  private syncUrlAndLoad(): void {
    const q = this.currentQuery();
    this.handoff.saveListQuery(q);
    void this.router.navigate([], {
      relativeTo: this.route,
      replaceUrl: true,
      queryParams: {
        search: q.search ?? null,
        category: q.category ?? null,
        tag: q.tag ?? null,
        location: q.location ?? null,
        from: q.from ?? null,
        until: q.until ?? null,
        sort: q.sort && q.sort !== 'newest' ? q.sort : null,
        view: q.view && q.view !== 'gallery' ? q.view : null,
      },
    });
    this.triggerLoad();
  }

  private triggerLoad(): void {
    if (this.dateRangeError()) return;
    this.queryTrigger$.next(this.currentQuery());
  }

  private loadCategories(): void {
    const sub = this.categoriesDomain.list().subscribe({
      next: (rows) => this.categories.set(rows),
      error: () => {
        /* category filter gracefully stays optional */
      },
    });
    this.track(sub);
  }

  private hydratePreviews(rows: readonly MemoryCardModel[]): void {
    const existing = this.previewUrls();
    for (const row of rows) {
      if (!row.primary || existing[row.primary]) continue;
      const assetId = row.primary;
      const sub = this.media.acquirePreview(assetId, 'small').subscribe({
        next: (url) => this.previewUrls.update((cur) => ({ ...cur, [assetId]: url })),
        error: () => {
          /* fallback icon shown */
        },
      });
      this.track(sub);
    }
  }

  private track(sub: Subscription): void {
    this.subs.add(sub);
    sub.add(() => this.subs.delete(sub));
  }

  private cancelSubs(): void {
    for (const sub of this.subs) sub.unsubscribe();
    this.subs.clear();
  }

  ngOnDestroy(): void {
    this.unregisterLifecycle();
    this.cancelSubs();
  }
}
