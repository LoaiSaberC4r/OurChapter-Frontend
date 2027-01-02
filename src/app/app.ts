import { Component, inject } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { TranslatePipe } from '@core/i18n/i18n';
import { DialogService } from '@shared/ui/dialog';
import { DialogHost } from '@shared/ui/dialog-host';
import { ToastHost } from '@shared/ui/toast-host';

@Component({
  selector: 'oc-root',
  imports: [RouterOutlet, TranslatePipe, ToastHost, DialogHost],
  template: `<router-outlet /><oc-toast-host [dismissLabel]="'common.close' | t" />
    @defer (when dialogs.active()) {
      <oc-dialog-host
        [closeLabel]="'common.close' | t"
        [cancelLabel]="'common.cancel' | t"
        [confirmLabel]="'common.confirm' | t"
      />
    }`,
})
export class App {
  protected readonly dialogs = inject(DialogService);

  constructor() {
    inject(Lifecycle).register(() => this.dialogs.dismissAll());
    inject(Router)
      .events.pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        requestAnimationFrame(() => {
          const main = document.querySelector<HTMLElement>('main, h1');
          if (main && document.activeElement === document.body) {
            main.tabIndex = -1;
            main.focus({ preventScroll: true });
          }
        });
      });
  }
}
