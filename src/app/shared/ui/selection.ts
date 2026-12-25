import {
  ChangeDetectionStrategy,
  Component,
  input,
  model,
  output,
  viewChildren,
  ElementRef,
} from '@angular/core';
import { LucideX } from '@lucide/angular';
import type { Option } from '../forms/fields';

@Component({
  selector: 'oc-chip',
  imports: [LucideX],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<button
    type="button"
    class="oc-chip"
    [attr.aria-label]="removeLabel()"
    (click)="remove.emit()"
  >
    <bdi>{{ label() }}</bdi><svg lucideX [size]="16" aria-hidden="true"></svg>
  </button>`,
})
export class Chip {
  readonly label = input.required<string>();
  readonly removeLabel = input.required<string>();
  readonly remove = output<void>();
}

@Component({
  selector: 'oc-segments',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="oc-row" [attr.role]="tabs() ? 'tablist' : 'group'" [attr.aria-label]="label()">
      @for (option of options(); track option.value; let n = $index) {
        <button
          #button
          type="button"
          class="oc-chip"
          [id]="id() + '-' + option.value"
          [attr.role]="tabs() ? 'tab' : null"
          [attr.aria-selected]="tabs() ? value() === option.value : null"
          [attr.aria-controls]="tabs() ? id() + '-panel' : null"
          [attr.aria-pressed]="tabs() ? null : value() === option.value"
          [disabled]="option.disabled"
          [tabIndex]="!tabs() || value() === option.value ? 0 : -1"
          (keydown)="navigate($event, n)"
          (click)="value.set(option.value)"
        >
          {{ option.label }}
        </button>
      }
    </div>
    <div
      [attr.id]="id() + '-panel'"
      [attr.role]="tabs() ? 'tabpanel' : null"
      [attr.aria-labelledby]="tabs() ? id() + '-' + value() : null"
      [attr.tabindex]="tabs() ? 0 : null"
    >
      <ng-content />
    </div>
  `,
})
export class Segments {
  readonly id = input.required<string>();
  readonly label = input.required<string>();
  readonly options = input.required<readonly Option[]>();
  readonly value = model.required<string>();
  readonly tabs = input(false);
  private readonly buttons = viewChildren<ElementRef<HTMLButtonElement>>('button');
  protected navigate(event: KeyboardEvent, index: number) {
    const buttons = this.buttons();
    const previous =
      getComputedStyle(buttons[index]?.nativeElement ?? document.documentElement).direction ===
      'rtl'
        ? 'ArrowRight'
        : 'ArrowLeft';
    if (!['Home', 'End', 'ArrowRight', 'ArrowLeft'].includes(event.key)) return;
    event.preventDefault();
    const step = event.key === previous || event.key === 'End' ? -1 : 1;
    let cursor = event.key === 'Home' ? -1 : event.key === 'End' ? buttons.length : index;
    for (let i = 0; i < buttons.length; i++) {
      cursor = (cursor + step + buttons.length) % buttons.length;
      const target = buttons[cursor]?.nativeElement;
      if (target && !target.disabled) {
        target.focus();
        target.click();
        return;
      }
    }
  }
}
