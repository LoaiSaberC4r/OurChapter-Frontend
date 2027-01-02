import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type BookWorldEmblemKind =
  'details' | 'activity' | 'wizard' | 'versions' | 'export' | 'scan' | 'studio';

/**
 * Bespoke animated OurChapter SVG identity emblems for the Memory Books ecosystem
 * (Details S15b, Wizard S16, Studio S17, Export S19, QR Scan S21, Versions S26).
 */
@Component({
  selector: 'oc-book-world-emblem',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'book-world-emblem',
    '[attr.data-kind]': 'kind()',
    '[class.is-active]': 'active()',
    'aria-hidden': 'true',
  },
  template: `
    <span class="emblem-halo"></span>
    @switch (kind()) {
      @case ('details') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <rect
            x="10.5"
            y="8.5"
            width="19"
            height="23"
            rx="3"
            fill="rgba(22,16,52,0.92)"
            stroke="#fde68a"
            stroke-width="1.5"
          />
          <line x1="14.5" y1="9" x2="14.5" y2="31" stroke="#a5b4fc" stroke-width="1.4" />
          <path class="ribbon" d="M22.5 31 V36.5 L24.5 34.8 L26.5 36.5 V31" fill="#fde68a" />
          <path
            class="spark"
            d="M22 15 L23 17.8 L25.8 18.8 L23 19.8 L22 22.6 L21 19.8 L18.2 18.8 L21 17.8 Z"
            fill="#fde68a"
          />
        </svg>
      }
      @case ('activity') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <circle
            class="ring"
            cx="20"
            cy="20"
            r="13.5"
            fill="none"
            stroke="rgba(199,210,254,0.52)"
            stroke-width="1.35"
            stroke-dasharray="5 3"
          />
          <path
            d="M20 12.5 V20.5 L25.5 23.5"
            fill="none"
            stroke="#fde68a"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <circle class="spark" cx="20" cy="20.5" r="2.2" fill="#6ee7b7" />
        </svg>
      }
      @case ('wizard') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <path
            class="float"
            d="M20 15 C16 12.2 10.5 12.2 7 14 V30.5 C10.5 28.5 16 28.5 20 31.2 C24 28.5 29.5 28.5 33 30.5 V14 C29.5 12.2 24 12.2 20 15 Z"
            fill="rgba(124,58,237,0.34)"
            stroke="#c4b5fd"
            stroke-width="1.45"
            stroke-linejoin="round"
          />
          <path
            class="spark"
            d="M20 4.5 L21.2 8 L24.7 9.2 L21.2 10.4 L20 13.9 L18.8 10.4 L15.3 9.2 L18.8 8 Z"
            fill="#fde68a"
          />
          <circle class="spark s2" cx="29.5" cy="8.5" r="1.6" fill="#6ee7b7" />
        </svg>
      }
      @case ('versions') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <circle
            class="ring"
            cx="20"
            cy="20"
            r="14"
            fill="none"
            stroke="#a5b4fc"
            stroke-width="1.35"
            stroke-dasharray="6 3.5"
          />
          <circle
            class="ring-rev"
            cx="20"
            cy="20"
            r="9.2"
            fill="none"
            stroke="#fde68a"
            stroke-width="1.45"
            stroke-dasharray="14 6"
          />
          <circle class="spark" cx="20" cy="20" r="3" fill="#6ee7b7" />
        </svg>
      }
      @case ('export') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <rect
            x="10"
            y="8.5"
            width="20"
            height="23"
            rx="3"
            fill="rgba(22,16,52,0.92)"
            stroke="#c4b5fd"
            stroke-width="1.45"
          />
          <line
            x1="14.5"
            y1="14.5"
            x2="25.5"
            y2="14.5"
            stroke="#fde68a"
            stroke-width="1.5"
            stroke-linecap="round"
          />
          <line
            x1="14.5"
            y1="19.5"
            x2="23.5"
            y2="19.5"
            stroke="#e0e7ff"
            stroke-width="1.3"
            stroke-linecap="round"
          />
          <g class="float">
            <path
              d="M20 22.5 V30.5 M16.5 27.5 L20 31 L23.5 27.5"
              fill="none"
              stroke="#6ee7b7"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </g>
        </svg>
      }
      @case ('scan') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <path
            d="M9 15 V10 H14 M26 10 H31 V15 M31 25 V30 H26 M14 30 H9 V25"
            fill="none"
            stroke="#fde68a"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <rect
            x="14"
            y="14"
            width="12"
            height="12"
            rx="2"
            fill="rgba(124,58,237,0.34)"
            stroke="#c4b5fd"
            stroke-width="1.3"
          />
          <line
            class="scan"
            x1="10.5"
            y1="15"
            x2="29.5"
            y2="15"
            stroke="#6ee7b7"
            stroke-width="1.8"
            stroke-linecap="round"
          />
        </svg>
      }
      @case ('studio') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <g class="float">
            <polygon
              points="20,9 32,16 20,23 8,16"
              fill="rgba(124,58,237,0.4)"
              stroke="#fde68a"
              stroke-width="1.45"
              stroke-linejoin="round"
            />
            <polyline
              points="8,21.5 20,28.5 32,21.5"
              fill="none"
              stroke="#c4b5fd"
              stroke-width="1.45"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
            <polyline
              points="8,26.5 20,33.5 32,26.5"
              fill="none"
              stroke="#6ee7b7"
              stroke-width="1.45"
              stroke-linecap="round"
              stroke-linejoin="round"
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
      inline-size: 2.95rem;
      block-size: 2.95rem;
      border-radius: 0.95rem;
      background: linear-gradient(145deg, rgba(124, 58, 237, 0.36), rgba(22, 16, 52, 0.94));
      border: 1px solid rgba(253, 230, 138, 0.4);
      box-shadow:
        0 14px 26px -14px rgba(124, 58, 237, 0.82),
        inset 0 1px 0 rgba(255, 255, 255, 0.16);
      flex-shrink: 0;
      transform: translate3d(0, calc(var(--oc-scroll-shift, 0) * -6px), 0);
      transition:
        transform 280ms cubic-bezier(0.22, 1, 0.36, 1),
        border-color 220ms ease;
    }
    :host(.is-active),
    :host(:hover) {
      border-color: #fde68a;
    }
    .emblem-halo {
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
      .ring {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-bw-spin 22s linear infinite;
      }
      .ring-rev {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-bw-spin 16s linear infinite reverse;
      }
      .spark {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-bw-pulse 3s ease-in-out infinite;
      }
      .spark.s2 {
        animation-delay: 1s;
      }
      .float {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-bw-float 4.2s ease-in-out infinite;
      }
      .ribbon {
        transform-box: fill-box;
        transform-origin: top center;
        animation: oc-bw-sway 3.8s ease-in-out infinite;
      }
      .scan {
        animation: oc-bw-scan 2.8s ease-in-out infinite;
      }
    }
    @keyframes oc-bw-spin {
      to {
        transform: rotate(360deg);
      }
    }
    @keyframes oc-bw-pulse {
      0%,
      100% {
        transform: scale(0.86);
        opacity: 0.78;
      }
      50% {
        transform: scale(1.22);
        opacity: 1;
      }
    }
    @keyframes oc-bw-float {
      0%,
      100% {
        transform: translateY(0);
      }
      50% {
        transform: translateY(-2.4px);
      }
    }
    @keyframes oc-bw-sway {
      0%,
      100% {
        transform: rotate(-4deg);
      }
      50% {
        transform: rotate(5deg);
      }
    }
    @keyframes oc-bw-scan {
      0%,
      100% {
        transform: translateY(0);
        opacity: 0.4;
      }
      50% {
        transform: translateY(10px);
        opacity: 1;
      }
    }
  `,
})
export class BookWorldEmblem {
  readonly kind = input.required<BookWorldEmblemKind>();
  readonly active = input(false);
}
