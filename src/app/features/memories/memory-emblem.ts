import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type MemoryEmblemKind = 'gallery' | 'lens' | 'timeline' | 'book' | 'tags' | 'recovery';

/**
 * Bespoke animated OurChapter SVG identity emblems for the Living Memory Gallery (S10).
 * Every section carries a distinct symbolic emblem reacting smoothly to scroll-shift,
 * hover, and active state while honoring prefers-reduced-motion: reduce.
 */
@Component({
  selector: 'oc-memory-emblem',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'memory-emblem',
    '[attr.data-kind]': 'kind()',
    '[class.is-active]': 'active()',
    'aria-hidden': 'true',
  },
  template: `
    <span class="emblem-halo"></span>
    @switch (kind()) {
      @case ('gallery') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <g class="frame-back">
            <rect
              x="7"
              y="10"
              width="19"
              height="16"
              rx="3.5"
              fill="rgba(124,58,237,0.28)"
              stroke="#a5b4fc"
              stroke-width="1.35"
            />
          </g>
          <g class="frame-front">
            <rect
              x="13"
              y="14"
              width="20"
              height="17"
              rx="3.5"
              fill="rgba(22,16,52,0.9)"
              stroke="#fde68a"
              stroke-width="1.5"
            />
            <path
              d="M15.5 27.5 L20.5 22 L24.5 25.5 L27.5 22.5 L31 27.5 Z"
              fill="rgba(165,180,252,0.55)"
            />
            <circle cx="27.5" cy="18.5" r="2" fill="#fde68a" />
          </g>
          <path
            class="star-spark"
            d="M32 6 L33 8.8 L35.8 9.8 L33 10.8 L32 13.6 L31 10.8 L28.2 9.8 L31 8.8 Z"
            fill="#fde68a"
          />
        </svg>
      }
      @case ('lens') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <circle
            class="lens-ring"
            cx="18"
            cy="18"
            r="10.5"
            fill="rgba(124,58,237,0.22)"
            stroke="#c4b5fd"
            stroke-width="1.4"
            stroke-dasharray="4 3"
          />
          <circle cx="18" cy="18" r="7.2" fill="none" stroke="#fde68a" stroke-width="1.5" />
          <line
            x1="25.5"
            y1="25.5"
            x2="33"
            y2="33"
            stroke="#fde68a"
            stroke-width="2.4"
            stroke-linecap="round"
          />
          <path
            class="star-spark"
            d="M18 13.5 L19 16.5 L22 17.5 L19 18.5 L18 21.5 L17 18.5 L14 17.5 L17 16.5 Z"
            fill="#ffffff"
          />
        </svg>
      }
      @case ('timeline') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <line
            x1="20"
            y1="6"
            x2="20"
            y2="34"
            stroke="rgba(199,210,254,0.6)"
            stroke-width="1.6"
            stroke-linecap="round"
            stroke-dasharray="3 2.5"
          />
          <circle class="node-a" cx="20" cy="11" r="3.4" fill="#fde68a" />
          <circle
            class="node-b"
            cx="20"
            cy="20"
            r="4.2"
            fill="#7c3aed"
            stroke="#fde68a"
            stroke-width="1.5"
          />
          <circle class="node-c" cx="20" cy="29.5" r="3.1" fill="#6ee7b7" />
          <path d="M24 20 H32" stroke="#fde68a" stroke-width="1.4" stroke-linecap="round" />
          <path d="M8 11 H16" stroke="#c4b5fd" stroke-width="1.4" stroke-linecap="round" />
        </svg>
      }
      @case ('book') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <g class="book-wings">
            <path
              d="M20 12 C16 9.5 10.5 9.5 7 11.5 V29 C10.5 27 16 27 20 29.5 Z"
              fill="rgba(124,58,237,0.3)"
              stroke="#c4b5fd"
              stroke-width="1.4"
              stroke-linejoin="round"
            />
            <path
              d="M20 12 C24 9.5 29.5 9.5 33 11.5 V29 C29.5 27 24 27 20 29.5 Z"
              fill="rgba(253,230,138,0.18)"
              stroke="#fde68a"
              stroke-width="1.4"
              stroke-linejoin="round"
            />
          </g>
          <path
            class="star-spark"
            d="M20 4.5 L21 7.2 L23.7 8.2 L21 9.2 L20 11.9 L19 9.2 L16.3 8.2 L19 7.2 Z"
            fill="#fde68a"
          />
        </svg>
      }
      @case ('tags') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <g class="tag-back">
            <path
              d="M11 10 H21 L31 20 L21 30 L11 20 Z"
              fill="rgba(124,58,237,0.3)"
              stroke="#c4b5fd"
              stroke-width="1.4"
              stroke-linejoin="round"
            />
          </g>
          <g class="tag-front">
            <path
              d="M9 13 H19 L28.5 22.5 L19 32 L9 22.5 Z"
              fill="rgba(22,16,52,0.88)"
              stroke="#fde68a"
              stroke-width="1.5"
              stroke-linejoin="round"
            />
            <circle cx="15" cy="18.5" r="2.2" fill="#fde68a" />
          </g>
        </svg>
      }
      @case ('recovery') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <circle
            class="lens-ring"
            cx="20"
            cy="20"
            r="13.5"
            fill="none"
            stroke="rgba(110,231,183,0.52)"
            stroke-width="1.4"
            stroke-dasharray="5 3"
          />
          <path
            d="M13 13 C17 9.5 23.5 9.5 27.5 13.5 C31 17 30.5 23.5 26.5 27 C22.5 30.5 16 30 12.5 26"
            fill="none"
            stroke="#fde68a"
            stroke-width="1.7"
            stroke-linecap="round"
          />
          <polyline
            points="12,8.5 13,13.5 18,13"
            fill="none"
            stroke="#fde68a"
            stroke-width="1.7"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <circle class="node-b" cx="20" cy="20" r="3.2" fill="#6ee7b7" />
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
      .frame-back {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-mem-tilt-back 5.6s ease-in-out infinite;
      }
      .frame-front {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-mem-tilt-front 5.6s ease-in-out infinite;
      }
      .star-spark {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-mem-spark 3.2s ease-in-out infinite;
      }
      .lens-ring {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-mem-spin 20s linear infinite;
      }
      .node-a,
      .node-b,
      .node-c {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-mem-pulse 3s ease-in-out infinite;
      }
      .node-b {
        animation-delay: 0.6s;
      }
      .node-c {
        animation-delay: 1.2s;
      }
      .book-wings {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-mem-float 4.2s ease-in-out infinite;
      }
      .tag-back {
        transform-box: fill-box;
        transform-origin: 25% 25%;
        animation: oc-mem-sway 4.8s ease-in-out infinite;
      }
      .tag-front {
        transform-box: fill-box;
        transform-origin: 25% 25%;
        animation: oc-mem-sway 4.8s ease-in-out 1.4s infinite;
      }
    }
    @keyframes oc-mem-tilt-back {
      0%,
      100% {
        transform: rotate(-5deg) translateY(0);
      }
      50% {
        transform: rotate(-9deg) translateY(-1.5px);
      }
    }
    @keyframes oc-mem-tilt-front {
      0%,
      100% {
        transform: rotate(2deg) translateY(0);
      }
      50% {
        transform: rotate(-1deg) translateY(-2px);
      }
    }
    @keyframes oc-mem-spark {
      0%,
      100% {
        transform: scale(0.88) rotate(0deg);
        opacity: 0.78;
      }
      50% {
        transform: scale(1.2) rotate(18deg);
        opacity: 1;
      }
    }
    @keyframes oc-mem-spin {
      to {
        transform: rotate(360deg);
      }
    }
    @keyframes oc-mem-pulse {
      0%,
      100% {
        transform: scale(0.92);
      }
      50% {
        transform: scale(1.18);
      }
    }
    @keyframes oc-mem-float {
      0%,
      100% {
        transform: translateY(0);
      }
      50% {
        transform: translateY(-2.2px);
      }
    }
    @keyframes oc-mem-sway {
      0%,
      100% {
        transform: rotate(-3deg);
      }
      50% {
        transform: rotate(4deg);
      }
    }
  `,
})
export class MemoryEmblem {
  readonly kind = input.required<MemoryEmblemKind>();
  readonly active = input(false);
}
