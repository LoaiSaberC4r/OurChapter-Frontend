import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideCalendar, LucideCompass, LucideImage } from '@lucide/angular';
import { I18n, TranslatePipe, type MessageKey } from '@core/i18n/i18n';
import type { JourneyStatsModel, MemoryCardModel } from '@domains/workspace/index';
import { MotionPreferencesService } from '@shared/motion/motion';
import { LivingText } from '@shared/typography/living-text';
import { localPreview } from '@shared/ui/cards';
import { StateView } from '@shared/ui/feedback';
import { SanctuaryEmblem } from './sanctuary-emblem';

interface ConstellationNode {
  readonly id: string;
  readonly labelKey: MessageKey;
  readonly value: number;
  readonly x: string;
  readonly y: string;
  readonly highlight: boolean;
}

function bezierPoint(t: number): { x: string; y: string } {
  const u = 1 - t;
  const x = u * u * 44 + 2 * u * t * 340 + t * t * 636;
  const y = u * u * 78 + 2 * u * t * 8 + t * t * 78;
  return { x: x.toFixed(1), y: y.toFixed(1) };
}

@Component({
  selector: 'oc-journey-constellation',
  imports: [
    RouterLink,
    TranslatePipe,
    LivingText,
    StateView,
    SanctuaryEmblem,
    LucideCalendar,
    LucideCompass,
    LucideImage,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="journey-band oc-stack"
      aria-labelledby="journey-heading"
      data-testid="journey-section"
    >
      <div class="band-head">
        <div class="head-cluster">
          <oc-sanctuary-emblem kind="astrolabe" />
          <div class="head-copy">
            <oc-living-text
              tag="h2"
              headingId="journey-heading"
              class="section-title"
              variant="display"
              reveal="curtain"
              [delayMs]="100"
              [durationMs]="1350"
              [text]="'workspace.journeyTitle' | t"
            />
            <oc-living-text
              class="band-sub"
              variant="body"
              reveal="ink"
              [delayMs]="320"
              [durationMs]="1750"
              [text]="'workspace.journeyWhisper' | t"
            />
          </div>
        </div>
        <a routerLink="/app/journey" class="twilight-link">
          <svg lucideCompass [size]="16" aria-hidden="true"></svg>
          <span>{{ 'workspace.journeyOpenAll' | t }}</span>
        </a>
      </div>

      @if (loading()) {
        <oc-state state="loading" [label]="'common.loading' | t" />
      } @else if (error()) {
        <oc-state
          state="error"
          [label]="'workspace.journeyUnavailable' | t"
          [actionLabel]="'workspace.retrySection' | t"
          (action)="retry.emit()"
        />
      } @else if (stats()) {
        <!-- Living Celestial Journey Constellation -->
        <div
          class="constellation-card"
          [class.is-revealed]="revealed() || motion.reduced()"
          role="region"
          [attr.aria-label]="'workspace.constellationAria' | t"
        >
          <svg class="arc-svg" viewBox="0 0 680 96" aria-hidden="true">
            <defs>
              <linearGradient id="ocJourneyArc" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stop-color="#818cf8" stop-opacity="0.45" />
                <stop offset="50%" stop-color="#fde68a" stop-opacity="0.98" />
                <stop offset="100%" stop-color="#a78bfa" stop-opacity="0.45" />
              </linearGradient>
            </defs>

            <path
              d="M 44 78 Q 340 8 636 78"
              fill="none"
              stroke="rgba(199,210,254,0.22)"
              stroke-width="2"
              stroke-dasharray="4 6"
            />
            <path
              class="arc-beam"
              d="M 44 78 Q 340 8 636 78"
              fill="none"
              stroke="url(#ocJourneyArc)"
              stroke-width="2.6"
              stroke-linecap="round"
            />

            @if (!motion.reduced()) {
              <circle class="arc-comet" r="4.2" fill="#fffbeb">
                <animateMotion dur="6.5s" repeatCount="indefinite" path="M 44 78 Q 340 8 636 78" />
              </circle>
            }

            @for (node of nodes(); track node.id; let i = $index) {
              @if (activeNode() === node.id || node.highlight) {
                <circle
                  class="star-halo"
                  [class.is-selected]="activeNode() === node.id"
                  [attr.cx]="node.x"
                  [attr.cy]="node.y"
                  [attr.r]="activeNode() === node.id ? 15 : 10"
                  [attr.fill]="
                    activeNode() === node.id ? 'rgba(253,230,138,0.34)' : 'rgba(165,180,252,0.24)'
                  "
                />
              }
              <circle
                class="star-node"
                [style.--star-i]="i"
                [attr.cx]="node.x"
                [attr.cy]="node.y"
                [attr.r]="activeNode() === node.id ? 6.8 : node.highlight ? 5.6 : 4.4"
                [attr.fill]="
                  activeNode() === node.id ? '#fde68a' : node.highlight ? '#fef08a' : '#e0e7ff'
                "
              />
            }
          </svg>

          <ul class="constellation-stats">
            @for (node of nodes(); track node.id; let i = $index) {
              <li>
                <button
                  type="button"
                  class="stat-pill"
                  [class.is-flagship]="node.highlight"
                  [class.is-lit]="activeNode() === node.id"
                  [style.--pill-i]="i"
                  [attr.aria-pressed]="pinnedNode() === node.id"
                  (mouseenter)="hoveredNode.set(node.id)"
                  (mouseleave)="hoveredNode.set('')"
                  (focus)="hoveredNode.set(node.id)"
                  (blur)="hoveredNode.set('')"
                  (click)="togglePin(node.id)"
                >
                  <span class="stat-label">{{ node.labelKey | t }}</span>
                  <span class="stat-value">
                    <span class="oc-sr">{{ formatNumber(node.value) }}</span>
                    <bdi aria-hidden="true">{{ displayValue(node.id, node.value) }}</bdi>
                  </span>
                </button>
              </li>
            }
          </ul>
        </div>

        <!-- On This Day Twilight Time-Echo Chamber -->
        <div class="echo-chamber oc-stack">
          <div class="echo-head">
            <oc-sanctuary-emblem kind="echo" />
            <div class="echo-titles">
              <oc-living-text
                tag="h3"
                class="echo-heading"
                variant="display"
                reveal="curtain"
                [delayMs]="160"
                [durationMs]="1300"
                [text]="'workspace.onThisDayTitle' | t"
              />
              <oc-living-text
                class="echo-sub"
                variant="body"
                reveal="ink"
                [delayMs]="360"
                [durationMs]="1750"
                [text]="'workspace.onThisDaySubtitle' | t"
              />
            </div>
          </div>

          @if (onThisDay().length) {
            <div class="echo-grid">
              @for (item of onThisDay(); track item.id; let i = $index) {
                <button
                  type="button"
                  class="echo-card"
                  [style.--echo-i]="i"
                  (click)="openMemory.emit(item.id)"
                >
                  <span class="echo-media">
                    @if (previewOf(item.primary); as src) {
                      <img
                        [src]="src"
                        [alt]="memoryAlt(item)"
                        loading="lazy"
                        (error)="markFailed(src)"
                      />
                    } @else {
                      <span class="echo-placeholder" aria-hidden="true">
                        <svg lucideImage [size]="24"></svg>
                      </span>
                    }
                    @if (yearsAgoLabel(item.date); as badge) {
                      <span class="year-seal">{{ badge }}</span>
                    }
                  </span>
                  <span class="echo-body">
                    <bdi class="echo-title">{{ item.title }}</bdi>
                    <small class="echo-meta">
                      <svg lucideCalendar [size]="13" aria-hidden="true"></svg>
                      <bdi>{{ memoryMeta(item) }}</bdi>
                    </small>
                  </span>
                </button>
              }
            </div>
          } @else {
            <p class="echo-empty">{{ 'workspace.onThisDayEmpty' | t }}</p>
          }
        </div>
      }
    </section>
  `,
  styleUrl: './journey-constellation.scss',
})
export class JourneyConstellation implements AfterViewInit {
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly destroyRef = inject(DestroyRef);
  private readonly i18n = inject(I18n);
  protected readonly motion = inject(MotionPreferencesService);

  readonly stats = input<JourneyStatsModel | null>(null);
  readonly visibleCategoriesCount = input(0);
  readonly onThisDay = input<readonly MemoryCardModel[]>([]);
  readonly loading = input(false);
  readonly error = input(false);
  readonly photoUrls = input<Readonly<Record<string, string>>>({});

  readonly openMemory = output<string>();
  readonly retry = output<void>();

  protected readonly revealed = signal(false);
  protected readonly hoveredNode = signal('');
  protected readonly pinnedNode = signal('');
  protected readonly activeNode = computed(() => this.hoveredNode() || this.pinnedNode());
  private readonly animatedValues = signal<Readonly<Record<string, number>>>({});
  private readonly failedUrls = signal<ReadonlySet<string>>(new Set());

  private observer?: IntersectionObserver;
  private rafId = 0;

  protected readonly nodes = computed<readonly ConstellationNode[]>(() => {
    const s = this.stats();
    if (!s) return [];
    const raw: { id: string; labelKey: MessageKey; value: number; highlight: boolean }[] = [];
    if (s.days !== null && s.days !== undefined) {
      raw.push({
        id: 'days',
        labelKey: 'workspace.statDays',
        value: Number(s.days) || 0,
        highlight: true,
      });
    }
    raw.push(
      {
        id: 'memories',
        labelKey: 'workspace.statMemories',
        value: Number(s.memories) || 0,
        highlight: raw.length === 0,
      },
      {
        id: 'categories',
        labelKey: 'workspace.statCategories',
        value: this.visibleCategoriesCount(),
        highlight: false,
      },
      {
        id: 'photos',
        labelKey: 'workspace.statPhotos',
        value: Number(s.photos) || 0,
        highlight: false,
      },
      {
        id: 'books',
        labelKey: 'workspace.statBooks',
        value: Number(s.books) || 0,
        highlight: false,
      },
      {
        id: 'locations',
        labelKey: 'workspace.statLocations',
        value: Number(s.locations) || 0,
        highlight: false,
      },
      {
        id: 'specialDates',
        labelKey: 'workspace.statSpecialDates',
        value: Number(s.specialDates) || 0,
        highlight: false,
      },
    );
    const total = Math.max(1, raw.length - 1);
    const rtl = this.motion.isRtl();
    return raw.map((item, idx) => {
      const t = raw.length === 1 ? 0.5 : idx / total;
      const pt = bezierPoint(rtl ? 1 - t : t);
      return { ...item, x: pt.x, y: pt.y };
    });
  });

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.observer?.disconnect();
      if (this.rafId) cancelAnimationFrame(this.rafId);
    });

    effect(() => {
      const list = this.nodes();
      const visible = this.revealed() || this.motion.reduced();
      if (!list.length || !visible) return;
      untracked(() => this.runCountUp(list));
    });
  }

  ngAfterViewInit() {
    if (this.motion.reduced() || typeof IntersectionObserver === 'undefined') {
      this.revealed.set(true);
      return;
    }
    this.observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          this.revealed.set(true);
          this.observer?.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    this.observer.observe(this.host.nativeElement);
  }

  protected togglePin(id: string) {
    this.pinnedNode.set(this.pinnedNode() === id ? '' : id);
  }

  protected formatNumber(value: number): string {
    return Number.isFinite(value) ? this.i18n.number(value) : String(value);
  }

  protected displayValue(id: string, target: number): string {
    if (this.motion.reduced() || !this.revealed()) return this.formatNumber(target);
    const current = this.animatedValues()[id];
    return this.formatNumber(current === undefined ? target : current);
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

  protected memoryMeta(item: MemoryCardModel): string {
    const date = this.formatCivil(item.date);
    return item.location ? `${date} · ${item.location}` : date;
  }

  protected memoryAlt(item: MemoryCardModel): string {
    return this.i18n.t('workspace.recentMemoriesPhotoAlt', { title: item.title });
  }

  protected yearsAgoLabel(isoDate: string): string {
    const year = Number(isoDate.slice(0, 4));
    if (!Number.isFinite(year) || year <= 0) return '';
    try {
      const currentYear = Number(
        new Intl.DateTimeFormat('en-US', {
          timeZone: this.i18n.zone(),
          year: 'numeric',
        }).format(new Date()),
      );
      const diff = currentYear - year;
      if (diff < 1) return '';
      return this.i18n.t('workspace.yearsAgo', { count: diff });
    } catch {
      return '';
    }
  }

  private formatCivil(value: string): string {
    try {
      return this.i18n.civil(value);
    } catch {
      return value;
    }
  }

  private runCountUp(list: readonly ConstellationNode[]) {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    if (this.motion.reduced() || typeof requestAnimationFrame === 'undefined') {
      const finalMap: Record<string, number> = {};
      for (const node of list) finalMap[node.id] = node.value;
      this.animatedValues.set(finalMap);
      return;
    }
    const start = performance.now();
    const duration = 560;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const map: Record<string, number> = {};
      for (const node of list) map[node.id] = Math.round(node.value * eased);
      this.animatedValues.set(map);
      if (p < 1) this.rafId = requestAnimationFrame(step);
      else this.rafId = 0;
    };
    this.rafId = requestAnimationFrame(step);
  }
}
