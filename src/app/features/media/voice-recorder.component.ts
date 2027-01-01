import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  OnDestroy,
  output,
  signal,
  untracked,
} from '@angular/core';
import {
  LucideMic,
  LucidePause,
  LucidePlay,
  LucideRotateCcw,
  LucideSquare,
  LucideTrash2,
  LucideUpload,
} from '@lucide/angular';
import { Lifecycle } from '@core/auth/lifecycle';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import {
  formatBytes,
  formatDuration,
  MediaDomain,
  VoiceRecorderController,
  type PrivateMediaHandle,
  type VoiceRecorderError,
  type VoiceRecordingResult,
} from '@domains/media/index';
import { Button } from '@shared/ui/buttons';
import { NoticeView } from '@shared/ui/feedback';
import { ScrollAwaken } from '@shared/motion/scroll-awaken';
import { LivingText } from '@shared/typography/living-text';
import { DarkroomEmblem } from './darkroom-emblem';

@Component({
  selector: 'oc-voice-recorder',
  imports: [
    TranslatePipe,
    LucideMic,
    LucidePause,
    LucidePlay,
    LucideSquare,
    LucideTrash2,
    LucideRotateCcw,
    LucideUpload,
    Button,
    NoticeView,
    ScrollAwaken,
    LivingText,
    DarkroomEmblem,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="voice-panel oc-panel oc-stack"
      ocScrollAwaken
      aria-labelledby="voice-recorder-heading"
      data-testid="voice-recorder"
    >
      <div class="oc-stack heading-group">
        <div class="oc-row oc-between">
          <div class="voice-head-identity">
            <oc-darkroom-emblem kind="voice" [active]="recorder.state() === 'recording'" />
            <h2 id="voice-recorder-heading" class="oc-row">
              <oc-living-text
                tag="span"
                variant="inherit"
                [text]="'media.voiceTitle' | t"
                reveal="curtain"
                [durationMs]="1250"
              />
            </h2>
          </div>
          <span class="oc-metadata">
            {{ 'media.voiceMaxLimit' | t: { duration: maxDurationText() } }}
          </span>
        </div>
        <p class="oc-metadata">{{ 'media.voiceSubtitle' | t }}</p>
      </div>

      @if (!recorder.supported) {
        <oc-notice tone="warning" data-testid="voice-unsupported">
          {{ 'media.voiceErrorUnsupported' | t }}
        </oc-notice>
      } @else {
        @if (errorText()) {
          <oc-notice tone="danger" data-testid="voice-error">
            {{ errorText() }}
          </oc-notice>
        }

        @if (recorder.limitReached()) {
          <oc-notice tone="warning" data-testid="voice-limit-reached">
            {{ 'media.voiceLimitReached' | t }}
          </oc-notice>
        }

        @if (uploadedNotice()) {
          <oc-notice
            tone="success"
            [dismissLabel]="'common.close' | t"
            (dismiss)="uploadedNotice.set(false)"
            data-testid="voice-uploaded-notice"
          >
            {{ 'media.voiceUploaded' | t }}
          </oc-notice>
        }

        <div class="recorder-stage oc-stack">
          <div class="oc-row oc-between timer-row">
            <span
              class="timer-readout"
              [class.active]="recorder.state() === 'recording'"
              role="status"
              aria-live="polite"
              data-testid="voice-elapsed"
            >
              {{ 'media.voiceElapsed' | t: { duration: elapsedText() } }}
            </span>
            <span
              class="soundwave"
              [class.live]="recorder.state() === 'recording'"
              aria-hidden="true"
            >
              <span></span><span></span><span></span><span></span><span></span><span></span>
            </span>
            @if (recorder.recording(); as captured) {
              <span class="oc-metadata">
                <bdi>{{ recordingSizeText(captured.file.size) }}</bdi>
              </span>
            }
          </div>

          <div class="oc-row">
            @if (recorder.state() === 'idle' || recorder.state() === 'error') {
              <button ocButton data-testid="voice-start" (click)="start()">
                <svg lucideMic [size]="16" aria-hidden="true"></svg>
                {{ 'media.voiceStart' | t }}
              </button>
            }

            @if (recorder.state() === 'requesting') {
              <button ocButton [loading]="true" [blocked]="true">
                {{ 'media.voiceRequesting' | t }}
              </button>
            }

            @if (recorder.state() === 'recording') {
              <button
                ocButton
                variant="secondary"
                data-testid="voice-pause"
                (click)="recorder.pause()"
              >
                <svg lucidePause [size]="16" aria-hidden="true"></svg>
                {{ 'media.voicePause' | t }}
              </button>
              <button ocButton variant="danger" data-testid="voice-stop" (click)="recorder.stop()">
                <svg lucideSquare [size]="16" aria-hidden="true"></svg>
                {{ 'media.voiceStop' | t }}
              </button>
            }

            @if (recorder.state() === 'paused') {
              <button
                ocButton
                variant="secondary"
                data-testid="voice-resume"
                (click)="recorder.resume()"
              >
                <svg lucidePlay [size]="16" aria-hidden="true"></svg>
                {{ 'media.voiceResume' | t }}
              </button>
              <button ocButton variant="danger" data-testid="voice-stop" (click)="recorder.stop()">
                <svg lucideSquare [size]="16" aria-hidden="true"></svg>
                {{ 'media.voiceStop' | t }}
              </button>
            }
          </div>

          @if (recorder.state() === 'recorded' && previewUrl()) {
            <div class="preview-box oc-stack" data-testid="voice-preview">
              <audio
                controls
                class="audio-preview"
                [src]="previewUrl()"
                [attr.aria-label]="'media.voicePreviewLabel' | t"
                data-testid="voice-preview-audio"
              ></audio>
              <div class="oc-row">
                <button ocButton data-testid="voice-upload" (click)="submitRecording()">
                  <svg lucideUpload [size]="16" aria-hidden="true"></svg>
                  {{ 'media.voiceUpload' | t }}
                </button>
                <button
                  ocButton
                  variant="secondary"
                  data-testid="voice-rerecord"
                  (click)="reRecord()"
                >
                  <svg lucideRotateCcw [size]="16" aria-hidden="true"></svg>
                  {{ 'media.voiceReRecord' | t }}
                </button>
                <button ocButton variant="ghost" data-testid="voice-discard" (click)="discard()">
                  <svg lucideTrash2 [size]="16" aria-hidden="true"></svg>
                  {{ 'media.voiceDiscard' | t }}
                </button>
              </div>
            </div>
          }
        </div>
      }
    </section>
  `,
  styles: `
    .voice-panel {
      background: var(--glass-bg, var(--surface));
      border-color: var(--glass-border, var(--border));
      box-shadow: var(--glass-shadow, none);
    }
    .voice-head-identity {
      display: flex;
      align-items: center;
      gap: 0.85rem;
    }
    .heading-group {
      gap: var(--s1);
    }
    .soundwave {
      display: inline-flex;
      align-items: center;
      gap: 0.22rem;
      block-size: 1.5rem;
    }
    .soundwave span {
      inline-size: 0.22rem;
      block-size: 0.5rem;
      border-radius: 999px;
      background: var(--primary);
      opacity: 0.55;
    }
    .soundwave.live span {
      background: var(--danger);
      opacity: 1;
    }
    @media (prefers-reduced-motion: no-preference) {
      .soundwave.live span {
        animation: oc-voice-bar 0.72s ease-in-out infinite alternate;
      }
      .soundwave.live span:nth-child(2) {
        animation-delay: 0.12s;
      }
      .soundwave.live span:nth-child(3) {
        animation-delay: 0.24s;
      }
      .soundwave.live span:nth-child(4) {
        animation-delay: 0.36s;
      }
      .soundwave.live span:nth-child(5) {
        animation-delay: 0.18s;
      }
      .soundwave.live span:nth-child(6) {
        animation-delay: 0.3s;
      }
    }
    @keyframes oc-voice-bar {
      from {
        block-size: 0.4rem;
      }
      to {
        block-size: 1.45rem;
      }
    }
    .recorder-stage {
      padding: var(--s4);
      border-radius: var(--r12);
      background: var(--surface-alt);
      border: 1px solid var(--border);
      gap: var(--s3);
    }
    .timer-readout {
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      color: var(--text);
    }
    .timer-readout.active {
      color: var(--danger);
    }
    .preview-box {
      gap: var(--s3);
      padding-block-start: var(--s2);
      border-block-start: 1px solid var(--border);
    }
    .audio-preview {
      inline-size: 100%;
    }
  `,
})
export class VoiceRecorderComponent implements OnDestroy {
  private readonly media = inject(MediaDomain);
  private readonly lifecycle = inject(Lifecycle);
  private readonly i18n = inject(I18n);

  readonly uploadRecording = output<VoiceRecordingResult>();
  readonly activeStateChange = output<boolean>();

  protected readonly recorder = new VoiceRecorderController();
  protected readonly previewUrl = signal('');
  protected readonly uploadedNotice = signal(false);

  private previewHandle?: PrivateMediaHandle;
  private unregisterLifecycle: () => void;

  protected readonly elapsedText = computed(() =>
    formatDuration(this.recorder.elapsedSeconds(), this.i18n.locale()),
  );

  protected readonly maxDurationText = computed(() =>
    formatDuration(this.recorder.maxSeconds, this.i18n.locale()),
  );

  protected readonly errorText = computed(() => this.mapError(this.recorder.error()));

  constructor() {
    this.unregisterLifecycle = this.lifecycle.register(() => {
      this.releasePreview();
      this.recorder.dispose();
    });

    effect(() => {
      const state = this.recorder.state();
      const recorded = this.recorder.recording();
      untracked(() => {
        this.activeStateChange.emit(
          state === 'requesting' ||
            state === 'recording' ||
            state === 'paused' ||
            state === 'recorded',
        );
        if (state === 'recorded' && recorded) {
          this.releasePreview();
          try {
            this.previewHandle = this.media.createLocalPreview(recorded.file);
            this.previewUrl.set(this.previewHandle.url);
          } catch {
            this.previewUrl.set('');
          }
        } else if (state !== 'recorded') {
          this.releasePreview();
        }
      });
    });
  }

  protected async start(): Promise<void> {
    this.uploadedNotice.set(false);
    await this.recorder.start();
  }

  protected async reRecord(): Promise<void> {
    this.releasePreview();
    this.recorder.discard();
    await this.recorder.start();
  }

  protected discard(): void {
    this.releasePreview();
    this.recorder.discard();
    this.uploadedNotice.set(false);
  }

  protected submitRecording(): void {
    const captured = this.recorder.recording();
    if (!captured) return;
    this.uploadRecording.emit(captured);
    this.releasePreview();
    this.recorder.discard();
    this.uploadedNotice.set(true);
  }

  protected recordingSizeText(bytes: number): string {
    return formatBytes(bytes, this.i18n.locale());
  }

  private mapError(err: VoiceRecorderError | null): string {
    if (!err) return '';
    switch (err) {
      case 'unsupported':
        return this.i18n.t('media.voiceErrorUnsupported');
      case 'permission-denied':
        return this.i18n.t('media.voiceErrorPermission');
      case 'no-microphone':
        return this.i18n.t('media.voiceErrorNoMic');
      case 'in-use':
        return this.i18n.t('media.voiceErrorInUse');
      case 'interrupted':
        return this.i18n.t('media.voiceErrorInterrupted');
      case 'empty':
        return this.i18n.t('media.voiceErrorEmpty');
      default:
        return this.i18n.t('media.voiceErrorGeneric');
    }
  }

  private releasePreview(): void {
    this.previewHandle?.release();
    this.previewHandle = undefined;
    this.previewUrl.set('');
  }

  ngOnDestroy(): void {
    this.unregisterLifecycle();
    this.releasePreview();
    this.recorder.dispose();
  }
}
