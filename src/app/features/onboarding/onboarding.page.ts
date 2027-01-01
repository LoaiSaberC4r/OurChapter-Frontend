import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideCheck } from '@lucide/angular';
import { SessionCoordinator } from '@core/auth/session';
import { applyFieldErrors, fallbackErrorKey, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe, type MessageKey } from '@core/i18n/i18n';
import {
  catalogLabel,
  CoupleDomain,
  hasPublishedDefaultCategories,
  publishedSpaceThemes,
  type CatalogItemModel,
  type PersonalizePayload,
} from '@domains/couple/index';
import { MediaDomain, PHOTO_ACCEPT, PhotoUploadController } from '@domains/media/index';
import { PartnerInvitationPanel } from '@features/invitations/index';
import { Field, type Option } from '@shared/forms/fields';
import { PageCurlOverlay, type PageCurlEvent } from '@shared/motion/page-curl';
import { ScrollAwaken } from '@shared/motion/scroll-awaken';
import { LivingText } from '@shared/typography/living-text';
import { Button } from '@shared/ui/buttons';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { PhotoUploader } from '@shared/ui/photo-uploader';
import { type StepItem } from '@shared/ui/stepper';
import {
  civilDateValidator,
  hexColorValidator,
  trimmedTextValidator,
} from '@shared/utils/validators';
import { OnboardingBoundCover } from './onboarding-bound-cover';
import { OnboardingMirrorPage, type MirrorMilestone } from './onboarding-mirror-page';

const STEP_WHISPERS: readonly MessageKey[] = [
  'onboarding.whisperStep0',
  'onboarding.whisperStep1',
  'onboarding.whisperStep2',
  'onboarding.whisperStep3',
];

const CURATED_SWATCHES: readonly string[] = ['#4338CA', '#7C3AED', '#0F766E', '#BE185D', '#B45309'];

@Component({
  selector: 'oc-onboarding-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    TranslatePipe,
    LucideCheck,
    Field,
    Button,
    NoticeView,
    StateView,
    PhotoUploader,
    PageCurlOverlay,
    ScrollAwaken,
    LivingText,
    OnboardingMirrorPage,
    OnboardingBoundCover,
    PartnerInvitationPanel,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="onboarding-shell"
      aria-labelledby="onboarding-heading"
      [style.--book-accent]="swatchColor()"
    >
      <div class="header-bar" ocScrollAwaken>
        <div class="heading-group">
          <span class="eyebrow">{{ 'onboarding.atelierEyebrow' | t }}</span>
          <h1 id="onboarding-heading">
            <oc-living-text
              tag="span"
              variant="inherit"
              reveal="curtain"
              [delayMs]="80"
              [durationMs]="1350"
              [text]="'onboarding.title' | t"
            />
          </h1>
          <oc-living-text
            class="poetic-whisper"
            variant="handwritten"
            reveal="ink"
            [delayMs]="280"
            [durationMs]="1750"
            [replayKey]="created() ? 99 : step()"
            [text]="whisperKey() | t"
          />
        </div>
        <div class="utility-links">
          <a routerLink="/app/settings/profile" class="oc-btn ghost">{{
            'onboarding.manageProfile' | t
          }}</a>
          <a routerLink="/app/settings/security" class="oc-btn ghost">{{
            'onboarding.manageSecurity' | t
          }}</a>
          <button type="button" class="oc-btn secondary" (click)="signOut()">
            {{ 'onboarding.signOut' | t }}
          </button>
        </div>
      </div>

      @if (created()) {
        <div class="binding-ceremony" data-testid="onboarding-success">
          <oc-onboarding-bound-cover
            [spaceName]="form.controls.name.value.trim()"
            [story]="form.controls.story.value.trim()"
            [photoPreview]="uploader.previewUrl()"
            [accentColor]="swatchColor()"
            [milestones]="recordedDates()"
          />

          <div class="ceremony-right">
            <div class="awakening-card">
              <oc-notice tone="success">{{ 'onboarding.createdTitle' | t }}</oc-notice>
              <h2>{{ 'onboarding.createdTitle' | t }}</h2>
              <p class="lead">{{ 'onboarding.createdBody' | t }}</p>
              <div class="oc-row">
                <a routerLink="/app/home" class="oc-btn" data-testid="onboarding-enter-workspace">
                  {{ 'onboarding.enterWorkspace' | t }}
                </a>
              </div>
            </div>

            <div class="invite-slideout">
              <oc-partner-invitation-panel [active]="false" variant="atelier" />
            </div>
          </div>
        </div>
      } @else {
        <nav class="chapter-tabs" [attr.aria-label]="'onboarding.stepperLabel' | t">
          <ol>
            @for (item of steps(); track item.id; let i = $index) {
              <li [attr.aria-current]="i === step() ? 'step' : null">
                <button
                  type="button"
                  class="tab-btn"
                  [class.active]="i === step()"
                  [class.complete]="i < step()"
                  [disabled]="i > step()"
                  (click)="jumpToStep(i)"
                >
                  <span class="tab-badge" aria-hidden="true">
                    @if (i < step()) {
                      <svg lucideCheck [size]="14"></svg>
                    } @else {
                      {{ i + 1 }}
                    }
                  </span>
                  <span class="tab-name">{{ item.label }}</span>
                </button>
              </li>
            }
          </ol>
        </nav>

        @if (catalogLoading()) {
          <oc-state state="loading" [label]="'common.loading' | t" />
        }

        @if (catalogLoadError()) {
          <oc-notice tone="warning">
            <div class="oc-row oc-between">
              <span>{{ 'onboarding.catalogLoadFailed' | t }}</span>
              <button type="button" class="oc-btn secondary" (click)="loadCatalog()">
                {{ 'common.retry' | t }}
              </button>
            </div>
          </oc-notice>
        }

        @if (!catalogLoading() && !catalogLoadError() && !hasDefaultCategories()) {
          <oc-notice tone="warning">{{ 'onboarding.catalogUnavailable' | t }}</oc-notice>
        }

        @if (submitError()) {
          <oc-notice tone="danger">{{ submitError() }}</oc-notice>
        }

        <div class="mobile-peek-bar">
          <button
            type="button"
            class="peek-toggle"
            [attr.aria-pressed]="mobilePeekMirror()"
            (click)="toggleMobilePeek()"
          >
            <span>{{
              (mobilePeekMirror() ? 'onboarding.mobileBackToWrite' : 'onboarding.mobilePeekSpread')
                | t
            }}</span>
            <span class="peek-pill">{{
              (mobilePeekMirror() ? 'onboarding.mobileBackBtn' : 'onboarding.mobilePeekBtn') | t
            }}</span>
          </button>
        </div>

        <div class="book-stage">
          <div class="open-book-shell">
            <div class="book-spread">
              <div class="gutter-crease" aria-hidden="true"></div>
              <div class="silk-ribbon" [class.swaying]="ribbonSway()" aria-hidden="true"></div>
              <oc-page-curl-overlay [curl]="curlEvent()" />

              <div class="author-page" [class.mobile-hidden]="mobilePeekMirror()">
                @switch (step()) {
                  @case (0) {
                    <div class="oc-stack">
                      <div class="chapter-header">
                        <h2>{{ 'onboarding.welcomeTitle' | t }}</h2>
                        <p class="lead">{{ 'onboarding.welcomeBody' | t }}</p>
                      </div>

                      <oc-field
                        id="onboarding-name"
                        type="text"
                        testId="onboarding-name"
                        [label]="'onboarding.nameLabel' | t"
                        [hint]="'onboarding.nameHint' | t"
                        [help]="'onboarding.nameHelp' | t"
                        [control]="form.controls.name"
                        [required]="true"
                        [maxLength]="120"
                        [error]="nameError()"
                      />

                      <oc-field
                        id="onboarding-story"
                        type="textarea"
                        testId="onboarding-story"
                        [rows]="4"
                        [label]="'onboarding.storyLabel' | t"
                        [hint]="'onboarding.storyHint' | t"
                        [help]="'onboarding.storyHelp' | t"
                        [control]="form.controls.story"
                        [maxLength]="20000"
                        [error]="storyError()"
                      />

                      <small class="oc-metadata">{{ 'onboarding.haveInviteHint' | t }}</small>
                    </div>
                  }

                  @case (1) {
                    <div class="oc-stack">
                      <div class="chapter-header">
                        <h2>{{ 'onboarding.photoTitle' | t }}</h2>
                        <p class="lead">{{ 'onboarding.photoBody' | t }}</p>
                      </div>

                      <oc-photo-uploader
                        [preview]="uploader.previewUrl()"
                        [previewAlt]="'onboarding.photoAlt' | t"
                        [emptyLabel]="'onboarding.photoEmpty' | t"
                        [pickerLabel]="'onboarding.photoPicker' | t"
                        [accept]="accept"
                        [hint]="'onboarding.photoHint' | t"
                        [fileName]="uploader.fileName()"
                        [status]="uploader.status()"
                        [statusLabel]="uploadStatusLabel()"
                        [percent]="uploader.percent()"
                        [errorText]="uploadErrorText()"
                        [canCancel]="uploader.canCancel()"
                        [canRetry]="uploader.canRetry()"
                        [pauseLabel]="'onboarding.photoPause' | t"
                        [resumeLabel]="'onboarding.photoResume' | t"
                        [cancelLabel]="'onboarding.photoCancel' | t"
                        [retryLabel]="'onboarding.photoRetry' | t"
                        [checkLabel]="'onboarding.photoCheck' | t"
                        (filePicked)="onFilePicked($event)"
                        (pauseUpload)="uploader.pause()"
                        (resumeUpload)="uploader.resume()"
                        (cancelUpload)="uploader.cancel()"
                        (retryUpload)="uploader.retry()"
                        (checkStatus)="uploader.check()"
                      />
                    </div>
                  }

                  @case (2) {
                    <div class="oc-stack">
                      <div class="chapter-header">
                        <h2>{{ 'onboarding.detailsTitle' | t }}</h2>
                        <p class="lead">{{ 'onboarding.detailsBody' | t }}</p>
                      </div>

                      <div class="dates-grid">
                        <div class="date-item oc-stack">
                          <oc-field
                            id="onboarding-since"
                            type="date"
                            testId="onboarding-since"
                            [label]="'onboarding.sinceLabel' | t"
                            [control]="form.controls.since"
                            [error]="dateError(form.controls.since)"
                          />
                          @if (form.controls.since.value) {
                            <button
                              type="button"
                              class="oc-btn ghost clear-btn"
                              (click)="form.controls.since.setValue('')"
                            >
                              {{ 'onboarding.clearDate' | t }}
                            </button>
                          }
                        </div>

                        <div class="date-item oc-stack">
                          <oc-field
                            id="onboarding-engagement"
                            type="date"
                            testId="onboarding-engagement"
                            [label]="'onboarding.engagementLabel' | t"
                            [control]="form.controls.engagement"
                            [error]="dateError(form.controls.engagement)"
                          />
                          @if (form.controls.engagement.value) {
                            <button
                              type="button"
                              class="oc-btn ghost clear-btn"
                              (click)="form.controls.engagement.setValue('')"
                            >
                              {{ 'onboarding.clearDate' | t }}
                            </button>
                          }
                        </div>

                        <div class="date-item oc-stack">
                          <oc-field
                            id="onboarding-wedding"
                            type="date"
                            testId="onboarding-wedding"
                            [label]="'onboarding.weddingLabel' | t"
                            [control]="form.controls.wedding"
                            [error]="dateError(form.controls.wedding)"
                          />
                          @if (form.controls.wedding.value) {
                            <button
                              type="button"
                              class="oc-btn ghost clear-btn"
                              (click)="form.controls.wedding.setValue('')"
                            >
                              {{ 'onboarding.clearDate' | t }}
                            </button>
                          }
                        </div>

                        <div class="date-item oc-stack">
                          <oc-field
                            id="onboarding-special"
                            type="date"
                            testId="onboarding-special"
                            [label]="'onboarding.specialDateLabel' | t"
                            [control]="form.controls.specialDate"
                            [error]="dateError(form.controls.specialDate)"
                          />
                          @if (form.controls.specialDate.value) {
                            <button
                              type="button"
                              class="oc-btn ghost clear-btn"
                              (click)="form.controls.specialDate.setValue('')"
                            >
                              {{ 'onboarding.clearDate' | t }}
                            </button>
                          }
                        </div>
                      </div>

                      @if (themeOptions().length > 1) {
                        <oc-field
                          id="onboarding-theme"
                          type="select"
                          testId="onboarding-theme"
                          [label]="'onboarding.themeLabel' | t"
                          [control]="form.controls.theme"
                          [options]="themeOptions()"
                        />
                      } @else {
                        <small class="oc-metadata">{{ 'onboarding.themeCatalogEmpty' | t }}</small>
                      }

                      <div class="oc-row color-row">
                        <oc-field
                          id="onboarding-color"
                          type="text"
                          dir="ltr"
                          testId="onboarding-color"
                          [label]="'onboarding.colorLabel' | t"
                          [help]="'onboarding.colorHelp' | t"
                          [control]="form.controls.color"
                          [maxLength]="7"
                          [error]="colorError()"
                        />
                        <input
                          type="color"
                          class="swatch"
                          [attr.aria-label]="'onboarding.colorLabel' | t"
                          [value]="swatchColor()"
                          (input)="onColorPick($event)"
                        />
                        @if (form.controls.color.value) {
                          <button type="button" class="oc-btn ghost" (click)="clearColor()">
                            {{ 'onboarding.clearColor' | t }}
                          </button>
                        }
                      </div>

                      <div class="quick-swatches">
                        @for (hex of curatedSwatches; track hex) {
                          <button
                            type="button"
                            class="quick-swatch"
                            [class.selected]="swatchColor().toUpperCase() === hex"
                            [style.background]="hex"
                            [attr.aria-label]="hex"
                            (click)="pickCuratedSwatch(hex)"
                          ></button>
                        }
                      </div>
                    </div>
                  }

                  @case (3) {
                    <div class="oc-stack">
                      <div class="chapter-header">
                        <h2>{{ 'onboarding.reviewTitle' | t }}</h2>
                        <p class="lead">{{ 'onboarding.reviewBody' | t }}</p>
                      </div>

                      <dl class="review-list oc-stack">
                        <div class="review-row">
                          <dt>{{ 'onboarding.reviewName' | t }}</dt>
                          <dd>
                            <bdi>{{ form.controls.name.value.trim() }}</bdi>
                          </dd>
                        </div>
                        <div class="review-row">
                          <dt>{{ 'onboarding.reviewPhoto' | t }}</dt>
                          <dd>{{ 'onboarding.reviewPhotoReady' | t }}</dd>
                        </div>
                        <div class="review-row">
                          <dt>{{ 'onboarding.reviewDates' | t }}</dt>
                          <dd>
                            @if (recordedDates().length) {
                              <ul class="date-summary">
                                @for (entry of recordedDates(); track entry.label) {
                                  <li>
                                    {{ entry.label }}: <bdi>{{ entry.formatted }}</bdi>
                                  </li>
                                }
                              </ul>
                            } @else {
                              {{ 'onboarding.reviewNoDates' | t }}
                            }
                          </dd>
                        </div>
                        <div class="review-row">
                          <dt>{{ 'onboarding.reviewStory' | t }}</dt>
                          <dd>
                            @if (form.controls.story.value.trim()) {
                              <bdi>{{ form.controls.story.value.trim() }}</bdi>
                            } @else {
                              {{ 'onboarding.reviewNoStory' | t }}
                            }
                          </dd>
                        </div>
                        <div class="review-row">
                          <dt>{{ 'onboarding.reviewTheme' | t }}</dt>
                          <dd>{{ selectedThemeLabel() }}</dd>
                        </div>
                        @if (form.controls.color.value.trim()) {
                          <div class="review-row">
                            <dt>{{ 'onboarding.reviewColor' | t }}</dt>
                            <dd>
                              <span
                                class="color-dot"
                                [style.background]="form.controls.color.value.trim()"
                              ></span>
                              <code dir="ltr">{{ form.controls.color.value.trim() }}</code>
                            </dd>
                          </div>
                        }
                      </dl>
                    </div>
                  }
                }

                <div class="oc-row oc-between step-actions">
                  @if (step() > 0) {
                    <button
                      ocButton
                      variant="secondary"
                      data-testid="onboarding-back"
                      [blocked]="submitting()"
                      (click)="previousStep()"
                    >
                      {{ 'onboarding.back' | t }}
                    </button>
                  } @else {
                    <span></span>
                  }

                  @if (step() < 3) {
                    <button
                      ocButton
                      data-testid="onboarding-next"
                      [blocked]="step() === 1 && !uploader.readyAssetId()"
                      (click)="nextStep()"
                    >
                      {{ 'onboarding.next' | t }}
                    </button>
                  } @else {
                    <button
                      ocButton
                      data-testid="onboarding-create"
                      [loading]="submitting()"
                      [blocked]="!uploader.readyAssetId()"
                      (click)="createSpace()"
                    >
                      {{ (submitting() ? 'onboarding.creating' : 'onboarding.createSubmit') | t }}
                    </button>
                  }
                </div>
              </div>

              <oc-onboarding-mirror-page
                class="mirror-col"
                [class.mobile-hidden]="!mobilePeekMirror()"
                [step]="step()"
                [spaceName]="liveName()"
                [story]="liveStory()"
                [photoPreview]="uploader.previewUrl()"
                [uploadStatus]="uploader.status()"
                [uploadPercent]="uploader.percent()"
                [uploadStatusLabel]="uploadStatusLabel()"
                [milestones]="recordedDates()"
                [sinceIso]="liveSince()"
                [themeLabel]="selectedThemeLabel()"
                [accentColor]="swatchColor()"
                [canTurnNext]="step() !== 1 || !!uploader.readyAssetId()"
                (turnNext)="nextStep()"
              />
            </div>
          </div>
        </div>
      }
    </section>
  `,
  styleUrl: './onboarding.page.scss',
})
export class OnboardingPage implements OnInit, OnDestroy {
  private readonly couple = inject(CoupleDomain);
  private readonly media = inject(MediaDomain);
  private readonly session = inject(SessionCoordinator);
  private readonly i18n = inject(I18n);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly accept = PHOTO_ACCEPT;
  protected readonly curatedSwatches = CURATED_SWATCHES;
  protected readonly uploader = new PhotoUploadController(this.media);
  protected readonly step = signal(0);
  protected readonly created = signal(false);
  protected readonly submitting = signal(false);
  protected readonly submitError = signal('');
  protected readonly mobilePeekMirror = signal(false);
  protected readonly curlEvent = signal<PageCurlEvent | null>(null);
  protected readonly ribbonSway = signal(false);

  protected readonly catalogLoading = signal(true);
  protected readonly catalogLoadError = signal(false);
  private readonly catalogItems = signal<readonly CatalogItemModel[]>([]);

  protected readonly liveName = signal('');
  protected readonly liveStory = signal('');
  protected readonly liveSince = signal('');
  protected readonly liveEngagement = signal('');
  protected readonly liveWedding = signal('');
  protected readonly liveSpecialDate = signal('');
  protected readonly liveTheme = signal('');
  protected readonly liveColor = signal('');

  private curlSeq = 0;
  private swayTimer: ReturnType<typeof setTimeout> | null = null;

  protected readonly hasDefaultCategories = computed(() =>
    hasPublishedDefaultCategories(this.catalogItems()),
  );

  protected readonly whisperKey = computed<MessageKey>(() =>
    this.created()
      ? 'onboarding.whisperCreated'
      : (STEP_WHISPERS[this.step()] ?? 'onboarding.whisperStep0'),
  );

  protected readonly steps = computed<readonly StepItem[]>(() => [
    { id: 'identity', label: this.i18n.t('onboarding.stepIdentity') },
    { id: 'photo', label: this.i18n.t('onboarding.stepPhoto') },
    { id: 'details', label: this.i18n.t('onboarding.stepDetails') },
    { id: 'review', label: this.i18n.t('onboarding.stepReview') },
  ]);

  protected readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [trimmedTextValidator(120, true)],
    }),
    story: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(20000)],
    }),
    since: new FormControl('', { nonNullable: true, validators: [civilDateValidator()] }),
    engagement: new FormControl('', { nonNullable: true, validators: [civilDateValidator()] }),
    wedding: new FormControl('', { nonNullable: true, validators: [civilDateValidator()] }),
    specialDate: new FormControl('', { nonNullable: true, validators: [civilDateValidator()] }),
    theme: new FormControl('', { nonNullable: true }),
    color: new FormControl('', { nonNullable: true, validators: [hexColorValidator()] }),
  });

  protected readonly themeOptions = computed<readonly Option[]>(() => {
    const locale = this.i18n.locale();
    const published = publishedSpaceThemes(this.catalogItems()).map((item) => ({
      value: item.english,
      label: catalogLabel(item, locale),
    }));
    return [{ value: '', label: this.i18n.t('onboarding.themeDefault') }, ...published];
  });

  protected readonly swatchColor = computed(() => {
    const value = this.liveColor().trim();
    return /^#[0-9a-fA-F]{6}$/.test(value) ? value : '#4338CA';
  });

  protected readonly recordedDates = computed<readonly MirrorMilestone[]>(() => {
    const pairs: readonly [string, string][] = [
      [this.i18n.t('onboarding.sinceLabel'), this.liveSince().trim()],
      [this.i18n.t('onboarding.engagementLabel'), this.liveEngagement().trim()],
      [this.i18n.t('onboarding.weddingLabel'), this.liveWedding().trim()],
      [this.i18n.t('onboarding.specialDateLabel'), this.liveSpecialDate().trim()],
    ];
    return pairs
      .filter(([, value]) => !!value)
      .map(([label, value]) => ({
        label,
        formatted: this.formatSafeCivil(value),
      }));
  });

  protected readonly selectedThemeLabel = computed(() => {
    const current = this.liveTheme();
    return (
      this.themeOptions().find((opt) => opt.value === current)?.label ??
      this.i18n.t('onboarding.themeDefault')
    );
  });

  private readonly formSubs = [
    this.form.controls.name.valueChanges.subscribe((v) => this.liveName.set(v)),
    this.form.controls.story.valueChanges.subscribe((v) => this.liveStory.set(v)),
    this.form.controls.since.valueChanges.subscribe((v) => this.liveSince.set(v)),
    this.form.controls.engagement.valueChanges.subscribe((v) => this.liveEngagement.set(v)),
    this.form.controls.wedding.valueChanges.subscribe((v) => this.liveWedding.set(v)),
    this.form.controls.specialDate.valueChanges.subscribe((v) => this.liveSpecialDate.set(v)),
    this.form.controls.theme.valueChanges.subscribe((v) => {
      this.liveTheme.set(v);
      this.pulseRibbon();
    }),
    this.form.controls.color.valueChanges.subscribe((v) => {
      this.liveColor.set(v);
      if (/^#[0-9a-fA-F]{6}$/.test(v.trim())) this.pulseRibbon();
    }),
  ];

  async ngOnInit() {
    await this.loadCatalog();
  }

  protected async loadCatalog() {
    this.catalogLoading.set(true);
    this.catalogLoadError.set(false);
    try {
      const items = await this.couple.getCatalog();
      this.catalogItems.set(items);
    } catch {
      this.catalogLoadError.set(true);
    } finally {
      this.catalogLoading.set(false);
    }
  }

  protected onFilePicked(files: readonly File[]) {
    this.submitError.set('');
    this.uploader.pick(files, 'staged');
  }

  protected uploadStatusLabel(): string {
    switch (this.uploader.status()) {
      case 'selected':
        return this.i18n.t('onboarding.photoStatusSelected');
      case 'validating':
        return this.i18n.t('onboarding.photoStatusValidating');
      case 'initializing':
        return this.i18n.t('onboarding.photoStatusInitializing');
      case 'uploading':
        return this.i18n.t('onboarding.photoStatusUploading', {
          percent: this.uploader.percent() ?? 0,
        });
      case 'paused':
        return this.i18n.t('onboarding.photoStatusPaused');
      case 'processing':
        return this.i18n.t('onboarding.photoStatusProcessing');
      case 'ready':
        return this.i18n.t('onboarding.photoStatusReady');
      case 'duplicate':
        return this.i18n.t('onboarding.photoStatusDuplicate');
      case 'failed':
        return this.i18n.t('onboarding.photoStatusFailed');
      case 'cancelled':
        return this.i18n.t('onboarding.photoStatusCancelled');
      case 'denied':
        return this.i18n.t('onboarding.photoStatusDenied');
      default:
        return '';
    }
  }

  protected uploadErrorText(): string {
    const code = this.uploader.errorCode();
    if (!code) return '';
    switch (code) {
      case 'media.unsupported':
        return this.i18n.t('onboarding.photoUnsupported');
      case 'media.limit':
        return this.i18n.t('onboarding.photoTooLarge');
      case 'media.corrupt':
      case 'media.signature':
        return this.i18n.t('onboarding.photoCorrupt');
      case 'media.pixels':
        return this.i18n.t('onboarding.photoPixels');
      default:
        return this.i18n.t('onboarding.photoStatusFailed');
    }
  }

  protected nameError(): string {
    const control = this.form.controls.name;
    if (!control.touched && !control.dirty) return '';
    if (control.hasError('required')) return this.i18n.t('onboarding.validationNameRequired');
    if (control.hasError('maxLength')) return this.i18n.t('onboarding.validationNameMax');
    return '';
  }

  protected storyError(): string {
    const control = this.form.controls.story;
    if (!control.touched && !control.dirty) return '';
    if (control.hasError('maxlength')) return this.i18n.t('onboarding.validationStoryMax');
    return '';
  }

  protected dateError(control: FormControl<string>): string {
    if (!control.touched && !control.dirty) return '';
    return control.hasError('civilDate') ? this.i18n.t('onboarding.validationDateInvalid') : '';
  }

  protected colorError(): string {
    const control = this.form.controls.color;
    if (!control.touched && !control.dirty) return '';
    return control.hasError('hexColor') ? this.i18n.t('onboarding.validationColorInvalid') : '';
  }

  protected onColorPick(event: Event) {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.form.controls.color.setValue(target.value.toUpperCase());
      this.form.controls.color.markAsDirty();
    }
  }

  protected pickCuratedSwatch(hex: string) {
    this.form.controls.color.setValue(hex);
    this.form.controls.color.markAsDirty();
  }

  protected clearColor() {
    this.form.controls.color.setValue('');
    this.pulseRibbon();
  }

  private pulseRibbon() {
    this.ribbonSway.set(false);
    if (this.swayTimer) clearTimeout(this.swayTimer);
    this.swayTimer = setTimeout(() => {
      this.ribbonSway.set(true);
      this.swayTimer = setTimeout(() => this.ribbonSway.set(false), 740);
    }, 16);
  }

  private triggerCurl(direction: 'forward' | 'backward') {
    this.curlEvent.set({ seq: ++this.curlSeq, direction });
  }

  protected toggleMobilePeek() {
    const next = !this.mobilePeekMirror();
    this.triggerCurl(next ? 'forward' : 'backward');
    this.mobilePeekMirror.set(next);
  }

  protected jumpToStep(target: number) {
    if (target >= this.step()) return;
    this.submitError.set('');
    this.mobilePeekMirror.set(false);
    this.triggerCurl('backward');
    this.step.set(target);
  }

  private formatSafeCivil(value: string): string {
    try {
      return this.i18n.civil(value);
    } catch {
      return value;
    }
  }

  protected previousStep() {
    this.submitError.set('');
    this.mobilePeekMirror.set(false);
    this.triggerCurl('backward');
    this.step.update((s) => Math.max(0, s - 1));
  }

  protected nextStep() {
    this.submitError.set('');
    const current = this.step();
    if (current === 0) {
      this.form.controls.name.markAsTouched();
      this.form.controls.story.markAsTouched();
      if (this.form.controls.name.invalid || this.form.controls.story.invalid) {
        this.focusInvalid();
        return;
      }
    } else if (current === 1) {
      if (!this.uploader.readyAssetId()) {
        this.submitError.set(this.i18n.t('onboarding.photoRequired'));
        return;
      }
    } else if (current === 2) {
      for (const key of ['since', 'engagement', 'wedding', 'specialDate', 'color'] as const) {
        this.form.controls[key].markAsTouched();
      }
      if (
        this.form.controls.since.invalid ||
        this.form.controls.engagement.invalid ||
        this.form.controls.wedding.invalid ||
        this.form.controls.specialDate.invalid ||
        this.form.controls.color.invalid
      ) {
        this.focusInvalid();
        return;
      }
    }
    this.mobilePeekMirror.set(false);
    this.triggerCurl('forward');
    this.step.set(Math.min(3, current + 1));
  }

  protected async createSpace() {
    if (this.submitting()) return;
    this.submitError.set('');
    const photo = this.uploader.readyAssetId();
    if (!photo) {
      this.submitError.set(this.i18n.t('onboarding.photoRequired'));
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.focusInvalid();
      return;
    }
    this.submitting.set(true);
    const payload: PersonalizePayload = {
      name: this.form.controls.name.value.trim(),
      photo,
      since: this.form.controls.since.value.trim() || null,
      engagement: this.form.controls.engagement.value.trim() || null,
      wedding: this.form.controls.wedding.value.trim() || null,
      specialDate: this.form.controls.specialDate.value.trim() || null,
      story: this.form.controls.story.value.trim() || null,
      theme: this.form.controls.theme.value.trim() || null,
      color: this.form.controls.color.value.trim() || null,
      version: 0,
    };
    try {
      await this.couple.createSpace(payload);
      const refreshed = await this.session.revalidate();
      if (!refreshed) {
        await this.router.navigate(['/unavailable']);
        return;
      }
      this.created.set(true);
    } catch (error) {
      const mapped = mapApiError(error);
      if (mapped.code === 'space.exists') {
        const refreshed = await this.session.revalidate();
        const kind = this.session.membership().kind;
        if (refreshed && (kind === 'pending' || kind === 'active')) {
          await this.router.navigate(['/app/home']);
          return;
        }
      }
      const summary = applyFieldErrors(this.form, mapped);
      this.submitError.set(
        mapped.code === 'catalog.unavailable'
          ? this.i18n.t('onboarding.catalogUnavailable')
          : (summary[0] ?? mapped.title ?? this.i18n.t(fallbackErrorKey(mapped))),
      );
    } finally {
      this.submitting.set(false);
    }
  }

  protected async signOut() {
    this.uploader.dispose();
    await this.session.logout();
    this.session.setBanner('signed-out');
    await this.router.navigate(['/auth/login']);
  }

  private focusInvalid() {
    this.host.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }

  ngOnDestroy() {
    if (this.swayTimer) clearTimeout(this.swayTimer);
    for (const sub of this.formSubs) sub.unsubscribe();
    this.uploader.dispose();
  }
}
