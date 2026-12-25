import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  contentChild,
  input,
} from '@angular/core';
import { NavigationFrame } from '../navigation-frame';
import type { NavigationItem, ShellAccess } from '../access';

@Component({
  selector: 'oc-admin-shell',
  imports: [NavigationFrame],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<oc-navigation-frame
    [admin]="true"
    [grant]="grant()"
    [access]="access()"
    [items]="items()"
    [body]="body() ?? null"
  />`,
})
export class AdminShell {
  readonly access = input<ShellAccess>({ kind: 'hidden' });
  readonly grant = input.required<string>();
  readonly items = input<readonly NavigationItem[]>([]);
  protected readonly body = contentChild(TemplateRef);
}
