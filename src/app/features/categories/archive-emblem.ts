import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type ArchiveEmblemKind = 'archive' | 'folio' | 'order' | 'recovery';

/**
 * Bespoke animated OurChapter SVG identity emblems for the Illuminated Archive Categories (S13).
 * Reacts live to category accent color, scroll depth, hover, and active states.
 */
@Component({
  selector: 'oc-archive-emblem',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'archive-emblem',
    '[attr.data-kind]': 'kind()',
    '[class.is-active]': 'active()',
    '[style.--emblem-accent]': 'accentColor()',
    'aria-hidden': 'true',
  },
  template: `
    <span class="emblem-halo"></span>
    @switch (kind()) {
      @case ('archive') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <g class="folio-back">
            <path
              d="M8 13 H17 L20 16 H32 V29 C32 30.8 30.8 32 29 32 H11 C9.2 32 8 30.8 8 29 Z"
              fill="rgba(124,58,237,0.3)"
              stroke="#c4b5fd"
              stroke-width="1.35"
              stroke-linejoin="round"
            />
          </g>
          <g class="folio-front">
            <path
              d="M7 16 H18 L21 19 H33 V30 C33 31.8 31.8 33 30 33 H10 C8.2 33 7 31.8 7 30 Z"
              fill="rgba(22,16,52,0.9)"
              stroke="#fde68a"
              stroke-width="1.5"
              stroke-linejoin="round"
            />
            <path class="ribbon-mark" d="M25 19 V27 L27.5 25.2 L30 27 V19 Z" fill="#fde68a" />
          </g>
          <path
            class="star-spark"
            d="M14 6.5 L15 9.2 L17.7 10.2 L15 11.2 L14 13.9 L13 11.2 L10.3 10.2 L13 9.2 Z"
            fill="#fde68a"
          />
        </svg>
      }
      @case ('folio') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <circle
            class="orbit-ring"
            cx="20"
            cy="20"
            r="14"
            fill="none"
            stroke="rgba(253,230,138,0.52)"
            stroke-width="1.35"
            stroke-dasharray="4 3"
          />
          <rect
            x="11"
            y="11"
            width="18"
            height="18"
            rx="5"
            fill="color-mix(in srgb, var(--emblem-accent, #7c3aed) 45%, rgba(22,16,52,0.9))"
            stroke="#fde68a"
            stroke-width="1.45"
          />
          <path
            class="star-spark"
            d="M20 14.5 L21.4 18.6 L25.5 20 L21.4 21.4 L20 25.5 L18.6 21.4 L14.5 20 L18.6 18.6 Z"
            fill="#ffffff"
          />
        </svg>
      }
      @case ('order') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <g class="row-top">
            <rect
              x="9"
              y="9"
              width="22"
              height="6"
              rx="3"
              fill="rgba(253,230,138,0.22)"
              stroke="#fde68a"
              stroke-width="1.4"
            />
            <circle cx="13.5" cy="12" r="1.4" fill="#fde68a" />
          </g>
          <g class="row-mid">
            <rect
              x="9"
              y="17.5"
              width="22"
              height="6"
              rx="3"
              fill="rgba(124,58,237,0.34)"
              stroke="#c4b5fd"
              stroke-width="1.4"
            />
            <circle cx="13.5" cy="20.5" r="1.4" fill="#ffffff" />
          </g>
          <g class="row-bot">
            <rect
              x="9"
              y="26"
              width="22"
              height="6"
              rx="3"
              fill="rgba(110,231,183,0.18)"
              stroke="#6ee7b7"
              stroke-width="1.35"
            />
            <circle cx="13.5" cy="29" r="1.4" fill="#6ee7b7" />
          </g>
        </svg>
      }
      @case ('recovery') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <circle
            class="orbit-ring"
            cx="20"
            cy="20"
            r="13.5"
            fill="none"
            stroke="rgba(110,231,183,0.5)"
            stroke-width="1.4"
            stroke-dasharray="5 3"
          />
          <path
            d="M11 16 H18 L20.5 18.5 H29 V27.5 C29 29 27.8 30 26.3 30 H13.7 C12.2 30 11 29 11 27.5 Z"
            fill="rgba(22,16,52,0.88)"
            stroke="#fde68a"
            stroke-width="1.5"
            stroke-linejoin="round"
          />
          <circle class="star-spark" cx="20" cy="23.5" r="2.8" fill="#6ee7b7" />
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
      background: linear-gradient(
        145deg,
        color-mix(in srgb, var(--emblem-accent, #7c3aed) 38%, rgba(22, 16, 52, 0.92)),
        rgba(124, 58, 237, 0.2)
      );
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
      .folio-back {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-arch-lift 5.4s ease-in-out infinite;
      }
      .folio-front {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-arch-breathe 5.4s ease-in-out infinite;
      }
      .orbit-ring {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-arch-spin 22s linear infinite;
      }
      .star-spark {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-arch-spark 3.1s ease-in-out infinite;
      }
      .row-top {
        animation: oc-arch-slide 4.6s ease-in-out infinite;
      }
      .row-mid {
        animation: oc-arch-slide 4.6s ease-in-out 0.6s infinite;
      }
      .row-bot {
        animation: oc-arch-slide 4.6s ease-in-out 1.2s infinite;
      }
    }
    @keyframes oc-arch-lift {
      0%,
      100% {
        transform: translateY(0) rotate(-2deg);
      }
      50% {
        transform: translateY(-2.4px) rotate(1deg);
      }
    }
    @keyframes oc-arch-breathe {
      0%,
      100% {
        transform: translateY(0);
      }
      50% {
        transform: translateY(1px);
      }
    }
    @keyframes oc-arch-spin {
      to {
        transform: rotate(360deg);
      }
    }
    @keyframes oc-arch-spark {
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
    @keyframes oc-arch-slide {
      0%,
      100% {
        transform: translateX(0);
      }
      50% {
        transform: translateX(2.2px);
      }
    }
  `,
})
export class ArchiveEmblem {
  readonly kind = input.required<ArchiveEmblemKind>();
  readonly active = input(false);
  readonly accentColor = input('#7c3aed');
}
