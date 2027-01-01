import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnDestroy,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { LucideImage, LucideUpload, LucideX } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { applyFieldErrors, fallbackErrorKey, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe, type MessageKey } from '@core/i18n/i18n';
import {
  CATEGORY_COLOR_SWATCHES,
  CATEGORY_ICON_KEYS,
  CategoriesDomain,
  categoryNumeric,
  hasDuplicateCategoryName,
  type CategoryIconKey,
  type CategoryInputModel,
  type CategoryModel,
} from '@domains/categories/index';
import { MediaDomain, PHOTO_ACCEPT, type MediaAssetRef } from '@domains/media/index';
import { MediaPickerDialogComponent, UploadCenterComponent } from '@features/media/index';
import { Choice, Field } from '@shared/forms/fields';
import { Button } from '@shared/ui/buttons';
import { localPreview } from '@shared/ui/cards';
import { NoticeView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';
import { hexColorValidator, trimmedTextValidator } from '@shared/utils/validators';
import { CategoryIconComponent } from './category-icon.component';

export interface CategorySavedEvent {
  readonly id: string;
  readonly version: number;
  readonly isNew: boolean;
}

const ICON_LABELS: Readonly<Record<CategoryIconKey, MessageKey>> = {
  heart: 'categories.iconHeart',
  ring: 'categories.iconRing',
  wedding: 'categories.iconWedding',
  island: 'categories.iconIsland',
  cake: 'categories.iconCake',
  'calendar-heart': 'categories.iconCalendarHeart',
  plane: 'categories.iconPlane',
  coffee: 'categories.iconCoffee',
  mountain: 'categories.iconMountain',
  gift: 'categories.iconGift',
  party: 'categories.iconParty',
  family: 'categories.iconFamily',
  users: 'categories.iconUsers',
  utensils: 'categories.iconUtensils',
  sparkles: 'categories.iconSparkles',
  sun: 'categories.iconSun',
  trophy: 'categories.iconTrophy',
  home: 'categories.iconHome',
  smile: 'categories.iconSmile',
  camera: 'categories.iconCamera',
  calendar: 'categories.iconCalendar',
  star: 'categories.iconStar',
  music: 'categories.iconMusic',
  'map-pin': 'categories.iconMapPin',
  'book-open': 'categories.iconBookOpen',
};

@Component({
  selector: 'oc-category-form-dialog',
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    LucideImage,
    LucideUpload,
    LucideX,
    Modal,
    Field,
    Choice,
    Button,
    NoticeView,
    CategoryIconComponent,
    MediaPickerDialogComponent,
    UploadCenterComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <oc-modal
      #dialog
      variant="viewer"
      [heading]="(editingId() ? 'categories.formEditTitle' : 'categories.formCreateTitle') | t"
      [closeLabel]="'common.close' | t"
      (closed)="onClosed()"
    >
      <form
        class="cat-form oc-stack"
        [formGroup]="form"
        (ngSubmit)="submit()"
        novalidate
        data-testid="category-form"
      >
        @if (conflictServer(); as latest) {
          <section
            class="oc-panel conflict-box oc-stack"
            role="region"
            data-testid="category-conflict"
          >
            <oc-notice tone="warning">
              <strong>{{ 'categories.formConflictTitle' | t }}</strong>
            </oc-notice>
            <p class="oc-metadata">
              {{ 'categories.formConflictBody' | t: { version: numericVersion(latest.version) } }}
            </p>
            <div class="oc-row">
              <button
                ocButton
                type="button"
                data-testid="category-conflict-retry"
                [loading]="saving()"
                (click)="retryAgainstLatest()"
              >
                {{ 'categories.formConflictRetry' | t }}
              </button>
              <button
                ocButton
                type="button"
                variant="secondary"
                data-testid="category-conflict-reload"
                [blocked]="saving()"
                (click)="loadLatestIntoForm()"
              >
                {{ 'categories.formConflictReload' | t }}
              </button>
            </div>
          </section>
        }

        @if (errorBanner()) {
          <oc-notice tone="danger" data-testid="category-form-error">
            {{ errorBanner() }}
          </oc-notice>
        }

        <div
          class="live-folio-preview"
          [style.--preview-accent]="form.controls.color.value || '#7c3aed'"
          data-testid="category-live-preview"
        >
          <span class="preview-tab-bar" aria-hidden="true"></span>
          <div class="preview-row">
            <div class="preview-thumb">
              @if (effectivePreviewUrl(); as src) {
                <img [src]="src" alt="" />
              } @else {
                <svg lucideImage [size]="22" aria-hidden="true"></svg>
              }
              <span
                class="preview-medallion"
                [style.background]="form.controls.color.value || null"
                [class.colored]="!!form.controls.color.value"
                aria-hidden="true"
              >
                <oc-category-icon [icon]="selectedIcon()" [size]="15" />
              </span>
            </div>
            <div class="preview-meta">
              <small class="oc-metadata">{{ 'categories.previewLabel' | t }}</small>
              <strong class="preview-name">
                <bdi>{{
                  form.controls.name.value.trim() || ('categories.formNamePlaceholder' | t)
                }}</bdi>
              </strong>
              @if (form.controls.description.value.trim(); as desc) {
                <span class="oc-metadata preview-desc">
                  <bdi>{{ desc }}</bdi>
                </span>
              }
            </div>
          </div>
        </div>

        <oc-field
          id="category-name-input"
          testId="category-name-input"
          [label]="'categories.formNameLabel' | t"
          [hint]="'categories.formNamePlaceholder' | t"
          [control]="form.controls.name"
          [required]="true"
          [maxLength]="120"
          [error]="nameError()"
        />

        <oc-field
          id="category-description-input"
          testId="category-description-input"
          type="textarea"
          [rows]="3"
          [label]="'categories.formDescriptionLabel' | t"
          [hint]="'categories.formDescriptionPlaceholder' | t"
          [control]="form.controls.description"
          [maxLength]="2000"
          [error]="descriptionError()"
        />

        <fieldset class="picker-section oc-stack">
          <legend class="oc-label">{{ 'categories.formIconLabel' | t }}</legend>
          <div class="icon-grid" role="group" [attr.aria-label]="'categories.formIconLabel' | t">
            <button
              type="button"
              class="icon-choice"
              data-testid="category-icon-none"
              [attr.aria-pressed]="selectedIcon() === null"
              (click)="selectedIcon.set(null)"
            >
              <span>{{ 'categories.formIconNone' | t }}</span>
            </button>
            @if (preservedCustomIcon(); as customIcon) {
              <button
                type="button"
                class="icon-choice"
                data-testid="category-icon-preserved"
                [attr.aria-pressed]="selectedIcon() === customIcon"
                (click)="selectedIcon.set(customIcon)"
              >
                <oc-category-icon [icon]="customIcon" [size]="18" />
                <span>{{ 'categories.formIconPreserved' | t: { icon: customIcon } }}</span>
              </button>
            }
            @for (key of iconKeys; track key) {
              <button
                type="button"
                class="icon-choice"
                [attr.data-testid]="'category-icon-' + key"
                [attr.aria-pressed]="selectedIcon() === key"
                (click)="selectedIcon.set(key)"
              >
                <oc-category-icon [icon]="key" [size]="18" />
                <span>{{ iconLabel(key) | t }}</span>
              </button>
            }
          </div>
        </fieldset>

        <fieldset class="picker-section oc-stack">
          <legend class="oc-label">{{ 'categories.formColorLabel' | t }}</legend>
          <div class="color-row oc-row">
            @for (swatch of colorSwatches; track swatch) {
              <button
                type="button"
                class="color-swatch"
                [style.background]="swatch"
                [attr.aria-label]="swatch"
                [attr.aria-pressed]="form.controls.color.value.toLowerCase() === swatch"
                [attr.data-testid]="'category-color-' + swatch.slice(1)"
                (click)="pickColor(swatch)"
              ></button>
            }
            @if (form.controls.color.value) {
              <button
                ocButton
                type="button"
                variant="ghost"
                data-testid="category-color-clear"
                (click)="pickColor('')"
              >
                <svg lucideX [size]="16" aria-hidden="true"></svg>
                {{ 'categories.formColorClear' | t }}
              </button>
            }
          </div>
          <oc-field
            id="category-color-hex"
            testId="category-color-hex"
            dir="ltr"
            [label]="'categories.formColorHexLabel' | t"
            [control]="form.controls.color"
            [maxLength]="7"
            [error]="colorError()"
          />
        </fieldset>

        <section class="image-section oc-panel oc-stack">
          <div class="oc-row oc-between">
            <div class="oc-stack image-copy">
              <h3>{{ 'categories.formImageHeading' | t }}</h3>
              <p class="oc-metadata">{{ 'categories.formImageHint' | t }}</p>
            </div>
          </div>

          <div class="image-preview-row">
            <div class="preview-frame">
              @if (effectivePreviewUrl(); as src) {
                <img
                  [src]="src"
                  [alt]="'categories.formImageAlt' | t: { name: form.controls.name.value || '—' }"
                />
              } @else {
                <svg lucideImage [size]="28" aria-hidden="true"></svg>
              }
            </div>
            <div class="oc-stack image-actions">
              <button
                ocButton
                type="button"
                variant="secondary"
                data-testid="category-pick-image"
                (click)="openPhotoPicker()"
              >
                <svg lucideImage [size]="16" aria-hidden="true"></svg>
                {{ 'categories.formImageChoose' | t }}
              </button>
              <button
                ocButton
                type="button"
                variant="secondary"
                data-testid="category-toggle-upload"
                [attr.aria-expanded]="uploadOpen()"
                (click)="uploadOpen.update((v) => !v)"
              >
                <svg lucideUpload [size]="16" aria-hidden="true"></svg>
                {{ 'categories.formImageUpload' | t }}
              </button>
              @if (selectedImageId()) {
                <button
                  ocButton
                  type="button"
                  variant="ghost"
                  data-testid="category-use-default-image"
                  (click)="clearImage()"
                >
                  {{ 'categories.formImageUseDefault' | t }}
                </button>
              }
            </div>
          </div>

          @if (uploadOpen()) {
            <oc-upload-center
              scope="shared"
              [accept]="photoAccept"
              [compact]="true"
              (assetReady)="onPhotoUploaded($event)"
              (viewExisting)="onPhotoUploaded($event)"
            />
          }
        </section>

        <oc-choice
          kind="checkbox"
          testId="category-hidden-toggle"
          [label]="'categories.formHiddenLabel' | t"
          [checked]="form.controls.hidden"
        />

        <footer class="form-footer oc-row oc-between">
          <button
            ocButton
            type="button"
            variant="secondary"
            data-testid="category-form-cancel"
            [blocked]="saving()"
            (click)="close()"
          >
            {{ 'common.cancel' | t }}
          </button>
          <button
            ocButton
            kind="submit"
            data-testid="category-form-submit"
            [loading]="saving()"
            [blocked]="saving()"
          >
            {{
              (saving()
                ? 'categories.formSaving'
                : editingId()
                  ? 'categories.formSave'
                  : 'categories.formCreate'
              ) | t
            }}
          </button>
        </footer>
      </form>
    </oc-modal>

    <oc-media-picker-dialog
      #photoPicker
      mode="single"
      [allowedTypes]="['photo']"
      [allowUpload]="true"
      (confirmed)="onPhotoPicked($event)"
    />
  `,
  styles: `
    .cat-form {
      gap: var(--s4);
    }
    .live-folio-preview {
      display: grid;
      gap: 0.65rem;
      padding: 0.85rem 1rem 1rem;
      border-radius: 1.15rem;
      background: var(--glass-bg, var(--surface-alt));
      border: 1px solid color-mix(in srgb, var(--preview-accent, #7c3aed) 45%, var(--border));
      box-shadow: var(--glass-shadow, none);
    }
    .preview-tab-bar {
      inline-size: 4rem;
      block-size: 0.34rem;
      border-radius: 999px;
      background: var(--preview-accent, #7c3aed);
    }
    .preview-row {
      display: flex;
      align-items: center;
      gap: 0.85rem;
    }
    .preview-thumb {
      position: relative;
      inline-size: 5.5rem;
      aspect-ratio: 5 / 3;
      border-radius: 0.75rem;
      overflow: hidden;
      background: var(--surface);
      border: 1px solid var(--border);
      display: grid;
      place-items: center;
      color: var(--primary);
      flex-shrink: 0;
    }
    .preview-thumb img {
      inline-size: 100%;
      block-size: 100%;
      object-fit: cover;
    }
    .preview-medallion {
      position: absolute;
      inset-block-end: 0.25rem;
      inset-inline-start: 0.25rem;
      inline-size: 1.65rem;
      block-size: 1.65rem;
      border-radius: 50%;
      background: var(--surface);
      color: var(--primary);
      border: 1.5px solid #ffffff;
      display: grid;
      place-items: center;
    }
    .preview-medallion.colored {
      color: #ffffff;
    }
    .preview-meta {
      display: grid;
      gap: 0.14rem;
      min-inline-size: 0;
    }
    .preview-name {
      font-family: var(--display);
      font-size: 1.05rem;
      color: var(--text);
    }
    .preview-desc {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .picker-section {
      border: 0;
      margin: 0;
      padding: 0;
      gap: var(--s2);
    }
    .icon-grid {
      display: flex;
      flex-wrap: wrap;
      gap: var(--s2);
    }
    .icon-choice {
      display: inline-flex;
      align-items: center;
      gap: var(--s1);
      padding: 0.45rem 0.75rem;
      min-block-size: var(--target);
      border-radius: var(--r8);
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--text);
      font: inherit;
      font-size: 0.875rem;
      cursor: pointer;
    }
    .icon-choice[aria-pressed='true'] {
      border-color: var(--primary);
      background: var(--surface-alt);
      color: var(--primary);
      font-weight: 600;
    }
    .color-row {
      gap: var(--s2);
    }
    .color-swatch {
      inline-size: 2.25rem;
      block-size: 2.25rem;
      border-radius: 50%;
      border: 2px solid var(--surface);
      box-shadow: 0 0 0 1px var(--border);
      cursor: pointer;
    }
    .color-swatch[aria-pressed='true'] {
      box-shadow: 0 0 0 2px var(--primary);
      transform: scale(1.06);
    }
    .image-section {
      gap: var(--s3);
      background: var(--surface-alt);
    }
    .image-copy {
      gap: var(--s1);
    }
    .image-preview-row {
      display: flex;
      flex-wrap: wrap;
      gap: var(--s4);
      align-items: center;
    }
    .preview-frame {
      inline-size: 11rem;
      aspect-ratio: 5 / 3;
      border-radius: var(--r12);
      overflow: hidden;
      background: var(--surface);
      border: 1px solid var(--border);
      display: grid;
      place-items: center;
      color: var(--primary);
    }
    .preview-frame img {
      inline-size: 100%;
      block-size: 100%;
      object-fit: cover;
    }
    .image-actions {
      gap: var(--s2);
    }
    .conflict-box {
      background: var(--surface-alt);
      gap: var(--s3);
    }
    .form-footer {
      padding-block-start: var(--s3);
      border-block-start: 1px solid var(--border);
    }
  `,
})
export class CategoryFormDialogComponent implements OnDestroy {
  private readonly categoriesDomain = inject(CategoriesDomain);
  private readonly media = inject(MediaDomain);
  private readonly lifecycle = inject(Lifecycle);
  private readonly i18n = inject(I18n);

  readonly saved = output<CategorySavedEvent>();

  private readonly dialog = viewChild.required<Modal>('dialog');
  private readonly photoPicker = viewChild.required<MediaPickerDialogComponent>('photoPicker');

  protected readonly iconKeys = CATEGORY_ICON_KEYS;
  protected readonly colorSwatches = CATEGORY_COLOR_SWATCHES;
  protected readonly photoAccept = PHOTO_ACCEPT;

  protected readonly editingId = signal<string | null>(null);
  protected readonly version = signal(0);
  protected readonly position = signal(0);
  protected readonly existingCategories = signal<readonly CategoryModel[]>([]);
  protected readonly selectedIcon = signal<string | null>(null);
  protected readonly preservedCustomIcon = computed(() => {
    const icon = this.selectedIcon()?.trim() ?? '';
    if (!icon) return null;
    return (CATEGORY_ICON_KEYS as readonly string[]).includes(icon) ? null : icon;
  });
  protected readonly selectedImageId = signal<string | null>(null);
  protected readonly selectedPreviewUrl = signal('');
  protected readonly fallbackImageUrl = signal('');
  protected readonly uploadOpen = signal(false);
  protected readonly saving = signal(false);
  protected readonly submitted = signal(false);
  protected readonly errorBanner = signal('');
  protected readonly conflictServer = signal<CategoryModel | null>(null);

  protected readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [trimmedTextValidator(120, true)],
    }),
    description: new FormControl('', {
      nonNullable: true,
      validators: [trimmedTextValidator(2000, false)],
    }),
    color: new FormControl('', {
      nonNullable: true,
      validators: [hexColorValidator()],
    }),
    hidden: new FormControl(false, { nonNullable: true }),
  });

  private readonly subs = new Set<Subscription>();
  private readonly unregisterLifecycle: () => void;

  protected readonly effectivePreviewUrl = computed(() => {
    const chosen = this.selectedPreviewUrl();
    if (chosen) return localPreview(chosen);
    const fallback = this.fallbackImageUrl();
    return fallback ? localPreview(fallback) : null;
  });

  constructor() {
    this.unregisterLifecycle = this.lifecycle.register(() => {
      this.resetState();
      this.dialog().close();
    });
  }

  openCreate(existing: readonly CategoryModel[], nextPosition: number): void {
    this.resetState();
    this.existingCategories.set(existing);
    this.editingId.set(null);
    this.version.set(0);
    this.position.set(Math.max(0, nextPosition));
    this.form.reset({ name: '', description: '', color: '', hidden: false });
    this.loadDefaultArtwork();
    this.dialog().open();
  }

  openEdit(category: CategoryModel, existing: readonly CategoryModel[]): void {
    this.resetState();
    this.existingCategories.set(existing);
    this.editingId.set(category.id);
    this.version.set(categoryNumeric(category.version));
    this.position.set(categoryNumeric(category.position));
    this.selectedIcon.set(category.icon ?? null);
    this.selectedImageId.set(category.image ?? null);
    this.form.reset({
      name: category.name,
      description: category.description ?? '',
      color: category.color ?? '',
      hidden: category.hidden,
    });
    if (category.image) {
      this.loadImagePreview(category.image);
    }
    this.resolveFallbackArtwork(category.representative);
    this.dialog().open();
  }

  close(): void {
    this.dialog().close();
  }

  protected iconLabel(key: CategoryIconKey): MessageKey {
    return ICON_LABELS[key];
  }

  protected numericVersion(value: number | string): number {
    return categoryNumeric(value);
  }

  protected pickColor(hex: string): void {
    this.form.controls.color.setValue(hex);
    this.form.controls.color.markAsDirty();
  }

  protected openPhotoPicker(): void {
    const current = this.selectedImageId();
    this.photoPicker().open(current ? [current] : []);
  }

  protected onPhotoPicked(refs: readonly MediaAssetRef[]): void {
    const first = refs[0];
    if (!first) return;
    this.selectedImageId.set(first.id);
    this.uploadOpen.set(false);
    this.loadImagePreview(first.id);
  }

  protected onPhotoUploaded(assetId: string): void {
    this.selectedImageId.set(assetId);
    this.uploadOpen.set(false);
    this.loadImagePreview(assetId);
  }

  protected clearImage(): void {
    this.selectedImageId.set(null);
    this.selectedPreviewUrl.set('');
    this.loadDefaultArtwork();
  }

  protected nameError(): string {
    const ctrl = this.form.controls.name;
    if (!this.submitted() && !ctrl.touched && !ctrl.dirty) return '';
    if (ctrl.errors?.['server']?.length) return String(ctrl.errors['server'][0]);
    if (ctrl.errors?.['required']) return this.i18n.t('categories.formNameRequired');
    if (ctrl.errors?.['maxLength']) return this.i18n.t('categories.formNameMax');
    if (hasDuplicateCategoryName(this.existingCategories(), ctrl.value, this.editingId())) {
      return this.i18n.t('categories.formNameDuplicate');
    }
    return '';
  }

  protected descriptionError(): string {
    const ctrl = this.form.controls.description;
    if (!this.submitted() && !ctrl.touched && !ctrl.dirty) return '';
    if (ctrl.errors?.['maxLength']) return this.i18n.t('categories.formDescriptionMax');
    return '';
  }

  protected colorError(): string {
    const ctrl = this.form.controls.color;
    if (!this.submitted() && !ctrl.touched && !ctrl.dirty) return '';
    if (ctrl.errors?.['hexColor']) return this.i18n.t('categories.formColorInvalid');
    return '';
  }

  protected submit(): void {
    if (this.saving()) return;
    this.submitted.set(true);
    this.errorBanner.set('');
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    if (
      hasDuplicateCategoryName(
        this.existingCategories(),
        this.form.controls.name.value,
        this.editingId(),
      )
    ) {
      return;
    }

    const payload = this.buildPayload(this.version());
    this.sendSave(payload);
  }

  protected retryAgainstLatest(): void {
    const latest = this.conflictServer();
    if (!latest || this.saving()) return;
    const latestVersion = categoryNumeric(latest.version);
    this.version.set(latestVersion);
    this.position.set(categoryNumeric(latest.position));
    this.conflictServer.set(null);
    this.errorBanner.set('');
    this.sendSave(this.buildPayload(latestVersion));
  }

  protected loadLatestIntoForm(): void {
    const latest = this.conflictServer();
    if (!latest) return;
    this.version.set(categoryNumeric(latest.version));
    this.position.set(categoryNumeric(latest.position));
    this.selectedIcon.set(latest.icon ?? null);
    this.selectedImageId.set(latest.image ?? null);
    this.form.reset({
      name: latest.name,
      description: latest.description ?? '',
      color: latest.color ?? '',
      hidden: latest.hidden,
    });
    if (latest.image) {
      this.loadImagePreview(latest.image);
    } else {
      this.selectedPreviewUrl.set('');
      this.resolveFallbackArtwork(latest.representative);
    }
    this.conflictServer.set(null);
    this.errorBanner.set('');
  }

  protected onClosed(): void {
    this.resetState();
  }

  private buildPayload(version: number): CategoryInputModel {
    const desc = this.form.controls.description.value.trim();
    const color = this.form.controls.color.value.trim();
    return {
      name: this.form.controls.name.value.trim(),
      image: this.selectedImageId(),
      position: this.position(),
      hidden: this.form.controls.hidden.value,
      version,
      icon: this.selectedIcon() || null,
      color: color || null,
      description: desc || null,
    };
  }

  private sendSave(payload: CategoryInputModel): void {
    this.saving.set(true);
    const id = this.editingId();
    const req$ = id
      ? this.categoriesDomain.update(id, payload)
      : this.categoriesDomain.create(payload);
    const sub = req$.subscribe({
      next: (receipt) => {
        this.saving.set(false);
        this.saved.emit({
          id: receipt.id,
          version: categoryNumeric(receipt.version),
          isNew: !id,
        });
        this.dialog().close();
      },
      error: (err: unknown) => {
        this.saving.set(false);
        const mapped = mapApiError(err);
        if (mapped.code === 'category.duplicate') {
          this.form.controls.name.setErrors({
            ...this.form.controls.name.errors,
            server: [this.i18n.t('categories.formNameDuplicate')],
          });
          this.errorBanner.set(this.i18n.t('categories.formNameDuplicate'));
          return;
        }
        if (mapped.status === 409 && id) {
          this.loadConflictLatest(id);
          return;
        }
        const fieldMsgs = applyFieldErrors(this.form, mapped);
        this.errorBanner.set(fieldMsgs[0] ?? mapped.title ?? this.i18n.t(fallbackErrorKey(mapped)));
      },
    });
    this.track(sub);
  }

  private loadConflictLatest(id: string): void {
    const sub = this.categoriesDomain.list().subscribe({
      next: (list) => {
        this.existingCategories.set(list);
        const server = list.find((c) => c.id === id) ?? null;
        if (server) {
          this.conflictServer.set(server);
        } else {
          this.errorBanner.set(this.i18n.t('errors.unavailable'));
        }
      },
      error: () => {
        this.errorBanner.set(this.i18n.t('errors.conflict'));
      },
    });
    this.track(sub);
  }

  private loadImagePreview(assetId: string): void {
    const sub = this.media.acquirePreview(assetId, 'small').subscribe({
      next: (url) => this.selectedPreviewUrl.set(url),
      error: () => this.selectedPreviewUrl.set(''),
    });
    this.track(sub);
  }

  private resolveFallbackArtwork(representative?: string | null): void {
    if (representative && representative.startsWith('data:image/png;base64,')) {
      const url = this.categoriesDomain.resolveInlineArtwork(representative);
      if (url) {
        this.fallbackImageUrl.set(url);
        return;
      }
    }
    this.loadDefaultArtwork();
  }

  private loadDefaultArtwork(): void {
    const sub = this.categoriesDomain.loadDefaultImage().subscribe({
      next: (url) => this.fallbackImageUrl.set(url),
      error: () => this.fallbackImageUrl.set(''),
    });
    this.track(sub);
  }

  private track(sub: Subscription): void {
    this.subs.add(sub);
    sub.add(() => this.subs.delete(sub));
  }

  private resetState(): void {
    for (const sub of this.subs) sub.unsubscribe();
    this.subs.clear();
    this.editingId.set(null);
    this.version.set(0);
    this.position.set(0);
    this.selectedIcon.set(null);
    this.selectedImageId.set(null);
    this.selectedPreviewUrl.set('');
    this.fallbackImageUrl.set('');
    this.uploadOpen.set(false);
    this.saving.set(false);
    this.submitted.set(false);
    this.errorBanner.set('');
    this.conflictServer.set(null);
  }

  ngOnDestroy(): void {
    this.unregisterLifecycle();
    this.resetState();
  }
}
