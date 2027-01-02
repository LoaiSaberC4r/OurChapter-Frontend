import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type NotificationsEmblemKind = 'lantern' | 'tuner' | 'dispatch';

/**
 * Bespoke animated OurChapter SVG identity emblems for Notifications (S24 /app/notifications).
 * Starlight lantern chime, harmonic channel tuner, and glowing envelope dispatch.
 */
@Component({
  selector: 'oc-notifications-emblem',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'notifications-emblem',
    '[attr.data-kind]': 'kind()',
    '[class.is-active]': 'active()',
    'aria-hidden': 'true',
  },
  template: `
    <span class="emblem-halo"></span>
    @switch (kind()) {
      @case ('lantern') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <g class="lantern-sway">
            <line
              x1="20"
              y1="5"
              x2="20"
              y2="9.5"
              stroke="#c4b5fd"
              stroke-width="1.5"
              stroke-linecap="round"
            />
            <path
              d="M13 18 C13 13 16 10 20 10 C24 10 27 13 27 18 L29.5 26.5 H10.5 Z"
              fill="rgba(124,58,237,0.34)"
              stroke="#fde68a"
              stroke-width="1.5"
              stroke-linejoin="round"
            />
            <circle class="flame-core" cx="20" cy="20" r="3" fill="#fde68a" />
            <path
              d="M17.5 28.5 C18 30.8 22 30.8 22.5 28.5"
              fill="none"
              stroke="#fde68a"
              stroke-width="1.6"
              stroke-linecap="round"
            />
          </g>
          <path
            class="chime-wave w1"
            d="M7.5 16 C6 19 6 22 7.5 25"
            fill="none"
            stroke="#a5b4fc"
            stroke-width="1.35"
            stroke-linecap="round"
          />
          <path
            class="chime-wave w2"
            d="M32.5 16 C34 19 34 22 32.5 25"
            fill="none"
            stroke="#fde68a"
            stroke-width="1.35"
            stroke-linecap="round"
          />
        </svg>
      }
      @case ('tuner') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <line
            x1="8"
            y1="13"
            x2="32"
            y2="13"
            stroke="rgba(199,210,254,0.45)"
            stroke-width="1.6"
            stroke-linecap="round"
          />
          <line
            x1="8"
            y1="20"
            x2="32"
            y2="20"
            stroke="rgba(199,210,254,0.45)"
            stroke-width="1.6"
            stroke-linecap="round"
          />
          <line
            x1="8"
            y1="27"
            x2="32"
            y2="27"
            stroke="rgba(199,210,254,0.45)"
            stroke-width="1.6"
            stroke-linecap="round"
          />
          <circle
            class="knob-a"
            cx="15"
            cy="13"
            r="3.2"
            fill="#fde68a"
            stroke="#161233"
            stroke-width="1.2"
          />
          <circle
            class="knob-b"
            cx="25"
            cy="20"
            r="3.2"
            fill="#6ee7b7"
            stroke="#161233"
            stroke-width="1.2"
          />
          <circle
            class="knob-c"
            cx="18"
            cy="27"
            r="3.2"
            fill="#c4b5fd"
            stroke="#161233"
            stroke-width="1.2"
          />
        </svg>
      }
      @case ('dispatch') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <rect
            x="7"
            y="12"
            width="26"
            height="18"
            rx="3.5"
            fill="rgba(22,16,52,0.9)"
            stroke="#c4b5fd"
            stroke-width="1.45"
          />
          <path
            d="M8.5 14 L20 22.5 L31.5 14"
            fill="none"
            stroke="#fde68a"
            stroke-width="1.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <circle class="flame-core" cx="29.5" cy="10.5" r="3.4" fill="#fde68a" />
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
      border: 1px solid rgba(253, 230, 138, 0.4);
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
      box-shadow: 0 16px 32px -10px rgba(253, 230, 138, 0.48);
    }
    .emblem-halo {
      position: absolute;
      inset: -4px;
      border-radius: 1.2rem;
      background: radial-gradient(circle, rgba(253, 230, 138, 0.26), transparent 68%);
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
      .lantern-sway {
        transform-box: fill-box;
        transform-origin: 50% 10%;
        animation: oc-ntf-sway 4.4s ease-in-out infinite;
      }
      .flame-core {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-ntf-pulse 2.8s ease-in-out infinite;
      }
      .chime-wave {
        animation: oc-ntf-wave 2.8s ease-in-out infinite;
      }
      .chime-wave.w2 {
        animation-delay: 0.55s;
      }
      .knob-a {
        animation: oc-ntf-slide-a 4.8s ease-in-out infinite;
      }
      .knob-b {
        animation: oc-ntf-slide-b 5.2s ease-in-out infinite;
      }
      .knob-c {
        animation: oc-ntf-slide-a 4.2s ease-in-out 1s infinite;
      }
    }
    @keyframes oc-ntf-sway {
      0%,
      100% {
        transform: rotate(-5deg);
      }
      50% {
        transform: rotate(5deg);
      }
    }
    @keyframes oc-ntf-pulse {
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
    @keyframes oc-ntf-wave {
      0%,
      100% {
        opacity: 0.35;
      }
      50% {
        opacity: 1;
      }
    }
    @keyframes oc-ntf-slide-a {
      0%,
      100% {
        transform: translateX(0);
      }
      50% {
        transform: translateX(4.5px);
      }
    }
    @keyframes oc-ntf-slide-b {
      0%,
      100% {
        transform: translateX(0);
      }
      50% {
        transform: translateX(-5px);
      }
    }
  `,
})
export class NotificationsEmblem {
  readonly kind = input.required<NotificationsEmblemKind>();
  readonly active = input(false);
}
