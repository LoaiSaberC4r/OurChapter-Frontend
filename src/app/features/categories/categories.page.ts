import { LiveResource } from '@core/realtime/live-resource';
import { effect as observe, untracked as outside } from '@angular/core';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnDestroy,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  LucideArrowDown,
  LucideArrowUp,
  LucideEye,
  LucideEyeOff,
  LucideGripVertical,
  LucideImage,
  LucidePencil,
  LucidePlus,
  LucideRefreshCw,
  LucideRotateCcw,
  LucideTrash2,
} from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { fallbackErrorKey, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import {
  CategoriesDomain,
  categoryNumeric,
  reorderList,
  type CategoryModel,
} from '@domains/categories/index';
import { MediaDomain } from '@domains/media/index';
import type { Option } from '@shared/forms/fields';
import { Button } from '@shared/ui/buttons';
import { localPreview } from '@shared/ui/cards';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';
import { Segments } from '@shared/ui/selection';
import { CategoryDeleteDialogComponent } from './category-delete-dialog.component';
import {
  CategoryFormDialogComponent,
  type CategorySavedEvent,
} from './category-form-dialog.component';
import { CategoryIconComponent } from './category-icon.component';
import { CategoryRecoveryPanelComponent } from './category-recovery-panel.component';

type VisibilityFilter = 'all' | 'visible' | 'hidden';
const SKELETON_SLOTS = [0, 1, 2, 3, 4, 5] as const;

@Component({
  selector: 'oc-categories-page',
  imports: [
    RouterLink,
    TranslatePipe,
    LucidePlus,
    LucideRefreshCw,
    LucidePencil,
    LucideEye,
    LucideEyeOff,
    LucideRotateCcw,
    LucideTrash2,
    LucideArrowUp,
    LucideArrowDown,
    LucideGripVertical,
    LucideImage,
    Button,
    NoticeView,
    StateView,
    Segments,
    Modal,
    CategoryIconComponent,
    CategoryFormDialogComponent,
    CategoryDeleteDialogComponent,
    CategoryRecoveryPanelComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="categories-page oc-stack" data-testid="categories-page">
      <header class="page-header oc-row oc-between">
        <div class="oc-stack heading-group">
          <h1>{{ 'categories.pageTitle' | t }}</h1>
          <p class="lead">{{ 'categories.pageSubtitle' | t }}</p>
        </div>

        <div class="oc-row header-actions">
          <button
            ocButton
            data-testid="category-create-btn"
            [blocked]="loading()"
            (click)="openCreate()"
          >
            <svg lucidePlus [size]="16" aria-hidden="true"></svg>
            {{ 'categories.createAction' | t }}
          </button>
          <button
            ocButton
            variant="ghost"
            data-testid="categories-refresh"
            [loading]="refreshing()"
            (click)="refresh()"
          >
            <svg lucideRefreshCw [size]="16" aria-hidden="true"></svg>
            {{ (refreshing() ? 'categories.refreshing' : 'categories.refreshAction') | t }}
          </button>
        </div>
      </header>

      <oc-segments
        id="categories-view"
        [label]="'categories.viewTabsLabel' | t"
        [options]="viewOptions()"
        [tabs]="true"
        [value]="activeTab()"
        (valueChange)="switchTab($event)"
      />

      @if (feedbackMessage()) {
        <oc-notice
          [tone]="feedbackTone()"
          [dismissLabel]="'common.close' | t"
          (dismiss)="feedbackMessage.set('')"
          data-testid="categories-feedback"
        >
          {{ feedbackMessage() }}
        </oc-notice>
      }

      @if (activeTab() === 'active') {
        <div
          class="oc-row filter-bar"
          role="group"
          [attr.aria-label]="'categories.filterLabel' | t"
        >
          <button
            type="button"
            class="oc-chip"
            data-testid="categories-filter-all"
            [attr.aria-pressed]="visibilityFilter() === 'all'"
            (click)="visibilityFilter.set('all')"
          >
            {{ 'categories.filterAll' | t: { count: categories().length } }}
          </button>
          <button
            type="button"
            class="oc-chip"
            data-testid="categories-filter-visible"
            [attr.aria-pressed]="visibilityFilter() === 'visible'"
            (click)="visibilityFilter.set('visible')"
          >
            {{ 'categories.filterVisible' | t: { count: visibleCount() } }}
          </button>
          <button
            type="button"
            class="oc-chip"
            data-testid="categories-filter-hidden"
            [attr.aria-pressed]="visibilityFilter() === 'hidden'"
            (click)="visibilityFilter.set('hidden')"
          >
            {{ 'categories.filterHidden' | t: { count: hiddenCount() } }}
          </button>
          @if (reordering()) {
            <span class="oc-metadata" role="status">{{ 'categories.reorderingStatus' | t }}</span>
          }
        </div>

        @if (loading()) {
          <div class="skeleton-grid" aria-busy="true" data-testid="categories-loading">
            <span class="oc-sr" role="status">{{ 'categories.loadingList' | t }}</span>
            @for (slot of skeletonSlots; track slot) {
              <div class="skeleton-card" aria-hidden="true">
                <div class="skeleton-cover"></div>
                <div class="skeleton-line"></div>
                <div class="skeleton-line short"></div>
              </div>
            }
          </div>
        } @else if (unauthorized()) {
          <oc-state
            state="unavailable"
            [label]="'categories.unauthorizedError' | t"
            data-testid="categories-unauthorized"
          />
        } @else if (loadError()) {
          <oc-state
            state="error"
            [label]="'categories.loadError' | t"
            [actionLabel]="'common.retry' | t"
            (action)="loadCategories()"
            data-testid="categories-error"
          />
        } @else if (!categories().length) {
          <div class="oc-panel empty-state oc-stack" data-testid="categories-empty">
            <h2>{{ 'categories.emptyTitle' | t }}</h2>
            <p class="oc-metadata">{{ 'categories.emptyBody' | t }}</p>
            <div class="oc-row">
              <button ocButton (click)="openCreate()">
                <svg lucidePlus [size]="16" aria-hidden="true"></svg>
                {{ 'categories.createAction' | t }}
              </button>
            </div>
          </div>
        } @else if (!filteredCategories().length) {
          <div class="oc-panel empty-state oc-stack" data-testid="categories-filter-empty">
            <h2>{{ 'categories.emptyFilterTitle' | t }}</h2>
            <p class="oc-metadata">{{ 'categories.emptyFilterBody' | t }}</p>
            <div class="oc-row">
              <button ocButton variant="secondary" (click)="visibilityFilter.set('all')">
                {{ 'categories.filterAll' | t: { count: categories().length } }}
              </button>
            </div>
          </div>
        } @else {
          <div class="categories-grid" data-testid="categories-grid">
            @for (cat of filteredCategories(); track cat.id; let idx = $index) {
              <article
                class="category-card oc-panel oc-stack"
                [class.hidden-cat]="cat.hidden"
                [class.drag-over]="dragOverId() === cat.id"
                [style.border-block-start-color]="cat.color || null"
                [attr.draggable]="canReorder()"
                [attr.data-testid]="'category-card-' + cat.id"
                [attr.data-position]="cat.position"
                (dragstart)="onDragStart($event, idx)"
                (dragover)="onDragOver($event, cat.id)"
                (dragleave)="onDragLeave(cat.id)"
                (drop)="onDrop($event, idx)"
                (dragend)="onDragEnd()"
              >
                <div class="cover-wrap">
                  @if (previewFor(cat); as src) {
                    <img
                      [src]="src"
                      [alt]="'categories.formImageAlt' | t: { name: cat.name }"
                      loading="lazy"
                    />
                  } @else {
                    <svg lucideImage [size]="32" aria-hidden="true"></svg>
                  }
                  <span
                    class="icon-pill"
                    [style.background]="cat.color || null"
                    [class.colored]="!!cat.color"
                    aria-hidden="true"
                  >
                    <oc-category-icon [icon]="cat.icon" [size]="18" />
                  </span>
                </div>

                <div class="card-body oc-stack">
                  <div class="oc-row oc-between card-title-row">
                    <h2 class="card-title">
                      <bdi>{{ cat.name }}</bdi>
                    </h2>
                    @if (canReorder()) {
                      <div class="oc-row order-controls">
                        <span
                          class="drag-handle"
                          [attr.title]="'categories.dragHandleLabel' | t: { name: cat.name }"
                          aria-hidden="true"
                        >
                          <svg lucideGripVertical [size]="16"></svg>
                        </span>
                        <button
                          ocButton
                          variant="ghost"
                          [attr.data-testid]="'category-move-up-' + cat.id"
                          [iconLabel]="'categories.moveUpLabel' | t: { name: cat.name }"
                          [blocked]="idx === 0 || reordering() || !!busyId()"
                          (click)="moveCategory(idx, idx - 1)"
                        >
                          <svg lucideArrowUp [size]="16" aria-hidden="true"></svg>
                        </button>
                        <button
                          ocButton
                          variant="ghost"
                          [attr.data-testid]="'category-move-down-' + cat.id"
                          [iconLabel]="'categories.moveDownLabel' | t: { name: cat.name }"
                          [blocked]="
                            idx === filteredCategories().length - 1 || reordering() || !!busyId()
                          "
                          (click)="moveCategory(idx, idx + 1)"
                        >
                          <svg lucideArrowDown [size]="16" aria-hidden="true"></svg>
                        </button>
                      </div>
                    }
                  </div>

                  <div class="oc-row badges-row">
                    <span class="pill" data-testid="category-memory-count">
                      {{ 'categories.memoryCount' | t: { count: memoryCountOf(cat) } }}
                    </span>
                    <span class="pill">
                      {{
                        (cat.isDefault ? 'categories.badgeDefault' : 'categories.badgeCustom') | t
                      }}
                    </span>
                    @if (cat.hidden) {
                      <span class="pill pill-hidden" data-testid="category-hidden-badge">
                        {{ 'categories.badgeHidden' | t }}
                      </span>
                    }
                  </div>

                  @if (cat.description) {
                    <p class="card-desc">
                      <bdi>{{ cat.description }}</bdi>
                    </p>
                  }

                  <div class="card-actions oc-row">
                    @if (!cat.hidden) {
                      <a
                        class="oc-btn secondary"
                        [routerLink]="['/app/memories']"
                        [queryParams]="{ category: cat.id }"
                        [attr.data-testid]="'category-browse-' + cat.id"
                      >
                        {{ 'categories.browseMemories' | t }}
                      </a>
                    }
                    <button
                      ocButton
                      variant="secondary"
                      [attr.data-testid]="'category-edit-' + cat.id"
                      [blocked]="!!busyId() || reordering()"
                      (click)="openEdit(cat)"
                    >
                      <svg lucidePencil [size]="15" aria-hidden="true"></svg>
                      {{ 'categories.editAction' | t }}
                    </button>
                    <button
                      ocButton
                      variant="ghost"
                      [attr.data-testid]="'category-toggle-hidden-' + cat.id"
                      [loading]="busyId() === cat.id"
                      [blocked]="!!busyId() || reordering()"
                      (click)="toggleVisibility(cat)"
                    >
                      @if (cat.hidden) {
                        <svg lucideEye [size]="15" aria-hidden="true"></svg>
                        {{ 'categories.showAction' | t }}
                      } @else {
                        <svg lucideEyeOff [size]="15" aria-hidden="true"></svg>
                        {{ 'categories.hideAction' | t }}
                      }
                    </button>
                    @if (cat.isDefault) {
                      <button
                        ocButton
                        variant="ghost"
                        [attr.data-testid]="'category-reset-' + cat.id"
                        [blocked]="!!busyId() || reordering()"
                        (click)="promptReset(cat)"
                      >
                        <svg lucideRotateCcw [size]="15" aria-hidden="true"></svg>
                        {{ 'categories.resetAction' | t }}
                      </button>
                    }
                    <button
                      ocButton
                      variant="danger"
                      [attr.data-testid]="'category-delete-' + cat.id"
                      [blocked]="!!busyId() || reordering()"
                      (click)="openDelete(cat)"
                    >
                      <svg lucideTrash2 [size]="15" aria-hidden="true"></svg>
                      {{ 'categories.deleteAction' | t }}
                    </button>
                  </div>
                </div>
              </article>
            }
          </div>
        }
      } @else {
        <oc-category-recovery-panel (restored)="onRestored()" />
      }
    </div>

    <oc-category-form-dialog #formDialog (saved)="onSaved($event)" />
    <oc-category-delete-dialog #deleteDialog (deleted)="onDeleted()" />

    <oc-modal
      #resetModal
      [heading]="'categories.resetConfirmTitle' | t"
      [closeLabel]="'common.close' | t"
      [cancelLabel]="'common.cancel' | t"
      [confirmLabel]="'categories.resetConfirmAction' | t"
      (confirmed)="confirmReset()"
      (closed)="resetTarget.set(null)"
    >
      @if (resetTarget(); as cat) {
        <p>{{ 'categories.resetConfirmBody' | t: { name: cat.name } }}</p>
      }
    </oc-modal>
  `,
  styles: `
    .categories-page {
      gap: var(--s4);
    }
    .heading-group {
      gap: var(--s1);
    }
    .lead {
      color: var(--muted);
    }
    .filter-bar {
      gap: var(--s2);
    }
    .skeleton-grid,
    .categories-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr));
      gap: var(--s4);
    }
    .skeleton-card {
      padding: var(--s4);
      border-radius: var(--r16);
      border: 1px solid var(--border);
      background: var(--surface);
      display: grid;
      gap: var(--s3);
    }
    .skeleton-cover {
      aspect-ratio: 5 / 3;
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
    .category-card {
      padding: 0;
      overflow: hidden;
      border-block-start-width: 0.3rem;
      gap: 0;
      transition:
        box-shadow var(--motion),
        border-color var(--motion);
    }
    .category-card.hidden-cat {
      opacity: 0.88;
    }
    .category-card.drag-over {
      outline: 2px dashed var(--primary);
      outline-offset: 2px;
    }
    .cover-wrap {
      position: relative;
      aspect-ratio: 5 / 3;
      background: var(--surface-alt);
      color: var(--primary);
      display: grid;
      place-items: center;
      overflow: hidden;
    }
    .cover-wrap img {
      inline-size: 100%;
      block-size: 100%;
      object-fit: cover;
    }
    .icon-pill {
      position: absolute;
      inset-block-end: var(--s2);
      inset-inline-start: var(--s2);
      inline-size: 2.25rem;
      block-size: 2.25rem;
      border-radius: 50%;
      background: var(--surface);
      color: var(--primary);
      border: 1px solid var(--border);
      display: grid;
      place-items: center;
      box-shadow: 0 2px 8px rgb(0 0 0 / 12%);
    }
    .icon-pill.colored {
      color: var(--on-primary);
      border-color: transparent;
    }
    .card-body {
      padding: var(--s4);
      gap: var(--s3);
    }
    .card-title-row {
      align-items: flex-start;
    }
    .card-title {
      font-size: 1.15rem;
      margin: 0;
    }
    .order-controls {
      gap: var(--s1);
    }
    .drag-handle {
      display: inline-flex;
      color: var(--muted);
      cursor: grab;
      padding-inline: var(--s1);
    }
    .badges-row {
      gap: var(--s2);
    }
    .pill {
      display: inline-flex;
      align-items: center;
      padding: 0.15rem 0.65rem;
      border-radius: 2rem;
      font-size: 0.8125rem;
      font-weight: 600;
      background: var(--surface);
      border: 1px solid var(--border);
      color: var(--text);
    }
    .pill-hidden {
      border-color: var(--warning);
      color: var(--warning);
    }
    .card-desc {
      margin: 0;
      color: var(--muted);
      font-size: 0.9375rem;
      white-space: pre-wrap;
    }
    .card-actions {
      gap: var(--s2);
      padding-block-start: var(--s2);
      border-block-start: 1px solid var(--border);
    }
    .empty-state {
      gap: var(--s3);
      align-items: flex-start;
    }
  `,
})
export class CategoriesPage implements OnInit, OnDestroy {
  private readonly categoriesDomain = inject(CategoriesDomain);
  private readonly media = inject(MediaDomain);
  private readonly lifecycle = inject(Lifecycle);
  private readonly i18n = inject(I18n);

  private readonly formDialog = viewChild.required<CategoryFormDialogComponent>('formDialog');
  private readonly deleteDialog = viewChild.required<CategoryDeleteDialogComponent>('deleteDialog');
  private readonly resetModal = viewChild.required<Modal>('resetModal');

  protected readonly skeletonSlots = SKELETON_SLOTS;
  protected readonly activeTab = signal<'active' | 'deleted'>('active');
  protected readonly visibilityFilter = signal<VisibilityFilter>('all');
  protected readonly categories = signal<readonly CategoryModel[]>([]);
  protected readonly loading = signal(true);
  protected readonly refreshing = signal(false);
  protected readonly loadError = signal(false);
  protected readonly unauthorized = signal(false);
  protected readonly busyId = signal('');
  protected readonly reordering = signal(false);
  protected readonly feedbackMessage = signal('');
  protected readonly feedbackTone = signal<'success' | 'danger' | 'info' | 'warning'>('info');
  protected readonly resetTarget = signal<CategoryModel | null>(null);

  protected readonly dragSourceIndex = signal<number | null>(null);
  protected readonly dragOverId = signal<string | null>(null);

  private readonly mediaPreviews = signal<Readonly<Record<string, string>>>({});
  private readonly defaultImageUrl = signal('');
  private readonly subs = new Set<Subscription>();
  private readonly unregisterLifecycle: () => void;

  protected readonly viewOptions = computed<readonly Option[]>(() => [
    { value: 'active', label: this.i18n.t('categories.viewActive') },
    { value: 'deleted', label: this.i18n.t('categories.viewDeleted') },
  ]);

  protected readonly visibleCount = computed(
    () => this.categories().filter((c) => !c.hidden).length,
  );
  protected readonly hiddenCount = computed(() => this.categories().filter((c) => c.hidden).length);

  protected readonly filteredCategories = computed(() => {
    const filter = this.visibilityFilter();
    const all = this.categories();
    if (filter === 'visible') return all.filter((c) => !c.hidden);
    if (filter === 'hidden') return all.filter((c) => c.hidden);
    return all;
  });

  protected readonly canReorder = computed(
    () => this.visibilityFilter() === 'all' && this.categories().length > 1,
  );

  constructor() {
    this.unregisterLifecycle = this.lifecycle.register(() => {
      this.cancelSubs();
      this.categories.set([]);
      this.mediaPreviews.set({});
      this.defaultImageUrl.set('');
    });
  }

  private readonly live = inject(LiveResource);
  private readonly updates = observe(() => {
    if (this.live.revision()) outside(() => this.loadCategories(true));
  });
  ngOnInit(): void {
    this.loadDefaultArtwork();
    this.loadCategories();
  }

  protected switchTab(tab: string): void {
    this.activeTab.set(tab === 'deleted' ? 'deleted' : 'active');
  }

  protected refresh(): void {
    if (this.refreshing()) return;
    this.refreshing.set(true);
    this.loadCategories(true);
  }

  protected loadCategories(isRefresh = false): void {
    if (!isRefresh) this.loading.set(true);
    this.loadError.set(false);
    this.unauthorized.set(false);
    const sub = this.categoriesDomain.list().subscribe({
      next: (rows) => {
        this.categories.set(rows);
        this.loading.set(false);
        this.refreshing.set(false);
        this.hydratePreviews(rows);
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
    this.track(sub);
  }

  protected memoryCountOf(cat: CategoryModel): number {
    return categoryNumeric(cat.memoryCount);
  }

  protected previewFor(cat: CategoryModel): string | null {
    if (cat.image) {
      const url = this.mediaPreviews()[cat.image];
      if (url) return localPreview(url);
    }
    if (cat.representative && cat.representative.startsWith('data:image/png;base64,')) {
      const url = this.categoriesDomain.resolveInlineArtwork(cat.representative);
      if (url) return localPreview(url);
    }
    const fallback = this.defaultImageUrl();
    return fallback ? localPreview(fallback) : null;
  }

  protected openCreate(): void {
    const nextPos = this.categories().reduce(
      (max, c) => Math.max(max, categoryNumeric(c.position) + 1),
      0,
    );
    this.formDialog().openCreate(this.categories(), nextPos);
  }

  protected openEdit(cat: CategoryModel): void {
    this.formDialog().openEdit(cat, this.categories());
  }

  protected onSaved(event: CategorySavedEvent): void {
    this.feedbackTone.set('success');
    this.feedbackMessage.set(
      this.i18n.t(event.isNew ? 'categories.createdBanner' : 'categories.updatedBanner'),
    );
    this.loadCategories(true);
  }

  protected toggleVisibility(cat: CategoryModel): void {
    if (this.busyId() || this.reordering()) return;
    this.busyId.set(cat.id);
    this.feedbackMessage.set('');
    const nextHidden = !cat.hidden;
    const sub = this.categoriesDomain
      .update(cat.id, {
        name: cat.name,
        image: cat.image ?? null,
        position: categoryNumeric(cat.position),
        hidden: nextHidden,
        version: categoryNumeric(cat.version),
        icon: cat.icon ?? null,
        color: cat.color ?? null,
        description: cat.description ?? null,
      })
      .subscribe({
        next: () => {
          this.busyId.set('');
          this.feedbackTone.set('success');
          this.feedbackMessage.set(
            this.i18n.t(nextHidden ? 'categories.hiddenBanner' : 'categories.shownBanner'),
          );
          this.loadCategories(true);
        },
        error: (err: unknown) => {
          this.busyId.set('');
          const mapped = mapApiError(err);
          this.feedbackTone.set(mapped.status === 409 ? 'warning' : 'danger');
          this.feedbackMessage.set(mapped.title || this.i18n.t(fallbackErrorKey(mapped)));
          if (mapped.status === 409) this.loadCategories(true);
        },
      });
    this.track(sub);
  }

  protected promptReset(cat: CategoryModel): void {
    this.resetTarget.set(cat);
    this.resetModal().open();
  }

  protected confirmReset(): void {
    const cat = this.resetTarget();
    if (!cat || this.busyId()) return;
    this.busyId.set(cat.id);
    this.feedbackMessage.set('');
    const sub = this.categoriesDomain.reset(cat.id, categoryNumeric(cat.version)).subscribe({
      next: () => {
        this.busyId.set('');
        this.feedbackTone.set('success');
        this.feedbackMessage.set(this.i18n.t('categories.resetBanner'));
        this.loadCategories(true);
      },
      error: (err: unknown) => {
        this.busyId.set('');
        const mapped = mapApiError(err);
        this.feedbackTone.set('danger');
        if (mapped.code === 'category.duplicate') {
          this.feedbackMessage.set(this.i18n.t('categories.resetDuplicateError'));
        } else {
          this.feedbackMessage.set(mapped.title || this.i18n.t(fallbackErrorKey(mapped)));
          if (mapped.status === 409) this.loadCategories(true);
        }
      },
    });
    this.track(sub);
  }

  protected openDelete(cat: CategoryModel): void {
    this.deleteDialog().open(cat, this.categories());
  }

  protected onDeleted(): void {
    this.feedbackTone.set('success');
    this.feedbackMessage.set(this.i18n.t('categories.deleteSuccessBanner'));
    this.loadCategories(true);
  }

  protected onRestored(): void {
    this.loadCategories(true);
  }

  protected moveCategory(fromIndex: number, toIndex: number): void {
    if (!this.canReorder() || this.reordering() || this.busyId()) return;
    const current = this.categories();
    if (toIndex < 0 || toIndex >= current.length || fromIndex === toIndex) return;
    const reordered = reorderList(current, fromIndex, toIndex);
    this.persistOrder(reordered);
  }

  protected onDragStart(event: DragEvent, index: number): void {
    if (!this.canReorder()) return;
    this.dragSourceIndex.set(index);
    event.dataTransfer?.setData('text/plain', String(index));
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
    }
  }

  protected onDragOver(event: DragEvent, targetId: string): void {
    if (this.dragSourceIndex() === null || !this.canReorder()) return;
    event.preventDefault();
    this.dragOverId.set(targetId);
  }

  protected onDragLeave(targetId: string): void {
    if (this.dragOverId() === targetId) {
      this.dragOverId.set(null);
    }
  }

  protected onDrop(event: DragEvent, targetIndex: number): void {
    event.preventDefault();
    const source = this.dragSourceIndex();
    this.dragSourceIndex.set(null);
    this.dragOverId.set(null);
    if (source === null || source === targetIndex) return;
    this.moveCategory(source, targetIndex);
  }

  protected onDragEnd(): void {
    this.dragSourceIndex.set(null);
    this.dragOverId.set(null);
  }

  private persistOrder(nextOrder: readonly CategoryModel[]): void {
    this.reordering.set(true);
    this.feedbackMessage.set('');
    const items = nextOrder.map((c) => ({
      id: c.id,
      version: categoryNumeric(c.version),
    }));
    const sub = this.categoriesDomain.reorder(items).subscribe({
      next: (updated) => {
        this.categories.set(updated);
        this.reordering.set(false);
        this.feedbackTone.set('success');
        this.feedbackMessage.set(this.i18n.t('categories.reorderedBanner'));
        this.hydratePreviews(updated);
      },
      error: (err: unknown) => {
        this.reordering.set(false);
        const mapped = mapApiError(err);
        if (mapped.status === 409) {
          this.feedbackTone.set('warning');
          this.feedbackMessage.set(this.i18n.t('categories.reorderConflict'));
          this.loadCategories(true);
        } else {
          this.feedbackTone.set('danger');
          this.feedbackMessage.set(this.i18n.t('categories.reorderError'));
        }
      },
    });
    this.track(sub);
  }

  private loadDefaultArtwork(): void {
    const sub = this.categoriesDomain.loadDefaultImage().subscribe({
      next: (url) => this.defaultImageUrl.set(url),
      error: () => {
        /* card falls back to neutral Lucide icon */
      },
    });
    this.track(sub);
  }

  private hydratePreviews(rows: readonly CategoryModel[]): void {
    const existing = this.mediaPreviews();
    for (const row of rows) {
      if (!row.image || existing[row.image]) continue;
      const imageId = row.image;
      const sub = this.media.acquirePreview(imageId, 'small').subscribe({
        next: (url) => this.mediaPreviews.update((cur) => ({ ...cur, [imageId]: url })),
        error: () => {
          /* fallback to default artwork */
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
