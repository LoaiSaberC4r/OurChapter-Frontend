import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type LibraryEmblemKind = 'library' | 'chronicle' | 'draft' | 'shelf';

/**
 * Bespoke animated OurChapter SVG identity emblems for Our Library (S15 /app/books).
 * Distinct bookbinding & candlelight library symbolism reacting to scroll-shift,
 * hover, and active state while honoring prefers-reduced-motion: reduce.
 */
@Component({
  selector: 'oc-library-emblem',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'library-emblem',
    '[attr.data-kind]': 'kind()',
    '[class.is-active]': 'active()',
    'aria-hidden': 'true',
  },
  template: `
    <span class="emblem-halo"></span>
    @switch (kind()) {
      @case ('library') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <g class="book-open">
            <path
              d="M20 14 C15.8 11 10.2 11 6.5 13 V30 C10.2 28 15.8 28 20 31 Z"
              fill="rgba(124,58,237,0.34)"
              stroke="#c4b5fd"
              stroke-width="1.45"
              stroke-linejoin="round"
            />
            <path
              d="M20 14 C24.2 11 29.8 11 33.5 13 V30 C29.8 28 24.2 28 20 31 Z"
              fill="rgba(253,230,138,0.18)"
              stroke="#fde68a"
              stroke-width="1.45"
              stroke-linejoin="round"
            />
            <path
              d="M10.5 18 H16.5 M10.5 22 H16"
              stroke="#e0e7ff"
              stroke-width="1.15"
              stroke-linecap="round"
            />
            <path
              d="M23.5 18 H29.5 M23.5 22 H28.5"
              stroke="#fde68a"
              stroke-width="1.15"
              stroke-linecap="round"
            />
          </g>
          <path
            class="page-spark s1"
            d="M20 4.5 L21 7.2 L23.7 8.2 L21 9.2 L20 11.9 L19 9.2 L16.3 8.2 L19 7.2 Z"
            fill="#fde68a"
          />
          <circle class="page-spark s2" cx="27.5" cy="7.5" r="1.5" fill="#6ee7b7" />
        </svg>
      }
      @case ('chronicle') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <circle
            class="orbit-ring"
            cx="20"
            cy="20"
            r="14.5"
            fill="none"
            stroke="rgba(253,230,138,0.52)"
            stroke-width="1.35"
            stroke-dasharray="4.5 3"
          />
          <rect
            x="12"
            y="10.5"
            width="16"
            height="19"
            rx="2.6"
            fill="rgba(22,16,52,0.9)"
            stroke="#fde68a"
            stroke-width="1.5"
          />
          <line x1="15.2" y1="11" x2="15.2" y2="29" stroke="#a5b4fc" stroke-width="1.3" />
          <path class="ribbon-sway" d="M22.5 29.5 V35 L24.5 33.2 L26.5 35 V29.5" fill="#fde68a" />
          <path
            class="page-spark s1"
            d="M21.5 16.5 L22.4 19 L25 19.9 L22.4 20.8 L21.5 23.3 L20.6 20.8 L18 19.9 L20.6 19 Z"
            fill="#fde68a"
          />
        </svg>
      }
      @case ('draft') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <rect
            x="9"
            y="11"
            width="18"
            height="21"
            rx="3"
            fill="rgba(124,58,237,0.28)"
            stroke="#c4b5fd"
            stroke-width="1.4"
          />
          <line
            x1="13"
            y1="17"
            x2="22"
            y2="17"
            stroke="#e0e7ff"
            stroke-width="1.3"
            stroke-linecap="round"
          />
          <line
            x1="13"
            y1="22"
            x2="20"
            y2="22"
            stroke="#a5b4fc"
            stroke-width="1.3"
            stroke-linecap="round"
          />
          <g class="nib-write">
            <path
              d="M32 9 L34 11 L23.5 25 L19.5 26.5 L21 22.5 Z"
              fill="rgba(253,230,138,0.24)"
              stroke="#fde68a"
              stroke-width="1.5"
              stroke-linejoin="round"
            />
          </g>
        </svg>
      }
      @case ('shelf') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <g class="vol-a">
            <rect
              x="7.5"
              y="10"
              width="7"
              height="20"
              rx="2"
              fill="rgba(99,102,241,0.36)"
              stroke="#a5b4fc"
              stroke-width="1.4"
            />
            <line x1="9.5" y1="14.5" x2="12.5" y2="14.5" stroke="#fde68a" stroke-width="1.2" />
          </g>
          <g class="vol-b">
            <rect
              x="16.5"
              y="7.5"
              width="7.5"
              height="22.5"
              rx="2"
              fill="rgba(124,58,237,0.42)"
              stroke="#fde68a"
              stroke-width="1.5"
            />
            <circle cx="20.25" cy="14" r="1.5" fill="#fde68a" />
          </g>
          <g class="vol-c">
            <rect
              x="26"
              y="11.5"
              width="6.8"
              height="18.5"
              rx="2"
              fill="rgba(16,185,129,0.25)"
              stroke="#6ee7b7"
              stroke-width="1.4"
            />
          </g>
          <line
            x1="5.5"
            y1="31.5"
            x2="34.5"
            y2="31.5"
            stroke="#fde68a"
            stroke-width="1.8"
            stroke-linecap="round"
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
      inline-size: 3rem;
      block-size: 3rem;
      border-radius: 1rem;
      background: linear-gradient(145deg, rgba(124, 58, 237, 0.34), rgba(22, 16, 52, 0.92));
      border: 1px solid rgba(253, 230, 138, 0.38);
      box-shadow:
        0 14px 26px -14px rgba(124, 58, 237, 0.8),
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
      background: radial-gradient(circle, rgba(253, 230, 138, 0.24), transparent 68%);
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
      .book-open {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-lib-float 4.6s ease-in-out infinite;
      }
      .page-spark {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-lib-spark 3.2s ease-in-out infinite;
      }
      .page-spark.s2 {
        animation-delay: 1.1s;
      }
      .orbit-ring {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-lib-spin 24s linear infinite;
      }
      .ribbon-sway {
        transform-box: fill-box;
        transform-origin: top center;
        animation: oc-lib-sway 3.8s ease-in-out infinite;
      }
      .nib-write {
        transform-box: fill-box;
        transform-origin: 20% 85%;
        animation: oc-lib-nib 3.6s ease-in-out infinite;
      }
      .vol-a,
      .vol-b,
      .vol-c {
        transform-box: fill-box;
        transform-origin: bottom center;
        animation: oc-lib-vol 4.4s ease-in-out infinite;
      }
      .vol-b {
        animation-delay: 0.6s;
      }
      .vol-c {
        animation-delay: 1.2s;
      }
    }
    @keyframes oc-lib-float {
      0%,
      100% {
        transform: translateY(0);
      }
      50% {
        transform: translateY(-2.4px);
      }
    }
    @keyframes oc-lib-spark {
      0%,
      100% {
        transform: scale(0.86) rotate(0deg);
        opacity: 0.72;
      }
      50% {
        transform: scale(1.22) rotate(18deg);
        opacity: 1;
      }
    }
    @keyframes oc-lib-spin {
      to {
        transform: rotate(360deg);
      }
    }
    @keyframes oc-lib-sway {
      0%,
      100% {
        transform: rotate(-4deg);
      }
      50% {
        transform: rotate(5deg);
      }
    }
    @keyframes oc-lib-nib {
      0%,
      100% {
        transform: rotate(-4deg) translate(0, 0);
      }
      50% {
        transform: rotate(6deg) translate(1.5px, -1.5px);
      }
    }
    @keyframes oc-lib-vol {
      0%,
      100% {
        transform: translateY(0);
      }
      50% {
        transform: translateY(-2.2px);
      }
    }
  `,
})
export class LibraryEmblem {
  readonly kind = input.required<LibraryEmblemKind>();
  readonly active = input(false);
}
