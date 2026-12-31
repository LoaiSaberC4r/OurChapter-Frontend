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
    accent: 'rgb(192 112 134 / 30%)',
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
    accent: 'rgb(165 180 252 / 28%)',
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
    accent: 'rgb(245 158 11 / 24%)',
  },
] as const satisfies readonly TimelineMilestone[];

const FIRST_MILESTONE: TimelineMilestone = MILESTONES[0];

@Component({
  selector: 'oc-landing-timeline',
  imports: [TranslatePipe, LivingText, LucideHeart],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="tl-inner">
      <header class="tl-header">
        <p class="tl-eyebrow">{{ 'common.landingTimelineEyebrow' | t }}</p>
        <h2 id="timeline-heading">{{ 'common.landingTimelineTitle' | t }}</h2>
        <p class="tl-subtitle">{{ 'common.landingTimelineSubtitle' | t }}</p>
      </header>

      <div class="tl-grid">
        <div class="tl-rail" role="group" [attr.aria-label]="'common.landingTimelineListLabel' | t">
          <div class="tl-track" aria-hidden="true">
            <div class="tl-fill" [style.transform]="'scaleY(' + fillScale() + ')'"></div>
          </div>
          <div class="tl-orb" [style.top]="orbPercent() + '%'" aria-hidden="true"></div>

          @for (item of milestones; track item.id) {
            <button
              type="button"
              class="tl-node"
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

        <article class="tl-stage" [style.transform]="stageTransform()" aria-live="polite">
          <div class="tl-spotlight" [style.background]="active().accent" aria-hidden="true"></div>

          <div class="tl-stage-grid">
            <figure class="tl-print">
              <img
                [src]="active().image"
                [alt]="active().altKey | t"
                width="360"
                height="270"
                loading="lazy"
                decoding="async"
              />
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

              @for (item of [active()]; track item.id) {
                <oc-living-text
                  class="tl-quote"
                  [text]="item.quoteKey | t"
                  variant="handwritten"
                  reveal="ink"
                  tag="blockquote"
                />
              }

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
  `,
  styleUrl: './landing-timeline.scss',
})
export class LandingTimelineSection {
  readonly scrollProgress = input(0.3);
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

  protected readonly fillScale = computed(() => {
    if (this.reduced()) return 1;
    const raw = (this.scrollProgress() - 0.12) / 0.56;
    return Math.max(0.12, Math.min(1, raw));
  });

  protected readonly orbPercent = computed(() => {
    const idx = this.activeIndex();
    return idx === 0 ? 15 : idx === 1 ? 49 : 83;
  });

  protected readonly stageTransform = computed(() => {
    if (this.reduced()) return 'none';
    const drift = (0.5 - this.scrollProgress()) * 24;
    return `translate3d(0, ${drift.toFixed(1)}px, 0)`;
  });

  constructor() {
    effect(() => {
      if (this.reduced() || this.lockedByUser()) return;
      const p = this.scrollProgress();
      if (p < 0.2 || p > 0.82) return;
      const next = p < 0.42 ? 0 : p < 0.6 ? 1 : 2;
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
