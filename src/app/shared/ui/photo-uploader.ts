import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { LucideImage } from '@lucide/angular';
import { localPreview } from './cards';
import { FilePicker, Progress } from './files';

export type PhotoUploadStatus =
  | 'idle'
  | 'selected'
  | 'validating'
  | 'initializing'
  | 'uploading'
  | 'paused'
  | 'processing'
  | 'duplicate'
  | 'ready'
  | 'failed'
  | 'cancelled'
  | 'denied';

@Component({
  selector: 'oc-photo-uploader',
  imports: [LucideImage, FilePicker, Progress],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="uploader oc-stack">
      @if (showPreview()) {
        <div class="preview-frame">
          @if (previewSource(); as src) {
            <img [src]="src" [alt]="previewAlt()" (error)="failedUrl.set(src)" />
          } @else {
            <div class="placeholder oc-stack">
              <svg lucideImage [size]="36" aria-hidden="true"></svg>
              <small>{{ emptyLabel() }}</small>
            </div>
          }
        </div>
      }

      <oc-picker
        [label]="pickerLabel()"
        [multiple]="false"
        [accept]="accept()"
        (picked)="filePicked.emit($event)"
      />

      @if (hint()) {
        <small class="oc-metadata">{{ hint() }}</small>
      }

      @if (showProgress()) {
        <oc-progress
          [name]="fileName()"
          [status]="statusLabel()"
          [value]="percent()"
          [cancelLabel]="canCancel() ? cancelLabel() : ''"
          [retryLabel]="canRetry() ? retryLabel() : ''"
          (cancelled)="cancelUpload.emit()"
          (retry)="retryUpload.emit()"
        />
        <div class="oc-row">
          @if (status() === 'uploading' && pauseLabel()) {
            <button type="button" class="oc-btn secondary" (click)="pauseUpload.emit()">
              {{ pauseLabel() }}
            </button>
          }
          @if (status() === 'paused' && resumeLabel()) {
            <button type="button" class="oc-btn secondary" (click)="resumeUpload.emit()">
              {{ resumeLabel() }}
            </button>
          }
          @if (status() === 'processing' && checkLabel()) {
            <button type="button" class="oc-btn ghost" (click)="checkStatus.emit()">
              {{ checkLabel() }}
            </button>
          }
        </div>
      }

      @if (errorText()) {
        <small role="alert" class="error-text">{{ errorText() }}</small>
      }
    </div>
  `,
  styles: `
    .preview-frame {
      inline-size: 100%;
      max-inline-size: 20rem;
      aspect-ratio: 4 / 3;
      border-radius: var(--r16);
      overflow: hidden;
      background: var(--surface-alt);
      border: 1px solid var(--border);
      display: grid;
      place-items: center;
    }
    .preview-frame img {
      inline-size: 100%;
      block-size: 100%;
      object-fit: cover;
    }
    .placeholder {
      justify-items: center;
      text-align: center;
      color: var(--muted);
      padding: var(--s4);
    }
    .error-text {
      color: var(--danger);
    }
  `,
})
export class PhotoUploader {
  readonly preview = input('');
  readonly showPreview = input(true);
  readonly previewAlt = input.required<string>();
  readonly emptyLabel = input.required<string>();
  readonly pickerLabel = input.required<string>();
  readonly accept = input('image/jpeg,image/png,image/webp,image/heic');
  readonly hint = input('');
  readonly fileName = input('');
  readonly status = input<PhotoUploadStatus>('idle');
  readonly statusLabel = input('');
  readonly percent = input<number | null>(null);
  readonly errorText = input('');
  readonly canCancel = input(false);
  readonly canRetry = input(false);
  readonly pauseLabel = input('');
  readonly resumeLabel = input('');
  readonly cancelLabel = input('');
  readonly retryLabel = input('');
  readonly checkLabel = input('');

  readonly filePicked = output<readonly File[]>();
  readonly pauseUpload = output<void>();
  readonly resumeUpload = output<void>();
  readonly cancelUpload = output<void>();
  readonly retryUpload = output<void>();
  readonly checkStatus = output<void>();

  protected readonly failedUrl = signal('');
  protected readonly previewSource = computed(() => {
    const raw = this.preview();
    return raw && raw !== this.failedUrl() ? localPreview(raw) : null;
  });
  protected readonly showProgress = computed(() => this.status() !== 'idle');
}
