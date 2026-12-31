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
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import {
  LucideImage,
  LucidePencil,
  LucidePlus,
  LucideRefreshCw,
  LucideUpload,
} from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { applyFieldErrors, fallbackErrorKey, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe, type MessageKey } from '@core/i18n/i18n';
import type { PrivateUrl } from '@core/media-transport/protected-media';
import {
  AdminCatalogDomain,
  adminNumeric,
  HEX_COLOR_RE,
  parseCategoryDefinition,
  serializeCategoryDefinition,
  type CatalogViewModel,
} from '@domains/admin/index';
import { CATEGORY_ICON_KEYS } from '@domains/categories/index';
import { CategoryIconComponent } from '@features/categories/index';
import { Choice, Field } from '@shared/forms/fields';
import { Button } from '@shared/ui/buttons';
import { localPreview } from '@shared/ui/cards';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';
import {
  MAX_CATALOG_DEFINITION_CHARS,
  validateStaticPngBytes,
  type ArtworkValidationErrorCode,
} from '@shared/utils/catalog-artwork';
import { hexColorValidator, trimmedTextValidator } from '@shared/utils/validators';

const ARTWORK_ERROR_KEYS: Readonly<Record<ArtworkValidationErrorCode, MessageKey>> = {
  'not-png': 'admin-catalog.artworkErrorNotPng',
  corrupt: 'admin-catalog.artworkErrorCorrupt',
  dimensions: 'admin-catalog.artworkErrorDimensions',
  'unsupported-encoding': 'admin-catalog.artworkErrorEncoding',
  'disallowed-chunks': 'admin-catalog.artworkErrorChunks',
  'too-large': 'admin-catalog.artworkErrorTooLarge',
};

@Component({
  selector: 'oc-admin-categories-page',
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    LucideRefreshCw,
    LucidePlus,
    LucidePencil,
    LucideImage,
    LucideUpload,
    Button,
    Field,
    Choice,
    NoticeView,
    StateView,
    Modal,
    CategoryIconComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="oc-stack admin-page" data-testid="admin-categories-page">
      <header class="oc-row oc-between">
        <div class="oc-stack heading-group">
          <h1>{{ 'admin-catalog.categoriesTitle' | t }}</h1>
          <p class="lead">{{ 'admin-catalog.categoriesSubtitle' | t }}</p>
        </div>
        <div class="oc-row actions">
          <button ocButton data-testid="admin-category-create-btn" (click)="openCreate()">
            <svg lucidePlus [size]="16" aria-hidden="true"></svg>
            {{ 'admin-catalog.categoriesCreateAction' | t }}
          </button>
          <button
            ocButton
            variant="secondary"
            data-testid="admin-categories-refresh"
            [loading]="loading()"
            (click)="load()"
          >
            <svg lucideRefreshCw [size]="16" aria-hidden="true"></svg>
            {{ (loading() ? 'admin.refreshing' : 'admin.refresh') | t }}
          </button>
        </div>
      </header>

      <oc-notice tone="info">{{ 'admin-catalog.categoriesNewSpacesInfo' | t }}</oc-notice>

      @if (!loading() && !loadError() && publishedCount() === 0) {
        <oc-notice tone="danger" data-testid="admin-no-published-categories-warning">
          {{ 'admin-catalog.categoriesNonePublishedWarning' | t }}
        </oc-notice>
      }

      @if (feedbackMessage()) {
        <oc-notice
          [tone]="feedbackTone()"
          [dismissLabel]="'common.close' | t"
          (dismiss)="feedbackMessage.set('')"
          data-testid="admin-categories-feedback"
        >
          {{ feedbackMessage() }}
        </oc-notice>
      }

      <div class="oc-panel oc-row filters-bar">
        <input
          type="search"
          class="oc-input search-input"
          data-testid="admin-categories-search"
          [attr.aria-label]="'admin-catalog.searchLabel' | t"
          [placeholder]="'admin-catalog.searchPlaceholder' | t"
          [value]="searchQuery()"
          (input)="searchQuery.set(inputValue($event))"
        />
        <select
          class="oc-input status-select"
          data-testid="admin-categories-status"
          [attr.aria-label]="'admin-catalog.filterStatus' | t"
          [value]="statusFilter()"
          (change)="statusFilter.set(selectValue($event))"
        >
          <option value="all">{{ 'admin-catalog.filterStatusAll' | t }}</option>
          <option value="published">{{ 'admin-catalog.filterStatusPublished' | t }}</option>
          <option value="unpublished">{{ 'admin-catalog.filterStatusUnpublished' | t }}</option>
        </select>
      </div>

      @if (loading()) {
        <oc-state state="loading" [label]="'common.loading' | t" />
      } @else if (loadError()) {
        <oc-state
          state="error"
          [label]="'admin-catalog.loadError' | t"
          [actionLabel]="'common.retry' | t"
          (action)="load()"
        />
      } @else if (!filteredCategories().length) {
        <oc-state state="empty" [label]="'admin-catalog.emptyTitle' | t" />
      } @else {
        <div class="categories-grid" data-testid="admin-categories-grid">
          @for (item of filteredCategories(); track item.id) {
            @let parsed = parseCategory(item.definition);
            <article
              class="oc-panel cat-card oc-stack"
              [class.unpublished]="!item.published"
              [style.border-block-start-color]="parsed.color || null"
              [attr.data-testid]="'admin-category-card-' + item.id"
            >
              <div class="artwork-box">
                @if (artworkPreviewFor(parsed.artwork); as src) {
                  <img
                    [src]="src"
                    [alt]="'admin-catalog.categoriesArtworkAlt' | t: { name: displayName(item) }"
                    loading="lazy"
                  />
                } @else {
                  <svg lucideImage [size]="30" aria-hidden="true"></svg>
                }
                <span
                  class="icon-badge"
                  [style.background]="parsed.color || null"
                  [class.colored]="!!parsed.color"
                  aria-hidden="true"
                >
                  <oc-category-icon [icon]="parsed.icon" [size]="18" />
                </span>
              </div>

              <div class="cat-body oc-stack">
                <div class="oc-stack names">
                  <strong dir="rtl"
                    ><bdi>{{ item.arabic }}</bdi></strong
                  >
                  <span dir="ltr" class="oc-metadata"
                    ><bdi>{{ item.english }}</bdi></span
                  >
                </div>

                <div class="oc-row meta-pills">
                  <span
                    class="pill"
                    [class.ok]="item.published"
                    [class.muted]="!item.published"
                    [attr.data-testid]="'admin-category-published-' + item.id"
                  >
                    {{
                      (item.published
                        ? 'admin-catalog.publishedBadge'
                        : 'admin-catalog.unpublishedBadge'
                      ) | t
                    }}
                  </span>
                  <span class="pill">
                    {{ 'admin-catalog.fieldVersion' | t: { version: numericOf(item.version) } }}
                  </span>
                  @if (parsed.color) {
                    <span class="color-chip">
                      <span class="swatch-dot" [style.background]="parsed.color"></span>
                      <code dir="ltr">{{ parsed.color }}</code>
                    </span>
                  }
                </div>

                <div class="oc-row card-actions">
                  <button
                    ocButton
                    variant="secondary"
                    [attr.data-testid]="'admin-category-edit-' + item.id"
                    [blocked]="!!busyId()"
                    (click)="openEdit(item)"
                  >
                    <svg lucidePencil [size]="15" aria-hidden="true"></svg>
                    {{ 'admin-catalog.editItem' | t }}
                  </button>
                  <button
                    ocButton
                    [variant]="item.published ? 'ghost' : 'primary'"
                    [attr.data-testid]="'admin-category-toggle-' + item.id"
                    [loading]="busyId() === item.id"
                    [blocked]="!!busyId()"
                    (click)="promptTogglePublish(item)"
                  >
                    {{
                      (item.published
                        ? 'admin-catalog.unpublishAction'
                        : 'admin-catalog.publishAction'
                      ) | t
                    }}
                  </button>
                </div>
              </div>
            </article>
          }
        </div>
      }
    </div>

    <oc-modal
      #editorModal
      variant="viewer"
      [heading]="
        (editingItem()
          ? 'admin-catalog.categoriesEditTitle'
          : 'admin-catalog.categoriesCreateTitle'
        ) | t
      "
      [closeLabel]="'common.close' | t"
      (closed)="resetEditor()"
    >
      <form
        class="oc-stack editor-form"
        [formGroup]="form"
        (ngSubmit)="saveEditor()"
        novalidate
        data-testid="admin-category-editor-form"
      >
        @if (editorError()) {
          <oc-notice tone="danger" data-testid="admin-category-editor-error">
            {{ editorError() }}
          </oc-notice>
        }

        <div class="two-col">
          <oc-field
            id="admin-cat-en"
            testId="admin-cat-en"
            dir="ltr"
            [label]="'admin-catalog.fieldEnglish' | t"
            [control]="form.controls.english"
            [required]="true"
            [maxLength]="120"
            [error]="englishError()"
          />
          <oc-field
            id="admin-cat-ar"
            testId="admin-cat-ar"
            dir="rtl"
            [label]="'admin-catalog.fieldArabic' | t"
            [control]="form.controls.arabic"
            [required]="true"
            [maxLength]="120"
            [error]="arabicError()"
          />
        </div>

        <oc-field
          id="admin-cat-desc"
          testId="admin-cat-desc"
          type="textarea"
          [rows]="2"
          [label]="'admin-catalog.categoriesDescriptionLabel' | t"
          [control]="form.controls.description"
          [maxLength]="1000"
        />

        <div class="oc-row color-row">
          <oc-field
            id="admin-cat-color"
            testId="admin-cat-color"
            dir="ltr"
            [label]="'admin-catalog.categoriesColorLabel' | t"
            [control]="form.controls.color"
            [maxLength]="7"
            [error]="colorError()"
          />
          <input
            type="color"
            class="color-picker"
            [attr.aria-label]="'admin-catalog.categoriesColorLabel' | t"
            [value]="swatchColor()"
            (input)="onColorPick($event)"
          />
        </div>

        <fieldset class="icon-fieldset oc-stack">
          <legend class="oc-label">{{ 'admin-catalog.categoriesIconLabel' | t }}</legend>
          <div class="icon-grid">
            @if (preservedCustomIcon(); as custom) {
              <button
                type="button"
                class="icon-btn"
                [attr.aria-pressed]="selectedIcon() === custom"
                (click)="selectedIcon.set(custom)"
              >
                <oc-category-icon [icon]="custom" [size]="16" />
                <span>{{ 'categories.formIconPreserved' | t: { icon: custom } }}</span>
              </button>
            }
            @for (key of iconKeys; track key) {
              <button
                type="button"
                class="icon-btn"
                [attr.aria-pressed]="selectedIcon() === key"
                [attr.data-testid]="'admin-cat-icon-' + key"
                (click)="selectedIcon.set(key)"
              >
                <oc-category-icon [icon]="key" [size]="16" />
                <span
                  ><code dir="ltr">{{ key }}</code></span
                >
              </button>
            }
          </div>
        </fieldset>

        <section class="oc-panel oc-stack artwork-section">
          <h3>{{ 'admin-catalog.categoriesArtworkTitle' | t }}</h3>
          <small class="oc-metadata">{{ 'admin-catalog.categoriesArtworkHelp' | t }}</small>

          <div class="oc-row artwork-controls">
            <div class="artwork-preview">
              @if (editorPreviewUrl(); as src) {
                <img
                  [src]="src"
                  [alt]="
                    'admin-catalog.categoriesArtworkAlt'
                      | t: { name: form.controls.english.value || '—' }
                  "
                />
              } @else {
                <svg lucideImage [size]="28" aria-hidden="true"></svg>
              }
            </div>
            <div class="oc-stack">
              <label class="oc-btn secondary upload-label">
                <svg lucideUpload [size]="16" aria-hidden="true"></svg>
                {{ 'admin-catalog.categoriesArtworkUpload' | t }}
                <input
                  type="file"
                  accept="image/png"
                  class="oc-sr"
                  data-testid="admin-cat-artwork-input"
                  (change)="onArtworkFileSelected($event)"
                />
              </label>
              @if (editorArtworkDataUri()) {
                <button
                  ocButton
                  type="button"
                  variant="ghost"
                  data-testid="admin-cat-artwork-remove"
                  (click)="removeArtwork()"
                >
                  {{ 'admin-catalog.categoriesArtworkRemove' | t }}
                </button>
                <small class="oc-metadata">{{
                  'admin-catalog.categoriesArtworkPreserved' | t
                }}</small>
              }
            </div>
          </div>

          @if (artworkError()) {
            <oc-notice tone="danger" data-testid="admin-cat-artwork-error">
              {{ artworkError() }}
            </oc-notice>
          }

          @if (editorArtworkDataUri()) {
            <oc-choice
              kind="checkbox"
              testId="admin-cat-rights"
              [label]="'admin-catalog.categoriesRightsLabel' | t"
              [checked]="form.controls.rightsConfirmed"
            />
          }
        </section>

        <oc-choice
          kind="checkbox"
          testId="admin-cat-published"
          [label]="'admin-catalog.fieldPublished' | t"
          [checked]="form.controls.published"
        />

        <div class="oc-row oc-between editor-footer">
          <button
            ocButton
            type="button"
            variant="secondary"
            [blocked]="saving()"
            (click)="editorModal.close()"
          >
            {{ 'common.cancel' | t }}
          </button>
          <button
            ocButton
            kind="submit"
            data-testid="admin-category-save-btn"
            [loading]="saving()"
            [blocked]="saving()"
          >
            {{
              (saving()
                ? 'admin-catalog.savingAction'
                : editingItem()
                  ? 'admin-catalog.saveAction'
                  : 'admin-catalog.createAction'
              ) | t
            }}
          </button>
        </div>
      </form>
    </oc-modal>

    <oc-modal
      #unpublishModal
      [heading]="
        (isUnpublishingLastPublished()
          ? 'admin-catalog.categoriesLastUnpublishTitle'
          : 'admin-catalog.unpublishConfirmTitle'
        ) | t
      "
      [closeLabel]="'common.close' | t"
      [cancelLabel]="'common.cancel' | t"
      [confirmLabel]="'admin-catalog.unpublishAction' | t"
      [danger]="true"
      (confirmed)="confirmTogglePublish()"
      (closed)="toggleTarget.set(null)"
    >
      @if (toggleTarget(); as item) {
        <p data-testid="admin-unpublish-confirm-body">
          @if (isUnpublishingLastPublished()) {
            {{ 'admin-catalog.categoriesLastUnpublishBody' | t }}
          } @else {
            {{ 'admin-catalog.unpublishConfirmBody' | t: { name: displayName(item) } }}
          }
        </p>
      }
    </oc-modal>
  `,
  styles: `
    .admin-page {
      gap: var(--s4);
    }
    .heading-group,
    .names {
      gap: var(--s1);
    }
    .lead {
      color: var(--muted);
      margin: 0;
    }
    .actions,
    .filters-bar,
    .meta-pills,
    .card-actions {
      gap: var(--s2);
      flex-wrap: wrap;
    }
    .search-input {
      flex: 1 1 16rem;
    }
    .status-select {
      inline-size: auto;
      min-inline-size: 11rem;
    }
    .categories-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 18rem), 1fr));
      gap: var(--s4);
    }
    .cat-card {
      padding: 0;
      overflow: hidden;
      border-block-start-width: 0.3rem;
      gap: 0;
    }
    .cat-card.unpublished {
      opacity: 0.8;
    }
    .artwork-box {
      position: relative;
      aspect-ratio: 16 / 10;
      background: var(--surface-alt);
      display: grid;
      place-items: center;
      overflow: hidden;
      color: var(--primary);
    }
    .artwork-box img {
      inline-size: 100%;
      block-size: 100%;
      object-fit: cover;
    }
    .icon-badge {
      position: absolute;
      inset-block-end: var(--s2);
      inset-inline-start: var(--s2);
      inline-size: 2.2rem;
      block-size: 2.2rem;
      border-radius: 50%;
      display: grid;
      place-items: center;
      background: var(--surface);
      color: var(--primary);
      border: 1px solid var(--border);
    }
    .icon-badge.colored {
      color: var(--on-primary);
      border-color: transparent;
    }
    .cat-body {
      padding: var(--s3);
      gap: var(--s3);
    }
    .pill {
      padding: 0.12rem 0.55rem;
      border-radius: 2rem;
      border: 1px solid var(--border);
      font-size: 0.78rem;
      font-weight: 600;
    }
    .pill.ok {
      color: var(--success);
      border-color: var(--success);
    }
    .pill.muted {
      color: var(--warning);
      border-color: var(--warning);
    }
    .color-chip {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      font-size: 0.78rem;
    }
    .swatch-dot {
      inline-size: 0.85rem;
      block-size: 0.85rem;
      border-radius: 50%;
      border: 1px solid var(--border);
    }
    .editor-form {
      gap: var(--s4);
    }
    .two-col {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
      gap: var(--s3);
    }
    .color-row {
      align-items: flex-end;
      gap: var(--s2);
    }
    .color-picker {
      inline-size: var(--target);
      block-size: var(--target);
      border: 1px solid var(--control-outline);
      border-radius: var(--r8);
      padding: 0.2rem;
      background: var(--surface);
      cursor: pointer;
    }
    .icon-fieldset {
      border: 0;
      margin: 0;
      padding: 0;
      gap: var(--s2);
    }
    .icon-grid {
      display: flex;
      flex-wrap: wrap;
      gap: var(--s1);
    }
    .icon-btn {
      display: inline-flex;
      align-items: center;
      gap: var(--s1);
      padding: 0.35rem 0.65rem;
      border-radius: var(--r8);
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--text);
      font-size: 0.82rem;
      cursor: pointer;
    }
    .icon-btn[aria-pressed='true'] {
      border-color: var(--primary);
      background: var(--surface-alt);
      color: var(--primary);
      font-weight: 700;
    }
    .artwork-section {
      gap: var(--s3);
      background: var(--surface-alt);
    }
    .artwork-controls {
      gap: var(--s3);
      align-items: center;
      flex-wrap: wrap;
    }
    .artwork-preview {
      inline-size: 8rem;
      block-size: 8rem;
      border-radius: var(--r12);
      overflow: hidden;
      border: 1px solid var(--border);
      background: var(--surface);
      display: grid;
      place-items: center;
      color: var(--primary);
    }
    .artwork-preview img {
      inline-size: 100%;
      block-size: 100%;
      object-fit: cover;
    }
    .upload-label {
      cursor: pointer;
      inline-size: fit-content;
    }
    .editor-footer {
      padding-block-start: var(--s3);
      border-block-start: 1px solid var(--border);
    }
  `,
})
export class AdminCategoriesPage implements OnInit, OnDestroy {
  private readonly catalog = inject(AdminCatalogDomain);
  private readonly lifecycle = inject(Lifecycle);
  private readonly i18n = inject(I18n);

  private readonly editorModal = viewChild.required<Modal>('editorModal');
  private readonly unpublishModal = viewChild.required<Modal>('unpublishModal');

  protected readonly iconKeys = CATEGORY_ICON_KEYS;
  protected readonly categories = signal<readonly CatalogViewModel[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly searchQuery = signal('');
  protected readonly statusFilter = signal('all');
  protected readonly busyId = signal('');
  protected readonly feedbackMessage = signal('');
  protected readonly feedbackTone = signal<'success' | 'danger' | 'warning' | 'info'>('info');

  protected readonly editingItem = signal<CatalogViewModel | null>(null);
  protected readonly toggleTarget = signal<CatalogViewModel | null>(null);
  protected readonly selectedIcon = signal<string | null>('heart');
  protected readonly editorArtworkDataUri = signal<string | null>(null);
  protected readonly editorExtraFields = signal<Readonly<Record<string, unknown>>>({});
  protected readonly artworkError = signal('');
  protected readonly editorError = signal('');
  protected readonly saving = signal(false);
  protected readonly submitted = signal(false);

  private tempPreviewHandle?: PrivateUrl;
  private readonly tempPreviewUrl = signal('');

  protected readonly form = new FormGroup({
    english: new FormControl('', {
      nonNullable: true,
      validators: [trimmedTextValidator(120, true)],
    }),
    arabic: new FormControl('', {
      nonNullable: true,
      validators: [trimmedTextValidator(120, true)],
    }),
    description: new FormControl('', {
      nonNullable: true,
      validators: [trimmedTextValidator(1000, false)],
    }),
    color: new FormControl('#E76F81', {
      nonNullable: true,
      validators: [hexColorValidator()],
    }),
    published: new FormControl(true, { nonNullable: true }),
    rightsConfirmed: new FormControl(false, { nonNullable: true }),
  });

  protected readonly publishedCount = computed(
    () => this.categories().filter((c) => c.published).length,
  );

  protected readonly isUnpublishingLastPublished = computed(() => {
    const target = this.toggleTarget();
    return !!target && target.published && this.publishedCount() === 1;
  });

  protected readonly filteredCategories = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const status = this.statusFilter();
    return this.categories().filter((item) => {
      if (status === 'published' && !item.published) return false;
      if (status === 'unpublished' && item.published) return false;
      if (!q) return true;
      return item.english.toLowerCase().includes(q) || item.arabic.toLowerCase().includes(q);
    });
  });

  protected readonly preservedCustomIcon = computed(() => {
    const icon = this.selectedIcon()?.trim() ?? '';
    if (!icon) return null;
    return (CATEGORY_ICON_KEYS as readonly string[]).includes(icon) ? null : icon;
  });

  protected readonly editorPreviewUrl = computed(() => {
    const temp = this.tempPreviewUrl();
    if (temp) return localPreview(temp);
    const dataUri = this.editorArtworkDataUri();
    if (!dataUri) return null;
    const resolved = this.catalog.resolveArtworkPreview(dataUri);
    return resolved ? localPreview(resolved) : null;
  });

  private readonly subs = new Set<Subscription>();
  private readonly unregister: () => void;

  constructor() {
    this.unregister = this.lifecycle.register(() => {
      this.cancelSubs();
      this.releaseTempPreview();
      this.categories.set([]);
    });
  }

  ngOnInit(): void {
    this.load();
  }

  protected inputValue(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected selectValue(event: Event): string {
    return (event.target as HTMLSelectElement).value;
  }

  protected numericOf(value: number | string | null | undefined): number {
    return adminNumeric(value);
  }

  protected displayName(item: CatalogViewModel): string {
    return this.i18n.locale() === 'ar' ? item.arabic || item.english : item.english || item.arabic;
  }

  protected parseCategory(definition: string | null | undefined) {
    return parseCategoryDefinition(definition);
  }

  protected artworkPreviewFor(dataUri: string | null): string | null {
    if (!dataUri) return null;
    const resolved = this.catalog.resolveArtworkPreview(dataUri);
    return resolved ? localPreview(resolved) : null;
  }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set(false);
    const sub = this.catalog.list().subscribe({
      next: (all) => {
        this.categories.set(all.filter((item) => item.kind === 'category'));
        this.loading.set(false);
      },
      error: () => {
        this.categories.set([]);
        this.loadError.set(true);
        this.loading.set(false);
      },
    });
    this.track(sub);
  }

  protected openCreate(): void {
    this.resetEditor();
    this.editingItem.set(null);
    this.selectedIcon.set('heart');
    this.form.reset({
      english: '',
      arabic: '',
      description: '',
      color: '#E76F81',
      published: true,
      rightsConfirmed: false,
    });
    this.editorModal().open();
  }

  protected openEdit(item: CatalogViewModel): void {
    this.resetEditor();
    this.editingItem.set(item);
    const parsed = parseCategoryDefinition(item.definition);
    this.selectedIcon.set(parsed.icon);
    this.editorArtworkDataUri.set(parsed.artwork);
    this.editorExtraFields.set(parsed.extra);
    this.form.reset({
      english: item.english,
      arabic: item.arabic,
      description: parsed.description ?? '',
      color: parsed.color ?? '',
      published: item.published,
      // Administrator must always confirm usage rights explicitly before publishing artwork.
      rightsConfirmed: false,
    });
    this.editorModal().open();
  }

  protected swatchColor(): string {
    const val = this.form.controls.color.value.trim();
    return HEX_COLOR_RE.test(val) ? val : '#E76F81';
  }

  protected onColorPick(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.form.controls.color.setValue(target.value.toUpperCase());
    this.form.controls.color.markAsDirty();
  }

  protected async onArtworkFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.artworkError.set('');
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const check = validateStaticPngBytes(bytes);
    if (!check.ok || !check.dataUri) {
      const code = check.error ?? 'corrupt';
      this.artworkError.set(this.i18n.t(ARTWORK_ERROR_KEYS[code]));
      return;
    }
    this.releaseTempPreview();
    this.tempPreviewHandle = this.catalog.createTemporaryPreview(bytes);
    this.tempPreviewUrl.set(this.tempPreviewHandle.url);
    this.editorArtworkDataUri.set(check.dataUri);
    this.form.controls.rightsConfirmed.setValue(false);
  }

  protected removeArtwork(): void {
    this.releaseTempPreview();
    this.editorArtworkDataUri.set(null);
    this.artworkError.set('');
    this.form.controls.rightsConfirmed.setValue(false);
  }

  protected englishError(): string {
    const ctrl = this.form.controls.english;
    if (!this.submitted() && !ctrl.touched && !ctrl.dirty) return '';
    return ctrl.invalid ? this.i18n.t('admin-catalog.validationEnglishRequired') : '';
  }

  protected arabicError(): string {
    const ctrl = this.form.controls.arabic;
    if (!this.submitted() && !ctrl.touched && !ctrl.dirty) return '';
    return ctrl.invalid ? this.i18n.t('admin-catalog.validationArabicRequired') : '';
  }

  protected colorError(): string {
    const ctrl = this.form.controls.color;
    if (!this.submitted() && !ctrl.touched && !ctrl.dirty) return '';
    return ctrl.invalid ? this.i18n.t('admin-catalog.validationColorInvalid') : '';
  }

  protected saveEditor(): void {
    if (this.saving()) return;
    this.submitted.set(true);
    this.editorError.set('');
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    const artwork = this.editorArtworkDataUri();
    const published = this.form.controls.published.value;
    const rightsConfirmed = this.form.controls.rightsConfirmed.value;
    if (published && artwork && !rightsConfirmed) {
      this.editorError.set(this.i18n.t('admin-catalog.categoriesRightsRequired'));
      return;
    }

    const definition = serializeCategoryDefinition({
      icon: this.selectedIcon(),
      color: this.form.controls.color.value.trim() || null,
      description: this.form.controls.description.value.trim() || null,
      artwork,
      extra: this.editorExtraFields(),
    });
    if (definition && definition.length > MAX_CATALOG_DEFINITION_CHARS) {
      this.editorError.set(this.i18n.t('admin-catalog.validationDefinitionTooLarge'));
      return;
    }

    const editing = this.editingItem();
    const payload = {
      kind: 'category',
      english: this.form.controls.english.value.trim(),
      arabic: this.form.controls.arabic.value.trim(),
      definition,
      published,
      version: editing ? adminNumeric(editing.version) : 0,
      rightsConfirmed: !!artwork && rightsConfirmed,
    };

    this.saving.set(true);
    const req$ = editing ? this.catalog.update(editing.id, payload) : this.catalog.create(payload);
    const sub = req$.subscribe({
      next: () => {
        this.saving.set(false);
        this.feedbackTone.set('success');
        this.feedbackMessage.set(
          this.i18n.t(editing ? 'admin-catalog.savedBanner' : 'admin-catalog.createdBanner'),
        );
        this.editorModal().close();
        this.load();
      },
      error: (err: unknown) => {
        this.saving.set(false);
        const mapped = mapApiError(err);
        if (mapped.status === 409) {
          this.editorModal().close();
          this.feedbackTone.set('warning');
          this.feedbackMessage.set(this.i18n.t('admin-catalog.conflictBanner'));
          this.load();
          return;
        }
        if (mapped.code === 'catalog.rights') {
          this.editorError.set(this.i18n.t('admin-catalog.categoriesRightsRequired'));
          return;
        }
        const fieldMsgs = applyFieldErrors(this.form, mapped);
        this.editorError.set(fieldMsgs[0] ?? mapped.title ?? this.i18n.t(fallbackErrorKey(mapped)));
      },
    });
    this.track(sub);
  }

  protected promptTogglePublish(item: CatalogViewModel): void {
    if (this.busyId()) return;
    if (item.published) {
      this.toggleTarget.set(item);
      this.unpublishModal().open();
      return;
    }
    const parsed = parseCategoryDefinition(item.definition);
    if (parsed.artwork) {
      // Publishing a category with artwork requires explicit administrator rights confirmation.
      this.openEdit(item);
      this.form.controls.published.setValue(true);
      this.editorError.set(this.i18n.t('admin-catalog.categoriesRightsRequired'));
      return;
    }
    this.toggleTarget.set(item);
    this.confirmTogglePublish();
  }

  protected confirmTogglePublish(): void {
    const item = this.toggleTarget();
    if (!item || this.busyId()) return;
    const nextPublished = !item.published;
    this.busyId.set(item.id);
    this.feedbackMessage.set('');
    const sub = this.catalog
      .update(item.id, {
        kind: 'category',
        english: item.english,
        arabic: item.arabic,
        definition: item.definition ?? null,
        published: nextPublished,
        version: adminNumeric(item.version),
        rightsConfirmed: false,
      })
      .subscribe({
        next: () => {
          this.busyId.set('');
          this.toggleTarget.set(null);
          this.feedbackTone.set('success');
          this.feedbackMessage.set(
            this.i18n.t(
              nextPublished ? 'admin-catalog.publishedBanner' : 'admin-catalog.unpublishedBanner',
            ),
          );
          this.load();
        },
        error: (err: unknown) => {
          this.busyId.set('');
          this.toggleTarget.set(null);
          const mapped = mapApiError(err);
          this.feedbackTone.set(mapped.status === 409 ? 'warning' : 'danger');
          this.feedbackMessage.set(
            mapped.status === 409
              ? this.i18n.t('admin-catalog.conflictBanner')
              : mapped.title || this.i18n.t(fallbackErrorKey(mapped)),
          );
          if (mapped.status === 409) this.load();
        },
      });
    this.track(sub);
  }

  protected resetEditor(): void {
    this.releaseTempPreview();
    this.editingItem.set(null);
    this.editorArtworkDataUri.set(null);
    this.editorExtraFields.set({});
    this.artworkError.set('');
    this.editorError.set('');
    this.submitted.set(false);
    this.saving.set(false);
  }

  private releaseTempPreview(): void {
    this.tempPreviewHandle?.release();
    this.tempPreviewHandle = undefined;
    this.tempPreviewUrl.set('');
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
    this.unregister();
    this.cancelSubs();
    this.releaseTempPreview();
  }
}
