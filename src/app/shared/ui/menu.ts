import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { LucideChevronDown } from '@lucide/angular';
import type { Option } from '../forms/fields';

@Component({
  selector: 'oc-menu',
  host: { '[attr.id]': 'null' },
  imports: [CdkMenu, CdkMenuItem, CdkMenuTrigger, LucideChevronDown],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <button
      type="button"
      class="oc-btn secondary"
      [cdkMenuTriggerFor]="panel"
      [attr.aria-describedby]="showTip() && tooltip() ? id() : null"
      (focus)="showTip.set(true)"
      (blur)="showTip.set(false)"
      (mouseenter)="showTip.set(true)"
      (mouseleave)="showTip.set(false)"
      (keydown.escape)="showTip.set(false)"
      (click)="showTip.set(false)"
    >
      {{ label() }}<svg lucideChevronDown [size]="18" aria-hidden="true"></svg>
    </button>
    @if (showTip() && tooltip()) {
      <span role="tooltip" [id]="id()">{{ tooltip() }}</span>
    }
    <ng-template #panel
      ><div cdkMenu class="oc-stack oc-panel" [attr.aria-label]="label()">
        @for (item of items(); track item.value) {
          <button
            type="button"
            class="oc-btn ghost"
            cdkMenuItem
            [cdkMenuItemDisabled]="!!item.disabled"
            (cdkMenuItemTriggered)="picked.emit(item.value)"
          >
            {{ item.label }}
          </button>
        }
      </div></ng-template
    >`,
  styles: `
    :host {
      position: relative;
      display: inline-block;
    }
    .oc-panel {
      padding: var(--s2);
      box-shadow: var(--shadow);
      gap: 0;
      background: var(--surface);
    }
    [role='tooltip'] {
      position: absolute;
      inset-block-end: calc(100% + 0.25rem);
      inset-inline-start: 0;
      z-index: 4;
      color: white;
      background: var(--text);
      padding: var(--s2);
      border-radius: var(--r8);
      font-size: 0.875rem;
      inline-size: max-content;
      max-inline-size: min(13rem, 68vw);
    }
  `,
})
export class Menu {
  readonly id = input.required<string>();
  readonly label = input.required<string>();
  readonly tooltip = input('');
  readonly items = input.required<readonly Option[]>();
  readonly picked = output<string>();
  protected readonly showTip = signal(false);
}
