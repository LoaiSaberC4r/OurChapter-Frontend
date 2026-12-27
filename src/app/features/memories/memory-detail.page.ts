import { Discussion } from './discussion';
import { LiveResource } from '@core/realtime/live-resource';
import { effect, untracked } from '@angular/core';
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
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  LucideArrowLeft,
  LucideCalendar,
  LucideClock,
  LucideCopy,
  LucideDownload,
  LucideExternalLink,
  LucideFileText,
  LucideFilm,
  LucideImage,
  LucideLink,
  LucideMapPin,
  LucideMic,
  LucideMusic,
  LucidePencil,
  LucideTag,
  LucideTrash2,
  LucideTriangleAlert,
} from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { SessionCoordinator } from '@core/auth/session';
import { fallbackErrorKey, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe, type MessageKey } from '@core/i18n/i18n';
import {
  extensionForMime,
  formatBytes,
  formatDuration,
  MediaDomain,
  nullableNumeric,
  numeric,
  shortAssetCode,
  validateExternalMediaUrl,
  type ExternalMediaProvider,
  type MediaAsset,
} from '@domains/media/index';
import {
  MemoriesDomain,
  MemoryComposerHandoff,
  memoryNumeric,
  type MemoryAuditModel,
  type MemoryExtraAssetModel,
  type MemoryMatchModel,
  type MemoryViewModel,
  type MemoryWarningModel,
} from '@domains/memories/index';
import { MediaViewerComponent } from '@features/media/index';
import { Field } from '@shared/forms/fields';
import { Button } from '@shared/ui/buttons';
import { localPreview } from '@shared/ui/cards';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';
import { trimmedTextValidator } from '@shared/utils/validators';

const PROVIDER_LABELS: Readonly<Record<ExternalMediaProvider, MessageKey>> = {
  youtube: 'memories.providerYoutube',
  vimeo: 'memories.providerVimeo',
  spotify: 'memories.providerSpotify',
  soundcloud: 'memories.providerSoundcloud',
  https: 'memories.providerHttps',
};

const WARNING_LABELS: Readonly<Record<string, MessageKey>> = {
  'print.resolution': 'memories.warningPrintResolution',
  'capture.inconsistent': 'memories.warningCaptureInconsistent',
  'media.missing': 'memories.warningMediaMissing',
  'link.unsupported': 'memories.warningLinkUnsupported',
  duplicate: 'memories.warningDuplicate',
};

const REASON_LABELS: Readonly<Record<string, MessageKey>> = {
  title: 'memories.reasonTitle',
  date: 'memories.reasonDate',
  nearby: 'memories.reasonNearby',
  location: 'memories.reasonLocation',
  media: 'memories.reasonMedia',
  similar: 'memories.reasonSimilar',
};

@Component({
  selector: 'oc-memory-detail-page',
  imports: [
    Discussion,
    ReactiveFormsModule,
    RouterLink,
    TranslatePipe,
    LucideArrowLeft,
    LucidePencil,
    LucideCopy,
    LucideTrash2,
    LucideCalendar,
    LucideMapPin,
    LucideImage,
    LucideTag,
    LucideFilm,
    LucideMusic,
    LucideMic,
    LucideFileText,
    LucideDownload,
    LucideLink,
    LucideExternalLink,
    LucideClock,
    LucideTriangleAlert,
    Field,
    Button,
    NoticeView,
    StateView,
    Modal,
    MediaViewerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="detail-page oc-stack" data-testid="memory-detail-page">
      <div class="oc-row oc-between top-bar">
        <a
          class="back-link oc-row"
          [routerLink]="fromMap() ? '/app/journey' : '/app/memories'"
          [queryParams]="fromMap() ? { mode: 'map' } : handoff.returnQuery"
          data-testid="memory-detail-back"
        >
          <svg lucideArrowLeft [size]="16" class="oc-direction" aria-hidden="true"></svg>
          {{ 'memories.detailBack' | t }}
        </a>

        @if (memory(); as m) {
          <div class="oc-row detail-actions">
            <a
              class="oc-btn secondary"
              [routerLink]="['/app/memories', m.id, 'edit']"
              data-testid="memory-detail-edit"
            >
              <svg lucidePencil [size]="16" aria-hidden="true"></svg>
              {{ 'memories.detailEdit' | t }}
            </a>
            <button
              ocButton
              variant="secondary"
              data-testid="memory-detail-duplicate"
              [blocked]="busy()"
              (click)="openDuplicateModal()"
            >
              <svg lucideCopy [size]="16" aria-hidden="true"></svg>
              {{ 'memories.detailDuplicate' | t }}
            </button>
            <button
              ocButton
              variant="danger"
              data-testid="memory-detail-delete"
              [blocked]="busy()"
              (click)="openDeleteModal()"
            >
              <svg lucideTrash2 [size]="16" aria-hidden="true"></svg>
              {{ 'memories.detailDelete' | t }}
            </button>
          </div>
        }
      </div>

      @if (actionBanner()) {
        <oc-notice
          [tone]="actionBannerTone()"
          [dismissLabel]="'common.close' | t"
          (dismiss)="actionBanner.set('')"
          data-testid="memory-detail-banner"
        >
          {{ actionBanner() }}
        </oc-notice>
      }

      @if (loading()) {
        <oc-state state="loading" [label]="'memories.detailLoading' | t" />
      } @else if (unavailable()) {
        <div class="oc-panel empty-card oc-stack" data-testid="memory-detail-unavailable">
          <h1>{{ 'memories.detailUnavailableTitle' | t }}</h1>
          <p class="oc-metadata">{{ 'memories.detailUnavailableBody' | t }}</p>
          <div class="oc-row">
            <a routerLink="/app/memories" class="oc-btn secondary">
              {{ 'memories.detailBack' | t }}
            </a>
          </div>
        </div>
      } @else if (loadError()) {
        <oc-state
          state="error"
          [label]="'memories.detailError' | t"
          [actionLabel]="'common.retry' | t"
          (action)="loadMemory()"
        />
      } @else if (memory(); as m) {
        <!-- Hero Primary Photo -->
        <section class="hero-panel oc-panel oc-stack">
          <button
            type="button"
            class="hero-photo-btn"
            data-testid="memory-hero-photo"
            [attr.aria-label]="'memories.detailOpenPhotoLabel' | t: { index: primaryIndex() + 1 }"
            (click)="openPhotoViewer(primaryIndex())"
          >
            @if (primaryHeroUrl(); as src) {
              <img [src]="src" [alt]="'memories.cardPhotoAlt' | t: { title: m.content.title }" />
            } @else {
              <svg lucideImage [size]="42" aria-hidden="true"></svg>
            }
          </button>

          <div class="oc-stack header-meta">
            <h1 data-testid="memory-detail-title">
              <bdi>{{ m.content.title }}</bdi>
            </h1>
            <div class="oc-row oc-metadata meta-strip">
              <span class="meta-item" data-testid="memory-detail-date">
                <svg lucideCalendar [size]="16" aria-hidden="true"></svg>
                <time [attr.datetime]="m.content.date">{{ formatCivil(m.content.date) }}</time>
              </span>
              @if (
                (m.content.latitude ?? null) !== null && (m.content.longitude ?? null) !== null
              ) {
                <span class="meta-item"
                  >{{ 'memories.latitude' | t }} <bdi>{{ m.content.latitude }}</bdi> ·
                  {{ 'memories.longitude' | t }} <bdi>{{ m.content.longitude }}</bdi></span
                >
              }
              @if (m.content.location) {
                <span class="meta-item" data-testid="memory-detail-location">
                  <svg lucideMapPin [size]="16" aria-hidden="true"></svg>
                  <bdi>{{ m.content.location }}</bdi>
                </span>
              }
              <span class="version-pill" data-testid="memory-detail-version">
                {{ 'memories.detailVersion' | t: { version: numericOf(m.version) } }}
              </span>
            </div>
          </div>

          @if (m.content.photos.length > 1) {
            <div class="oc-stack gallery-section">
              <h2>
                {{ 'memories.detailPhotosHeading' | t: { count: m.content.photos.length } }}
              </h2>
              <div class="photo-strip" data-testid="memory-photo-gallery">
                @for (photoId of m.content.photos; track photoId; let idx = $index) {
                  <button
                    type="button"
                    class="strip-tile"
                    [class.is-primary]="photoId === m.content.primary"
                    [attr.aria-label]="'memories.detailOpenPhotoLabel' | t: { index: idx + 1 }"
                    [attr.data-testid]="'detail-photo-' + idx"
                    (click)="openPhotoViewer(idx)"
                  >
                    @if (previewOf(photoId); as src) {
                      <img [src]="src" alt="" loading="lazy" />
                    } @else {
                      <svg lucideImage [size]="20" aria-hidden="true"></svg>
                    }
                  </button>
                }
              </div>
            </div>
          }
        </section>

        @if (m.content.description) {
          <section class="oc-panel oc-stack" aria-labelledby="detail-story-heading">
            <h2 id="detail-story-heading">{{ 'memories.detailStoryHeading' | t }}</h2>
            <p class="story-text" data-testid="memory-detail-description">
              <bdi>{{ m.content.description }}</bdi>
            </p>
          </section>
        }

        <!-- Categories & Tags -->
        <div class="taxonomies-grid">
          <section class="oc-panel oc-stack" aria-labelledby="detail-cats-heading">
            <h2 id="detail-cats-heading">{{ 'memories.detailCategoriesHeading' | t }}</h2>
            <div class="oc-row pills-wrap" data-testid="memory-detail-categories">
              @for (cat of m.categorySummaries ?? []; track cat.id) {
                @if (!cat.hidden) {
                  <a
                    class="tax-pill"
                    [routerLink]="['/app/memories']"
                    [queryParams]="{ category: cat.id }"
                    [style.border-color]="cat.color || null"
                  >
                    <bdi>{{ cat.name }}</bdi>
                  </a>
                } @else {
                  <span class="tax-pill hidden-pill" [style.border-color]="cat.color || null">
                    <bdi>{{ cat.name }}</bdi>
                    <small>({{ 'categories.badgeHidden' | t }})</small>
                  </span>
                }
              }
            </div>
          </section>

          @if (m.content.tags?.length) {
            <section class="oc-panel oc-stack" aria-labelledby="detail-tags-heading">
              <h2 id="detail-tags-heading" class="oc-row">
                <svg lucideTag [size]="18" aria-hidden="true"></svg>
                {{ 'memories.detailTagsHeading' | t }}
              </h2>
              <div class="oc-row pills-wrap" data-testid="memory-detail-tags">
                @for (tag of m.content.tags ?? []; track tag) {
                  <a class="tax-pill" [routerLink]="['/app/memories']" [queryParams]="{ tag: tag }">
                    <bdi>{{ tag }}</bdi>
                  </a>
                }
              </div>
            </section>
          }
        </div>

        <!-- Additional Media -->
        @if (m.extraMedia?.length) {
          <section
            class="oc-panel oc-stack"
            aria-labelledby="detail-extras-heading"
            data-testid="memory-detail-extras"
          >
            <h2 id="detail-extras-heading">{{ 'memories.detailExtrasHeading' | t }}</h2>
            <ul class="extras-list oc-stack">
              @for (item of m.extraMedia ?? []; track item.id; let idx = $index) {
                <li class="extra-card oc-row oc-between">
                  <div class="oc-row">
                    <span class="extra-icon" aria-hidden="true">
                      @if (item.kind === 'video') {
                        <svg lucideFilm [size]="20"></svg>
                      } @else if (item.voice) {
                        <svg lucideMic [size]="20"></svg>
                      } @else if (item.kind === 'audio') {
                        <svg lucideMusic [size]="20"></svg>
                      } @else {
                        <svg lucideFileText [size]="20"></svg>
                      }
                    </span>
                    <div class="oc-stack extra-text">
                      <strong>
                        <bdi>{{ extraTitle(item) }}</bdi>
                      </strong>
                      <small class="oc-metadata">
                        <bdi>{{ extraMeta(item) }}</bdi>
                      </small>
                    </div>
                  </div>
                  <div class="oc-row">
                    <button
                      ocButton
                      variant="secondary"
                      [attr.data-testid]="'detail-play-extra-' + idx"
                      (click)="openExtraViewer(idx)"
                    >
                      {{ 'memories.detailPlayMedia' | t }}
                    </button>
                    <button
                      ocButton
                      variant="ghost"
                      [attr.data-testid]="'detail-download-extra-' + idx"
                      (click)="downloadAsset(item)"
                    >
                      <svg lucideDownload [size]="16" aria-hidden="true"></svg>
                      {{ 'memories.detailDownloadMedia' | t }}
                    </button>
                  </div>
                </li>
              }
            </ul>
          </section>
        }

        <!-- External Links -->
        @if (validLinks().length) {
          <section
            class="oc-panel oc-stack"
            aria-labelledby="detail-links-heading"
            data-testid="memory-detail-links"
          >
            <h2 id="detail-links-heading" class="oc-row">
              <svg lucideLink [size]="18" aria-hidden="true"></svg>
              {{ 'memories.detailLinksHeading' | t }}
            </h2>
            <p class="oc-metadata">{{ 'memories.detailVisiblePlayerNote' | t }}</p>
            <ul class="extras-list oc-stack">
              @for (item of validLinks(); track item.url) {
                <li class="extra-card oc-row oc-between">
                  <div class="oc-row link-info">
                    <span class="tax-pill">{{ item.providerLabel | t }}</span>
                    <span dir="ltr" class="link-url">
                      <bdi>{{ item.url }}</bdi>
                    </span>
                  </div>
                  <a
                    class="oc-btn secondary"
                    [href]="item.url"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <svg lucideExternalLink [size]="15" aria-hidden="true"></svg>
                    {{ 'memories.detailOpenExternal' | t }}
                  </a>
                </li>
              }
            </ul>
          </section>
        }

        <!-- Metadata & Audit Info -->
        <section
          class="oc-panel oc-stack"
          aria-labelledby="detail-metadata-heading"
          data-testid="memory-detail-metadata"
        >
          <h2 id="detail-metadata-heading" class="oc-row">
            <svg lucideClock [size]="18" aria-hidden="true"></svg>
            {{ 'memories.detailMetadataHeading' | t }}
          </h2>
          <div class="oc-row oc-metadata metadata-grid">
            @if (creatorLabel(); as creator) {
              <span>{{ 'memories.detailCreatedBy' | t: { name: creator } }}</span>
            }
            @if (m.created) {
              <span>
                <bdi>{{ 'memories.detailCreatedAt' | t: { date: formatInstant(m.created) } }}</bdi>
              </span>
            }
            @if (editorLabel(); as editor) {
              <span>{{ 'memories.detailUpdatedBy' | t: { name: editor } }}</span>
            }
            @if (m.updated) {
              <span>
                <bdi>{{ 'memories.detailUpdatedAt' | t: { date: formatInstant(m.updated) } }}</bdi>
              </span>
            }
          </div>
        </section>

        <oc-social [id]="m.id" [summary]="m.social" [expanded]="true" (changed)="reconcile()" />
        <!-- Non-intrusive Insights & Activity History -->
        <section
          class="oc-panel oc-stack"
          aria-labelledby="detail-insights-heading"
          data-testid="memory-detail-insights"
        >
          <h2 id="detail-insights-heading">{{ 'memories.detailInsightsHeading' | t }}</h2>

          <div class="insights-grid">
            <div class="insight-box oc-stack">
              <h3 class="oc-row">
                <svg lucideTriangleAlert [size]="16" aria-hidden="true"></svg>
                {{ 'memories.detailQualityTitle' | t }}
              </h3>
              @if (qualityWarnings().length) {
                <ul class="plain-list oc-stack">
                  @for (w of qualityWarnings(); track $index) {
                    <li class="oc-metadata">{{ warningText(w) | t }}</li>
                  }
                </ul>
              } @else {
                <p class="oc-metadata">{{ 'memories.detailQualityClean' | t }}</p>
              }
            </div>

            <div class="insight-box oc-stack">
              <h3>{{ 'memories.detailDuplicatesTitle' | t }}</h3>
              @if (duplicateSuggestions().length) {
                <ul class="plain-list oc-stack" data-testid="duplicate-suggestions-list">
                  @for (match of duplicateSuggestions(); track match.id) {
                    <li class="oc-row oc-between dup-row">
                      <div class="oc-stack dup-meta">
                        <strong>
                          {{
                            'memories.detailDuplicatesScore' | t: { score: numericOf(match.score) }
                          }}
                        </strong>
                        <small class="oc-metadata">{{ matchReasons(match) }}</small>
                      </div>
                      <a class="oc-btn ghost" [routerLink]="['/app/memories', match.id]">
                        {{ 'memories.detailDuplicatesOpen' | t }}
                      </a>
                    </li>
                  }
                </ul>
              } @else {
                <p class="oc-metadata">{{ 'memories.detailDuplicatesNone' | t }}</p>
              }
            </div>
          </div>

          <div class="oc-stack activity-box">
            <h3>{{ 'memories.detailActivitiesTitle' | t }}</h3>
            @if (activities().length) {
              <ul class="plain-list oc-stack" data-testid="memory-activities-list">
                @for (act of activities(); track act.id) {
                  <li class="oc-row oc-between act-row">
                    <span>
                      <bdi>{{ act.author }}</bdi> · {{ act.description || ('memories.edit' | t) }}
                      @if (act.version) {
                        <small class="oc-metadata">
                          ({{
                            'memories.detailActivityVersion'
                              | t: { version: numericOf(act.version) }
                          }})
                        </small>
                      }
                    </span>
                    <small class="oc-metadata">
                      <bdi>{{ formatInstant(act.at) }}</bdi>
                    </small>
                  </li>
                }
              </ul>
              @if (hasMoreActivities()) {
                <div class="oc-row">
                  <button
                    ocButton
                    variant="ghost"
                    data-testid="memory-activities-more"
                    [loading]="loadingActivities()"
                    (click)="loadMoreActivities()"
                  >
                    {{ 'memories.detailActivitiesLoadMore' | t }}
                  </button>
                </div>
              }
            } @else {
              <p class="oc-metadata">{{ 'memories.detailActivitiesEmpty' | t }}</p>
            }
          </div>
        </section>
      }
    </div>

    <oc-media-viewer #viewer />

    <oc-modal
      #duplicateModal
      [heading]="'memories.duplicateDialogTitle' | t"
      [closeLabel]="'common.close' | t"
      (closed)="duplicateError.set('')"
    >
      <form
        class="oc-stack"
        [formGroup]="duplicateForm"
        (ngSubmit)="confirmDuplicate()"
        novalidate
        data-testid="memory-duplicate-form"
      >
        <p class="oc-metadata">{{ 'memories.duplicateDialogBody' | t }}</p>
        @if (duplicateError()) {
          <oc-notice tone="danger">{{ duplicateError() }}</oc-notice>
        }
        <oc-field
          id="duplicate-title-input"
          testId="duplicate-title-input"
          [label]="'memories.duplicateTitleLabel' | t"
          [hint]="'memories.duplicateTitlePlaceholder' | t"
          [control]="duplicateTitleControl"
          [maxLength]="200"
        />
        <div class="oc-row oc-between">
          <button
            ocButton
            type="button"
            variant="secondary"
            [blocked]="busy()"
            (click)="duplicateModal.close()"
          >
            {{ 'common.cancel' | t }}
          </button>
          <button ocButton kind="submit" data-testid="memory-duplicate-confirm" [loading]="busy()">
            {{ (busy() ? 'memories.duplicateRunning' : 'memories.duplicateConfirm') | t }}
          </button>
        </div>
      </form>
    </oc-modal>

    <oc-modal
      #deleteModal
      [heading]="'memories.deleteDialogTitle' | t"
      [closeLabel]="'common.close' | t"
      (closed)="deleteError.set('')"
    >
      @if (memory(); as m) {
        <div class="oc-stack" data-testid="memory-delete-dialog">
          <p>{{ 'memories.deleteDialogBody' | t: { title: m.content.title } }}</p>
          @if (deleteError()) {
            <oc-notice tone="danger">{{ deleteError() }}</oc-notice>
          }
          <div class="oc-row oc-between">
            <button
              ocButton
              type="button"
              variant="secondary"
              [blocked]="busy()"
              (click)="deleteModal.close()"
            >
              {{ 'common.cancel' | t }}
            </button>
            <button
              ocButton
              type="button"
              variant="danger"
              data-testid="memory-delete-confirm"
              [loading]="busy()"
              (click)="confirmDelete()"
            >
              {{ (busy() ? 'memories.deleteDeleting' : 'memories.deleteConfirm') | t }}
            </button>
          </div>
        </div>
      }
    </oc-modal>
  `,
  styles: `
    .detail-page {
      gap: var(--s4);
      max-inline-size: 62rem;
    }
    .back-link {
      text-decoration: none;
      color: var(--primary);
      font-weight: 600;
      gap: var(--s2);
    }
    .detail-actions {
      gap: var(--s2);
    }
    .hero-panel {
      gap: var(--s4);
    }
    .hero-photo-btn {
      display: grid;
      place-items: center;
      inline-size: 100%;
      max-block-size: 30rem;
      aspect-ratio: 16 / 10;
      padding: 0;
      border: 0;
      border-radius: var(--r12);
      overflow: hidden;
      background: var(--surface-alt);
      color: var(--primary);
      cursor: pointer;
    }
    .hero-photo-btn img {
      inline-size: 100%;
      block-size: 100%;
      object-fit: cover;
    }
    .header-meta {
      gap: var(--s2);
    }
    .header-meta h1 {
      margin: 0;
    }
    .meta-strip {
      gap: var(--s3);
    }
    .meta-item {
      display: inline-flex;
      align-items: center;
      gap: var(--s1);
    }
    .version-pill,
    .tax-pill {
      display: inline-flex;
      align-items: center;
      gap: var(--s1);
      padding: 0.2rem 0.7rem;
      border-radius: 2rem;
      font-size: 0.85rem;
      font-weight: 600;
      background: var(--surface);
      border: 1px solid var(--border);
      color: var(--text);
      text-decoration: none;
    }
    a.tax-pill:hover {
      border-color: var(--primary);
      color: var(--primary);
    }
    .hidden-pill {
      border-style: dashed;
    }
    .photo-strip {
      display: flex;
      gap: var(--s2);
      flex-wrap: wrap;
    }
    .strip-tile {
      inline-size: 5.5rem;
      block-size: 4.5rem;
      padding: 0;
      border: 2px solid var(--border);
      border-radius: var(--r8);
      overflow: hidden;
      background: var(--surface-alt);
      color: var(--primary);
      display: grid;
      place-items: center;
      cursor: pointer;
    }
    .strip-tile.is-primary {
      border-color: var(--primary);
    }
    .strip-tile img {
      inline-size: 100%;
      block-size: 100%;
      object-fit: cover;
    }
    .story-text {
      margin: 0;
      white-space: pre-wrap;
      line-height: 1.7;
    }
    .taxonomies-grid,
    .insights-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr));
      gap: var(--s4);
    }
    .pills-wrap {
      gap: var(--s2);
    }
    .extras-list,
    .plain-list {
      list-style: none;
      margin: 0;
      padding: 0;
      gap: var(--s2);
    }
    .extra-card {
      padding: var(--s3);
      border: 1px solid var(--border);
      border-radius: var(--r12);
      background: var(--surface);
      gap: var(--s3);
    }
    .extra-icon {
      display: inline-flex;
      color: var(--primary);
    }
    .extra-text,
    .dup-meta {
      gap: var(--s1);
    }
    .link-info {
      gap: var(--s2);
      min-inline-size: 0;
      flex: 1 1 auto;
    }
    .link-url {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      max-inline-size: 28rem;
    }
    .metadata-grid {
      gap: var(--s4);
    }
    .insight-box {
      padding: var(--s3);
      border: 1px solid var(--border);
      border-radius: var(--r12);
      background: var(--surface);
      gap: var(--s2);
    }
    .dup-row,
    .act-row {
      padding-block: var(--s2);
      border-block-end: 1px solid var(--border);
    }
    .empty-card {
      gap: var(--s3);
      align-items: flex-start;
    }
  `,
})
export class MemoryDetailPage implements OnInit, OnDestroy {
  private readonly memoriesDomain = inject(MemoriesDomain);
  private readonly media = inject(MediaDomain);
  private readonly session = inject(SessionCoordinator);
  protected readonly handoff = inject(MemoryComposerHandoff);
  protected fromMap() {
    return this.handoff.mapReturn?.memory === this.currentId;
  }
  private readonly lifecycle = inject(Lifecycle);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18n);

  private readonly viewer = viewChild.required<MediaViewerComponent>('viewer');
  private readonly duplicateModal = viewChild.required<Modal>('duplicateModal');
  private readonly deleteModal = viewChild.required<Modal>('deleteModal');

  protected readonly memory = signal<MemoryViewModel | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly unavailable = signal(false);
  protected readonly busy = signal(false);
  protected readonly actionBanner = signal('');
  protected readonly actionBannerTone = signal<'success' | 'danger' | 'warning' | 'info'>('info');

  protected readonly qualityWarnings = signal<readonly MemoryWarningModel[]>([]);
  protected readonly duplicateSuggestions = signal<readonly MemoryMatchModel[]>([]);
  protected readonly activities = signal<readonly MemoryAuditModel[]>([]);
  protected readonly hasMoreActivities = signal(false);
  protected readonly loadingActivities = signal(false);

  protected readonly duplicateError = signal('');
  protected readonly deleteError = signal('');
  protected readonly duplicateTitleControl = new FormControl('', {
    nonNullable: true,
    validators: [trimmedTextValidator(200, false)],
  });
  protected readonly duplicateForm = new FormGroup({
    title: this.duplicateTitleControl,
  });

  private readonly previewUrls = signal<Readonly<Record<string, string>>>({});
  private readonly heroUrl = signal('');
  private currentId = '';
  private readonly subs = new Set<Subscription>();
  private readonly unregisterLifecycle: () => void;

  protected readonly primaryIndex = computed(() => {
    const m = this.memory();
    if (!m) return 0;
    const idx = m.content.photos.indexOf(m.content.primary ?? '');
    return idx >= 0 ? idx : 0;
  });

  protected readonly primaryHeroUrl = computed(() => {
    const hero = this.heroUrl();
    if (hero) return localPreview(hero);
    const m = this.memory();
    const pid = m?.content.primary ?? m?.content.photos[0];
    return pid ? this.previewOf(pid) : null;
  });

  protected readonly validLinks = computed(() => {
    const raw = this.memory()?.content.links ?? [];
    const results: { url: string; providerLabel: MessageKey }[] = [];
    for (const entry of raw) {
      const check = validateExternalMediaUrl(entry);
      if (check.valid && check.normalizedUrl) {
        results.push({
          url: check.normalizedUrl,
          providerLabel: PROVIDER_LABELS[check.provider ?? 'https'],
        });
      }
    }
    return results;
  });

  protected readonly creatorLabel = computed(() => {
    const m = this.memory();
    if (!m?.creator) return '';
    return this.resolveActorLabel(m.creator, m.creatorName);
  });

  protected readonly editorLabel = computed(() => {
    const m = this.memory();
    if (!m?.lastEditor) return '';
    return this.resolveActorLabel(m.lastEditor, m.lastEditorName);
  });

  constructor() {
    this.unregisterLifecycle = this.lifecycle.register(() => {
      this.cancelSubs();
      this.memory.set(null);
      this.previewUrls.set({});
      this.heroUrl.set('');
    });
  }

  private readonly live = inject(LiveResource);
  private refreshSub?: Subscription;
  private related = new Subscription();
  private history = new Subscription();
  private stopRelated() {
    this.related.unsubscribe();
    this.history.unsubscribe();
    this.loadingActivities.set(false);
    this.qualityWarnings.set([]);
    this.duplicateSuggestions.set([]);
    this.activities.set([]);
    this.hasMoreActivities.set(false);
    this.heroUrl.set('');
    this.previewUrls.set({});
  }
  private readonly updates = effect(() => {
    if (this.live.revision()) untracked(() => this.reconcile());
  });
  protected reconcile() {
    if (!this.currentId || this.loading()) return;
    this.refreshSub?.unsubscribe();
    this.refreshSub = this.memoriesDomain.get(this.currentId).subscribe({
      next: (view) => {
        if (view.id !== this.currentId) return;
        const changed = view.version !== this.memory()?.version;
        this.memory.set(view);
        if (changed) {
          this.stopRelated();
          this.hydrateMedia(view);
          this.loadSupportingInsights(view.id);
        } else this.loadHistory(view.id);
      },
      error: () => {
        this.stopRelated();
        this.memory.set(null);
        this.loadError.set(true);
      },
    });
    this.track(this.refreshSub);
  }
  ngOnInit(): void {
    const routeSub = this.route.paramMap.subscribe((params) => {
      const id = params.get('id') ?? '';
      if (!id) {
        this.unavailable.set(true);
        this.loading.set(false);
        return;
      }
      if (this.currentId !== id) {
        this.request?.unsubscribe();
        this.refreshSub?.unsubscribe();
        this.memory.set(null);
        this.previewUrls.set({});
      }
      this.currentId = id;
      this.loadMemory();
    });
    this.track(routeSub);
  }

  private request?: Subscription;
  protected loadMemory(): void {
    this.request?.unsubscribe();
    this.refreshSub?.unsubscribe();
    this.stopRelated();
    if (!this.currentId) return;
    this.loading.set(true);
    this.loadError.set(false);
    this.unavailable.set(false);
    this.memory.set(null);

    const sub = (this.request = this.memoriesDomain.get(this.currentId).subscribe({
      next: (view) => {
        this.memory.set(view);
        this.loading.set(false);
        this.hydrateMedia(view);
        this.loadSupportingInsights(view.id);
      },
      error: (err: unknown) => {
        const mapped = mapApiError(err);
        this.loading.set(false);
        if (mapped.status === 404 || mapped.status === 403) {
          this.unavailable.set(true);
          if (mapped.status === 403) {
            void this.session.revalidate();
          }
        } else {
          this.loadError.set(true);
        }
      },
    }));
    this.track(sub);
  }

  protected numericOf(value: number | string | null | undefined): number {
    return memoryNumeric(value);
  }

  protected previewOf(id: string): string | null {
    const raw = this.previewUrls()[id];
    return raw ? localPreview(raw) : null;
  }

  protected formatCivil(value: string): string {
    try {
      return this.i18n.civil(value);
    } catch {
      return value;
    }
  }

  protected formatInstant(value: string): string {
    try {
      return this.i18n.instant(value);
    } catch {
      return value;
    }
  }

  protected openPhotoViewer(startIndex: number): void {
    const m = this.memory();
    if (!m) return;
    const photoAssets: MediaAsset[] = m.content.photos.map((id) => ({
      id,
      scope: 'shared',
      mime: 'image/jpeg',
      kind: 'photo',
      size: 0,
      width: 0,
      height: 0,
      version: 1,
      voice: false,
      seconds: null,
      captured: null,
      created: null,
    }));
    this.viewer().open(photoAssets, startIndex);
  }

  protected openExtraViewer(startIndex: number): void {
    const extras = this.memory()?.extraMedia ?? [];
    if (!extras.length) return;
    this.viewer().open(extras, startIndex);
  }

  protected downloadAsset(item: MemoryExtraAssetModel): void {
    const sub = this.media.downloadOriginal(item.id).subscribe({
      next: (part) => {
        const handle = this.media.createLocalPreview(part.blob);
        const anchor = document.createElement('a');
        anchor.href = handle.url;
        anchor.download = `ourchapter-${shortAssetCode(item.id)}.${extensionForMime(part.mime)}`;
        anchor.rel = 'noopener noreferrer';
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(() => handle.release(), 1000);
      },
      error: () => {
        this.actionBannerTone.set('danger');
        this.actionBanner.set(this.i18n.t('media.downloadFailed'));
      },
    });
    this.track(sub);
  }

  protected extraTitle(item: MemoryExtraAssetModel): string {
    const kindKey: MessageKey =
      item.kind === 'video'
        ? 'media.kindVideo'
        : item.voice
          ? 'media.kindVoice'
          : item.kind === 'audio'
            ? 'media.kindAudio'
            : 'media.kindAttachment';
    return this.i18n.t('media.itemTitle', {
      kind: this.i18n.t(kindKey),
      code: shortAssetCode(item.id),
    });
  }

  protected extraMeta(item: MemoryExtraAssetModel): string {
    const parts: string[] = [];
    const bytes = numeric(item.size);
    if (bytes > 0) parts.push(formatBytes(bytes, this.i18n.locale()));
    const sec = nullableNumeric(item.seconds);
    if (sec !== null && sec > 0) parts.push(formatDuration(sec, this.i18n.locale()));
    return parts.join(' · ');
  }

  protected warningText(warning: MemoryWarningModel): MessageKey {
    return WARNING_LABELS[warning.code] ?? 'memories.warningMediaMissing';
  }

  protected matchReasons(match: MemoryMatchModel): string {
    return match.reasons
      .map((r) => this.i18n.t(REASON_LABELS[r] ?? 'memories.reasonSimilar'))
      .join(' · ');
  }

  protected loadMoreActivities(): void {
    const m = this.memory();
    const list = this.activities();
    if (!m || !list.length || this.loadingActivities()) return;
    const before = list[list.length - 1]?.id;
    if (!before) return;
    this.loadingActivities.set(true);
    const sub = this.memoriesDomain.activities(m.id, before).subscribe({
      next: (rows) => {
        this.activities.update((cur) => [...cur, ...rows]);
        this.hasMoreActivities.set(rows.length >= 50);
        this.loadingActivities.set(false);
      },
      error: () => this.loadingActivities.set(false),
    });
    this.history.add(sub);
  }

  protected openDuplicateModal(): void {
    const m = this.memory();
    if (!m) return;
    this.duplicateError.set('');
    this.duplicateTitleControl.reset('');
    this.duplicateModal().open();
  }

  protected confirmDuplicate(): void {
    const m = this.memory();
    if (!m || this.busy()) return;
    this.duplicateTitleControl.markAsTouched();
    if (this.duplicateTitleControl.invalid) return;
    this.busy.set(true);
    this.duplicateError.set('');
    const ticket = this.memoriesDomain.prepareDuplicate(
      m.id,
      memoryNumeric(m.version),
      this.duplicateTitleControl.value || null,
    );
    const sub = ticket.send().subscribe({
      next: (receipt) => {
        this.busy.set(false);
        this.duplicateModal().close();
        this.actionBannerTone.set('success');
        this.actionBanner.set(this.i18n.t('memories.duplicateSuccess'));
        void this.router.navigate(['/app/memories', receipt.id]);
      },
      error: (err: unknown) => {
        this.busy.set(false);
        const mapped = mapApiError(err);
        if (mapped.status === 409) {
          this.duplicateError.set(this.i18n.t('memories.duplicateConflict'));
          this.loadMemory();
        } else {
          this.duplicateError.set(mapped.title || this.i18n.t(fallbackErrorKey(mapped)));
        }
      },
    });
    this.track(sub);
  }

  protected openDeleteModal(): void {
    this.deleteError.set('');
    this.deleteModal().open();
  }

  protected confirmDelete(): void {
    const m = this.memory();
    if (!m || this.busy()) return;
    this.busy.set(true);
    this.deleteError.set('');
    const sub = this.memoriesDomain.softDelete(m.id, memoryNumeric(m.version)).subscribe({
      next: () => {
        this.busy.set(false);
        this.deleteModal().close();
        this.handoff.setListBanner(this.i18n.t('memories.deleteSuccessBanner'));
        void this.router.navigate(['/app/memories']);
      },
      error: (err: unknown) => {
        this.busy.set(false);
        const mapped = mapApiError(err);
        if (mapped.status === 409) {
          this.deleteError.set(this.i18n.t('memories.deleteConflict'));
          this.loadMemory();
        } else {
          this.deleteError.set(mapped.title || this.i18n.t(fallbackErrorKey(mapped)));
        }
      },
    });
    this.track(sub);
  }

  private resolveActorLabel(actorId: string, serverName?: string | null): string {
    const me = this.session.account();
    if (me && me.id === actorId) {
      return me.displayName?.trim() || this.i18n.t('memories.detailActorYou');
    }
    return serverName?.trim() || this.i18n.t('memories.detailActorPartner');
  }

  private hydrateMedia(view: MemoryViewModel): void {
    this.related = new Subscription();
    const primaryId = view.content.primary ?? view.content.photos[0];
    if (primaryId) {
      const heroSub = this.media.acquirePreview(primaryId, 'preview').subscribe({
        next: (url) => this.heroUrl.set(url),
        error: () => {
          /* fallback to thumb */
        },
      });
      this.related.add(heroSub);
    }
    for (const id of view.content.photos) {
      const sub = this.media.acquirePreview(id, 'small').subscribe({
        next: (url) => this.previewUrls.update((cur) => ({ ...cur, [id]: url })),
        error: () => {
          /* fallback icon */
        },
      });
      this.related.add(sub);
    }
  }

  private loadSupportingInsights(id: string): void {
    const qSub = this.memoriesDomain.quality(id).subscribe({
      next: (rows) => this.qualityWarnings.set(rows),
      error: () => this.qualityWarnings.set([]),
    });
    this.related.add(qSub);

    const dSub = this.memoriesDomain.duplicateSuggestions(id).subscribe({
      next: (rows) => this.duplicateSuggestions.set(rows),
      error: () => this.duplicateSuggestions.set([]),
    });
    this.related.add(dSub);
    this.loadHistory(id);
  }
  private loadHistory(id: string) {
    this.history.unsubscribe();
    this.history = new Subscription();
    this.loadingActivities.set(false);
    const aSub = this.memoriesDomain.activities(id).subscribe({
      next: (rows) => {
        this.activities.set(rows);
        this.hasMoreActivities.set(rows.length >= 50);
      },
      error: () => this.activities.set([]),
    });
    this.history.add(aSub);
  }

  private track(sub: Subscription): void {
    this.subs.add(sub);
    sub.add(() => this.subs.delete(sub));
  }

  private cancelSubs(): void {
    this.stopRelated();
    for (const sub of this.subs) sub.unsubscribe();
    this.subs.clear();
  }

  ngOnDestroy(): void {
    this.unregisterLifecycle();
    this.cancelSubs();
  }
}
