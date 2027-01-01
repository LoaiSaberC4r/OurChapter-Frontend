import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type CapsulesEmblemKind = 'vault' | 'seal' | 'quill' | 'unveil';

/**
 * Bespoke animated OurChapter SVG identity emblems for Time Capsules (S22 /app/capsules).
 * Starlight hourglass vault, crimson-gold wax seal, letter quill, and unveiled light envelope.
 */
@Component({
  selector: 'oc-capsules-emblem',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'capsules-emblem',
    '[attr.data-kind]': 'kind()',
    '[class.is-active]': 'active()',
    'aria-hidden': 'true',
  },
  template: `
    <span class="emblem-halo"></span>
    @switch (kind()) {
      @case ('vault') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <circle
            class="orbit"
            cx="20"
            cy="20"
            r="15"
            fill="none"
            stroke="rgba(253,230,138,0.42)"
            stroke-width="1.3"
            stroke-dasharray="4 3.5"
          />
          <line
            x1="13"
            y1="9.5"
            x2="27"
            y2="9.5"
            stroke="#fde68a"
            stroke-width="1.8"
            stroke-linecap="round"
          />
          <line
            x1="13"
            y1="30.5"
            x2="27"
            y2="30.5"
            stroke="#fde68a"
            stroke-width="1.8"
            stroke-linecap="round"
          />
          <path
            d="M14.5 10.5 C14.5 16 18 18.5 20 20 C22 18.5 25.5 16 25.5 10.5 Z"
            fill="rgba(253,230,138,0.28)"
            stroke="#c4b5fd"
            stroke-width="1.35"
          />
          <path
            d="M14.5 29.5 C14.5 24 18 21.5 20 20 C22 21.5 25.5 24 25.5 29.5 Z"
            fill="rgba(124,58,237,0.34)"
            stroke="#c4b5fd"
            stroke-width="1.35"
          />
          <circle class="sand-grain" cx="20" cy="22.5" r="1.4" fill="#fde68a" />
        </svg>
      }
      @case ('seal') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <circle
            class="seal-glow"
            cx="20"
            cy="20"
            r="12.5"
            fill="rgba(190,24,93,0.34)"
            stroke="#fda4af"
            stroke-width="1.5"
            stroke-dasharray="3 2"
          />
          <circle
            cx="20"
            cy="20"
            r="8.8"
            fill="rgba(136,19,55,0.85)"
            stroke="#fde68a"
            stroke-width="1.5"
          />
          <path
            class="star-glow"
            d="M20 14.2 L21.2 18.1 L25.1 19.3 L21.2 20.5 L20 24.4 L18.8 20.5 L14.9 19.3 L18.8 18.1 Z"
            fill="#fde68a"
          />
        </svg>
      }
      @case ('quill') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <g class="quill-glide">
            <path
              d="M30 8.5 C22.5 9.5 15.5 16 12 27.5 L17.5 26 C23.5 22.8 28.8 16.8 30 8.5 Z"
              fill="rgba(196,181,253,0.32)"
              stroke="#fde68a"
              stroke-width="1.5"
              stroke-linejoin="round"
            />
            <line
              x1="12"
              y1="27.5"
              x2="26.5"
              y2="12"
              stroke="#ffffff"
              stroke-width="1.2"
              stroke-linecap="round"
            />
          </g>
          <path
            d="M8.5 31.5 Q16 28.5 23 31.5 T33 30.5"
            fill="none"
            stroke="#fde68a"
            stroke-width="1.6"
            stroke-linecap="round"
          />
        </svg>
      }
      @case ('unveil') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <path
            d="M8 17.5 L20 10 L32 17.5 V30.5 H8 Z"
            fill="rgba(22,16,52,0.9)"
            stroke="#6ee7b7"
            stroke-width="1.45"
            stroke-linejoin="round"
          />
          <path
            d="M9 18.5 L20 25.5 L31 18.5"
            fill="none"
            stroke="#fde68a"
            stroke-width="1.45"
            stroke-linejoin="round"
          />
          <g class="rays-rise">
            <line
              x1="20"
              y1="5"
              x2="20"
              y2="11"
              stroke="#fde68a"
              stroke-width="1.7"
              stroke-linecap="round"
            />
            <line
              x1="13.5"
              y1="7"
              x2="16.5"
              y2="12"
              stroke="#6ee7b7"
              stroke-width="1.5"
              stroke-linecap="round"
            />
            <line
              x1="26.5"
              y1="7"
              x2="23.5"
              y2="12"
              stroke="#6ee7b7"
              stroke-width="1.5"
              stroke-linecap="round"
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
      background: linear-gradient(145deg, rgba(136, 19, 55, 0.36), rgba(22, 16, 52, 0.94));
      border: 1px solid rgba(253, 230, 138, 0.42);
      box-shadow:
        0 14px 26px -14px rgba(190, 24, 93, 0.65),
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
      box-shadow: 0 16px 32px -10px rgba(253, 230, 138, 0.48);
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
      .orbit {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-cap-spin 26s linear infinite;
      }
      .sand-grain {
        animation: oc-cap-drop 2.2s ease-in infinite;
      }
      .seal-glow,
      .star-glow {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-cap-breathe 3.4s ease-in-out infinite;
      }
      .quill-glide {
        transform-box: fill-box;
        transform-origin: 20% 85%;
        animation: oc-cap-quill 4s ease-in-out infinite;
      }
      .rays-rise {
        transform-box: fill-box;
        transform-origin: bottom center;
        animation: oc-cap-rays 3s ease-in-out infinite;
      }
    }
    @keyframes oc-cap-spin {
      to {
        transform: rotate(360deg);
      }
    }
    @keyframes oc-cap-drop {
      0% {
        transform: translateY(-2.5px);
        opacity: 0;
      }
      35% {
        opacity: 1;
      }
      100% {
        transform: translateY(5px);
        opacity: 0;
      }
    }
    @keyframes oc-cap-breathe {
      0%,
      100% {
        transform: scale(0.92);
      }
      50% {
        transform: scale(1.1);
      }
    }
    @keyframes oc-cap-quill {
      0%,
      100% {
        transform: rotate(-4deg);
      }
      50% {
        transform: rotate(6deg) translateY(-1.5px);
      }
    }
    @keyframes oc-cap-rays {
      0%,
      100% {
        transform: translateY(0) scaleY(0.88);
        opacity: 0.72;
      }
      50% {
        transform: translateY(-2px) scaleY(1.12);
        opacity: 1;
      }
    }
  `,
})
export class CapsulesEmblem {
  readonly kind = input.required<CapsulesEmblemKind>();
  readonly active = input(false);
}
