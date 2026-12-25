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
  selector: 'oc-workspace-shell',
  imports: [NavigationFrame],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<oc-navigation-frame [access]="access()" [items]="items()" [body]="body() ?? null" />`,
})
export class WorkspaceShell {
  readonly access = input<ShellAccess>({ kind: 'hidden' });
  readonly items = input<readonly NavigationItem[]>([]);
  protected readonly body = contentChild(TemplateRef);
}
