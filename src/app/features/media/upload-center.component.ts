import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  OnDestroy,
  output,
  signal,
  untracked,
} from '@angular/core';
import {
  LucideFileText,
  LucideFilm,
  LucideImage,
  LucideMic,
  LucideMusic,
  LucidePause,
  LucidePlay,
  LucideRefreshCw,
  LucideRotateCcw,
  LucideShieldCheck,
  LucideX,
} from '@lucide/angular';
import { SessionCoordinator } from '@core/auth/session';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import type { Checkpoint, Scope } from '@core/media-transport/upload-rules';
import {
  MEDIA_ACCEPT,
  MediaDomain,
  MediaUploadManager,
  type ManagedUploadEntry,
  type RecoverableUpload,
} from '@domains/media/index';
import { Button } from '@shared/ui/buttons';
import { localPreview } from '@shared/ui/cards';
import { NoticeView } from '@shared/ui/feedback';
import { FilePicker } from '@shared/ui/files';
import { ScrollAwaken } from '@shared/motion/scroll-awaken';
import { LivingText } from '@shared/typography/living-text';
import { DarkroomEmblem } from './darkroom-emblem';
import { formatAssetSize, uploadErrorMessage, uploadStatusText } from './media-helpers';

@Component({
  selector: 'oc-upload-center',
  imports: [
    TranslatePipe,
    LucideImage,
    LucideFilm,
    LucideMusic,
    LucideMic,
    LucideFileText,
    LucidePause,
    LucidePlay,
    LucideRotateCcw,
    LucideRefreshCw,
    LucideShieldCheck,
    LucideX,
    FilePicker,
    Button,
    NoticeView,
    ScrollAwaken,
    LivingText,
    DarkroomEmblem,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="upload-center oc-panel oc-stack"
      ocScrollAwaken
      aria-labelledby="upload-center-heading"
      data-testid="upload-center"
    >
      <div class="oc-row oc-between">
        <div class="upload-head-identity">
          <oc-darkroom-emblem kind="upload" [active]="activeManager().hasActiveUploads()" />
          <div class="oc-stack heading-group">
            <h2 id="upload-center-heading">
              <oc-living-text
                tag="span"
                variant="inherit"
                [text]="'media.uploadTitle' | t"
                reveal="curtain"
                [durationMs]="1250"
              />
            </h2>
            @if (!compact()) {
              <p class="oc-metadata">{{ 'media.uploadSubtitle' | t }}</p>
            }
          </div>
        </div>
        @if (activeManager().totalCount() > 0) {
          <div class="oc-row">
            @if (canPauseAny()) {
              <button
                ocButton
                variant="secondary"
                data-testid="upload-pause-all"
                (click)="activeManager().pauseAll()"
              >
                <svg lucidePause [size]="16" aria-hidden="true"></svg>
                {{ 'media.uploadPauseAll' | t }}
              </button>
            }
            @if (canResumeAny()) {
              <button
                ocButton
                variant="secondary"
                data-testid="upload-resume-all"
                (click)="activeManager().resumeAll()"
              >
                <svg lucidePlay [size]="16" aria-hidden="true"></svg>
                {{ 'media.uploadResumeAll' | t }}
              </button>
            }
            @if (hasFinished()) {
              <button
                ocButton
                variant="ghost"
                data-testid="upload-clear-finished"
                (click)="activeManager().clearFinished()"
              >
                {{ 'media.uploadClearFinished' | t }}
              </button>
            }
          </div>
        }
      </div>

      <oc-picker
        data-testid="upload-picker"
        [label]="'media.uploadDropLabel' | t"
        [multiple]="true"
        [accept]="accept()"
        (picked)="onFilesPicked($event)"
      />
      <small class="oc-metadata">{{ 'media.uploadLimitsHint' | t }}</small>

      @if (recoveryError()) {
        <oc-notice
          tone="danger"
          [dismissLabel]="'common.close' | t"
          (dismiss)="recoveryError.set('')"
        >
          {{ recoveryError() }}
        </oc-notice>
      }

      @if (activeManager().recoverableCheckpoints().length > 0) {
        <div class="recoverable-box oc-stack" data-testid="upload-recoverable-section">
          <div class="oc-stack heading-group">
            <strong>{{ 'media.uploadRecoverableHeading' | t }}</strong>
            <small class="oc-metadata">{{ 'media.uploadRecoverableSubtitle' | t }}</small>
          </div>
          <ul class="queue-list oc-stack">
            @for (item of activeManager().recoverableCheckpoints(); track item.checkpoint.id) {
              <li
                class="queue-item oc-stack"
                [attr.data-testid]="'recoverable-item-' + item.checkpoint.id"
              >
                <div class="oc-row oc-between">
                  <strong class="file-name"
                    ><bdi>{{ item.checkpoint.filename }}</bdi></strong
                  >
                  <span class="oc-metadata">
                    {{
                      'media.uploadRecoverableProgress'
                        | t
                          : {
                              received: sizeText(item.received),
                              total: sizeText(item.checkpoint.size),
                            }
                    }}
                  </span>
                </div>
                <div class="oc-row item-actions">
                  <label class="oc-btn secondary recover-label">
                    {{ 'media.uploadRecoverFile' | t }}
                    <input
                      type="file"
                      class="oc-sr"
                      data-testid="upload-recover-persisted-input"
                      [accept]="item.checkpoint.mime"
                      (change)="onRecoverFile(item.checkpoint, $event)"
                    />
                  </label>
                  <button
                    ocButton
                    variant="ghost"
                    data-testid="upload-recover-persisted-discard"
                    (click)="discardRecoverable(item)"
                  >
                    {{ 'media.uploadRecoverDiscard' | t }}
                  </button>
                </div>
              </li>
            }
          </ul>
        </div>
      }

      @if (activeManager().totalCount() > 0) {
        <div class="overall-box oc-stack" data-testid="upload-overall">
          <div class="oc-row oc-between">
            <strong>
              {{ 'media.uploadOverallProgress' | t: { percent: activeManager().overallPercent() } }}
            </strong>
            <span class="oc-metadata" role="status">
              {{
                'media.uploadQueueSummary'
                  | t
                    : {
                        active: activeManager().activeCount(),
                        ready: activeManager().completedCount() + activeManager().duplicateCount(),
                        failed: activeManager().failedCount(),
                      }
              }}
            </span>
          </div>
          <progress
            class="progress-bar"
            [attr.aria-label]="
              'media.uploadOverallProgress' | t: { percent: activeManager().overallPercent() }
            "
            [value]="activeManager().overallPercent()"
            max="100"
          ></progress>
        </div>

        @if (
          activeManager().failedCount() > 0 &&
          activeManager().totalCount() > activeManager().failedCount()
        ) {
          <oc-notice tone="warning" data-testid="upload-partial-notice">
            {{ 'media.uploadPartialNotice' | t }}
          </oc-notice>
        }

        <ul class="queue-list oc-stack" data-testid="upload-queue">
          @for (item of activeManager().entries(); track item.key) {
            <li
              class="queue-item oc-stack"
              [attr.data-status]="item.status()"
              [attr.data-testid]="'upload-item-' + item.key"
            >
              <div class="item-top">
                <div class="thumb-box" aria-hidden="true">
                  @if (safePreview(item.previewUrl()); as src) {
                    <img [src]="src" alt="" />
                  } @else if (item.kind === 'photo') {
                    <svg lucideImage [size]="22"></svg>
                  } @else if (item.kind === 'video') {
                    <svg lucideFilm [size]="22"></svg>
                  } @else if (item.voiceSeconds !== undefined) {
                    <svg lucideMic [size]="22"></svg>
                  } @else if (item.kind === 'audio') {
                    <svg lucideMusic [size]="22"></svg>
                  } @else {
                    <svg lucideFileText [size]="22"></svg>
                  }
                </div>

                <div class="item-meta oc-stack">
                  <div class="oc-row oc-between">
                    <strong class="file-name"
                      ><bdi>{{ item.name }}</bdi></strong
                    >
                    <span class="status-pill" [attr.data-status]="item.status()" role="status">
                      {{ statusText(item) }}
                    </span>
                  </div>
                  <div class="oc-row oc-metadata">
                    <span
                      ><bdi>{{ sizeText(item.size) }}</bdi></span
                    >
                    @if (item.mime) {
                      <span dir="ltr"
                        ><bdi>{{ item.mime }}</bdi></span
                      >
                    }
                  </div>
                </div>

                <button
                  type="button"
                  class="oc-btn ghost icon"
                  [attr.aria-label]="'media.uploadDismiss' | t"
                  [disabled]="item.busy()"
                  (click)="activeManager().dismiss(item.key)"
                >
                  <svg lucideX [size]="18" aria-hidden="true"></svg>
                </button>
              </div>

              @if (
                item.status() === 'uploading' ||
                item.status() === 'paused' ||
                item.status() === 'processing' ||
                item.status() === 'initializing' ||
                item.status() === 'validating'
              ) {
                <progress
                  class="progress-bar"
                  [attr.aria-label]="item.name"
                  [attr.value]="item.percent()"
                  max="100"
                ></progress>
              }

              @if (item.errorCode()) {
                <p role="alert" class="item-error" data-testid="upload-item-error">
                  {{ errorText(item.errorCode()) }}
                </p>
              }

              @if (item.status() === 'duplicate' && item.duplicateOf(); as existingId) {
                <div class="duplicate-box oc-stack" data-testid="upload-duplicate-notice">
                  <p class="oc-metadata">{{ 'media.uploadDuplicateExplanation' | t }}</p>
                  <div class="oc-row">
                    <button
                      ocButton
                      variant="secondary"
                      data-testid="upload-reuse-existing"
                      (click)="viewExisting.emit(existingId)"
                    >
                      {{ 'media.uploadReuseExisting' | t }}
                    </button>
                  </div>
                </div>
              }

              @if (item.checkpoint(); as cp) {
                <div class="checkpoint-box oc-stack" data-testid="upload-checkpoint-box">
                  <p class="oc-metadata">{{ 'media.uploadCheckpointSaved' | t }}</p>
                  <label class="oc-btn secondary recover-label">
                    {{ 'media.uploadRecoverFile' | t }}
                    <input
                      type="file"
                      class="oc-sr"
                      [accept]="cp.mime"
                      (change)="onRecoverFile(cp, $event)"
                    />
                  </label>
                </div>
              }

              <div class="oc-row item-actions">
                @if (item.canPause()) {
                  <button
                    ocButton
                    variant="secondary"
                    data-testid="upload-pause"
                    (click)="activeManager().pause(item.key)"
                  >
                    <svg lucidePause [size]="16" aria-hidden="true"></svg>
                    {{ 'media.uploadPause' | t }}
                  </button>
                }
                @if (item.canResume()) {
                  <button
                    ocButton
                    variant="secondary"
                    data-testid="upload-resume"
                    (click)="activeManager().resume(item.key)"
                  >
                    <svg lucidePlay [size]="16" aria-hidden="true"></svg>
                    {{ 'media.uploadResume' | t }}
                  </button>
                }
                @if (item.canCancel()) {
                  <button
                    ocButton
                    variant="ghost"
                    data-testid="upload-cancel"
                    [loading]="item.busy()"
                    (click)="activeManager().cancel(item.key)"
                  >
                    {{ 'media.uploadCancel' | t }}
                  </button>
                }
                @if (item.canCheckpoint() && !item.checkpoint()) {
                  <button
                    ocButton
                    variant="ghost"
                    data-testid="upload-save-checkpoint"
                    (click)="saveCheckpoint(item.key)"
                  >
                    <svg lucideShieldCheck [size]="16" aria-hidden="true"></svg>
                    {{ 'media.uploadSaveCheckpoint' | t }}
                  </button>
                }
                @if (item.canRetry()) {
                  <button
                    ocButton
                    variant="secondary"
                    data-testid="upload-retry"
                    [loading]="item.busy()"
                    (click)="activeManager().retry(item.key)"
                  >
                    <svg lucideRotateCcw [size]="16" aria-hidden="true"></svg>
                    {{ 'media.uploadRetry' | t }}
                  </button>
                }
                @if (item.canCheck()) {
                  <button
                    ocButton
                    variant="ghost"
                    data-testid="upload-check"
                    (click)="activeManager().check(item.key)"
                  >
                    <svg lucideRefreshCw [size]="16" aria-hidden="true"></svg>
                    {{ 'media.uploadCheckStatus' | t }}
                  </button>
                }
              </div>
            </li>
          }
        </ul>
      }
    </section>
  `,
  styles: `
    .upload-center {
      background: var(--glass-bg, var(--surface));
      border-color: var(--glass-border, var(--border));
      box-shadow: var(--glass-shadow, none);
    }
    .upload-head-identity {
      display: flex;
      align-items: center;
      gap: 0.85rem;
    }
    .heading-group {
      gap: var(--s1);
    }
    .overall-box {
      padding: var(--s3);
      border-radius: var(--r12);
      background: var(--surface-alt);
      gap: var(--s2);
    }
    .progress-bar {
      accent-color: var(--primary);
      inline-size: 100%;
      block-size: 0.55rem;
    }
    .queue-list {
      list-style: none;
      padding: 0;
      margin: 0;
      gap: var(--s3);
    }
    .queue-item {
      padding: var(--s3);
      border: 1px solid var(--border);
      border-radius: var(--r12);
      background: var(--surface);
      gap: var(--s2);
    }
    .item-top {
      display: grid;
      grid-template-columns: 3.25rem minmax(0, 1fr) auto;
      gap: var(--s3);
      align-items: center;
    }
    .thumb-box {
      inline-size: 3.25rem;
      block-size: 3.25rem;
      border-radius: var(--r8);
      background: var(--surface-alt);
      color: var(--primary);
      display: grid;
      place-items: center;
      overflow: hidden;
      border: 1px solid var(--border);
    }
    .thumb-box img {
      inline-size: 100%;
      block-size: 100%;
      object-fit: cover;
    }
    .item-meta {
      gap: var(--s1);
      min-inline-size: 0;
    }
    .file-name {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      max-inline-size: 100%;
    }
    .status-pill {
      padding: 0.15rem 0.6rem;
      border-radius: 2rem;
      font-size: 0.8125rem;
      font-weight: 600;
      background: var(--surface);
      border: 1px solid var(--border);
      color: var(--text);
    }
    .status-pill[data-status='ready'],
    .status-pill[data-status='duplicate'] {
      border-color: var(--success);
      color: var(--success);
    }
    .status-pill[data-status='failed'],
    .status-pill[data-status='denied'] {
      border-color: var(--danger);
      color: var(--danger);
    }
    .status-pill[data-status='paused'] {
      border-color: var(--warning);
      color: var(--warning);
    }
    .item-error {
      color: var(--danger);
      font-size: 0.875rem;
      margin: 0;
    }
    .duplicate-box,
    .checkpoint-box,
    .recoverable-box {
      padding: var(--s3);
      border-radius: var(--r8);
      background: var(--surface-alt);
      gap: var(--s2);
    }
    .recover-label {
      justify-self: start;
      cursor: pointer;
    }
    .item-actions {
      gap: var(--s2);
    }
  `,
})
export class UploadCenterComponent implements OnDestroy {
  private readonly media = inject(MediaDomain);
  private readonly session = inject(SessionCoordinator);
  private readonly i18n = inject(I18n);

  readonly scope = input<Scope>('shared');
  readonly accept = input(MEDIA_ACCEPT);
  readonly compact = input(false);
  readonly manager = input<MediaUploadManager | null>(null);
  readonly chunkBytes = input<number | undefined>(undefined);

  readonly assetReady = output<string>();
  readonly viewExisting = output<string>();

  protected readonly recoveryError = signal('');
  private readonly ownedManager = this.media.createUploadManager();
  private readonly announcedReadyIds = new Set<string>();

  protected readonly activeManager = computed(() => this.manager() ?? this.ownedManager);

  protected readonly canPauseAny = computed(() =>
    this.activeManager()
      .entries()
      .some((e) => e.canPause()),
  );

  protected readonly canResumeAny = computed(() =>
    this.activeManager()
      .entries()
      .some((e) => e.canResume()),
  );

  protected readonly hasFinished = computed(() =>
    this.activeManager()
      .entries()
      .some((e) => {
        const s = e.status();
        return s === 'ready' || s === 'duplicate' || s === 'cancelled';
      }),
  );

  constructor() {
    effect(() => {
      const manager = this.activeManager();
      const account = this.session.account();
      const owner = account ? { userId: account.id, spaceId: account.spaceId ?? null } : null;
      untracked(() => {
        void manager.setOwner(owner);
      });
    });

    effect(() => {
      const readyIds = this.activeManager().readyAssetIds();
      untracked(() => {
        for (const id of readyIds) {
          if (!this.announcedReadyIds.has(id)) {
            this.announcedReadyIds.add(id);
            this.assetReady.emit(id);
          }
        }
      });
    });
  }

  protected onFilesPicked(files: readonly File[]): void {
    this.recoveryError.set('');
    void this.activeManager().addFiles(files, this.scope(), { chunkBytes: this.chunkBytes() });
  }

  protected safePreview(url: string): string | null {
    return url ? localPreview(url) : null;
  }

  protected statusText(entry: ManagedUploadEntry): string {
    return uploadStatusText(entry.status(), entry.percent(), this.i18n);
  }

  protected sizeText(bytes: number): string {
    return formatAssetSize(bytes, this.i18n);
  }

  protected errorText(code: string): string {
    return uploadErrorMessage(code, this.i18n);
  }

  protected async saveCheckpoint(key: string): Promise<void> {
    await this.activeManager().captureCheckpoint(key);
  }

  protected async onRecoverFile(checkpoint: Checkpoint, event: Event): Promise<void> {
    const inputEl = event.target;
    if (!(inputEl instanceof HTMLInputElement)) return;
    const file = inputEl.files?.[0];
    inputEl.value = '';
    if (!file) return;
    this.recoveryError.set('');
    const ok = await this.activeManager().recoverWithFile(checkpoint, file);
    if (!ok) {
      this.recoveryError.set(this.i18n.t('media.uploadRecoverFailed'));
    }
  }

  protected async discardRecoverable(item: RecoverableUpload): Promise<void> {
    await this.activeManager().discardRecoverable(item.checkpoint.id);
  }

  ngOnDestroy(): void {
    this.ownedManager.dispose();
  }
}
