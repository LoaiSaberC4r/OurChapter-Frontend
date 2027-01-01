import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { LucideHeart, LucideImages, LucideRotateCcw, LucideSparkles } from '@lucide/angular';
import { TranslatePipe } from '@core/i18n/i18n';
import type { PhotoUploadController } from '@domains/media/index';
import { LivingText } from '@shared/typography/living-text';
import { Button } from '@shared/ui/buttons';
import { localPreview } from '@shared/ui/cards';
import { NoticeView } from '@shared/ui/feedback';
import { PhotoUploader } from '@shared/ui/photo-uploader';
import { AtelierEmblem } from './atelier-emblem';

@Component({
  selector: 'oc-space-stage',
  imports: [
    TranslatePipe,
    LivingText,
    Button,
    NoticeView,
    PhotoUploader,
    AtelierEmblem,
    LucideHeart,
    LucideImages,
    LucideRotateCcw,
    LucideSparkles,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="atelier-stage"
      [class.aurora-pulse]="auroraPulse()"
      [style.--stage-accent]="accentColor()"
      role="region"
      [attr.aria-label]="'settings.spaceStageAria' | t"
    >
      <!-- Photo-Reactive Ambilight & Aurora Wave -->
      <div class="stage-ambient" aria-hidden="true">
        @if (safePreview(); as bgSrc) {
          <img class="stage-ambilight" [src]="bgSrc" alt="" />
        }
        <div class="stage-aura"></div>
        <div class="aurora-ring"></div>
        <span class="silk-ribbon"></span>
      </div>

      <div class="stage-inner">
        <div class="stage-top-bar">
          <div class="stage-kicker">
            <oc-atelier-emblem kind="crest" [accentColor]="accentColor()" />
            <div class="kicker-copy">
              <span class="kicker-tag">
                <svg lucideSparkles [size]="13" aria-hidden="true"></svg>
                {{ 'settings.spaceStageKicker' | t }}
              </span>
              <span class="kicker-ver" data-testid="space-version">
                {{ 'settings.spaceVersionBadge' | t: { version: version() } }}
              </span>
            </div>
          </div>

          <div class="stage-status-chips">
            <span class="status-chip" [class.active]="active()">
              <span class="chip-dot" aria-hidden="true"></span>
              {{ (active() ? 'workspace.statusActive' : 'workspace.statusPending') | t }}
            </span>
            @if (themeLabel()) {
              <span class="theme-chip">
                <span
                  class="color-gem"
                  [style.background]="accentColor()"
                  aria-hidden="true"
                ></span>
                <span>{{ themeLabel() }}</span>
              </span>
            }
          </div>
        </div>

        <div class="stage-grid">
          <!-- Keepsake Portrait Frame + Direct-On-Stage Photo Controls -->
          <div class="portrait-col">
            <div class="portrait-medallion">
              <span class="clasp c-tl" aria-hidden="true"></span>
              <span class="clasp c-tr" aria-hidden="true"></span>
              <span class="clasp c-bl" aria-hidden="true"></span>
              <span class="clasp c-br" aria-hidden="true"></span>
              @if (safePreview(); as src) {
                @for (u of [src]; track u) {
                  <img class="portrait-img" [src]="u" [alt]="'workspace.couplePhotoAlt' | t" />
                }
              } @else {
                <div class="portrait-empty" aria-hidden="true">
                  <svg lucideHeart [size]="38"></svg>
                </div>
              }
            </div>

            <div class="photo-controls">
              <div class="photo-actions">
                <button
                  ocButton
                  variant="secondary"
                  class="stage-glass-btn"
                  data-testid="space-photo-library-btn"
                  [blocked]="uploader().inProgress() || saving()"
                  (click)="pickFromLibrary.emit()"
                >
                  <svg lucideImages [size]="16" aria-hidden="true"></svg>
                  {{ 'settings.spacePhotoChooseLibrary' | t }}
                </button>
                @if (pickedPhotoId()) {
                  <button
                    ocButton
                    variant="ghost"
                    class="stage-clear-btn"
                    data-testid="space-photo-clear-picked"
                    (click)="clearPicked.emit()"
                  >
                    <svg lucideRotateCcw [size]="15" aria-hidden="true"></svg>
                    {{ 'settings.spacePhotoClearSelection' | t }}
                  </button>
                }
              </div>

              @if (pickedPhotoId()) {
                <oc-notice tone="info" data-testid="space-photo-picked-notice">
                  {{ 'settings.spacePhotoSelectedFromLibrary' | t }}
                </oc-notice>
              }

              <div class="uploader-well">
                <oc-photo-uploader
                  [showPreview]="false"
                  [preview]="previewUrl()"
                  [previewAlt]="'workspace.couplePhotoAlt' | t"
                  [emptyLabel]="'onboarding.photoEmpty' | t"
                  [pickerLabel]="'settings.spacePhotoPicker' | t"
                  [accept]="accept()"
                  [hint]="'onboarding.photoHint' | t"
                  [fileName]="uploader().fileName()"
                  [status]="uploader().status()"
                  [statusLabel]="uploadStatusLabel()"
                  [percent]="uploader().percent()"
                  [errorText]="uploadErrorText()"
                  [canCancel]="uploader().canCancel()"
                  [canRetry]="uploader().canRetry()"
                  [pauseLabel]="'onboarding.photoPause' | t"
                  [resumeLabel]="'onboarding.photoResume' | t"
                  [cancelLabel]="'onboarding.photoCancel' | t"
                  [retryLabel]="'onboarding.photoRetry' | t"
                  [checkLabel]="'onboarding.photoCheck' | t"
                  (filePicked)="filePicked.emit($event)"
                  (pauseUpload)="uploader().pause()"
                  (resumeUpload)="uploader().resume()"
                  (cancelUpload)="uploader().cancel()"
                  (retryUpload)="uploader().retry()"
                  (checkStatus)="uploader().check()"
                />
                @if (uploader().inProgress()) {
                  <small class="pending-note">{{ 'settings.spacePhotoPendingWarning' | t }}</small>
                }
              </div>
            </div>
          </div>

          <!-- Live Real-Time Couple Mirror -->
          <div class="mirror-col">
            <h2 class="live-name">
              <bdi>{{ draftName() || ('settings.spaceUnnamedPreview' | t) }}</bdi>
            </h2>
            <oc-living-text
              class="live-story"
              variant="handwritten"
              reveal="none"
              [text]="draftStoryPreview()"
            />
            <p class="stage-help">{{ 'settings.spacePhotoHelp' | t }}</p>
          </div>
        </div>
      </div>
    </section>
  `,
  styleUrl: './space-stage.scss',
})
export class SpaceStageComponent {
  readonly draftName = input('');
  readonly draftStory = input('');
  readonly storyEmptyText = input('');
  readonly version = input(0);
  readonly active = input(false);
  readonly accentColor = input('#4338ca');
  readonly themeLabel = input('');
  readonly auroraPulse = input(false);
  readonly previewUrl = input('');
  readonly pickedPhotoId = input<string | null>(null);
  readonly saving = input(false);
  readonly accept = input('');
  readonly uploader = input.required<PhotoUploadController>();
  readonly uploadStatusLabel = input('');
  readonly uploadErrorText = input('');

  readonly pickFromLibrary = output<void>();
  readonly clearPicked = output<void>();
  readonly filePicked = output<readonly File[]>();

  protected readonly safePreview = computed(() => localPreview(this.previewUrl()));

  protected readonly draftStoryPreview = computed(() => {
    const raw = this.draftStory().trim();
    if (!raw) return this.storyEmptyText();
    return raw.length > 180 ? raw.slice(0, 180).trimEnd() + '…' : raw;
  });
}
