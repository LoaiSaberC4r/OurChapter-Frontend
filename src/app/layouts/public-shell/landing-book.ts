import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { I18n, TranslatePipe, type MessageKey } from '@core/i18n/i18n';
import { MotionPreferencesService } from '@shared/motion/motion';
import { PageCurlOverlay, type PageCurlEvent } from '@shared/motion/page-curl';
import { LivingText } from '@shared/typography/living-text';
import { LandingArtwork } from './landing-artwork';

type BookTheme = 'midnight' | 'journey' | 'print';

interface BookSpread {
  readonly id: number;
  readonly kickerKey: MessageKey;
  readonly titleKey: MessageKey;
  readonly descKey: MessageKey;
  readonly noteKey: MessageKey;
  readonly image: string | null;
  readonly altKey: MessageKey;
  readonly chips: readonly MessageKey[];
}

const SPREADS = [
  {
    id: 0,
    kickerKey: 'common.landingBookP0Kicker',
    titleKey: 'common.landingBookP0Title',
    descKey: 'common.landingBookP0Desc',
    noteKey: 'common.landingBookP0Note',
    image: 'assets/auth/memory-sunset.webp',
    altKey: 'common.landingHeroPhoto1Alt',
    chips: ['common.landingBookP0C1', 'common.landingBookP0C2', 'common.landingBookP0C3'],
  },
  {
    id: 1,
    kickerKey: 'common.landingBookP1Kicker',
    titleKey: 'common.landingBookP1Title',
    descKey: 'common.landingBookP1Desc',
    noteKey: 'common.landingBookP1Note',
    image: 'assets/auth/memory-lanterns.webp',
    altKey: 'common.landingHeroPhoto3Alt',
    chips: ['common.landingBookP1C1', 'common.landingBookP1C2', 'common.landingBookP1C3'],
  },
  {
    id: 2,
    kickerKey: 'common.landingBookP2Kicker',
    titleKey: 'common.landingBookP2Title',
    descKey: 'common.landingBookP2Desc',
    noteKey: 'common.landingBookP2Note',
    image: null,
    altKey: 'common.landingBookPrintAlt',
    chips: ['common.landingBookP2C1', 'common.landingBookP2C2', 'common.landingBookP2C3'],
  },
] as const satisfies readonly BookSpread[];

const FIRST_SPREAD: BookSpread = SPREADS[0];

const THEME_LABELS: Record<BookTheme, MessageKey> = {
  midnight: 'common.landingBookEditionMidnight',
  journey: 'common.landingBookEditionJourney',
  print: 'common.landingBookEditionPrint',
};

@Component({
  selector: 'oc-landing-book',
  imports: [TranslatePipe, PageCurlOverlay, LandingArtwork, LivingText],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bk-inner" [class.is-inview]="inView() || reduced()">
      <div class="bk-top" [style.transform]="headerTransform()">
        <header class="bk-header">
          <p class="bk-eyebrow bk-reveal bk-d1">{{ 'common.landingBookEyebrow' | t }}</p>
          <h2 id="book-heading" class="bk-reveal bk-d2">
            <oc-living-text
              tag="span"
              variant="inherit"
              reveal="curtain"
              [delayMs]="120"
              [durationMs]="1350"
              [text]="'common.landingBookTitle' | t"
            />
          </h2>
          <p class="bk-subtitle bk-reveal bk-d3">
            <oc-living-text
              tag="span"
              variant="inherit"
              reveal="ink"
              [delayMs]="340"
              [durationMs]="1800"
              [text]="'common.landingBookSubtitle' | t"
            />
          </p>
        </header>

        <div
          class="bk-themes bk-reveal bk-d3"
          role="group"
          [attr.aria-label]="'common.landingBookThemeLabel' | t"
        >
          <button
            type="button"
            class="bk-theme-btn"
            [class.is-active]="theme() === 'midnight'"
            [attr.aria-pressed]="theme() === 'midnight'"
            data-testid="landing-book-theme-midnight"
            (click)="selectTheme('midnight', 0)"
          >
            {{ 'common.landingBookThemeMidnight' | t }}
          </button>
          <button
            type="button"
            class="bk-theme-btn"
            [class.is-active]="theme() === 'journey'"
            [attr.aria-pressed]="theme() === 'journey'"
            data-testid="landing-book-theme-journey"
            (click)="selectTheme('journey', 1)"
          >
            {{ 'common.landingBookThemeJourney' | t }}
          </button>
          <button
            type="button"
            class="bk-theme-btn"
            [class.is-active]="theme() === 'print'"
            [attr.aria-pressed]="theme() === 'print'"
            data-testid="landing-book-theme-print"
            (click)="selectTheme('print', 2)"
          >
            {{ 'common.landingBookThemePrint' | t }}
          </button>
        </div>
      </div>

      <div class="bk-stage-3d" (keydown)="onKeydown($event)">
        <div class="bk-hardcover" [attr.data-theme]="theme()" [style.transform]="coverTransform()">
          <div class="bk-ribbon" aria-hidden="true"></div>

          <div class="bk-spread-wrap">
            <div class="bk-spine" aria-hidden="true"></div>
            @if (!reduced()) {
              <div
                class="bk-light-sweep"
                [style.transform]="sweepTransform()"
                aria-hidden="true"
              ></div>
            }
            <oc-page-curl-overlay [curl]="curl()" />

            <div class="bk-spread">
              <div class="bk-page bk-page-art">
                <div class="bk-page-meta">
                  <span class="bk-kicker">{{ spread().kickerKey | t }}</span>
                  <span class="bk-edition">{{ editionLabelKey() | t }}</span>
                </div>

                <div class="bk-visual-frame" [style.transform]="visualTransform()">
                  @if (spread().image; as src) {
                    <img
                      [src]="src"
                      [alt]="spread().altKey | t"
                      width="360"
                      height="270"
                      decoding="async"
                    />
                  } @else {
                    <oc-landing-artwork kind="print-qr" [label]="spread().altKey | t" />
                  }
                </div>

                <div [style.transform]="noteTransform()">
                  <oc-living-text
                    class="bk-hand-note"
                    [text]="spread().noteKey | t"
                    variant="handwritten"
                    reveal="ink"
                    [replayKey]="noteReplay()"
                  />
                </div>
              </div>

              <div class="bk-page bk-page-copy">
                <div class="bk-copy-body">
                  <div class="bk-folio-row">
                    <span>{{ pageCounter() }}</span>
                    <span>{{ 'common.landingBookBrandStamp' | t }}</span>
                  </div>
                  <h3>{{ spread().titleKey | t }}</h3>
                  <p class="bk-desc">{{ spread().descKey | t }}</p>
                  <div class="bk-chips">
                    @for (chip of spread().chips; track chip) {
                      <span class="bk-chip">{{ chip | t }}</span>
                    }
                  </div>
                </div>

                <div class="bk-controls">
                  <div class="bk-btn-pair">
                    <button
                      type="button"
                      class="bk-nav-btn bk-nav-prev"
                      data-testid="landing-book-prev"
                      (click)="turn(-1)"
                    >
                      {{ 'common.landingBookTurnPrev' | t }}
                    </button>
                    <button
                      type="button"
                      class="bk-nav-btn bk-nav-next"
                      data-testid="landing-book-next"
                      (click)="turn(1)"
                    >
                      {{ 'common.landingBookTurnNext' | t }}
                    </button>
                  </div>

                  <div class="bk-dots" aria-hidden="true">
                    @for (item of spreads; track item.id) {
                      <span class="bk-dot" [class.is-active]="pageIndex() === item.id"></span>
                    }
                  </div>
                </div>

                <button
                  type="button"
                  class="bk-corner"
                  data-testid="landing-book-corner"
                  [attr.aria-label]="'common.landingBookCornerLabel' | t"
                  [attr.title]="'common.landingBookCornerLabel' | t"
                  (click)="turn(1)"
                >
                  <span class="bk-corner-fold" aria-hidden="true"></span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <p class="oc-sr" role="status" aria-live="polite">
        {{ pageCounter() }} — {{ spread().titleKey | t }}
      </p>
    </div>
  `,
  styleUrl: './landing-book.scss',
})
export class LandingBookSection {
  private readonly i18n = inject(I18n);
  private readonly motion = inject(MotionPreferencesService);

  readonly scrollProgress = input(0.5);
  readonly scrollOffset = input(0);
  readonly inView = input(true);
  readonly replayKey = input(0);
  readonly reduced = input(false);

  protected readonly spreads = SPREADS;
  protected readonly theme = signal<BookTheme>('midnight');
  protected readonly pageIndex = signal(0);
  protected readonly curl = signal<PageCurlEvent | null>(null);
  private curlSeq = 0;
  private lastArrivalReplay = 0;

  protected readonly spread = computed<BookSpread>(() => SPREADS[this.pageIndex()] ?? FIRST_SPREAD);
  protected readonly editionLabelKey = computed(() => THEME_LABELS[this.theme()]);
  protected readonly noteReplay = computed(() => this.replayKey() * 10 + this.pageIndex());
  protected readonly pageCounter = computed(() =>
    this.i18n.t('common.landingBookPageCounter', {
      current: this.pageIndex() + 1,
      total: SPREADS.length,
    }),
  );

  protected readonly headerTransform = computed(() => {
    if (this.reduced()) return 'none';
    const d = this.scrollOffset();
    return `translate3d(0, ${(d * -24).toFixed(1)}px, 0)`;
  });

  // Dramatic bi-directional 3D hardcover book tilt & rise responding to scroll UP and DOWN!
  protected readonly coverTransform = computed(() => {
    if (this.reduced()) return 'none';
    const d = this.scrollOffset();
    const absD = Math.abs(d);
    const tiltX = d * -22;
    const tiltY = d * 5.5;
    const scale = 1 - absD * 0.095;
    const shiftY = d * -46;
    return `translate3d(0, ${shiftY.toFixed(1)}px, 0) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
  });

  protected readonly visualTransform = computed(() => {
    if (this.reduced()) return 'none';
    const d = this.scrollOffset();
    return `translate3d(0, ${(d * -14).toFixed(1)}px, 0) rotate(${(d * -2.2).toFixed(2)}deg)`;
  });

  protected readonly noteTransform = computed(() => {
    if (this.reduced()) return 'none';
    const d = this.scrollOffset();
    return `translate3d(${(d * 18).toFixed(1)}px, 0, 0)`;
  });

  protected readonly sweepTransform = computed(() => {
    const x = -115 + this.scrollProgress() * 240;
    return `translateX(${x.toFixed(1)}%)`;
  });

  constructor() {
    // Automatically sweep a living curved page flutter when scrolling into the book section!
    effect(() => {
      const arrival = this.replayKey();
      if (this.reduced() || arrival === 0 || arrival === this.lastArrivalReplay) return;
      this.lastArrivalReplay = arrival;
      this.triggerCurl(true);
    });
  }

  protected selectTheme(nextTheme: BookTheme, targetSpread: number) {
    this.theme.set(nextTheme);
    const forward = targetSpread >= this.pageIndex();
    this.pageIndex.set(targetSpread);
    this.triggerCurl(forward);
  }

  protected turn(delta: number) {
    const len = SPREADS.length;
    this.pageIndex.set((this.pageIndex() + delta + len) % len);
    this.triggerCurl(delta > 0);
  }

  protected onKeydown(event: KeyboardEvent) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const rtl = this.motion.isRtl();
    const forward = rtl ? event.key === 'ArrowLeft' : event.key === 'ArrowRight';
    this.turn(forward ? 1 : -1);
  }

  private triggerCurl(forward: boolean) {
    this.curlSeq += 1;
    this.curl.set({ seq: this.curlSeq, direction: forward ? 'forward' : 'backward' });
  }
}
