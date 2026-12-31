import { effect, untracked } from '@angular/core';
import { LiveResource } from '@core/realtime/live-resource';
import { WorkspaceDomain } from '@domains/workspace/index';
import { PrivateRequests } from '@core/operations/private-requests';
import { ExploreFilters } from './filters';
import { AutomaticReader } from './reader';
import { Discussion } from './discussion';
import { BulkPanel, type BulkRow } from './bulk';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { type ParamMap, ActivatedRoute, Router, RouterLink } from '@angular/router';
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
import { debounceTime, Subject, Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';

import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { CategoriesDomain, type CategoryModel } from '@domains/categories/index';
import { CategoryIconComponent } from '@features/categories/index';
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
    ExploreFilters,
    AutomaticReader,
    Discussion,
    BulkPanel,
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
    CategoryIconComponent,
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

          <details>
            <summary>{{ 'memories.basicFilters' | t }}</summary>
            <div class="filters-grid">
              <div class="filter-field">
                <label for="memories-category-filter">{{
                  'memories.filterCategoryLabel' | t
                }}</label>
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
            </div>
          </details>
          <div class="filters-grid">
            <div class="filter-field">
              <label for="memories-sort-select">{{ 'memories.filterSortLabel' | t }}</label>
              <select
                id="memories-sort-select"
                class="text-input"
                data-testid="memories-sort"
                [disabled]="viewMode() === 'book'"
                [value]="viewMode() === 'book' ? 'oldest' : sortMode()"
                (change)="onSortChange($event)"
              >
                <option value="newest">{{ 'memories.sortNewest' | t }}</option>
                <option value="oldest">{{ 'memories.sortOldest' | t }}</option>
                @if (viewMode() !== 'timeline') {
                  <option value="title">{{ 'memories.sortTitle' | t }}</option>
                  <option value="created">{{ 'memories.sortCreated' | t }}</option>
                }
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
                <option value="book">{{ 'memories.reader' | t }}</option>
              </select>
            </div>
          </div>

          <oc-explore-filters
            [categories]="visibleCategories()"
            [value]="extra()"
            (changed)="applyExtra($event)"
          />
          @if (viewMode() === 'category') {
            <div class="oc-journey">
              <div class="actions">
                @for (c of visibleCategories(); track c.id) {
                  <button
                    [attr.aria-pressed]="categoryFilter() === c.id"
                    (click)="chooseCategory(c.id)"
                  >
                    @if (categoryArtworkOf(c); as image) {
                      <img width="40" height="40" [src]="image" alt="" />
                    } @else {
                      <oc-category-icon [icon]="c.icon" [size]="18" />
                    }
                    <bdi>{{ c.name }}</bdi> · {{ i18n.number(+(c.memoryCount ?? 0)) }}
                  </button>
                }
              </div>
            </div>
          }
          @if (viewMode() === 'timeline') {
            <div class="oc-journey">
              <div class="actions">
                @for (y of years(); track y) {
                  <button (click)="period(y)" [attr.aria-pressed]="fromDate().startsWith(y + '-')">
                    {{ i18n.number(+y) }}
                  </button>
                }
                @if (fromDate(); as from) {
                  <label
                    >{{ 'memories.month' | t
                    }}<input
                      type="month"
                      [value]="from.slice(0, 7)"
                      #monthInput
                      (change)="period(monthInput.value)"
                  /></label>
                }
              </div>
            </div>
          }
          @if (dateRangeError()) {
            <p role="alert" class="range-error" data-testid="memories-date-error">
              {{ 'memories.dateRangeError' | t }}
            </p>
          }

          @if (hasActiveFilters()) {
            <div class="oc-row active-chips">
              @if (searchText().trim(); as value) {
                <oc-chip
                  [label]="value"
                  [removeLabel]="('memories.remove' | t) + ' ' + value"
                  (remove)="clearSearch()"
                />
              }
              @if (locationFilter().trim(); as value) {
                <oc-chip
                  [label]="value"
                  [removeLabel]="('memories.remove' | t) + ' ' + value"
                  (remove)="locationFilter.set(''); syncUrlAndLoad()"
                />
              }
              @if (fromDate(); as day) {
                <oc-chip
                  [label]="('memories.filterFromLabel' | t) + ' ' + formatCivil(day)"
                  [removeLabel]="('memories.remove' | t) + ' ' + ('memories.filterFromLabel' | t)"
                  (remove)="fromDate.set(''); syncUrlAndLoad()"
                />
              }
              @if (untilDate(); as day) {
                <oc-chip
                  [label]="('memories.filterUntilLabel' | t) + ' ' + formatCivil(day)"
                  [removeLabel]="('memories.remove' | t) + ' ' + ('memories.filterUntilLabel' | t)"
                  (remove)="untilDate.set(''); syncUrlAndLoad()"
                />
              }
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

        @if (viewMode() !== 'book') {
          <oc-bulk
            [categories]="visibleCategories()"
            [selection]="selection()"
            [visible]="visibleRows()"
            (changed)="selection.set($event)"
            (done)="refresh()"
          />
        }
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
        } @else if (expiredReference()) {
          <oc-state
            state="unavailable"
            [label]="'memories.expiredFilters' | t"
            [actionLabel]="'memories.clearFilters' | t"
            (action)="clearFilters()"
            data-testid="memories-expired"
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
          @if (viewMode() === 'book') {
            @if (items()[0]; as item) {
              <oc-auto-reader
                [item]="item"
                [preview]="previewOf(item.primary)"
                [page]="displayedPage()"
                [more]="hasMore()"
                (go)="turn($event)"
                (remember)="rememberContext()"
              />
            }
          } @else {
            @if (start > 0) {
              <button ocButton variant="secondary" (click)="backPage()">
                {{ 'common.previous' | t }}
              </button>
            }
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
                @if (
                  viewMode() === 'timeline' &&
                  item.date.slice(0, 7) !== items()[$index - 1]?.date?.slice(0, 7)
                ) {
                  <h2 class="timeline-marker">
                    {{ i18n.civil(item.date, { month: 'long', year: 'numeric' }) }}
                  </h2>
                }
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
                          @if (!cat.hidden) {
                            <span class="cat-badge" [style.border-color]="cat.color || null">
                              <bdi>{{ cat.name }}</bdi>
                            </span>
                          }
                        }
                      </div>
                    }

                    <label class="oc-row"
                      ><input
                        type="checkbox"
                        [checked]="selected(item.id)"
                        (change)="toggle(item)"
                      />{{ 'memories.select' | t }}</label
                    >
                    <oc-social [id]="item.id" [summary]="item.social" (changed)="triggerLoad()" />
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
        }
      } @else if (activeTab() === 'tags') {
        <oc-tags-manager (filterByTag)="applyTagFromManager($event)" (tagsChanged)="refresh()" />
      } @else {
        <oc-memory-recovery-panel (restored)="refresh()" />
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
    .timeline-marker {
      padding-inline-start: var(--s4);
      border-inline-start: 4px solid var(--primary);
    }
    .memories-grid.timeline-layout {
      border-inline-start: 2px solid var(--accent);
      padding-inline-start: var(--s4);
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
  // Transient navigation info is never copied into history, query strings or storage.
  private scan = this.scanFilter(
    (this.router.currentNavigation() ?? this.router.lastSuccessfulNavigation())?.extras.info,
  );
  private scanFilter(info: unknown): MemoryListQuery | undefined {
    if (!info || typeof info !== 'object') return;
    if ('scanGallery' in info && info.scanGallery === true) return {};
    if (
      'scanCategory' in info &&
      typeof info.scanCategory === 'string' &&
      /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(info.scanCategory)
    ) {
      return { category: info.scanCategory };
    }
    return;
  }
  protected readonly i18n = inject(I18n);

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
  protected readonly expiredReference = signal(false);
  protected readonly loadError = signal(false);
  protected readonly unauthorized = signal(false);
  protected readonly hasMore = signal(false);
  protected readonly bannerMessage = signal('');

  private readonly previewUrls = signal<Readonly<Record<string, string>>>({});
  private readonly searchDebounce$ = new Subject<void>();
  private readonly workspace = inject(WorkspaceDomain);
  private readonly live = inject(LiveResource);
  protected readonly years = signal<string[]>([]);
  protected readonly extra = signal<MemoryListQuery>({});
  protected readonly page = signal(0);
  protected readonly displayedPage = signal(0);
  private filterPending = false;
  private turning = false;
  protected readonly selection = signal<BulkRow[]>([]);
  protected readonly visibleRows = computed(() => [...this.items()]);
  protected selected(id: string) {
    return this.selection().some((x) => x.id === id);
  }
  protected toggle(item: MemoryCardModel) {
    this.selection.update((prev) =>
      this.selected(item.id) ? prev.filter((x) => x.id !== item.id) : [...prev, item],
    );
  }
  private readonly io = new PrivateRequests(() => {
    this.selection.set([]);
    this.extra.set({});
  });
  protected start = 0;
  protected backPage() {
    this.start = Math.max(0, this.start - PAGE_SIZE);
    this.triggerLoad(this.items().length);
  }
  private scroll = 0;
  private readonly updates = effect(() => {
    if (this.live.revision()) untracked(() => this.refresh());
  });
  protected applyExtra(q: MemoryListQuery) {
    this.extra.set(q);
    if (q.categories?.length) this.categoryFilter.set('');
    if (q.tags?.length) this.tagFilter.set('');
    this.syncUrlAndLoad();
  }
  protected turn(n: number) {
    if (this.turning) return;
    this.turning = true;
    this.page.set(n);
    this.syncUrlAndLoad(true);
  }
  protected period(key: string) {
    if (!key) return;
    const month = key.length === 7;
    this.fromDate.set(key + (month ? '-01' : '-01-01'));
    this.untilDate.set(
      month
        ? new Date(Date.UTC(+key.slice(0, 4), +key.slice(5), 0)).toISOString().slice(0, 10)
        : key + '-12-31',
    );
    this.syncUrlAndLoad();
  }
  protected chooseCategory(id: string) {
    this.categoryFilter.set(this.categoryFilter() === id ? '' : id);
    this.syncUrlAndLoad();
  }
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
      this.viewMode() !== 'gallery' ||
      Object.values(this.extra()).some(Boolean),
    ),
  );

  constructor() {
    this.unregisterLifecycle = this.lifecycle.register(() => {
      this.cancelSubs();
      this.items.set([]);
      this.categories.set([]);
      this.previewUrls.set({});
      this.searchText.set('');
      this.tagFilter.set('');
      this.locationFilter.set('');
      this.fromDate.set('');
      this.untilDate.set('');
      this.categoryFilter.set('');
      this.years.set([]);
    });
  }

  ngOnInit(): void {
    const banner = this.handoff.consumeListBanner();
    if (banner) this.bannerMessage.set(banner);

    this.loadCategories();
    this.track(this.searchDebounce$.pipe(debounceTime(280)).subscribe(() => this.syncUrlAndLoad()));
    this.track(this.route.queryParamMap.subscribe((qp) => this.restore(qp)));
  }

  private restore(qp: ParamMap) {
    this.io.cancel('main');
    this.io.cancel('filters');
    this.io.cancel('saveFilters');
    const scan = this.scan;
    this.scan = undefined;
    const pos = scan ? null : this.handoff.position;
    this.handoff.position = null;
    const id = qp.get('filters');
    this.filterPending = !!id;
    this.expiredReference.set(false);
    const apply = (saved?: MemoryListQuery) => {
      this.filterPending = false;
      const mode = qp.get('view') ?? saved?.view;
      this.viewMode.set(
        mode === 'timeline' || mode === 'category' || mode === 'book' ? mode : 'gallery',
      );
      const sort = qp.get('sort') ?? saved?.sort;
      this.sortMode.set(
        sort === 'oldest' || (mode !== 'timeline' && (sort === 'created' || sort === 'title'))
          ? sort
          : 'newest',
      );
      const tab = qp.get('tab');
      this.activeTab.set(tab === 'tags' || tab === 'deleted' ? tab : 'memories');
      this.searchText.set(saved?.search ?? '');
      this.tagFilter.set(saved?.tag ?? '');
      this.locationFilter.set(saved?.location ?? '');
      this.categoryFilter.set(qp.get('category') ?? saved?.category ?? '');
      this.fromDate.set(qp.get('from') ?? saved?.from ?? '');
      this.untilDate.set(qp.get('until') ?? saved?.until ?? '');
      const fav = qp.get('favorite') ?? saved?.favorite;
      this.extra.set({
        categories: saved?.categories,
        tags: saved?.tags,
        allTags: saved?.allTags,
        allCategories: saved?.allCategories,
        creator: saved?.creator,
        book: saved?.book,
        mediaType: saved?.mediaType,
        modifiedFrom: saved?.modifiedFrom,
        modifiedUntil: saved?.modifiedUntil,
        favorite: fav === 'personal' || fav === 'shared' ? fav : undefined,
        favorites: saved?.favorites,
      });
      this.start = Math.max(
        0,
        Math.min(1000000, Math.trunc(Number(qp.get('offset') ?? pos?.offset) || 0)),
      );
      this.scroll = pos?.scroll ?? 0;
      this.page.set(
        Math.max(0, Math.min(1000000, Math.trunc(Number(qp.get('page') ?? pos?.page) || 0))),
      );
      this.selection.set([]);
      if (!this.turning || mode !== 'book') this.items.set([]);
      this.triggerLoad(Math.min(96, Math.max(0, Number(qp.get('count') ?? pos?.count) || 0)));
    };
    if (!id) {
      apply(scan ?? (pos ? (this.handoff.lastListQuery() ?? undefined) : undefined));
      return;
    }
    this.loading.set(true);
    if (!this.turning) this.items.set([]);
    const expired = (missing = true) => {
      this.expiredReference.set(missing);
      this.loadError.set(!missing);
      this.loading.set(false);
      this.turning = false;
      this.previewUrls.set({});
      this.items.set([]);
      this.hasMore.set(false);
      this.selection.set([]);
      this.extra.set({});
      this.searchText.set('');
      this.locationFilter.set('');
      this.tagFilter.set('');
      this.categoryFilter.set('');
      this.fromDate.set('');
      this.untilDate.set('');
    };
    if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) {
      expired();
      return;
    }
    this.io.read(
      this.memoriesDomain.filters(id),
      (f) => {
        this.bannerMessage.set('');
        apply({
          search: f.search ?? undefined,
          category: f.category ?? undefined,
          tag: f.tag ?? undefined,
          location: f.location ?? undefined,
          from: f.from ?? undefined,
          until: f.until ?? undefined,
          categories: f.categories ?? undefined,
          tags: f.tags ?? undefined,
          creator: f.creator ?? undefined,
          book: f.book ?? undefined,
          allCategories: f.allCategories,
          allTags: f.allTags,
          modifiedFrom: f.modifiedFrom ?? undefined,
          modifiedUntil: f.modifiedUntil ?? undefined,
          mediaType: f.mediaType ?? undefined,
          favorite: f.favorite ?? undefined,
          favorites: f.favorites,
          view:
            f.view === 'timeline' || f.view === 'book' || f.view === 'category'
              ? f.view
              : 'gallery',
          sort:
            f.sort === 'oldest' || f.sort === 'created' || f.sort === 'title' ? f.sort : 'newest',
        });
      },
      'filters',
      (e) => {
        expired(e.status === 404 || e.status === 403);
      },
    );
  }

  protected switchTab(tab: string): void {
    if (tab === 'tags' || tab === 'deleted') {
      this.activeTab.set(tab);
    } else {
      this.activeTab.set('memories');
    }
  }

  protected refresh(): void {
    if (this.expiredReference()) return;
    if (this.filterPending) {
      this.restore(this.route.snapshot.queryParamMap);
      return;
    }
    if (this.refreshing()) return;
    this.refreshing.set(true);
    this.loadCategories();
    this.triggerLoad();
  }

  protected reloadNow(): void {
    this.loadCategories();
    this.restore(this.route.snapshot.queryParamMap);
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
    if (val === 'gallery' || val === 'timeline' || val === 'category' || val === 'book') {
      this.viewMode.set(val);
      if (val === 'timeline' && this.sortMode() !== 'oldest') this.sortMode.set('newest');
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
    this.extra.set({});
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
    this.handoff.mapReturn = undefined;
    this.handoff.returnQuery = {
      ...Object.fromEntries(
        ['filters', 'view', 'sort', 'page', 'favorite'].flatMap((key) => {
          const value = this.route.snapshot.queryParamMap.get(key);
          return value ? [[key, value]] : [];
        }),
      ),
      offset: this.start,
      count: this.items().length,
    };
    this.handoff.saveListQuery(this.currentQuery());
    this.handoff.position = {
      scroll: window.scrollY,
      offset: this.start,
      count: this.items().length,
      page: this.page(),
    };
  }

  protected loadMore() {
    if (!this.loadingMore() && this.hasMore()) this.triggerLoad(PAGE_SIZE, true);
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
      ...this.extra(),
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

  protected syncUrlAndLoad(turn = false) {
    if (this.dateRangeError()) return;
    const q = this.currentQuery();
    this.io.cancel('filters');
    this.io.cancel('saveFilters');
    const navigate = (filters: string | null) => {
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: {
          filters,
          view: q.view,
          sort: q.sort,
          favorite: q.favorite,
          page: turn ? this.page() : null,
        },
      });
    };
    const id = this.route.snapshot.queryParamMap.get('filters');
    if (turn && id) {
      navigate(id);
      return;
    }
    if (!this.memoriesDomain.hasCriteria(q)) {
      navigate(null);
      return;
    }
    this.io.read(
      this.memoriesDomain.saveFilters(q),
      (r) => navigate(r.id),
      'saveFilters',
      () => {
        this.turning = false;
        this.bannerMessage.set(this.i18n.t('errors.unavailable'));
      },
    );
  }
  protected triggerLoad(count?: number, more = false) {
    if (this.dateRangeError()) return;
    const q = this.currentQuery(),
      book = q.view === 'book',
      previous = more ? this.items() : [];
    if (q.view === 'timeline')
      this.io.read(
        this.workspace.journeyStats(),
        (s) => this.years.set(Object.keys(s.byYear).sort().reverse()),
        'years',
      );
    if (q.view === 'category') this.categoryImages();
    this.loadingMore.set(more);
    this.loading.set(!more && !this.items().length);
    this.loadError.set(false);
    this.unauthorized.set(false);
    const size = book ? 1 : Math.min(96, count || this.items().length || PAGE_SIZE);
    const offset = book ? Math.max(0, this.page() - 1) : this.start + previous.length;
    this.io.read(
      this.memoriesDomain.list({ ...q, limit: size + 1, offset }),
      (result) => {
        const rows = result.items.slice(0, size);
        const combined = [
          ...new Map([...previous, ...rows].map((x) => [x.id, x] as const)).values(),
        ];
        if (combined.length > 96) this.start += combined.length - 96;
        this.items.set(combined.slice(-96));
        if (!book && (more || this.start || this.route.snapshot.queryParamMap.has('offset'))) {
          const url = this.router.serializeUrl(
            this.router.createUrlTree([], {
              relativeTo: this.route,
              queryParamsHandling: 'merge',
              queryParams: { offset: this.start, count: this.items().length },
            }),
          );
          history.replaceState(history.state, '', url);
        }
        this.displayedPage.set(this.page());
        this.turning = false;
        this.hasMore.set(result.items.length > size);
        this.loading.set(false);
        this.refreshing.set(false);
        this.loadingMore.set(false);
        this.hydratePreviews(book ? result.items : rows);
        if (this.scroll) {
          const pos = this.scroll;
          this.scroll = 0;
          requestAnimationFrame(() => window.scrollTo(0, pos));
        }
      },
      'main',
      () => {
        this.turning = false;
        this.loading.set(false);
        this.loadingMore.set(false);
        this.refreshing.set(false);
        this.items.set([]);
        this.unauthorized.set(this.io.error() === 'errors.session');
        this.loadError.set(true);
      },
    );
  }
  protected categoryArtworkOf(cat: CategoryModel): string | null {
    if (cat.image) {
      const url = this.previewUrls()[cat.image];
      if (url) return localPreview(url);
    }
    if (cat.representative && cat.representative.startsWith('data:image/png;base64,')) {
      const resolved = this.categoriesDomain.resolveInlineArtwork(cat.representative);
      if (resolved) return localPreview(resolved);
    }
    return null;
  }

  private categoryImages() {
    for (const c of this.visibleCategories().slice(0, 50)) {
      const id = c.image;
      if (id && !this.previewUrls()[id])
        this.io.read(
          this.media.acquirePreview(id, 'small'),
          (url) => this.previewUrls.update((prev) => ({ ...prev, [id]: url })),
          id,
        );
    }
  }
  private loadCategories(): void {
    const sub = this.categoriesDomain.list().subscribe({
      next: (rows) => {
        this.categories.set(rows);
        if (this.viewMode() === 'category') this.categoryImages();
      },
      error: () => {
        /* category filter gracefully stays optional */
      },
    });
    this.track(sub);
  }

  private hydratePreviews(rows: readonly MemoryCardModel[]): void {
    const keep = new Set([...this.items(), ...rows].map((x) => x.primary));
    if (this.viewMode() === 'category')
      for (const c of this.visibleCategories()) if (c.image) keep.add(c.image);
    this.previewUrls.update((prev) =>
      Object.fromEntries(Object.entries(prev).filter(([id]) => keep.has(id))),
    );
    const existing = this.previewUrls();
    for (const row of rows) {
      if (!row.primary || existing[row.primary]) continue;
      const assetId = row.primary;
      const sub = this.media.acquirePreview(assetId, 'small').subscribe({
        next: (url) => {
          if (this.items().some((x) => x.primary === assetId) || this.viewMode() === 'book')
            this.previewUrls.update((cur) => ({ ...cur, [assetId]: url }));
        },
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
