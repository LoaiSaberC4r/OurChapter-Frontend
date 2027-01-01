import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { PageCurlOverlay } from '@shared/motion/page-curl';
import { AuthBookStateService } from './auth-book.state';

@Component({
  selector: 'oc-page-curl',
  imports: [PageCurlOverlay],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<oc-page-curl-overlay [curl]="book.curl()" />`,
  styles: `
    :host {
      position: absolute;
      inset: 0;
      pointer-events: none;
      z-index: 35;
      overflow: hidden;
      border-radius: inherit;
    }
  `,
})
export class PageCurlCanvas {
  protected readonly book = inject(AuthBookStateService);
}
