import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { LucideHeart } from '@lucide/angular';
import { TranslatePipe, type MessageKey } from '@core/i18n/i18n';
import { LivingText } from '@shared/typography/living-text';

interface TimelineMilestone {
  readonly id: number;
  readonly image: string;
  readonly altKey: MessageKey;
  readonly dateKey: MessageKey;
  readonly isoKey: MessageKey;
  readonly badgeKey: MessageKey;
  readonly categoryKey: MessageKey;
  readonly titleKey: MessageKey;
  readonly placeKey: MessageKey;
  readonly metaKey: MessageKey;
  readonly quoteKey: MessageKey;
  readonly storyKey: MessageKey;
  readonly accent: string;
}

const MILESTONES = [
  {
    id: 0,
    image: 'assets/auth/memory-sunset.webp',
    altKey: 'common.landingHeroPhoto1Alt',
    dateKey: 'common.landingTl0Date',
    isoKey: 'common.landingTl0Iso',
    badgeKey: 'common.landingTl0Badge',
    categoryKey: 'common.landingTl0Category',
    titleKey: 'common.landingTl0Title',
    placeKey: 'common.landingTl0Place',
    metaKey: 'common.landingTl0Meta',
    quoteKey: 'common.landingTl0Quote',
    storyKey: 'common.landingTl0Story',
    accent: 'rgb(212 118 142 / 34%)',
  },
  {
    id: 1,
    image: 'assets/auth/memory-morning.webp',
    altKey: 'common.landingHeroPhoto2Alt',
    dateKey: 'common.landingTl1Date',
    isoKey: 'common.landingTl1Iso',
    badgeKey: 'common.landingTl1Badge',
    categoryKey: 'common.landingTl1Category',
    titleKey: 'common.landingTl1Title',
    placeKey: 'common.landingTl1Place',
    metaKey: 'common.landingTl1Meta',
    quoteKey: 'common.landingTl1Quote',
    storyKey: 'common.landingTl1Story',
    accent: 'rgb(165 180 252 / 32%)',
  },
  {
    id: 2,
    image: 'assets/auth/memory-lanterns.webp',
    altKey: 'common.landingHeroPhoto3Alt',
    dateKey: 'common.landingTl2Date',
    isoKey: 'common.landingTl2Iso',
    badgeKey: 'common.landingTl2Badge',
    categoryKey: 'common.landingTl2Category',
    titleKey: 'common.landingTl2Title',
    placeKey: 'common.landingTl2Place',
    metaKey: 'common.landingTl2Meta',
    quoteKey: 'common.landingTl2Quote',
    storyKey: 'common.landingTl2Story',
    accent: 'rgb(245 158 11 / 28%)',
  },
] as const satisfies readonly TimelineMilestone[];

const FIRST_MILESTONE: TimelineMilestone = MILESTONES[0];

@Component({
  selector: 'oc-landing-timeline',
  imports: [TranslatePipe, LivingText, LucideHeart],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="tl-inner" [class.is-inview]="inView() || reduced()">
      <header class="tl-header" [style.transform]="headerTransform()">
        <p class="tl-eyebrow tl-reveal tl-d1">{{ 'common.landingTimelineEyebrow' | t }}</p>
        <h2 id="timeline-heading" class="tl-reveal tl-d2">
          <oc-living-text
            tag="span"
            variant="inherit"
            reveal="curtain"
            [delayMs]="120"
            [durationMs]="1350"
            [text]="'common.landingTimelineTitle' | t"
          />
        </h2>
        <p class="tl-subtitle tl-reveal tl-d3">
          <oc-living-text
            tag="span"
            variant="inherit"
            reveal="ink"
            [delayMs]="340"
            [durationMs]="1800"
            [text]="'common.landingTimelineSubtitle' | t"
          />
        </p>
      </header>

      <div class="tl-grid">
        <div class="tl-rail" role="group" [attr.aria-label]="'common.landingTimelineListLabel' | t">
          <div class="tl-track" aria-hidden="true">
            <div class="tl-fill" [style.transform]="'scaleY(' + fillScale() + ')'"></div>
          </div>
          <div class="tl-flare" [style.top]="fillPercent() + '%'" aria-hidden="true"></div>
          <div class="tl-orb" [style.top]="orbPercent() + '%'" aria-hidden="true"></div>

          @for (item of milestones; track item.id) {
            <button
              type="button"
              class="tl-node tl-slide"
              [style.--node-delay]="item.id * 110 + 'ms'"
              [class.is-active]="activeIndex() === item.id"
              [attr.aria-pressed]="activeIndex() === item.id"
              [attr.data-testid]="'landing-tl-' + item.id"
              (click)="selectManual(item.id)"
            >
              <span class="tl-node-top">
                <span class="tl-node-date">{{ item.dateKey | t }}</span>
                <span class="tl-node-pill">{{ item.badgeKey | t }}</span>
              </span>
              <span class="tl-node-title">{{ item.titleKey | t }}</span>
              <span class="tl-node-meta">{{ item.metaKey | t }}</span>
            </button>
          }
        </div>

        <div class="tl-stage-wrap">
          <article class="tl-stage" [style.transform]="stageTransform()" aria-live="polite">
            <div
              class="tl-spotlight"
              [style.background]="active().accent"
              [style.transform]="spotlightTransform()"
              aria-hidden="true"
            ></div>

            <div class="tl-stage-grid">
              <figure class="tl-print" [style.transform]="photoTransform()">
                <div class="tl-print-media">
                  @for (photo of milestones; track photo.id) {
                    <img
                      [src]="photo.image"
                      [alt]="active().id === photo.id ? (photo.altKey | t) : ''"
                      [attr.aria-hidden]="active().id === photo.id ? null : 'true'"
                      [class.is-shown]="active().id === photo.id"
                      width="360"
                      height="270"
                      decoding="async"
                    />
                  }
                </div>
                <figcaption class="tl-print-cap">
                  <span class="tl-print-place">{{ active().placeKey | t }}</span>
                  <span class="tl-print-iso" dir="ltr">{{ active().isoKey | t }}</span>
                </figcaption>
              </figure>

              <div class="tl-narrative">
                <div class="tl-badges">
                  <span class="tl-badge-primary">{{ active().badgeKey | t }}</span>
                  <span class="tl-badge-cat">{{ active().categoryKey | t }}</span>
                </div>

                <h3>{{ active().titleKey | t }}</h3>

                <div [style.transform]="quoteTransform()">
                  <oc-living-text
                    class="tl-quote"
                    [text]="active().quoteKey | t"
                    variant="handwritten"
                    reveal="ink"
                    [replayKey]="quoteReplay()"
                    tag="blockquote"
                  />
                </div>

                <p class="tl-story">{{ active().storyKey | t }}</p>

                <div class="tl-fav-row">
                  <button
                    type="button"
                    class="tl-fav-btn"
                    [class.is-fav]="isFavorite()"
                    [attr.aria-pressed]="isFavorite()"
                    data-testid="landing-tl-fav"
                    (click)="toggleFavorite()"
                  >
                    <svg
                      lucideHeart
                      [size]="17"
                      [attr.fill]="isFavorite() ? 'currentColor' : 'none'"
                      aria-hidden="true"
                    ></svg>
                    <span>{{
                      (isFavorite() ? 'common.landingFavSaved' : 'common.landingFavAdd') | t
                    }}</span>
                  </button>
                  @if (isFavorite()) {
                    <span class="tl-fav-hint">{{ 'common.landingFavHint' | t }}</span>
                  }
                </div>
              </div>
            </div>
          </article>
        </div>
      </div>
    </div>
  `,
  styleUrl: './landing-timeline.scss',
})
export class LandingTimelineSection {
  readonly scrollProgress = input(0.3);
  readonly scrollOffset = input(0);
  readonly inView = input(true);
  readonly replayKey = input(0);
  readonly reduced = input(false);
  readonly manualPick = output<void>();

  protected readonly milestones = MILESTONES;
  protected readonly activeIndex = signal(0);
  private readonly lockedByUser = signal(false);
  private readonly favorites = signal<ReadonlySet<number>>(new Set());

  protected readonly active = computed<TimelineMilestone>(
    () => MILESTONES[this.activeIndex()] ?? FIRST_MILESTONE,
  );
  protected readonly isFavorite = computed(() => this.favorites().has(this.activeIndex()));
  protected readonly quoteReplay = computed(() => this.replayKey() * 10 + this.activeIndex());

  protected readonly fillScale = computed(() => {
    if (this.reduced()) return 1;
    const raw = (this.scrollProgress() - 0.1) / 0.62;
    return Math.max(0.08, Math.min(1, raw));
  });

  protected readonly fillPercent = computed(() => Math.round(8 + this.fillScale() * 84));

  protected readonly orbPercent = computed(() => {
    const idx = this.activeIndex();
    return idx === 0 ? 15 : idx === 1 ? 49 : 83;
  });

  protected readonly headerTransform = computed(() => {
    if (this.reduced()) return 'none';
    const d = this.scrollOffset();
    return `translate3d(0, ${(d * -24).toFixed(1)}px, 0)`;
  });

  protected readonly stageTransform = computed(() => {
    if (this.reduced()) return 'none';
    const d = this.scrollOffset();
    return `translate3d(0, ${(d * -52).toFixed(1)}px, 0) rotateX(${(d * 6.5).toFixed(2)}deg) scale(${(1 - Math.abs(d) * 0.045).toFixed(3)})`;
  });

  protected readonly photoTransform = computed(() => {
    if (this.reduced()) return 'none';
    const d = this.scrollOffset();
    return `translate3d(0, ${(d * -22).toFixed(1)}px, 0) rotate(${(d * -5.2).toFixed(2)}deg)`;
  });

  protected readonly quoteTransform = computed(() => {
    if (this.reduced()) return 'none';
    const d = this.scrollOffset();
    return `translate3d(${(d * 18).toFixed(1)}px, ${(d * -10).toFixed(1)}px, 0)`;
  });

  protected readonly spotlightTransform = computed(() => {
    if (this.reduced()) return 'none';
    const d = this.scrollOffset();
    return `translate3d(${(d * -36).toFixed(1)}px, ${(d * 28).toFixed(1)}px, 0) scale(${(1.15 - Math.abs(d) * 0.25).toFixed(3)})`;
  });

  constructor() {
    effect(() => {
      if (this.reduced() || this.lockedByUser()) return;
      const p = this.scrollProgress();
      if (p < 0.16 || p > 0.86) return;
      const next = p < 0.4 ? 0 : p < 0.62 ? 1 : 2;
      if (next !== this.activeIndex()) {
        this.activeIndex.set(next);
      }
    });
  }

  protected selectManual(index: number) {
    this.lockedByUser.set(true);
    this.activeIndex.set(index);
    this.manualPick.emit();
  }

  protected toggleFavorite() {
    const idx = this.activeIndex();
    const copy = new Set(this.favorites());
    if (copy.has(idx)) copy.delete(idx);
    else copy.add(idx);
    this.favorites.set(copy);
  }
}
