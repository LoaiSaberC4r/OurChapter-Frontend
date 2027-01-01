import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { ToastService, type ToastMessage } from './feedback';

@Component({
  selector: 'oc-toast-host',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (toasts.items().length) {
      <div class="oc-toast-region">
        @for (item of toasts.items(); track item.id) {
          <div
            class="oc-toast"
            [attr.data-kind]="item.kind"
            [attr.role]="item.kind === 'error' ? 'alert' : 'status'"
            [attr.aria-live]="item.kind === 'error' ? 'assertive' : 'polite'"
            [attr.data-testid]="'toast-' + item.kind"
            (mouseenter)="toasts.pause(item.id)"
            (mouseleave)="toasts.resume(item.id)"
            (focusin)="toasts.pause(item.id)"
            (focusout)="toasts.resume(item.id)"
          >
            <span class="oc-toast-icon" aria-hidden="true">
              @switch (item.kind) {
                @case ('success') {
                  <svg class="oc-toast-check" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="9.5" stroke="currentColor" stroke-width="1.75" />
                    <path
                      class="oc-toast-check-mark"
                      d="M8.2 12.4 L10.9 15.1 L16.2 9.4"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                  </svg>
                }
                @case ('error') {
                  <svg viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="9.5" stroke="currentColor" stroke-width="1.75" />
                    <path
                      d="M12 8v5m0 3.2h.01"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                    />
                  </svg>
                }
                @case ('warning') {
                  <svg viewBox="0 0 24 24" fill="none">
                    <path
                      d="M12 3.8 20.6 19a1 1 0 0 1-.87 1.5H4.27A1 1 0 0 1 3.4 19L12 3.8Z"
                      stroke="currentColor"
                      stroke-width="1.75"
                      stroke-linejoin="round"
                    />
                    <path
                      d="M12 9.5v4.5m0 3h.01"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                    />
                  </svg>
                }
                @case ('loading') {
                  <span class="oc-spin"></span>
                }
                @case ('progress') {
                  <span class="oc-spin"></span>
                }
                @default {
                  <svg viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="9.5" stroke="currentColor" stroke-width="1.75" />
                    <path
                      d="M12 11v5.5m0-8.7h.01"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                    />
                  </svg>
                }
              }
            </span>

            <div class="oc-toast-body">
              @if (item.title) {
                <strong class="oc-toast-title">{{ item.title }}</strong>
              }
              <p class="oc-toast-text">{{ item.text }}</p>
              @if (item.kind === 'progress' && item.progress !== null) {
                <div
                  class="oc-toast-progress"
                  role="progressbar"
                  [attr.aria-valuenow]="item.progress"
                  aria-valuemin="0"
                  aria-valuemax="100"
                >
                  <span class="oc-toast-progress-bar" [style.inline-size.%]="item.progress"></span>
                </div>
              }
              @if (item.actionLabel && item.onAction) {
                <button type="button" class="oc-toast-action" (click)="triggerAction(item)">
                  {{ item.actionLabel }}
                </button>
              }
            </div>

            @if (item.dismissible) {
              <button
                type="button"
                class="oc-toast-close"
                [attr.aria-label]="dismissLabel()"
                (click)="toasts.dismiss(item.id)"
              >
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5"
                    stroke="currentColor"
                    stroke-width="1.9"
                    stroke-linecap="round"
                  />
                </svg>
              </button>
            }
          </div>
        }
      </div>
    }
  `,
  styles: `
    .oc-toast-region {
      position: fixed;
      inset-block-end: clamp(1rem, 3svh, 1.75rem);
      inset-inline-end: clamp(0.85rem, 2.5vw, 1.5rem);
      z-index: 1200;
      display: grid;
      gap: 0.65rem;
      inline-size: min(24rem, calc(100vw - 1.7rem));
      pointer-events: none;
    }
    @media (max-width: 47.99rem) {
      .oc-toast-region {
        inset-block-end: calc(4.75rem + env(safe-area-inset-bottom));
      }
    }
    .oc-toast {
      pointer-events: auto;
      display: flex;
      align-items: flex-start;
      gap: 0.75rem;
      padding: 0.85rem 1rem;
      border-radius: 0.875rem;
      background: #17132f;
      color: #f4f3fc;
      border: 1px solid rgb(224 231 255 / 18%);
      border-inline-start: 0.28rem solid #818cf8;
      box-shadow:
        0 14px 32px rgb(6 4 18 / 42%),
        0 2px 6px rgb(6 4 18 / 26%);
    }
    .oc-toast[data-kind='success'] {
      border-inline-start-color: #34d399;
    }
    .oc-toast[data-kind='error'] {
      border-inline-start-color: #f87171;
    }
    .oc-toast[data-kind='warning'] {
      border-inline-start-color: #fbbf24;
    }
    .oc-toast[data-kind='info'],
    .oc-toast[data-kind='loading'],
    .oc-toast[data-kind='progress'] {
      border-inline-start-color: #a5b4fc;
    }
    .oc-toast-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      inline-size: 1.4rem;
      block-size: 1.4rem;
      flex: none;
      margin-block-start: 0.1rem;
      color: #a5b4fc;
    }
    .oc-toast[data-kind='success'] .oc-toast-icon {
      color: #34d399;
    }
    .oc-toast[data-kind='error'] .oc-toast-icon {
      color: #fca5a5;
    }
    .oc-toast[data-kind='warning'] .oc-toast-icon {
      color: #fcd34d;
    }
    .oc-toast-icon svg {
      inline-size: 1.25rem;
      block-size: 1.25rem;
    }
    .oc-toast-body {
      flex: 1;
      min-inline-size: 0;
      display: grid;
      gap: 0.25rem;
    }
    .oc-toast-title {
      font-size: 0.875rem;
      font-weight: 600;
      color: #ffffff;
    }
    .oc-toast-text {
      margin: 0;
      font-size: 0.875rem;
      line-height: 1.55;
      color: #e6e8f8;
    }
    .oc-toast-progress {
      inline-size: 100%;
      block-size: 0.3rem;
      border-radius: 999px;
      background: rgb(255 255 255 / 16%);
      overflow: hidden;
      margin-block-start: 0.25rem;
    }
    .oc-toast-progress-bar {
      display: block;
      block-size: 100%;
      background: linear-gradient(90deg, #818cf8, #c4b5fd);
      transition: inline-size 180ms ease;
    }
    .oc-toast-action {
      justify-self: start;
      margin-block-start: 0.25rem;
      padding: 0.3rem 0.7rem;
      min-block-size: 2.25rem;
      border-radius: 0.5rem;
      border: 1px solid rgb(224 231 255 / 32%);
      background: rgb(255 255 255 / 10%);
      color: #ffffff;
      font-size: 0.8125rem;
      font-weight: 600;
      cursor: pointer;
    }
    .oc-toast-action:hover {
      background: rgb(255 255 255 / 20%);
    }
    .oc-toast-close {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-inline-size: 2.75rem;
      min-block-size: 2.75rem;
      margin: -0.45rem;
      border: none;
      border-radius: 0.6rem;
      background: transparent;
      color: #cbd5f5;
      cursor: pointer;
    }
    .oc-toast-close:hover {
      background: rgb(255 255 255 / 10%);
      color: #ffffff;
    }
    .oc-toast-close svg {
      inline-size: 1.05rem;
      block-size: 1.05rem;
    }
    @media (prefers-reduced-motion: no-preference) {
      .oc-toast {
        animation: oc-toast-enter 280ms cubic-bezier(0.22, 1, 0.36, 1) both;
      }
      .oc-toast[data-kind='warning'] .oc-toast-icon {
        animation: oc-toast-pulse 1.6s ease-in-out 2;
      }
      .oc-toast-check-mark {
        stroke-dasharray: 22;
        stroke-dashoffset: 22;
        animation: oc-toast-draw 420ms cubic-bezier(0.22, 1, 0.36, 1) 120ms forwards;
      }
    }
    @keyframes oc-toast-enter {
      from {
        opacity: 0;
        transform: translateY(10px) scale(0.97);
      }
      to {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }
    @keyframes oc-toast-draw {
      to {
        stroke-dashoffset: 0;
      }
    }
    @keyframes oc-toast-pulse {
      0%,
      100% {
        transform: scale(1);
      }
      50% {
        transform: scale(1.12);
      }
    }
  `,
})
export class ToastHost {
  protected readonly toasts = inject(ToastService);
  readonly dismissLabel = input.required<string>();

  protected triggerAction(item: ToastMessage) {
    const callback = item.onAction;
    this.toasts.dismiss(item.id);
    callback?.();
  }
}
