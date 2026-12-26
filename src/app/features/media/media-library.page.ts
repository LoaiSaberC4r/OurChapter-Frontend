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
import { Router } from '@angular/router';
import {
  LucideCheck,
  LucideDownload,
  LucideEye,
  LucideFileText,
  LucideFilm,
  LucideImage,
  LucideInfo,
  LucideLayers,
  LucideMic,
  LucideMusic,
  LucidePlus,
  LucideRefreshCw,
  LucideSearch,
  LucideTrash2,
  LucideUpload,
  LucideX,
} from '@lucide/angular';
import { Subscription } from 'rxjs';
import type { HasUnsavedChanges } from '@core/auth/guards';
import { Lifecycle } from '@core/auth/lifecycle';
import { mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import {
  MediaDomain,
  toMediaAssetRef,
  type MediaAsset,
  type MediaFilterKind,
  type MediaProposedGroup,
  type MediaSort,
  type VoiceRecordingResult,
} from '@domains/media/index';
import { MemoryComposerHandoff } from '@domains/memories/index';
import type { Option } from '@shared/forms/fields';
import { Button } from '@shared/ui/buttons';
import { localPreview } from '@shared/ui/cards';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Menu } from '@shared/ui/menu';
import { Modal } from '@shared/ui/modal';
import { Segments } from '@shared/ui/selection';
import { MediaDeleteDialogComponent } from './media-delete-dialog.component';
import { MediaDetailsDrawerComponent } from './media-details-drawer.component';
import { MediaGroupingDialogComponent } from './media-grouping-dialog.component';
import {
  formatAssetDate,
  formatAssetDuration,
  formatAssetSize,
  mediaAssetTitle,
  mediaKindLabel,
  mediaPreviewAlt,
  triggerBlobDownload,
} from './media-helpers';
import { MediaViewerComponent } from './media-viewer.component';
import { RecentlyDeletedPanelComponent } from './recently-deleted-panel.component';
import { UploadCenterComponent } from './upload-center.component';
import { VoiceRecorderComponent } from './voice-recorder.component';

const PAGE_SIZE = 24;
const PREVIEW_CONCURRENCY = 4;
const SKELETON_COUNT = [0, 1, 2, 3, 4, 5] as const;
const FILTER_KINDS: readonly MediaFilterKind[] = [
  'all',
  'photo',
  'video',
  'audio',
  'voice',
  'attachment',
];

@Component({
  selector: 'oc-media-library-page',
  imports: [
    TranslatePipe,
    LucideUpload,
    LucideMic,
    LucideRefreshCw,
    LucideSearch,
    LucideX,
    LucideCheck,
    LucideEye,
    LucideInfo,
    LucideDownload,
    LucideTrash2,
    LucideLayers,
    LucidePlus,
    LucideImage,
    LucideFilm,
    LucideMusic,
    LucideFileText,
    Button,
    NoticeView,
    StateView,
    Segments,
    Menu,
    Modal,
    UploadCenterComponent,
    VoiceRecorderComponent,
    MediaViewerComponent,
    MediaDetailsDrawerComponent,
    MediaDeleteDialogComponent,
    MediaGroupingDialogComponent,
    RecentlyDeletedPanelComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="media-page oc-stack" data-testid="media-library-page">
      <header class="page-header oc-row oc-between">
        <div class="oc-stack heading-group">
          <h1>{{ 'media.pageTitle' | t }}</h1>
          <p class="lead">{{ 'media.pageSubtitle' | t }}</p>
        </div>

        <div class="oc-row header-actions">
          <button
            ocButton
            data-testid="toggle-upload-panel"
            [attr.aria-expanded]="uploadOpen()"
            (click)="toggleUploadPanel()"
          >
            <svg lucideUpload [size]="16" aria-hidden="true"></svg>
            {{ 'media.uploadAction' | t }}
          </button>
          <button
            ocButton
            variant="secondary"
            data-testid="toggle-voice-panel"
            [attr.aria-expanded]="voiceOpen()"
            (click)="toggleVoicePanel()"
          >
            <svg lucideMic [size]="16" aria-hidden="true"></svg>
            {{ 'media.recordVoiceAction' | t }}
          </button>
          <button
            ocButton
            variant="ghost"
            data-testid="media-refresh"
            [loading]="refreshing()"
            (click)="refresh()"
          >
            <svg lucideRefreshCw [size]="16" aria-hidden="true"></svg>
            {{ (refreshing() ? 'media.refreshing' : 'media.refreshAction') | t }}
          </button>
        </div>
      </header>

      <oc-segments
        id="media-view"
        [label]="'media.viewTabsLabel' | t"
        [options]="viewOptions()"
        [tabs]="true"
        [value]="activeView()"
        (valueChange)="switchView($event)"
      />

      @if (feedbackMessage()) {
        <oc-notice
          [tone]="feedbackTone()"
          [dismissLabel]="'common.close' | t"
          (dismiss)="feedbackMessage.set('')"
          data-testid="media-feedback"
        >
          {{ feedbackMessage() }}
        </oc-notice>
      }

      @if (uploadOpen() || uploadManager.hasActiveUploads()) {
        <oc-upload-center
          scope="shared"
          [manager]="uploadManager"
          (assetReady)="onAssetUploaded()"
          (viewExisting)="openAssetById($event)"
        />
      }

      @if (voiceOpen()) {
        <oc-voice-recorder
          (uploadRecording)="onVoiceRecordingReady($event)"
          (activeStateChange)="voiceActive.set($event)"
        />
      }

      @if (activeView() === 'library') {
        <section class="filter-bar oc-panel oc-stack" [attr.aria-label]="'media.searchLabel' | t">
          <div class="search-row">
            <label class="oc-sr" for="media-search-input">{{ 'media.searchLabel' | t }}</label>
            <input
              id="media-search-input"
              type="search"
              class="text-input search-input"
              data-testid="media-search-input"
              [value]="searchDraft()"
              [placeholder]="'media.searchPlaceholder' | t"
              (input)="onSearchInput($event)"
              (keydown.enter)="applySearch()"
            />
            <button
              ocButton
              variant="secondary"
              data-testid="media-search-submit"
              (click)="applySearch()"
            >
              <svg lucideSearch [size]="16" aria-hidden="true"></svg>
              {{ 'media.searchSubmit' | t }}
            </button>
            @if (searchDraft() || activeSearch()) {
              <button
                ocButton
                variant="ghost"
                data-testid="media-search-clear"
                [iconLabel]="'media.searchClear' | t"
                (click)="clearSearch()"
              >
                <svg lucideX [size]="18" aria-hidden="true"></svg>
              </button>
            }
          </div>

          <div
            class="oc-row filter-chips"
            role="group"
            [attr.aria-label]="'media.filterTypeLabel' | t"
          >
            @for (kind of filterKinds; track kind) {
              <button
                type="button"
                class="oc-chip"
                [attr.aria-pressed]="activeKind() === kind"
                [attr.data-testid]="'media-filter-' + kind"
                (click)="setKind(kind)"
              >
                {{ filterLabel(kind) }}
              </button>
            }
          </div>

          <div class="advanced-filters">
            <div class="filter-field">
              <label for="media-from-date">{{ 'media.filterFromLabel' | t }}</label>
              <input
                id="media-from-date"
                type="date"
                class="text-input"
                data-testid="media-filter-from"
                [value]="fromDate()"
                (change)="setFromDate($event)"
              />
            </div>

            <div class="filter-field">
              <label for="media-until-date">{{ 'media.filterUntilLabel' | t }}</label>
              <input
                id="media-until-date"
                type="date"
                class="text-input"
                data-testid="media-filter-until"
                [value]="untilDate()"
                (change)="setUntilDate($event)"
              />
            </div>

            <div class="filter-field">
              <label for="media-sort-select">{{ 'media.sortLabel' | t }}</label>
              <select
                id="media-sort-select"
                class="text-input"
                data-testid="media-sort"
                [value]="activeSort()"
                (change)="setSort($event)"
              >
                <option value="newest">{{ 'media.sortNewest' | t }}</option>
                <option value="oldest">{{ 'media.sortOldest' | t }}</option>
                <option value="captured-desc">{{ 'media.sortCapturedDesc' | t }}</option>
                <option value="captured-asc">{{ 'media.sortCapturedAsc' | t }}</option>
                <option value="size-desc">{{ 'media.sortSizeDesc' | t }}</option>
                <option value="size-asc">{{ 'media.sortSizeAsc' | t }}</option>
                <option value="duration-desc">{{ 'media.sortDurationDesc' | t }}</option>
              </select>
            </div>

            @if (hasActiveFilters()) {
              <div class="filter-reset">
                <button
                  ocButton
                  variant="ghost"
                  data-testid="media-reset-filters"
                  (click)="resetFilters()"
                >
                  {{ 'media.resetFilters' | t }}
                </button>
              </div>
            }
          </div>

          @if (dateRangeError()) {
            <p role="alert" class="range-error" data-testid="media-date-error">
              {{ 'media.filterDateRangeError' | t }}
            </p>
          }
        </section>

        @if (selectedCount() > 0) {
          <section
            class="selection-bar oc-panel oc-row oc-between"
            role="region"
            [attr.aria-label]="'media.selectedCount' | t: { count: selectedCount() }"
            data-testid="media-selection-bar"
          >
            <div class="oc-row">
              <strong data-testid="media-selected-count">
                {{ 'media.selectedCount' | t: { count: selectedCount() } }}
              </strong>
              <button
                ocButton
                variant="ghost"
                data-testid="media-select-loaded"
                (click)="selectAllLoaded()"
              >
                {{ 'media.selectAllLoaded' | t }}
              </button>
              <button
                ocButton
                variant="ghost"
                data-testid="media-clear-selection"
                (click)="clearSelection()"
              >
                {{ 'media.clearSelection' | t }}
              </button>
            </div>

            <div class="oc-row">
              @if (selectedSingle(); as single) {
                <button
                  ocButton
                  variant="secondary"
                  data-testid="selection-view"
                  (click)="openViewerFor(single)"
                >
                  <svg lucideEye [size]="16" aria-hidden="true"></svg>
                  {{ 'media.actionOpen' | t }}
                </button>
                <button
                  ocButton
                  variant="secondary"
                  data-testid="selection-details"
                  (click)="openDetails(single)"
                >
                  <svg lucideInfo [size]="16" aria-hidden="true"></svg>
                  {{ 'media.actionDetails' | t }}
                </button>
                <button
                  ocButton
                  variant="secondary"
                  data-testid="selection-download"
                  (click)="downloadOriginal(single)"
                >
                  <svg lucideDownload [size]="16" aria-hidden="true"></svg>
                  {{ 'media.actionDownload' | t }}
                </button>
                <button
                  ocButton
                  variant="danger"
                  data-testid="selection-delete"
                  (click)="openDelete(single)"
                >
                  <svg lucideTrash2 [size]="16" aria-hidden="true"></svg>
                  {{ 'media.actionDelete' | t }}
                </button>
              }
              @if (selectedPhotoIds().length > 0) {
                <button
                  ocButton
                  data-testid="selection-create-memory"
                  (click)="createMemoryFromSelection()"
                >
                  <svg lucidePlus [size]="16" aria-hidden="true"></svg>
                  {{ 'media.actionCreateMemory' | t }}
                </button>
                <button
                  ocButton
                  variant="secondary"
                  data-testid="selection-group"
                  (click)="openGrouping()"
                >
                  <svg lucideLayers [size]="16" aria-hidden="true"></svg>
                  {{ 'media.actionGroup' | t }}
                </button>
              }
            </div>
          </section>
        }

        @if (loading()) {
          <div class="skeleton-grid" aria-busy="true" data-testid="media-loading-skeleton">
            <span class="oc-sr" role="status">{{ 'media.loadingLibrary' | t }}</span>
            @for (slot of skeletonSlots; track slot) {
              <div class="skeleton-card" aria-hidden="true">
                <div class="skeleton-thumb"></div>
                <div class="skeleton-line"></div>
                <div class="skeleton-line short"></div>
              </div>
            }
          </div>
        } @else if (unauthorized()) {
          <oc-state
            state="unavailable"
            [label]="'media.unauthorizedError' | t"
            data-testid="media-unauthorized"
          />
        } @else if (loadError()) {
          <oc-state
            state="error"
            [label]="'media.loadError' | t"
            [actionLabel]="'common.retry' | t"
            (action)="loadLibrary(true)"
            data-testid="media-error"
          />
        } @else if (!items().length) {
          @if (hasActiveFilters()) {
            <div class="oc-panel empty-state oc-stack" data-testid="media-no-results">
              <h2>{{ 'media.noResultsTitle' | t }}</h2>
              <p class="oc-metadata">{{ 'media.noResultsBody' | t }}</p>
              <button ocButton variant="secondary" (click)="resetFilters()">
                {{ 'media.resetFilters' | t }}
              </button>
            </div>
          } @else {
            <div class="oc-panel empty-state oc-stack" data-testid="media-empty">
              <h2>{{ 'media.emptyTitle' | t }}</h2>
              <p class="oc-metadata">{{ 'media.emptyBody' | t }}</p>
              <div class="oc-row">
                <button ocButton (click)="uploadOpen.set(true)">
                  <svg lucideUpload [size]="16" aria-hidden="true"></svg>
                  {{ 'media.uploadAction' | t }}
                </button>
                <button ocButton variant="secondary" (click)="voiceOpen.set(true)">
                  <svg lucideMic [size]="16" aria-hidden="true"></svg>
                  {{ 'media.recordVoiceAction' | t }}
                </button>
              </div>
            </div>
          }
        } @else {
          <div class="oc-row oc-between results-meta">
            <span class="oc-metadata" role="status" data-testid="media-loaded-count">
              {{ 'media.loadedCount' | t: { count: items().length } }}
            </span>
          </div>

          <div class="media-grid" data-testid="media-grid">
            @for (item of items(); track item.id; let idx = $index) {
              <article
                class="media-card"
                [class.selected]="isSelected(item.id)"
                [attr.data-testid]="'media-card-' + item.id"
                [attr.data-kind]="item.voice ? 'voice' : item.kind"
              >
                <div class="thumb-wrap">
                  <button
                    type="button"
                    class="thumb-trigger"
                    [attr.aria-label]="titleOf(item)"
                    (click)="openViewerAt(idx)"
                  >
                    @if (item.kind === 'photo' || item.kind === 'video') {
                      @if (thumbOf(item.id); as src) {
                        <img
                          [src]="src"
                          [alt]="previewAlt(item)"
                          loading="lazy"
                          (error)="markThumbFailed(item.id)"
                        />
                      } @else if (item.kind === 'video') {
                        <span class="kind-placeholder">
                          <svg lucideFilm [size]="34" aria-hidden="true"></svg>
                        </span>
                      } @else {
                        <span class="kind-placeholder">
                          <svg lucideImage [size]="34" aria-hidden="true"></svg>
                        </span>
                      }
                    } @else if (item.voice) {
                      <span class="kind-placeholder">
                        <svg lucideMic [size]="34" aria-hidden="true"></svg>
                      </span>
                    } @else if (item.kind === 'audio') {
                      <span class="kind-placeholder">
                        <svg lucideMusic [size]="34" aria-hidden="true"></svg>
                      </span>
                    } @else {
                      <span class="kind-placeholder">
                        <svg lucideFileText [size]="34" aria-hidden="true"></svg>
                      </span>
                    }
                  </button>

                  <button
                    type="button"
                    class="select-toggle"
                    [class.checked]="isSelected(item.id)"
                    [attr.aria-pressed]="isSelected(item.id)"
                    [attr.aria-label]="
                      isSelected(item.id)
                        ? ('media.deselectItem' | t: { title: titleOf(item) })
                        : ('media.selectItem' | t: { title: titleOf(item) })
                    "
                    [attr.data-testid]="'media-select-' + item.id"
                    (click)="toggleSelect(item.id)"
                  >
                    @if (isSelected(item.id)) {
                      <svg lucideCheck [size]="15" aria-hidden="true"></svg>
                    }
                  </button>

                  <span class="type-pill">{{ kindLabel(item) }}</span>

                  @if (durationLabel(item); as dur) {
                    <span class="duration-pill" data-testid="media-duration">
                      <bdi>{{ dur }}</bdi>
                    </span>
                  }
                </div>

                <div class="card-body oc-stack">
                  <div class="oc-row oc-between card-title-row">
                    <strong class="card-title">{{ titleOf(item) }}</strong>
                    <oc-menu
                      [id]="'media-menu-' + item.id"
                      [label]="'media.cardActionsLabel' | t: { title: titleOf(item) }"
                      [items]="cardMenuItems()"
                      (picked)="onCardAction($event, item, idx)"
                    />
                  </div>
                  <div class="card-meta oc-metadata">
                    <span
                      ><bdi>{{ sizeLabel(item) }}</bdi></span
                    >
                    @if (dateLabel(item); as d) {
                      <span
                        ><bdi>{{ d }}</bdi></span
                      >
                    }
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
                data-testid="media-load-more"
                [loading]="loadingMore()"
                (click)="loadLibrary(false)"
              >
                {{ (loadingMore() ? 'media.loadingMore' : 'media.loadMore') | t }}
              </button>
            </div>
          }
        }
      } @else {
        <oc-recently-deleted-panel (restored)="onDeletedRestored()" />
      }

      <oc-media-viewer #viewer (openDetails)="openDetails($event)" />
      <oc-media-details-drawer
        #detailsDrawer
        (openSimilar)="openAssetById($event)"
        (regenerated)="onRegenerated($event)"
      />
      <oc-media-delete-dialog #deleteDialog (deleted)="onAssetDeleted($event)" />
      <oc-media-grouping-dialog
        #groupingDialog
        (clusterSelected)="onClusterSelected($event)"
        (groupAccepted)="onGroupAccepted($event)"
      />

      <oc-modal
        #leaveModal
        [heading]="'media.leaveWarningTitle' | t"
        [closeLabel]="'common.close' | t"
        [cancelLabel]="'media.leaveStay' | t"
        [confirmLabel]="'media.leaveDiscard' | t"
        [danger]="true"
        (confirmed)="resolveLeave(true)"
        (closed)="resolveLeave(false)"
      >
        <p>{{ 'media.leaveWarningBody' | t }}</p>
      </oc-modal>
    </div>
  `,
  styles: `
    .media-page {
      gap: var(--s4);
    }
    .heading-group {
      gap: var(--s1);
    }
    .lead {
      color: var(--muted);
      margin: 0;
    }
    .header-actions {
      gap: var(--s2);
    }
    .filter-bar {
      gap: var(--s3);
    }
    .search-row {
      display: flex;
      flex-wrap: wrap;
      gap: var(--s2);
      align-items: center;
    }
    .search-input {
      flex: 1 1 16rem;
    }
    .text-input {
      min-inline-size: 0;
      min-block-size: var(--target);
      padding-inline: var(--s3);
      border: 1px solid var(--control-outline);
      border-radius: var(--r8);
      background: var(--surface);
      color: var(--text);
      font: inherit;
    }
    .filter-chips {
      gap: var(--s2);
    }
    .advanced-filters {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 11.5rem), 1fr));
      gap: var(--s3);
      align-items: end;
    }
    .filter-field {
      display: grid;
      gap: var(--s1);
    }
    .filter-field label {
      font-size: 0.875rem;
      color: var(--muted);
    }
    .filter-reset {
      display: flex;
      align-items: end;
    }
    .range-error {
      color: var(--danger);
      font-size: 0.875rem;
      margin: 0;
    }
    .selection-bar {
      background: var(--surface-alt);
      border-color: var(--primary);
      gap: var(--s3);
    }
    .skeleton-grid,
    .media-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 14.5rem), 1fr));
      gap: var(--s4);
    }
    .skeleton-card {
      border: 1px solid var(--border);
      border-radius: var(--r12);
      padding: var(--s3);
      background: var(--surface);
      display: grid;
      gap: var(--s2);
    }
    .skeleton-thumb {
      aspect-ratio: 1;
      border-radius: var(--r8);
      background: var(--surface-alt);
    }
    .skeleton-line {
      block-size: 0.9rem;
      border-radius: var(--r8);
      background: var(--surface-alt);
    }
    .skeleton-line.short {
      inline-size: 60%;
    }
    .empty-state {
      text-align: center;
      justify-items: center;
      padding: var(--s8);
      gap: var(--s3);
    }
    .media-card {
      border: 1px solid var(--border);
      border-radius: var(--r12);
      background: var(--surface);
      overflow: hidden;
      display: grid;
      grid-template-rows: auto 1fr;
      transition: box-shadow var(--motion);
    }
    .media-card:hover {
      box-shadow: var(--shadow);
    }
    .media-card.selected {
      outline: 2px solid var(--primary);
      border-color: var(--primary);
    }
    .thumb-wrap {
      position: relative;
      aspect-ratio: 1;
      background: var(--surface-alt);
      overflow: hidden;
    }
    .thumb-trigger {
      inline-size: 100%;
      block-size: 100%;
      padding: 0;
      border: 0;
      background: transparent;
      cursor: pointer;
      display: grid;
      place-items: center;
      color: var(--primary);
    }
    .thumb-trigger img {
      inline-size: 100%;
      block-size: 100%;
      object-fit: cover;
    }
    .kind-placeholder {
      display: grid;
      place-items: center;
      color: var(--primary);
    }
    .select-toggle {
      position: absolute;
      inset-block-start: var(--s2);
      inset-inline-start: var(--s2);
      inline-size: 2rem;
      block-size: 2rem;
      border-radius: 50%;
      border: 2px solid var(--primary);
      background: var(--surface);
      color: var(--on-primary);
      display: grid;
      place-items: center;
      cursor: pointer;
      padding: 0;
    }
    .select-toggle.checked {
      background: var(--primary);
    }
    .type-pill,
    .duration-pill {
      position: absolute;
      inset-block-end: var(--s2);
      padding: 0.15rem 0.55rem;
      border-radius: 2rem;
      font-size: 0.75rem;
      font-weight: 600;
      background: var(--surface);
      color: var(--text);
      border: 1px solid var(--border);
      pointer-events: none;
    }
    .type-pill {
      inset-inline-start: var(--s2);
    }
    .duration-pill {
      inset-inline-end: var(--s2);
      font-variant-numeric: tabular-nums;
    }
    .card-body {
      padding: var(--s3);
      gap: var(--s2);
    }
    .card-title-row {
      gap: var(--s2);
      align-items: center;
    }
    .card-title {
      font-size: 0.9375rem;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      flex: 1 1 auto;
      min-inline-size: 0;
    }
    .card-meta {
      display: flex;
      justify-content: space-between;
      gap: var(--s2);
      flex-wrap: wrap;
    }
    .load-more-row {
      display: flex;
      justify-content: center;
      padding-block: var(--s2);
    }
  `,
})
export class MediaLibraryPage implements OnInit, OnDestroy, HasUnsavedChanges {
  private readonly media = inject(MediaDomain);
  private readonly handoff = inject(MemoryComposerHandoff);
  private readonly router = inject(Router);
  private readonly lifecycle = inject(Lifecycle);
  private readonly i18n = inject(I18n);

  private readonly viewer = viewChild.required<MediaViewerComponent>('viewer');
  private readonly detailsDrawer = viewChild.required<MediaDetailsDrawerComponent>('detailsDrawer');
  private readonly deleteDialog = viewChild.required<MediaDeleteDialogComponent>('deleteDialog');
  private readonly groupingDialog =
    viewChild.required<MediaGroupingDialogComponent>('groupingDialog');
  private readonly leaveModal = viewChild.required<Modal>('leaveModal');

  protected readonly uploadManager = this.media.createUploadManager();
  protected readonly filterKinds = FILTER_KINDS;
  protected readonly skeletonSlots = SKELETON_COUNT;

  protected readonly activeView = signal<'library' | 'deleted'>('library');
  protected readonly uploadOpen = signal(false);
  protected readonly voiceOpen = signal(false);
  protected readonly voiceActive = signal(false);

  protected readonly searchDraft = signal('');
  protected readonly activeSearch = signal('');
  protected readonly activeKind = signal<MediaFilterKind>('all');
  protected readonly fromDate = signal('');
  protected readonly untilDate = signal('');
  protected readonly activeSort = signal<MediaSort>('newest');
  protected readonly dateRangeError = signal(false);

  protected readonly items = signal<readonly MediaAsset[]>([]);
  protected readonly hasMore = signal(false);
  protected readonly loading = signal(true);
  protected readonly loadingMore = signal(false);
  protected readonly refreshing = signal(false);
  protected readonly loadError = signal(false);
  protected readonly unauthorized = signal(false);

  protected readonly feedbackMessage = signal('');
  protected readonly feedbackTone = signal<'success' | 'warning' | 'danger' | 'info'>('info');

  private readonly selectedIds = signal<ReadonlySet<string>>(new Set());
  private readonly thumbUrls = signal<Readonly<Record<string, string>>>({});
  private readonly failedThumbs = new Set<string>();
  private readonly previewQueue: string[] = [];
  private activePreviewLoads = 0;

  private readonly subs = new Set<Subscription>();
  private listSub?: Subscription;
  private leaveResolver?: (allow: boolean) => void;
  private readonly unregisterLifecycle: () => void;

  protected readonly viewOptions = computed<readonly Option[]>(() => [
    { value: 'library', label: this.i18n.t('media.viewLibrary') },
    { value: 'deleted', label: this.i18n.t('media.viewDeleted') },
  ]);

  protected readonly cardMenuItems = computed<readonly Option[]>(() => [
    { value: 'open', label: this.i18n.t('media.actionOpen') },
    { value: 'details', label: this.i18n.t('media.actionDetails') },
    { value: 'download', label: this.i18n.t('media.actionDownload') },
    { value: 'delete', label: this.i18n.t('media.actionDelete') },
  ]);

  protected readonly hasActiveFilters = computed(
    () =>
      !!this.activeSearch() ||
      this.activeKind() !== 'all' ||
      !!this.fromDate() ||
      !!this.untilDate() ||
      this.activeSort() !== 'newest',
  );

  protected readonly selectedCount = computed(() => this.selectedIds().size);

  protected readonly selectedAssets = computed(() => {
    const ids = this.selectedIds();
    return this.items().filter((item) => ids.has(item.id));
  });

  protected readonly selectedSingle = computed(() => {
    const selected = this.selectedAssets();
    return selected.length === 1 ? (selected[0] ?? null) : null;
  });

  protected readonly selectedPhotoIds = computed(() =>
    this.selectedAssets()
      .filter((item) => item.kind === 'photo')
      .map((item) => item.id),
  );

  constructor() {
    this.unregisterLifecycle = this.lifecycle.register(() => this.clearPrivateState());
  }

  @HostListener('window:beforeunload', ['$event'])
  onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.uploadManager.hasActiveUploads() || this.voiceActive()) {
      event.preventDefault();
    }
  }

  canDeactivate(): boolean | Promise<boolean> {
    if (!this.uploadManager.hasActiveUploads() && !this.voiceActive()) return true;
    return new Promise<boolean>((resolve) => {
      this.leaveResolver = resolve;
      this.leaveModal().open();
    });
  }

  protected resolveLeave(allow: boolean): void {
    const finish = this.leaveResolver;
    this.leaveResolver = undefined;
    finish?.(allow);
  }

  ngOnInit(): void {
    this.loadLibrary(true);
  }

  protected switchView(next: string): void {
    const view = next === 'deleted' ? 'deleted' : 'library';
    this.activeView.set(view);
    if (view === 'library' && !this.items().length && !this.loading()) {
      this.loadLibrary(true);
    }
  }

  protected toggleUploadPanel(): void {
    this.uploadOpen.update((v) => !v);
    if (this.uploadOpen()) this.voiceOpen.set(false);
  }

  protected toggleVoicePanel(): void {
    this.voiceOpen.update((v) => !v);
    if (this.voiceOpen()) this.uploadOpen.set(false);
  }

  protected refresh(): void {
    if (this.activeView() === 'library') {
      this.refreshing.set(true);
      this.loadLibrary(true);
    } else {
      // Switching or letting RecentlyDeletedPanel handle its own refresh
      this.activeView.set('deleted');
    }
  }

  protected loadLibrary(reset: boolean): void {
    if (this.fromDate() && this.untilDate() && this.untilDate() < this.fromDate()) {
      this.dateRangeError.set(true);
      this.refreshing.set(false);
      return;
    }
    this.dateRangeError.set(false);

    if (reset) {
      this.listSub?.unsubscribe();
      this.loading.set(!this.refreshing());
      this.loadError.set(false);
      this.unauthorized.set(false);
      this.previewQueue.length = 0;
    } else {
      if (this.loadingMore() || !this.hasMore()) return;
      this.loadingMore.set(true);
    }

    const offset = reset ? 0 : this.items().length;
    const kindFilter = this.activeKind();
    const kind = kindFilter === 'all' ? undefined : kindFilter;
    const voice = kindFilter === 'audio' ? false : undefined;

    const sub = this.media
      .list({
        offset,
        limit: PAGE_SIZE,
        scope: 'shared',
        kind,
        voice,
        search: this.activeSearch() || undefined,
        from: this.fromDate() || undefined,
        until: this.untilDate() || undefined,
        sort: this.activeSort(),
      })
      .subscribe({
        next: (page) => {
          const merged = reset ? page.items : this.mergeUnique(this.items(), page.items);
          this.items.set(merged);
          this.hasMore.set(page.hasMore);
          this.loading.set(false);
          this.loadingMore.set(false);
          this.refreshing.set(false);
          if (reset) {
            const visibleIds = new Set(merged.map((m) => m.id));
            this.selectedIds.update(
              (cur) => new Set(Array.from(cur).filter((id) => visibleIds.has(id))),
            );
          }
          this.queuePreviews(page.items);
        },
        error: (error: unknown) => {
          const mapped = mapApiError(error);
          if (mapped.status === 401 || mapped.status === 403) {
            this.clearPrivateState();
            this.unauthorized.set(true);
          } else {
            this.loadError.set(reset);
          }
          this.loading.set(false);
          this.loadingMore.set(false);
          this.refreshing.set(false);
        },
      });
    this.listSub = sub;
    this.track(sub);
  }

  protected onSearchInput(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.searchDraft.set(event.target.value);
    }
  }

  protected applySearch(): void {
    this.activeSearch.set(this.searchDraft().trim());
    this.loadLibrary(true);
  }

  protected clearSearch(): void {
    this.searchDraft.set('');
    this.activeSearch.set('');
    this.loadLibrary(true);
  }

  protected setKind(kind: MediaFilterKind): void {
    if (this.activeKind() === kind) return;
    this.activeKind.set(kind);
    this.loadLibrary(true);
  }

  protected setFromDate(event: Event): void {
    if (!(event.target instanceof HTMLInputElement)) return;
    this.fromDate.set(event.target.value);
    this.loadLibrary(true);
  }

  protected setUntilDate(event: Event): void {
    if (!(event.target instanceof HTMLInputElement)) return;
    this.untilDate.set(event.target.value);
    this.loadLibrary(true);
  }

  protected setSort(event: Event): void {
    if (!(event.target instanceof HTMLSelectElement)) return;
    this.activeSort.set(event.target.value as MediaSort);
    this.loadLibrary(true);
  }

  protected resetFilters(): void {
    this.searchDraft.set('');
    this.activeSearch.set('');
    this.activeKind.set('all');
    this.fromDate.set('');
    this.untilDate.set('');
    this.activeSort.set('newest');
    this.dateRangeError.set(false);
    this.loadLibrary(true);
  }

  protected isSelected(id: string): boolean {
    return this.selectedIds().has(id);
  }

  protected toggleSelect(id: string): void {
    this.selectedIds.update((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  protected selectAllLoaded(): void {
    this.selectedIds.set(new Set(this.items().map((item) => item.id)));
  }

  protected clearSelection(): void {
    this.selectedIds.set(new Set());
  }

  protected openViewerAt(index: number): void {
    this.viewer().open(this.items(), index);
  }

  protected openViewerFor(item: MediaAsset): void {
    const idx = this.items().findIndex((x) => x.id === item.id);
    this.viewer().open(this.items(), idx >= 0 ? idx : 0);
  }

  protected openAssetById(assetId: string): void {
    const idx = this.items().findIndex((x) => x.id === assetId);
    if (idx >= 0) {
      this.detailsDrawer().close();
      this.viewer().open(this.items(), idx);
      return;
    }
    // Load the specific authorized asset metadata if it is outside the currently loaded page.
    const sub = this.media.metadata(assetId).subscribe({
      next: (meta) => {
        const synthesized: MediaAsset = {
          id: meta.id,
          scope: 'shared',
          mime: meta.mime,
          kind: meta.mime.startsWith('image/')
            ? 'photo'
            : meta.mime.startsWith('video/')
              ? 'video'
              : meta.mime.startsWith('audio/')
                ? 'audio'
                : 'attachment',
          size: 0,
          width: meta.width,
          height: meta.height,
          version: meta.version,
          seconds: meta.duration,
          voice: false,
          captured: meta.createdByDevice,
          created: null,
        };
        this.detailsDrawer().close();
        this.viewer().open([synthesized], 0);
      },
      error: () => {
        this.feedbackTone.set('warning');
        this.feedbackMessage.set(this.i18n.t('media.itemUnavailable'));
      },
    });
    this.track(sub);
  }

  protected openDetails(item: MediaAsset): void {
    this.detailsDrawer().open(item);
  }

  protected openDelete(item: MediaAsset): void {
    this.deleteDialog().open(item);
  }

  protected openGrouping(): void {
    const photoIds = this.selectedPhotoIds();
    if (!photoIds.length) {
      this.feedbackTone.set('info');
      this.feedbackMessage.set(this.i18n.t('media.groupRequiresPhotos'));
      return;
    }
    this.groupingDialog().open(photoIds);
  }

  protected onClusterSelected(ids: readonly string[]): void {
    this.selectedIds.set(new Set(ids));
  }

  protected createMemoryFromSelection(): void {
    const selected = this.selectedIds();
    const photos = this.items()
      .filter((item) => item.kind === 'photo' && selected.has(item.id))
      .map((item) => toMediaAssetRef(item));
    if (!photos.length) return;
    this.handoff.setMediaSelection(photos);
    void this.router.navigate(['/app/memories/new']);
  }

  protected onGroupAccepted(group: MediaProposedGroup): void {
    const photoSet = new Set(group.photos);
    const seeds = this.items()
      .filter((item) => photoSet.has(item.id))
      .map((item) => toMediaAssetRef(item));
    this.handoff.setGroupingProposal(group, seeds);
    void this.router.navigate(['/app/memories/new']);
  }

  protected downloadOriginal(item: MediaAsset): void {
    this.feedbackTone.set('info');
    this.feedbackMessage.set(this.i18n.t('media.downloadStarted'));
    const sub = this.media.downloadOriginal(item.id).subscribe({
      next: (part) => {
        triggerBlobDownload(part.blob, item.id, part.mime || item.mime);
        this.feedbackMessage.set('');
      },
      error: () => {
        this.feedbackTone.set('danger');
        this.feedbackMessage.set(this.i18n.t('media.downloadFailed'));
      },
    });
    this.track(sub);
  }

  protected onCardAction(action: string, item: MediaAsset, index: number): void {
    switch (action) {
      case 'open':
        this.openViewerAt(index);
        break;
      case 'details':
        this.openDetails(item);
        break;
      case 'download':
        this.downloadOriginal(item);
        break;
      case 'delete':
        this.openDelete(item);
        break;
    }
  }

  protected onAssetUploaded(): void {
    this.refreshing.set(true);
    this.loadLibrary(true);
  }

  protected onVoiceRecordingReady(recording: VoiceRecordingResult): void {
    this.uploadOpen.set(true);
    void this.uploadManager.addFiles([recording.file], 'shared', {
      voiceSeconds: recording.durationSeconds,
    });
  }

  protected onAssetDeleted(deletedId: string): void {
    this.items.update((list) => list.filter((item) => item.id !== deletedId));
    this.selectedIds.update((cur) => {
      const next = new Set(cur);
      next.delete(deletedId);
      return next;
    });
    this.feedbackTone.set('success');
    this.feedbackMessage.set(this.i18n.t('media.deleteSuccess'));
  }

  protected onDeletedRestored(): void {
    this.loadLibrary(true);
  }

  protected onRegenerated(assetId: string): void {
    this.failedThumbs.delete(assetId);
    this.thumbUrls.update((cur) => {
      const copy = { ...cur };
      delete copy[assetId];
      return copy;
    });
    this.queuePreviews(this.items().filter((i) => i.id === assetId));
  }

  protected filterLabel(kind: MediaFilterKind): string {
    switch (kind) {
      case 'photo':
        return this.i18n.t('media.filterPhoto');
      case 'video':
        return this.i18n.t('media.filterVideo');
      case 'audio':
        return this.i18n.t('media.filterAudio');
      case 'voice':
        return this.i18n.t('media.filterVoice');
      case 'attachment':
        return this.i18n.t('media.filterAttachment');
      default:
        return this.i18n.t('media.filterAll');
    }
  }

  protected kindLabel(item: MediaAsset): string {
    return mediaKindLabel(item.kind, item.voice, this.i18n);
  }

  protected titleOf(item: MediaAsset): string {
    return mediaAssetTitle(item, this.i18n);
  }

  protected previewAlt(item: MediaAsset): string {
    return mediaPreviewAlt(item, this.i18n);
  }

  protected sizeLabel(item: MediaAsset): string {
    return formatAssetSize(item.size, this.i18n);
  }

  protected durationLabel(item: MediaAsset): string {
    return formatAssetDuration(item.seconds, this.i18n);
  }

  protected dateLabel(item: MediaAsset): string {
    return formatAssetDate(item.captured ?? item.created, this.i18n);
  }

  protected thumbOf(id: string): string | null {
    if (this.failedThumbs.has(id)) return null;
    const raw = this.thumbUrls()[id];
    return raw ? localPreview(raw) : null;
  }

  protected markThumbFailed(id: string): void {
    this.failedThumbs.add(id);
  }

  private queuePreviews(assets: readonly MediaAsset[]): void {
    for (const item of assets) {
      if (item.kind !== 'photo' && item.kind !== 'video') continue;
      if (this.thumbUrls()[item.id] || this.failedThumbs.has(item.id)) continue;
      if (!this.previewQueue.includes(item.id)) {
        this.previewQueue.push(item.id);
      }
    }
    this.pumpPreviews();
  }

  private pumpPreviews(): void {
    while (this.activePreviewLoads < PREVIEW_CONCURRENCY && this.previewQueue.length) {
      const id = this.previewQueue.shift();
      if (!id) break;
      this.activePreviewLoads++;
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        this.activePreviewLoads = Math.max(0, this.activePreviewLoads - 1);
        this.pumpPreviews();
      };
      const sub = this.media.acquirePreview(id).subscribe({
        next: (url) => {
          this.thumbUrls.update((cur) => ({ ...cur, [id]: url }));
        },
        error: () => {
          this.failedThumbs.add(id);
          finish();
        },
        complete: finish,
      });
      sub.add(finish);
      this.track(sub);
    }
  }

  private mergeUnique(
    current: readonly MediaAsset[],
    incoming: readonly MediaAsset[],
  ): readonly MediaAsset[] {
    const seen = new Set(current.map((x) => x.id));
    const extras = incoming.filter((x) => !seen.has(x.id));
    return [...current, ...extras];
  }

  private track(sub: Subscription): void {
    this.subs.add(sub);
    sub.add(() => this.subs.delete(sub));
  }

  private clearPrivateState(): void {
    for (const sub of this.subs) sub.unsubscribe();
    this.subs.clear();
    this.listSub = undefined;
    this.previewQueue.length = 0;
    this.activePreviewLoads = 0;
    this.items.set([]);
    this.selectedIds.set(new Set());
    this.thumbUrls.set({});
    this.failedThumbs.clear();
    this.feedbackMessage.set('');
    this.uploadManager.clearAll(true);
  }

  ngOnDestroy(): void {
    this.unregisterLifecycle();
    this.clearPrivateState();
    this.uploadManager.dispose();
  }
}
