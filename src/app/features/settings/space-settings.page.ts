import {
  ChangeDetectionStrategy,
  Component,
  computed,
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
import { Field, type Option } from '@shared/forms/fields';
import { Button } from '@shared/ui/buttons';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';
import { PhotoUploader } from '@shared/ui/photo-uploader';
import {
  civilDateValidator,
  hexColorValidator,
  trimmedTextValidator,
} from '@shared/utils/validators';
import { SettingsNav } from './settings-nav';

@Component({
  selector: 'oc-space-settings-page',
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    Field,
    Button,
    NoticeView,
    StateView,
    Modal,
    PhotoUploader,
    MediaPickerDialogComponent,
    PartnerInvitationPanel,
    SettingsNav,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="settings-page oc-stack">
      <oc-settings-nav />

      <div class="oc-row oc-between">
        <div class="oc-stack heading-group">
          <h1>{{ 'settings.spaceTitle' | t }}</h1>
          <p class="lead">{{ 'settings.spaceSubtitle' | t }}</p>
        </div>
        @if (serverSpace(); as current) {
          <span class="version-pill" data-testid="space-version">
            {{ 'settings.spaceVersionBadge' | t: { version: numberOf(current.version) } }}
          </span>
        }
      </div>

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
            class="oc-panel conflict-panel oc-stack"
            role="region"
            aria-labelledby="conflict-heading"
            data-testid="space-conflict"
          >
            <oc-notice tone="warning">
              <strong id="conflict-heading">{{ 'settings.conflictTitle' | t }}</strong>
            </oc-notice>
            <p>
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
            <div class="oc-row">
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
                data-testid="conflict-load-server"
                [blocked]="saving()"
                (click)="acceptServerState()"
              >
                {{ 'settings.conflictLoadServer' | t }}
              </button>
            </div>
          </section>
        }

        <section class="oc-panel oc-stack" aria-labelledby="space-form-heading">
          <h2 id="space-form-heading" class="oc-sr">{{ 'settings.spaceTitle' | t }}</h2>

          @if (statusMessage()) {
            <oc-notice [tone]="statusTone()">{{ statusMessage() }}</oc-notice>
          }

          @if (hasUnsavedChanges()) {
            <oc-notice tone="warning">{{ 'settings.unsavedNotice' | t }}</oc-notice>
          }

          <form class="oc-stack" [formGroup]="form" (ngSubmit)="save()" novalidate>
            <oc-field
              id="space-name"
              type="text"
              testId="space-name"
              [label]="'onboarding.nameLabel' | t"
              [help]="'onboarding.nameHelp' | t"
              [control]="form.controls.name"
              [required]="true"
              [maxLength]="120"
              [error]="nameError()"
            />

            <div class="oc-stack photo-section">
              <h3>{{ 'settings.spacePhotoTitle' | t }}</h3>
              <small class="oc-metadata">{{ 'settings.spacePhotoHelp' | t }}</small>
              <div class="oc-row">
                <button
                  ocButton
                  variant="secondary"
                  data-testid="space-photo-library-btn"
                  [blocked]="uploader.inProgress() || saving()"
                  (click)="openPhotoLibraryPicker()"
                >
                  {{ 'settings.spacePhotoChooseLibrary' | t }}
                </button>
                @if (pickedPhotoId()) {
                  <button
                    ocButton
                    variant="ghost"
                    data-testid="space-photo-clear-picked"
                    (click)="clearPickedPhoto()"
                  >
                    {{ 'settings.spacePhotoClearSelection' | t }}
                  </button>
                }
              </div>
              @if (pickedPhotoId()) {
                <oc-notice tone="info" data-testid="space-photo-picked-notice">
                  {{ 'settings.spacePhotoSelectedFromLibrary' | t }}
                </oc-notice>
              }
              <oc-photo-uploader
                [preview]="activePreviewUrl()"
                [previewAlt]="'workspace.couplePhotoAlt' | t"
                [emptyLabel]="'onboarding.photoEmpty' | t"
                [pickerLabel]="'settings.spacePhotoPicker' | t"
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
              @if (uploader.inProgress()) {
                <small class="oc-metadata">{{ 'settings.spacePhotoPendingWarning' | t }}</small>
              }
            </div>

            <div class="dates-grid">
              <div class="date-item oc-stack">
                <oc-field
                  id="space-since"
                  type="date"
                  testId="space-since"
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
                  id="space-engagement"
                  type="date"
                  testId="space-engagement"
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
                  id="space-wedding"
                  type="date"
                  testId="space-wedding"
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
                  id="space-special"
                  type="date"
                  testId="space-special"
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

            <oc-field
              id="space-story"
              type="textarea"
              testId="space-story"
              [rows]="5"
              [label]="'onboarding.storyLabel' | t"
              [help]="'onboarding.storyHelp' | t"
              [control]="form.controls.story"
              [maxLength]="20000"
              [error]="storyError()"
            />

            @if (themeOptions().length > 1) {
              <oc-field
                id="space-theme"
                type="select"
                testId="space-theme"
                [label]="'onboarding.themeLabel' | t"
                [control]="form.controls.theme"
                [options]="themeOptions()"
              />
            } @else {
              <small class="oc-metadata">{{ 'onboarding.themeCatalogEmpty' | t }}</small>
            }

            <div class="oc-row color-row">
              <oc-field
                id="space-color"
                type="text"
                dir="ltr"
                testId="space-color"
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
                <button
                  type="button"
                  class="oc-btn ghost"
                  (click)="form.controls.color.setValue('')"
                >
                  {{ 'onboarding.clearColor' | t }}
                </button>
              }
            </div>

            <div class="oc-row">
              <button
                ocButton
                kind="submit"
                data-testid="space-save"
                [loading]="saving()"
                [blocked]="uploader.inProgress()"
              >
                {{ (saving() ? 'settings.savingSpace' : 'settings.saveSpace') | t }}
              </button>
            </div>
          </form>
        </section>

        <oc-partner-invitation-panel [active]="current.active" (membershipChanged)="loadSpace()" />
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
  styles: `
    .settings-page {
      max-inline-size: 48rem;
    }
    .heading-group {
      gap: var(--s2);
    }
    .lead {
      color: var(--muted);
    }
    .version-pill {
      padding: 0.25rem 0.75rem;
      border-radius: 2rem;
      background: var(--surface);
      border: 1px solid var(--border);
      color: var(--text);
      font-size: 0.8125rem;
      font-weight: 600;
      align-self: start;
    }
    .photo-section {
      gap: var(--s2);
    }
    .dates-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
      gap: var(--s4);
    }
    .date-item {
      gap: var(--s1);
    }
    .clear-btn {
      justify-self: start;
      min-block-size: 2.25rem;
      padding-inline: var(--s2);
    }
    .color-row {
      align-items: end;
    }
    .swatch {
      inline-size: var(--target);
      block-size: var(--target);
      border: 1px solid var(--control-outline);
      border-radius: var(--r8);
      padding: 0.2rem;
      background: var(--surface);
      cursor: pointer;
    }
    .conflict-panel {
      border-color: var(--warning);
    }
    .table-wrap {
      overflow-x: auto;
    }
    table {
      inline-size: 100%;
      border-collapse: collapse;
    }
    th,
    td {
      text-align: start;
      padding: var(--s2) var(--s3);
      border-block-end: 1px solid var(--border);
      font-size: 0.9375rem;
    }
    thead th {
      color: var(--muted);
      font-size: 0.8125rem;
    }
  `,
})
export class SpaceSettingsPage implements OnInit, OnDestroy, HasUnsavedChanges {
  private readonly couple = inject(CoupleDomain);
  private readonly media = inject(MediaDomain);
  private readonly session = inject(SessionCoordinator);
  private readonly i18n = inject(I18n);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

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

  private readonly savedPhotoUrl = signal('');
  private readonly pickedPhotoUrl = signal('');
  private savedPhotoHandle?: PrivateMediaHandle;
  private savedPhotoSub?: Subscription;
  private pickedPhotoHandle?: PrivateMediaHandle;
  private pickedPhotoSub?: Subscription;
  private leaveResolver?: (allow: boolean) => void;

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

  protected hasUnsavedChanges(): boolean {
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
      case 'media.quarantined':
        return this.i18n.t('onboarding.photoQuarantined');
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
    return control.hasError('maxlength') ? this.i18n.t('onboarding.validationStoryMax') : '';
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

  protected swatchColor(): string {
    const value = this.form.controls.color.value.trim();
    return /^#[0-9a-fA-F]{6}$/.test(value) ? value : '#725448';
  }

  protected onColorPick(event: Event) {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.form.controls.color.setValue(target.value.toUpperCase());
      this.form.controls.color.markAsDirty();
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
