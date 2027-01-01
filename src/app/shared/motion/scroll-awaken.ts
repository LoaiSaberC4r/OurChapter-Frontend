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
 * and bi-directional (down / up) Enter + Exit section choreography.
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
 * Constitutional Bi-Directional Enter & Exit Scroll Choreography Directive (`DD-017`).
 *
 * - Below-the-fold sections wait quietly until scrolled into view, then trigger slow
 *   calligraphic `<oc-living-text>` writing + smooth creative arrival (`is-entering-down`
 *   when scrolling ↓, `is-entering-up` when returning ↑).
 * - Sections leaving the viewport gracefully recede with professional depth exit motion
 *   (`is-departing-top` leaving upward on scroll ↓, `is-departing-bottom` leaving downward
 *   on scroll ↑), smoothly returning to crystal sharpness whenever seated in view.
 * - Continuously exposes `--oc-scroll-shift` (-1..+1) for subtle multi-layer parallax.
 * - Keeps resting opacity at 1 (WCAG 2.2 AA / @axe safe) and disables immediately under
 *   `prefers-reduced-motion: reduce`.
 */
@Directive({
  selector: '[ocScrollAwaken]',
  host: {
    class: 'oc-awaken-host',
    '[class.is-awake]': 'awake()',
    '[class.is-entering-down]': 'entering() === "down"',
    '[class.is-entering-up]': 'entering() === "up"',
    '[class.is-departing-top]': 'departing() === "top"',
    '[class.is-departing-bottom]': 'departing() === "bottom"',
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

  /** Public reactive signals automatically consumed by descendant `<oc-living-text>`. */
  readonly awake = signal(true);
  readonly dir = signal<'down' | 'up'>('down');
  readonly replayTick = signal(0);

  protected readonly entering = signal<'none' | 'down' | 'up'>('none');
  protected readonly departing = signal<'none' | 'top' | 'bottom'>('none');
  protected readonly shift = signal('0');

  private observer?: IntersectionObserver;
  private settleTimer?: ReturnType<typeof setTimeout>;
  private seenOnce = false;
  private wasVisible = false;
  private lastTriggerAt = 0;

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.observer?.disconnect();
      if (this.settleTimer) clearTimeout(this.settleTimer);
    });

    effect(() => {
      this.telemetry.scrollY();
      if (this.motion.reduced()) {
        this.shift.set('0');
        this.departing.set('none');
        return;
      }
      const win = this.doc.defaultView;
      if (!win || !win.innerHeight) return;
      const winH = win.innerHeight;
      const rect = this.host.nativeElement.getBoundingClientRect();

      // Gentle continuous parallax depth while visible
      if (this.awake()) {
        const center = rect.top + rect.height * 0.5;
        const norm = Math.max(-1, Math.min(1, (center - winH * 0.5) / winH));
        this.shift.set(norm.toFixed(3));
      } else {
        this.shift.set('0');
      }

      // Professional Exit / Departing state as section scrolls out top or bottom edge
      if (!this.seenOnce) {
        this.departing.set('none');
        return;
      }
      if (rect.top < -56 && rect.bottom < winH * 0.34) {
        this.departing.set('top');
      } else if (rect.top >= winH - 12 && rect.bottom > winH + 48) {
        this.departing.set('bottom');
      } else {
        this.departing.set('none');
      }
    });
  }

  ngAfterViewInit() {
    if (this.motion.reduced() || typeof IntersectionObserver === 'undefined') {
      this.awake.set(true);
      this.entering.set('none');
      this.departing.set('none');
      return;
    }

    this.observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const winH = this.doc.defaultView?.innerHeight ?? 800;
          if (entry.isIntersecting) {
            const travel: 'down' | 'up' = this.seenOnce
              ? entry.boundingClientRect.top < winH * 0.35
                ? 'up'
                : 'down'
              : this.telemetry.direction();
            const now = Date.now();
            const shouldReplay =
              !this.wasVisible && (!this.seenOnce || now - this.lastTriggerAt > 480);
            this.seenOnce = true;
            this.wasVisible = true;
            this.dir.set(travel);
            this.awake.set(true);
            this.departing.set('none');
            if (shouldReplay) {
              this.lastTriggerAt = now;
              this.replayTick.update((n) => n + 1);
              this.triggerWave(travel);
              this.awakened.emit(travel);
            }
          } else {
            this.wasVisible = false;
            this.awake.set(false);
            this.entering.set('none');
            if (this.seenOnce) {
              if (entry.boundingClientRect.bottom <= 24) {
                this.departing.set('top');
              } else if (entry.boundingClientRect.top >= winH - 16) {
                this.departing.set('bottom');
              }
            }
          }
        }
      },
      { threshold: 0.01, rootMargin: '0px 0px -8px 0px' },
    );
    this.observer.observe(this.host.nativeElement);
  }

  private triggerWave(travel: 'down' | 'up') {
    this.entering.set('none');
    if (this.settleTimer) clearTimeout(this.settleTimer);
    queueMicrotask(() => {
      if (this.motion.reduced()) return;
      this.entering.set(travel);
      this.settleTimer = setTimeout(() => this.entering.set('none'), 1450);
    });
  }
}
