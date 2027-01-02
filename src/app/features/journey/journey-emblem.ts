import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type JourneyEmblemKind = 'observatory' | 'milestones' | 'compass' | 'atlas' | 'chronicle';

/**
 * Bespoke animated OurChapter SVG identity emblems for Our Journey (S23 /app/journey).
 * Celestial astrolabe, star-arc milestones, floating compass, and glowing atlas beacon
 * reacting smoothly to scroll-shift while honoring prefers-reduced-motion: reduce.
 */
@Component({
  selector: 'oc-journey-emblem',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'journey-emblem',
    '[attr.data-kind]': 'kind()',
    '[class.is-active]': 'active()',
    'aria-hidden': 'true',
  },
  template: `
    <span class="emblem-halo"></span>
    @switch (kind()) {
      @case ('observatory') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <circle
            class="astro-outer"
            cx="20"
            cy="20"
            r="14.5"
            fill="none"
            stroke="rgba(199,210,254,0.62)"
            stroke-width="1.35"
            stroke-dasharray="5 3"
          />
          <ellipse
            class="astro-inner"
            cx="20"
            cy="20"
            rx="11"
            ry="6.5"
            fill="none"
            stroke="#fde68a"
            stroke-width="1.3"
            transform="rotate(-28 20 20)"
          />
          <path
            class="star-pulse"
            d="M20 12.5 L21.4 17.6 L26.5 19 L21.4 20.4 L20 25.5 L18.6 20.4 L13.5 19 L18.6 17.6 Z"
            fill="#fde68a"
          />
          <circle class="orb-dot" cx="30" cy="12" r="2.1" fill="#6ee7b7" />
        </svg>
      }
      @case ('milestones') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <path
            class="arc-trace"
            d="M7 29 Q14 14 22 18 T34 10"
            fill="none"
            stroke="#c4b5fd"
            stroke-width="1.7"
            stroke-linecap="round"
            stroke-dasharray="4 2.5"
          />
          <circle class="node-a" cx="8.5" cy="27.5" r="2.8" fill="#a5b4fc" />
          <circle
            class="node-b"
            cx="20.5"
            cy="17.8"
            r="3.5"
            fill="#7c3aed"
            stroke="#fde68a"
            stroke-width="1.4"
          />
          <circle class="node-c" cx="33" cy="10.8" r="3" fill="#fde68a" />
        </svg>
      }
      @case ('compass') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <circle
            class="astro-outer"
            cx="20"
            cy="20"
            r="14"
            fill="rgba(124,58,237,0.22)"
            stroke="#a5b4fc"
            stroke-width="1.4"
          />
          <circle
            cx="20"
            cy="20"
            r="9.5"
            fill="none"
            stroke="rgba(253,230,138,0.42)"
            stroke-width="1.1"
          />
          <g class="needle-swing">
            <polygon points="20,7.5 23.2,20 20,18 16.8,20" fill="#fde68a" />
            <polygon points="20,32.5 23.2,20 20,22 16.8,20" fill="#c4b5fd" />
          </g>
          <circle cx="20" cy="20" r="2" fill="#ffffff" />
        </svg>
      }
      @case ('atlas') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <circle
            cx="20"
            cy="20"
            r="13.5"
            fill="rgba(30,24,72,0.85)"
            stroke="#a5b4fc"
            stroke-width="1.4"
          />
          <ellipse
            cx="20"
            cy="20"
            rx="6.8"
            ry="13.5"
            fill="none"
            stroke="rgba(199,210,254,0.45)"
            stroke-width="1.1"
          />
          <path
            d="M7 20 H33 M9.5 13.5 H30.5 M9.5 26.5 H30.5"
            stroke="rgba(199,210,254,0.38)"
            stroke-width="1"
          />
          <circle
            class="beacon-ring"
            cx="23.5"
            cy="16.5"
            r="5.5"
            fill="none"
            stroke="#fde68a"
            stroke-width="1.3"
          />
          <circle cx="23.5" cy="16.5" r="2.6" fill="#fde68a" />
        </svg>
      }
      @case ('chronicle') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <g class="echo-back">
            <rect
              x="7.5"
              y="10"
              width="17"
              height="19"
              rx="3"
              fill="rgba(124,58,237,0.3)"
              stroke="#c4b5fd"
              stroke-width="1.35"
            />
          </g>
          <g class="echo-front">
            <rect
              x="15"
              y="12"
              width="17.5"
              height="19.5"
              rx="3"
              fill="rgba(22,16,52,0.92)"
              stroke="#fde68a"
              stroke-width="1.5"
            />
            <circle cx="23.8" cy="19" r="3" fill="rgba(253,230,138,0.85)" />
            <path
              d="M18.5 28 L23 23.5 L26 26.2 L29 23.2 L30.5 28 Z"
              fill="rgba(165,180,252,0.65)"
            />
          </g>
        </svg>
      }
    }
  `,
  styles: `
    :host {
      position: relative;
      display: grid;
      place-items: center;
      inline-size: 3rem;
      block-size: 3rem;
      border-radius: 1rem;
      background: linear-gradient(145deg, rgba(67, 56, 202, 0.42), rgba(18, 13, 46, 0.94));
      border: 1px solid rgba(253, 230, 138, 0.38);
      box-shadow:
        0 14px 26px -14px rgba(67, 56, 202, 0.85),
        inset 0 1px 0 rgba(255, 255, 255, 0.16);
      flex-shrink: 0;
      transform: translate3d(0, calc(var(--oc-scroll-shift, 0) * -6px), 0);
      transition:
        transform 280ms cubic-bezier(0.22, 1, 0.36, 1),
        border-color 220ms ease,
        box-shadow 220ms ease;
    }
    :host(.is-active),
    :host(:hover) {
      border-color: #fde68a;
      box-shadow: 0 16px 32px -10px rgba(253, 230, 138, 0.45);
    }
    .emblem-halo {
      position: absolute;
      inset: -4px;
      border-radius: 1.2rem;
      background: radial-gradient(circle, rgba(165, 180, 252, 0.25), transparent 68%);
      pointer-events: none;
    }
    .emblem-svg {
      position: relative;
      z-index: 1;
      inline-size: 2.3rem;
      block-size: 2.3rem;
      overflow: visible;
    }
    @media (prefers-reduced-motion: no-preference) {
      .astro-outer {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-jrn-spin 28s linear infinite;
      }
      .star-pulse,
      .node-a,
      .node-b,
      .node-c {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-jrn-pulse 3.2s ease-in-out infinite;
      }
      .node-b {
        animation-delay: 0.65s;
      }
      .node-c {
        animation-delay: 1.3s;
      }
      .needle-swing {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-jrn-needle 5.2s ease-in-out infinite;
      }
      .beacon-ring {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-jrn-beacon 2.6s ease-out infinite;
      }
      .echo-back {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-jrn-tilt-a 5.4s ease-in-out infinite;
      }
      .echo-front {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-jrn-tilt-b 5.4s ease-in-out infinite;
      }
    }
    @keyframes oc-jrn-spin {
      to {
        transform: rotate(360deg);
      }
    }
    @keyframes oc-jrn-pulse {
      0%,
      100% {
        transform: scale(0.9);
        opacity: 0.8;
      }
      50% {
        transform: scale(1.18);
        opacity: 1;
      }
    }
    @keyframes oc-jrn-needle {
      0%,
      100% {
        transform: rotate(-18deg);
      }
      50% {
        transform: rotate(22deg);
      }
    }
    @keyframes oc-jrn-beacon {
      0% {
        transform: scale(0.6);
        opacity: 0.95;
      }
      100% {
        transform: scale(1.65);
        opacity: 0;
      }
    }
    @keyframes oc-jrn-tilt-a {
      0%,
      100% {
        transform: rotate(-5deg);
      }
      50% {
        transform: rotate(-9deg) translateY(-1.5px);
      }
    }
    @keyframes oc-jrn-tilt-b {
      0%,
      100% {
        transform: rotate(2deg);
      }
      50% {
        transform: rotate(-1deg) translateY(-2px);
      }
    }
  `,
})
export class JourneyEmblem {
  readonly kind = input.required<JourneyEmblemKind>();
  readonly active = input(false);
}
