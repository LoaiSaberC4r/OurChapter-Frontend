import {
  ChangeDetectionStrategy,
  Component,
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
