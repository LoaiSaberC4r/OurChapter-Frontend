import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type LandingArtworkKind =
  'brand-mark' | 'print-qr' | 'wax-heart' | 'guardian-lock' | 'closed-book';

@Component({
  selector: 'oc-landing-artwork',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @switch (kind()) {
      @case ('brand-mark') {
        <svg aria-hidden="true" width="36" height="33" viewBox="0 0 42 38" fill="none">
          <path
            d="M21 11Q14 4 4 5V29Q14 28 21 35Q28 28 38 29V5Q28 4 21 11V35"
            stroke="#E0E7FF"
            stroke-linejoin="round"
            stroke-width="2.2"
          />
          <path d="M21 22Q10 15 14 11Q17 8 21 13Q25 8 28 11Q32 15 21 22" fill="#A5B4FC" />
        </svg>
      }
      @case ('print-qr') {
        <svg
          class="oc-art-svg"
          viewBox="0 0 320 240"
          fill="none"
          role="img"
          [attr.aria-label]="label() || null"
          [attr.aria-hidden]="label() ? null : 'true'"
        >
          <rect width="320" height="240" fill="#F4F2FC" />
          <rect
            x="20"
            y="20"
            width="280"
            height="200"
            rx="8"
            fill="#FFFFFF"
            stroke="#D5D1EA"
            stroke-width="1.5"
          />
          <rect x="36" y="36" width="148" height="114" rx="6" fill="#292449" />
          <circle cx="110" cy="96" r="18" fill="#FDE68A" opacity="0.92" />
          <path d="M36 118 Q110 104 184 118 L184 150 L36 150 Z" fill="#181330" />
          <rect x="36" y="164" width="110" height="8" rx="4" fill="#C7D2FE" />
          <rect x="36" y="180" width="84" height="6" rx="3" fill="#E2E0F0" />
          <rect
            x="206"
            y="128"
            width="76"
            height="76"
            rx="8"
            fill="#FAF9FF"
            stroke="#4338CA"
            stroke-width="1.5"
          />
          <rect x="216" y="138" width="18" height="18" rx="2" stroke="#292449" stroke-width="3" />
          <rect x="222" y="144" width="6" height="6" fill="#4338CA" />
          <rect x="254" y="138" width="18" height="18" rx="2" stroke="#292449" stroke-width="3" />
          <rect x="260" y="144" width="6" height="6" fill="#4338CA" />
          <rect x="216" y="176" width="18" height="18" rx="2" stroke="#292449" stroke-width="3" />
          <rect x="222" y="182" width="6" height="6" fill="#4338CA" />
          <rect x="244" y="164" width="8" height="8" fill="#7C3AED" />
          <rect x="258" y="176" width="12" height="12" fill="#292449" />
          <rect x="244" y="184" width="8" height="8" fill="#4338CA" />
          <rect x="206" y="42" width="72" height="8" rx="4" fill="#292449" />
          <rect x="206" y="58" width="58" height="6" rx="3" fill="#A5B4FC" />
          <rect x="206" y="72" width="66" height="6" rx="3" fill="#E2E0F0" />
        </svg>
      }
      @case ('wax-heart') {
        <svg aria-hidden="true" width="38" height="38" viewBox="0 0 36 36" fill="none">
          <circle
            cx="18"
            cy="18"
            r="13"
            stroke="#E0E7FF"
            stroke-opacity="0.65"
            stroke-width="1.2"
            stroke-dasharray="2 2"
          />
          <path
            d="M18 24.5C18 24.5 11 20 11 15.2C11 12.8 12.8 11 15 11C16.5 11 17.5 11.8 18 12.8C18.5 11.8 19.5 11 21 11C23.2 11 25 12.8 25 15.2C25 20 18 24.5 18 24.5Z"
            fill="#F8F7FF"
          />
        </svg>
      }
      @case ('guardian-lock') {
        <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none">
          <rect x="5" y="11" width="14" height="10" rx="2.2" stroke="#E0E7FF" stroke-width="1.8" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" stroke="#E0E7FF" stroke-width="1.8" />
          <circle cx="12" cy="16" r="1.4" fill="#A5B4FC" />
        </svg>
      }
      @case ('closed-book') {
        <svg aria-hidden="true" width="68" height="82" viewBox="0 0 68 82" fill="none">
          <defs>
            <linearGradient id="ocClosedCover" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#3A326C" />
              <stop offset="100%" stop-color="#1B1638" />
            </linearGradient>
          </defs>
          <rect
            x="6"
            y="4"
            width="56"
            height="74"
            rx="8"
            fill="url(#ocClosedCover)"
            stroke="#C7D2FE"
            stroke-opacity="0.4"
            stroke-width="1.4"
          />
          <line x1="16" y1="5" x2="16" y2="77" stroke="#A5B4FC" stroke-opacity="0.28" />
          <path d="M48 4H56V28L52 23L48 28V4Z" fill="#7C3AED" />
          <circle
            cx="36"
            cy="42"
            r="14"
            stroke="#E0E7FF"
            stroke-opacity="0.42"
            stroke-width="1.2"
          />
          <path
            d="M36 47C36 47 30 43.4 30 39.4C30 37.5 31.4 36 33.3 36C34.5 36 35.4 36.7 36 37.6C36.6 36.7 37.5 36 38.7 36C40.6 36 42 37.5 42 39.4C42 43.4 36 47 36 47Z"
            fill="#E0E7FF"
          />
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
    .oc-art-svg {
      display: block;
      inline-size: 100%;
      block-size: auto;
      border-radius: 6px;
    }
  `,
})
export class LandingArtwork {
  readonly kind = input.required<LandingArtworkKind>();
  readonly label = input('');
}
