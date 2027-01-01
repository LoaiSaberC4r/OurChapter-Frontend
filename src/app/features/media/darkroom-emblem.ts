import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type DarkroomEmblemKind = 'darkroom' | 'upload' | 'voice' | 'cluster' | 'vault';

/**
 * Bespoke animated OurChapter SVG identity emblems for the Luminous Darkroom Media Library (S14).
 * Reacts smoothly to upload activity, live voice recording, scroll shift, and hover while
 * strictly honoring prefers-reduced-motion: reduce.
 */
@Component({
  selector: 'oc-darkroom-emblem',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'darkroom-emblem',
    '[attr.data-kind]': 'kind()',
    '[class.is-active]': 'active()',
    'aria-hidden': 'true',
  },
  template: `
    <span class="emblem-halo"></span>
    @switch (kind()) {
      @case ('darkroom') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <circle
            class="iris-outer"
            cx="20"
            cy="20"
            r="14"
            fill="rgba(124,58,237,0.24)"
            stroke="#c4b5fd"
            stroke-width="1.4"
            stroke-dasharray="5 3"
          />
          <g class="iris-blades">
            <circle
              cx="20"
              cy="20"
              r="9.2"
              fill="rgba(22,16,52,0.9)"
              stroke="#fde68a"
              stroke-width="1.5"
            />
            <line x1="20" y1="11" x2="25.5" y2="17" stroke="#c4b5fd" stroke-width="1.2" />
            <line x1="29" y1="20" x2="23" y2="25.5" stroke="#c4b5fd" stroke-width="1.2" />
            <line x1="20" y1="29" x2="14.5" y2="23" stroke="#c4b5fd" stroke-width="1.2" />
            <line x1="11" y1="20" x2="17" y2="14.5" stroke="#c4b5fd" stroke-width="1.2" />
          </g>
          <circle class="lens-glint" cx="20" cy="20" r="3.2" fill="#fde68a" />
        </svg>
      }
      @case ('upload') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <circle
            class="iris-outer"
            cx="20"
            cy="20"
            r="14"
            fill="none"
            stroke="rgba(199,210,254,0.48)"
            stroke-width="1.35"
            stroke-dasharray="4 3"
          />
          <path d="M11 27.5 H29" stroke="#c4b5fd" stroke-width="1.8" stroke-linecap="round" />
          <g class="upload-beam">
            <line
              x1="20"
              y1="24"
              x2="20"
              y2="11"
              stroke="#fde68a"
              stroke-width="2"
              stroke-linecap="round"
            />
            <polyline
              points="14.5,16.5 20,10.5 25.5,16.5"
              fill="none"
              stroke="#fde68a"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </g>
        </svg>
      }
      @case ('voice') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <rect
            x="16.5"
            y="8.5"
            width="7"
            height="13.5"
            rx="3.5"
            fill="rgba(253,230,138,0.22)"
            stroke="#fde68a"
            stroke-width="1.5"
          />
          <path
            d="M12.5 19.5 C12.5 24 15.8 27 20 27 C24.2 27 27.5 24 27.5 19.5"
            fill="none"
            stroke="#c4b5fd"
            stroke-width="1.5"
            stroke-linecap="round"
          />
          <line
            x1="20"
            y1="27"
            x2="20"
            y2="32"
            stroke="#c4b5fd"
            stroke-width="1.5"
            stroke-linecap="round"
          />
          <line
            class="wave-bar b1"
            x1="8"
            y1="16"
            x2="8"
            y2="23"
            stroke="#6ee7b7"
            stroke-width="1.8"
            stroke-linecap="round"
          />
          <line
            class="wave-bar b2"
            x1="32"
            y1="16"
            x2="32"
            y2="23"
            stroke="#6ee7b7"
            stroke-width="1.8"
            stroke-linecap="round"
          />
        </svg>
      }
      @case ('cluster') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <line
            x1="15"
            y1="14"
            x2="26"
            y2="17"
            stroke="rgba(253,230,138,0.65)"
            stroke-width="1.3"
          />
          <line
            x1="15"
            y1="14"
            x2="17"
            y2="27"
            stroke="rgba(199,210,254,0.65)"
            stroke-width="1.3"
          />
          <line
            x1="26"
            y1="17"
            x2="17"
            y2="27"
            stroke="rgba(110,231,183,0.65)"
            stroke-width="1.3"
          />
          <rect
            class="cluster-a"
            x="9"
            y="8.5"
            width="11"
            height="10"
            rx="2.5"
            fill="rgba(22,16,52,0.9)"
            stroke="#fde68a"
            stroke-width="1.4"
          />
          <rect
            class="cluster-b"
            x="21"
            y="12"
            width="11"
            height="10"
            rx="2.5"
            fill="rgba(124,58,237,0.38)"
            stroke="#c4b5fd"
            stroke-width="1.4"
          />
          <rect
            class="cluster-c"
            x="12"
            y="22"
            width="11"
            height="10"
            rx="2.5"
            fill="rgba(22,16,52,0.9)"
            stroke="#6ee7b7"
            stroke-width="1.4"
          />
        </svg>
      }
      @case ('vault') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <circle
            class="iris-outer"
            cx="20"
            cy="20"
            r="13.5"
            fill="none"
            stroke="rgba(110,231,183,0.52)"
            stroke-width="1.4"
            stroke-dasharray="5 3"
          />
          <rect
            x="11"
            y="12"
            width="18"
            height="16"
            rx="3.5"
            fill="rgba(22,16,52,0.9)"
            stroke="#fde68a"
            stroke-width="1.5"
          />
          <circle cx="15" cy="16" r="1.3" fill="#c4b5fd" />
          <circle cx="25" cy="16" r="1.3" fill="#c4b5fd" />
          <circle class="lens-glint" cx="20" cy="21" r="3.2" fill="#6ee7b7" />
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
      .iris-outer {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-dr-spin 22s linear infinite;
      }
      .iris-blades {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-dr-spin-rev 28s linear infinite;
      }
      .lens-glint {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-dr-pulse 3s ease-in-out infinite;
      }
      .upload-beam {
        animation: oc-dr-rise 2.4s ease-in-out infinite;
      }
      :host(.is-active) .upload-beam {
        animation-duration: 0.9s;
      }
      .wave-bar {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-dr-wave 2.4s ease-in-out infinite;
      }
      .wave-bar.b2 {
        animation-delay: 0.55s;
      }
      :host(.is-active) .wave-bar {
        animation-duration: 0.65s;
      }
      .cluster-a {
        animation: oc-dr-float 4.2s ease-in-out infinite;
      }
      .cluster-b {
        animation: oc-dr-float 4.2s ease-in-out 0.9s infinite;
      }
      .cluster-c {
        animation: oc-dr-float 4.2s ease-in-out 1.8s infinite;
      }
    }
    @keyframes oc-dr-spin {
      to {
        transform: rotate(360deg);
      }
    }
    @keyframes oc-dr-spin-rev {
      to {
        transform: rotate(-360deg);
      }
    }
    @keyframes oc-dr-pulse {
      0%,
      100% {
        transform: scale(0.9);
      }
      50% {
        transform: scale(1.2);
      }
    }
    @keyframes oc-dr-rise {
      0%,
      100% {
        transform: translateY(1.5px);
      }
      50% {
        transform: translateY(-2.8px);
      }
    }
    @keyframes oc-dr-wave {
      0%,
      100% {
        transform: scaleY(0.75);
      }
      50% {
        transform: scaleY(1.45);
      }
    }
    @keyframes oc-dr-float {
      0%,
      100% {
        transform: translateY(0);
      }
      50% {
        transform: translateY(-2px);
      }
    }
  `,
})
export class DarkroomEmblem {
  readonly kind = input.required<DarkroomEmblemKind>();
  readonly active = input(false);
}
