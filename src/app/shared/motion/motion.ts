import { DOCUMENT } from '@angular/common';
import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class MotionPreferencesService {
  private readonly doc = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  private readonly reducedState = signal(this.readReducedMotion());
  private readonly hiddenState = signal(this.doc.visibilityState === 'hidden');

  readonly reduced = this.reducedState.asReadonly();
  readonly documentHidden = this.hiddenState.asReadonly();
  readonly ambientActive = computed(() => !this.reducedState() && !this.hiddenState());

  constructor() {
    const win = this.doc.defaultView;
    if (win && typeof win.matchMedia === 'function') {
      const query = win.matchMedia('(prefers-reduced-motion: reduce)');
      const onMotionChange = (event: MediaQueryListEvent) => this.reducedState.set(event.matches);
      query.addEventListener('change', onMotionChange);
      this.destroyRef.onDestroy(() => query.removeEventListener('change', onMotionChange));
    }

    const onVisibility = () => this.hiddenState.set(this.doc.visibilityState === 'hidden');
    this.doc.addEventListener('visibilitychange', onVisibility);
    this.destroyRef.onDestroy(() => this.doc.removeEventListener('visibilitychange', onVisibility));
  }

  isRtl(): boolean {
    return this.doc.documentElement.dir === 'rtl';
  }

  scheduleFrameLoop(destroyRef: DestroyRef, step: (now: number) => boolean): () => void {
    const win = this.doc.defaultView;
    if (!win || this.reducedState()) return () => undefined;
    let frameId = 0;
    let active = true;

    const cancel = () => {
      if (!active) return;
      active = false;
      if (frameId) win.cancelAnimationFrame(frameId);
      frameId = 0;
    };

    const tick = (now: number) => {
      if (!active) return;
      const keepGoing = step(now);
      if (keepGoing && active) {
        frameId = win.requestAnimationFrame(tick);
      } else {
        active = false;
        frameId = 0;
      }
    };

    destroyRef.onDestroy(cancel);
    frameId = win.requestAnimationFrame(tick);
    return cancel;
  }

  private readReducedMotion(): boolean {
    const win = this.doc.defaultView;
    if (!win || typeof win.matchMedia !== 'function') return false;
    return win.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
}
