import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { MotionPreferencesService } from '../motion/motion';

/**
 * Renders expressive typography (editorial, handwritten, cinematic, caption)
 * with Arabic-safe directional ink-brush or soft-rise reveals.
 *
 * Connected Arabic glyphs are never split into per-character DOM spans:
 * the complete string stays in a single unbroken text node for authentic
 * script shaping, ligatures, diacritics, and screen-reader fidelity.
 */
@Component({
  selector: 'oc-living-text',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'oc-living-text',
    '[attr.data-variant]': 'variant()',
    '[attr.data-reveal]': 'motion.reduced() ? "none" : reveal()',
    '[attr.data-dir]': 'motion.isRtl() ? "rtl" : "ltr"',
    '[style.--oc-ink-delay]': 'delayMs() + "ms"',
  },
  template: `
    @switch (tag()) {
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
  `,
  styles: `
    :host {
      display: block;
    }
    .oc-living-inner {
      margin: 0;
      color: inherit;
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
    @media (prefers-reduced-motion: no-preference) {
      :host([data-reveal='ink']) .oc-living-inner {
        animation: oc-ink-reveal-ltr 580ms cubic-bezier(0.22, 1, 0.36, 1) var(--oc-ink-delay, 0ms)
          forwards;
      }
      :host([data-reveal='ink'][data-dir='rtl']) .oc-living-inner {
        animation-name: oc-ink-reveal-rtl;
      }
      :host([data-reveal='rise']) .oc-living-inner {
        animation: oc-living-rise 480ms cubic-bezier(0.22, 1, 0.36, 1) var(--oc-ink-delay, 0ms)
          forwards;
      }
    }
    @keyframes oc-ink-reveal-rtl {
      0% {
        clip-path: inset(0 0 0 100%);
        opacity: 0.2;
      }
      100% {
        clip-path: inset(0 0 0 0);
        opacity: 1;
      }
    }
    @keyframes oc-ink-reveal-ltr {
      0% {
        clip-path: inset(0 100% 0 0);
        opacity: 0.2;
      }
      100% {
        clip-path: inset(0 0 0 0);
        opacity: 1;
      }
    }
    @keyframes oc-living-rise {
      0% {
        opacity: 0;
        transform: translateY(10px);
      }
      100% {
        opacity: 1;
        transform: translateY(0);
      }
    }
  `,
})
export class LivingText {
  protected readonly motion = inject(MotionPreferencesService);
  readonly text = input.required<string>();
  readonly variant = input<'editorial' | 'handwritten' | 'cinematic' | 'caption'>('editorial');
  readonly reveal = input<'ink' | 'rise' | 'none'>('ink');
  readonly delayMs = input(0);
  readonly tag = input<'p' | 'span' | 'blockquote'>('p');
}
