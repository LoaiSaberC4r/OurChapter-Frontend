import { AfterViewInit, DestroyRef, Directive, ElementRef, inject, signal } from '@angular/core';
import { MotionPreferencesService } from '@shared/motion/motion';

/**
 * Bi-directional IntersectionObserver choreography trigger for Workspace sections.
 * Never drops resting element opacity below 1 so WCAG contrast checks remain exact
 * at every scroll position, and immediately disables under prefers-reduced-motion.
 */
@Directive({
  selector: '[ocScrollAwaken]',
  host: {
    class: 'oc-awaken-host',
    '[class.is-awake]': 'awake()',
  },
})
export class ScrollAwaken implements AfterViewInit {
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly destroyRef = inject(DestroyRef);
  private readonly motion = inject(MotionPreferencesService);

  protected readonly awake = signal(true);
  private observer?: IntersectionObserver;

  constructor() {
    this.destroyRef.onDestroy(() => this.observer?.disconnect());
  }

  ngAfterViewInit() {
    if (this.motion.reduced() || typeof IntersectionObserver === 'undefined') {
      this.awake.set(true);
      return;
    }
    this.observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          this.awake.set(entry.isIntersecting);
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -36px 0px' },
    );
    this.observer.observe(this.host.nativeElement);
  }
}
