import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { DialogService } from './dialog';

@Component({
  selector: 'oc-dialog-host',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialogEl
      class="oc-sys-dialog"
      data-testid="oc-dialog"
      [attr.data-tone]="tone()"
      [attr.aria-label]="dialogs.active()?.options.title || closeLabel()"
      (cancel)="onCancel($event)"
      (click)="onBackdropClick($event)"
    >
      @if (dialogs.active(); as current) {
        <div class="oc-sys-card">
          <header class="oc-sys-head">
            <div class="oc-sys-title-wrap">
              <span class="oc-sys-emblem" aria-hidden="true">
                @if (tone() === 'danger') {
                  <svg viewBox="0 0 24 24" fill="none">
                    <path
                      d="M12 3.8 20.6 19a1 1 0 0 1-.87 1.5H4.27A1 1 0 0 1 3.4 19L12 3.8Z"
                      stroke="currentColor"
                      stroke-width="1.8"
                      stroke-linejoin="round"
                    />
                    <path
                      d="M12 9.5v4.5m0 3h.01"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                    />
                  </svg>
                } @else if (tone() === 'wax') {
                  <svg viewBox="0 0 24 24" fill="none">
                    <rect
                      x="3"
                      y="5.5"
                      width="18"
                      height="13"
                      rx="2.2"
                      stroke="currentColor"
                      stroke-width="1.8"
                    />
                    <path
                      d="m4 7 8 6 8-6"
                      stroke="currentColor"
                      stroke-width="1.8"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                  </svg>
                } @else {
                  <svg viewBox="0 0 24 24" fill="none">
                    <path
                      d="m12 3 2.1 6.1L20 11.2l-5.9 2.1L12 19.5l-2.1-6.2L4 11.2l5.9-2.1L12 3Z"
                      stroke="currentColor"
                      stroke-width="1.8"
                      stroke-linejoin="round"
                    />
                  </svg>
                }
              </span>
              <h2 class="oc-sys-title">{{ current.options.title }}</h2>
            </div>
            <button
              type="button"
              class="oc-sys-close"
              data-testid="oc-dialog-close"
              [attr.aria-label]="closeLabel()"
              (click)="dismiss()"
            >
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                />
              </svg>
            </button>
          </header>

          @if (current.kind === 'confirm') {
            <div class="oc-sys-body">
              @if (current.options.message) {
                <p class="oc-sys-msg">{{ current.options.message }}</p>
              }
            </div>
            <footer class="oc-sys-actions">
              <button
                type="button"
                class="oc-sys-btn secondary"
                data-testid="oc-dialog-cancel"
                (click)="dialogs.resolveConfirm(false)"
              >
                {{ current.options.cancelLabel || cancelLabel() }}
              </button>
              <button
                #confirmBtn
                type="button"
                class="oc-sys-btn"
                [class.danger]="!!current.options.danger"
                [class.primary]="!current.options.danger"
                data-testid="oc-dialog-confirm"
                (click)="dialogs.resolveConfirm(true)"
              >
                {{ current.options.confirmLabel || confirmLabel() }}
              </button>
            </footer>
          } @else {
            <form class="oc-sys-form" (submit)="onSubmit($event)">
              @if (current.options.message) {
                <p class="oc-sys-msg">{{ current.options.message }}</p>
              }
              <label class="oc-sys-field">
                <span class="oc-sys-label">{{ current.options.label }}</span>
                @if (current.options.multiline) {
                  <textarea
                    #promptControl
                    class="oc-sys-input oc-sys-textarea"
                    data-testid="oc-dialog-input"
                    rows="5"
                    [attr.maxlength]="current.options.maxLength ?? null"
                    [placeholder]="current.options.placeholder ?? ''"
                    [value]="draft()"
                    (input)="onDraftInput($event)"
                    (keydown.control.enter)="submitPrompt()"
                    (keydown.meta.enter)="submitPrompt()"
                  ></textarea>
                } @else {
                  <input
                    #promptControl
                    type="text"
                    class="oc-sys-input"
                    data-testid="oc-dialog-input"
                    [attr.maxlength]="current.options.maxLength ?? null"
                    [placeholder]="current.options.placeholder ?? ''"
                    [value]="draft()"
                    (input)="onDraftInput($event)"
                  />
                }
              </label>
              <footer class="oc-sys-actions">
                <button
                  type="button"
                  class="oc-sys-btn secondary"
                  data-testid="oc-dialog-cancel"
                  (click)="dialogs.resolvePrompt(null)"
                >
                  {{ current.options.cancelLabel || cancelLabel() }}
                </button>
                <button
                  type="submit"
                  class="oc-sys-btn primary"
                  data-testid="oc-dialog-confirm"
                  [disabled]="!draft().trim()"
                >
                  {{ current.options.confirmLabel || confirmLabel() }}
                </button>
              </footer>
            </form>
          }
        </div>
      }
    </dialog>
  `,
  styles: `
    .oc-sys-dialog {
      border: 1px solid rgba(253, 230, 138, 0.36);
      border-radius: 1.25rem;
      padding: 0;
      inline-size: min(30rem, 92vi);
      max-block-size: 90dvh;
      background: linear-gradient(155deg, #211852, #151038 58%, #0f0b29);
      color: #f8f7ff;
      color-scheme: dark;
      box-shadow: 0 30px 70px -18px rgba(3, 1, 16, 0.92);
      overflow: hidden;
    }
    .oc-sys-dialog[data-tone='danger'] {
      border-color: rgba(252, 165, 165, 0.45);
    }
    .oc-sys-dialog[data-tone='wax'] {
      border-color: rgba(253, 230, 138, 0.55);
    }
    .oc-sys-dialog::backdrop {
      background: rgba(7, 4, 22, 0.72);
      backdrop-filter: blur(8px);
    }
    .oc-sys-card,
    .oc-sys-body,
    .oc-sys-form {
      display: grid;
      gap: 1rem;
    }
    .oc-sys-card {
      padding: clamp(1.2rem, 3.2vw, 1.7rem);
    }
    .oc-sys-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
    }
    .oc-sys-title-wrap {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      min-inline-size: 0;
    }
    .oc-sys-emblem {
      display: inline-grid;
      place-items: center;
      inline-size: 2.5rem;
      block-size: 2.5rem;
      border-radius: 50%;
      flex: none;
      background: rgba(124, 58, 237, 0.25);
      border: 1px solid rgba(253, 230, 138, 0.45);
      color: #fde68a;
    }
    .oc-sys-emblem svg {
      inline-size: 1.25rem;
      block-size: 1.25rem;
    }
    .oc-sys-dialog[data-tone='wax'] .oc-sys-emblem {
      background: linear-gradient(135deg, #be123c, #881337);
      border-color: rgba(253, 230, 138, 0.65);
      color: #fff5e3;
    }
    .oc-sys-dialog[data-tone='danger'] .oc-sys-emblem {
      background: rgba(225, 29, 72, 0.22);
      border-color: rgba(252, 165, 165, 0.5);
      color: #fecdd3;
    }
    .oc-sys-title {
      margin: 0;
      font: 700 1.25rem/1.35 var(--display);
      color: #fff;
    }
    .oc-sys-close {
      display: inline-grid;
      place-items: center;
      min-inline-size: 2.75rem;
      min-block-size: 2.75rem;
      border-radius: 999px;
      border: 1px solid rgba(224, 231, 255, 0.2);
      background: rgba(255, 255, 255, 0.06);
      color: #e0e7ff;
      cursor: pointer;
    }
    .oc-sys-close svg {
      inline-size: 1.1rem;
      block-size: 1.1rem;
    }
    .oc-sys-close:hover {
      background: rgba(255, 255, 255, 0.14);
      color: #fff;
    }
    .oc-sys-msg {
      margin: 0;
      color: #e0e7ff;
      font-size: 0.96rem;
      line-height: 1.7;
      white-space: pre-line;
    }
    .oc-sys-field {
      display: grid;
      gap: 0.45rem;
    }
    .oc-sys-label {
      color: #fde68a;
      font-size: 0.88rem;
      font-weight: 700;
    }
    .oc-sys-input {
      inline-size: 100%;
      min-block-size: 2.85rem;
      padding: 0.7rem 0.9rem;
      border-radius: 0.85rem;
      border: 1px solid rgba(199, 210, 254, 0.34);
      background: rgba(10, 7, 28, 0.75);
      color: #fff;
      font: inherit;
      font-size: 0.98rem;
      line-height: 1.6;
    }
    .oc-sys-input:focus-visible {
      outline: 2px solid #fde68a;
      outline-offset: 2px;
      border-color: #fde68a;
    }
    .oc-sys-textarea {
      resize: vertical;
      min-block-size: 7.5rem;
    }
    .oc-sys-actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 0.65rem;
      padding-block-start: 0.25rem;
    }
    .oc-sys-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-block-size: 2.75rem;
      padding: 0.5rem 1.25rem;
      border-radius: 999px;
      font: 700 0.92rem var(--body);
      cursor: pointer;
      transition: 180ms ease;
    }
    .oc-sys-btn.secondary {
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(224, 231, 255, 0.28);
      color: #e0e7ff;
    }
    .oc-sys-btn.secondary:hover {
      background: rgba(255, 255, 255, 0.16);
      color: #fff;
    }
    .oc-sys-btn.primary {
      background: linear-gradient(135deg, #4f46e5, #7c3aed);
      border: 1px solid rgba(253, 230, 138, 0.45);
      color: #fff;
    }
    .oc-sys-btn.danger {
      background: linear-gradient(135deg, #be123c, #9f1239);
      border: 1px solid rgba(254, 205, 211, 0.45);
      color: #fff;
    }
    .oc-sys-btn:hover:not(:disabled) {
      filter: brightness(1.08);
    }
    .oc-sys-btn:disabled {
      opacity: 0.42;
      cursor: not-allowed;
    }
    @media (prefers-reduced-motion: no-preference) {
      .oc-sys-dialog[open] {
        animation: oc-dialog-pop 220ms cubic-bezier(0.22, 1, 0.36, 1) both;
      }
    }
    @keyframes oc-dialog-pop {
      from {
        opacity: 0;
        transform: translateY(10px) scale(0.96);
      }
      to {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }
  `,
})
export class DialogHost {
  protected readonly dialogs = inject(DialogService);
  readonly closeLabel = input.required<string>();
  readonly cancelLabel = input.required<string>();
  readonly confirmLabel = input.required<string>();

  protected readonly draft = signal('');
  private readonly dialogEl = viewChild.required<ElementRef<HTMLDialogElement>>('dialogEl');
  private readonly promptControl =
    viewChild<ElementRef<HTMLInputElement | HTMLTextAreaElement>>('promptControl');
  private readonly confirmBtn = viewChild<ElementRef<HTMLButtonElement>>('confirmBtn');
  private origin?: HTMLElement;

  constructor() {
    effect(() => {
      const current = this.dialogs.active();
      const el = this.dialogEl().nativeElement;
      if (current) {
        if (current.kind === 'prompt') {
          this.draft.set(current.options.initialValue ?? '');
        }
        if (!el.open) {
          const activeEl = document.activeElement;
          this.origin = activeEl instanceof HTMLElement ? activeEl : undefined;
          el.showModal();
        }
        queueMicrotask(() => {
          if (current.kind === 'prompt') {
            const ctrl = this.promptControl()?.nativeElement;
            if (ctrl) {
              ctrl.focus();
              if (ctrl instanceof HTMLInputElement) ctrl.select();
            }
          } else {
            this.confirmBtn()?.nativeElement.focus();
          }
        });
      } else if (el.open) {
        el.close();
        if (this.origin?.isConnected) this.origin.focus();
        this.origin = undefined;
      }
    });
  }

  protected tone(): 'indigo' | 'wax' | 'danger' {
    const current = this.dialogs.active();
    if (!current) return 'indigo';
    if (current.options.tone) return current.options.tone;
    if (current.kind === 'confirm' && current.options.danger) return 'danger';
    return 'indigo';
  }

  protected onDraftInput(event: Event): void {
    this.draft.set((event.target as HTMLInputElement | HTMLTextAreaElement).value);
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    this.submitPrompt();
  }

  protected submitPrompt(): void {
    const value = this.draft().trim();
    if (!value) return;
    this.dialogs.resolvePrompt(value);
  }

  protected dismiss(): void {
    this.dialogs.dismissCurrent();
  }

  protected onCancel(event: Event): void {
    event.preventDefault();
    this.dismiss();
  }

  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === this.dialogEl().nativeElement) {
      this.dismiss();
    }
  }
}
