import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type AtelierEmblemKind = 'crest' | 'compass' | 'quill' | 'prism' | 'keys';

/**
 * Bespoke animated OurChapter SVG identity emblems for the Living Space Settings Atelier.
 * Reacts to scroll-shift, typing activity, and live accent color changes while honoring
 * prefers-reduced-motion: reduce.
 */
@Component({
  selector: 'oc-atelier-emblem',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'atelier-emblem',
    '[attr.data-kind]': 'kind()',
    '[class.is-active]': 'active()',
    '[style.--emblem-accent]': 'accentColor()',
    'aria-hidden': 'true',
  },
  template: `
    <span class="emblem-halo"></span>
    @switch (kind()) {
      @case ('crest') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <circle
            class="crest-ring"
            cx="20"
            cy="20"
            r="14.5"
            fill="none"
            stroke="rgba(253,230,138,0.52)"
            stroke-width="1.4"
            stroke-dasharray="5 3"
          />
          <circle
            cx="20"
            cy="20"
            r="10"
            fill="rgba(124,58,237,0.28)"
            stroke="#c4b5fd"
            stroke-width="1.3"
          />
          <path
            class="twin-star-a"
            d="M16 14 L17.3 17.7 L21 19 L17.3 20.3 L16 24 L14.7 20.3 L11 19 L14.7 17.7 Z"
            fill="#fde68a"
          />
          <path
            class="twin-star-b"
            d="M25.5 18.5 L26.4 21.1 L29 22 L26.4 22.9 L25.5 25.5 L24.6 22.9 L22 22 L24.6 21.1 Z"
            fill="#6ee7b7"
          />
        </svg>
      }
      @case ('compass') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <circle
            class="compass-outer"
            cx="20"
            cy="20"
            r="14.5"
            fill="none"
            stroke="rgba(199,210,254,0.55)"
            stroke-width="1.4"
            stroke-dasharray="4 3"
          />
          <circle
            cx="20"
            cy="20"
            r="9.5"
            fill="none"
            stroke="rgba(253,230,138,0.4)"
            stroke-width="1.1"
          />
          <g class="compass-needle">
            <polygon points="20,7.5 23,20 20,18 17,20" fill="#fde68a" />
            <polygon points="20,32.5 23,20 20,22 17,20" fill="#a5b4fc" />
          </g>
          <circle cx="20" cy="20" r="2.2" fill="#ffffff" />
        </svg>
      }
      @case ('quill') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <g class="quill-body">
            <path
              d="M29 9 C22 10 15 16 12 27 L17 26 C23 23 28 17 29 9 Z"
              fill="rgba(196,181,253,0.34)"
              stroke="#fde68a"
              stroke-width="1.5"
              stroke-linejoin="round"
            />
            <line
              x1="12"
              y1="27"
              x2="26"
              y2="12"
              stroke="#ffffff"
              stroke-width="1.2"
              stroke-linecap="round"
            />
          </g>
          <path
            class="ink-wave"
            d="M8 31 Q15 28 22 31 T33 30"
            fill="none"
            stroke="#fde68a"
            stroke-width="1.6"
            stroke-linecap="round"
          />
        </svg>
      }
      @case ('prism') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <polygon
            class="prism-tri"
            points="20,8 32,29 8,29"
            fill="rgba(124,58,237,0.3)"
            stroke="#e0e7ff"
            stroke-width="1.5"
            stroke-linejoin="round"
          />
          <line
            class="prism-ray r1"
            x1="25"
            y1="18"
            x2="36"
            y2="13"
            stroke="var(--emblem-accent, #7c3aed)"
            stroke-width="2"
            stroke-linecap="round"
          />
          <line
            class="prism-ray r2"
            x1="27"
            y1="21"
            x2="37"
            y2="21"
            stroke="#fde68a"
            stroke-width="2"
            stroke-linecap="round"
          />
          <line
            class="prism-ray r3"
            x1="28"
            y1="24"
            x2="36"
            y2="29"
            stroke="#a5b4fc"
            stroke-width="2"
            stroke-linecap="round"
          />
          <line
            x1="4"
            y1="21"
            x2="13"
            y2="21"
            stroke="#ffffff"
            stroke-width="1.6"
            stroke-linecap="round"
          />
        </svg>
      }
      @case ('keys') {
        <svg viewBox="0 0 40 40" class="emblem-svg">
          <g class="key-gold">
            <circle cx="15" cy="15" r="5.5" fill="none" stroke="#fde68a" stroke-width="1.7" />
            <path
              d="M19 19 L30 30 M26 26 L29 23 M23 23 L26 20"
              stroke="#fde68a"
              stroke-width="1.7"
              stroke-linecap="round"
            />
          </g>
          <g class="key-lavender">
            <circle cx="25" cy="15" r="5.5" fill="none" stroke="#c4b5fd" stroke-width="1.5" />
            <path
              d="M21 19 L10 30 M14 26 L11 23"
              stroke="#c4b5fd"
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
      inline-size: 2.95rem;
      block-size: 2.95rem;
      border-radius: 0.95rem;
      background: linear-gradient(
        145deg,
        color-mix(in srgb, var(--emblem-accent, #7c3aed) 38%, rgba(25, 19, 60, 0.9)),
        rgba(124, 58, 237, 0.18)
      );
      border: 1px solid rgba(253, 230, 138, 0.36);
      box-shadow:
        0 12px 24px -14px rgba(124, 58, 237, 0.75),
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
      box-shadow: 0 14px 30px -10px rgba(253, 230, 138, 0.45);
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
      .crest-ring,
      .compass-outer {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-at-spin 22s linear infinite;
      }
      .twin-star-a {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-at-pulse 3.2s ease-in-out infinite;
      }
      .twin-star-b {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-at-pulse 3.2s ease-in-out 1.6s infinite;
      }
      .compass-needle {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-at-needle 5.4s ease-in-out infinite;
      }
      .quill-body {
        transform-box: fill-box;
        transform-origin: 20% 85%;
        animation: oc-at-quill 4.2s ease-in-out infinite;
      }
      :host(.is-active) .quill-body {
        animation: oc-at-quill-write 0.55s ease-in-out infinite;
      }
      .prism-ray {
        animation: oc-at-ray 2.8s ease-in-out infinite;
      }
      .prism-ray.r2 {
        animation-delay: 0.4s;
      }
      .prism-ray.r3 {
        animation-delay: 0.8s;
      }
      .key-gold {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-at-float 4s ease-in-out infinite;
      }
      .key-lavender {
        transform-box: fill-box;
        transform-origin: center;
        animation: oc-at-float 4s ease-in-out 2s infinite;
      }
    }
    @keyframes oc-at-spin {
      to {
        transform: rotate(360deg);
      }
    }
    @keyframes oc-at-pulse {
      0%,
      100% {
        transform: scale(0.92);
      }
      50% {
        transform: scale(1.16);
      }
    }
    @keyframes oc-at-needle {
      0%,
      100% {
        transform: rotate(-16deg);
      }
      50% {
        transform: rotate(18deg);
      }
    }
    @keyframes oc-at-quill {
      0%,
      100% {
        transform: rotate(-3deg) translateY(0);
      }
      50% {
        transform: rotate(5deg) translateY(-1.5px);
      }
    }
    @keyframes oc-at-quill-write {
      0%,
      100% {
        transform: rotate(-8deg) translate(0, 0);
      }
      50% {
        transform: rotate(8deg) translate(2px, -2px);
      }
    }
    @keyframes oc-at-ray {
      0%,
      100% {
        opacity: 0.55;
      }
      50% {
        opacity: 1;
      }
    }
    @keyframes oc-at-float {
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
export class AtelierEmblem {
  readonly kind = input.required<AtelierEmblemKind>();
  readonly active = input(false);
  readonly accentColor = input('#7c3aed');
}
