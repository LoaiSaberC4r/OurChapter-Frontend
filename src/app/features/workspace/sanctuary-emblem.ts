import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type SanctuaryEmblemKind = 'hearth' | 'aperture' | 'astrolabe' | 'echo' | 'folio' | 'tome';

/**
 * Bespoke animated OurChapter SVG identity emblems for every Home Sanctuary block.
 * Pure GPU-composited vector motion, continuously breathing at rest, reactive on hover
 * and scroll-awaken, and completely still under prefers-reduced-motion: reduce.
 */
@Component({
  selector: 'oc-sanctuary-emblem',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'emblem-badge',
    '[attr.data-kind]': 'kind()',
    'aria-hidden': 'true',
  },
  template: `
    <span class="emblem-glow"></span>
    @switch (kind()) {
      @case ('hearth') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <path
            class="book-wing-l"
            d="M20 27 Q13 22 6 23 V12 Q13 11 20 16 Z"
            fill="rgba(165,180,252,0.22)"
            stroke="#c7d2fe"
            stroke-width="1.6"
            stroke-linejoin="round"
          />
          <path
            class="book-wing-r"
            d="M20 27 Q27 22 34 23 V12 Q27 11 20 16 Z"
            fill="rgba(196,181,253,0.22)"
            stroke="#e0e7ff"
            stroke-width="1.6"
            stroke-linejoin="round"
          />
          <path
            class="heart-spark"
            d="M20 13.5 C18 10.5 14.2 11.4 15.2 14.2 C16.1 16.7 20 19.2 20 19.2 C20 19.2 23.9 16.7 24.8 14.2 C25.8 11.4 22 10.5 20 13.5 Z"
            fill="#fde68a"
          />
          <circle class="spark-dot" cx="20" cy="6.5" r="1.8" fill="#fef3c7" />
        </svg>
      }
      @case ('aperture') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <circle
            class="ring-spin"
            cx="20"
            cy="20"
            r="14.5"
            fill="none"
            stroke="rgba(199,210,254,0.5)"
            stroke-width="1.4"
            stroke-dasharray="6 4"
          />
          <g class="iris-blades" stroke="#c4b5fd" stroke-width="1.5" stroke-linecap="round">
            <line x1="20" y1="7" x2="25.5" y2="16" />
            <line x1="31.2" y1="13.5" x2="25.5" y2="23" />
            <line x1="31.2" y1="26.5" x2="20" y2="26.5" />
            <line x1="20" y1="33" x2="14.5" y2="24" />
            <line x1="8.8" y1="26.5" x2="14.5" y2="17" />
            <line x1="8.8" y1="13.5" x2="20" y2="13.5" />
          </g>
          <path
            class="focal-star"
            d="M20 15.2 L21.4 18.6 L24.8 20 L21.4 21.4 L20 24.8 L18.6 21.4 L15.2 20 L18.6 18.6 Z"
            fill="#fde68a"
          />
        </svg>
      }
      @case ('astrolabe') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <ellipse
            class="orbit-a"
            cx="20"
            cy="20"
            rx="15"
            ry="7.5"
            transform="rotate(-24 20 20)"
            fill="none"
            stroke="rgba(196,181,253,0.75)"
            stroke-width="1.4"
          />
          <ellipse
            class="orbit-b"
            cx="20"
            cy="20"
            rx="15"
            ry="7.5"
            transform="rotate(28 20 20)"
            fill="none"
            stroke="rgba(253,230,138,0.62)"
            stroke-width="1.3"
            stroke-dasharray="4 3"
          />
          <path
            class="north-star"
            d="M20 11.5 L22 18 L28.5 20 L22 22 L20 28.5 L18 22 L11.5 20 L18 18 Z"
            fill="#fde68a"
          />
          <circle class="planet-dot" cx="31.5" cy="14" r="2.2" fill="#6ee7b7" />
        </svg>
      }
      @case ('echo') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <circle
            class="echo-wave-1"
            cx="20"
            cy="20"
            r="14"
            fill="none"
            stroke="rgba(253,230,138,0.34)"
            stroke-width="1.3"
          />
          <circle
            class="echo-wave-2"
            cx="20"
            cy="20"
            r="9.5"
            fill="none"
            stroke="rgba(196,181,253,0.58)"
            stroke-width="1.4"
          />
          <path
            class="lantern-flame"
            d="M20 11 C23 15 25 17.5 25 21 C25 24 22.8 26.2 20 26.2 C17.2 26.2 15 24 15 21 C15 17.5 17 15 20 11 Z"
            fill="#fde68a"
          />
          <line
            x1="15"
            y1="29.5"
            x2="25"
            y2="29.5"
            stroke="#c7d2fe"
            stroke-width="1.8"
            stroke-linecap="round"
          />
        </svg>
      }
      @case ('folio') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <rect
            class="sheet-back"
            x="9"
            y="9"
            width="20"
            height="22"
            rx="3.5"
            fill="rgba(165,180,252,0.18)"
            stroke="#a5b4fc"
            stroke-width="1.4"
          />
          <path
            class="folder-front"
            d="M7 15.5 H16 L18.5 13 H31.5 A2.5 2.5 0 0 1 34 15.5 V29 A2.5 2.5 0 0 1 31.5 31.5 H9.5 A2.5 2.5 0 0 1 7 29 Z"
            fill="rgba(124,58,237,0.34)"
            stroke="#e0e7ff"
            stroke-width="1.5"
            stroke-linejoin="round"
          />
          <path class="ribbon-sway" d="M24 13 V25 L26.5 22.8 L29 25 V13 Z" fill="#fde68a" />
        </svg>
      }
      @case ('tome') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <path
            d="M7 29 Q13.5 25.5 20 29 Q26.5 25.5 33 29 V14 Q26.5 10.5 20 14 Q13.5 10.5 7 14 Z"
            fill="rgba(67,56,202,0.34)"
            stroke="#e0e7ff"
            stroke-width="1.5"
            stroke-linejoin="round"
          />
          <line x1="20" y1="14" x2="20" y2="29" stroke="#c7d2fe" stroke-width="1.4" />
          <path
            class="tome-page-flip"
            d="M20 14 Q25 10 30 12.5 V25.5 Q25 23.5 20 27 Z"
            fill="rgba(253,230,138,0.22)"
            stroke="#fde68a"
            stroke-width="1.2"
            stroke-linejoin="round"
          />
          <path
            class="tome-star"
            d="M20 5.5 L21.1 8.4 L24 9.5 L21.1 10.6 L20 13.5 L18.9 10.6 L16 9.5 L18.9 8.4 Z"
            fill="#fde68a"
          />
        </svg>
      }
    }
  `,
  styles: `
    :host {
      position: relative;
      display: grid;
      place-items: center;
      inline-size: 2.95rem;
      block-size: 2.95rem;
      border-radius: 0.95rem;
      background: linear-gradient(145deg, rgba(67, 56, 202, 0.34), rgba(124, 58, 237, 0.2));
      border: 1px solid rgba(253, 230, 138, 0.34);
      box-shadow:
        0 12px 24px -14px rgba(124, 58, 237, 0.78),
        inset 0 1px 0 rgba(255, 255, 255, 0.16);
      flex-shrink: 0;
      transform: translate3d(0, calc(var(--oc-scroll-shift, 0) * -6px), 0);
      transition:
        transform 280ms cubic-bezier(0.22, 1, 0.36, 1),
        border-color 220ms ease,
        box-shadow 220ms ease;
    }
    :host(:hover) {
      border-color: rgba(253, 230, 138, 0.75);
      box-shadow: 0 14px 30px -10px rgba(253, 230, 138, 0.42);
    }
    .emblem-glow {
      position: absolute;
      inset: -4px;
      border-radius: 1.15rem;
      background: radial-gradient(circle, rgba(253, 230, 138, 0.22), transparent 68%);
      pointer-events: none;
    }
    .emblem-svg {
      position: relative;
      z-index: 1;
      inline-size: 2.25rem;
      block-size: 2.25rem;
      overflow: visible;
    }
    @media (prefers-reduced-motion: no-preference) {
      .heart-spark,
      .focal-star,
      .north-star,
      .tome-star {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-emblem-pulse 3.4s ease-in-out infinite;
      }
      .ring-spin {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-emblem-spin 18s linear infinite;
      }
      .iris-blades {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-emblem-spin-rev 24s linear infinite;
      }
      .orbit-a {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-emblem-tilt 6s ease-in-out infinite;
      }
      .orbit-b {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-emblem-tilt 7.5s ease-in-out infinite reverse;
      }
      .planet-dot,
      .spark-dot {
        animation: oc-emblem-twinkle 2.6s ease-in-out infinite;
      }
      .echo-wave-1 {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-echo-ripple 3.2s ease-out infinite;
      }
      .lantern-flame {
        transform-box: fill-box;
        transform-origin: 50% 80%;
        animation: oc-flame-sway 2.8s ease-in-out infinite;
      }
      .sheet-back {
        transform-box: fill-box;
        transform-origin: 50% 90%;
        animation: oc-sheet-peek 4.4s ease-in-out infinite;
      }
      .ribbon-sway {
        transform-box: fill-box;
        transform-origin: 50% 0%;
        animation: oc-ribbon-sway 3.6s ease-in-out infinite;
      }
      .tome-page-flip {
        transform-box: fill-box;
        transform-origin: 0% 50%;
        animation: oc-page-breathe 4.2s ease-in-out infinite;
      }
    }
    @keyframes oc-emblem-pulse {
      0%,
      100% {
        transform: scale(0.94);
      }
      50% {
        transform: scale(1.12);
      }
    }
    @keyframes oc-emblem-spin {
      to {
        transform: rotate(360deg);
      }
    }
    @keyframes oc-emblem-spin-rev {
      to {
        transform: rotate(-360deg);
      }
    }
    @keyframes oc-emblem-tilt {
      0%,
      100% {
        transform: rotate(-6deg);
      }
      50% {
        transform: rotate(6deg);
      }
    }
    @keyframes oc-emblem-twinkle {
      0%,
      100% {
        opacity: 0.45;
      }
      50% {
        opacity: 1;
      }
    }
    @keyframes oc-echo-ripple {
      0% {
        transform: scale(0.75);
        opacity: 0.78;
      }
      100% {
        transform: scale(1.18);
        opacity: 0;
      }
    }
    @keyframes oc-flame-sway {
      0%,
      100% {
        transform: rotate(-4deg) scaleY(0.96);
      }
      50% {
        transform: rotate(4deg) scaleY(1.06);
      }
    }
    @keyframes oc-sheet-peek {
      0%,
      100% {
        transform: translateY(0) rotate(0deg);
      }
      50% {
        transform: translateY(-2.5px) rotate(-3deg);
      }
    }
    @keyframes oc-ribbon-sway {
      0%,
      100% {
        transform: rotate(-4deg);
      }
      50% {
        transform: rotate(4deg);
      }
    }
    @keyframes oc-page-breathe {
      0%,
      100% {
        transform: scaleX(1);
      }
      50% {
        transform: scaleX(0.84);
      }
    }
  `,
})
export class SanctuaryEmblem {
  readonly kind = input.required<SanctuaryEmblemKind>();
}
