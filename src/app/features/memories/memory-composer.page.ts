import {
  ChangeDetectionStrategy,
  Component,
  computed,
  HostListener,
  inject,
  OnDestroy,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  LucideArrowDown,
  LucideArrowLeft,
  LucideArrowUp,
  LucideCheck,
  LucideChevronLeft,
  LucideChevronRight,
  LucideFileText,
  LucideFilm,
  LucideImage,
  LucideMic,
  LucideMusic,
  LucidePlus,
  LucideStar,
  LucideTrash2,
  LucideUpload,
} from '@lucide/angular';
import { debounceTime, distinctUntilChanged, of, Subject, Subscription, switchMap } from 'rxjs';
import type { HasUnsavedChanges } from '@core/auth/guards';
import { Lifecycle } from '@core/auth/lifecycle';
import { applyFieldErrors, fallbackErrorKey, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe, type MessageKey } from '@core/i18n/i18n';
import type { CommandTicket } from '@core/operations/commands';
import { CategoriesDomain, categoryNumeric, type CategoryModel } from '@domains/categories/index';
import {
  MEDIA_ACCEPT,
  MediaDomain,
  PHOTO_ACCEPT,
  shortAssetCode,
  validateExternalMediaUrl,
  type ExternalMediaProvider,
  type MediaAssetRef,
  type VoiceRecordingResult,
} from '@domains/media/index';
import {
  cleanTagText,
  deduplicateTags,
  diffMemoryChanges,
  MemoriesDomain,
  MEMORY_MAX_CATEGORIES,
  MEMORY_MAX_EXTRAS,
  MEMORY_MAX_LINKS,
  MEMORY_MAX_PHOTOS,
  MEMORY_MAX_TAGS,
  MemoryComposerHandoff,
  memoryNumeric,
  normalizeTagKey,
  reconcilePrimaryPhoto,
  reorderMemoryPhotos,
  TagsDomain,
  todayCivilDate,
  type CategorySummaryModel,
  type MemoryContentModel,
  type MemoryDiffField,
  type MemoryFieldDifference,
  type MemoryReceiptModel,
  type MemoryViewModel,
  type TagModel,
} from '@domains/memories/index';
import {
  CategoryFormDialogComponent,
  CategoryIconComponent,
  type CategorySavedEvent,
} from '@features/categories/index';
import {
  MediaPickerDialogComponent,
  UploadCenterComponent,
  VoiceRecorderComponent,
} from '@features/media/index';
import { Field } from '@shared/forms/fields';
import { BookSwipe } from '@shared/motion/book-swipe';
import { PageCurlOverlay, type PageCurlEvent } from '@shared/motion/page-curl';
import { ScrollAwaken } from '@shared/motion/scroll-awaken';
import { LivingText } from '@shared/typography/living-text';
import { Button } from '@shared/ui/buttons';
import { localPreview } from '@shared/ui/cards';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';
import { Chip } from '@shared/ui/selection';
import { civilDateValidator, trimmedTextValidator } from '@shared/utils/validators';
import { MemoryCraftEmblem } from './memory-craft-emblem';

type ComposerMode = 'create' | 'edit' | 'grouping-accept';

interface ExtraItemInfo {
  readonly id: string;
  readonly kind: 'video' | 'audio' | 'attachment' | 'photo';
  readonly voice: boolean;
  readonly mime: string;
}

const DIFF_LABELS: Readonly<Record<MemoryDiffField, MessageKey>> = {
  title: 'memories.conflictFieldTitle',
  date: 'memories.conflictFieldDate',
  location: 'memories.conflictFieldLocation',
  latitude: 'memories.latitude',
  longitude: 'memories.longitude',
  description: 'memories.conflictFieldDescription',
  photos: 'memories.conflictFieldPhotos',
  primary: 'memories.conflictFieldPrimary',
  categories: 'memories.conflictFieldCategories',
  tags: 'memories.conflictFieldTags',
  extras: 'memories.conflictFieldExtras',
  links: 'memories.conflictFieldLinks',
};

const PROVIDER_LABELS: Readonly<Record<ExternalMediaProvider, MessageKey>> = {
  youtube: 'memories.providerYoutube',
  vimeo: 'memories.providerVimeo',
  spotify: 'memories.providerSpotify',
  soundcloud: 'memories.providerSoundcloud',
  https: 'memories.providerHttps',
};

@Component({
  selector: 'oc-memory-composer-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    TranslatePipe,
    LucideArrowLeft,
    LucideArrowUp,
    LucideArrowDown,
    LucideChevronLeft,
    LucideChevronRight,
    LucideCheck,
    LucideImage,
    LucideUpload,
    LucideStar,
    LucideTrash2,
    LucidePlus,
    LucideFilm,
    LucideMusic,
    LucideMic,
    LucideFileText,
    Field,
    Button,
    NoticeView,
    StateView,
    Modal,
    Chip,
    MediaPickerDialogComponent,
    UploadCenterComponent,
    VoiceRecorderComponent,
    CategoryFormDialogComponent,
    CategoryIconComponent,
    BookSwipe,
    PageCurlOverlay,
    ScrollAwaken,
    LivingText,
    MemoryCraftEmblem,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './memory-composer.page.scss',
  template: `
    <div class="composer-page oc-stack" data-testid="memory-composer-page">
      <header class="top-bar">
        <a
          class="back-link oc-row"
          [routerLink]="returnToMedia() ? ['/app/media'] : ['/app/memories']"
          data-testid="composer-back-link"
        >
          <svg lucideArrowLeft [size]="16" class="oc-direction" aria-hidden="true"></svg>
          {{ (returnToMedia() ? 'memories.composerBackToMedia' : 'memories.composerBack') | t }}
        </a>
        <div class="header-identity">
          <oc-memory-craft-emblem kind="desk" [active]="saving()" />
          <div class="oc-stack heading-group">
            <oc-living-text
              class="whisper-line"
              variant="handwritten"
              reveal="ink"
              [durationMs]="1550"
              [text]="'memories.composerWhisper' | t"
            />
            <oc-living-text
              tag="h1"
              class="page-title-living"
              variant="display"
              reveal="curtain"
              [delayMs]="150"
              [durationMs]="1350"
              [text]="pageHeading() | t"
            />
          </div>
        </div>
      </header>

      @if (loading()) {
        <oc-state state="loading" [label]="'memories.composerLoading' | t" />
      } @else if (notFound()) {
        <oc-state
          state="unavailable"
          [label]="'memories.composerNotFound' | t"
          [actionLabel]="'memories.composerBack' | t"
          (action)="navigateBack()"
          data-testid="composer-not-found"
        />
      } @else if (loadError()) {
        <oc-state
          state="error"
          [label]="'memories.detailError' | t"
          [actionLabel]="'common.retry' | t"
          (action)="loadInitialData()"
        />
      } @else {
        @if (mode() === 'grouping-accept') {
          <oc-notice tone="info" data-testid="composer-grouping-notice">
            {{ 'memories.composerGroupNotice' | t }}
          </oc-notice>
        } @else if (seededFromMediaCount() > 0) {
          <oc-notice tone="info" data-testid="composer-media-notice">
            {{ 'memories.composerMediaNotice' | t: { count: seededFromMediaCount() } }}
          </oc-notice>
        }

        @if (conflictState(); as conflict) {
          <section
            class="oc-panel conflict-panel oc-stack"
            role="region"
            aria-labelledby="memory-conflict-heading"
            data-testid="memory-conflict"
          >
            <oc-notice tone="warning">
              <strong id="memory-conflict-heading">{{ 'memories.conflictTitle' | t }}</strong>
            </oc-notice>
            <p>
              {{ 'memories.conflictBody' | t: { version: numericOf(conflict.server.version) } }}
            </p>
            @if (conflict.diffs.length) {
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{{ 'memories.conflictColField' | t }}</th>
                      <th scope="col">{{ 'memories.conflictColDraft' | t }}</th>
                      <th scope="col">{{ 'memories.conflictColServer' | t }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (row of conflict.diffs; track row.field) {
                      <tr>
                        <th scope="row">{{ diffFieldLabel(row.field) | t }}</th>
                        <td>
                          <bdi>{{ row.draft || ('memories.conflictEmptyValue' | t) }}</bdi>
                        </td>
                        <td>
                          <bdi>{{ row.server || ('memories.conflictEmptyValue' | t) }}</bdi>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
            <div class="oc-row">
              <button
                ocButton
                type="button"
                data-testid="memory-conflict-retry"
                [loading]="saving()"
                (click)="retryDraftAgainstLatest()"
              >
                {{ 'memories.conflictRetryDraft' | t }}
              </button>
              <button
                ocButton
                type="button"
                variant="secondary"
                data-testid="memory-conflict-load"
                [blocked]="saving()"
                (click)="acceptServerVersion()"
              >
                {{ 'memories.conflictLoadServer' | t }}
              </button>
            </div>
          </section>
        }

        @if (saveBanner()) {
          <oc-notice [tone]="saveBannerTone()" data-testid="composer-save-error">
            <div class="oc-row oc-between">
              <span>{{ saveBanner() }}</span>
              @if (canRetryPendingTicket()) {
                <button
                  ocButton
                  type="button"
                  variant="secondary"
                  data-testid="composer-retry-ticket"
                  [loading]="saving()"
                  (click)="retryPendingTicket()"
                >
                  {{ 'memories.saveRetryAction' | t }}
                </button>
              }
            </div>
          </oc-notice>
        }

        <!-- 4 Silk Bookmark Ribbons -->
        <nav
          class="book-bookmarks"
          role="tablist"
          [attr.aria-label]="'memories.bookChaptersLabel' | t"
        >
          @for (tab of bookTabs; track tab.index) {
            <button
              type="button"
              role="tab"
              class="bookmark-tab"
              [class.is-complete]="isStepComplete(tab.index)"
              [class.has-error]="submitted() && isStepMissing(tab.index)"
              [attr.aria-selected]="step() === tab.index"
              [attr.data-testid]="'composer-tab-' + tab.index"
              (click)="goToStep(tab.index)"
            >
              <span class="tab-badge">
                @if (isStepComplete(tab.index)) {
                  <svg lucideCheck [size]="13" aria-hidden="true"></svg>
                } @else {
                  {{ numericOf(tab.index + 1) }}
                }
              </span>
              <span>{{ tab.label | t }}</span>
            </button>
          }
        </nav>

        <form
          class="composer-form oc-stack"
          [formGroup]="form"
          (ngSubmit)="submit()"
          [attr.inert]="saving() ? '' : null"
          novalidate
          data-testid="memory-composer-form"
        >
          <div class="authoring-book-assembly" data-testid="composer-living-book" ocScrollAwaken>
            <div
              class="authoring-book-paper"
              ocBookSwipe
              (swipeNext)="turnStep(1)"
              (swipePrev)="turnStep(-1)"
            >
              @if (step() !== 1) {
                <div class="book-spine-shadow" aria-hidden="true"></div>
              }
              <oc-page-curl-overlay [curl]="curl()" />

              @switch (step()) {
                <!-- Page 1: Live Memory Cover Preview + Story Basics -->
                @case (0) {
                  <div class="book-spread">
                    <section class="book-page preview-stage" data-testid="composer-live-cover">
                      <span class="paper-muted">{{ 'memories.composerLiveCoverLabel' | t }}</span>
                      <div
                        class="live-folio-cover"
                        [style.--ribbon-color]="firstSelectedCategory()?.color || '#4f46e5'"
                      >
                        <span class="live-folio-spine" aria-hidden="true"></span>
                        @if (firstSelectedCategory(); as firstCat) {
                          <span class="live-folio-ribbon" aria-hidden="true">
                            <bdi>{{ firstCat.name }}</bdi>
                          </span>
                        }
                        <div class="live-photo-plate">
                          @if (liveCoverPhoto(); as src) {
                            <img class="live-photo-bg" [src]="src" alt="" aria-hidden="true" />
                            <img class="live-photo-main" [src]="src" alt="" />
                          } @else {
                            <div class="live-photo-empty">
                              <svg lucideImage [size]="30" aria-hidden="true"></svg>
                              <span>{{ 'memories.sectionPhotos' | t }}</span>
                            </div>
                          }
                        </div>
                        <div class="live-cover-meta">
                          @if (liveDate()) {
                            <span>{{ formatCivil(liveDate()) }}</span>
                          }
                          @if (liveLocation()) {
                            <span
                              >· <bdi>{{ liveLocation() }}</bdi></span
                            >
                          }
                        </div>
                        <h2 class="live-cover-title">
                          <bdi>{{ liveTitle() || ('memories.fieldTitlePlaceholder' | t) }}</bdi>
                        </h2>
                        @if (liveDescription()) {
                          <p class="live-cover-excerpt" dir="auto">{{ liveDescription() }}</p>
                        }
                      </div>
                    </section>

                    <section class="book-page" aria-labelledby="composer-basics-heading">
                      <div class="page-section-head">
                        <oc-memory-craft-emblem kind="basics" />
                        <h2 id="composer-basics-heading" class="section-title">
                          {{ 'memories.sectionBasics' | t }}
                        </h2>
                      </div>
                      <div class="basics-grid">
                        <oc-field
                          id="memory-title-input"
                          testId="memory-title-input"
                          [label]="'memories.fieldTitleLabel' | t"
                          [hint]="'memories.fieldTitlePlaceholder' | t"
                          [control]="form.controls.title"
                          [required]="true"
                          [maxLength]="200"
                          [error]="titleError()"
                        />
                        <oc-field
                          id="memory-date-input"
                          testId="memory-date-input"
                          type="date"
                          [label]="'memories.fieldDateLabel' | t"
                          [control]="form.controls.date"
                          [required]="true"
                          [error]="dateError()"
                        />
                        <oc-field
                          id="memory-location-input"
                          testId="memory-location-input"
                          [label]="'memories.fieldLocationLabel' | t"
                          [hint]="'memories.fieldLocationPlaceholder' | t"
                          [control]="form.controls.location"
                          [maxLength]="500"
                          [error]="locationError()"
                        />
                      </div>
                      <details class="pin-details oc-stack">
                        <summary>{{ 'memories.pin' | t }}</summary>
                        <div class="pin-picker" dir="ltr">
                          <button
                            type="button"
                            class="picker-map"
                            [attr.aria-label]="'memories.pin' | t"
                            (click)="pin($event)"
                          >
                            <img src="land.svg" alt="" />
                          </button>
                          @if (
                            form.controls.latitude.value !== null &&
                            form.controls.longitude.value !== null
                          ) {
                            <span
                              class="point"
                              [style.inset-inline-start.%]="
                                (180 + (form.controls.longitude.value ?? 0)) / 3.6
                              "
                              [style.inset-block-start.%]="
                                (90 - (form.controls.latitude.value ?? 0)) / 1.8
                              "
                            ></span>
                          }
                        </div>
                        <div class="coord-grid">
                          <label class="coord-label"
                            ><span>{{ 'memories.latitude' | t }}</span>
                            <input
                              class="text-input"
                              type="number"
                              min="-90"
                              max="90"
                              step="any"
                              formControlName="latitude"
                              #lat
                          /></label>
                          <label class="coord-label"
                            ><span>{{ 'memories.longitude' | t }}</span>
                            <input
                              class="text-input"
                              type="number"
                              min="-180"
                              max="180"
                              step="any"
                              formControlName="longitude"
                          /></label>
                          <button
                            type="button"
                            class="oc-btn secondary"
                            (click)="form.patchValue({ latitude: null, longitude: null })"
                          >
                            {{ 'memories.remove' | t }}
                          </button>
                        </div>
                      </details>
                      <oc-field
                        id="memory-description-input"
                        testId="memory-description-input"
                        type="textarea"
                        [rows]="4"
                        [label]="'memories.fieldDescriptionLabel' | t"
                        [hint]="'memories.fieldDescriptionPlaceholder' | t"
                        [control]="form.controls.description"
                        [maxLength]="20000"
                        [error]="descriptionError()"
                      />
                    </section>
                  </div>
                }

                <!-- Page 2: Uncropped Photo Album -->
                @case (1) {
                  <div class="book-spread single-wide">
                    <section
                      class="book-page"
                      aria-labelledby="composer-photos-heading"
                      data-testid="composer-photos-section"
                    >
                      <div class="oc-row oc-between">
                        <div class="page-section-head">
                          <oc-memory-craft-emblem
                            kind="photos"
                            [active]="photoUploadManager.hasActiveUploads()"
                          />
                          <div class="oc-stack" style="gap: 0.2rem">
                            <h2 id="composer-photos-heading" class="section-title">
                              {{ 'memories.sectionPhotos' | t }}
                            </h2>
                            <p class="paper-muted">{{ 'memories.photosRequirement' | t }}</p>
                          </div>
                        </div>
                        <div class="oc-row">
                          <button
                            ocButton
                            type="button"
                            variant="secondary"
                            data-testid="composer-pick-photos"
                            [blocked]="photoIds().length >= maxPhotos"
                            (click)="openPhotoPicker()"
                          >
                            <svg lucideImage [size]="16" aria-hidden="true"></svg>
                            {{ 'memories.photosChooseLibrary' | t }}
                          </button>
                          <button
                            ocButton
                            type="button"
                            variant="secondary"
                            data-testid="composer-toggle-photo-upload"
                            [attr.aria-expanded]="photoUploadOpen()"
                            [blocked]="photoIds().length >= maxPhotos"
                            (click)="photoUploadOpen.update((v) => !v)"
                          >
                            <svg lucideUpload [size]="16" aria-hidden="true"></svg>
                            {{ 'memories.photosUploadNew' | t }}
                          </button>
                        </div>
                      </div>

                      @if (photoUploadOpen()) {
                        <oc-upload-center
                          scope="shared"
                          [manager]="photoUploadManager"
                          [accept]="photoAccept"
                          [compact]="true"
                          (assetReady)="onPhotoUploaded($event)"
                          (viewExisting)="onPhotoUploaded($event)"
                        />
                      }

                      @if (photoUploadManager.hasActiveUploads()) {
                        <oc-notice tone="warning" data-testid="composer-photo-upload-pending">
                          {{ 'memories.photosPendingUploadWarning' | t }}
                        </oc-notice>
                      }

                      @if (photoIds().length === 0) {
                        <div
                          class="empty-box"
                          [class.error-box]="submitted()"
                          data-testid="composer-photos-empty"
                        >
                          <p [attr.role]="submitted() ? 'alert' : null">
                            {{ 'memories.photosEmpty' | t }}
                          </p>
                        </div>
                      } @else {
                        <div class="oc-row oc-between">
                          <span
                            class="paper-muted"
                            role="status"
                            data-testid="composer-photos-count"
                          >
                            {{ 'memories.photosCount' | t: { count: photoIds().length } }}
                          </span>
                          @if (photoIds().length === 1) {
                            <span class="paper-muted" data-testid="composer-auto-primary-note">
                              {{ 'memories.photosAutoPrimaryNote' | t }}
                            </span>
                          }
                        </div>

                        @if (needsPrimarySelection()) {
                          <oc-notice tone="warning" data-testid="composer-primary-required">
                            {{ 'memories.photosSelectPrimaryPrompt' | t }}
                          </oc-notice>
                        }

                        <ul class="photo-list" data-testid="composer-photo-list">
                          @for (photoId of photoIds(); track photoId; let idx = $index) {
                            <li
                              class="photo-item"
                              [class.is-primary]="primaryPhotoId() === photoId"
                              [attr.data-testid]="'composer-photo-' + photoId"
                            >
                              <div class="photo-thumb">
                                @if (previewOf(photoId); as src) {
                                  <img [src]="src" alt="" loading="lazy" />
                                } @else {
                                  <svg lucideImage [size]="24" aria-hidden="true"></svg>
                                }
                                @if (primaryPhotoId() === photoId) {
                                  <span class="primary-badge" data-testid="primary-photo-badge">
                                    <svg lucideStar [size]="14" aria-hidden="true"></svg>
                                    {{ 'memories.photosPrimaryBadge' | t }}
                                  </span>
                                }
                              </div>
                              <div class="photo-controls oc-row oc-between">
                                @if (primaryPhotoId() !== photoId) {
                                  <button
                                    ocButton
                                    type="button"
                                    variant="secondary"
                                    [attr.data-testid]="'set-primary-' + photoId"
                                    (click)="selectPrimary(photoId)"
                                  >
                                    <svg lucideStar [size]="14" aria-hidden="true"></svg>
                                    {{ 'memories.photosSetPrimary' | t }}
                                  </button>
                                } @else {
                                  <span class="paper-muted">{{
                                    'memories.photosPrimaryBadge' | t
                                  }}</span>
                                }
                                <div class="oc-row">
                                  <button
                                    ocButton
                                    type="button"
                                    variant="ghost"
                                    [attr.data-testid]="'photo-move-up-' + photoId"
                                    [iconLabel]="'memories.photosMoveEarlier' | t"
                                    [blocked]="idx === 0"
                                    (click)="movePhoto(idx, idx - 1)"
                                  >
                                    <svg lucideArrowUp [size]="15" aria-hidden="true"></svg>
                                  </button>
                                  <button
                                    ocButton
                                    type="button"
                                    variant="ghost"
                                    [attr.data-testid]="'photo-move-down-' + photoId"
                                    [iconLabel]="'memories.photosMoveLater' | t"
                                    [blocked]="idx === photoIds().length - 1"
                                    (click)="movePhoto(idx, idx + 1)"
                                  >
                                    <svg lucideArrowDown [size]="15" aria-hidden="true"></svg>
                                  </button>
                                  <button
                                    ocButton
                                    type="button"
                                    variant="ghost"
                                    [attr.data-testid]="'photo-remove-' + photoId"
                                    [iconLabel]="'memories.photosRemove' | t"
                                    (click)="removePhoto(photoId)"
                                  >
                                    <svg lucideTrash2 [size]="15" aria-hidden="true"></svg>
                                  </button>
                                </div>
                              </div>
                            </li>
                          }
                        </ul>
                      }
                    </section>
                  </div>
                }

                <!-- Page 3: Categories & Tags -->
                @case (2) {
                  <div class="book-spread">
                    <section
                      class="book-page"
                      aria-labelledby="composer-categories-heading"
                      data-testid="composer-categories-section"
                    >
                      <div class="oc-row oc-between">
                        <div class="page-section-head">
                          <oc-memory-craft-emblem kind="categories" />
                          <div class="oc-stack" style="gap: 0.15rem">
                            <h2 id="composer-categories-heading" class="section-title">
                              {{ 'memories.sectionCategories' | t }}
                            </h2>
                            <p class="paper-muted">{{ 'memories.categoriesRequirement' | t }}</p>
                          </div>
                        </div>
                        <button
                          ocButton
                          type="button"
                          variant="secondary"
                          data-testid="composer-create-category-btn"
                          (click)="openInlineCategoryDialog()"
                        >
                          <svg lucidePlus [size]="16" aria-hidden="true"></svg>
                          {{ 'memories.categoriesCreateInline' | t }}
                        </button>
                      </div>

                      <div class="oc-row oc-between">
                        <label class="oc-sr" for="composer-cat-search">
                          {{ 'memories.categoriesSearchLabel' | t }}
                        </label>
                        <input
                          id="composer-cat-search"
                          type="search"
                          class="text-input cat-search-input"
                          data-testid="composer-category-search"
                          [value]="categorySearch()"
                          [placeholder]="'memories.categoriesSearchPlaceholder' | t"
                          (input)="categorySearch.set(inputValue($event))"
                        />
                        <span class="paper-muted" data-testid="composer-categories-count">
                          {{
                            'memories.categoriesSelectedCount'
                              | t: { count: selectedCategoryIds().length }
                          }}
                        </span>
                      </div>

                      @if (preservedHiddenCategories().length) {
                        <div
                          class="oc-row preserved-hidden"
                          data-testid="composer-hidden-categories"
                        >
                          <span class="paper-muted"
                            >{{ 'memories.categoriesHiddenPreserved' | t }}:</span
                          >
                          @for (cat of preservedHiddenCategories(); track cat.id) {
                            <oc-chip
                              [label]="cat.name"
                              [removeLabel]="'common.close' | t"
                              (remove)="toggleCategory(cat.id)"
                            />
                          }
                        </div>
                      }

                      @if (
                        !filteredSelectableCategories().length && !selectedCategoryIds().length
                      ) {
                        <p class="paper-muted">{{ 'memories.categoriesEmpty' | t }}</p>
                      } @else {
                        <div
                          class="category-choices"
                          role="group"
                          [attr.aria-label]="'memories.sectionCategories' | t"
                          data-testid="composer-category-choices"
                        >
                          @for (cat of filteredSelectableCategories(); track cat.id) {
                            <button
                              type="button"
                              class="cat-choice-btn"
                              [attr.aria-pressed]="isCategorySelected(cat.id)"
                              [attr.data-testid]="'composer-cat-' + cat.id"
                              [style.border-color]="
                                isCategorySelected(cat.id) ? cat.color || 'var(--primary)' : null
                              "
                              (click)="toggleCategory(cat.id)"
                            >
                              @if (isCategorySelected(cat.id)) {
                                <svg lucideCheck [size]="15" aria-hidden="true"></svg>
                              }
                              @if (categoryArtworkOf(cat); as art) {
                                <img
                                  class="cat-choice-art"
                                  [src]="art"
                                  alt=""
                                  width="24"
                                  height="24"
                                />
                              } @else if (cat.icon) {
                                <oc-category-icon [icon]="cat.icon" [size]="16" />
                              }
                              <bdi>{{ cat.name }}</bdi>
                            </button>
                          }
                        </div>
                      }

                      @if (submitted() && selectedCategoryIds().length === 0) {
                        <p role="alert" class="field-err" data-testid="composer-categories-error">
                          {{ 'memories.categoriesRequirement' | t }}
                        </p>
                      }
                    </section>

                    <section
                      class="book-page"
                      aria-labelledby="composer-tags-heading"
                      data-testid="composer-tags-section"
                    >
                      <div class="page-section-head">
                        <oc-memory-craft-emblem kind="tags" />
                        <h2 id="composer-tags-heading" class="section-title">
                          {{ 'memories.sectionTags' | t }}
                        </h2>
                      </div>

                      <div class="inline-add-row">
                        <label class="oc-sr" for="composer-tag-input">
                          {{ 'memories.tagsInputLabel' | t }}
                        </label>
                        <input
                          id="composer-tag-input"
                          type="text"
                          class="text-input"
                          data-testid="composer-tag-input"
                          [value]="tagDraft()"
                          [placeholder]="'memories.tagsInputPlaceholder' | t"
                          [attr.maxlength]="100"
                          (input)="onTagInput($event)"
                          (keydown.enter)="addTagFromInput($event)"
                        />
                        <button
                          ocButton
                          type="button"
                          variant="secondary"
                          data-testid="composer-tag-add"
                          [blocked]="!tagDraft().trim() || tags().length >= maxTags"
                          (click)="addTagFromInput()"
                        >
                          <svg lucidePlus [size]="16" aria-hidden="true"></svg>
                          {{ 'memories.tagsAddAction' | t }}
                        </button>
                      </div>

                      @if (tagHint()) {
                        <p class="paper-muted" role="status">{{ tagHint() }}</p>
                      }

                      @if (tagSuggestions().length) {
                        <div
                          class="oc-row suggestions-row"
                          role="group"
                          [attr.aria-label]="'memories.tagsSuggestionsLabel' | t"
                          data-testid="composer-tag-suggestions"
                        >
                          <span class="paper-muted"
                            >{{ 'memories.tagsSuggestionsLabel' | t }}:</span
                          >
                          @for (sug of tagSuggestions(); track sug.id) {
                            <button
                              type="button"
                              class="oc-chip"
                              [attr.data-testid]="'tag-suggestion-' + sug.id"
                              (click)="addTagValue(sug.name)"
                            >
                              <bdi>{{ sug.name }}</bdi>
                            </button>
                          }
                        </div>
                      }

                      @if (tags().length) {
                        <div class="oc-row selected-tags" data-testid="composer-selected-tags">
                          @for (tag of tags(); track tag) {
                            <oc-chip
                              [label]="tag"
                              [removeLabel]="'memories.tagsRemoveLabel' | t: { tag: tag }"
                              (remove)="removeTag(tag)"
                            />
                          }
                        </div>
                      }
                    </section>
                  </div>
                }

                <!-- Page 4: Additional Media, External Links & Readiness Seal -->
                @case (3) {
                  <div class="book-spread">
                    <section
                      class="book-page"
                      aria-labelledby="composer-extras-heading"
                      data-testid="composer-extras-section"
                    >
                      <div class="page-section-head">
                        <oc-memory-craft-emblem
                          kind="extras"
                          [active]="voiceActive() || extraUploadManager.hasActiveUploads()"
                        />
                        <div class="oc-stack" style="gap: 0.15rem">
                          <h2 id="composer-extras-heading" class="section-title">
                            {{ 'memories.sectionExtras' | t }}
                          </h2>
                          <p class="paper-muted">{{ 'memories.extrasHint' | t }}</p>
                        </div>
                      </div>
                      <div class="oc-row">
                        <button
                          ocButton
                          type="button"
                          variant="secondary"
                          data-testid="composer-pick-extras"
                          [blocked]="extraItems().length >= maxExtras"
                          (click)="openExtrasPicker()"
                        >
                          {{ 'memories.extrasChooseLibrary' | t }}
                        </button>
                        <button
                          ocButton
                          type="button"
                          variant="secondary"
                          data-testid="composer-toggle-extra-upload"
                          [attr.aria-expanded]="extraUploadOpen()"
                          [blocked]="extraItems().length >= maxExtras"
                          (click)="extraUploadOpen.update((v) => !v)"
                        >
                          <svg lucideUpload [size]="16" aria-hidden="true"></svg>
                          {{ 'memories.extrasUploadNew' | t }}
                        </button>
                        <button
                          ocButton
                          type="button"
                          variant="secondary"
                          data-testid="composer-toggle-voice"
                          [attr.aria-expanded]="voiceOpen()"
                          [blocked]="extraItems().length >= maxExtras"
                          (click)="voiceOpen.update((v) => !v)"
                        >
                          <svg lucideMic [size]="16" aria-hidden="true"></svg>
                          {{ 'memories.extrasRecordVoice' | t }}
                        </button>
                      </div>

                      @if (extraUploadOpen()) {
                        <oc-upload-center
                          scope="shared"
                          [manager]="extraUploadManager"
                          [accept]="allMediaAccept"
                          [compact]="true"
                          (assetReady)="onExtraUploaded($event)"
                          (viewExisting)="onExtraUploaded($event)"
                        />
                      }

                      @if (voiceOpen()) {
                        <oc-voice-recorder
                          (uploadRecording)="onVoiceRecorded($event)"
                          (activeStateChange)="voiceActive.set($event)"
                        />
                      }

                      @if (extraUploadManager.hasActiveUploads()) {
                        <oc-notice tone="warning">
                          {{ 'memories.photosPendingUploadWarning' | t }}
                        </oc-notice>
                      }

                      @if (!extraItems().length) {
                        <p class="paper-muted">{{ 'memories.extrasEmpty' | t }}</p>
                      } @else {
                        <ul class="extras-list oc-stack" data-testid="composer-extras-list">
                          @for (item of extraItems(); track item.id) {
                            <li
                              class="extra-row oc-row oc-between"
                              [attr.data-testid]="'extra-' + item.id"
                            >
                              <div class="oc-row">
                                <span class="extra-icon" aria-hidden="true">
                                  @if (item.kind === 'video') {
                                    <svg lucideFilm [size]="18"></svg>
                                  } @else if (item.voice) {
                                    <svg lucideMic [size]="18"></svg>
                                  } @else if (item.kind === 'audio') {
                                    <svg lucideMusic [size]="18"></svg>
                                  } @else {
                                    <svg lucideFileText [size]="18"></svg>
                                  }
                                </span>
                                <span>
                                  <bdi>{{ extraLabel(item) }}</bdi>
                                </span>
                              </div>
                              <button
                                ocButton
                                type="button"
                                variant="ghost"
                                [attr.data-testid]="'extra-remove-' + item.id"
                                [iconLabel]="'memories.extrasRemove' | t"
                                (click)="removeExtra(item.id)"
                              >
                                <svg lucideTrash2 [size]="16" aria-hidden="true"></svg>
                              </button>
                            </li>
                          }
                        </ul>
                      }
                    </section>

                    <section
                      class="book-page"
                      aria-labelledby="composer-links-heading"
                      data-testid="composer-links-section"
                    >
                      <div class="page-section-head">
                        <oc-memory-craft-emblem kind="links" />
                        <div class="oc-stack" style="gap: 0.15rem">
                          <h2 id="composer-links-heading" class="section-title">
                            {{ 'memories.sectionLinks' | t }}
                          </h2>
                          <p class="paper-muted">{{ 'memories.linksHint' | t }}</p>
                        </div>
                      </div>

                      <div class="inline-add-row">
                        <label class="oc-sr" for="composer-link-input">
                          {{ 'memories.linksInputLabel' | t }}
                        </label>
                        <input
                          id="composer-link-input"
                          type="url"
                          dir="ltr"
                          class="text-input"
                          data-testid="composer-link-input"
                          [value]="linkDraft()"
                          [placeholder]="'memories.linksInputPlaceholder' | t"
                          (input)="onLinkInput($event)"
                          (keydown.enter)="addLink($event)"
                        />
                        <button
                          ocButton
                          type="button"
                          variant="secondary"
                          data-testid="composer-link-add"
                          [blocked]="!linkDraft().trim() || links().length >= maxLinks"
                          (click)="addLink()"
                        >
                          <svg lucidePlus [size]="16" aria-hidden="true"></svg>
                          {{ 'memories.linksAddAction' | t }}
                        </button>
                      </div>

                      @if (linkError()) {
                        <p role="alert" class="field-err" data-testid="composer-link-error">
                          {{ linkError() }}
                        </p>
                      }

                      @if (links().length) {
                        <ul class="extras-list oc-stack" data-testid="composer-links-list">
                          @for (url of links(); track url) {
                            <li class="extra-row oc-row oc-between">
                              <div class="oc-row link-item-info">
                                <span class="provider-pill">{{ linkProviderLabel(url) | t }}</span>
                                <span dir="ltr" class="link-url"
                                  ><bdi>{{ url }}</bdi></span
                                >
                              </div>
                              <button
                                ocButton
                                type="button"
                                variant="ghost"
                                [iconLabel]="'memories.linksRemoveLabel' | t"
                                (click)="removeLink(url)"
                              >
                                <svg lucideTrash2 [size]="16" aria-hidden="true"></svg>
                              </button>
                            </li>
                          }
                        </ul>
                      }

                      <div class="readiness-seal">
                        <strong class="section-title">{{
                          'memories.composerReadinessTitle' | t
                        }}</strong>
                        <button
                          type="button"
                          class="readiness-item"
                          [class.is-ready]="isStepComplete(0)"
                          (click)="goToStep(0)"
                        >
                          <span>{{ 'memories.composerStepStory' | t }}</span>
                          <span>{{ isStepComplete(0) ? '✓' : '•' }}</span>
                        </button>
                        <button
                          type="button"
                          class="readiness-item"
                          [class.is-ready]="isStepComplete(1)"
                          (click)="goToStep(1)"
                        >
                          <span>{{ 'memories.composerStepPhotos' | t }}</span>
                          <span>{{ isStepComplete(1) ? '✓' : '•' }}</span>
                        </button>
                        <button
                          type="button"
                          class="readiness-item"
                          [class.is-ready]="isStepComplete(2)"
                          (click)="goToStep(2)"
                        >
                          <span>{{ 'memories.composerStepCategories' | t }}</span>
                          <span>{{ isStepComplete(2) ? '✓' : '•' }}</span>
                        </button>
                      </div>
                    </section>
                  </div>
                }
              }
            </div>
          </div>

          <!-- Book Clasp Navigation & Submit Bar -->
          <footer class="composer-footer">
            <div class="page-turn-controls">
              <button
                type="button"
                class="book-turn-btn"
                data-testid="composer-prev-page"
                [disabled]="step() === 0"
                (click)="turnStep(-1)"
              >
                <svg lucideChevronLeft [size]="16" class="oc-direction" aria-hidden="true"></svg>
                <span>{{ 'common.previous' | t }}</span>
              </button>
              <span class="page-step-label" role="status">
                {{ 'memories.pageOf' | t: { page: numericOf(step() + 1), total: numericOf(4) } }}
              </span>
              <button
                type="button"
                class="book-turn-btn"
                data-testid="composer-next-page"
                [disabled]="step() === 3"
                (click)="turnStep(1)"
              >
                <span>{{ 'common.next' | t }}</span>
                <svg lucideChevronRight [size]="16" class="oc-direction" aria-hidden="true"></svg>
              </button>
            </div>

            <div class="submit-actions">
              <button
                ocButton
                type="button"
                variant="secondary"
                data-testid="composer-cancel"
                [blocked]="saving()"
                (click)="navigateBack()"
              >
                {{ 'memories.cancelAction' | t }}
              </button>
              <button
                ocButton
                kind="submit"
                data-testid="composer-submit"
                [loading]="saving()"
                [blocked]="saving() || hasPendingUploads() || replayed()"
              >
                {{ submitLabel() | t }}
              </button>
            </div>
          </footer>
        </form>
      }
    </div>

    <oc-media-picker-dialog
      #photoPicker
      mode="multiple"
      [allowedTypes]="['photo']"
      [maxSelection]="maxPhotos"
      [allowUpload]="true"
      (confirmed)="onPhotosPicked($event)"
    />

    <oc-media-picker-dialog
      #extrasPicker
      mode="multiple"
      [allowedTypes]="['video', 'audio', 'voice', 'attachment']"
      [maxSelection]="maxExtras"
      [allowUpload]="true"
      (confirmed)="onExtrasPicked($event)"
    />

    <oc-category-form-dialog #inlineCategoryDialog (saved)="onInlineCategorySaved($event)" />

    <oc-modal
      #leaveModal
      [heading]="'memories.unsavedTitle' | t"
      [closeLabel]="'common.close' | t"
      [cancelLabel]="'memories.unsavedStay' | t"
      [confirmLabel]="'memories.unsavedDiscard' | t"
      [danger]="true"
      (confirmed)="resolveLeave(true)"
      (closed)="resolveLeave(false)"
    >
      <p>{{ 'memories.unsavedBody' | t }}</p>
    </oc-modal>
  `,
})
export class MemoryComposerPage implements OnInit, OnDestroy, HasUnsavedChanges {
  private readonly memoriesDomain = inject(MemoriesDomain);
  private readonly categoriesDomain = inject(CategoriesDomain);
  private readonly tagsDomain = inject(TagsDomain);
  private readonly media = inject(MediaDomain);
  private readonly handoff = inject(MemoryComposerHandoff);
  private readonly lifecycle = inject(Lifecycle);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18n);

  private readonly photoPicker = viewChild.required<MediaPickerDialogComponent>('photoPicker');
  private readonly extrasPicker = viewChild.required<MediaPickerDialogComponent>('extrasPicker');
  private readonly inlineCategoryDialog =
    viewChild.required<CategoryFormDialogComponent>('inlineCategoryDialog');
  private readonly leaveModal = viewChild.required<Modal>('leaveModal');

  protected readonly maxPhotos = MEMORY_MAX_PHOTOS;
  protected readonly maxTags = MEMORY_MAX_TAGS;
  protected readonly maxExtras = MEMORY_MAX_EXTRAS;
  protected readonly maxLinks = MEMORY_MAX_LINKS;
  protected readonly photoAccept = PHOTO_ACCEPT;
  protected readonly allMediaAccept = MEDIA_ACCEPT;

  protected readonly photoUploadManager = this.media.createUploadManager();
  protected readonly extraUploadManager = this.media.createUploadManager();

  protected readonly step = signal<0 | 1 | 2 | 3>(0);
  protected readonly curl = signal<PageCurlEvent | null>(null);
  private curlSeq = 0;

  protected readonly bookTabs: readonly { index: 0 | 1 | 2 | 3; label: MessageKey }[] = [
    { index: 0, label: 'memories.composerStepStory' },
    { index: 1, label: 'memories.composerStepPhotos' },
    { index: 2, label: 'memories.composerStepCategories' },
    { index: 3, label: 'memories.composerStepKeepsakes' },
  ];

  protected readonly liveTitle = signal('');
  protected readonly liveDate = signal(todayCivilDate());
  protected readonly liveLocation = signal('');
  protected readonly liveDescription = signal('');

  protected readonly liveCoverPhoto = computed(() => {
    const pid = this.primaryPhotoId() ?? this.photoIds()[0];
    return pid ? this.previewOf(pid) : null;
  });

  protected readonly firstSelectedCategory = computed(() => {
    const chosen = new Set(this.selectedCategoryIds());
    return this.allCategories().find((c) => chosen.has(c.id)) ?? null;
  });

  protected goToStep(target: 0 | 1 | 2 | 3): void {
    const cur = this.step();
    if (target === cur) return;
    this.curl.set({ seq: ++this.curlSeq, direction: target > cur ? 'forward' : 'backward' });
    this.step.set(target);
  }

  protected turnStep(delta: 1 | -1): void {
    const next = Math.max(0, Math.min(3, this.step() + delta)) as 0 | 1 | 2 | 3;
    this.goToStep(next);
  }

  protected isStepComplete(index: 0 | 1 | 2 | 3): boolean {
    switch (index) {
      case 0:
        return this.liveTitle().trim().length > 0 && this.liveDate().trim().length > 0;
      case 1:
        return this.photoIds().length > 0 && !!this.primaryPhotoId();
      case 2:
        return this.selectedCategoryIds().length > 0;
      case 3:
        return this.extraItems().length > 0 || this.links().length > 0;
    }
  }

  protected isStepMissing(index: 0 | 1 | 2 | 3): boolean {
    return index < 3 && !this.isStepComplete(index);
  }

  protected formatCivil(value: string): string {
    try {
      return this.i18n.civil(value);
    } catch {
      return value;
    }
  }

  private syncLivePreview(): void {
    const raw = this.form.getRawValue();
    this.liveTitle.set(raw.title);
    this.liveDate.set(raw.date);
    this.liveLocation.set(raw.location);
    this.liveDescription.set(raw.description);
  }

  protected readonly mode = signal<ComposerMode>('create');
  protected readonly memoryId = signal<string | null>(null);
  protected readonly memoryVersion = signal(0);
  protected readonly returnToMedia = signal(false);
  protected readonly seededFromMediaCount = signal(0);

  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly notFound = signal(false);
  protected readonly saving = signal(false);
  protected readonly submitted = signal(false);
  protected readonly dirty = signal(false);
  protected readonly saveBanner = signal('');
  protected readonly saveBannerTone = signal<'danger' | 'warning' | 'info'>('danger');
  protected readonly voiceActive = signal(false);

  protected readonly photoUploadOpen = signal(false);
  protected readonly extraUploadOpen = signal(false);
  protected readonly voiceOpen = signal(false);

  protected readonly allCategories = signal<readonly CategoryModel[]>([]);
  protected readonly hiddenSummaries = signal<readonly CategorySummaryModel[]>([]);
  protected readonly categorySearch = signal('');
  protected readonly selectedCategoryIds = signal<readonly string[]>([]);

  protected readonly photoIds = signal<readonly string[]>([]);
  private readonly chosenPrimary = signal<string | null>(null);
  protected readonly primaryPhotoId = computed(() =>
    reconcilePrimaryPhoto(this.photoIds(), this.chosenPrimary()),
  );
  protected readonly extraItems = signal<readonly ExtraItemInfo[]>([]);
  protected readonly tags = signal<readonly string[]>([]);
  protected readonly tagDraft = signal('');
  protected readonly tagHint = signal('');
  protected readonly tagSuggestions = signal<readonly TagModel[]>([]);
  protected readonly links = signal<readonly string[]>([]);
  protected readonly linkDraft = signal('');
  protected readonly linkError = signal('');

  protected readonly conflictState = signal<{
    server: MemoryViewModel;
    diffs: readonly MemoryFieldDifference[];
  } | null>(null);

  protected readonly form = new FormGroup({
    title: new FormControl('', {
      nonNullable: true,
      validators: [trimmedTextValidator(200, true)],
    }),
    date: new FormControl(todayCivilDate(), {
      nonNullable: true,
      validators: [civilDateValidator()],
    }),
    latitude: new FormControl<number | null>(null),
    longitude: new FormControl<number | null>(null),
    location: new FormControl('', {
      nonNullable: true,
      validators: [trimmedTextValidator(500, false)],
    }),
    description: new FormControl('', {
      nonNullable: true,
      validators: [trimmedTextValidator(20_000, false)],
    }),
  });

  private readonly photoPreviews = signal<Readonly<Record<string, string>>>({});
  private readonly tagQuery$ = new Subject<string>();
  private readonly pendingTicket = signal<CommandTicket<MemoryReceiptModel> | null>(null);
  private readonly replayed = signal(false);
  private attempted = false;
  private pendingTicketSignature = '';
  private leaveResolver: ((allow: boolean) => void) | null = null;
  private skipGuard = false;
  private readonly subs = new Set<Subscription>();
  private readonly unregisterLifecycle: () => void;

  protected readonly pageHeading = computed<MessageKey>(() => {
    if (this.mode() === 'edit') return 'memories.composerEditTitle';
    if (this.mode() === 'grouping-accept') return 'memories.composerGroupTitle';
    return 'memories.composerCreateTitle';
  });

  protected readonly submitLabel = computed<MessageKey>(() => {
    if (this.saving()) return 'memories.submitting';
    if (this.mode() === 'edit') return 'memories.submitUpdate';
    if (this.mode() === 'grouping-accept') return 'memories.submitAcceptGroup';
    return 'memories.submitCreate';
  });

  protected readonly needsPrimarySelection = computed(
    () => this.photoIds().length > 1 && !this.primaryPhotoId(),
  );

  protected readonly hasPendingUploads = computed(
    () =>
      this.photoUploadManager.hasActiveUploads() ||
      this.extraUploadManager.hasActiveUploads() ||
      this.voiceActive(),
  );

  protected readonly canRetryPendingTicket = computed(
    () => !!this.pendingTicket() && !this.saving() && !this.replayed() && !this.hasPendingUploads(),
  );

  protected readonly filteredSelectableCategories = computed(() => {
    const q = this.categorySearch().trim().toLowerCase();
    const visible = this.allCategories().filter((c) => !c.hidden);
    if (!q) return visible;
    return visible.filter((c) => c.name.toLowerCase().includes(q));
  });

  protected readonly preservedHiddenCategories = computed(() => {
    const selected = new Set(this.selectedCategoryIds());
    const knownHidden = this.allCategories()
      .filter((c) => c.hidden && selected.has(c.id))
      .map((c) => ({ id: c.id, name: c.name, icon: c.icon, color: c.color, hidden: true }));
    const knownIds = new Set(knownHidden.map((c) => c.id));
    for (const s of this.hiddenSummaries()) {
      if (selected.has(s.id) && !knownIds.has(s.id)) {
        knownHidden.push({
          id: s.id,
          name: s.name,
          icon: s.icon ?? null,
          color: s.color ?? null,
          hidden: true,
        });
      }
    }
    return knownHidden;
  });

  constructor() {
    this.unregisterLifecycle = this.lifecycle.register(() => {
      this.discardTicket();
      this.cancelSubs();
      this.photoUploadManager.dispose();
      this.extraUploadManager.dispose();
    });
  }

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.mode.set('edit');
      this.memoryId.set(idParam);
    } else {
      const seed = this.handoff.consumeSeed();
      if (seed) {
        this.returnToMedia.set(!!seed.returnToMedia);
        this.photoIds.set(seed.photos.slice(0, MEMORY_MAX_PHOTOS));
        this.chosenPrimary.set(null);
        this.hydratePhotoPreviews(this.photoIds());
        if (seed.mode === 'grouping-accept') {
          this.mode.set('grouping-accept');
          if (seed.suggestedDate) {
            this.form.controls.date.setValue(seed.suggestedDate);
          }
        } else {
          this.seededFromMediaCount.set(seed.photos.length);
        }
        this.dirty.set(true);
      }
    }

    const formSub = this.form.valueChanges.subscribe(() => {
      this.syncLivePreview();
      this.dirty.set(true);
      this.invalidateTicketIfChanged();
    });
    this.syncLivePreview();
    this.track(formSub);

    const tagSub = this.tagQuery$
      .pipe(
        debounceTime(200),
        distinctUntilChanged(),
        switchMap((term) => (term.trim() ? this.tagsDomain.suggestions(term) : of([]))),
      )
      .subscribe({
        next: (rows) => {
          const currentKeys = new Set(this.tags().map(normalizeTagKey));
          this.tagSuggestions.set(rows.filter((r) => !currentKeys.has(normalizeTagKey(r.name))));
        },
        error: () => this.tagSuggestions.set([]),
      });
    this.track(tagSub);

    this.loadInitialData();
  }

  @HostListener('window:beforeunload', ['$event'])
  onBeforeUnload(event: BeforeUnloadEvent): void {
    if (!this.skipGuard && (this.dirty() || this.hasPendingUploads())) {
      event.preventDefault();
    }
  }

  canDeactivate(): boolean | Promise<boolean> {
    if (this.skipGuard || (!this.dirty() && !this.hasPendingUploads())) {
      return true;
    }
    this.leaveModal().open();
    return new Promise<boolean>((resolve) => {
      this.leaveResolver = resolve;
    });
  }

  protected resolveLeave(allow: boolean): void {
    if (!this.leaveResolver) return;
    const resolver = this.leaveResolver;
    this.leaveResolver = null;
    if (allow) {
      this.photoUploadManager.dispose();
      this.extraUploadManager.dispose();
    }
    resolver(allow);
  }

  protected loadInitialData(): void {
    this.loading.set(true);
    this.loadError.set(false);
    this.notFound.set(false);

    const catSub = this.categoriesDomain.list().subscribe({
      next: (cats) => {
        this.allCategories.set(cats);
        const catImages = cats.map((c) => c.image).filter((id): id is string => !!id);
        if (catImages.length) this.hydratePhotoPreviews(catImages);
        const editId = this.memoryId();
        if (editId) {
          this.loadExistingMemory(editId);
        } else {
          this.loading.set(false);
        }
      },
      error: () => {
        this.loadError.set(true);
        this.loading.set(false);
      },
    });
    this.track(catSub);
  }

  protected numericOf(value: number | string): number {
    return memoryNumeric(value);
  }

  protected categoryArtworkOf(cat: CategoryModel): string | null {
    if (cat.image) {
      const url = this.photoPreviews()[cat.image];
      if (url) return localPreview(url);
    }
    if (cat.representative && cat.representative.startsWith('data:image/png;base64,')) {
      const resolved = this.categoriesDomain.resolveInlineArtwork(cat.representative);
      if (resolved) return localPreview(resolved);
    }
    return null;
  }

  protected inputValue(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected diffFieldLabel(field: MemoryDiffField): MessageKey {
    return DIFF_LABELS[field];
  }

  protected titleError(): string {
    const ctrl = this.form.controls.title;
    if (!this.submitted() && !ctrl.touched && !ctrl.dirty) return '';
    if (ctrl.errors?.['server']?.length) return String(ctrl.errors['server'][0]);
    if (ctrl.errors?.['required']) return this.i18n.t('memories.fieldTitleRequired');
    if (ctrl.errors?.['maxLength']) return this.i18n.t('memories.fieldTitleMax');
    return '';
  }

  protected dateError(): string {
    const ctrl = this.form.controls.date;
    if (!this.submitted() && !ctrl.touched && !ctrl.dirty) return '';
    if (!ctrl.value.trim() || ctrl.errors?.['civilDate']) {
      return this.i18n.t('memories.fieldDateRequired');
    }
    return '';
  }

  protected locationError(): string {
    const ctrl = this.form.controls.location;
    if (!this.submitted() && !ctrl.touched && !ctrl.dirty) return '';
    if (ctrl.errors?.['maxLength']) return this.i18n.t('memories.fieldLocationMax');
    return '';
  }

  protected descriptionError(): string {
    const ctrl = this.form.controls.description;
    if (!this.submitted() && !ctrl.touched && !ctrl.dirty) return '';
    if (ctrl.errors?.['maxLength']) return this.i18n.t('memories.fieldDescriptionMax');
    return '';
  }

  // --- Photos ---

  protected openPhotoPicker(): void {
    this.photoPicker().open(this.photoIds());
  }

  protected onPhotosPicked(refs: readonly MediaAssetRef[]): void {
    const merged = Array.from(
      new Set([...this.photoIds(), ...refs.filter((r) => r.kind === 'photo').map((r) => r.id)]),
    ).slice(0, MEMORY_MAX_PHOTOS);
    this.updatePhotos(merged);
  }

  protected onPhotoUploaded(assetId: string): void {
    if (this.photoIds().includes(assetId) || this.photoIds().length >= MEMORY_MAX_PHOTOS) return;
    this.updatePhotos([...this.photoIds(), assetId]);
  }

  protected selectPrimary(photoId: string): void {
    if (!this.photoIds().includes(photoId)) return;
    this.chosenPrimary.set(photoId);
    this.markModified();
  }

  protected movePhoto(from: number, to: number): void {
    const next = reorderMemoryPhotos(this.photoIds(), from, to);
    this.photoIds.set(next);
    this.markModified();
  }

  protected removePhoto(photoId: string): void {
    const next = this.photoIds().filter((id) => id !== photoId);
    this.updatePhotos(next);
  }

  protected previewOf(photoId: string): string | null {
    const raw = this.photoPreviews()[photoId];
    return raw ? localPreview(raw) : null;
  }

  // --- Categories ---

  protected isCategorySelected(id: string): boolean {
    return this.selectedCategoryIds().includes(id);
  }

  protected toggleCategory(id: string): void {
    const current = this.selectedCategoryIds();
    if (current.includes(id)) {
      this.selectedCategoryIds.set(current.filter((x) => x !== id));
    } else if (current.length < MEMORY_MAX_CATEGORIES) {
      this.selectedCategoryIds.set([...current, id]);
    }
    this.markModified();
  }

  protected openInlineCategoryDialog(): void {
    const nextPos = this.allCategories().reduce(
      (max, c) => Math.max(max, categoryNumeric(c.position) + 1),
      0,
    );
    this.inlineCategoryDialog().openCreate(this.allCategories(), nextPos);
  }

  protected onInlineCategorySaved(event: CategorySavedEvent): void {
    const sub = this.categoriesDomain.list().subscribe({
      next: (cats) => {
        this.allCategories.set(cats);
        if (!this.selectedCategoryIds().includes(event.id)) {
          this.selectedCategoryIds.update((cur) => [...cur, event.id]);
          this.markModified();
        }
      },
      error: () => {
        /* keep current categories */
      },
    });
    this.track(sub);
  }

  // --- Tags ---

  protected onTagInput(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.tagDraft.set(val);
    this.tagHint.set('');
    this.tagQuery$.next(val);
  }

  protected addTagFromInput(event?: Event): void {
    event?.preventDefault();
    this.addTagValue(this.tagDraft());
  }

  protected addTagValue(raw: string): void {
    const cleaned = cleanTagText(raw);
    if (!cleaned) return;
    if (cleaned.length > 100) {
      this.tagHint.set(this.i18n.t('memories.tagsMaxLength'));
      return;
    }
    if (this.tags().length >= MEMORY_MAX_TAGS) {
      this.tagHint.set(this.i18n.t('memories.tagsLimitHint'));
      return;
    }
    const key = normalizeTagKey(cleaned);
    if (!key) return;
    if (this.tags().some((t) => normalizeTagKey(t) === key)) {
      this.tagHint.set(this.i18n.t('memories.tagsDuplicateHint'));
      return;
    }
    this.tags.update((cur) => [...cur, cleaned]);
    this.tagDraft.set('');
    this.tagHint.set('');
    this.tagSuggestions.set([]);
    this.markModified();
  }

  protected removeTag(tag: string): void {
    const key = normalizeTagKey(tag);
    this.tags.update((cur) => cur.filter((t) => normalizeTagKey(t) !== key));
    this.markModified();
  }

  // --- Additional Media ---

  protected openExtrasPicker(): void {
    this.extrasPicker().open(this.extraItems().map((x) => x.id));
  }

  protected onExtrasPicked(refs: readonly MediaAssetRef[]): void {
    const existing = new Map(this.extraItems().map((x) => [x.id, x]));
    for (const ref of refs) {
      if (existing.size >= MEMORY_MAX_EXTRAS) break;
      if (!existing.has(ref.id)) {
        existing.set(ref.id, {
          id: ref.id,
          kind: ref.kind,
          voice: ref.voice,
          mime: ref.mime,
        });
      }
    }
    this.extraItems.set(Array.from(existing.values()));
    this.markModified();
  }

  protected onExtraUploaded(assetId: string): void {
    if (
      this.extraItems().some((x) => x.id === assetId) ||
      this.extraItems().length >= MEMORY_MAX_EXTRAS
    ) {
      return;
    }
    const sub = this.media.metadata(assetId).subscribe({
      next: (meta) => {
        const mime = meta.mime.toLowerCase();
        const kind: ExtraItemInfo['kind'] = mime.startsWith('video/')
          ? 'video'
          : mime.startsWith('audio/')
            ? 'audio'
            : mime.startsWith('image/')
              ? 'photo'
              : 'attachment';
        this.extraItems.update((cur) => [
          ...cur,
          { id: assetId, kind, voice: false, mime: meta.mime },
        ]);
        this.markModified();
      },
      error: () => {
        this.extraItems.update((cur) => [
          ...cur,
          { id: assetId, kind: 'attachment', voice: false, mime: '' },
        ]);
        this.markModified();
      },
    });
    this.track(sub);
  }

  protected onVoiceRecorded(recording: VoiceRecordingResult): void {
    this.extraUploadOpen.set(true);
    this.voiceOpen.set(false);
    this.voiceActive.set(false);
    void this.extraUploadManager.addFiles([recording.file], 'shared', {
      voiceSeconds: recording.durationSeconds,
    });
  }

  protected removeExtra(id: string): void {
    this.extraItems.update((cur) => cur.filter((x) => x.id !== id));
    this.markModified();
  }

  protected extraLabel(item: ExtraItemInfo): string {
    const kindKey: MessageKey =
      item.kind === 'video'
        ? 'media.kindVideo'
        : item.voice
          ? 'media.kindVoice'
          : item.kind === 'audio'
            ? 'media.kindAudio'
            : item.kind === 'photo'
              ? 'media.kindPhoto'
              : 'media.kindAttachment';
    return this.i18n.t('media.itemTitle', {
      kind: this.i18n.t(kindKey),
      code: shortAssetCode(item.id),
    });
  }

  // --- External Links ---

  protected onLinkInput(event: Event): void {
    this.linkDraft.set((event.target as HTMLInputElement).value);
    this.linkError.set('');
  }

  protected addLink(event?: Event): void {
    event?.preventDefault();
    if (this.links().length >= MEMORY_MAX_LINKS) {
      this.linkError.set(this.i18n.t('memories.linksLimit'));
      return;
    }
    const check = validateExternalMediaUrl(this.linkDraft());
    if (!check.valid || !check.normalizedUrl) {
      const key: MessageKey =
        check.error === 'external.httpsRequired'
          ? 'memories.linksHttpsRequired'
          : check.error === 'external.credentialsForbidden'
            ? 'memories.linksCredentialsForbidden'
            : 'memories.linksInvalid';
      this.linkError.set(this.i18n.t(key));
      return;
    }
    const normalized = check.normalizedUrl;
    if (this.links().includes(normalized)) {
      this.linkError.set(this.i18n.t('memories.linksDuplicate'));
      return;
    }
    this.links.update((cur) => [...cur, normalized]);
    this.linkDraft.set('');
    this.linkError.set('');
    this.markModified();
  }

  protected removeLink(url: string): void {
    this.links.update((cur) => cur.filter((x) => x !== url));
    this.markModified();
  }

  protected linkProviderLabel(url: string): MessageKey {
    const res = validateExternalMediaUrl(url);
    return PROVIDER_LABELS[res.provider ?? 'https'];
  }

  // --- Submit & Reconciliation ---

  protected submit(): void {
    if (this.saving() || this.hasPendingUploads() || this.replayed()) return;
    this.submitted.set(true);
    this.saveBanner.set('');
    this.form.markAllAsTouched();

    if (!this.isDraftValid()) {
      this.saveBannerTone.set('danger');
      this.saveBanner.set(this.i18n.t('memories.validationSummary'));
      if (this.form.invalid || !this.form.controls.date.value.trim()) {
        this.goToStep(0);
      } else if (
        this.photoIds().length === 0 ||
        !reconcilePrimaryPhoto(this.photoIds(), this.primaryPhotoId())
      ) {
        this.goToStep(1);
      } else if (this.selectedCategoryIds().length === 0) {
        this.goToStep(2);
      }
      return;
    }

    const content = this.buildPayload();
    if (this.mode() === 'edit') {
      this.saveEdit(content, this.memoryVersion());
      return;
    }

    const sig = JSON.stringify(content);
    if (!this.pendingTicket() || this.pendingTicketSignature !== sig) {
      this.discardTicket();
      this.pendingTicket.set(
        this.mode() === 'grouping-accept'
          ? this.memoriesDomain.prepareAcceptGrouping(content)
          : this.memoriesDomain.prepareCreate(content),
      );
      this.pendingTicketSignature = sig;
    }
    this.sendTicket();
  }

  protected retryPendingTicket(): void {
    if (!this.canRetryPendingTicket() || !this.isDraftValid()) return;
    this.saveBanner.set('');
    this.sendTicket();
  }

  protected retryDraftAgainstLatest(): void {
    const conflict = this.conflictState();
    if (!conflict || this.saving() || this.hasPendingUploads() || !this.isDraftValid()) return;
    const latestVersion = memoryNumeric(conflict.server.version);
    this.memoryVersion.set(latestVersion);
    this.conflictState.set(null);
    this.saveBanner.set('');
    this.saveEdit(this.buildPayload(), latestVersion);
  }

  protected acceptServerVersion(): void {
    const conflict = this.conflictState();
    if (!conflict) return;
    this.applyMemoryToForm(conflict.server);
    this.conflictState.set(null);
    this.saveBanner.set('');
    this.dirty.set(false);
  }

  protected navigateBack(): void {
    if (this.returnToMedia()) {
      void this.router.navigate(['/app/media']);
    } else if (this.mode() === 'edit' && this.memoryId()) {
      void this.router.navigate(['/app/memories', this.memoryId()]);
    } else {
      void this.router.navigate(['/app/memories']);
    }
  }

  private sendTicket(): void {
    const ticket = this.pendingTicket();
    if (!ticket || this.replayed()) return;
    this.replayed.set(this.attempted);
    this.attempted = true;
    this.saving.set(true);
    const sub = ticket.send().subscribe({
      next: (receipt) => {
        this.saving.set(false);
        this.pendingTicket.set(null);
        this.attempted = false;
        this.replayed.set(false);
        this.pendingTicketSignature = '';
        this.dirty.set(false);
        this.skipGuard = true;
        void this.router.navigate(['/app/memories', receipt.id]);
      },
      error: (err: unknown) => {
        this.saving.set(false);
        const mapped = mapApiError(err);
        if (mapped.status === 0 || mapped.status >= 500) {
          // Keep pendingTicket intact for safe replay with the exact same operation UUID.
          this.saveBannerTone.set('warning');
          this.saveBanner.set(
            this.i18n.t(
              this.replayed() ? 'memories.saveOperationConflict' : 'memories.saveNetworkRetry',
            ),
          );
          return;
        }
        this.discardTicket();
        if (mapped.kind === 'operation-conflict') {
          this.saveBannerTone.set('warning');
          this.saveBanner.set(this.i18n.t('memories.saveOperationConflict'));
          return;
        }
        const fieldMsgs = applyFieldErrors(this.form, mapped);
        this.saveBannerTone.set('danger');
        this.saveBanner.set(fieldMsgs[0] ?? mapped.title ?? this.i18n.t(fallbackErrorKey(mapped)));
      },
    });
    this.track(sub);
  }

  private saveEdit(content: MemoryContentModel, version: number): void {
    const id = this.memoryId();
    if (!id) return;
    this.saving.set(true);
    const sub = this.memoriesDomain.update(id, version, content).subscribe({
      next: (receipt) => {
        this.saving.set(false);
        this.memoryVersion.set(memoryNumeric(receipt.version));
        this.dirty.set(false);
        this.skipGuard = true;
        void this.router.navigate(['/app/memories', receipt.id]);
      },
      error: (err: unknown) => {
        this.saving.set(false);
        const mapped = mapApiError(err);
        if (mapped.status === 409) {
          this.loadConflictLatest(id, content);
          return;
        }
        const fieldMsgs = applyFieldErrors(this.form, mapped);
        this.saveBannerTone.set('danger');
        this.saveBanner.set(fieldMsgs[0] ?? mapped.title ?? this.i18n.t(fallbackErrorKey(mapped)));
      },
    });
    this.track(sub);
  }

  private loadConflictLatest(id: string, draft: MemoryContentModel): void {
    const sub = this.memoriesDomain.get(id).subscribe({
      next: (server) => {
        this.conflictState.set({
          server,
          diffs: diffMemoryChanges(draft, server.content),
        });
      },
      error: () => {
        this.saveBannerTone.set('warning');
        this.saveBanner.set(this.i18n.t('errors.conflict'));
      },
    });
    this.track(sub);
  }

  private loadExistingMemory(id: string): void {
    const sub = this.memoriesDomain.get(id).subscribe({
      next: (view) => {
        this.applyMemoryToForm(view);
        this.dirty.set(false);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        const mapped = mapApiError(err);
        this.loading.set(false);
        if (mapped.status === 404 || mapped.status === 403) {
          this.notFound.set(true);
        } else {
          this.loadError.set(true);
        }
      },
    });
    this.track(sub);
  }

  private applyMemoryToForm(view: MemoryViewModel): void {
    this.memoryVersion.set(memoryNumeric(view.version));
    const c = view.content;
    this.form.reset(
      {
        title: c.title,
        date: c.date,
        latitude: c.latitude == null ? null : Number(c.latitude),
        longitude: c.longitude == null ? null : Number(c.longitude),
        location: c.location ?? '',
        description: c.description ?? '',
      },
      { emitEvent: false },
    );
    const photos = [...c.photos];
    this.photoIds.set(photos);
    this.chosenPrimary.set(photos.length > 1 ? (c.primary ?? null) : null);
    this.selectedCategoryIds.set([...c.categories]);
    this.hiddenSummaries.set((view.categorySummaries ?? []).filter((s) => s.hidden));
    this.tags.set(deduplicateTags(c.tags ?? []));
    this.links.set([...(c.links ?? [])]);

    const extraById = new Map((view.extraMedia ?? []).map((a) => [a.id, a]));
    this.extraItems.set(
      (c.extras ?? []).map((id) => {
        const meta = extraById.get(id);
        const kind =
          meta?.kind === 'video' ||
          meta?.kind === 'audio' ||
          meta?.kind === 'photo' ||
          meta?.kind === 'attachment'
            ? meta.kind
            : 'attachment';
        return {
          id,
          kind,
          voice: !!meta?.voice,
          mime: meta?.mime ?? '',
        };
      }),
    );

    this.hydratePhotoPreviews(photos);
    this.syncLivePreview();
  }

  protected pin(event: MouseEvent) {
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    if (!event.detail) {
      (event.currentTarget as HTMLElement).closest('details')?.querySelector('input')?.focus();
      return;
    }
    this.form.patchValue({
      latitude: +(90 - ((event.clientY - rect.top) / rect.height) * 180).toFixed(5),
      longitude: +(((event.clientX - rect.left) / rect.width) * 360 - 180).toFixed(5),
    });
  }
  private isDraftValid(): boolean {
    const { latitude, longitude } = this.form.getRawValue();
    if (
      (latitude === null) !== (longitude === null) ||
      Math.abs(latitude ?? 0) > 90 ||
      Math.abs(longitude ?? 0) > 180
    )
      return false;
    if (this.form.invalid) return false;
    if (!this.form.controls.date.value.trim()) return false;
    const photos = this.photoIds();
    if (photos.length === 0 || photos.length > MEMORY_MAX_PHOTOS) return false;
    const primary = reconcilePrimaryPhoto(photos, this.primaryPhotoId());
    if (!primary || !photos.includes(primary)) return false;
    if (this.selectedCategoryIds().length === 0) return false;
    return true;
  }

  private buildPayload(): MemoryContentModel {
    const photos = [...this.photoIds()];
    const primary = reconcilePrimaryPhoto(photos, this.primaryPhotoId());
    const desc = this.form.controls.description.value.trim();
    const loc = this.form.controls.location.value.trim();
    const cleanTags = deduplicateTags(this.tags());
    const extras = this.extraItems().map((x) => x.id);
    const links = [...this.links()];
    return {
      title: this.form.controls.title.value.trim(),
      date: this.form.controls.date.value.trim(),
      photos,
      categories: [...this.selectedCategoryIds()],
      primary,
      description: desc || null,
      location: loc || null,
      latitude: this.form.controls.latitude.value,
      longitude: this.form.controls.longitude.value,
      tags: cleanTags.length ? cleanTags : null,
      extras: extras.length ? extras : null,
      links: links.length ? links : null,
    };
  }

  private updatePhotos(next: readonly string[]): void {
    this.photoIds.set(next);
    if (next.length < 2 || !next.includes(this.chosenPrimary() ?? '')) this.chosenPrimary.set(null);
    this.hydratePhotoPreviews(next);
    this.markModified();
  }

  private hydratePhotoPreviews(ids: readonly string[]): void {
    const existing = this.photoPreviews();
    for (const id of ids) {
      if (existing[id]) continue;
      const sub = this.media.acquirePreview(id, 'preview').subscribe({
        next: (url) => this.photoPreviews.update((cur) => ({ ...cur, [id]: url })),
        error: () => {
          /* fallback icon shown */
        },
      });
      this.track(sub);
    }
  }

  private markModified(): void {
    this.dirty.set(true);
    this.invalidateTicketIfChanged();
  }

  private invalidateTicketIfChanged(): void {
    if (!this.pendingTicket()) return;
    if (this.isDraftValid()) {
      const nextSig = JSON.stringify(this.buildPayload());
      if (nextSig !== this.pendingTicketSignature) {
        this.discardTicket();
      }
    } else {
      this.discardTicket();
    }
  }

  private discardTicket(): void {
    this.pendingTicket()?.discard();
    this.pendingTicket.set(null);
    this.attempted = false;
    this.replayed.set(false);
    this.pendingTicketSignature = '';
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
    this.discardTicket();
    this.cancelSubs();
    this.photoUploadManager.dispose();
    this.extraUploadManager.dispose();
  }
}
