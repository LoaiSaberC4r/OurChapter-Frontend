import { DOCUMENT } from '@angular/common';
import {
  AfterViewInit,
  computed,
  DestroyRef,
  Directive,
  effect,
  ElementRef,
  inject,
  Injectable,
  output,
  signal,
} from '@angular/core';
import { MotionPreferencesService } from './motion';

/**
 * Shared passive scroll telemetry for the Living Scroll Comet Filament
 * and bi-directional (down / up) section choreography.
 */
@Injectable({ providedIn: 'root' })
export class ScrollTelemetryService {
  private readonly doc = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  private readonly scrollYState = signal(0);
  private readonly progressState = signal(0);
  private readonly directionState = signal<'down' | 'up'>('down');

  readonly scrollY = this.scrollYState.asReadonly();
  readonly progress = this.progressState.asReadonly();
  readonly direction = this.directionState.asReadonly();
  readonly scrolled = computed(() => this.scrollYState() > 14);

  private lastY = 0;
  private raf = 0;

  constructor() {
    const win = this.doc.defaultView;
    if (!win) return;

    const measure = () => {
      this.raf = 0;
      const y = Math.max(0, win.scrollY || this.doc.documentElement.scrollTop || 0);
      if (Math.abs(y - this.lastY) >= 2) {
        this.directionState.set(y >= this.lastY ? 'down' : 'up');
        this.lastY = y;
      }
      this.scrollYState.set(y);
      const maxScroll = Math.max(1, this.doc.documentElement.scrollHeight - (win.innerHeight || 1));
      this.progressState.set(Math.min(1, Math.max(0, y / maxScroll)));
    };

    const onScroll = () => {
      if (!this.raf) this.raf = win.requestAnimationFrame(measure);
    };

    measure();
    win.addEventListener('scroll', onScroll, { passive: true });
    win.addEventListener('resize', onScroll, { passive: true });
    this.destroyRef.onDestroy(() => {
      win.removeEventListener('scroll', onScroll);
      win.removeEventListener('resize', onScroll);
      if (this.raf) win.cancelAnimationFrame(this.raf);
    });
  }
}

/**
 * Bi-directional IntersectionObserver & subtle live scroll-shift choreography.
 *
 * - Distinguishes scrolling DOWN vs scrolling back UP, triggering a distinct
 *   living entrance wave in BOTH directions (`is-entering-down` / `is-entering-up`).
 * - Continuously updates `--oc-scroll-shift` (-1..+1) while visible for gentle
 *   icon/halo breathing parallax.
 * - Never drops resting opacity below 1 so WCAG 2.2 AA contrast stays exact
 *   at every scroll position, and immediately disables under prefers-reduced-motion.
 */
@Directive({
  selector: '[ocScrollAwaken]',
  host: {
    class: 'oc-awaken-host',
    '[class.is-awake]': 'awake()',
    '[class.is-entering-down]': 'entering() === "down"',
    '[class.is-entering-up]': 'entering() === "up"',
    '[attr.data-awaken-dir]': 'dir()',
    '[style.--oc-scroll-shift]': 'shift()',
  },
})
export class ScrollAwaken implements AfterViewInit {
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly destroyRef = inject(DestroyRef);
  private readonly motion = inject(MotionPreferencesService);
  private readonly telemetry = inject(ScrollTelemetryService);
  private readonly doc = inject(DOCUMENT);

  readonly awakened = output<'down' | 'up'>();

  protected readonly awake = signal(true);
  protected readonly dir = signal<'down' | 'up'>('down');
  protected readonly entering = signal<'none' | 'down' | 'up'>('none');
  protected readonly shift = signal('0');

  private observer?: IntersectionObserver;
  private settleTimer?: ReturnType<typeof setTimeout>;
  private seenOnce = false;

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.observer?.disconnect();
      if (this.settleTimer) clearTimeout(this.settleTimer);
    });

    effect(() => {
      // React to live scroll ticks while visible to give icons/glows living parallax depth.
      this.telemetry.scrollY();
      if (this.motion.reduced() || !this.awake()) {
        this.shift.set('0');
        return;
      }
      const win = this.doc.defaultView;
      if (!win || !win.innerHeight) return;
      const rect = this.host.nativeElement.getBoundingClientRect();
      const center = rect.top + rect.height * 0.5;
      const norm = Math.max(-1, Math.min(1, (center - win.innerHeight * 0.5) / win.innerHeight));
      this.shift.set(norm.toFixed(3));
    });
  }

  ngAfterViewInit() {
    if (this.motion.reduced() || typeof IntersectionObserver === 'undefined') {
      this.awake.set(true);
      this.entering.set('none');
      return;
    }

    this.observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const winH = this.doc.defaultView?.innerHeight ?? 800;
            const travel: 'down' | 'up' = this.seenOnce
              ? entry.boundingClientRect.top < winH * 0.35
                ? 'up'
                : 'down'
              : this.telemetry.direction();
            this.seenOnce = true;
            this.dir.set(travel);
            this.awake.set(true);
            this.triggerWave(travel);
            this.awakened.emit(travel);
          } else {
            this.awake.set(false);
            this.entering.set('none');
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -28px 0px' },
    );
    this.observer.observe(this.host.nativeElement);
  }

  private triggerWave(travel: 'down' | 'up') {
    this.entering.set('none');
    if (this.settleTimer) clearTimeout(this.settleTimer);
    queueMicrotask(() => {
      if (this.motion.reduced()) return;
      this.entering.set(travel);
      this.settleTimer = setTimeout(() => this.entering.set('none'), 900);
    });
  }
}
