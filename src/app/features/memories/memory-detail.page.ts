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
  LucideChevronLeft,
  LucideChevronRight,
  LucideCopy,
  LucideDownload,
  LucideExternalLink,
  LucideFileText,
  LucideFilm,
  LucideImage,
  LucideMapPin,
  LucideMic,
  LucideMusic,
  LucidePencil,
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
import { BookSwipe } from '@shared/motion/book-swipe';
import { PageCurlOverlay, type PageCurlEvent } from '@shared/motion/page-curl';
import { ScrollAwaken } from '@shared/motion/scroll-awaken';
import { LivingText } from '@shared/typography/living-text';
import { Button } from '@shared/ui/buttons';
import { localPreview } from '@shared/ui/cards';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';
import { trimmedTextValidator } from '@shared/utils/validators';
import { MemoryCraftEmblem } from './memory-craft-emblem';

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
    LucideChevronLeft,
    LucideChevronRight,
    LucidePencil,
    LucideCopy,
    LucideTrash2,
    LucideCalendar,
    LucideMapPin,
    LucideImage,
    LucideFilm,
    LucideMusic,
    LucideMic,
    LucideFileText,
    LucideDownload,
    LucideExternalLink,
    LucideTriangleAlert,
    Field,
    Button,
    NoticeView,
    StateView,
    Modal,
    MediaViewerComponent,
    BookSwipe,
    PageCurlOverlay,
    ScrollAwaken,
    LivingText,
    MemoryCraftEmblem,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './memory-detail.page.scss',
  host: {
    '(window:keydown)': 'onBookKey($event)',
  },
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
        <!-- Silk Bookmark Ribbons above the open book -->
        <nav
          class="book-bookmarks"
          role="tablist"
          [attr.aria-label]="'memories.bookChaptersLabel' | t"
        >
          @for (tab of spreads(); track tab.id; let idx = $index) {
            <button
              type="button"
              role="tab"
              class="bookmark-tab"
              [attr.aria-selected]="spreadIndex() === idx"
              [attr.data-testid]="'detail-spread-tab-' + tab.id"
              (click)="goToSpread(idx)"
            >
              <span class="tab-num">{{ numericOf(idx + 1) }}</span>
              <span>{{ tab.label | t }}</span>
            </button>
          }
        </nav>

        <!-- Open Living Memory Book -->
        <div class="memory-book-assembly" data-testid="memory-living-book" ocScrollAwaken>
          <div
            class="memory-book-paper"
            ocBookSwipe
            (swipeNext)="turnSpread(1)"
            (swipePrev)="turnSpread(-1)"
          >
            <div class="book-spine-shadow" aria-hidden="true"></div>
            <oc-page-curl-overlay [curl]="curl()" />

            @switch (activeSpreadId()) {
              @case ('story') {
                <div class="book-spread">
                  <!-- Page 1: Full Uncropped Mounted Photograph + Date/Place Stamp -->
                  <section class="book-page photo-page">
                    <div class="photo-mount">
                      <button
                        type="button"
                        class="hero-photo-btn"
                        data-testid="memory-hero-photo"
                        [attr.aria-label]="
                          'memories.detailOpenPhotoLabel' | t: { index: spotlightIndex() + 1 }
                        "
                        (click)="openPhotoViewer(spotlightIndex())"
                      >
                        @if (spotlightPhotoUrl(); as src) {
                          <img class="hero-photo-backdrop" [src]="src" alt="" aria-hidden="true" />
                          <img
                            class="hero-photo-full"
                            [src]="src"
                            [alt]="'memories.cardPhotoAlt' | t: { title: m.content.title }"
                          />
                        } @else {
                          <svg lucideImage [size]="42" aria-hidden="true"></svg>
                        }
                        <span class="gold-corner gc-tl" aria-hidden="true"></span>
                        <span class="gold-corner gc-tr" aria-hidden="true"></span>
                        <span class="gold-corner gc-bl" aria-hidden="true"></span>
                        <span class="gold-corner gc-br" aria-hidden="true"></span>
                      </button>

                      <div class="photo-stamp-bar">
                        <span class="meta-item" data-testid="memory-detail-date">
                          <svg lucideCalendar [size]="15" aria-hidden="true"></svg>
                          <time [attr.datetime]="m.content.date">{{
                            formatCivil(m.content.date)
                          }}</time>
                        </span>
                        @if (m.content.location) {
                          <span class="meta-item" data-testid="memory-detail-location">
                            <svg lucideMapPin [size]="15" aria-hidden="true"></svg>
                            <bdi>{{ m.content.location }}</bdi>
                          </span>
                        }
                        @if (
                          (m.content.latitude ?? null) !== null &&
                          (m.content.longitude ?? null) !== null
                        ) {
                          <span class="meta-item">
                            {{ 'memories.latitude' | t }} <bdi>{{ m.content.latitude }}</bdi> ·
                            {{ 'memories.longitude' | t }} <bdi>{{ m.content.longitude }}</bdi>
                          </span>
                        }
                      </div>

                      @if (m.content.photos.length > 1) {
                        <div class="photo-strip" data-testid="memory-photo-gallery">
                          @for (photoId of m.content.photos; track photoId; let idx = $index) {
                            <button
                              type="button"
                              class="strip-tile"
                              [class.is-active]="idx === spotlightIndex()"
                              [attr.aria-label]="
                                'memories.detailOpenPhotoLabel' | t: { index: idx + 1 }
                              "
                              [attr.data-testid]="'detail-photo-' + idx"
                              (click)="selectSpotlightPhoto(idx)"
                            >
                              @if (previewOf(photoId); as src) {
                                <img [src]="src" alt="" loading="lazy" />
                              } @else {
                                <svg lucideImage [size]="18" aria-hidden="true"></svg>
                              }
                            </button>
                          }
                        </div>
                      }
                    </div>
                    <span class="page-folio-num" aria-hidden="true">{{ numericOf(1) }}</span>
                  </section>

                  <!-- Page 2: Chapter Title, Story, Categories & Tags -->
                  <section class="book-page story-page">
                    <div class="chapter-masthead">
                      <oc-memory-craft-emblem kind="frame" />
                      <oc-living-text
                        class="whisper-line"
                        variant="handwritten"
                        reveal="ink"
                        [durationMs]="1550"
                        [text]="'memories.detailWhisper' | t"
                      />
                      <h1 class="chapter-title" data-testid="memory-detail-title">
                        <oc-living-text
                          tag="span"
                          variant="inherit"
                          reveal="curtain"
                          [delayMs]="150"
                          [durationMs]="1350"
                          [text]="m.content.title"
                        />
                      </h1>
                      <div class="ornament-rule" aria-hidden="true">
                        <span></span><i>✦</i><span></span>
                      </div>
                    </div>

                    <div class="story-body-sheet">
                      @if (m.content.description) {
                        <p class="story-text" data-testid="memory-detail-description">
                          <bdi>{{ m.content.description }}</bdi>
                        </p>
                      } @else {
                        <p class="story-empty">{{ 'memories.bookNoStoryYet' | t }}</p>
                      }
                    </div>

                    <div class="seals-footer">
                      <div class="seal-group">
                        <span class="seal-group-label">{{
                          'memories.detailCategoriesHeading' | t
                        }}</span>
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
                              <span
                                class="tax-pill hidden-pill"
                                [style.border-color]="cat.color || null"
                              >
                                <bdi>{{ cat.name }}</bdi>
                                <small>({{ 'categories.badgeHidden' | t }})</small>
                              </span>
                            }
                          }
                        </div>
                      </div>

                      @if (m.content.tags?.length) {
                        <div class="seal-group">
                          <span class="seal-group-label">{{
                            'memories.detailTagsHeading' | t
                          }}</span>
                          <div class="oc-row pills-wrap" data-testid="memory-detail-tags">
                            @for (tag of m.content.tags ?? []; track tag) {
                              <a
                                class="tax-pill"
                                [routerLink]="['/app/memories']"
                                [queryParams]="{ tag: tag }"
                              >
                                #<bdi>{{ tag }}</bdi>
                              </a>
                            }
                          </div>
                        </div>
                      }
                    </div>
                    <span class="page-folio-num" aria-hidden="true">{{ numericOf(2) }}</span>
                  </section>
                </div>
              }

              @case ('keepsakes') {
                <div class="book-spread">
                  <!-- Page 3: Scrapbook Photos -->
                  <section class="book-page">
                    <div class="chapter-header">
                      <oc-memory-craft-emblem kind="photos" />
                      <h2 class="page-section-title">
                        {{ 'memories.detailPhotosHeading' | t: { count: m.content.photos.length } }}
                      </h2>
                    </div>
                    <div class="scrapbook-grid">
                      @for (photoId of m.content.photos; track photoId; let idx = $index) {
                        <button
                          type="button"
                          class="scrapbook-print"
                          [attr.aria-label]="
                            'memories.detailOpenPhotoLabel' | t: { index: idx + 1 }
                          "
                          (click)="openPhotoViewer(idx)"
                        >
                          @if (previewOf(photoId); as src) {
                            <img [src]="src" alt="" loading="lazy" />
                          } @else {
                            <svg lucideImage [size]="24" aria-hidden="true"></svg>
                          }
                          <small class="paper-muted">{{ numericOf(idx + 1) }}</small>
                        </button>
                      }
                    </div>
                    <span class="page-folio-num" aria-hidden="true">{{ numericOf(3) }}</span>
                  </section>

                  <!-- Page 4: Voice/Video Keepsakes & Vintage Music/Cinema Tickets -->
                  <section class="book-page">
                    @if (m.extraMedia?.length) {
                      <div class="oc-stack" data-testid="memory-detail-extras">
                        <div class="chapter-header">
                          <oc-memory-craft-emblem kind="extras" />
                          <h2 class="page-section-title">
                            {{ 'memories.detailExtrasHeading' | t }}
                          </h2>
                        </div>
                        <ul class="extras-list oc-stack">
                          @for (item of m.extraMedia ?? []; track item.id; let idx = $index) {
                            <li class="keepsake-ticket">
                              <div class="oc-row oc-between">
                                <span class="ticket-provider">
                                  @if (item.kind === 'video') {
                                    <svg lucideFilm [size]="15" aria-hidden="true"></svg>
                                  } @else if (item.voice) {
                                    <svg lucideMic [size]="15" aria-hidden="true"></svg>
                                  } @else if (item.kind === 'audio') {
                                    <svg lucideMusic [size]="15" aria-hidden="true"></svg>
                                  } @else {
                                    <svg lucideFileText [size]="15" aria-hidden="true"></svg>
                                  }
                                  <bdi>{{ extraTitle(item) }}</bdi>
                                </span>
                                <small class="paper-muted">
                                  <bdi>{{ extraMeta(item) }}</bdi>
                                </small>
                              </div>
                              <div class="oc-row">
                                <button
                                  type="button"
                                  class="ticket-action"
                                  [attr.data-testid]="'detail-play-extra-' + idx"
                                  (click)="openExtraViewer(idx)"
                                >
                                  {{ 'memories.detailPlayMedia' | t }}
                                </button>
                                <button
                                  type="button"
                                  class="paper-btn"
                                  [attr.data-testid]="'detail-download-extra-' + idx"
                                  (click)="downloadAsset(item)"
                                >
                                  <svg lucideDownload [size]="15" aria-hidden="true"></svg>
                                  {{ 'memories.detailDownloadMedia' | t }}
                                </button>
                              </div>
                            </li>
                          }
                        </ul>
                      </div>
                    }

                    @if (validLinks().length) {
                      <div class="oc-stack" data-testid="memory-detail-links">
                        <div class="chapter-header">
                          <oc-memory-craft-emblem kind="links" />
                          <div>
                            <h2 class="page-section-title">
                              {{ 'memories.detailLinksHeading' | t }}
                            </h2>
                            <p class="paper-muted">{{ 'memories.detailVisiblePlayerNote' | t }}</p>
                          </div>
                        </div>
                        <ul class="extras-list oc-stack">
                          @for (item of validLinks(); track item.url) {
                            <li class="keepsake-ticket">
                              <div class="oc-row oc-between">
                                <span class="ticket-provider">{{ item.providerLabel | t }}</span>
                              </div>
                              <span dir="ltr" class="link-url">
                                <bdi>{{ item.url }}</bdi>
                              </span>
                              <a
                                class="ticket-action"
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
                      </div>
                    }
                    <span class="page-folio-num" aria-hidden="true">{{ numericOf(4) }}</span>
                  </section>
                </div>
              }

              @case ('notes') {
                <div class="book-spread">
                  <!-- Margin Notes & Reactions on Warm Ruled Journal Paper -->
                  <section class="book-page ruled-page">
                    <div class="chapter-header">
                      <oc-memory-craft-emblem kind="story" />
                      <h2 class="page-section-title">{{ 'memories.bookMarginNotesTitle' | t }}</h2>
                    </div>
                    <oc-social
                      [id]="m.id"
                      [summary]="m.social"
                      [expanded]="true"
                      [paper]="true"
                      (changed)="reconcile()"
                    />
                    <span class="page-folio-num" aria-hidden="true">{{
                      numericOf(spreads().length * 2 - 1)
                    }}</span>
                  </section>

                  <!-- Heirloom Colophon & Insights -->
                  <section class="book-page" data-testid="memory-detail-insights">
                    <div class="chapter-header">
                      <oc-memory-craft-emblem kind="insights" />
                      <h2 class="page-section-title">{{ 'memories.detailInsightsHeading' | t }}</h2>
                    </div>

                    <div class="colophon-card oc-stack" data-testid="memory-detail-metadata">
                      <div class="oc-row oc-between">
                        <h3>{{ 'memories.detailMetadataHeading' | t }}</h3>
                        <span class="version-seal" data-testid="memory-detail-version">
                          {{ 'memories.detailVersion' | t: { version: numericOf(m.version) } }}
                        </span>
                      </div>
                      <div class="oc-row colophon-meta">
                        @if (creatorLabel(); as creator) {
                          <span>{{ 'memories.detailCreatedBy' | t: { name: creator } }}</span>
                        }
                        @if (m.created) {
                          <span>
                            <bdi>{{
                              'memories.detailCreatedAt' | t: { date: formatInstant(m.created) }
                            }}</bdi>
                          </span>
                        }
                        @if (editorLabel(); as editor) {
                          <span>{{ 'memories.detailUpdatedBy' | t: { name: editor } }}</span>
                        }
                        @if (m.updated) {
                          <span>
                            <bdi>{{
                              'memories.detailUpdatedAt' | t: { date: formatInstant(m.updated) }
                            }}</bdi>
                          </span>
                        }
                      </div>
                    </div>

                    <div class="colophon-card oc-stack">
                      <h3 class="oc-row">
                        <svg lucideTriangleAlert [size]="16" aria-hidden="true"></svg>
                        {{ 'memories.detailQualityTitle' | t }}
                      </h3>
                      @if (qualityWarnings().length) {
                        <ul class="plain-list oc-stack">
                          @for (w of qualityWarnings(); track $index) {
                            <li class="paper-muted">{{ warningText(w) | t }}</li>
                          }
                        </ul>
                      } @else {
                        <p class="paper-muted">{{ 'memories.detailQualityClean' | t }}</p>
                      }
                    </div>

                    <div class="colophon-card oc-stack">
                      <h3>{{ 'memories.detailDuplicatesTitle' | t }}</h3>
                      @if (duplicateSuggestions().length) {
                        <ul class="plain-list oc-stack" data-testid="duplicate-suggestions-list">
                          @for (match of duplicateSuggestions(); track match.id) {
                            <li class="oc-row oc-between dup-row">
                              <div class="oc-stack" style="gap: 0.15rem">
                                <strong>
                                  {{
                                    'memories.detailDuplicatesScore'
                                      | t: { score: numericOf(match.score) }
                                  }}
                                </strong>
                                <small class="paper-muted">{{ matchReasons(match) }}</small>
                              </div>
                              <a class="paper-btn" [routerLink]="['/app/memories', match.id]">
                                {{ 'memories.detailDuplicatesOpen' | t }}
                              </a>
                            </li>
                          }
                        </ul>
                      } @else {
                        <p class="paper-muted">{{ 'memories.detailDuplicatesNone' | t }}</p>
                      }
                    </div>

                    <div class="colophon-card oc-stack">
                      <h3>{{ 'memories.detailActivitiesTitle' | t }}</h3>
                      @if (activities().length) {
                        <ul class="plain-list oc-stack" data-testid="memory-activities-list">
                          @for (act of activities(); track act.id) {
                            <li class="oc-row oc-between act-row">
                              <span>
                                <bdi>{{ act.author }}</bdi> ·
                                {{ act.description || ('memories.edit' | t) }}
                                @if (act.version) {
                                  <small class="paper-muted">
                                    ({{
                                      'memories.detailActivityVersion'
                                        | t: { version: numericOf(act.version) }
                                    }})
                                  </small>
                                }
                              </span>
                              <small class="paper-muted">
                                <bdi>{{ formatInstant(act.at) }}</bdi>
                              </small>
                            </li>
                          }
                        </ul>
                        @if (hasMoreActivities()) {
                          <div class="oc-row">
                            <button
                              type="button"
                              class="paper-btn"
                              data-testid="memory-activities-more"
                              [disabled]="loadingActivities()"
                              (click)="loadMoreActivities()"
                            >
                              {{ 'memories.detailActivitiesLoadMore' | t }}
                            </button>
                          </div>
                        }
                      } @else {
                        <p class="paper-muted">{{ 'memories.detailActivitiesEmpty' | t }}</p>
                      }
                    </div>
                    <span class="page-folio-num" aria-hidden="true">{{
                      numericOf(spreads().length * 2)
                    }}</span>
                  </section>
                </div>
              }
            }

            <!-- Living Corner Curl button to flip smoothly -->
            @if (spreadIndex() < spreads().length - 1) {
              <button
                type="button"
                class="book-corner-curl"
                data-testid="detail-book-corner-turn"
                [attr.aria-label]="'memories.bookNextSpread' | t"
                [attr.title]="'memories.bookNextSpread' | t"
                (click)="turnSpread(1)"
              >
                <span class="corner-fold" aria-hidden="true"></span>
              </button>
            }
          </div>
        </div>

        <!-- Tactile Next / Previous Bar + Mobile Swipe Hint -->
        <nav class="book-nav-bar" [attr.aria-label]="'memories.bookTurnControls' | t">
          <button
            type="button"
            class="book-turn-btn"
            data-testid="detail-book-prev"
            [disabled]="spreadIndex() === 0"
            (click)="turnSpread(-1)"
          >
            <svg lucideChevronLeft [size]="17" class="oc-direction" aria-hidden="true"></svg>
            <span>{{ 'common.previous' | t }}</span>
          </button>

          <span class="book-page-status" role="status">
            {{
              'memories.pageOf'
                | t: { page: numericOf(spreadIndex() + 1), total: numericOf(spreads().length) }
            }}
          </span>

          <button
            type="button"
            class="book-turn-btn"
            data-testid="detail-book-next"
            [disabled]="spreadIndex() >= spreads().length - 1"
            (click)="turnSpread(1)"
          >
            <span>{{ 'common.next' | t }}</span>
            <svg lucideChevronRight [size]="17" class="oc-direction" aria-hidden="true"></svg>
          </button>
        </nav>
        <p class="swipe-hint">{{ 'memories.bookSwipeHint' | t }}</p>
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

  protected readonly chosenPhotoIndex = signal<number | null>(null);
  protected readonly spotlightIndex = computed(() => {
    const m = this.memory();
    const chosen = this.chosenPhotoIndex();
    if (m && chosen !== null && chosen >= 0 && chosen < m.content.photos.length) return chosen;
    return this.primaryIndex();
  });

  protected readonly spotlightPhotoUrl = computed(() => {
    const m = this.memory();
    if (!m) return null;
    const idx = this.spotlightIndex();
    const pid = m.content.photos[idx] ?? m.content.primary ?? m.content.photos[0];
    if (pid === m.content.primary) {
      const hero = this.heroUrl();
      if (hero) return localPreview(hero);
    }
    return pid ? this.previewOf(pid) : null;
  });

  protected readonly spreads = computed<
    readonly { id: 'story' | 'keepsakes' | 'notes'; label: MessageKey }[]
  >(() => {
    const m = this.memory();
    const hasKeepsakes =
      !!m &&
      (m.content.photos.length > 1 ||
        (m.extraMedia?.length ?? 0) > 0 ||
        this.validLinks().length > 0);
    return [
      { id: 'story', label: 'memories.bookTabStory' },
      ...(hasKeepsakes
        ? [{ id: 'keepsakes' as const, label: 'memories.bookTabKeepsakes' as MessageKey }]
        : []),
      { id: 'notes', label: 'memories.bookTabNotes' },
    ];
  });

  protected readonly spreadIndex = signal(0);
  protected readonly activeSpreadId = computed(
    () => this.spreads()[this.spreadIndex()]?.id ?? 'story',
  );
  protected readonly curl = signal<PageCurlEvent | null>(null);
  private curlSeq = 0;

  protected goToSpread(target: number): void {
    const max = this.spreads().length - 1;
    const next = Math.max(0, Math.min(max, target));
    const cur = this.spreadIndex();
    if (next === cur) return;
    this.curl.set({ seq: ++this.curlSeq, direction: next > cur ? 'forward' : 'backward' });
    this.spreadIndex.set(next);
  }

  protected turnSpread(delta: 1 | -1): void {
    this.goToSpread(this.spreadIndex() + delta);
  }

  protected selectSpotlightPhoto(index: number): void {
    this.chosenPhotoIndex.set(index);
  }

  protected onBookKey(event: KeyboardEvent): void {
    if (
      event.isComposing ||
      !this.memory() ||
      (event.target as HTMLElement | null)?.closest(
        'input, textarea, select, dialog, [contenteditable]',
      )
    ) {
      return;
    }
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const rtl = this.i18n.locale() === 'ar';
    const forward = rtl ? event.key === 'ArrowLeft' : event.key === 'ArrowRight';
    this.turnSpread(forward ? 1 : -1);
  }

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
        this.spreadIndex.set(0);
        this.chosenPhotoIndex.set(null);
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
      const sub = this.media.acquirePreview(id, 'preview').subscribe({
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
