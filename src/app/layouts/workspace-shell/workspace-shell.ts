import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  contentChild,
  input,
  output,
} from '@angular/core';
import type { Option } from '@shared/forms/fields';
import { NavigationFrame } from '../navigation-frame';
import type { NavigationItem, ShellAccess, WorkspaceNavIcon } from '../access';

@Component({
  selector: 'oc-workspace-shell',
  imports: [NavigationFrame],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<oc-navigation-frame
    [access]="access()"
    [items]="items()"
    [topBarOnly]="topBarOnly()"
    [twilight]="twilight()"
    [activePageIcon]="activePageIcon()"
    [activePageLabel]="activePageLabel()"
    [body]="body() ?? null"
    [avatarPreview]="avatarPreview()"
    [avatarAlt]="avatarAlt()"
    [statusBadge]="statusBadge()"
    [accountLabel]="accountLabel()"
    [accountEmail]="accountEmail()"
    [accountMonogram]="accountMonogram()"
    [accountLatinLabel]="accountLatinLabel()"
    [accountActions]="accountActions()"
    [signOutLabel]="signOutLabel()"
    (accountAction)="accountAction.emit($event)"
    (signOut)="signOut.emit()"
  />`,
})
export class WorkspaceShell {
  readonly access = input<ShellAccess>({ kind: 'hidden' });
  readonly items = input<readonly NavigationItem[]>([]);
  readonly topBarOnly = input(false);
  readonly twilight = input(false);
  readonly activePageIcon = input<WorkspaceNavIcon | undefined>(undefined);
  readonly activePageLabel = input('');
  readonly avatarPreview = input('');
  readonly avatarAlt = input('');
  readonly statusBadge = input('');
  readonly accountLabel = input('');
  readonly accountEmail = input('');
  readonly accountMonogram = input('');
  readonly accountLatinLabel = input(false);
  readonly accountActions = input<readonly Option[]>([]);
  readonly signOutLabel = input('');
  readonly accountAction = output<string>();
  readonly signOut = output<void>();
  protected readonly body = contentChild(TemplateRef);
}
