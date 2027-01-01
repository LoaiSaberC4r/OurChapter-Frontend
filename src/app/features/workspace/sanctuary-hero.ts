import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  LucideCalendar,
  LucideCamera,
  LucideFolderOpen,
  LucideHeart,
  LucideImages,
  LucidePencil,
  LucidePlus,
  LucideSparkles,
} from '@lucide/angular';
import { I18n, TranslatePipe, type MessageKey } from '@core/i18n/i18n';
import type { SpaceDetailsModel } from '@domains/couple/index';
import { MotionPreferencesService } from '@shared/motion/motion';
import { LivingText } from '@shared/typography/living-text';
import { localPreview } from '@shared/ui/cards';

export interface RecordedDateItem {
  readonly id: string;
  readonly label: string;
  readonly formatted: string;
}

export interface UpcomingMilestone {
  readonly mode: 'anniversary' | 'wedding' | 'special' | 'engagement';
  readonly day: string;
  readonly formatted: string;
  readonly daysUntil: number;
}

type SkyPhase = 'dawn' | 'day' | 'dusk' | 'night';

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

const HERO_MOTES: readonly { x: string; y: string; size: string; delay: string; dur: string }[] = [
  { x: '8%', y: '18%', size: '3px', delay: '0s', dur: '7.5s' },
  { x: '18%', y: '72%', size: '2.5px', delay: '1.4s', dur: '9s' },
  { x: '29%', y: '24%', size: '4px', delay: '0.7s', dur: '8.2s' },
  { x: '42%', y: '14%', size: '2px', delay: '2.1s', dur: '7s' },
  { x: '54%', y: '80%', size: '3.5px', delay: '1.1s', dur: '9.4s' },
  { x: '66%', y: '20%', size: '2.5px', delay: '0.4s', dur: '8.6s' },
  { x: '77%', y: '68%', size: '4px', delay: '1.9s', dur: '8s' },
  { x: '88%', y: '28%', size: '3px', delay: '0.9s', dur: '7.8s' },
  { x: '93%', y: '76%', size: '2.5px', delay: '2.6s', dur: '9.2s' },
  { x: '12%', y: '48%', size: '2px', delay: '3.1s', dur: '8.8s' },
];

@Component({
  selector: 'oc-sanctuary-hero',
  imports: [
    RouterLink,
    TranslatePipe,
    LivingText,
    LucideCalendar,
    LucideCamera,
    LucideFolderOpen,
    LucideHeart,
    LucideImages,
    LucidePencil,
    LucidePlus,
    LucideSparkles,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="hearth"
      [attr.data-phase]="skyPhase()"
      [class.refresh-sweep]="refreshPulse()"
      [style.--couple-glow]="safeCoupleColor()"
      [style.--mx]="pointerX()"
      [style.--my]="pointerY()"
      [style.--tilt-x]="tiltX()"
      [style.--tilt-y]="tiltY()"
      aria-labelledby="couple-overview-heading"
      data-testid="couple-overview"
      (pointermove)="onPointerMove($event)"
      (pointerleave)="resetPointer()"
    >
      <div class="hearth-ambient" aria-hidden="true">
        @if (safePhoto(); as ambilightSrc) {
          <img class="photo-ambilight" [src]="ambilightSrc" alt="" />
        }
        <div class="couple-aura"></div>
        <div class="candle-sheen"></div>
        <div class="refresh-sheen"></div>
        @for (mote of motes; track $index) {
          <span
            class="mote"
            [style.inset-inline-start]="mote.x"
            [style.inset-block-start]="mote.y"
            [style.inline-size]="mote.size"
            [style.block-size]="mote.size"
            [style.animation-delay]="mote.delay"
            [style.animation-duration]="mote.dur"
          ></span>
        }
      </div>

      <div class="hearth-body">
        <div class="hearth-top">
          <div class="portrait-stage">
            <div class="portrait-frame">
              <span class="corner c-tl" aria-hidden="true"></span>
              <span class="corner c-tr" aria-hidden="true"></span>
              <span class="corner c-bl" aria-hidden="true"></span>
              <span class="corner c-br" aria-hidden="true"></span>

              @if (safePhoto(); as url) {
                <img
                  class="portrait-img"
                  [src]="url"
                  [alt]="'workspace.couplePhotoAlt' | t"
                  (error)="failedPhoto.set(url)"
                />
              } @else {
                <div class="portrait-fallback" aria-hidden="true">
                  <svg lucideHeart [size]="38"></svg>
                </div>
              }
            </div>

            <!-- Live Dual-Orbit Couple Crest SVG -->
            <div class="orbit-crest" aria-hidden="true">
              <svg viewBox="0 0 64 64" class="orbit-svg" [class.is-active]="space().active">
                <circle
                  cx="32"
                  cy="32"
                  r="25"
                  fill="none"
                  stroke="rgba(199,210,254,0.34)"
                  stroke-width="1.4"
                  [attr.stroke-dasharray]="space().active ? 'none' : '5 5'"
                  class="orbit-ring-outer"
                />
                <circle
                  cx="32"
                  cy="32"
                  r="17"
                  fill="none"
                  [attr.stroke]="space().active ? '#6ee7b7' : '#fbbf24'"
                  stroke-width="1.5"
                  [attr.stroke-dasharray]="space().active ? '34 10' : '16 14'"
                  stroke-linecap="round"
                  class="orbit-ring-inner"
                />
                <circle cx="15" cy="24" r="3.4" fill="#fde68a" class="orbit-star" />
                @if (space().active) {
                  <circle cx="49" cy="40" r="3.4" fill="#6ee7b7" class="orbit-star delay" />
                } @else {
                  <circle
                    cx="49"
                    cy="40"
                    r="3.2"
                    fill="none"
                    stroke="#e0e7ff"
                    stroke-width="1.3"
                    stroke-dasharray="2 2"
                  />
                }
              </svg>
            </div>
          </div>

          <div class="identity-col">
            <oc-living-text
              class="greeting-whisper"
              variant="handwritten"
              reveal="ink"
              [delayMs]="120"
              [durationMs]="1750"
              [text]="greetingKey() | t"
            />
            <oc-living-text
              tag="h2"
              headingId="couple-overview-heading"
              class="couple-title"
              variant="display"
              reveal="curtain"
              [delayMs]="280"
              [durationMs]="1400"
              [text]="space().name"
            />

            <div class="status-row">
              <span
                class="status-pill"
                [class.active]="space().active"
                data-testid="membership-badge"
              >
                <span class="pill-dot" aria-hidden="true"></span>
                {{ (space().active ? 'workspace.statusActive' : 'workspace.statusPending') | t }}
              </span>
              <span class="partners-meta">
                {{ 'workspace.partnersCount' | t: { count: space().partners.length } }}
              </span>
            </div>

            <div class="story-box">
              @if (space().story) {
                <oc-living-text
                  class="story-copy"
                  variant="editorial"
                  reveal="ink"
                  [delayMs]="480"
                  [durationMs]="1850"
                  [text]="displayedStory()"
                />
                @if (isLongStory()) {
                  <button
                    type="button"
                    class="story-toggle"
                    [attr.aria-expanded]="storyExpanded()"
                    (click)="storyExpanded.set(!storyExpanded())"
                  >
                    {{
                      (storyExpanded() ? 'workspace.storyCollapse' : 'workspace.storyExpand') | t
                    }}
                  </button>
                }
              } @else {
                <oc-living-text
                  class="story-empty"
                  variant="body"
                  reveal="ink"
                  [delayMs]="460"
                  [durationMs]="1650"
                  [text]="'workspace.storyEmpty' | t"
                />
              }
            </div>
          </div>
        </div>

        <!-- Self-Drawing Milestone Thread & Upcoming Milestone Star -->
        <div class="milestones-strip">
          <div class="dates-track" role="group" [attr.aria-label]="'workspace.heroDatesNav' | t">
            <div class="dates-heading">
              <svg lucideCalendar [size]="16" aria-hidden="true"></svg>
              <span>{{ 'workspace.datesHeading' | t }}</span>
            </div>

            @if (recordedDates().length) {
              <div class="thread-wrap">
                <svg
                  class="thread-svg"
                  viewBox="0 0 420 12"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <line
                    x1="8"
                    y1="6"
                    x2="412"
                    y2="6"
                    stroke="rgba(199,210,254,0.28)"
                    stroke-width="1.5"
                    stroke-dasharray="4 5"
                  />
                  <line
                    class="thread-beam"
                    x1="8"
                    y1="6"
                    x2="412"
                    y2="6"
                    stroke="#a5b4fc"
                    stroke-width="2"
                    stroke-linecap="round"
                  />
                  <circle class="thread-comet" cx="8" cy="6" r="3.2" fill="#fde68a" />
                </svg>

                <dl class="milestone-list">
                  @for (item of recordedDates(); track item.id) {
                    <div
                      class="milestone-node"
                      [class.is-lit]="hoveredDate() === item.id"
                      (mouseenter)="hoveredDate.set(item.id)"
                      (mouseleave)="hoveredDate.set('')"
                    >
                      <span class="node-star" aria-hidden="true"></span>
                      <dt>{{ item.label }}</dt>
                      <dd>
                        <bdi>{{ item.formatted }}</bdi>
                      </dd>
                    </div>
                  }
                </dl>
              </div>
            } @else {
              <p class="dates-empty">{{ 'workspace.datesEmpty' | t }}</p>
            }
          </div>

          @if (nextDate(); as next) {
            <a
              routerLink="/app/journey"
              [queryParams]="{ mode: next.mode }"
              class="upcoming-beacon"
              data-testid="upcoming-milestone"
            >
              <span class="beacon-pulse" aria-hidden="true">
                <svg lucideSparkles [size]="18"></svg>
              </span>
              <span class="beacon-copy">
                <small>{{ 'memories.upcoming' | t }}</small>
                <strong
                  >{{ 'memories.' + next.mode | t }} · <bdi>{{ next.formatted }}</bdi></strong
                >
              </span>
              <span class="beacon-eta">{{ milestoneEta(next.daysUntil) }}</span>
            </a>
          }
        </div>

        <!-- Immediate 0ms Action Dock -->
        <div class="action-dock">
          <a
            routerLink="/app/memories/new"
            class="dock-primary"
            data-testid="dashboard-create-memory"
          >
            <svg lucidePlus [size]="18" aria-hidden="true"></svg>
            <span>{{ 'workspace.createMemory' | t }}</span>
          </a>

          <a routerLink="/app/memories" class="dock-glass" data-testid="dashboard-browse-memories">
            <svg lucideImages [size]="16" aria-hidden="true"></svg>
            <span>{{ 'workspace.browseMemories' | t }}</span>
          </a>

          <a
            routerLink="/app/categories"
            class="dock-glass"
            data-testid="dashboard-manage-categories"
          >
            <svg lucideFolderOpen [size]="16" aria-hidden="true"></svg>
            <span>{{ 'workspace.manageCategories' | t }}</span>
          </a>

          <a routerLink="/app/media" class="dock-glass" data-testid="dashboard-open-media">
            <svg lucideCamera [size]="16" aria-hidden="true"></svg>
            <span>{{ 'workspace.openMediaLibrary' | t }}</span>
          </a>

          <a routerLink="/app/settings/space" class="dock-glass">
            <svg lucidePencil [size]="16" aria-hidden="true"></svg>
            <span>{{ 'workspace.editSpace' | t }}</span>
          </a>
        </div>
      </div>
    </section>
  `,
  styleUrl: './sanctuary-hero.scss',
})
export class SanctuaryHero {
  private readonly i18n = inject(I18n);
  private readonly motion = inject(MotionPreferencesService);

  readonly space = input.required<SpaceDetailsModel>();
  readonly photoUrl = input('');
  readonly recordedDates = input<readonly RecordedDateItem[]>([]);
  readonly nextDate = input<UpcomingMilestone | null>(null);
  readonly refreshPulse = input(false);

  protected readonly motes = HERO_MOTES;
  protected readonly failedPhoto = signal('');
  protected readonly storyExpanded = signal(false);
  protected readonly hoveredDate = signal('');
  protected readonly pointerX = signal('50%');
  protected readonly pointerY = signal('32%');
  protected readonly tiltX = signal('0deg');
  protected readonly tiltY = signal('0deg');

  protected readonly safePhoto = computed(() =>
    this.photoUrl() !== this.failedPhoto() ? localPreview(this.photoUrl()) : null,
  );

  protected readonly safeCoupleColor = computed(() => {
    const raw = this.space().color?.trim() ?? '';
    return HEX_COLOR.test(raw) ? raw : '#7c3aed';
  });

  protected readonly skyPhase = computed<SkyPhase>(() => {
    try {
      const hourStr = new Intl.DateTimeFormat('en-US', {
        timeZone: this.i18n.zone(),
        hour: 'numeric',
        hour12: false,
      }).format(new Date());
      const hour = Number(hourStr) % 24;
      if (hour >= 5 && hour < 10) return 'dawn';
      if (hour >= 10 && hour < 17) return 'day';
      if (hour >= 17 && hour < 21) return 'dusk';
      return 'night';
    } catch {
      return 'dusk';
    }
  });

  protected readonly greetingKey = computed<MessageKey>(() => {
    if (this.nextDate()?.daysUntil === 0) return 'workspace.greetingMilestoneToday';
    switch (this.skyPhase()) {
      case 'dawn':
        return 'workspace.greetingDawn';
      case 'day':
        return 'workspace.greetingDay';
      case 'dusk':
        return 'workspace.greetingDusk';
      case 'night':
        return 'workspace.greetingNight';
    }
  });

  protected readonly isLongStory = computed(() => (this.space().story?.trim().length ?? 0) > 220);

  protected readonly displayedStory = computed(() => {
    const text = this.space().story?.trim() ?? '';
    if (!this.isLongStory() || this.storyExpanded()) return text;
    return text.slice(0, 220).trimEnd() + '…';
  });

  protected milestoneEta(days: number): string {
    if (days <= 0) return this.i18n.t('workspace.nextMilestoneToday');
    if (days === 1) return this.i18n.t('workspace.nextMilestoneTomorrow');
    return this.i18n.t('workspace.nextMilestoneInDays', { count: days });
  }

  protected onPointerMove(event: PointerEvent) {
    if (this.motion.reduced() || event.pointerType !== 'mouse') return;
    const host = event.currentTarget as HTMLElement | null;
    if (!host) return;
    const rect = host.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = (event.clientX - rect.left) / rect.width;
    const ny = (event.clientY - rect.top) / rect.height;
    this.pointerX.set(`${Math.round(nx * 100)}%`);
    this.pointerY.set(`${Math.round(ny * 100)}%`);
    const rx = ((0.5 - ny) * 4.5).toFixed(2);
    const ry = ((nx - 0.5) * 4.5).toFixed(2);
    this.tiltX.set(`${rx}deg`);
    this.tiltY.set(`${ry}deg`);
  }

  protected resetPointer() {
    this.pointerX.set('50%');
    this.pointerY.set('32%');
    this.tiltX.set('0deg');
    this.tiltY.set('0deg');
  }
}
