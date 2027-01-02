import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type RecoveryEmblemKind = 'hearth' | 'filter' | 'hourglass' | 'dualkey';

/**
 * Bespoke animated OurChapter SVG identity emblems for the Recovery Center (S25 /app/recovery).
 * Calm emerald-and-gold restoration orbit, prism sorter, 30-day harbor ring, and twin-partner keys.
 */
@Component({
  selector: 'oc-recovery-emblem',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'recovery-emblem',
    '[attr.data-kind]': 'kind()',
    '[class.is-active]': 'active()',
    'aria-hidden': 'true',
  },
  template: `
    <span class="emblem-halo"></span>
    @switch (kind()) {
      @case ('hearth') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <circle
            class="orbit-ccw"
            cx="20"
            cy="20"
            r="14.2"
            fill="none"
            stroke="rgba(110,231,183,0.55)"
            stroke-width="1.4"
            stroke-dasharray="5 3"
          />
          <path
            d="M12.5 13 C16.5 9.2 23.5 9.2 27.5 13.5 C31.2 17.4 30.8 23.8 26.8 27.4 C22.8 31 16.2 30.5 12.6 26.4"
            fill="none"
            stroke="#fde68a"
            stroke-width="1.75"
            stroke-linecap="round"
          />
          <polyline
            points="11.5,8.5 12.5,13.6 17.6,13.2"
            fill="none"
            stroke="#fde68a"
            stroke-width="1.75"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <circle class="ember-core" cx="20" cy="20" r="3.6" fill="#6ee7b7" />
        </svg>
      }
      @case ('filter') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <polygon
            class="prism-float"
            points="9,11 31,11 23,21.5 23,30 17,27 17,21.5"
            fill="rgba(16,185,129,0.22)"
            stroke="#6ee7b7"
            stroke-width="1.5"
            stroke-linejoin="round"
          />
          <circle class="ember-core" cx="20" cy="15.5" r="2" fill="#fde68a" />
        </svg>
      }
      @case ('hourglass') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <circle
            class="orbit-ccw"
            cx="20"
            cy="20"
            r="13.5"
            fill="rgba(22,16,52,0.86)"
            stroke="#6ee7b7"
            stroke-width="1.5"
            stroke-dasharray="60 26"
          />
          <path
            d="M20 12.5 V20.5 L25.5 23.5"
            fill="none"
            stroke="#fde68a"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <circle cx="20" cy="20.5" r="2" fill="#ffffff" />
        </svg>
      }
      @case ('dualkey') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <g class="key-a">
            <circle cx="15" cy="15" r="5" fill="none" stroke="#fde68a" stroke-width="1.65" />
            <path
              d="M18.8 18.8 L29.5 29.5 M25.5 25.5 L28.5 22.5"
              stroke="#fde68a"
              stroke-width="1.65"
              stroke-linecap="round"
            />
          </g>
          <g class="key-b">
            <circle cx="25" cy="15" r="5" fill="none" stroke="#6ee7b7" stroke-width="1.55" />
            <path
              d="M21.2 18.8 L10.5 29.5 M14.5 25.5 L11.5 22.5"
              stroke="#6ee7b7"
              stroke-width="1.55"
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
      background: linear-gradient(145deg, rgba(16, 185, 129, 0.28), rgba(18, 13, 46, 0.94));
      border: 1px solid rgba(110, 231, 183, 0.42);
      box-shadow:
        0 14px 26px -14px rgba(16, 185, 129, 0.65),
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
      background: radial-gradient(circle, rgba(110, 231, 183, 0.24), transparent 68%);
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
      .orbit-ccw {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-rec-spin-ccw 24s linear infinite;
      }
      .ember-core {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-rec-pulse 3s ease-in-out infinite;
      }
      .prism-float {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-rec-float 4.2s ease-in-out infinite;
      }
      .key-a {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-rec-float 3.8s ease-in-out infinite;
      }
      .key-b {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-rec-float 3.8s ease-in-out 1.9s infinite;
      }
    }
    @keyframes oc-rec-spin-ccw {
      to {
        transform: rotate(-360deg);
      }
    }
    @keyframes oc-rec-pulse {
      0%,
      100% {
        transform: scale(0.88);
      }
      50% {
        transform: scale(1.18);
      }
    }
    @keyframes oc-rec-float {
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
export class RecoveryEmblem {
  readonly kind = input.required<RecoveryEmblemKind>();
  readonly active = input(false);
}
