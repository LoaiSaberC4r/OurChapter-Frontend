import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { LucideUpload } from '@lucide/angular';
import { Modal } from './modal';
import { localPreview } from './cards';

@Component({
  selector: 'oc-picker',
  imports: [LucideUpload],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<label
    [class.over]="over()"
    (dragover)="onDrag($event)"
    (dragleave)="over.set(false)"
    (drop)="onDrop($event)"
  >
    <svg lucideUpload aria-hidden="true"></svg>{{ label() }}
    <input
      #file
      type="file"
      [multiple]="multiple()"
      [accept]="accept()"
      (change)="select(file.files); file.value = ''"
    />
  </label>`,
  styles: `
    label {
      display: grid;
      gap: var(--s3);
      text-align: center;
      place-items: center;
      border: 2px dashed var(--control-outline);
      border-radius: var(--r12);
      padding: var(--s6);
      cursor: pointer;
    }
    label.over {
      background: var(--surface-alt);
    }
    input {
      max-inline-size: 100%;
      min-inline-size: 0;
    }
    input::file-selector-button {
      font: inherit;
      border: 1px solid var(--primary);
      border-radius: var(--r8);
      min-height: var(--target);
      color: var(--primary);
      background: var(--surface, #ffffff);
      cursor: pointer;
      padding: 0 0.75rem;
    }
  `,
})
export class FilePicker {
  readonly label = input.required<string>();
  readonly multiple = input(true);
  readonly accept = input('');
  readonly picked = output<readonly File[]>();
  protected readonly over = signal(false);
  protected onDrag(event: DragEvent) {
    event.preventDefault();
    this.over.set(true);
  }
  protected onDrop(event: DragEvent) {
    event.preventDefault();
    this.over.set(false);
    this.select(event.dataTransfer?.files ?? null);
  }
  protected select(files: FileList | null) {
    if (files?.length)
      this.picked.emit(this.multiple() ? Array.from(files) : Array.from(files).slice(0, 1));
  }
}

@Component({
  selector: 'oc-progress',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="oc-stack">
    <div class="oc-row oc-between">
      <bdi>{{ name() }}</bdi><span role="status">{{ status() }}</span>
    </div>
    <progress [attr.aria-label]="name() || status()" [attr.value]="percent()" max="100"></progress>
    <div class="oc-row">
      @if (cancelLabel()) {
        <button class="oc-btn ghost" type="button" (click)="cancelled.emit()">
          {{ cancelLabel() }}
        </button>
      }
      @if (retryLabel()) {
        <button class="oc-btn secondary" type="button" (click)="retry.emit()">
          {{ retryLabel() }}
        </button>
      }
    </div>
  </div>`,
  styles: `
    progress {
      accent-color: var(--primary);
      inline-size: 100%;
    }
  `,
})
export class Progress {
  readonly name = input.required<string>();
  readonly status = input.required<string>();
  readonly value = input<number | null>(null);
  readonly retryLabel = input('');
  readonly cancelLabel = input('');
  readonly cancelled = output<void>();
  readonly retry = output<void>();
  protected readonly percent = computed(() => {
    const v = this.value();
    return v !== null && Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : null;
  });
}

export interface GalleryItem {
  readonly alt: string;
  readonly caption: string;
  readonly url: string;
}
@Component({
  selector: 'oc-lightbox',
  imports: [Modal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<oc-modal
    #dialog
    variant="viewer"
    [heading]="label()"
    [closeLabel]="closeLabel()"
    (closed)="stop()"
    (keydown)="navigate($event)"
  >
    @if (active(); as item) {
      @if (source(); as url) {
        <figure>
          <img [src]="url" [alt]="item.alt" (error)="failed.set(url)" />
          <figcaption aria-live="polite">
            <bdi>{{ item.caption }}</bdi>
          </figcaption>
        </figure>
      } @else {
        <p role="status">{{ unavailable() }}</p>
      }
    } @else {
      <p role="status">{{ unavailable() }}</p>
    }
    <div class="oc-row oc-between">
      <button type="button" class="oc-btn secondary" [disabled]="index() <= 0" (click)="move(-1)">
        {{ previousLabel() }}
      </button>
      <button
        type="button"
        class="oc-btn secondary"
        [disabled]="index() + 1 >= items().length"
        (click)="move(1)"
      >
        {{ nextLabel() }}
      </button>
    </div>
  </oc-modal>`,
  styles: `
    img {
      max-height: 65dvh;
      object-fit: contain;
      margin: auto;
    }
    figcaption {
      text-align: center;
      margin-block-start: 1rem;
    }
  `,
})
export class Lightbox {
  readonly label = input.required<string>();
  readonly unavailable = input.required<string>();
  readonly previousLabel = input.required<string>();
  readonly nextLabel = input.required<string>();
  readonly closeLabel = input.required<string>();
  readonly items = input.required<readonly GalleryItem[]>();
  readonly stopped = output<void>();
  readonly changed = output<number>();
  private readonly dialog = viewChild.required(Modal);
  protected readonly index = signal(-1);
  protected readonly failed = signal('');
  protected readonly active = computed(() => this.items()[this.index()]);
  protected readonly source = computed(() => {
    const url = this.active()?.url;
    return url && url !== this.failed() ? localPreview(url) : null;
  });
  open(index = 0) {
    this.index.set(index);
    this.dialog().open();
  }
  close() {
    this.dialog().close();
  }
  protected stop() {
    this.index.set(-1);
    this.stopped.emit();
  }
  protected move(step: number) {
    const to = this.index() + step;
    if (this.items()[to]) {
      this.index.set(to);
      this.changed.emit(to);
    }
  }
  protected navigate(event: KeyboardEvent) {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    this.move((event.key === 'ArrowRight') === (document.dir !== 'rtl') ? 1 : -1);
  }
}
