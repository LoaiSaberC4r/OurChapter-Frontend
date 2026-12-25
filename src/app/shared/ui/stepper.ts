import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { LucideCheck } from '@lucide/angular';

export interface StepItem {
  readonly id: string;
  readonly label: string;
}

@Component({
  selector: 'oc-stepper',
  imports: [LucideCheck],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav [attr.aria-label]="ariaLabel()">
      <ol class="steps">
        @for (step of steps(); track step.id; let i = $index) {
          <li
            [class.active]="i === current()"
            [class.complete]="i < current()"
            [attr.aria-current]="i === current() ? 'step' : null"
          >
            <span class="badge" aria-hidden="true">
              @if (i < current()) {
                <svg lucideCheck [size]="15"></svg>
              } @else {
                {{ i + 1 }}
              }
            </span>
            <span class="name">{{ step.label }}</span>
          </li>
        }
      </ol>
    </nav>
  `,
  styles: `
    ol.steps {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 7.5rem), 1fr));
      gap: var(--s2);
      list-style: none;
      padding: 0;
    }
    li {
      display: flex;
      align-items: center;
      gap: var(--s2);
      padding: var(--s2) var(--s3);
      border-radius: var(--r12);
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--muted);
      font-size: 0.875rem;
      min-width: 0;
    }
    li.active {
      border-color: var(--primary);
      background: var(--surface-alt);
      color: var(--text);
      font-weight: 600;
    }
    li.complete {
      border-color: var(--success);
      color: var(--text);
    }
    .badge {
      display: grid;
      place-items: center;
      inline-size: 1.65rem;
      block-size: 1.65rem;
      border-radius: 50%;
      background: var(--surface-alt);
      color: var(--primary);
      font-weight: 600;
      font-size: 0.8125rem;
      flex-shrink: 0;
    }
    li.active .badge {
      background: var(--primary);
      color: var(--on-primary);
    }
    li.complete .badge {
      background: var(--success);
      color: var(--on-primary);
    }
    .name {
      min-width: 0;
      overflow-wrap: anywhere;
    }
  `,
})
export class Stepper {
  readonly steps = input.required<readonly StepItem[]>();
  readonly current = input.required<number>();
  readonly ariaLabel = input.required<string>();
}
