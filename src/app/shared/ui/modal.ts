import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import { A11yModule } from '@angular/cdk/a11y';
import { LucideX } from '@lucide/angular';

@Component({
  selector: 'oc-modal',
  imports: [A11yModule, LucideX],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<dialog
    #dialog
    [class]="variant()"
    [attr.aria-label]="heading()"
    (cancel)="cancel($event)"
    (close)="restore()"
  >
    <section class="oc-stack" cdkTrapFocus>
      <div class="oc-row oc-between">
        <h2>{{ heading() }}</h2>
        <button
          type="button"
          class="oc-btn ghost icon"
          [attr.aria-label]="closeLabel()"
          (click)="close()"
        >
          <svg lucideX aria-hidden="true"></svg>
        </button>
      </div>
      <ng-content />
      @if (confirmLabel()) {
        <div class="oc-row">
          <button type="button" class="oc-btn secondary" (click)="close()">
            {{ cancelLabel() || closeLabel() }}
          </button>
          <button type="button" class="oc-btn" [class.danger]="danger()" (click)="confirm()">
            {{ confirmLabel() }}
          </button>
        </div>
      }
    </section>
  </dialog>`,
  styles: `
    dialog {
      border: 1px solid var(--border);
      border-radius: var(--r16);
      padding: clamp(1rem, 4vw, 2rem);
      inline-size: min(31rem, 94vi);
      color: var(--text);
      background: var(--surface);
      box-shadow: var(--shadow);
      max-block-size: 90dvh;
      overscroll-behavior: contain;
    }
    dialog::backdrop {
      background: var(--overlay);
    }
    h2 {
      font-size: 1.4rem;
      max-inline-size: calc(100% - 3.6rem);
    }
    .drawer {
      margin: 0;
      margin-inline-start: auto;
      inset-inline-start: auto;
      inset-inline-end: 0;
      inline-size: min(23rem, 97vi);
      max-block-size: 100dvh;
      block-size: 100dvh;
      border-radius: 0;
    }
    .sheet {
      margin-block-end: 0;
      border-radius: var(--r16) var(--r16) 0 0;
      inline-size: min(42rem, 100%);
      max-inline-size: 100%;
    }
    .viewer {
      inline-size: min(65rem, 95vi);
    }
  `,
})
export class Modal {
  readonly heading = input.required<string>();
  readonly closeLabel = input.required<string>();
  readonly cancelLabel = input('');
  readonly confirmLabel = input('');
  readonly danger = input(false);
  readonly variant = input<'dialog' | 'sheet' | 'drawer' | 'viewer'>('dialog');
  readonly escape = input(true);
  readonly confirmed = output<void>();
  readonly closed = output<void>();
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private origin?: HTMLElement;
  open() {
    const el = this.dialog().nativeElement;
    if (el.open) return;
    const target = document.activeElement;
    this.origin = target instanceof HTMLElement ? target : undefined;
    el.showModal();
    el.scrollTop = 0;
    requestAnimationFrame(() => {
      el.scrollTop = 0;
    });
  }
  close() {
    this.dialog().nativeElement.close();
  }
  protected confirm() {
    this.close();
    this.confirmed.emit();
  }
  protected cancel(event: Event) {
    if (!this.escape()) event.preventDefault();
  }
  protected restore() {
    if (this.origin?.isConnected) this.origin.focus();
    this.origin = undefined;
    this.closed.emit();
  }
}
