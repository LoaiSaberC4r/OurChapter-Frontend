import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type ProfileEmblemKind = 'observatory' | 'signature' | 'mailbox';

/**
 * Bespoke animated OurChapter SVG identity emblems for Profile Settings (S27 /app/settings/profile).
 * Celestial twilight dome, illuminated author signature nib, and starlight mailbox verifier.
 */
@Component({
  selector: 'oc-profile-emblem',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'profile-emblem',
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
            class="sky-orbit"
            cx="20"
            cy="20"
            r="14.5"
            fill="none"
            stroke="rgba(199,210,254,0.52)"
            stroke-width="1.35"
            stroke-dasharray="4.5 3"
          />
          <path
            class="moon-float"
            d="M23.5 11.5 A8.5 8.5 0 1 0 28.5 26.5 A6.6 6.6 0 1 1 23.5 11.5 Z"
            fill="rgba(253,230,138,0.88)"
          />
          <path
            class="star-twinkle"
            d="M27.5 10.5 L28.4 13 L31 13.9 L28.4 14.8 L27.5 17.3 L26.6 14.8 L24 13.9 L26.6 13 Z"
            fill="#6ee7b7"
          />
        </svg>
      }
      @case ('signature') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <circle
            cx="17"
            cy="14"
            r="4.8"
            fill="rgba(124,58,237,0.34)"
            stroke="#c4b5fd"
            stroke-width="1.45"
          />
          <path
            d="M9.5 29 C10.5 23.5 23.5 23.5 24.5 29"
            fill="none"
            stroke="#c4b5fd"
            stroke-width="1.5"
            stroke-linecap="round"
          />
          <g class="pen-sway">
            <path
              d="M32 10 L34 12 L25 24.5 L21.5 25.5 L22.8 22 Z"
              fill="rgba(253,230,138,0.28)"
              stroke="#fde68a"
              stroke-width="1.45"
              stroke-linejoin="round"
            />
          </g>
        </svg>
      }
      @case ('mailbox') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <rect
            x="7"
            y="12.5"
            width="26"
            height="17"
            rx="3.2"
            fill="rgba(22,16,52,0.9)"
            stroke="#a5b4fc"
            stroke-width="1.45"
          />
          <path
            d="M8.5 14.5 L20 22.8 L31.5 14.5"
            fill="none"
            stroke="#fde68a"
            stroke-width="1.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <circle class="star-twinkle" cx="29" cy="10" r="3" fill="#6ee7b7" />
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
      background: linear-gradient(145deg, rgba(67, 56, 202, 0.38), rgba(22, 16, 52, 0.94));
      border: 1px solid rgba(253, 230, 138, 0.38);
      box-shadow:
        0 14px 26px -14px rgba(67, 56, 202, 0.8),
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
      background: radial-gradient(circle, rgba(253, 230, 138, 0.22), transparent 68%);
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
      .sky-orbit {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-prf-spin 26s linear infinite;
      }
      .moon-float {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-prf-float 4.8s ease-in-out infinite;
      }
      .star-twinkle {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-prf-spark 3.2s ease-in-out infinite;
      }
      .pen-sway {
        transform-box: fill-box;
        transform-origin: 20% 85%;
        animation: oc-prf-pen 3.8s ease-in-out infinite;
      }
    }
    @keyframes oc-prf-spin {
      to {
        transform: rotate(360deg);
      }
    }
    @keyframes oc-prf-float {
      0%,
      100% {
        transform: translateY(0) rotate(-3deg);
      }
      50% {
        transform: translateY(-2px) rotate(4deg);
      }
    }
    @keyframes oc-prf-spark {
      0%,
      100% {
        transform: scale(0.86);
        opacity: 0.72;
      }
      50% {
        transform: scale(1.2);
        opacity: 1;
      }
    }
    @keyframes oc-prf-pen {
      0%,
      100% {
        transform: rotate(-4deg);
      }
      50% {
        transform: rotate(6deg);
      }
    }
  `,
})
export class ProfileEmblem {
  readonly kind = input.required<ProfileEmblemKind>();
  readonly active = input(false);
}
