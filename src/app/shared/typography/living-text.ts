import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MotionPreferencesService } from '../motion/motion';
import { ScrollAwaken } from '../motion/scroll-awaken';

/**
 * Renders expressive typography (editorial, handwritten, cinematic, caption, display)
 * with slow, pleasurable Arabic-safe calligraphic ink-brush writing, moving golden
 * pen-tip glow, and masked blur-to-focus reveals.
 *
 * - Connected Arabic glyphs are NEVER split into per-character DOM spans:
 *   the complete string stays in a single unbroken text node for authentic
 *   script shaping, ligatures, diacritics, and screen-reader fidelity.
 * - Automatically couples to any ancestor `[ocScrollAwaken]` host so below-the-fold
 *   text waits until scrolled into view and re-writes smoothly on BOTH scroll DOWN (↓)
 *   and scroll back UP (↑).
 * - Resting opacity always remains 1 (WCAG 2.2 AA / @axe safe) and all motion
 *   disables immediately under `prefers-reduced-motion: reduce`.
 */
@Component({
  selector: 'oc-living-text',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'oc-living-text',
    '[attr.data-variant]': 'variant()',
    '[attr.data-reveal]': 'effectiveReveal()',
    '[attr.data-dir]': 'motion.isRtl() ? "rtl" : "ltr"',
    '[attr.data-travel]': 'scrollTravel()',
    '[style.--oc-ink-delay]': 'delayMs() + "ms"',
    '[style.--oc-ink-dur]': 'resolvedDurationMs() + "ms"',
  },
  template: `
    @for (token of renderToken(); track token) {
      @switch (tag()) {
        @case ('h1') {
          <h1 class="oc-living-inner" [attr.id]="headingId() || null">
            <bdi>{{ text() }}</bdi>
          </h1>
        }
        @case ('h2') {
          <h2 class="oc-living-inner" [attr.id]="headingId() || null">
            <bdi>{{ text() }}</bdi>
          </h2>
        }
        @case ('h3') {
          <h3 class="oc-living-inner" [attr.id]="headingId() || null">
            <bdi>{{ text() }}</bdi>
          </h3>
        }
        @case ('blockquote') {
          <blockquote class="oc-living-inner">{{ text() }}</blockquote>
        }
        @case ('span') {
          <span class="oc-living-inner">{{ text() }}</span>
        }
        @default {
          <p class="oc-living-inner">{{ text() }}</p>
        }
      }
    }
  `,
  styles: `
    :host {
      display: block;
      position: relative;
      overflow: hidden;
    }
    .oc-living-inner {
      position: relative;
      display: inline-block;
      max-inline-size: 100%;
      margin: 0;
      color: inherit;
      font: inherit;
    }
    :host([data-variant='handwritten']) .oc-living-inner {
      font-family: var(--handwritten);
      font-weight: 400;
      line-height: 1.75;
    }
    :host([data-variant='editorial']) .oc-living-inner {
      font-family: var(--editorial);
      font-weight: 400;
      line-height: 1.7;
    }
    :host([data-variant='display']) .oc-living-inner {
      font-family: var(--display);
      font-weight: 700;
      line-height: 1.25;
      text-wrap: balance;
    }
    :host([data-variant='cinematic']) .oc-living-inner {
      font-family: var(--editorial);
      font-weight: 600;
      line-height: 1.45;
      text-wrap: balance;
    }
    :host([data-variant='caption']) .oc-living-inner {
      font-family: var(--handwritten);
      font-size: 0.9375rem;
      line-height: 1.55;
    }
    :host([data-variant='body']) .oc-living-inner {
      font-family: var(--body);
      line-height: 1.68;
    }

    @media (prefers-reduced-motion: no-preference) {
      /* Slow calligraphic ink-brush writing (LTR & RTL) + moving golden pen-tip spark */
      :host([data-reveal='ink']) .oc-living-inner {
        animation: oc-ink-reveal-ltr var(--oc-ink-dur, 1550ms) cubic-bezier(0.18, 0.86, 0.3, 1)
          var(--oc-ink-delay, 0ms) both;
      }
      :host([data-reveal='ink'][data-dir='rtl']) .oc-living-inner {
        animation-name: oc-ink-reveal-rtl;
      }
      :host([data-reveal='ink']) .oc-living-inner::after {
        content: '';
        position: absolute;
        inset-block: 8%;
        inset-inline-start: 0;
        inline-size: 2.8rem;
        border-radius: 999px;
        background: linear-gradient(
          90deg,
          transparent 0%,
          rgba(253, 230, 138, 0.45) 55%,
          rgba(255, 251, 235, 0.85) 85%,
          transparent 100%
        );
        pointer-events: none;
        animation: oc-pen-tip-ltr var(--oc-ink-dur, 1550ms) cubic-bezier(0.18, 0.86, 0.3, 1)
          var(--oc-ink-delay, 0ms) both;
      }
      :host([data-reveal='ink'][data-dir='rtl']) .oc-living-inner::after {
        background: linear-gradient(
          270deg,
          transparent 0%,
          rgba(253, 230, 138, 0.45) 55%,
          rgba(255, 251, 235, 0.85) 85%,
          transparent 100%
        );
        animation-name: oc-pen-tip-rtl;
      }

      /* Slow cinematic masked curtain rise + soft blur-to-focus (scrolls DOWN ↓ vs glides UP ↑) */
      :host([data-reveal='curtain']) .oc-living-inner {
        animation: oc-curtain-down var(--oc-ink-dur, 1300ms) cubic-bezier(0.18, 0.86, 0.28, 1)
          var(--oc-ink-delay, 0ms) both;
      }
      :host([data-reveal='curtain'][data-travel='up']) .oc-living-inner {
        animation-name: oc-curtain-up;
      }
      :host([data-reveal='curtain']) .oc-living-inner::after {
        content: '';
        position: absolute;
        inset: 0;
        background: linear-gradient(
          105deg,
          transparent 24%,
          rgba(253, 230, 138, 0.24) 50%,
          transparent 76%
        );
        pointer-events: none;
        animation: oc-title-glint calc(var(--oc-ink-dur, 1300ms) + 260ms)
          cubic-bezier(0.22, 1, 0.36, 1) var(--oc-ink-delay, 0ms) both;
      }

      /* Gentle vertical living rise */
      :host([data-reveal='rise']) .oc-living-inner {
        animation: oc-living-rise var(--oc-ink-dur, 1150ms) cubic-bezier(0.18, 0.86, 0.28, 1)
          var(--oc-ink-delay, 0ms) both;
      }
      :host([data-reveal='rise'][data-travel='up']) .oc-living-inner {
        animation-name: oc-living-glide-down;
      }
    }

    @keyframes oc-ink-reveal-rtl {
      0% {
        clip-path: inset(0 0 0 100%);
        transform: translate3d(12px, 0, 0);
      }
      100% {
        clip-path: inset(0 0 0 0);
        transform: translate3d(0, 0, 0);
      }
    }
    @keyframes oc-ink-reveal-ltr {
      0% {
        clip-path: inset(0 100% 0 0);
        transform: translate3d(-12px, 0, 0);
      }
      100% {
        clip-path: inset(0 0 0 0);
        transform: translate3d(0, 0, 0);
      }
    }
    @keyframes oc-pen-tip-rtl {
      0% {
        inset-inline-start: 0%;
        opacity: 0;
      }
      12% {
        opacity: 0.9;
      }
      84% {
        opacity: 0.72;
      }
      100% {
        inset-inline-start: 96%;
        opacity: 0;
      }
    }
    @keyframes oc-pen-tip-ltr {
      0% {
        inset-inline-start: 0%;
        opacity: 0;
      }
      12% {
        opacity: 0.9;
      }
      84% {
        opacity: 0.72;
      }
      100% {
        inset-inline-start: 96%;
        opacity: 0;
      }
    }
    @keyframes oc-curtain-down {
      0% {
        clip-path: inset(100% 0 0 0);
        transform: translate3d(0, 22px, 0);
        filter: blur(4px);
      }
      60% {
        filter: blur(0.6px);
      }
      100% {
        clip-path: inset(0 0 0 0);
        transform: translate3d(0, 0, 0);
        filter: blur(0);
      }
    }
    @keyframes oc-curtain-up {
      0% {
        clip-path: inset(0 0 100% 0);
        transform: translate3d(0, -18px, 0);
        filter: blur(3.5px);
      }
      65% {
        filter: blur(0.5px);
      }
      100% {
        clip-path: inset(0 0 0 0);
        transform: translate3d(0, 0, 0);
        filter: blur(0);
      }
    }
    @keyframes oc-title-glint {
      0% {
        transform: translate3d(-115%, 0, 0);
        opacity: 0;
      }
      22% {
        opacity: 0.9;
      }
      100% {
        transform: translate3d(125%, 0, 0);
        opacity: 0;
      }
    }
    @keyframes oc-living-rise {
      0% {
        clip-path: inset(100% 0 0 0);
        transform: translate3d(0, 18px, 0);
      }
      100% {
        clip-path: inset(0 0 0 0);
        transform: translate3d(0, 0, 0);
      }
    }
    @keyframes oc-living-glide-down {
      0% {
        clip-path: inset(0 0 100% 0);
        transform: translate3d(0, -16px, 0);
      }
      100% {
        clip-path: inset(0 0 0 0);
        transform: translate3d(0, 0, 0);
      }
    }
  `,
})
export class LivingText {
  protected readonly motion = inject(MotionPreferencesService);
  private readonly awaken = inject(ScrollAwaken, { optional: true });

  readonly text = input.required<string>();
  readonly variant = input<
    'editorial' | 'handwritten' | 'cinematic' | 'caption' | 'display' | 'body' | 'inherit'
  >('editorial');
  readonly reveal = input<'ink' | 'curtain' | 'rise' | 'none'>('ink');
  readonly delayMs = input(0);
  readonly durationMs = input<number | null>(null);
  readonly tag = input<'p' | 'span' | 'blockquote' | 'h1' | 'h2' | 'h3'>('p');
  readonly headingId = input<string | null>(null);
  readonly replayKey = input(0);
  /** Set false if a specific text should ignore ancestor scroll replays (e.g. live typing mirror). */
  readonly followScroll = input(true);

  protected readonly scrollTravel = computed<'down' | 'up'>(() =>
    this.followScroll() && this.awaken ? this.awaken.dir() : 'down',
  );

  protected readonly effectiveReveal = computed(() =>
    this.motion.reduced() ? 'none' : this.reveal(),
  );

  protected readonly resolvedDurationMs = computed(() => {
    const explicit = this.durationMs();
    if (explicit !== null && explicit > 0) return explicit;
    switch (this.reveal()) {
      case 'ink':
        return 1550;
      case 'curtain':
        return 1300;
      case 'rise':
        return 1150;
      default:
        return 0;
    }
  });

  protected readonly renderToken = computed(() => {
    const scrollTick = this.followScroll() && this.awaken ? this.awaken.replayTick() : 0;
    const travel = this.scrollTravel();
    return [`${this.replayKey()}:${scrollTick}:${travel}:${this.text()}`];
  });
}
