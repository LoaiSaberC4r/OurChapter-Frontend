import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  OnDestroy,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Subscription } from 'rxjs';
import type { HasUnsavedChanges } from '@core/auth/guards';
import { SessionCoordinator } from '@core/auth/session';
import { applyFieldErrors, fallbackErrorKey, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import {
  catalogLabel,
  CoupleDomain,
  diffSpaceChanges,
  publishedSpaceThemes,
  type CatalogItemModel,
  type PersonalizePayload,
  type SpaceDetailsModel,
  type SpaceDiffField,
  type SpaceFieldDifference,
} from '@domains/couple/index';
import {
  MediaDomain,
  PHOTO_ACCEPT,
  PhotoUploadController,
  type MediaAssetRef,
  type PrivateMediaHandle,
} from '@domains/media/index';
import { PartnerInvitationPanel } from '@features/invitations/index';
import { MediaPickerDialogComponent } from '@features/media/index';
import type { Option } from '@shared/forms/fields';
import { ScrollAwaken } from '@shared/motion/scroll-awaken';
import { LivingText } from '@shared/typography/living-text';
import { Button } from '@shared/ui/buttons';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';
import {
  civilDateValidator,
  hexColorValidator,
  trimmedTextValidator,
} from '@shared/utils/validators';
import { AtelierEmblem } from './atelier-emblem';
import { SettingsNav } from './settings-nav';
import { SpaceAtmosphereComponent } from './space-atmosphere';
import { SpaceMilestonesComponent } from './space-milestones';
import { SpaceStageComponent } from './space-stage';

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

@Component({
  selector: 'oc-space-settings-page',
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    Button,
    NoticeView,
    StateView,
    Modal,
    LivingText,
    ScrollAwaken,
    MediaPickerDialogComponent,
    PartnerInvitationPanel,
    SettingsNav,
    AtelierEmblem,
    SpaceStageComponent,
    SpaceMilestonesComponent,
    SpaceAtmosphereComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-atelier" [style.--atelier-accent]="liveAccent()">
      <oc-settings-nav [twilight]="true" />

      <header class="atelier-header" ocScrollAwaken>
        <div class="header-copy">
          <oc-living-text
            tag="h1"
            class="atelier-title"
            variant="display"
            reveal="curtain"
            [delayMs]="80"
            [durationMs]="1350"
            [text]="'settings.spaceTitle' | t"
          />
          <oc-living-text
            class="atelier-whisper"
            variant="handwritten"
            reveal="ink"
            [delayMs]="260"
            [durationMs]="1750"
            [text]="'settings.spaceWhisper' | t"
          />
          <oc-living-text
            class="atelier-lead"
            variant="body"
            reveal="ink"
            [delayMs]="460"
            [durationMs]="1850"
            [text]="'settings.spaceSubtitle' | t"
          />
        </div>
      </header>

      @if (loading()) {
        <oc-state state="loading" [label]="'common.loading' | t" />
      } @else if (loadError()) {
        <oc-state
          state="error"
          [label]="'errors.failed' | t"
          [actionLabel]="'common.retry' | t"
          (action)="loadSpace()"
        />
      } @else if (serverSpace(); as current) {
        @if (conflictState(); as conflict) {
          <section
            class="conflict-atelier oc-stack"
            role="region"
            aria-labelledby="conflict-heading"
            data-testid="space-conflict"
          >
            <oc-notice tone="warning">
              <strong id="conflict-heading">{{ 'settings.conflictTitle' | t }}</strong>
            </oc-notice>
            <p class="conflict-lead">
              {{ 'settings.conflictBody' | t: { version: numberOf(conflict.server.version) } }}
            </p>
            @if (conflict.diffs.length) {
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{{ 'settings.conflictColField' | t }}</th>
                      <th scope="col">{{ 'settings.conflictColDraft' | t }}</th>
                      <th scope="col">{{ 'settings.conflictColServer' | t }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (row of conflict.diffs; track row.field) {
                      <tr>
                        <th scope="row">{{ diffFieldLabel(row.field) }}</th>
                        <td>
                          <bdi>{{ formatDiffValue(row.field, row.draft) }}</bdi>
                        </td>
                        <td>
                          <bdi>{{ formatDiffValue(row.field, row.server) }}</bdi>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
            <div class="conflict-actions">
              <button
                ocButton
                data-testid="conflict-retry"
                [loading]="saving()"
                (click)="retryDraftAgainstLatest()"
              >
                {{ 'settings.conflictRetryDraft' | t }}
              </button>
              <button
                ocButton
                variant="secondary"
                class="conflict-secondary"
                data-testid="conflict-load-server"
                [blocked]="saving()"
                (click)="acceptServerState()"
              >
                {{ 'settings.conflictLoadServer' | t }}
              </button>
            </div>
          </section>
        }

        <form class="atelier-form" [formGroup]="form" (ngSubmit)="save()" novalidate>
          <!-- Block 1: Full-Width Ambilight Couple Identity Stage -->
          <oc-space-stage
            ocScrollAwaken
            [draftName]="draftName()"
            [draftStory]="draftStory()"
            [storyEmptyText]="'settings.spaceStoryPreviewEmpty' | t"
            [version]="numberOf(current.version)"
            [active]="current.active"
            [accentColor]="liveAccent()"
            [themeLabel]="activeThemeLabel()"
            [auroraPulse]="auroraPulse()"
            [previewUrl]="activePreviewUrl()"
            [pickedPhotoId]="pickedPhotoId()"
            [saving]="saving()"
            [accept]="accept"
            [uploader]="uploader"
            [uploadStatusLabel]="uploadStatusLabel()"
            [uploadErrorText]="uploadErrorText()"
            (pickFromLibrary)="openPhotoLibraryPicker()"
            (clearPicked)="clearPickedPhoto()"
            (filePicked)="onFilePicked($event)"
          />

          <!-- Block 2: Luminous Milestone Constellation Ribbon -->
          <oc-space-milestones
            ocScrollAwaken
            [since]="form.controls.since"
            [engagement]="form.controls.engagement"
            [wedding]="form.controls.wedding"
            [specialDate]="form.controls.specialDate"
            [formTick]="formTick()"
            [accentColor]="liveAccent()"
          />

          <!-- Block 3 & 4: Illuminated Manuscript & Atmosphere/Color Orbs Workshop -->
          <oc-space-atmosphere
            ocScrollAwaken
            [name]="form.controls.name"
            [story]="form.controls.story"
            [theme]="form.controls.theme"
            [color]="form.controls.color"
            [themeOptions]="themeOptions()"
            [accentColor]="liveAccent()"
            [formTick]="formTick()"
            (colorAurora)="triggerAurora()"
          />

          <!-- Living Wax-Seal Save Bar -->
          <section
            ocScrollAwaken
            class="save-bar"
            [class.is-dirty]="hasUnsavedChanges()"
            [class.is-sealed]="sealedPulse()"
            aria-labelledby="space-save-bar-label"
          >
            <div class="save-bar-notices">
              @if (statusMessage()) {
                <oc-notice [tone]="statusTone()">{{ statusMessage() }}</oc-notice>
              }
              @if (hasUnsavedChanges()) {
                <oc-notice tone="warning">{{ 'settings.unsavedNotice' | t }}</oc-notice>
              }
            </div>

            <div class="save-bar-row">
              <div class="seal-copy">
                <span class="wax-seal-icon" aria-hidden="true">
                  <svg viewBox="0 0 44 44" class="seal-svg">
                    <circle
                      cx="22"
                      cy="22"
                      r="18"
                      [attr.fill]="sealedPulse() ? '#047857' : '#5b21b6'"
                      stroke="#fde68a"
                      stroke-width="1.6"
                    />
                    <circle
                      cx="22"
                      cy="22"
                      r="13"
                      fill="none"
                      stroke="rgba(253,230,138,0.65)"
                      stroke-width="1"
                      stroke-dasharray="3 2"
                    />
                    <path
                      d="M22 14 L24 19.5 L29.5 21.5 L24 23.5 L22 29 L20 23.5 L14.5 21.5 L20 19.5 Z"
                      fill="#fde68a"
                    />
                  </svg>
                </span>
                <div class="seal-text">
                  <strong id="space-save-bar-label">
                    @if (sealedPulse()) {
                      {{ 'settings.spaceSavedSeal' | t }}
                    } @else if (hasUnsavedChanges()) {
                      {{ 'settings.spaceSaveDirtyHint' | t }}
                    } @else {
                      {{ 'settings.saveSpace' | t }}
                    }
                  </strong>
                  <small>{{ 'settings.spaceSaveBarHint' | t }}</small>
                </div>
              </div>

              <button
                ocButton
                kind="submit"
                class="seal-submit-btn"
                data-testid="space-save"
                [loading]="saving()"
                [blocked]="uploader.inProgress()"
              >
                {{ (saving() ? 'settings.savingSpace' : 'settings.saveSpace') | t }}
              </button>
            </div>
          </section>
        </form>

        <!-- Block 5: Intertwined Partner Keys & Invitation Sanctuary -->
        <div class="partner-block" ocScrollAwaken>
          <div class="partner-block-head">
            <oc-atelier-emblem kind="keys" [accentColor]="liveAccent()" />
            <div class="partner-copy">
              <oc-living-text
                tag="h2"
                class="partner-heading"
                variant="display"
                reveal="curtain"
                [delayMs]="100"
                [durationMs]="1350"
                [text]="'settings.spacePartnerTitle' | t"
              />
              <oc-living-text
                class="partner-sub"
                variant="body"
                reveal="ink"
                [delayMs]="320"
                [durationMs]="1750"
                [text]="'settings.spacePartnerSub' | t"
              />
            </div>
          </div>
          <oc-partner-invitation-panel
            [active]="current.active"
            variant="twilight"
            (membershipChanged)="loadSpace()"
          />
        </div>
      }

      <oc-media-picker-dialog
        #photoPicker
        mode="single"
        [allowedTypes]="['photo']"
        (confirmed)="onLibraryPhotoPicked($event)"
      />

      <oc-modal
        #unsavedModal
        [heading]="'settings.unsavedConfirmTitle' | t"
        [closeLabel]="'common.close' | t"
        [cancelLabel]="'settings.unsavedStay' | t"
        [confirmLabel]="'settings.unsavedLeave' | t"
        [danger]="true"
        (confirmed)="resolveLeave(true)"
        (closed)="resolveLeave(false)"
      >
        <p>{{ 'settings.unsavedConfirmBody' | t }}</p>
      </oc-modal>
    </div>
  `,
  styleUrl: './space-settings.page.scss',
})
export class SpaceSettingsPage implements OnInit, OnDestroy, HasUnsavedChanges {
  private readonly couple = inject(CoupleDomain);
  private readonly media = inject(MediaDomain);
  private readonly session = inject(SessionCoordinator);
  private readonly i18n = inject(I18n);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly unsavedModal = viewChild.required<Modal>('unsavedModal');
  protected readonly photoPicker = viewChild.required<MediaPickerDialogComponent>('photoPicker');
  protected readonly accept = PHOTO_ACCEPT;
  protected readonly uploader = new PhotoUploadController(this.media);

  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly saving = signal(false);
  protected readonly serverSpace = signal<SpaceDetailsModel | null>(null);
  protected readonly catalogItems = signal<readonly CatalogItemModel[]>([]);
  protected readonly statusMessage = signal('');
  protected readonly statusTone = signal<'success' | 'danger' | 'warning' | 'info'>('info');
  protected readonly conflictState = signal<{
    readonly server: SpaceDetailsModel;
    readonly diffs: readonly SpaceFieldDifference[];
  } | null>(null);
  protected readonly pickedPhotoId = signal<string | null>(null);
  protected readonly formTick = signal(0);
  protected readonly auroraPulse = signal(false);
  protected readonly sealedPulse = signal(false);

  private readonly savedPhotoUrl = signal('');
  private readonly pickedPhotoUrl = signal('');
  private savedPhotoHandle?: PrivateMediaHandle;
  private savedPhotoSub?: Subscription;
  private pickedPhotoHandle?: PrivateMediaHandle;
  private pickedPhotoSub?: Subscription;
  private leaveResolver?: (allow: boolean) => void;
  private auroraTimer?: ReturnType<typeof setTimeout>;
  private sealedTimer?: ReturnType<typeof setTimeout>;

  protected readonly activePreviewUrl = computed(
    () => this.pickedPhotoUrl() || this.uploader.previewUrl() || this.savedPhotoUrl(),
  );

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

  protected readonly draftName = computed(() => {
    this.formTick();
    return this.form.controls.name.value.trim();
  });

  protected readonly draftStory = computed(() => {
    this.formTick();
    return this.form.controls.story.value.trim();
  });

  protected readonly liveAccent = computed(() => {
    this.formTick();
    const raw = this.form.controls.color.value.trim();
    return HEX_COLOR.test(raw) ? raw : '#7C3AED';
  });

  protected readonly themeOptions = computed<readonly Option[]>(() => {
    const locale = this.i18n.locale();
    const published = publishedSpaceThemes(this.catalogItems()).map((item) => ({
      value: item.english,
      label: catalogLabel(item, locale),
    }));
    const currentTheme = this.serverSpace()?.theme?.trim() ?? '';
    const hasCurrent = !currentTheme || published.some((opt) => opt.value === currentTheme);
    const preserved = hasCurrent
      ? []
      : [
          {
            value: currentTheme,
            label: this.i18n.t('settings.themePreservedCustom', { name: currentTheme }),
          },
        ];
    return [
      { value: '', label: this.i18n.t('onboarding.themeDefault') },
      ...published,
      ...preserved,
    ];
  });

  protected readonly activeThemeLabel = computed(() => {
    this.formTick();
    const current = this.form.controls.theme.value;
    const match = this.themeOptions().find((opt) => opt.value === current);
    return match?.label ?? '';
  });

  constructor() {
    const sub = this.form.valueChanges.subscribe(() => this.formTick.update((n) => n + 1));
    this.destroyRef.onDestroy(() => {
      sub.unsubscribe();
      if (this.auroraTimer) clearTimeout(this.auroraTimer);
      if (this.sealedTimer) clearTimeout(this.sealedTimer);
    });
  }

  async ngOnInit() {
    await this.loadSpace();
  }

  protected async loadSpace() {
    this.loading.set(true);
    this.loadError.set(false);
    try {
      const [space, catalog] = await Promise.all([
        this.couple.getSpace(),
        this.couple.getCatalog().catch(() => [] as CatalogItemModel[]),
      ]);
      this.catalogItems.set(catalog);
      this.applyServerSpace(space);
    } catch {
      this.loadError.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  private applyServerSpace(space: SpaceDetailsModel) {
    this.serverSpace.set(space);
    this.conflictState.set(null);
    this.uploader.reset();
    this.clearPickedPhoto();
    this.form.reset({
      name: space.name ?? '',
      story: space.story ?? '',
      since: space.since ?? '',
      engagement: space.engagement ?? '',
      wedding: space.wedding ?? '',
      specialDate: space.specialDate ?? '',
      theme: space.theme ?? '',
      color: space.color ?? '',
    });
    this.formTick.update((n) => n + 1);
    this.loadSavedPhoto(space.photoId);
  }

  private loadSavedPhoto(photoId: string) {
    this.releaseSavedPhoto();
    if (!photoId) return;
    this.savedPhotoSub = this.media.loadPreview(photoId).subscribe({
      next: (handle) => {
        this.savedPhotoHandle = handle;
        this.savedPhotoUrl.set(handle.url);
      },
      error: () => {
        this.savedPhotoUrl.set('');
      },
    });
  }

  protected triggerAurora() {
    this.auroraPulse.set(false);
    if (this.auroraTimer) clearTimeout(this.auroraTimer);
    queueMicrotask(() => {
      this.auroraPulse.set(true);
      this.auroraTimer = setTimeout(() => this.auroraPulse.set(false), 920);
    });
  }

  private triggerSealedPulse() {
    this.sealedPulse.set(false);
    if (this.sealedTimer) clearTimeout(this.sealedTimer);
    queueMicrotask(() => {
      this.sealedPulse.set(true);
      this.sealedTimer = setTimeout(() => this.sealedPulse.set(false), 1800);
    });
  }

  protected hasUnsavedChanges(): boolean {
    this.formTick();
    const baseline = this.serverSpace();
    if (!baseline) return false;
    if (this.pickedPhotoId() && this.pickedPhotoId() !== baseline.photoId) {
      return true;
    }
    if (this.uploader.readyAssetId() && this.uploader.readyAssetId() !== baseline.photoId) {
      return true;
    }
    return (
      this.form.controls.name.value !== (baseline.name ?? '') ||
      this.form.controls.story.value !== (baseline.story ?? '') ||
      this.form.controls.since.value !== (baseline.since ?? '') ||
      this.form.controls.engagement.value !== (baseline.engagement ?? '') ||
      this.form.controls.wedding.value !== (baseline.wedding ?? '') ||
      this.form.controls.specialDate.value !== (baseline.specialDate ?? '') ||
      this.form.controls.theme.value !== (baseline.theme ?? '') ||
      this.form.controls.color.value !== (baseline.color ?? '')
    );
  }

  canDeactivate(): boolean | Promise<boolean> {
    if (!this.hasUnsavedChanges()) return true;
    return new Promise<boolean>((resolve) => {
      this.leaveResolver = resolve;
      this.unsavedModal().open();
    });
  }

  protected resolveLeave(allow: boolean) {
    const finish = this.leaveResolver;
    this.leaveResolver = undefined;
    finish?.(allow);
  }

  protected onFilePicked(files: readonly File[]) {
    this.statusMessage.set('');
    this.clearPickedPhoto();
    // PUT /api/v1/space requires a ready shared photo in the current space.
    this.uploader.pick(files, 'shared');
  }

  protected openPhotoLibraryPicker() {
    const currentId = this.pickedPhotoId() ?? this.serverSpace()?.photoId;
    this.photoPicker().open(currentId ? [currentId] : []);
  }

  protected onLibraryPhotoPicked(selected: readonly MediaAssetRef[]) {
    const ref = selected[0];
    if (!ref) return;
    this.statusMessage.set('');
    this.uploader.reset();
    this.releasePickedPhoto();
    this.pickedPhotoId.set(ref.id);
    this.pickedPhotoSub = this.media.loadPreview(ref.id).subscribe({
      next: (handle) => {
        this.pickedPhotoHandle = handle;
        this.pickedPhotoUrl.set(handle.url);
      },
      error: () => {
        this.pickedPhotoUrl.set('');
      },
    });
  }

  protected clearPickedPhoto() {
    this.releasePickedPhoto();
    this.pickedPhotoId.set(null);
  }

  protected numberOf(value: number | string): number {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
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

  protected diffFieldLabel(field: SpaceDiffField): string {
    switch (field) {
      case 'name':
        return this.i18n.t('settings.fieldName');
      case 'photo':
        return this.i18n.t('settings.fieldPhoto');
      case 'since':
        return this.i18n.t('settings.fieldSince');
      case 'engagement':
        return this.i18n.t('settings.fieldEngagement');
      case 'wedding':
        return this.i18n.t('settings.fieldWedding');
      case 'specialDate':
        return this.i18n.t('settings.fieldSpecialDate');
      case 'story':
        return this.i18n.t('settings.fieldStory');
      case 'theme':
        return this.i18n.t('settings.fieldTheme');
      case 'color':
        return this.i18n.t('settings.fieldColor');
    }
  }

  protected formatDiffValue(field: SpaceDiffField, value: string): string {
    if (!value) return this.i18n.t('settings.conflictEmptyValue');
    if (field === 'photo') return this.i18n.t('settings.conflictPhotoChanged');
    if (
      field === 'since' ||
      field === 'engagement' ||
      field === 'wedding' ||
      field === 'specialDate'
    ) {
      try {
        return this.i18n.civil(value);
      } catch {
        return value;
      }
    }
    return value;
  }

  private buildPayload(current: SpaceDetailsModel, version: number): PersonalizePayload {
    return {
      name: this.form.controls.name.value.trim(),
      photo: this.pickedPhotoId() ?? this.uploader.readyAssetId() ?? current.photoId,
      since: this.form.controls.since.value.trim() || null,
      engagement: this.form.controls.engagement.value.trim() || null,
      wedding: this.form.controls.wedding.value.trim() || null,
      specialDate: this.form.controls.specialDate.value.trim() || null,
      story: this.form.controls.story.value.trim() || null,
      theme: this.form.controls.theme.value.trim() || null,
      color: this.form.controls.color.value.trim() || null,
      version,
    };
  }

  protected async save(explicitVersion?: number) {
    if (this.saving() || this.uploader.inProgress()) return;
    this.statusMessage.set('');
    const current = this.serverSpace();
    if (!current) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.host.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }
    this.saving.set(true);
    const version = explicitVersion ?? Number(current.version);
    const payload = this.buildPayload(current, version);
    try {
      await this.couple.updateSpace(payload);
      await this.session.revalidate();
      const refreshed = this.session.space() ?? (await this.couple.getSpace());
      this.applyServerSpace(refreshed);
      this.statusTone.set('success');
      this.statusMessage.set(this.i18n.t('settings.spaceSaved'));
      this.triggerSealedPulse();
    } catch (error) {
      const mapped = mapApiError(error);
      if (mapped.status === 409) {
        try {
          const fresh = await this.couple.getSpace();
          this.serverSpace.set(fresh);
          const diffs = diffSpaceChanges(payload, fresh);
          this.conflictState.set({ server: fresh, diffs });
          this.statusTone.set('warning');
          this.statusMessage.set(this.i18n.t('errors.conflict'));
        } catch {
          this.statusTone.set('danger');
          this.statusMessage.set(mapped.title || this.i18n.t('errors.conflict'));
        }
      } else {
        const summary = applyFieldErrors(this.form, mapped);
        this.statusTone.set('danger');
        this.statusMessage.set(summary[0] ?? mapped.title ?? this.i18n.t(fallbackErrorKey(mapped)));
      }
    } finally {
      this.saving.set(false);
    }
  }

  protected async retryDraftAgainstLatest() {
    const conflict = this.conflictState();
    if (!conflict) return;
    await this.save(Number(conflict.server.version));
  }

  protected acceptServerState() {
    const conflict = this.conflictState();
    if (!conflict) return;
    this.applyServerSpace(conflict.server);
    this.statusMessage.set('');
  }

  private releasePickedPhoto() {
    this.pickedPhotoSub?.unsubscribe();
    this.pickedPhotoSub = undefined;
    this.pickedPhotoHandle?.release();
    this.pickedPhotoHandle = undefined;
    this.pickedPhotoUrl.set('');
  }

  private releaseSavedPhoto() {
    this.savedPhotoSub?.unsubscribe();
    this.savedPhotoSub = undefined;
    this.savedPhotoHandle?.release();
    this.savedPhotoHandle = undefined;
    this.savedPhotoUrl.set('');
  }

  ngOnDestroy() {
    this.uploader.dispose();
    this.releasePickedPhoto();
    this.releaseSavedPhoto();
  }
}
