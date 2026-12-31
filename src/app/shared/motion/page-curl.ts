import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { MotionPreferencesService } from './motion';

export interface PageCurlEvent {
  readonly seq: number;
  readonly direction: 'forward' | 'backward';
}

/**
 * High-DPI cylindrical curved paper-bend overlay for Living Book turns.
 * Renders a parabolic bent matte reverse surface, subtle paper translucency lines,
 * moving cast shadow, and spine-pinch depth while keeping pages 100% semantic HTML.
 */
@Component({
  selector: 'oc-page-curl-overlay',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<canvas #canvas class="oc-curl-canvas" aria-hidden="true"></canvas>`,
  styles: `
    :host {
      position: absolute;
      inset: 0;
      pointer-events: none;
      z-index: 35;
      overflow: hidden;
      border-radius: inherit;
    }
    .oc-curl-canvas {
      display: block;
      inline-size: 100%;
      block-size: 100%;
      pointer-events: none;
    }
  `,
})
export class PageCurlOverlay {
  private readonly motion = inject(MotionPreferencesService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('canvas');

  readonly curl = input<PageCurlEvent | null>(null);

  private cancelActive: (() => void) | null = null;
  private lastSeq = 0;

  constructor() {
    this.destroyRef.onDestroy(() => this.stop());
    effect(() => {
      const event = this.curl();
      if (!event || event.seq === this.lastSeq) return;
      this.lastSeq = event.seq;
      if (this.motion.reduced()) {
        this.stop();
        return;
      }
      this.play(event.direction === 'forward');
    });
  }

  private stop() {
    this.cancelActive?.();
    this.cancelActive = null;
    const el = this.canvasRef()?.nativeElement;
    const ctx = el?.getContext('2d');
    if (el && ctx) {
      ctx.clearRect(0, 0, el.width, el.height);
    }
  }

  private play(forward: boolean) {
    this.stop();
    const el = this.canvasRef()?.nativeElement;
    if (!el || !el.parentElement) return;
    const ctx = el.getContext('2d');
    if (!ctx) return;

    const rect = el.parentElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    el.width = Math.round(rect.width * dpr);
    el.height = Math.round(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const W = rect.width;
    const H = rect.height;
    const isRtl = this.motion.isRtl();
    // Arabic RTL forward sweeps Left -> Right; English LTR forward sweeps Right -> Left.
    const sweepLeftToRight = isRtl ? forward : !forward;
    const duration = W < 640 ? 440 : 620;
    const start = performance.now();

    const easeInOutCubic = (x: number) =>
      x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

    this.cancelActive = this.motion.scheduleFrameLoop(this.destroyRef, (now) => {
      const raw = Math.min((now - start) / duration, 1);
      const t = easeInOutCubic(raw);
      ctx.clearRect(0, 0, W, H);

      const arch = Math.sin(t * Math.PI);
      const spineX = W < 640 ? (isRtl ? W - 12 : 12) : W * 0.5;
      const foldX = sweepLeftToRight ? W * t : W * (1 - t);
      const curlWidth = Math.max(22, W * 0.24 * arch + 16 * (1 - t));
      const topSkew = 24 * arch * (sweepLeftToRight ? -1 : 1);

      // 1. Dynamic sweeping cast shadow beneath turning sheet
      ctx.save();
      const shadowW = curlWidth * 1.5;
      const shadowGrad = sweepLeftToRight
        ? ctx.createLinearGradient(foldX, 0, foldX + shadowW, 0)
        : ctx.createLinearGradient(foldX, 0, foldX - shadowW, 0);
      shadowGrad.addColorStop(0, `rgba(17, 13, 40, ${0.36 * arch})`);
      shadowGrad.addColorStop(0.5, `rgba(17, 13, 40, ${0.14 * arch})`);
      shadowGrad.addColorStop(1, 'rgba(17, 13, 40, 0)');
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      if (sweepLeftToRight) {
        ctx.moveTo(foldX, 0);
        ctx.quadraticCurveTo(foldX + shadowW * 0.68, H * 0.5, foldX + shadowW, H);
        ctx.lineTo(foldX, H);
      } else {
        ctx.moveTo(foldX, 0);
        ctx.quadraticCurveTo(foldX - shadowW * 0.68, H * 0.5, foldX - shadowW, H);
        ctx.lineTo(foldX, H);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 2. Curved matte reverse paper surface with specular fold crest
      ctx.save();
      const backEndX = sweepLeftToRight ? foldX - curlWidth : foldX + curlWidth;
      const pageGrad = ctx.createLinearGradient(foldX, 0, backEndX, 0);
      pageGrad.addColorStop(0, '#d5d0e8');
      pageGrad.addColorStop(0.2, '#ffffff');
      pageGrad.addColorStop(0.54, '#f4f2fc');
      pageGrad.addColorStop(0.86, '#dfdbed');
      pageGrad.addColorStop(1, '#c4bedb');

      ctx.beginPath();
      ctx.moveTo(foldX + topSkew * 0.35, 0);
      ctx.bezierCurveTo(
        foldX + topSkew * 0.88,
        H * 0.33,
        foldX + topSkew * 0.2,
        H * 0.68,
        foldX,
        H,
      );
      ctx.lineTo(backEndX, H);
      ctx.bezierCurveTo(
        backEndX + topSkew * 0.45,
        H * 0.64,
        backEndX + topSkew * 0.92,
        H * 0.3,
        backEndX + topSkew * 0.3,
        0,
      );
      ctx.closePath();
      ctx.fillStyle = pageGrad;
      ctx.fill();

      ctx.clip();
      ctx.fillStyle = `rgba(41, 36, 73, ${0.045 * arch})`;
      const lineStart = Math.min(foldX, backEndX) + 14;
      const lineW = Math.max(0, curlWidth - 28);
      for (let y = 84; y < H - 64; y += 28) {
        ctx.fillRect(lineStart, y, lineW * (0.52 + ((y * 7) % 34) / 100), 3.5);
      }

      ctx.strokeStyle = `rgba(124, 58, 237, ${0.24 * arch})`;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.restore();

      // 3. Central spine-pinch shadow when page arches across spine
      const spineDist = Math.abs(foldX - spineX) / (W * 0.5);
      if (W >= 640 && spineDist < 0.35) {
        ctx.fillStyle = `rgba(20, 16, 46, ${(0.35 - spineDist) * 0.44})`;
        ctx.fillRect(spineX - 8, 0, 16, H);
      }

      if (raw >= 1) {
        ctx.clearRect(0, 0, W, H);
        this.cancelActive = null;
        return false;
      }
      return true;
    });
  }
}
