import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { ChapterAction } from './auth-book.state';

export type BookArtworkKind =
  'crest' | 'fountain-pen' | 'envelope' | 'silver-key' | 'personal-seal' | 'guardian-lock';

/**
 * Cohesive bespoke SVG physical objects and silver-foil emblems authored for
 * The Opening Chapter (Midnight Indigo, Silver Foil, and Royal Violet language).
 */
@Component({
  selector: 'oc-book-artwork',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'oc-artwork-host',
    '[attr.data-kind]': 'kind()',
    '[attr.data-action]': 'action()',
    '[attr.data-tone]': 'tone()',
  },
  template: `
    @switch (kind()) {
      @case ('crest') {
        <svg class="oc-svg-crest" viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="ocFoilCrest" x1="8" y1="8" x2="56" y2="56">
              <stop offset="0%" stop-color="#c7d2fe" />
              <stop offset="48%" stop-color="#ffffff" />
              <stop offset="100%" stop-color="#a5b4fc" />
            </linearGradient>
            <linearGradient id="ocInkCrest" x1="8" y1="8" x2="56" y2="56">
              <stop offset="0%" stop-color="#292449" />
              <stop offset="55%" stop-color="#4338ca" />
              <stop offset="100%" stop-color="#6d28d9" />
            </linearGradient>
            <linearGradient id="ocCrestViolet" x1="20" y1="14" x2="44" y2="50">
              <stop offset="0%" stop-color="#8b5cf6" />
              <stop offset="100%" stop-color="#4c1d95" />
            </linearGradient>
          </defs>
          <rect
            x="6"
            y="6"
            width="52"
            height="52"
            rx="14"
            [attr.stroke]="tone() === 'ink' ? 'url(#ocInkCrest)' : 'url(#ocFoilCrest)'"
            stroke-width="1.8"
          />
          <rect
            x="11"
            y="11"
            width="42"
            height="42"
            rx="10"
            [attr.stroke]="tone() === 'ink' ? 'url(#ocInkCrest)' : 'url(#ocFoilCrest)'"
            stroke-width="1"
            opacity="0.45"
          />
          <path
            d="M17 41 C22 36, 27 36, 32 40 C37 36, 42 36, 47 41"
            [attr.stroke]="tone() === 'ink' ? 'url(#ocInkCrest)' : 'url(#ocFoilCrest)'"
            stroke-width="2"
            stroke-linecap="round"
          />
          <path
            d="M19 36 C24 31.5, 28 31.5, 32 35 C36 31.5, 40 31.5, 45 36"
            [attr.stroke]="tone() === 'ink' ? 'url(#ocInkCrest)' : 'url(#ocFoilCrest)'"
            stroke-width="1.5"
            stroke-linecap="round"
            opacity="0.72"
          />
          <path
            d="M32 16 L34.6 22.8 L41.4 25.4 L34.6 28 L32 34.8 L29.4 28 L22.6 25.4 L29.4 22.8 Z"
            fill="url(#ocCrestViolet)"
            [attr.stroke]="tone() === 'ink' ? '#292449' : 'url(#ocFoilCrest)'"
            stroke-width="1.1"
          />
        </svg>
      }

      @case ('fountain-pen') {
        <svg class="oc-svg-object oc-svg-pen" viewBox="0 0 180 120" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="ocPenBody" x1="25" y1="95" x2="152" y2="18">
              <stop offset="0%" stop-color="#1e193d" />
              <stop offset="50%" stop-color="#4338ca" />
              <stop offset="100%" stop-color="#292449" />
            </linearGradient>
            <linearGradient id="ocPenSilver" x1="20" y1="98" x2="72" y2="62">
              <stop offset="0%" stop-color="#a5b4fc" />
              <stop offset="48%" stop-color="#ffffff" />
              <stop offset="100%" stop-color="#94a3b8" />
            </linearGradient>
          </defs>
          <path
            class="oc-ink-flourish"
            d="M22 102 C52 94, 72 112, 108 101 C128 95, 144 98, 160 93"
            stroke="#7c3aed"
            stroke-width="2"
            stroke-linecap="round"
            opacity="0.7"
          />
          <g class="oc-pen-group">
            <path
              d="M72 60 L146 16 C152 12, 160 19, 155 26 L90 77 Z"
              fill="url(#ocPenBody)"
              stroke="#c7d2fe"
              stroke-width="1.2"
            />
            <path
              d="M66 64 L90 77 L82 84 L59 71 Z"
              fill="url(#ocPenSilver)"
              stroke="#4338ca"
              stroke-width="0.9"
            />
            <path
              d="M26 98 L61 70 L78 81 Z"
              fill="url(#ocPenSilver)"
              stroke="#312e81"
              stroke-width="1.2"
              stroke-linejoin="round"
            />
            <line x1="26" y1="98" x2="56" y2="80" stroke="#312e81" stroke-width="1.2" />
            <circle cx="56" cy="80" r="2.6" fill="#7c3aed" />
            <circle cx="24" cy="99" r="3" fill="#7c3aed" opacity="0.85" />
          </g>
        </svg>
      }

      @case ('envelope') {
        <svg
          class="oc-svg-object oc-svg-envelope"
          viewBox="0 0 220 165"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="ocEnvPaper" x1="20" y1="45" x2="200" y2="152">
              <stop offset="0%" stop-color="#ffffff" />
              <stop offset="55%" stop-color="#f3f1fb" />
              <stop offset="100%" stop-color="#e3dff4" />
            </linearGradient>
            <linearGradient id="ocWax" x1="94" y1="84" x2="126" y2="116">
              <stop offset="0%" stop-color="#a78bfa" />
              <stop offset="48%" stop-color="#7c3aed" />
              <stop offset="100%" stop-color="#4c1d95" />
            </linearGradient>
          </defs>
          <ellipse cx="110" cy="154" rx="84" ry="8" fill="#1e1840" opacity="0.16" />
          <g class="oc-letter-card">
            <rect
              x="44"
              y="34"
              width="132"
              height="82"
              rx="8"
              fill="#ffffff"
              stroke="#c7d2fe"
              stroke-width="1.4"
            />
            <line
              x1="66"
              y1="54"
              x2="154"
              y2="54"
              stroke="#7c3aed"
              stroke-width="2"
              opacity="0.7"
            />
            <line x1="66" y1="68" x2="144" y2="68" stroke="#94a3b8" stroke-width="1.6" />
            <line x1="66" y1="80" x2="130" y2="80" stroke="#cbd5e1" stroke-width="1.6" />
          </g>
          <rect
            x="24"
            y="54"
            width="172"
            height="96"
            rx="10"
            fill="url(#ocEnvPaper)"
            stroke="#c7d2fe"
            stroke-width="1.5"
          />
          <path d="M26 148 L96 102 M194 148 L124 102" stroke="#d4d0ea" stroke-width="1.3" />
          <path
            class="oc-envelope-flap"
            d="M25 56 L110 112 L195 56 Z"
            fill="#ece9f9"
            stroke="#c7d2fe"
            stroke-width="1.4"
            stroke-linejoin="round"
          />
          <g class="oc-wax-seal">
            <circle
              cx="110"
              cy="102"
              r="19"
              fill="url(#ocWax)"
              stroke="#ede9fe"
              stroke-width="1.6"
            />
            <circle cx="110" cy="102" r="13.5" stroke="#ddd6fe" stroke-width="0.9" opacity="0.7" />
            <path
              d="M110 93 L112.2 99 L118 101.5 L112.2 104 L110 110 L107.8 104 L102 101.5 L107.8 99 Z"
              fill="#ffffff"
            />
          </g>
        </svg>
      }

      @case ('silver-key') {
        <svg class="oc-svg-object oc-svg-key" viewBox="0 0 210 140" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="ocSilverMetal" x1="26" y1="32" x2="184" y2="106">
              <stop offset="0%" stop-color="#c7d2fe" />
              <stop offset="38%" stop-color="#ffffff" />
              <stop offset="68%" stop-color="#94a3b8" />
              <stop offset="100%" stop-color="#e0e7ff" />
            </linearGradient>
          </defs>
          <circle cx="105" cy="70" r="56" fill="#f4f2fc" stroke="#d8d4ee" stroke-width="1.4" />
          <circle
            cx="105"
            cy="70"
            r="46"
            stroke="#a5b4fc"
            stroke-width="1"
            stroke-dasharray="4 4"
            opacity="0.7"
          />
          <g class="oc-key-rotate">
            <circle
              cx="70"
              cy="70"
              r="21"
              fill="url(#ocSilverMetal)"
              stroke="#4338ca"
              stroke-width="2"
            />
            <circle cx="70" cy="70" r="10.5" fill="#ffffff" stroke="#7c3aed" stroke-width="1.8" />
            <circle cx="70" cy="70" r="4" fill="#7c3aed" />
            <rect
              x="90"
              y="65.5"
              width="66"
              height="9"
              rx="4.5"
              fill="url(#ocSilverMetal)"
              stroke="#312e81"
              stroke-width="1.6"
            />
            <path
              d="M132 74.5 V88 H140 V81 H147 V90 H155 V74.5"
              fill="url(#ocSilverMetal)"
              stroke="#312e81"
              stroke-width="1.6"
              stroke-linejoin="round"
            />
          </g>
        </svg>
      }

      @case ('personal-seal') {
        <svg class="oc-svg-object oc-svg-seal" viewBox="0 0 180 156" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="ocSealGrad" x1="56" y1="68" x2="124" y2="136">
              <stop offset="0%" stop-color="#8b5cf6" />
              <stop offset="55%" stop-color="#6d28d9" />
              <stop offset="100%" stop-color="#312e81" />
            </linearGradient>
            <linearGradient id="ocStampHandle" x1="74" y1="14" x2="106" y2="74">
              <stop offset="0%" stop-color="#e0e7ff" />
              <stop offset="45%" stop-color="#ffffff" />
              <stop offset="100%" stop-color="#94a3b8" />
            </linearGradient>
          </defs>
          <circle
            cx="90"
            cy="102"
            r="44"
            fill="#f5f3fc"
            stroke="#c4b5fd"
            stroke-width="1.6"
            stroke-dasharray="5 4"
          />
          <g class="oc-seal-mark">
            <circle
              cx="90"
              cy="102"
              r="34"
              fill="url(#ocSealGrad)"
              stroke="#ede9fe"
              stroke-width="2"
            />
            <circle cx="90" cy="102" r="27" stroke="#ddd6fe" stroke-width="1" opacity="0.7" />
            <path
              d="M78 102.5 L86.5 111 L103 93.5"
              stroke="#ffffff"
              stroke-width="3.2"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </g>
          <g class="oc-stamp-tool">
            <path
              d="M78 18 C78 11, 102 11, 102 18 L96 44 H84 Z"
              fill="url(#ocStampHandle)"
              stroke="#312e81"
              stroke-width="1.5"
            />
            <rect
              x="68"
              y="44"
              width="44"
              height="10"
              rx="5"
              fill="#292449"
              stroke="#c7d2fe"
              stroke-width="1.3"
            />
          </g>
        </svg>
      }

      @case ('guardian-lock') {
        <svg class="oc-svg-object oc-svg-lock" viewBox="0 0 180 156" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="ocLockBody" x1="48" y1="62" x2="132" y2="138">
              <stop offset="0%" stop-color="#312e81" />
              <stop offset="55%" stop-color="#292449" />
              <stop offset="100%" stop-color="#191534" />
            </linearGradient>
            <linearGradient id="ocLockShackle" x1="62" y1="22" x2="118" y2="66">
              <stop offset="0%" stop-color="#c7d2fe" />
              <stop offset="50%" stop-color="#ffffff" />
              <stop offset="100%" stop-color="#94a3b8" />
            </linearGradient>
          </defs>
          <circle cx="90" cy="84" r="62" fill="#f1effb" stroke="#d8d4ee" stroke-width="1.4" />
          <path
            class="oc-lock-shackle"
            d="M66 68 V46 C66 32, 114 32, 114 46 V68"
            stroke="url(#ocLockShackle)"
            stroke-width="8"
            stroke-linecap="round"
          />
          <rect
            x="50"
            y="66"
            width="80"
            height="64"
            rx="16"
            fill="url(#ocLockBody)"
            stroke="#c7d2fe"
            stroke-width="1.8"
          />
          <rect
            x="58"
            y="74"
            width="64"
            height="48"
            rx="10"
            stroke="#a5b4fc"
            stroke-width="1"
            opacity="0.4"
          />
          <circle cx="90" cy="94" r="9" fill="#7c3aed" stroke="#e0e7ff" stroke-width="1.8" />
          <path d="M90 103 V112" stroke="#e0e7ff" stroke-width="3" stroke-linecap="round" />
        </svg>
      }
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .oc-svg-crest {
      inline-size: 2.25rem;
      block-size: 2.25rem;
    }
    .oc-svg-object {
      inline-size: min(12.5rem, 100%);
      block-size: auto;
      overflow: visible;
    }
    .oc-letter-card {
      opacity: 0;
      transform: translateY(20px);
      transition:
        transform 680ms cubic-bezier(0.22, 1, 0.36, 1),
        opacity 480ms ease;
    }
    .oc-wax-seal {
      transform-origin: 110px 102px;
      transition:
        transform 620ms cubic-bezier(0.22, 1, 0.36, 1),
        opacity 450ms ease;
    }
    :host([data-action='envelope-opened']) .oc-wax-seal {
      transform: scale(0.45) translateY(-18px) rotate(-14deg);
      opacity: 0;
    }
    :host([data-action='envelope-opened']) .oc-letter-card {
      opacity: 1;
      transform: translateY(-20px);
    }
    .oc-key-rotate {
      transform-origin: 105px 70px;
      transition: transform 800ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    :host([data-action='key-unlocked']) .oc-key-rotate {
      transform: rotate(52deg) scale(1.06);
    }
    .oc-seal-mark {
      opacity: 0.22;
      transform-origin: 90px 102px;
      transform: scale(0.86);
      transition:
        transform 640ms cubic-bezier(0.22, 1, 0.36, 1),
        opacity 420ms ease;
    }
    .oc-stamp-tool {
      transform-origin: 90px 36px;
      transition: transform 620ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    :host([data-action='email-sealed']) .oc-stamp-tool {
      transform: translateY(34px) scale(0.95);
    }
    :host([data-action='email-sealed']) .oc-seal-mark {
      opacity: 1;
      transform: scale(1);
    }
    .oc-lock-shackle {
      transform-origin: 66px 66px;
      transition: transform 680ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    :host([data-action='guardian-unlocked']) .oc-lock-shackle {
      transform: translateY(-10px) rotate(-16deg);
    }
    @media (prefers-reduced-motion: no-preference) {
      .oc-pen-group {
        animation: oc-pen-glide 1350ms cubic-bezier(0.22, 1, 0.36, 1) 240ms both;
      }
      .oc-ink-flourish {
        stroke-dasharray: 180;
        stroke-dashoffset: 180;
        animation: oc-flourish-draw 1200ms cubic-bezier(0.22, 1, 0.36, 1) 360ms forwards;
      }
    }
    @keyframes oc-pen-glide {
      0% {
        opacity: 0;
        transform: translate(22px, -12px) rotate(-10deg);
      }
      100% {
        opacity: 1;
        transform: translate(0, 0) rotate(0deg);
      }
    }
    @keyframes oc-flourish-draw {
      to {
        stroke-dashoffset: 0;
      }
    }
  `,
})
export class BookArtwork {
  readonly kind = input.required<BookArtworkKind>();
  readonly action = input<ChapterAction>('idle');
  readonly tone = input<'foil' | 'ink'>('foil');
}
