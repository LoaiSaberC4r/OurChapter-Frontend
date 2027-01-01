import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  LucideCalendar,
  LucideChevronLeft,
  LucideChevronRight,
  LucideEye,
  LucideImage,
  LucideMapPin,
  LucidePlus,
  LucideSparkles,
} from '@lucide/angular';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import type { MemoryCardModel } from '@domains/workspace/index';
import { MotionPreferencesService } from '@shared/motion/motion';
import { LivingText } from '@shared/typography/living-text';
import { localPreview } from '@shared/ui/cards';
import { StateView } from '@shared/ui/feedback';
import { SanctuaryEmblem } from './sanctuary-emblem';

@Component({
  selector: 'oc-living-memory-wall',
  imports: [
    RouterLink,
    TranslatePipe,
    LivingText,
    StateView,
    SanctuaryEmblem,
    LucideCalendar,
    LucideChevronLeft,
    LucideChevronRight,
    LucideEye,
    LucideImage,
    LucideMapPin,
    LucidePlus,
    LucideSparkles,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="memory-wall oc-stack"
      aria-labelledby="recent-memories-heading"
      data-testid="memories-section"
    >
      <div class="wall-head">
        <div class="head-cluster">
          <oc-sanctuary-emblem kind="aperture" />
          <div class="head-titles">
            <oc-living-text
              tag="h2"
              headingId="recent-memories-heading"
              class="section-title"
              variant="display"
              reveal="curtain"
              [delayMs]="100"
              [durationMs]="1350"
              [text]="'workspace.recentMemoriesTitle' | t"
            />
            <oc-living-text
              class="wall-sub"
              variant="body"
              reveal="ink"
              [delayMs]="320"
              [durationMs]="1750"
              [text]="'workspace.recentMemoriesWhisper' | t"
            />
          </div>
        </div>
        <a routerLink="/app/memories" class="twilight-link">
          {{ 'workspace.recentMemoriesViewAll' | t }}
        </a>
      </div>

      @if (loading()) {
        <div class="skeleton-wall" aria-busy="true" [attr.aria-label]="'common.loading' | t">
          <div class="sk-spotlight"></div>
          <div class="sk-grid">
            <div class="sk-card"></div>
            <div class="sk-card"></div>
            <div class="sk-card"></div>
            <div class="sk-card"></div>
          </div>
        </div>
      } @else if (error()) {
        <oc-state
          state="error"
          [label]="'workspace.recentMemoriesUnavailable' | t"
          [actionLabel]="'workspace.retrySection' | t"
          (action)="retry.emit()"
        />
      } @else if (memories().length) {
        <div class="wall-layout" [class.single]="memories().length === 1">
          <!-- Photo-Reactive Ambilight Featured Spotlight Print -->
          @if (activeMemory(); as featured) {
            <article class="spotlight-stage" data-testid="memory-spotlight">
              @if (previewOf(featured.primary); as glowSrc) {
                <img class="spotlight-ambilight" [src]="glowSrc" alt="" aria-hidden="true" />
              }

              <div class="spotlight-bar">
                <span class="spotlight-kicker">
                  <svg class="kicker-spark" lucideSparkles [size]="14" aria-hidden="true"></svg>
                  {{ 'workspace.spotlightLabel' | t }}
                </span>
                @if (memories().length > 1) {
                  <div class="spotlight-nav">
                    <span class="spotlight-count">
                      {{
                        'workspace.spotlightCounter'
                          | t
                            : {
                                current: i18n.number(activeIndex() + 1),
                                total: i18n.number(memories().length),
                              }
                      }}
                    </span>
                    <button
                      type="button"
                      class="step-btn"
                      data-testid="spotlight-prev"
                      [attr.aria-label]="'workspace.spotlightPrev' | t"
                      (click)="step(-1)"
                    >
                      @if (motion.isRtl()) {
                        <svg lucideChevronRight [size]="18" aria-hidden="true"></svg>
                      } @else {
                        <svg lucideChevronLeft [size]="18" aria-hidden="true"></svg>
                      }
                    </button>
                    <button
                      type="button"
                      class="step-btn"
                      data-testid="spotlight-next"
                      [attr.aria-label]="'workspace.spotlightNext' | t"
                      (click)="step(1)"
                    >
                      @if (motion.isRtl()) {
                        <svg lucideChevronLeft [size]="18" aria-hidden="true"></svg>
                      } @else {
                        <svg lucideChevronRight [size]="18" aria-hidden="true"></svg>
                      }
                    </button>
                  </div>
                }
              </div>

              @for (item of [featured]; track item.id) {
                <div class="spotlight-frame">
                  <button
                    type="button"
                    class="spotlight-photo-btn"
                    [attr.aria-label]="item.title"
                    (click)="openMemory.emit(item.id)"
                  >
                    @if (previewOf(item.primary); as src) {
                      <img
                        class="spotlight-img"
                        [src]="src"
                        [alt]="memoryAlt(item)"
                        (error)="markFailed(src)"
                      />
                    } @else {
                      <span class="spotlight-placeholder" aria-hidden="true">
                        <svg lucideImage [size]="38"></svg>
                      </span>
                    }
                    <span class="spotlight-glint" aria-hidden="true"></span>
                  </button>

                  <div class="spotlight-caption">
                    <div class="caption-text">
                      <oc-living-text
                        class="spotlight-title"
                        tag="span"
                        variant="cinematic"
                        reveal="ink"
                        [delayMs]="180"
                        [durationMs]="1550"
                        [replayKey]="replayTick()"
                        [text]="item.title"
                      />
                      <div class="caption-meta">
                        <span class="meta-chip">
                          <svg lucideCalendar [size]="14" aria-hidden="true"></svg>
                          <bdi>{{ formatCivil(item.date) }}</bdi>
                        </span>
                        @if (item.location) {
                          <span class="meta-chip">
                            <svg lucideMapPin [size]="14" aria-hidden="true"></svg>
                            <bdi>{{ item.location }}</bdi>
                          </span>
                        }
                      </div>
                    </div>

                    <button type="button" class="spotlight-open" (click)="openMemory.emit(item.id)">
                      <svg lucideEye [size]="16" aria-hidden="true"></svg>
                      <span>{{ 'workspace.spotlightOpen' | t }}</span>
                    </button>
                  </div>
                </div>
              }
            </article>
          }

          <!-- Smoked Velvet Archival Print Collage -->
          @if (memories().length > 1) {
            <div class="prints-grid">
              @for (item of memories(); track item.id; let idx = $index) {
                <div
                  class="print-card"
                  [class.is-featured]="activeIndex() === idx"
                  [style.--print-i]="idx"
                >
                  <button
                    type="button"
                    class="print-btn"
                    [attr.aria-current]="activeIndex() === idx ? 'true' : null"
                    (mouseenter)="preview(idx)"
                    (focus)="preview(idx)"
                    (click)="openMemory.emit(item.id)"
                  >
                    <span class="print-mat">
                      @if (previewOf(item.primary); as src) {
                        <img
                          class="print-img"
                          [src]="src"
                          [alt]="memoryAlt(item)"
                          loading="lazy"
                          (error)="markFailed(src)"
                        />
                      } @else {
                        <span class="print-placeholder" aria-hidden="true">
                          <svg lucideImage [size]="24"></svg>
                        </span>
                      }
                      <span class="print-sheen" aria-hidden="true"></span>
                    </span>
                    <span class="print-info">
                      <bdi class="print-title">{{ item.title }}</bdi>
                      <small class="print-meta"
                        ><bdi>{{ memoryMeta(item) }}</bdi></small
                      >
                    </span>
                  </button>
                </div>
              }
            </div>
          }
        </div>
      } @else {
        <div class="empty-sanctuary">
          <div class="empty-icon" aria-hidden="true">
            <svg lucideImage [size]="30"></svg>
          </div>
          <p>{{ 'workspace.recentMemoriesEmpty' | t }}</p>
          <a routerLink="/app/memories/new" class="spotlight-open">
            <svg lucidePlus [size]="16" aria-hidden="true"></svg>
            {{ 'workspace.recentMemoriesEmptyCta' | t }}
          </a>
        </div>
      }
    </section>
  `,
  styleUrl: './living-memory-wall.scss',
})
export class LivingMemoryWall {
  protected readonly i18n = inject(I18n);
  protected readonly motion = inject(MotionPreferencesService);

  readonly memories = input.required<readonly MemoryCardModel[]>();
  readonly loading = input(false);
  readonly error = input(false);
  readonly photoUrls = input<Readonly<Record<string, string>>>({});

  readonly openMemory = output<string>();
  readonly retry = output<void>();

  private readonly rawIndex = signal(0);
  private readonly failedUrls = signal<ReadonlySet<string>>(new Set());
  protected readonly replayTick = signal(0);

  protected readonly activeIndex = computed(() => {
    const count = this.memories().length;
    if (!count) return 0;
    return Math.min(Math.max(0, this.rawIndex()), count - 1);
  });

  protected readonly activeMemory = computed(() => this.memories()[this.activeIndex()] ?? null);

  protected preview(index: number) {
    if (index === this.activeIndex()) return;
    this.rawIndex.set(index);
    this.replayTick.update((n) => n + 1);
  }

  protected step(delta: number) {
    const count = this.memories().length;
    if (count < 2) return;
    const next = (this.activeIndex() + delta + count) % count;
    this.rawIndex.set(next);
    this.replayTick.update((n) => n + 1);
  }

  protected previewOf(assetId: string | null | undefined): string | null {
    if (!assetId) return null;
    const url = this.photoUrls()[assetId] ?? '';
    if (!url || this.failedUrls().has(url)) return null;
    return localPreview(url);
  }

  protected markFailed(url: string) {
    this.failedUrls.update((set) => {
      const next = new Set(set);
      next.add(url);
      return next;
    });
  }

  protected formatCivil(value: string): string {
    try {
      return this.i18n.civil(value);
    } catch {
      return value;
    }
  }

  protected memoryMeta(item: MemoryCardModel): string {
    const date = this.formatCivil(item.date);
    return item.location ? `${date} · ${item.location}` : date;
  }

  protected memoryAlt(item: MemoryCardModel): string {
    return this.i18n.t('workspace.recentMemoriesPhotoAlt', { title: item.title });
  }
}
