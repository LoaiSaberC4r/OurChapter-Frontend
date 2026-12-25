import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { LucideArrowDown, LucideArrowUp } from '@lucide/angular';
import type { Option } from '../forms/fields';

@Component({
  selector: 'oc-toolbar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="oc-row" role="group" [attr.aria-label]="label()">
    @for (item of items(); track item.value) {
      <button
        type="button"
        class="oc-btn"
        [class.secondary]="selected() !== item.value"
        [disabled]="item.disabled"
        [attr.aria-pressed]="selected() === null ? null : selected() === item.value"
        (click)="action.emit(item.value)"
      >
        {{ item.label }}
      </button>
    }
    <ng-content />
  </div>`,
})
export class Toolbar {
  readonly label = input.required<string>();
  readonly items = input<readonly Option[]>([]);
  readonly selected = input<string | null>(null);
  readonly action = output<string>();
}

@Component({
  selector: 'oc-inspector',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<fieldset class="oc-stack">
    <legend>{{ label() }}</legend>
    @for (item of fields(); track item.key) {
      <label
        >{{ item.label }} <bdi>{{ item.unit }}</bdi>
        <input
          class="oc-input"
          type="number"
          #control
          [min]="item.min"
          [max]="item.max"
          [value]="item.value"
          [step]="item.step ?? 1"
          required
          (change)="emit(control, item.key)"
      /></label>
    }
    <ng-content />
  </fieldset>`,
})
export class Inspector {
  readonly label = input.required<string>();
  readonly fields = input.required<
    readonly {
      key: string;
      label: string;
      unit: string;
      min: number;
      max: number;
      value: number;
      step?: number;
    }[]
  >();
  readonly edited = output<{ key: string; value: number }>();
  protected emit(field: HTMLInputElement, key: string) {
    if (field.reportValidity() && Number.isFinite(field.valueAsNumber))
      this.edited.emit({ key, value: field.valueAsNumber });
  }
}

@Component({
  selector: 'oc-layers',
  imports: [LucideArrowDown, LucideArrowUp],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ol [attr.aria-label]="label()">
    @for (item of items(); track item.value; let n = $index; let first = $first; let last = $last) {
      <li class="oc-row">
        <bdi>{{ item.label }}</bdi>
        <button
          type="button"
          class="oc-btn ghost icon"
          [disabled]="first"
          [attr.aria-label]="up() + ' ' + item.label"
          (click)="moved.emit({ from: n, to: n - 1 })"
        >
          <svg lucideArrowUp [size]="18" aria-hidden="true"></svg>
        </button>
        <button
          type="button"
          class="oc-btn ghost icon"
          [disabled]="last"
          [attr.aria-label]="down() + ' ' + item.label"
          (click)="moved.emit({ from: n, to: n + 1 })"
        >
          <svg lucideArrowDown [size]="18" aria-hidden="true"></svg>
        </button>
      </li>
    }
  </ol>`,
  styles: `
    ol {
      padding: 0;
    }
    li {
      border-block-end: 1px solid var(--border);
    }
    bdi {
      flex: 1;
    }
  `,
})
export class Layers {
  readonly label = input.required<string>();
  readonly up = input.required<string>();
  readonly down = input.required<string>();
  readonly items = input.required<readonly Option[]>();
  readonly moved = output<{ from: number; to: number }>();
}
