import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  Injectable,
  input,
  output,
  signal,
} from '@angular/core';
import { LucideCircleAlert, LucideCircleCheck, LucideInfo, LucideX } from '@lucide/angular';

export type Severity = 'success' | 'warning' | 'danger' | 'info';
export interface Notice {
  readonly key: string;
  readonly tone: Severity;
  readonly text: string;
}

export type ToastKind = 'success' | 'error' | 'warning' | 'info' | 'loading' | 'progress';

export interface ToastOptions {
  readonly key?: string;
  readonly kind: ToastKind;
  readonly text: string;
  readonly title?: string;
  readonly progress?: number;
  readonly durationMs?: number;
  readonly dismissible?: boolean;
  readonly actionLabel?: string;
  readonly onAction?: () => void;
}

export interface ToastMessage {
  readonly id: string;
  readonly key: string;
  readonly kind: ToastKind;
  readonly text: string;
  readonly title: string;
  readonly progress: number | null;
  readonly durationMs: number;
  readonly dismissible: boolean;
  readonly actionLabel: string;
  readonly onAction: (() => void) | null;
}

const MAX_VISIBLE_TOASTS = 4;

function defaultDurationFor(kind: ToastKind): number {
  switch (kind) {
    case 'success':
      return 4200;
    case 'info':
      return 4800;
    case 'warning':
      return 6200;
    case 'error':
    case 'loading':
    case 'progress':
      return 0;
  }
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly destroyRef = inject(DestroyRef);
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly list = signal<readonly ToastMessage[]>([]);
  private seq = 0;

  readonly items = this.list.asReadonly();

  constructor() {
    this.destroyRef.onDestroy(() => this.clear());
  }

  show(options: ToastOptions): string {
    const key = options.key ?? `toast-${++this.seq}`;
    const durationMs =
      options.durationMs !== undefined ? options.durationMs : defaultDurationFor(options.kind);
    const normalizedProgress =
      typeof options.progress === 'number'
        ? Math.max(0, Math.min(100, Math.round(options.progress)))
        : null;

    const existing = this.list().find((item) => item.key === key);
    const id = existing ? existing.id : `oc-toast-${++this.seq}`;
    const next: ToastMessage = {
      id,
      key,
      kind: options.kind,
      text: options.text,
      title: options.title ?? '',
      progress: normalizedProgress,
      durationMs,
      dismissible: options.dismissible ?? options.kind !== 'loading',
      actionLabel: options.actionLabel ?? '',
      onAction: options.onAction ?? null,
    };

    if (existing) {
      this.clearTimer(id);
      this.list.update((items) => items.map((item) => (item.id === id ? next : item)));
    } else {
      this.list.update((items) => {
        const updated = [...items, next];
        if (updated.length <= MAX_VISIBLE_TOASTS) return updated;
        const dropIndex = updated.findIndex((item) => item.kind !== 'error');
        const removed = updated.splice(dropIndex >= 0 ? dropIndex : 0, 1);
        for (const item of removed) this.clearTimer(item.id);
        return updated;
      });
    }

    this.scheduleDismiss(next);
    return id;
  }

  success(text: string, options: Omit<ToastOptions, 'kind' | 'text'> = {}): string {
    return this.show({ ...options, kind: 'success', text });
  }

  error(text: string, options: Omit<ToastOptions, 'kind' | 'text'> = {}): string {
    return this.show({ ...options, kind: 'error', text });
  }

  warning(text: string, options: Omit<ToastOptions, 'kind' | 'text'> = {}): string {
    return this.show({ ...options, kind: 'warning', text });
  }

  info(text: string, options: Omit<ToastOptions, 'kind' | 'text'> = {}): string {
    return this.show({ ...options, kind: 'info', text });
  }

  loading(text: string, options: Omit<ToastOptions, 'kind' | 'text'> = {}): string {
    return this.show({ ...options, kind: 'loading', text });
  }

  progress(
    text: string,
    percent: number,
    options: Omit<ToastOptions, 'kind' | 'text' | 'progress'> = {},
  ): string {
    return this.show({ ...options, kind: 'progress', text, progress: percent });
  }

  pause(id: string) {
    this.clearTimer(id);
  }

  resume(id: string) {
    const item = this.list().find((entry) => entry.id === id);
    if (item) this.scheduleDismiss(item);
  }

  dismiss(id: string) {
    this.clearTimer(id);
    this.list.update((items) => items.filter((item) => item.id !== id));
  }

  dismissByKey(key: string) {
    const found = this.list().find((item) => item.key === key);
    if (found) this.dismiss(found.id);
  }

  clear() {
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
    this.list.set([]);
  }

  private scheduleDismiss(item: ToastMessage) {
    this.clearTimer(item.id);
    if (item.durationMs > 0) {
      this.timers.set(
        item.id,
        setTimeout(() => this.dismiss(item.id), item.durationMs),
      );
    }
  }

  private clearTimer(id: string) {
    const timer = this.timers.get(id);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(id);
    }
  }
}

@Injectable()
export class NoticeQueue {
  private last = -Infinity;
  private readonly collection = signal<readonly Notice[]>([]);
  readonly current = this.collection.asReadonly();
  show(notice: Notice, now = performance.now()) {
    if (this.current().some((item) => item.key === notice.key) || now - this.last < 600) return;
    this.last = now;
    this.collection.update((items) => [...items.slice(-2), notice]);
  }
  dismiss(key: string) {
    this.collection.update((items) => items.filter((item) => item.key !== key));
  }
  clear() {
    this.collection.set([]);
    this.last = -Infinity;
  }
}

@Component({
  selector: 'oc-notice',
  imports: [LucideCircleAlert, LucideCircleCheck, LucideInfo, LucideX],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div
    class="oc-row"
    [attr.data-tone]="tone()"
    [attr.role]="tone() === 'danger' ? 'alert' : 'status'"
  >
    @switch (tone()) {
      @case ('success') {
        <svg lucideCircleCheck aria-hidden="true"></svg>
      }
      @case ('info') {
        <svg lucideInfo aria-hidden="true"></svg>
      }
      @default {
        <svg lucideCircleAlert aria-hidden="true"></svg>
      }
    }
    <div><ng-content /></div>
    @if (dismissLabel()) {
      <button
        type="button"
        class="oc-btn ghost icon"
        [attr.aria-label]="dismissLabel()"
        (click)="dismiss.emit()"
      >
        <svg lucideX aria-hidden="true"></svg>
      </button>
    }
  </div>`,
  styles: `
    .oc-row {
      border-inline-start: 0.3rem solid currentColor;
      border-radius: var(--r8);
      padding: 0.65rem 1rem;
      background: var(--surface);
      color: var(--primary);
      box-shadow: 0 1px 5px #3928180c;
    }
    .oc-row div {
      flex: 1;
      color: var(--text);
    }
    [data-tone='success'] {
      color: var(--success);
    }
    [data-tone='warning'] {
      color: var(--warning);
    }
    [data-tone='danger'] {
      color: var(--danger);
    }
  `,
})
export class NoticeView {
  readonly tone = input<Severity>('info');
  readonly dismissLabel = input('');
  readonly dismiss = output<void>();
}

@Component({
  selector: 'oc-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div
    class="oc-stack"
    [attr.data-state]="state()"
    [attr.aria-busy]="state() === 'loading'"
  >
    <div class="oc-row" [attr.role]="state() === 'error' ? 'alert' : 'status'">
      @if (state() === 'loading') {
        <span aria-hidden="true" class="oc-spin"></span>
      }
      {{ label() }}
    </div>
    @if (state() === 'loading') {
      <div class="skeleton" aria-hidden="true"></div>
    }
    @if (actionLabel()) {
      <button class="oc-btn secondary" type="button" (click)="action.emit()">
        {{ actionLabel() }}
      </button>
    }
    <ng-content />
  </div>`,
  styles: `
    .oc-stack {
      min-block-size: 7rem;
      align-content: center;
      justify-items: center;
      padding: var(--s4);
      border-radius: var(--r12);
      background: var(--surface);
      text-align: center;
    }
    [data-state='error'] .oc-row {
      color: var(--danger);
    }
    .skeleton {
      background: var(--surface-alt);
      border-radius: var(--r8);
      block-size: 4rem;
      inline-size: 100%;
    }
  `,
})
export class StateView {
  readonly state = input.required<
    'loading' | 'empty' | 'error' | 'offline' | 'unavailable' | 'restricted'
  >();
  readonly label = input.required<string>();
  readonly actionLabel = input('');
  readonly action = output<void>();
}
