import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import {
  LucideChevronLeft,
  LucideChevronRight,
  LucideMaximize,
  LucideMinimize,
} from '@lucide/angular';
@Component({
  selector: 'oc-reader',
  imports: [LucideChevronLeft, LucideChevronRight, LucideMaximize, LucideMinimize],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(fullscreenchange)': 'onFullScreen()', '(keydown)': 'navigate($event)' },
  template: ` <div class="spread" (touchstart)="begin($event)" (touchend)="end($event)">
      <div class="page"><ng-content select="[firstPage]" /></div>
      @if (secondPage()) {
        <div class="page second"><ng-content select="[secondPage]" /></div>
      }
    </div>
    <nav [attr.aria-label]="label()" class="oc-row">
      <button
        type="button"
        class="oc-btn secondary icon"
        [attr.aria-label]="previousLabel()"
        [disabled]="!hasPrevious()"
        (click)="turn(-1)"
      >
        <svg lucideChevronLeft class="oc-direction" aria-hidden="true"></svg>
      </button>
      <bdi role="status">{{ progress() }}</bdi>
      <button
        type="button"
        class="oc-btn secondary icon"
        [attr.aria-label]="nextLabel()"
        [disabled]="!hasNext()"
        (click)="turn(1)"
      >
        <svg lucideChevronRight class="oc-direction" aria-hidden="true"></svg>
      </button>
      @if (canFullscreen) {
        <button
          type="button"
          class="oc-btn ghost icon"
          [attr.aria-label]="full() ? exitLabel() : fullscreenLabel()"
          (click)="fullscreen()"
        >
          @if (full()) {
            <svg lucideMinimize aria-hidden="true"></svg>
          } @else {
            <svg lucideMaximize aria-hidden="true"></svg>
          }
        </button>
      }
      <ng-content />
    </nav>`,
  styleUrl: './reader.scss',
})
export class Reader {
  readonly label = input.required<string>();
  readonly previousLabel = input.required<string>();
  readonly nextLabel = input.required<string>();
  readonly fullscreenLabel = input.required<string>();
  readonly exitLabel = input.required<string>();
  readonly hasPrevious = input(false);
  readonly hasNext = input(false);
  readonly secondPage = input(false);
  readonly progress = input.required<string>();
  readonly page = output<-1 | 1>();
  readonly denied = output<void>();
  protected readonly canFullscreen = !!document.fullscreenEnabled;
  protected readonly full = signal(false);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  private origin?: HTMLElement;
  private point?: Touch;
  protected begin(event: TouchEvent) {
    this.point = event.touches.length === 1 ? event.touches[0] : undefined;
  }
  protected end(event: TouchEvent) {
    const point = event.changedTouches[0];
    const start = this.point;
    this.point = undefined;
    if (!start || !point || event.touches.length) return;
    const dx = point.clientX - start.clientX;
    if (Math.abs(dx) > Math.max(55, Math.abs(point.clientY - start.clientY) * 2))
      this.turn(dx < 0 === (document.dir !== 'rtl') ? 1 : -1);
  }
  protected navigate(event: KeyboardEvent) {
    if (
      !['ArrowRight', 'ArrowLeft'].includes(event.key) ||
      !(event.target instanceof HTMLElement) ||
      event.target.closest('audio,video,input,textarea,select,[contenteditable]')
    )
      return;
    event.preventDefault();
    this.turn((event.key === 'ArrowRight') === (document.dir !== 'rtl') ? 1 : -1);
  }
  protected turn(step: 1 | -1) {
    if (step === 1 ? this.hasNext() : this.hasPrevious()) this.page.emit(step);
  }
  protected onFullScreen() {
    this.full.set(document.fullscreenElement === this.el.nativeElement);
    if (!this.full()) this.origin?.focus();
  }
  protected async fullscreen() {
    try {
      if (this.full()) await document.exitFullscreen();
      else {
        const target = document.activeElement;
        this.origin = target instanceof HTMLElement ? target : undefined;
        await this.el.nativeElement.requestFullscreen();
      }
    } catch {
      this.denied.emit();
    }
  }
}
