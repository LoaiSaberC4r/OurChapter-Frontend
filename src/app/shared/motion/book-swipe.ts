import { Directive, ElementRef, HostListener, inject, input, output } from '@angular/core';
import { MotionPreferencesService } from './motion';

const SWIPE_MIN_PX = 56;
const SWIPE_MAX_MS = 900;
const HORIZONTAL_RATIO = 1.35;
const INTERACTIVE_SELECTOR =
  'input, textarea, select, [contenteditable="true"], .pin-picker, .picker-map, [data-no-swipe]';

/**
 * Shared RTL/LTR-aware horizontal touch swipe gesture for every OurChapter Living Book.
 * - Arabic RTL: swipe right (finger moves left -> right) flips to Next page; swipe left -> Previous.
 * - English LTR: swipe left (finger moves right -> left) flips to Next page; swipe right -> Previous.
 * - Safely ignores vertical scrolling, multi-touch zoom, and form controls.
 */
@Directive({
  selector: '[ocBookSwipe]',
})
export class BookSwipe {
  private readonly motion = inject(MotionPreferencesService);
  private readonly host = inject(ElementRef<HTMLElement>);

  readonly swipeDisabled = input(false);
  readonly swipeNext = output<void>();
  readonly swipePrev = output<void>();

  private active: { id: number; x: number; y: number; at: number } | null = null;
  private touches = new Set<number>();

  @HostListener('pointerdown', ['$event'])
  onDown(event: PointerEvent): void {
    if (this.swipeDisabled() || event.pointerType !== 'touch') return;
    this.touches.add(event.pointerId);
    if (this.touches.size > 1) {
      this.active = null;
      return;
    }
    const target = event.target as HTMLElement | null;
    if (target?.closest(INTERACTIVE_SELECTOR)) return;
    this.active = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      at: Date.now(),
    };
  }

  @HostListener('pointerup', ['$event'])
  onUp(event: PointerEvent): void {
    this.touches.delete(event.pointerId);
    const start = this.active;
    if (!start || start.id !== event.pointerId) return;
    this.active = null;
    if (this.swipeDisabled() || Date.now() - start.at > SWIPE_MAX_MS) return;

    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < Math.abs(dy) * HORIZONTAL_RATIO) return;

    const dirAttr = this.host.nativeElement.closest('[dir]')?.getAttribute('dir');
    const rtl = dirAttr ? dirAttr === 'rtl' : this.motion.isRtl();
    // Arabic RTL book: dragging finger left->right turns to the next page; English LTR: right->left.
    const next = rtl ? dx > 0 : dx < 0;
    if (next) this.swipeNext.emit();
    else this.swipePrev.emit();
  }

  @HostListener('pointercancel', ['$event'])
  onCancel(event: PointerEvent): void {
    this.touches.delete(event.pointerId);
    if (this.active?.id === event.pointerId) this.active = null;
  }
}
