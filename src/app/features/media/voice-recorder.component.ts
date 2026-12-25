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
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="voice-panel oc-panel oc-stack"
      aria-labelledby="voice-recorder-heading"
      data-testid="voice-recorder"
    >
      <div class="oc-stack heading-group">
        <div class="oc-row oc-between">
          <h2 id="voice-recorder-heading" class="oc-row">
            <svg lucideMic [size]="20" aria-hidden="true"></svg>
            {{ 'media.voiceTitle' | t }}
          </h2>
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
            @if (recorder.recording(); as captured) {
              <span class="oc-metadata">
                <bdi>{{ recordingSizeText(captured.file.size) }}</bdi>
              </span>
            }
          </div>

          <div class="oc-row">
            @if (recorder.state() === 'idle' || recorder.state() === 'error') {
              <button
                ocButton
                data-testid="voice-start"
                (click)="start()"
              >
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
              <button
                ocButton
                variant="danger"
                data-testid="voice-stop"
                (click)="recorder.stop()"
              >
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
              <button
                ocButton
                variant="danger"
                data-testid="voice-stop"
                (click)="recorder.stop()"
              >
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
                <button
                  ocButton
                  data-testid="voice-upload"
                  (click)="submitRecording()"
                >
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
                <button
                  ocButton
                  variant="ghost"
                  data-testid="voice-discard"
                  (click)="discard()"
                >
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
    .heading-group {
      gap: var(--s1);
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
          state === 'requesting' || state === 'recording' || state === 'paused' || state === 'recorded',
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
