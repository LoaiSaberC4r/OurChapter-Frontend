import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnDestroy,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { LucideImage, LucideRefreshCw, LucideSparkles } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { fallbackErrorKey, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import {
  assetHasDimensions,
  MediaDomain,
  nullableNumeric,
  numeric,
  shortAssetCode,
  type MediaAsset,
  type MediaDependencies,
  type MediaMatch,
  type MediaMetadata,
  type MediaQualityInfo,
} from '@domains/media/index';
import { Field } from '@shared/forms/fields';
import { Button } from '@shared/ui/buttons';
import { localPreview } from '@shared/ui/cards';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';
import {
  formatAssetDate,
  formatAssetDateTime,
  formatAssetDuration,
  formatAssetSize,
  mediaKindLabel,
} from './media-helpers';

@Component({
  selector: 'oc-media-details-drawer',
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    LucideRefreshCw,
    LucideSparkles,
    LucideImage,
    Modal,
    Field,
    Button,
    StateView,
    NoticeView,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <oc-modal
      #drawer
      variant="drawer"
      [heading]="'media.detailsTitle' | t"
      [closeLabel]="'common.close' | t"
      (closed)="onClosed()"
    >
      <div class="details-body oc-stack" data-testid="media-details-drawer">
        @if (asset(); as item) {
          @if (loading()) {
            <oc-state state="loading" [label]="'media.detailsLoading' | t" />
          } @else if (loadError()) {
            <oc-state
              state="error"
              [label]="'media.detailsError' | t"
              [actionLabel]="'common.retry' | t"
              (action)="loadAll(item)"
            />
          } @else {
            <section class="detail-section oc-stack">
              <h3>{{ 'media.detailsSectionSummary' | t }}</h3>
              <dl class="detail-list">
                <div class="detail-row">
                  <dt>{{ 'media.detailsType' | t }}</dt>
                  <dd>{{ kindLabel(item) }}</dd>
                </div>
                <div class="detail-row">
                  <dt>{{ 'media.detailsMime' | t }}</dt>
                  <dd dir="ltr">
                    <bdi>{{ item.mime }}</bdi>
                  </dd>
                </div>
                <div class="detail-row">
                  <dt>{{ 'media.detailsSize' | t }}</dt>
                  <dd>
                    <bdi>{{ sizeLabel(item) }}</bdi>
                  </dd>
                </div>
                @if (hasDimensions(item)) {
                  <div class="detail-row">
                    <dt>{{ 'media.detailsDimensions' | t }}</dt>
                    <dd>
                      <bdi>
                        {{
                          'media.detailsDimensionsValue'
                            | t: { width: num(item.width), height: num(item.height) }
                        }}
                      </bdi>
                    </dd>
                  </div>
                }
                @if (durationLabel(item); as dur) {
                  <div class="detail-row">
                    <dt>{{ 'media.detailsDuration' | t }}</dt>
                    <dd>
                      <bdi>{{ dur }}</bdi>
                    </dd>
                  </div>
                }
                @if (item.captured) {
                  <div class="detail-row">
                    <dt>{{ 'media.detailsCaptured' | t }}</dt>
                    <dd>
                      <bdi>{{ formatDateTime(item.captured) }}</bdi>
                    </dd>
                  </div>
                }
                @if (item.created) {
                  <div class="detail-row">
                    <dt>{{ 'media.detailsUploaded' | t }}</dt>
                    <dd>
                      <bdi>{{ formatDateTime(item.created) }}</bdi>
                    </dd>
                  </div>
                }
                @if (metadata(); as meta) {
                  <div class="detail-row">
                    <dt>{{ 'media.detailsSuggestedDate' | t }}</dt>
                    <dd>
                      <bdi>{{ formatDate(meta.suggested.date) }}</bdi>
                      <small class="oc-metadata">
                        · {{ dateSourceLabel(meta.suggested.source) }} ·
                        {{ confidenceLabel(meta.suggested.confidence) }}
                      </small>
                    </dd>
                  </div>
                }
                <div class="detail-row">
                  <dt>{{ 'media.detailsVersion' | t }}</dt>
                  <dd>
                    <bdi>{{ num(metadata()?.version ?? item.version) }}</bdi>
                  </dd>
                </div>
                <div class="detail-row">
                  <dt>{{ 'media.detailsCode' | t }}</dt>
                  <dd dir="ltr">
                    <bdi>{{ shortCode(item.id) }}</bdi>
                  </dd>
                </div>
              </dl>
            </section>

            @if (metadata()?.extracted; as ext) {
              @if (hasTechnicalMetadata(ext)) {
                <section class="detail-section oc-stack">
                  <h3>{{ 'media.detailsSectionMetadata' | t }}</h3>
                  <dl class="detail-list">
                    @if (ext.videoCodec) {
                      <div class="detail-row">
                        <dt>{{ 'media.detailsVideoCodec' | t }}</dt>
                        <dd dir="ltr">
                          <bdi>{{ ext.videoCodec }}</bdi>
                        </dd>
                      </div>
                    }
                    @if (ext.audioCodec) {
                      <div class="detail-row">
                        <dt>{{ 'media.detailsAudioCodec' | t }}</dt>
                        <dd dir="ltr">
                          <bdi>{{ ext.audioCodec }}</bdi>
                        </dd>
                      </div>
                    }
                    @if (ext.sampleRate !== null && ext.sampleRate !== undefined) {
                      <div class="detail-row">
                        <dt>{{ 'media.detailsSampleRate' | t }}</dt>
                        <dd>
                          <bdi>{{
                            'media.detailsSampleRateValue' | t: { rate: num(ext.sampleRate) }
                          }}</bdi>
                        </dd>
                      </div>
                    }
                    @if (ext.channels !== null && ext.channels !== undefined) {
                      <div class="detail-row">
                        <dt>{{ 'media.detailsChannels' | t }}</dt>
                        <dd>
                          <bdi>{{ num(ext.channels) }}</bdi>
                        </dd>
                      </div>
                    }
                    @if (ext.bitRate !== null && ext.bitRate !== undefined) {
                      <div class="detail-row">
                        <dt>{{ 'media.detailsBitRate' | t }}</dt>
                        <dd>
                          <bdi>{{
                            'media.detailsBitRateValue' | t: { kbps: bitRateKbps(ext.bitRate) }
                          }}</bdi>
                        </dd>
                      </div>
                    }
                    @if (ext.frameRate !== null && ext.frameRate !== undefined) {
                      <div class="detail-row">
                        <dt>{{ 'media.detailsFrameRate' | t }}</dt>
                        <dd>
                          <bdi>{{
                            'media.detailsFrameRateValue' | t: { fps: formatDecimal(ext.frameRate) }
                          }}</bdi>
                        </dd>
                      </div>
                    }
                    @if (ext.orientation !== null && ext.orientation !== undefined) {
                      <div class="detail-row">
                        <dt>{{ 'media.detailsOrientation' | t }}</dt>
                        <dd>
                          <bdi>{{ num(ext.orientation) }}</bdi>
                        </dd>
                      </div>
                    }
                    @if (
                      ext.latitude !== null &&
                      ext.latitude !== undefined &&
                      ext.longitude !== null &&
                      ext.longitude !== undefined
                    ) {
                      <div class="detail-row">
                        <dt>{{ 'media.detailsCoordinates' | t }}</dt>
                        <dd dir="ltr">
                          <bdi
                            >{{ formatDecimal(ext.latitude) }},
                            {{ formatDecimal(ext.longitude) }}</bdi
                          >
                        </dd>
                      </div>
                    }
                  </dl>
                </section>
              }
            }

            @if (hasDimensions(item) && quality(); as q) {
              <section class="detail-section oc-stack" data-testid="details-quality">
                <h3>{{ 'media.detailsSectionQuality' | t }}</h3>
                <dl class="detail-list">
                  @if (q.aspect !== null && q.aspect !== undefined) {
                    <div class="detail-row">
                      <dt>{{ 'media.detailsAspect' | t }}</dt>
                      <dd>
                        <bdi>{{ formatDecimal(q.aspect) }}</bdi>
                      </dd>
                    </div>
                  }
                  <div class="detail-row">
                    <dt>{{ 'media.detailsPlaybackReady' | t }}</dt>
                    <dd>{{ (q.playback ? 'media.detailsYes' : 'media.detailsNo') | t }}</dd>
                  </div>
                  @if (q.dpi !== null && q.dpi !== undefined) {
                    <div class="detail-row">
                      <dt>{{ 'media.detailsDpi' | t }}</dt>
                      <dd data-testid="details-dpi">
                        <bdi>{{ 'media.detailsDpiValue' | t: { dpi: formatDecimal(q.dpi) } }}</bdi>
                      </dd>
                    </div>
                  }
                </dl>

                @for (warning of q.warnings; track warning.code + warning.resource) {
                  <oc-notice tone="warning">{{ warningText(warning.code) }}</oc-notice>
                }

                @if (item.kind === 'photo') {
                  <form
                    class="print-form oc-stack"
                    [formGroup]="printForm"
                    (ngSubmit)="checkPrintDpi(item)"
                    novalidate
                  >
                    <small class="oc-metadata">{{ 'media.detailsPrintCheckTitle' | t }}</small>
                    <div class="print-grid">
                      <oc-field
                        id="print-width-mm"
                        type="number"
                        [label]="'media.detailsWidthMm' | t"
                        [control]="printForm.controls.widthMm"
                      />
                      <oc-field
                        id="print-height-mm"
                        type="number"
                        [label]="'media.detailsHeightMm' | t"
                        [control]="printForm.controls.heightMm"
                      />
                    </div>
                    <button
                      ocButton
                      variant="secondary"
                      kind="submit"
                      data-testid="details-calc-dpi"
                      [loading]="checkingQuality()"
                    >
                      {{ 'media.detailsCheckPrint' | t }}
                    </button>
                  </form>
                }
              </section>
            }

            @if (item.kind === 'photo' && item.scope === 'shared') {
              <section class="detail-section oc-stack">
                @if (regenMessage()) {
                  <oc-notice [tone]="regenTone()">{{ regenMessage() }}</oc-notice>
                }
                <button
                  ocButton
                  variant="secondary"
                  data-testid="details-regenerate"
                  [loading]="regenerating()"
                  (click)="regenerateDerivatives(item)"
                >
                  <svg lucideRefreshCw [size]="16" aria-hidden="true"></svg>
                  {{
                    (regenerating() ? 'media.detailsRegenerating' : 'media.detailsRegenerate') | t
                  }}
                </button>
              </section>
            }

            @if (dependencies(); as deps) {
              <section class="detail-section oc-stack" data-testid="details-dependencies">
                <h3>{{ 'media.detailsSectionDependencies' | t }}</h3>
                @if (
                  !deps.couplePhoto &&
                  !deps.memories.length &&
                  !deps.categories.length &&
                  !deps.books.length
                ) {
                  <p class="oc-metadata">{{ 'media.detailsDepNone' | t }}</p>
                } @else {
                  <ul class="dep-list">
                    @if (deps.couplePhoto) {
                      <li>{{ 'media.detailsDepCouplePhoto' | t }}</li>
                    }
                    @if (deps.memories.length) {
                      <li>{{ 'media.detailsDepMemories' | t: { count: deps.memories.length } }}</li>
                    }
                    @if (deps.categories.length) {
                      <li>
                        {{ 'media.detailsDepCategories' | t: { count: deps.categories.length } }}
                      </li>
                    }
                    @if (deps.books.length) {
                      <li>{{ 'media.detailsDepBooks' | t: { count: deps.books.length } }}</li>
                    }
                  </ul>
                }
              </section>
            }

            @if (item.kind === 'photo') {
              <section class="detail-section oc-stack" data-testid="details-similar">
                <h3 class="oc-row">
                  <svg lucideSparkles [size]="16" aria-hidden="true"></svg>
                  {{ 'media.detailsSectionSimilar' | t }}
                </h3>
                <small class="oc-metadata">{{ 'media.detailsSimilarHint' | t }}</small>
                @if (similar().length) {
                  <ul class="similar-grid">
                    @for (match of similar(); track match.id) {
                      <li class="similar-card oc-stack">
                        <div class="similar-thumb">
                          @if (similarThumb(match.id); as src) {
                            <img [src]="src" alt="" loading="lazy" />
                          } @else {
                            <svg lucideImage [size]="20" aria-hidden="true"></svg>
                          }
                        </div>
                        <span class="oc-metadata">
                          {{ 'media.detailsSimilarScore' | t: { score: num(match.score) } }}
                        </span>
                        <button
                          ocButton
                          variant="ghost"
                          [attr.data-testid]="'similar-open-' + match.id"
                          (click)="openSimilar.emit(match.id)"
                        >
                          {{ 'media.detailsSimilarOpen' | t }}
                        </button>
                      </li>
                    }
                  </ul>
                } @else {
                  <p class="oc-metadata">{{ 'media.detailsSimilarEmpty' | t }}</p>
                }
              </section>
            }
          }
        }
      </div>
    </oc-modal>
  `,
  styles: `
    .details-body {
      gap: var(--s4);
      padding-block-end: var(--s4);
    }
    .detail-section {
      gap: var(--s2);
      padding-block-start: var(--s3);
      border-block-start: 1px solid var(--border);
    }
    .detail-section:first-child {
      padding-block-start: 0;
      border-block-start: 0;
    }
    .detail-section h3 {
      font-size: 1rem;
    }
    .detail-list {
      display: grid;
      gap: var(--s2);
      margin: 0;
    }
    .detail-row {
      display: flex;
      justify-content: space-between;
      gap: var(--s2);
      flex-wrap: wrap;
      font-size: 0.9rem;
    }
    .detail-row dt {
      color: var(--muted);
    }
    .detail-row dd {
      margin: 0;
      color: var(--text);
      font-weight: 500;
      text-align: end;
    }
    .print-form {
      gap: var(--s2);
      padding: var(--s3);
      border-radius: var(--r8);
      background: var(--surface-alt);
    }
    .print-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--s2);
    }
    .dep-list {
      margin: 0;
      padding-inline-start: 1.25rem;
      display: grid;
      gap: var(--s1);
      font-size: 0.9375rem;
    }
    .similar-grid {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--s3);
    }
    .similar-card {
      padding: var(--s2);
      border: 1px solid var(--border);
      border-radius: var(--r8);
      gap: var(--s1);
    }
    .similar-thumb {
      aspect-ratio: 1;
      border-radius: var(--r8);
      overflow: hidden;
      background: var(--surface-alt);
      color: var(--primary);
      display: grid;
      place-items: center;
    }
    .similar-thumb img {
      inline-size: 100%;
      block-size: 100%;
      object-fit: cover;
    }
  `,
})
export class MediaDetailsDrawerComponent implements OnDestroy {
  private readonly media = inject(MediaDomain);
  private readonly lifecycle = inject(Lifecycle);
  private readonly i18n = inject(I18n);

  readonly openSimilar = output<string>();
  readonly regenerated = output<string>();

  private readonly drawer = viewChild.required<Modal>('drawer');

  protected readonly asset = signal<MediaAsset | null>(null);
  protected readonly loading = signal(false);
  protected readonly loadError = signal(false);
  protected readonly metadata = signal<MediaMetadata | null>(null);
  protected readonly quality = signal<MediaQualityInfo | null>(null);
  protected readonly dependencies = signal<MediaDependencies | null>(null);
  protected readonly similar = signal<readonly MediaMatch[]>([]);
  protected readonly similarThumbs = signal<Readonly<Record<string, string>>>({});
  protected readonly checkingQuality = signal(false);
  protected readonly regenerating = signal(false);
  protected readonly regenMessage = signal('');
  protected readonly regenTone = signal<'success' | 'danger'>('success');

  protected readonly printForm = new FormGroup({
    widthMm: new FormControl('152.4', {
      nonNullable: true,
      validators: [Validators.required, Validators.min(1), Validators.max(5000)],
    }),
    heightMm: new FormControl('101.6', {
      nonNullable: true,
      validators: [Validators.required, Validators.min(1), Validators.max(5000)],
    }),
  });

  private readonly subs = new Set<Subscription>();
  private readonly unregisterLifecycle: () => void;

  protected readonly currentVersion = computed(() =>
    numeric(this.metadata()?.version ?? this.asset()?.version),
  );

  constructor() {
    this.unregisterLifecycle = this.lifecycle.register(() => {
      this.clearState();
      this.drawer().close();
    });
  }

  open(item: MediaAsset): void {
    this.asset.set(item);
    this.regenMessage.set('');
    this.drawer().open();
    this.loadAll(item);
  }

  close(): void {
    this.drawer().close();
  }

  protected onClosed(): void {
    this.clearState();
  }

  protected loadAll(item: MediaAsset): void {
    this.cancelSubs();
    this.loading.set(true);
    this.loadError.set(false);
    this.metadata.set(null);
    this.quality.set(null);
    this.dependencies.set(null);
    this.similar.set([]);
    this.similarThumbs.set({});

    const metaSub = this.media.metadata(item.id).subscribe({
      next: (data) => {
        this.metadata.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.loadError.set(true);
        this.loading.set(false);
      },
    });
    this.track(metaSub);

    // Only request quality when meaningful dimensions are available.
    if (assetHasDimensions(item)) {
      const qSub = this.media.quality(item.id).subscribe({
        next: (q) => this.quality.set(q),
        error: () => this.quality.set(null),
      });
      this.track(qSub);
    }

    const depSub = this.media.dependencies(item.id).subscribe({
      next: (deps) => this.dependencies.set(deps),
      error: () => this.dependencies.set(null),
    });
    this.track(depSub);

    if (item.kind === 'photo') {
      const simSub = this.media.similar(item.id).subscribe({
        next: (matches) => {
          this.similar.set(matches);
          for (const match of matches.slice(0, 12)) {
            const thumbSub = this.media.acquirePreview(match.id, 'small').subscribe({
              next: (url) => {
                this.similarThumbs.update((cur) => ({ ...cur, [match.id]: url }));
              },
              error: () => {
                /* keep placeholder icon */
              },
            });
            this.track(thumbSub);
          }
        },
        error: () => this.similar.set([]),
      });
      this.track(simSub);
    }
  }

  protected checkPrintDpi(item: MediaAsset): void {
    if (this.checkingQuality() || this.printForm.invalid) return;
    const widthMm = Number(this.printForm.controls.widthMm.value);
    const heightMm = Number(this.printForm.controls.heightMm.value);
    if (!Number.isFinite(widthMm) || !Number.isFinite(heightMm) || widthMm <= 0 || heightMm <= 0) {
      return;
    }
    this.checkingQuality.set(true);
    const sub = this.media.quality(item.id, { widthMm, heightMm }).subscribe({
      next: (q) => {
        this.quality.set(q);
        this.checkingQuality.set(false);
      },
      error: () => {
        this.checkingQuality.set(false);
      },
    });
    this.track(sub);
  }

  protected regenerateDerivatives(item: MediaAsset): void {
    if (this.regenerating()) return;
    this.regenerating.set(true);
    this.regenMessage.set('');
    const ticket = this.media.prepareRegenerateDerivatives(item.id, this.currentVersion());
    const sub = ticket.send().subscribe({
      next: () => {
        this.media.invalidatePreview(item.id);
        this.regenTone.set('success');
        this.regenMessage.set(this.i18n.t('media.detailsRegenerateSuccess'));
        this.regenerating.set(false);
        this.regenerated.emit(item.id);
      },
      error: (error: unknown) => {
        const mapped = mapApiError(error);
        this.regenTone.set('danger');
        this.regenMessage.set(mapped.title || this.i18n.t(fallbackErrorKey(mapped)));
        this.regenerating.set(false);
      },
    });
    this.track(sub);
  }

  protected hasDimensions(item: MediaAsset): boolean {
    return assetHasDimensions(item);
  }

  protected hasTechnicalMetadata(ext: NonNullable<MediaMetadata['extracted']>): boolean {
    return !!(
      ext.videoCodec ||
      ext.audioCodec ||
      ext.sampleRate !== null ||
      ext.channels !== null ||
      ext.bitRate !== null ||
      ext.frameRate !== null ||
      ext.orientation !== null ||
      (ext.latitude !== null && ext.longitude !== null)
    );
  }

  protected kindLabel(item: MediaAsset): string {
    return mediaKindLabel(item.kind, item.voice, this.i18n);
  }

  protected sizeLabel(item: MediaAsset): string {
    return formatAssetSize(item.size, this.i18n);
  }

  protected durationLabel(item: MediaAsset): string {
    return formatAssetDuration(item.seconds, this.i18n);
  }

  protected formatDate(value: string): string {
    return formatAssetDate(value, this.i18n);
  }

  protected formatDateTime(value: string): string {
    return formatAssetDateTime(value, this.i18n);
  }

  protected dateSourceLabel(source: string): string {
    switch (source) {
      case 'capture':
        return this.i18n.t('media.detailsDateSourceCapture');
      case 'creation':
        return this.i18n.t('media.detailsDateSourceCreation');
      case 'filename':
        return this.i18n.t('media.detailsDateSourceFilename');
      default:
        return this.i18n.t('media.detailsDateSourceUpload');
    }
  }

  protected confidenceLabel(confidence: string): string {
    switch (confidence) {
      case 'high':
        return this.i18n.t('media.detailsConfidenceHigh');
      case 'medium':
        return this.i18n.t('media.detailsConfidenceMedium');
      default:
        return this.i18n.t('media.detailsConfidenceLow');
    }
  }

  protected warningText(code: string): string {
    switch (code) {
      case 'print.resolution':
        return this.i18n.t('media.detailsWarningPrintResolution');
      case 'capture.missing':
        return this.i18n.t('media.detailsWarningCaptureMissing');
      default:
        return this.i18n.t('media.detailsWarningGeneric', { code });
    }
  }

  protected similarThumb(id: string): string | null {
    const raw = this.similarThumbs()[id];
    return raw ? localPreview(raw) : null;
  }

  protected num(value: number | string | null | undefined): number {
    return numeric(value);
  }

  protected bitRateKbps(value: number | string | null | undefined): string {
    const n = nullableNumeric(value);
    return n !== null ? this.i18n.number(Math.round(n / 1000)) : '';
  }

  protected formatDecimal(value: number | string | null | undefined): string {
    const n = nullableNumeric(value);
    if (n === null) return '';
    return new Intl.NumberFormat(this.i18n.locale(), { maximumFractionDigits: 2 }).format(n);
  }

  protected shortCode(id: string): string {
    return shortAssetCode(id);
  }

  private track(sub: Subscription): void {
    this.subs.add(sub);
    sub.add(() => this.subs.delete(sub));
  }

  private cancelSubs(): void {
    for (const sub of this.subs) sub.unsubscribe();
    this.subs.clear();
  }

  private clearState(): void {
    this.cancelSubs();
    this.asset.set(null);
    this.metadata.set(null);
    this.quality.set(null);
    this.dependencies.set(null);
    this.similar.set([]);
    this.similarThumbs.set({});
    this.regenMessage.set('');
    this.loading.set(false);
    this.loadError.set(false);
    this.regenerating.set(false);
    this.checkingQuality.set(false);
  }

  ngOnDestroy(): void {
    this.unregisterLifecycle();
    this.clearState();
  }
}
