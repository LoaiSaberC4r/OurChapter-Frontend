import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { LucideImage } from '@lucide/angular';
import { I18n, TranslatePipe, type MessageKey } from '@core/i18n/i18n';
import { LivingText } from '@shared/typography/living-text';
import type { PhotoUploadStatus } from '@shared/ui/photo-uploader';

export interface MirrorMilestone {
  readonly label: string;
  readonly formatted: string;
}

const MIRROR_TAGS: readonly MessageKey[] = [
  'onboarding.mirrorTagDedication',
  'onboarding.mirrorTagPhoto',
  'onboarding.mirrorTagTimeline',
  'onboarding.mirrorTagCharter',
];

@Component({
  selector: 'oc-onboarding-mirror-page',
  imports: [TranslatePipe, LucideImage, LivingText],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[style.--book-accent]': 'accentColor()',
  },
  template: `
    <div class="inner-frame" aria-hidden="true"></div>

    <div class="mirror-top">
      <span>{{ mirrorTagKey() | t }}</span>
      <span class="theme-pill">{{ themeLabel() }}</span>
    </div>

    <div class="mirror-body">
      @switch (step()) {
        @case (0) {
          <div class="dedication-spread">
            <span class="dedication-kicker">{{ 'onboarding.mirrorDedicationKicker' | t }}</span>
            <div class="dedication-title-wrap">
              <p class="dedication-title" [class.pulsed]="!!spaceName().trim()">
                <bdi>{{ spaceName().trim() || ('onboarding.mirrorDefaultName' | t) }}</bdi>
              </p>
              <span class="quill-nib" aria-hidden="true"></span>
            </div>
            <div class="filigree-rule" [style.transform]="filigreeScale()" aria-hidden="true"></div>
            <p class="dedication-story">
              <bdi>{{ storyExcerpt() || ('onboarding.mirrorDefaultStory' | t) }}</bdi>
            </p>
            <span class="signed-pill">
              <span class="signed-dot" aria-hidden="true"></span>
              <span>{{ 'onboarding.mirrorSignedToday' | t: { date: todayFormatted() } }}</span>
            </span>
          </div>
        }

        @case (1) {
          <div class="photo-spread">
            <div class="archival-mount" [class.developing]="isDeveloping()">
              <span class="corner tl" aria-hidden="true"></span>
              <span class="corner tr" aria-hidden="true"></span>
              <span class="corner bl" aria-hidden="true"></span>
              <span class="corner br" aria-hidden="true"></span>
              <div class="photo-window" [class.ready]="isPhotoReady()">
                @if (photoPreview()) {
                  <img [src]="photoPreview()" [alt]="'onboarding.photoAlt' | t" />
                } @else {
                  <div class="photo-empty">
                    <svg lucideImage [size]="34" aria-hidden="true"></svg>
                    <span>{{ 'onboarding.mirrorPhotoEmpty' | t }}</span>
                  </div>
                }
                @if (isDeveloping()) {
                  <div class="develop-veil">
                    <svg width="64" height="64" viewBox="0 0 70 70" aria-hidden="true">
                      <circle
                        cx="35"
                        cy="35"
                        r="28"
                        fill="none"
                        stroke-width="4"
                        class="ring-track"
                      />
                      <circle
                        cx="35"
                        cy="35"
                        r="28"
                        fill="none"
                        stroke-width="4"
                        stroke-dasharray="175.93"
                        [attr.stroke-dashoffset]="ringOffset()"
                        class="ring-fill"
                      />
                    </svg>
                    <span>{{ uploadStatusLabel() }}</span>
                  </div>
                }
              </div>
            </div>
            <oc-living-text
              class="photo-caption"
              variant="handwritten"
              reveal="ink"
              [replayKey]="isPhotoReady() ? 2 : 1"
              [text]="photoCaptionText()"
            />
          </div>
        }

        @case (2) {
          <div class="timeline-spread">
            @if (milestones().length) {
              <div class="thread-box">
                <svg
                  class="thread-svg"
                  viewBox="0 0 12 200"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <line
                    x1="6"
                    y1="0"
                    x2="6"
                    y2="200"
                    [attr.stroke]="accentColor()"
                    stroke-width="2"
                    stroke-linecap="round"
                    class="thread-line"
                  />
                </svg>
                @for (item of milestones(); track item.label) {
                  <div class="thread-node">
                    <span class="node-dot" aria-hidden="true"></span>
                    <span class="node-label">{{ item.label }}</span>
                    <bdi class="node-date">{{ item.formatted }}</bdi>
                  </div>
                }
              </div>
            } @else {
              <div class="timeline-empty">{{ 'onboarding.mirrorTimelineEmpty' | t }}</div>
            }

            @if (feltDaysLine(); as line) {
              <div class="felt-time-banner">
                <oc-living-text
                  variant="handwritten"
                  reveal="ink"
                  [replayKey]="milestones().length"
                  [text]="line"
                />
              </div>
            }
          </div>
        }

        @default {
          <div class="photo-spread">
            @if (photoPreview()) {
              <div class="archival-mount compact">
                <span class="corner tl" aria-hidden="true"></span>
                <span class="corner tr" aria-hidden="true"></span>
                <span class="corner bl" aria-hidden="true"></span>
                <span class="corner br" aria-hidden="true"></span>
                <div class="photo-window ready">
                  <img [src]="photoPreview()" [alt]="'onboarding.photoAlt' | t" />
                </div>
              </div>
            }
            <p class="dedication-title">
              <bdi>{{ spaceName().trim() || ('onboarding.mirrorDefaultName' | t) }}</bdi>
            </p>
            <div class="filigree-rule" style="transform: scaleX(0.85)" aria-hidden="true"></div>
            @if (storyExcerpt()) {
              <p class="dedication-story">
                <bdi>{{ storyExcerpt() }}</bdi>
              </p>
            }
            @if (milestones().length) {
              <div class="charter-chips">
                @for (item of milestones(); track item.label) {
                  <span class="charter-chip"
                    >{{ item.label }}: <bdi>{{ item.formatted }}</bdi></span
                  >
                }
              </div>
            }
          </div>
        }
      }
    </div>

    <div class="mirror-foot">
      <bdi class="foot-sig">{{ spaceName().trim() || ('onboarding.mirrorDefaultName' | t) }}</bdi>
      <span class="corner-hint">{{
        (step() < 3 ? 'onboarding.mirrorTurnCornerHint' : 'onboarding.mirrorReadyToBind') | t
      }}</span>
    </div>

    @if (step() < 3 && canTurnNext()) {
      <button
        type="button"
        class="page-corner-btn"
        [attr.aria-label]="'onboarding.mirrorTurnCornerAria' | t"
        (click)="turnNext.emit()"
      ></button>
    }
  `,
  styleUrl: './onboarding-mirror-page.scss',
})
export class OnboardingMirrorPage {
  private readonly i18n = inject(I18n);

  readonly step = input.required<number>();
  readonly spaceName = input('');
  readonly story = input('');
  readonly photoPreview = input('');
  readonly uploadStatus = input<PhotoUploadStatus>('idle');
  readonly uploadPercent = input<number | null>(null);
  readonly uploadStatusLabel = input('');
  readonly milestones = input<readonly MirrorMilestone[]>([]);
  readonly sinceIso = input('');
  readonly themeLabel = input('');
  readonly accentColor = input('#4338CA');
  readonly canTurnNext = input(true);

  readonly turnNext = output<void>();

  protected readonly mirrorTagKey = computed<MessageKey>(
    () => MIRROR_TAGS[this.step()] ?? 'onboarding.mirrorTagDedication',
  );

  protected readonly storyExcerpt = computed(() => {
    const clean = this.story().trim();
    return clean.length > 140 ? `${clean.slice(0, 140)}…` : clean;
  });

  protected readonly filigreeScale = computed(() => {
    const len = this.spaceName().trim().length;
    if (!len) return 'scaleX(0.32)';
    const ratio = Math.min(1, 0.45 + len / 32);
    return `scaleX(${ratio.toFixed(2)})`;
  });

  protected readonly isDeveloping = computed(() => {
    const st = this.uploadStatus();
    return (
      st === 'selected' ||
      st === 'validating' ||
      st === 'initializing' ||
      st === 'uploading' ||
      st === 'paused' ||
      st === 'processing'
    );
  });

  protected readonly isPhotoReady = computed(() => {
    const st = this.uploadStatus();
    return (st === 'ready' || st === 'duplicate') && !!this.photoPreview();
  });

  protected readonly ringOffset = computed(() => {
    const circ = 175.93;
    const pct = this.uploadStatus() === 'processing' ? 100 : (this.uploadPercent() ?? 15);
    return (circ - (circ * Math.min(100, Math.max(0, pct))) / 100).toFixed(2);
  });

  protected readonly photoCaptionText = computed(() => {
    const name = this.spaceName().trim() || this.i18n.t('onboarding.mirrorDefaultName');
    return this.i18n.t('onboarding.mirrorPhotoCaption', { name });
  });

  protected readonly todayFormatted = computed(() => {
    const now = new Date();
    const iso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    try {
      return this.i18n.civil(iso);
    } catch {
      return iso;
    }
  });

  protected readonly feltDaysLine = computed(() => {
    const iso = this.sinceIso().trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
    const parts = iso.split('-').map(Number);
    const y = parts[0] ?? 0;
    const m = parts[1] ?? 0;
    const d = parts[2] ?? 0;
    if (!y || !m || !d) return '';
    const startUtc = Date.UTC(y, m - 1, d);
    const now = new Date();
    const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const diff = Math.floor((todayUtc - startUtc) / 86400000);
    if (diff > 30) {
      return this.i18n.t('onboarding.mirrorFeltDays', { count: this.i18n.number(diff) });
    }
    if (diff >= 0) {
      return this.i18n.t('onboarding.mirrorFeltRecent');
    }
    return '';
  });
}
