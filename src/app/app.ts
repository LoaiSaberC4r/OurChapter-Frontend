import { Component, inject } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { TranslatePipe } from '@core/i18n/i18n';
import { ToastHost } from '@shared/ui/toast-host';

@Component({
  selector: 'oc-root',
  imports: [RouterOutlet, TranslatePipe, ToastHost],
  template: `<router-outlet /><oc-toast-host [dismissLabel]="'common.close' | t" />`,
})
export class App {
  constructor() {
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
