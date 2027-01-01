import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type MemoryCraftEmblemKind =
  | 'desk'
  | 'basics'
  | 'photos'
  | 'categories'
  | 'tags'
  | 'extras'
  | 'links'
  | 'frame'
  | 'story'
  | 'insights';

/**
 * Bespoke animated OurChapter SVG identity emblems for Memory Composer (S11)
 * and Memory Detail Exhibition (S12). Reacts to scroll-shift, hover, and active state
 * while honoring prefers-reduced-motion: reduce.
 */
@Component({
  selector: 'oc-memory-craft-emblem',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'memory-craft-emblem',
    '[attr.data-kind]': 'kind()',
    '[class.is-active]': 'active()',
    'aria-hidden': 'true',
  },
  template: `
    <span class="emblem-halo"></span>
    @switch (kind()) {
      @case ('desk') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <rect
            x="8"
            y="10"
            width="19"
            height="22"
            rx="3.2"
            fill="rgba(22,16,52,0.92)"
            stroke="#c4b5fd"
            stroke-width="1.45"
          />
          <line
            x1="12"
            y1="16"
            x2="22.5"
            y2="16"
            stroke="#fde68a"
            stroke-width="1.35"
            stroke-linecap="round"
          />
          <line
            x1="12"
            y1="21"
            x2="20.5"
            y2="21"
            stroke="#e0e7ff"
            stroke-width="1.25"
            stroke-linecap="round"
          />
          <line
            x1="12"
            y1="26"
            x2="18.5"
            y2="26"
            stroke="#a5b4fc"
            stroke-width="1.25"
            stroke-linecap="round"
          />
          <g class="quill-float">
            <path
              d="M32.5 8 L35 10.5 L24 25 L20 26.5 L21.5 22.5 Z"
              fill="rgba(253,230,138,0.26)"
              stroke="#fde68a"
              stroke-width="1.5"
              stroke-linejoin="round"
            />
          </g>
        </svg>
      }
      @case ('basics') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <rect
            x="8.5"
            y="11"
            width="23"
            height="20.5"
            rx="3.5"
            fill="rgba(124,58,237,0.28)"
            stroke="#a5b4fc"
            stroke-width="1.45"
          />
          <line x1="8.5" y1="17" x2="31.5" y2="17" stroke="#fde68a" stroke-width="1.35" />
          <line
            x1="14.5"
            y1="7.5"
            x2="14.5"
            y2="13"
            stroke="#fde68a"
            stroke-width="1.7"
            stroke-linecap="round"
          />
          <line
            x1="25.5"
            y1="7.5"
            x2="25.5"
            y2="13"
            stroke="#fde68a"
            stroke-width="1.7"
            stroke-linecap="round"
          />
          <path
            class="star-pulse"
            d="M20 20 L21 23 L24 24 L21 25 L20 28 L19 25 L16 24 L19 23 Z"
            fill="#fde68a"
          />
        </svg>
      }
      @case ('photos') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <circle
            class="ring-spin"
            cx="20"
            cy="20"
            r="14"
            fill="none"
            stroke="rgba(253,230,138,0.52)"
            stroke-width="1.35"
            stroke-dasharray="5 3"
          />
          <circle
            cx="20"
            cy="20"
            r="9"
            fill="rgba(22,16,52,0.9)"
            stroke="#c4b5fd"
            stroke-width="1.45"
          />
          <circle class="star-pulse" cx="20" cy="20" r="3.4" fill="#fde68a" />
        </svg>
      }
      @case ('categories') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <path
            class="gentle-float"
            d="M7.5 13.5 C7.5 11.5 9 10 11 10 H17 L20 13.2 H29 C31 13.2 32.5 14.7 32.5 16.7 V27.5 C32.5 29.5 31 31 29 31 H11 C9 31 7.5 29.5 7.5 27.5 Z"
            fill="rgba(124,58,237,0.34)"
            stroke="#fde68a"
            stroke-width="1.45"
            stroke-linejoin="round"
          />
          <circle class="star-pulse" cx="20" cy="22" r="2.6" fill="#6ee7b7" />
        </svg>
      }
      @case ('tags') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <path
            class="gentle-float"
            d="M10 12 H20.5 L31 22.5 L20.5 33 L10 22.5 Z"
            fill="rgba(22,16,52,0.9)"
            stroke="#fde68a"
            stroke-width="1.5"
            stroke-linejoin="round"
          />
          <circle cx="16" cy="18" r="2.3" fill="#fde68a" />
        </svg>
      }
      @case ('extras') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <line
            class="bar-a"
            x1="11"
            y1="16"
            x2="11"
            y2="24"
            stroke="#a5b4fc"
            stroke-width="2.4"
            stroke-linecap="round"
          />
          <line
            class="bar-b"
            x1="17"
            y1="11"
            x2="17"
            y2="29"
            stroke="#fde68a"
            stroke-width="2.4"
            stroke-linecap="round"
          />
          <line
            class="bar-c"
            x1="23"
            y1="14"
            x2="23"
            y2="26"
            stroke="#6ee7b7"
            stroke-width="2.4"
            stroke-linecap="round"
          />
          <line
            class="bar-a"
            x1="29"
            y1="17"
            x2="29"
            y2="23"
            stroke="#c4b5fd"
            stroke-width="2.4"
            stroke-linecap="round"
          />
        </svg>
      }
      @case ('links') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <rect
            class="gentle-float"
            x="8"
            y="16"
            width="13"
            height="8"
            rx="4"
            fill="none"
            stroke="#c4b5fd"
            stroke-width="1.7"
          />
          <rect
            class="gentle-float"
            x="19"
            y="16"
            width="13"
            height="8"
            rx="4"
            fill="none"
            stroke="#fde68a"
            stroke-width="1.7"
          />
        </svg>
      }
      @case ('frame') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <rect
            x="7.5"
            y="9.5"
            width="25"
            height="21"
            rx="3.5"
            fill="rgba(22,16,52,0.92)"
            stroke="#fde68a"
            stroke-width="1.5"
          />
          <path d="M10.5 27 L17 20 L22 24.5 L26 20.5 L30 27 Z" fill="rgba(165,180,252,0.62)" />
          <circle class="star-pulse" cx="25.5" cy="15.5" r="2.4" fill="#fde68a" />
        </svg>
      }
      @case ('story') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <path
            class="gentle-float"
            d="M20 12.5 C16 10 10.5 10 7 12 V29.5 C10.5 27.5 16 27.5 20 30 C24 27.5 29.5 27.5 33 29.5 V12 C29.5 10 24 10 20 12.5 Z"
            fill="rgba(124,58,237,0.3)"
            stroke="#fde68a"
            stroke-width="1.45"
            stroke-linejoin="round"
          />
          <line x1="20" y1="12.5" x2="20" y2="30" stroke="#c4b5fd" stroke-width="1.2" />
        </svg>
      }
      @case ('insights') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <circle
            class="ring-spin"
            cx="20"
            cy="20"
            r="13.5"
            fill="none"
            stroke="rgba(110,231,183,0.52)"
            stroke-width="1.35"
            stroke-dasharray="5 3"
          />
          <path
            class="star-pulse"
            d="M20 11.5 L21.7 17.5 L27.7 19.2 L21.7 20.9 L20 26.9 L18.3 20.9 L12.3 19.2 L18.3 17.5 Z"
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
      inline-size: 2.9rem;
      block-size: 2.9rem;
      border-radius: 0.95rem;
      background: linear-gradient(145deg, rgba(124, 58, 237, 0.34), rgba(22, 16, 52, 0.94));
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
      border-radius: 1.15rem;
      background: radial-gradient(circle, rgba(253, 230, 138, 0.22), transparent 68%);
      pointer-events: none;
    }
    .emblem-svg {
      position: relative;
      z-index: 1;
      inline-size: 2.2rem;
      block-size: 2.2rem;
      overflow: visible;
    }
    @media (prefers-reduced-motion: no-preference) {
      .ring-spin {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-mc-spin 22s linear infinite;
      }
      .star-pulse {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-mc-pulse 3.2s ease-in-out infinite;
      }
      .gentle-float {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-mc-float 4.2s ease-in-out infinite;
      }
      .quill-float {
        transform-box: fill-box;
        transform-origin: 20% 85%;
        animation: oc-mc-quill 3.8s ease-in-out infinite;
      }
      .bar-a,
      .bar-b,
      .bar-c {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-mc-wave 2.4s ease-in-out infinite;
      }
      .bar-b {
        animation-delay: 0.35s;
      }
      .bar-c {
        animation-delay: 0.7s;
      }
    }
    @keyframes oc-mc-spin {
      to {
        transform: rotate(360deg);
      }
    }
    @keyframes oc-mc-pulse {
      0%,
      100% {
        transform: scale(0.88);
        opacity: 0.78;
      }
      50% {
        transform: scale(1.2);
        opacity: 1;
      }
    }
    @keyframes oc-mc-float {
      0%,
      100% {
        transform: translateY(0);
      }
      50% {
        transform: translateY(-2.2px);
      }
    }
    @keyframes oc-mc-quill {
      0%,
      100% {
        transform: rotate(-4deg);
      }
      50% {
        transform: rotate(6deg) translateY(-1.5px);
      }
    }
    @keyframes oc-mc-wave {
      0%,
      100% {
        transform: scaleY(0.75);
      }
      50% {
        transform: scaleY(1.22);
      }
    }
  `,
})
export class MemoryCraftEmblem {
  readonly kind = input.required<MemoryCraftEmblemKind>();
  readonly active = input(false);
}
