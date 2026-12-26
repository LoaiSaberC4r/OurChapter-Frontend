import {
  afterNextRender,
  AfterRenderRef,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  OnDestroy,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  LucideChevronLeft,
  LucideChevronRight,
  LucideDownload,
  LucideFileText,
  LucideInfo,
  LucideMaximize2,
  LucideMic,
  LucideMinimize2,
  LucideMusic,
  LucidePause,
  LucidePlay,
  LucideRotateCcw,
  LucideVolume2,
  LucideVolumeX,
  LucideZoomIn,
  LucideZoomOut,
} from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import {
  formatDuration,
  MediaDomain,
  numeric,
  shortAssetCode,
  type MediaAsset,
  type PrivateMediaHandle,
  type StreamMode,
} from '@domains/media/index';
import { Button } from '@shared/ui/buttons';
import { localPreview } from '@shared/ui/cards';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';
import {
  formatAssetDate,
  formatAssetDuration,
  formatAssetSize,
  mediaAssetTitle,
  mediaKindLabel,
  mediaPreviewAlt,
  triggerBlobDownload,
} from './media-helpers';

@Component({
  selector: 'oc-media-viewer',
  imports: [
    TranslatePipe,
    LucideChevronLeft,
    LucideChevronRight,
    LucideDownload,
    LucideInfo,
    LucideMaximize2,
    LucideMinimize2,
    LucideZoomIn,
    LucideZoomOut,
    LucideRotateCcw,
    LucidePlay,
    LucidePause,
    LucideVolume2,
    LucideVolumeX,
    LucideMic,
    LucideMusic,
    LucideFileText,
    Modal,
    Button,
    StateView,
    NoticeView,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <oc-modal
      #dialog
      variant="viewer"
      [heading]="viewerTitle()"
      [closeLabel]="'common.close' | t"
      (closed)="onClosed()"
      (keydown)="onKeydown($event)"
    >
      <div #stageHost class="viewer-root oc-stack" data-testid="media-viewer">
        @if (activeAsset(); as item) {
          <div class="viewer-toolbar oc-row oc-between">
            <div class="oc-row meta-badges">
              <span class="type-badge" data-testid="viewer-type-badge">
                {{ kindLabel(item) }}
              </span>
              @if (assets().length > 1) {
                <span class="oc-metadata" data-testid="viewer-position">
                  {{ 'media.viewerPosition' | t: { current: index() + 1, total: assets().length } }}
                </span>
              }
              <span class="oc-metadata"
                ><bdi>{{ sizeLabel(item) }}</bdi></span
              >
              @if (dateLabel(item); as dateText) {
                <span class="oc-metadata"
                  ><bdi>{{ dateText }}</bdi></span
                >
              }
              @if (durationLabel(item); as durText) {
                <span class="oc-metadata"
                  ><bdi>{{ durText }}</bdi></span
                >
              }
            </div>

            <div class="oc-row toolbar-actions">
              @if (item.kind === 'photo' && mediaUrl()) {
                <button
                  ocButton
                  variant="ghost"
                  data-testid="viewer-zoom-out"
                  [blocked]="zoom() <= 1"
                  [iconLabel]="'media.viewerZoomOut' | t"
                  (click)="adjustZoom(-0.5)"
                >
                  <svg lucideZoomOut [size]="18" aria-hidden="true"></svg>
                </button>
                <span class="zoom-pill" data-testid="viewer-zoom-level">
                  {{ 'media.viewerZoomLevel' | t: { percent: zoomPercent() } }}
                </span>
                <button
                  ocButton
                  variant="ghost"
                  data-testid="viewer-zoom-in"
                  [blocked]="zoom() >= 3"
                  [iconLabel]="'media.viewerZoomIn' | t"
                  (click)="adjustZoom(0.5)"
                >
                  <svg lucideZoomIn [size]="18" aria-hidden="true"></svg>
                </button>
                @if (zoom() > 1) {
                  <button
                    ocButton
                    variant="ghost"
                    data-testid="viewer-zoom-reset"
                    [iconLabel]="'media.viewerZoomReset' | t"
                    (click)="resetZoom()"
                  >
                    <svg lucideRotateCcw [size]="18" aria-hidden="true"></svg>
                  </button>
                }
              }

              <button
                ocButton
                variant="ghost"
                data-testid="viewer-fullscreen"
                [iconLabel]="
                  (isFullscreen() ? 'media.viewerExitFullscreen' : 'media.viewerFullscreen') | t
                "
                (click)="toggleFullscreen()"
              >
                @if (isFullscreen()) {
                  <svg lucideMinimize2 [size]="18" aria-hidden="true"></svg>
                } @else {
                  <svg lucideMaximize2 [size]="18" aria-hidden="true"></svg>
                }
              </button>

              <button
                ocButton
                variant="secondary"
                data-testid="viewer-details"
                (click)="openDetails.emit(item)"
              >
                <svg lucideInfo [size]="16" aria-hidden="true"></svg>
                {{ 'media.viewerOpenDetails' | t }}
              </button>

              <button
                ocButton
                variant="secondary"
                data-testid="viewer-download"
                [loading]="downloading()"
                (click)="downloadOriginal(item)"
              >
                <svg lucideDownload [size]="16" aria-hidden="true"></svg>
                {{ (downloading() ? 'media.viewerDownloading' : 'media.viewerDownload') | t }}
              </button>
            </div>
          </div>

          @if (downloadError()) {
            <oc-notice
              tone="danger"
              [dismissLabel]="'common.close' | t"
              (dismiss)="downloadError.set('')"
            >
              {{ downloadError() }}
            </oc-notice>
          }

          <div class="viewer-stage" data-testid="viewer-stage">
            @if (loadFailed()) {
              <oc-state
                state="error"
                [label]="'media.viewerLoadFailed' | t"
                [actionLabel]="'media.viewerRetry' | t"
                (action)="loadCurrent()"
              />
            } @else if (item.kind === 'photo') {
              @if (loading()) {
                <oc-state state="loading" [label]="'media.viewerLoading' | t" />
              } @else if (safeUrl(); as src) {
                <div
                  class="photo-viewport"
                  [class.zoomed]="zoom() > 1"
                  [class.panning]="dragging()"
                  (pointerdown)="startPan($event)"
                  (pointermove)="movePan($event)"
                  (pointerup)="endPan($event)"
                  (pointercancel)="endPan($event)"
                >
                  <img
                    class="viewer-photo"
                    [src]="src"
                    [alt]="previewAlt(item)"
                    [style.transform]="photoTransform()"
                    draggable="false"
                    data-testid="viewer-photo"
                    (error)="loadFailed.set(true)"
                  />
                </div>
              } @else {
                <oc-state state="unavailable" [label]="'media.viewerLoadFailed' | t" />
              }
            } @else if (item.kind === 'video') {
              <div class="video-container oc-stack" [attr.data-stream-mode]="streamMode() || ''">
                @if (loading()) {
                  <oc-state state="loading" [label]="'media.viewerLoading' | t" />
                }
                <video
                  #videoEl
                  class="viewer-video"
                  [class.hidden-until-ready]="loading()"
                  [poster]="safePosterUrl() || ''"
                  playsinline
                  controls
                  [attr.aria-label]="'media.viewerVideoLabel' | t"
                  data-testid="viewer-video"
                  (loadedmetadata)="syncMediaElement(videoEl)"
                  (durationchange)="syncMediaElement(videoEl)"
                  (timeupdate)="syncMediaElement(videoEl)"
                  (play)="playing.set(true)"
                  (pause)="playing.set(false)"
                  (ended)="playing.set(false)"
                  (volumechange)="syncMediaElement(videoEl)"
                ></video>
                <div class="media-controls oc-row" data-testid="viewer-media-controls">
                  <button
                    ocButton
                    variant="secondary"
                    data-testid="viewer-play-toggle"
                    [blocked]="loading()"
                    (click)="togglePlay(videoEl)"
                  >
                    @if (playing()) {
                      <svg lucidePause [size]="16" aria-hidden="true"></svg>
                      {{ 'media.viewerPause' | t }}
                    } @else {
                      <svg lucidePlay [size]="16" aria-hidden="true"></svg>
                      {{ 'media.viewerPlay' | t }}
                    }
                  </button>
                  <input
                    type="range"
                    class="seek-slider"
                    data-testid="viewer-seek-slider"
                    min="0"
                    [max]="mediaDuration() || 1"
                    step="0.1"
                    [value]="mediaTime()"
                    [disabled]="loading()"
                    [attr.aria-label]="'media.viewerSeek' | t"
                    (input)="seekMedia(videoEl, $event)"
                  />
                  <span class="time-text">
                    <bdi>{{ timeDisplay() }}</bdi>
                  </span>
                  <button
                    ocButton
                    variant="ghost"
                    [iconLabel]="(muted() ? 'media.viewerUnmute' : 'media.viewerMute') | t"
                    (click)="toggleMute(videoEl)"
                  >
                    @if (muted()) {
                      <svg lucideVolumeX [size]="18" aria-hidden="true"></svg>
                    } @else {
                      <svg lucideVolume2 [size]="18" aria-hidden="true"></svg>
                    }
                  </button>
                  <input
                    type="range"
                    class="volume-slider"
                    min="0"
                    max="1"
                    step="0.05"
                    [value]="muted() ? 0 : volume()"
                    [attr.aria-label]="'media.viewerVolume' | t"
                    (input)="setVolume(videoEl, $event)"
                  />
                </div>
              </div>
            } @else if (item.kind === 'audio') {
              <div
                class="audio-stage oc-stack"
                data-testid="viewer-audio-stage"
                [attr.data-stream-mode]="streamMode() || ''"
              >
                <div class="audio-hero oc-row">
                  <div class="audio-icon" aria-hidden="true">
                    @if (item.voice) {
                      <svg lucideMic [size]="36"></svg>
                    } @else {
                      <svg lucideMusic [size]="36"></svg>
                    }
                  </div>
                  <div class="oc-stack audio-meta">
                    <span class="type-badge" data-testid="viewer-audio-kind">
                      {{ (item.voice ? 'media.viewerVoiceBadge' : 'media.viewerAudioBadge') | t }}
                    </span>
                    <strong class="oc-title">{{ viewerTitle() }}</strong>
                    <span class="oc-metadata" dir="ltr"
                      ><bdi>{{ item.mime }}</bdi></span
                    >
                  </div>
                </div>

                @if (loading()) {
                  <oc-state state="loading" [label]="'media.viewerLoading' | t" />
                }

                <audio
                  #audioEl
                  class="viewer-audio"
                  [class.hidden-until-ready]="loading()"
                  controls
                  [attr.aria-label]="'media.viewerAudioLabel' | t"
                  data-testid="viewer-audio"
                  (loadedmetadata)="syncMediaElement(audioEl)"
                  (durationchange)="syncMediaElement(audioEl)"
                  (timeupdate)="syncMediaElement(audioEl)"
                  (play)="playing.set(true)"
                  (pause)="playing.set(false)"
                  (ended)="playing.set(false)"
                  (volumechange)="syncMediaElement(audioEl)"
                ></audio>
                <div class="media-controls oc-row" data-testid="viewer-media-controls">
                  <button
                    ocButton
                    variant="secondary"
                    data-testid="viewer-play-toggle"
                    [blocked]="loading()"
                    (click)="togglePlay(audioEl)"
                  >
                    @if (playing()) {
                      <svg lucidePause [size]="16" aria-hidden="true"></svg>
                      {{ 'media.viewerPause' | t }}
                    } @else {
                      <svg lucidePlay [size]="16" aria-hidden="true"></svg>
                      {{ 'media.viewerPlay' | t }}
                    }
                  </button>
                  <input
                    type="range"
                    class="seek-slider"
                    data-testid="viewer-seek-slider"
                    min="0"
                    [max]="mediaDuration() || 1"
                    step="0.1"
                    [value]="mediaTime()"
                    [disabled]="loading()"
                    [attr.aria-label]="'media.viewerSeek' | t"
                    (input)="seekMedia(audioEl, $event)"
                  />
                  <span class="time-text">
                    <bdi>{{ timeDisplay() }}</bdi>
                  </span>
                  <button
                    ocButton
                    variant="ghost"
                    [iconLabel]="(muted() ? 'media.viewerUnmute' : 'media.viewerMute') | t"
                    (click)="toggleMute(audioEl)"
                  >
                    @if (muted()) {
                      <svg lucideVolumeX [size]="18" aria-hidden="true"></svg>
                    } @else {
                      <svg lucideVolume2 [size]="18" aria-hidden="true"></svg>
                    }
                  </button>
                  <input
                    type="range"
                    class="volume-slider"
                    min="0"
                    max="1"
                    step="0.05"
                    [value]="muted() ? 0 : volume()"
                    [attr.aria-label]="'media.viewerVolume' | t"
                    (input)="setVolume(audioEl, $event)"
                  />
                </div>
              </div>
            } @else {
              @if (loading()) {
                <oc-state state="loading" [label]="'media.viewerLoading' | t" />
              } @else {
                <div class="attachment-stage oc-stack" data-testid="viewer-attachment-stage">
                  <div class="oc-row">
                    <div class="audio-icon" aria-hidden="true">
                      <svg lucideFileText [size]="32"></svg>
                    </div>
                    <div class="oc-stack audio-meta">
                      <strong>{{ 'media.viewerAttachmentInfo' | t }}</strong>
                      <span class="oc-metadata" dir="ltr">
                        <bdi>{{ item.mime }}</bdi>
                      </span>
                      <span class="oc-metadata">
                        <bdi>{{ sizeLabel(item) }} · #{{ assetCode(item) }}</bdi>
                      </span>
                    </div>
                  </div>
                  <small class="oc-metadata">{{ 'media.viewerAttachmentSafeNote' | t }}</small>
                  @if (textPreview() !== null) {
                    <pre class="text-preview" data-testid="viewer-text-preview">{{
                      textPreview()
                    }}</pre>
                  } @else {
                    <p class="oc-metadata">{{ 'media.viewerAttachmentNoPreview' | t }}</p>
                  }
                </div>
              }
            }
          </div>

          @if (assets().length > 1) {
            <div class="oc-row oc-between nav-footer">
              <button
                ocButton
                variant="secondary"
                data-testid="viewer-prev"
                [blocked]="index() <= 0"
                (click)="step(-1)"
              >
                <svg lucideChevronLeft [size]="18" class="oc-direction" aria-hidden="true"></svg>
                {{ 'media.viewerPrevious' | t }}
              </button>
              <button
                ocButton
                variant="secondary"
                data-testid="viewer-next"
                [blocked]="index() + 1 >= assets().length"
                (click)="step(1)"
              >
                {{ 'media.viewerNext' | t }}
                <svg lucideChevronRight [size]="18" class="oc-direction" aria-hidden="true"></svg>
              </button>
            </div>
          }
        }
      </div>
    </oc-modal>
  `,
  styles: `
    .viewer-root {
      gap: var(--s3);
    }
    .viewer-toolbar {
      gap: var(--s2);
    }
    .meta-badges,
    .toolbar-actions {
      gap: var(--s2);
    }
    .type-badge,
    .zoom-pill {
      padding: 0.15rem 0.65rem;
      border-radius: 2rem;
      background: var(--surface);
      border: 1px solid var(--border);
      color: var(--text);
      font-size: 0.8125rem;
      font-weight: 600;
    }
    .viewer-stage {
      min-block-size: 16rem;
      background: var(--surface-alt);
      border: 1px solid var(--border);
      border-radius: var(--r12);
      padding: var(--s3);
      display: grid;
      place-items: center;
      overflow: hidden;
    }
    .photo-viewport {
      inline-size: 100%;
      block-size: min(62dvh, 36rem);
      overflow: hidden;
      display: grid;
      place-items: center;
      touch-action: none;
      user-select: none;
    }
    .photo-viewport.zoomed {
      cursor: grab;
    }
    .photo-viewport.panning {
      cursor: grabbing;
    }
    .viewer-photo {
      max-inline-size: 100%;
      max-block-size: 100%;
      object-fit: contain;
      transform-origin: center center;
      transition: transform 80ms ease-out;
    }
    .video-container,
    .audio-stage,
    .attachment-stage {
      inline-size: 100%;
      gap: var(--s3);
    }
    .viewer-video {
      inline-size: 100%;
      max-block-size: min(58dvh, 34rem);
      background: #1a1613;
      border-radius: var(--r8);
    }
    .hidden-until-ready {
      display: none;
    }
    .audio-hero {
      gap: var(--s4);
      padding: var(--s4);
      background: var(--surface);
      border-radius: var(--r12);
      border: 1px solid var(--border);
    }
    .audio-icon {
      inline-size: 4rem;
      block-size: 4rem;
      border-radius: 50%;
      background: var(--surface-alt);
      color: var(--primary);
      display: grid;
      place-items: center;
      flex-shrink: 0;
    }
    .audio-meta {
      gap: var(--s1);
    }
    .viewer-audio {
      inline-size: 100%;
    }
    .media-controls {
      padding: var(--s2) var(--s3);
      background: var(--surface);
      border-radius: var(--r8);
      border: 1px solid var(--border);
      gap: var(--s2);
    }
    .seek-slider {
      flex: 1 1 10rem;
      min-inline-size: 6rem;
      accent-color: var(--primary);
    }
    .volume-slider {
      inline-size: 5rem;
      accent-color: var(--primary);
    }
    .time-text {
      font-size: 0.8125rem;
      font-variant-numeric: tabular-nums;
      color: var(--text);
    }
    .text-preview {
      margin: 0;
      padding: var(--s4);
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--r8);
      max-block-size: 50dvh;
      overflow: auto;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 0.875rem;
      color: var(--text);
    }
    .nav-footer {
      padding-block-start: var(--s1);
    }
  `,
})
export class MediaViewerComponent implements OnDestroy {
  private readonly media = inject(MediaDomain);
  private readonly lifecycle = inject(Lifecycle);
  private readonly i18n = inject(I18n);
  private readonly injector = inject(Injector);

  readonly openDetails = output<MediaAsset>();
  readonly closed = output<void>();

  private readonly dialog = viewChild.required<Modal>('dialog');
  private readonly stageHost = viewChild<ElementRef<HTMLElement>>('stageHost');
  private readonly videoEl = viewChild<ElementRef<HTMLVideoElement>>('videoEl');
  private readonly audioEl = viewChild<ElementRef<HTMLAudioElement>>('audioEl');

  protected readonly assets = signal<readonly MediaAsset[]>([]);
  protected readonly index = signal(-1);
  protected readonly loading = signal(false);
  protected readonly loadFailed = signal(false);
  protected readonly mediaUrl = signal('');
  protected readonly posterUrl = signal('');
  protected readonly streamMode = signal<StreamMode | null>(null);
  protected readonly textPreview = signal<string | null>(null);
  protected readonly downloading = signal(false);
  protected readonly downloadError = signal('');
  protected readonly isFullscreen = signal(false);

  protected readonly zoom = signal(1);
  protected readonly panX = signal(0);
  protected readonly panY = signal(0);
  protected readonly dragging = signal(false);

  protected readonly playing = signal(false);
  protected readonly mediaTime = signal(0);
  protected readonly mediaDuration = signal(0);
  protected readonly volume = signal(1);
  protected readonly muted = signal(false);

  private activeHandle?: PrivateMediaHandle;
  private posterHandle?: PrivateMediaHandle;
  private activeStreamRelease?: () => void;
  private attachRef?: AfterRenderRef;
  private loadSub?: Subscription;
  private posterSub?: Subscription;
  private downloadSub?: Subscription;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragOriginX = 0;
  private dragOriginY = 0;
  private activePointerId: number | null = null;
  private loadGeneration = 0;
  private readonly unregisterLifecycle: () => void;

  protected readonly activeAsset = computed(() => this.assets()[this.index()] ?? null);

  protected readonly viewerTitle = computed(() => {
    const item = this.activeAsset();
    return item ? mediaAssetTitle(item, this.i18n) : this.i18n.t('media.viewerHeading');
  });

  protected readonly safeUrl = computed(() => {
    const raw = this.mediaUrl();
    return raw ? localPreview(raw) : null;
  });

  protected readonly safePosterUrl = computed(() => {
    const raw = this.posterUrl();
    return raw ? localPreview(raw) : null;
  });

  protected readonly zoomPercent = computed(() => Math.round(this.zoom() * 100));

  protected readonly photoTransform = computed(
    () => `translate3d(${this.panX()}px, ${this.panY()}px, 0) scale(${this.zoom()})`,
  );

  protected readonly timeDisplay = computed(() => {
    const locale = this.i18n.locale();
    return `${formatDuration(this.mediaTime(), locale)} / ${formatDuration(this.mediaDuration(), locale)}`;
  });

  private readonly onFullscreenChange = () => {
    this.isFullscreen.set(!!document.fullscreenElement);
  };

  constructor() {
    this.unregisterLifecycle = this.lifecycle.register(() => {
      this.releaseResources();
      if (this.index() >= 0) {
        this.index.set(-1);
        this.assets.set([]);
        this.dialog().close();
      }
    });
    if (typeof document !== 'undefined') {
      document.addEventListener('fullscreenchange', this.onFullscreenChange);
    }
  }

  open(list: readonly MediaAsset[], startIndex = 0): void {
    if (!list.length) return;
    const bounded = Math.max(0, Math.min(list.length - 1, startIndex));
    this.assets.set(list);
    this.index.set(bounded);
    this.dialog().open();
    this.loadCurrent();
  }

  close(): void {
    this.dialog().close();
  }

  protected onClosed(): void {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {
        /* ignore fullscreen exit errors */
      });
    }
    this.releaseResources();
    this.index.set(-1);
    this.assets.set([]);
    this.closed.emit();
  }

  protected step(delta: number): void {
    const next = this.index() + delta;
    if (next < 0 || next >= this.assets().length) return;
    this.index.set(next);
    this.loadCurrent();
  }

  protected onKeydown(event: KeyboardEvent): void {
    const target = event.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      const forward = (event.key === 'ArrowRight') === (document.dir !== 'rtl');
      this.step(forward ? 1 : -1);
    } else if (this.activeAsset()?.kind === 'photo') {
      if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        this.adjustZoom(0.5);
      } else if (event.key === '-') {
        event.preventDefault();
        this.adjustZoom(-0.5);
      } else if (event.key === '0') {
        event.preventDefault();
        this.resetZoom();
      }
    }
  }

  protected adjustZoom(delta: number): void {
    const next = Math.max(1, Math.min(3, Math.round((this.zoom() + delta) * 10) / 10));
    this.zoom.set(next);
    if (next <= 1) {
      this.panX.set(0);
      this.panY.set(0);
    }
  }

  protected resetZoom(): void {
    this.zoom.set(1);
    this.panX.set(0);
    this.panY.set(0);
  }

  protected startPan(event: PointerEvent): void {
    if (this.zoom() <= 1) return;
    const target = event.currentTarget;
    if (target instanceof HTMLElement) {
      target.setPointerCapture(event.pointerId);
    }
    this.activePointerId = event.pointerId;
    this.dragging.set(true);
    this.dragStartX = event.clientX;
    this.dragStartY = event.clientY;
    this.dragOriginX = this.panX();
    this.dragOriginY = this.panY();
  }

  protected movePan(event: PointerEvent): void {
    if (!this.dragging() || this.activePointerId !== event.pointerId) return;
    const maxOffset = (this.zoom() - 1) * 320;
    const dx = this.dragOriginX + (event.clientX - this.dragStartX);
    const dy = this.dragOriginY + (event.clientY - this.dragStartY);
    this.panX.set(Math.max(-maxOffset, Math.min(maxOffset, dx)));
    this.panY.set(Math.max(-maxOffset, Math.min(maxOffset, dy)));
  }

  protected endPan(event: PointerEvent): void {
    if (this.activePointerId !== event.pointerId) return;
    this.activePointerId = null;
    this.dragging.set(false);
  }

  protected async toggleFullscreen(): Promise<void> {
    if (typeof document === 'undefined') return;
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {
        /* ignore */
      });
      return;
    }
    const host = this.stageHost()?.nativeElement;
    if (host?.requestFullscreen) {
      await host.requestFullscreen().catch(() => {
        /* ignore */
      });
    }
  }

  protected loadCurrent(): void {
    this.releaseResources();
    const generation = ++this.loadGeneration;
    this.resetZoom();
    this.playing.set(false);
    this.mediaTime.set(0);
    this.mediaDuration.set(0);
    this.downloadError.set('');
    this.textPreview.set(null);
    this.loadFailed.set(false);
    this.streamMode.set(null);

    const item = this.activeAsset();
    if (!item) return;

    if (item.kind === 'photo') {
      this.loading.set(true);
      this.loadSub = this.media.loadPreview(item.id, 'preview').subscribe({
        next: (handle) => {
          this.activeHandle = handle;
          this.mediaUrl.set(handle.url);
          this.loading.set(false);
        },
        error: () => {
          this.loadFailed.set(true);
          this.loading.set(false);
        },
      });
      return;
    }

    if (item.kind === 'video' || item.kind === 'audio') {
      this.loading.set(true);
      this.mediaDuration.set(numeric(item.seconds));
      if (item.kind === 'video') {
        this.posterSub = this.media.loadPreview(item.id).subscribe({
          next: (handle) => {
            this.posterHandle = handle;
            this.posterUrl.set(handle.url);
          },
          error: () => {
            this.posterUrl.set('');
          },
        });
      }
      // Attach progressive streaming once Angular commits the <video> / <audio> element to the DOM.
      this.attachRef = afterNextRender(
        () => {
          this.attachRef = undefined;
          if (generation !== this.loadGeneration) return;
          const element =
            item.kind === 'video' ? this.videoEl()?.nativeElement : this.audioEl()?.nativeElement;
          if (!element) {
            this.loadFailed.set(true);
            this.loading.set(false);
            return;
          }
          this.activeStreamRelease = this.media.attachProgressivePlayback(element, item.id, {
            knownDuration: numeric(item.seconds) || undefined,
            onMode: (mode) => {
              if (generation === this.loadGeneration) this.streamMode.set(mode);
            },
            onReady: () => {
              if (generation === this.loadGeneration) this.loading.set(false);
            },
            onFailure: () => {
              if (generation === this.loadGeneration) {
                this.loadFailed.set(true);
                this.loading.set(false);
              }
            },
          });
        },
        { injector: this.injector },
      );
      return;
    }

    // Safe attachment inspection: only UTF-8 plain text is previewed inline as text.
    if (item.mime === 'text/plain') {
      this.loading.set(true);
      this.loadSub = this.media.loadTextAttachment(item.id).subscribe({
        next: (text) => {
          this.textPreview.set(text);
          this.loading.set(false);
        },
        error: () => {
          this.loadFailed.set(true);
          this.loading.set(false);
        },
      });
    }
  }

  protected downloadOriginal(item: MediaAsset): void {
    if (this.downloading()) return;
    this.downloading.set(true);
    this.downloadError.set('');
    this.downloadSub?.unsubscribe();
    this.downloadSub = this.media.downloadOriginal(item.id).subscribe({
      next: (part) => {
        triggerBlobDownload(part.blob, item.id, part.mime || item.mime);
        this.downloading.set(false);
      },
      error: () => {
        this.downloadError.set(this.i18n.t('media.downloadFailed'));
        this.downloading.set(false);
      },
    });
  }

  protected togglePlay(el: HTMLMediaElement): void {
    if (el.paused) {
      void el.play().catch(() => {
        this.playing.set(false);
      });
    } else {
      el.pause();
    }
  }

  protected seekMedia(el: HTMLMediaElement, event: Event): void {
    if (!(event.target instanceof HTMLInputElement)) return;
    const next = Number(event.target.value);
    if (Number.isFinite(next)) {
      el.currentTime = next;
      this.mediaTime.set(next);
    }
  }

  protected toggleMute(el: HTMLMediaElement): void {
    el.muted = !el.muted;
    this.muted.set(el.muted);
  }

  protected setVolume(el: HTMLMediaElement, event: Event): void {
    if (!(event.target instanceof HTMLInputElement)) return;
    const next = Number(event.target.value);
    if (Number.isFinite(next)) {
      el.volume = Math.max(0, Math.min(1, next));
      el.muted = el.volume === 0;
      this.volume.set(el.volume);
      this.muted.set(el.muted);
    }
  }

  protected syncMediaElement(el: HTMLMediaElement): void {
    this.mediaTime.set(Number.isFinite(el.currentTime) ? el.currentTime : 0);
    if (Number.isFinite(el.duration) && el.duration > 0) {
      this.mediaDuration.set(el.duration);
    }
    this.volume.set(el.volume);
    this.muted.set(el.muted);
  }

  protected kindLabel(item: MediaAsset): string {
    return mediaKindLabel(item.kind, item.voice, this.i18n);
  }

  protected previewAlt(item: MediaAsset): string {
    return mediaPreviewAlt(item, this.i18n);
  }

  protected sizeLabel(item: MediaAsset): string {
    return formatAssetSize(item.size, this.i18n);
  }

  protected dateLabel(item: MediaAsset): string {
    return formatAssetDate(item.captured ?? item.created, this.i18n);
  }

  protected durationLabel(item: MediaAsset): string {
    return formatAssetDuration(item.seconds, this.i18n);
  }

  protected assetCode(item: MediaAsset): string {
    return shortAssetCode(item.id);
  }

  private releaseResources(): void {
    this.loadGeneration++;
    this.attachRef?.destroy();
    this.attachRef = undefined;
    this.activeStreamRelease?.();
    this.activeStreamRelease = undefined;
    this.loadSub?.unsubscribe();
    this.loadSub = undefined;
    this.posterSub?.unsubscribe();
    this.posterSub = undefined;
    this.downloadSub?.unsubscribe();
    this.downloadSub = undefined;
    this.downloading.set(false);
    this.activeHandle?.release();
    this.activeHandle = undefined;
    this.posterHandle?.release();
    this.posterHandle = undefined;
    this.mediaUrl.set('');
    this.posterUrl.set('');
    this.streamMode.set(null);
    this.textPreview.set(null);
  }

  ngOnDestroy(): void {
    this.unregisterLifecycle();
    if (typeof document !== 'undefined') {
      document.removeEventListener('fullscreenchange', this.onFullscreenChange);
    }
    this.releaseResources();
  }
}
