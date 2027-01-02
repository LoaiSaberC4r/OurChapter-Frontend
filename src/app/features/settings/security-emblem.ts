import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type SecurityEmblemKind = 'vault' | 'password' | 'totp' | 'devices' | 'ledger';

/**
 * Bespoke animated OurChapter SVG identity emblems for Account Security (S28 /app/settings/security).
 * Guardian triple-ring vault, forged master key, orbital 2FA shield, device radar, and chronicle ledger.
 */
@Component({
  selector: 'oc-security-emblem',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'security-emblem',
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
            class="ring-cw"
            cx="20"
            cy="20"
            r="14.5"
            fill="none"
            stroke="rgba(110,231,183,0.52)"
            stroke-width="1.35"
            stroke-dasharray="5 3"
          />
          <path
            d="M20 9 L29 13 V20.5 C29 26 25 29.8 20 31.5 C15 29.8 11 26 11 20.5 V13 Z"
            fill="rgba(22,16,52,0.9)"
            stroke="#fde68a"
            stroke-width="1.5"
            stroke-linejoin="round"
          />
          <circle class="core-glow" cx="20" cy="19.5" r="2.8" fill="#6ee7b7" />
          <line
            x1="20"
            y1="22"
            x2="20"
            y2="25.5"
            stroke="#6ee7b7"
            stroke-width="1.6"
            stroke-linecap="round"
          />
        </svg>
      }
      @case ('password') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <g class="key-turn">
            <circle
              cx="14.5"
              cy="17.5"
              r="6"
              fill="rgba(124,58,237,0.34)"
              stroke="#fde68a"
              stroke-width="1.65"
            />
            <circle cx="14.5" cy="17.5" r="2" fill="#fde68a" />
            <path
              d="M20.2 17.5 H32.5 M28.5 17.5 V22.5 M24.5 17.5 V21"
              stroke="#fde68a"
              stroke-width="1.75"
              stroke-linecap="round"
            />
          </g>
        </svg>
      }
      @case ('totp') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <circle
            class="ring-cw"
            cx="20"
            cy="20"
            r="13.5"
            fill="none"
            stroke="#6ee7b7"
            stroke-width="1.5"
            stroke-dasharray="7 4"
          />
          <rect
            x="13.5"
            y="13.5"
            width="13"
            height="13"
            rx="3"
            fill="rgba(22,16,52,0.9)"
            stroke="#fde68a"
            stroke-width="1.45"
          />
          <circle class="core-glow" cx="20" cy="20" r="2.6" fill="#fde68a" />
        </svg>
      }
      @case ('devices') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <circle
            class="radar-ring"
            cx="20"
            cy="20"
            r="13"
            fill="none"
            stroke="rgba(165,180,252,0.45)"
            stroke-width="1.2"
          />
          <rect
            x="9"
            y="12.5"
            width="16"
            height="12"
            rx="2.2"
            fill="rgba(124,58,237,0.3)"
            stroke="#c4b5fd"
            stroke-width="1.4"
          />
          <line
            x1="12"
            y1="27.5"
            x2="22"
            y2="27.5"
            stroke="#c4b5fd"
            stroke-width="1.5"
            stroke-linecap="round"
          />
          <rect
            x="23"
            y="16"
            width="8.5"
            height="13"
            rx="2"
            fill="rgba(22,16,52,0.95)"
            stroke="#fde68a"
            stroke-width="1.45"
          />
          <circle class="core-glow" cx="27.25" cy="25.5" r="1.2" fill="#6ee7b7" />
        </svg>
      }
      @case ('ledger') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <rect
            x="10"
            y="9"
            width="20"
            height="22"
            rx="3"
            fill="rgba(22,16,52,0.9)"
            stroke="#a5b4fc"
            stroke-width="1.45"
          />
          <line
            x1="14.5"
            y1="15"
            x2="25.5"
            y2="15"
            stroke="#fde68a"
            stroke-width="1.45"
            stroke-linecap="round"
          />
          <line
            x1="14.5"
            y1="20"
            x2="25.5"
            y2="20"
            stroke="#e0e7ff"
            stroke-width="1.3"
            stroke-linecap="round"
          />
          <line
            x1="14.5"
            y1="25"
            x2="22"
            y2="25"
            stroke="#6ee7b7"
            stroke-width="1.3"
            stroke-linecap="round"
          />
          <line
            class="scan-beam"
            x1="11.5"
            y1="14"
            x2="28.5"
            y2="14"
            stroke="rgba(253,230,138,0.65)"
            stroke-width="1.6"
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
      background: linear-gradient(145deg, rgba(16, 185, 129, 0.24), rgba(22, 16, 52, 0.94));
      border: 1px solid rgba(253, 230, 138, 0.4);
      box-shadow:
        0 14px 26px -14px rgba(124, 58, 237, 0.78),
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
      box-shadow: 0 16px 32px -10px rgba(110, 231, 183, 0.48);
    }
    .emblem-halo {
      position: absolute;
      inset: -4px;
      border-radius: 1.2rem;
      background: radial-gradient(circle, rgba(110, 231, 183, 0.22), transparent 68%);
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
      .ring-cw {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-sec-spin 22s linear infinite;
      }
      .core-glow {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-sec-pulse 2.8s ease-in-out infinite;
      }
      .key-turn {
        transform-box: fill-box;
        transform-origin: 35% 50%;
        animation: oc-sec-key 4.6s ease-in-out infinite;
      }
      .radar-ring {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-sec-radar 3.4s ease-out infinite;
      }
      .scan-beam {
        animation: oc-sec-scan 3.6s ease-in-out infinite;
      }
    }
    @keyframes oc-sec-spin {
      to {
        transform: rotate(360deg);
      }
    }
    @keyframes oc-sec-pulse {
      0%,
      100% {
        transform: scale(0.88);
        opacity: 0.78;
      }
      50% {
        transform: scale(1.22);
        opacity: 1;
      }
    }
    @keyframes oc-sec-key {
      0%,
      100% {
        transform: rotate(-8deg);
      }
      50% {
        transform: rotate(10deg);
      }
    }
    @keyframes oc-sec-radar {
      0% {
        transform: scale(0.72);
        opacity: 0.85;
      }
      100% {
        transform: scale(1.25);
        opacity: 0;
      }
    }
    @keyframes oc-sec-scan {
      0%,
      100% {
        transform: translateY(0);
        opacity: 0.25;
      }
      50% {
        transform: translateY(11px);
        opacity: 0.95;
      }
    }
  `,
})
export class SecurityEmblem {
  readonly kind = input.required<SecurityEmblemKind>();
  readonly active = input(false);
}
