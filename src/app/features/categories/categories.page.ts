import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect as observe,
  inject,
  OnDestroy,
  OnInit,
  signal,
  untracked as outside,
  viewChild,
} from '@angular/core';
import { LucidePlus, LucideRefreshCw } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { fallbackErrorKey, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { LiveResource } from '@core/realtime/live-resource';
import {
  CategoriesDomain,
  categoryNumeric,
  reorderList,
  type CategoryModel,
} from '@domains/categories/index';
import { MediaDomain } from '@domains/media/index';
import type { Option } from '@shared/forms/fields';
import { ScrollAwaken } from '@shared/motion/scroll-awaken';
import { LivingText } from '@shared/typography/living-text';
import { Button } from '@shared/ui/buttons';
import { localPreview } from '@shared/ui/cards';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';
import { Segments } from '@shared/ui/selection';
import { ArchiveEmblem } from './archive-emblem';
import { CategoryDeleteDialogComponent } from './category-delete-dialog.component';
import { CategoryFolioCard } from './category-folio-card';
import {
  CategoryFormDialogComponent,
  type CategorySavedEvent,
} from './category-form-dialog.component';
import { CategoryRecoveryPanelComponent } from './category-recovery-panel.component';

type VisibilityFilter = 'all' | 'visible' | 'hidden';
const SKELETON_SLOTS = [0, 1, 2, 3, 4, 5] as const;

@Component({
  selector: 'oc-categories-page',
  imports: [
    TranslatePipe,
    LucidePlus,
    LucideRefreshCw,
    Button,
    NoticeView,
    StateView,
    Segments,
    Modal,
    ScrollAwaken,
    LivingText,
    ArchiveEmblem,
    CategoryFolioCard,
    CategoryFormDialogComponent,
    CategoryDeleteDialogComponent,
    CategoryRecoveryPanelComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './categories.page.scss',
  template: `
    <div class="categories-page" data-testid="categories-page">
      <header class="archive-header" ocScrollAwaken>
        <div class="header-identity">
          <oc-archive-emblem kind="archive" [active]="refreshing()" />
          <div class="heading-group">
            <oc-living-text
              class="whisper-line"
              [text]="'categories.archiveWhisper' | t"
              variant="handwritten"
              reveal="ink"
              [durationMs]="1600"
            />
            <oc-living-text
              tag="h1"
              class="page-title-living"
              [text]="'categories.pageTitle' | t"
              variant="display"
              reveal="curtain"
              [delayMs]="180"
              [durationMs]="1350"
            />
            <oc-living-text
              class="lead-living"
              [text]="'categories.pageSubtitle' | t"
              variant="body"
              reveal="rise"
              [delayMs]="340"
              [durationMs]="1200"
            />
          </div>
        </div>

        <div class="header-actions">
          <button
            ocButton
            class="cta-create"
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
            class="glass-btn"
            data-testid="categories-refresh"
            [loading]="refreshing()"
            (click)="refresh()"
          >
            <svg lucideRefreshCw [size]="16" aria-hidden="true"></svg>
            {{ (refreshing() ? 'categories.refreshing' : 'categories.refreshAction') | t }}
          </button>
        </div>
      </header>

      <div class="tabs-rail">
        <oc-segments
          id="categories-view"
          [label]="'categories.viewTabsLabel' | t"
          [options]="viewOptions()"
          [tabs]="true"
          [value]="activeTab()"
          (valueChange)="switchTab($event)"
        />
      </div>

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
        <section class="archive-toolbar" ocScrollAwaken>
          <div class="toolbar-lead">
            <oc-archive-emblem kind="order" [active]="reordering()" />
            <h2 class="toolbar-heading">
              <oc-living-text
                tag="span"
                variant="inherit"
                [text]="'categories.filterHeading' | t"
                reveal="curtain"
                [durationMs]="1250"
              />
            </h2>
          </div>

          <div class="filter-bar" role="group" [attr.aria-label]="'categories.filterLabel' | t">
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
              <span class="reordering-pill" role="status">{{
                'categories.reorderingStatus' | t
              }}</span>
            }
          </div>
        </section>

        <section class="oc-stack" ocScrollAwaken>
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
            <div class="empty-state" data-testid="categories-empty">
              <oc-archive-emblem kind="folio" />
              <h2>
                <oc-living-text
                  tag="span"
                  variant="inherit"
                  [text]="'categories.emptyTitle' | t"
                  reveal="curtain"
                />
              </h2>
              <p>{{ 'categories.emptyBody' | t }}</p>
              <div class="oc-row">
                <button ocButton class="cta-create" (click)="openCreate()">
                  <svg lucidePlus [size]="16" aria-hidden="true"></svg>
                  {{ 'categories.createAction' | t }}
                </button>
              </div>
            </div>
          } @else if (!filteredCategories().length) {
            <div class="empty-state" data-testid="categories-filter-empty">
              <oc-archive-emblem kind="folio" />
              <h2>
                <oc-living-text
                  tag="span"
                  variant="inherit"
                  [text]="'categories.emptyFilterTitle' | t"
                  reveal="curtain"
                />
              </h2>
              <p>{{ 'categories.emptyFilterBody' | t }}</p>
              <div class="oc-row">
                <button
                  ocButton
                  variant="secondary"
                  class="glass-btn"
                  (click)="visibilityFilter.set('all')"
                >
                  {{ 'categories.filterAll' | t: { count: categories().length } }}
                </button>
              </div>
            </div>
          } @else {
            <div class="categories-grid" data-testid="categories-grid">
              @for (cat of filteredCategories(); track cat.id; let idx = $index) {
                <oc-category-folio-card
                  [category]="cat"
                  [preview]="previewFor(cat)"
                  [canReorder]="canReorder()"
                  [isFirst]="idx === 0"
                  [isLast]="idx === filteredCategories().length - 1"
                  [reordering]="reordering()"
                  [busy]="!!busyId()"
                  [toggling]="busyId() === cat.id"
                  [dragOver]="dragOverId() === cat.id"
                  (moveUp)="moveCategory(idx, idx - 1)"
                  (moveDown)="moveCategory(idx, idx + 1)"
                  (edit)="openEdit(cat)"
                  (toggleVisibility)="toggleVisibility(cat)"
                  (resetDefault)="promptReset(cat)"
                  (remove)="openDelete(cat)"
                  (dragStart)="onDragStart($event, idx)"
                  (dragOverEvent)="onDragOver($event, cat.id)"
                  (dragLeave)="onDragLeave(cat.id)"
                  (dropped)="onDrop($event, idx)"
                  (dragEnd)="onDragEnd()"
                />
              }
            </div>
          }
        </section>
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
