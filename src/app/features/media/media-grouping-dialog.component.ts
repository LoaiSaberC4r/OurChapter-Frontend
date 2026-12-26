import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnDestroy,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { LucideImage } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { MediaDomain, type MediaProposedGroup } from '@domains/media/index';
import { Choice, Field } from '@shared/forms/fields';
import { Button } from '@shared/ui/buttons';
import { localPreview } from '@shared/ui/cards';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';
import { formatAssetDate } from './media-helpers';

@Component({
  selector: 'oc-media-grouping-dialog',
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    LucideImage,
    Modal,
    Field,
    Choice,
    Button,
    NoticeView,
    StateView,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <oc-modal
      #dialog
      variant="viewer"
      [heading]="'media.groupingTitle' | t"
      [closeLabel]="'common.close' | t"
      (closed)="reset()"
    >
      <div class="grouping-body oc-stack" data-testid="media-grouping-dialog">
        <p class="oc-metadata">{{ 'media.groupingSubtitle' | t }}</p>

        <form class="oc-stack controls-box" [formGroup]="form" (ngSubmit)="runPreview()" novalidate>
          <div class="controls-grid">
            <oc-field
              id="group-minutes"
              type="number"
              [label]="'media.groupingMinutesLabel' | t"
              [control]="form.controls.minutes"
            />
            <oc-field
              id="group-meters"
              type="number"
              [label]="'media.groupingMetersLabel' | t"
              [control]="form.controls.meters"
            />
          </div>
          <oc-choice
            kind="checkbox"
            [label]="'media.groupingGeographicLabel' | t"
            [checked]="form.controls.geographic"
          />
          <div class="oc-row">
            <button ocButton kind="submit" data-testid="grouping-run" [loading]="loading()">
              {{ 'media.groupingPreviewAction' | t }}
            </button>
          </div>
        </form>

        @if (loading()) {
          <oc-state state="loading" [label]="'media.groupingLoading' | t" />
        } @else if (loadError()) {
          <oc-state
            state="error"
            [label]="'media.groupingError' | t"
            [actionLabel]="'common.retry' | t"
            (action)="runPreview()"
          />
        } @else if (groups().length) {
          <p class="oc-metadata" role="status" data-testid="grouping-summary">
            {{ 'media.groupingCount' | t: { count: groups().length } }}
          </p>

          <ul class="groups-list oc-stack" data-testid="grouping-results">
            @for (group of groups(); track $index) {
              <li class="group-card oc-panel oc-stack">
                <div class="oc-row oc-between">
                  <strong>
                    {{
                      'media.groupingGroupHeading'
                        | t: { index: $index + 1, date: formatDate(group.date) }
                    }}
                  </strong>
                  <span class="oc-metadata">
                    {{ 'media.groupingPhotosCount' | t: { count: group.photos.length } }}
                  </span>
                </div>

                @if (
                  group.latitude !== null &&
                  group.latitude !== undefined &&
                  group.longitude !== null &&
                  group.longitude !== undefined
                ) {
                  <small class="oc-metadata" dir="ltr">
                    <bdi>{{ group.latitude }}, {{ group.longitude }}</bdi>
                  </small>
                }

                <div class="strip">
                  @for (photoId of group.photos.slice(0, 8); track photoId) {
                    <div class="strip-thumb">
                      @if (thumbOf(photoId); as src) {
                        <img [src]="src" alt="" loading="lazy" />
                      } @else {
                        <svg lucideImage [size]="18" aria-hidden="true"></svg>
                      }
                    </div>
                  }
                </div>

                <div class="oc-row">
                  <button
                    ocButton
                    [attr.data-testid]="'grouping-accept-' + $index"
                    (click)="acceptCluster(group)"
                  >
                    {{ 'media.groupingAcceptAction' | t }}
                  </button>
                  <button
                    ocButton
                    variant="secondary"
                    [attr.data-testid]="'grouping-select-' + $index"
                    (click)="selectCluster(group.photos)"
                  >
                    {{ 'media.groupingSelectCluster' | t }}
                  </button>
                </div>
              </li>
            }
          </ul>

          <oc-notice tone="info" data-testid="grouping-memories-boundary">
            {{ 'media.groupingMemoriesNote' | t }}
          </oc-notice>
        }
      </div>
    </oc-modal>
  `,
  styles: `
    .grouping-body {
      gap: var(--s4);
    }
    .controls-box {
      padding: var(--s3);
      border-radius: var(--r12);
      background: var(--surface-alt);
      gap: var(--s3);
    }
    .controls-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
      gap: var(--s3);
    }
    .groups-list {
      list-style: none;
      margin: 0;
      padding: 0;
      gap: var(--s3);
    }
    .group-card {
      gap: var(--s2);
    }
    .strip {
      display: flex;
      gap: var(--s2);
      flex-wrap: wrap;
    }
    .strip-thumb {
      inline-size: 3.5rem;
      block-size: 3.5rem;
      border-radius: var(--r8);
      overflow: hidden;
      background: var(--surface-alt);
      color: var(--primary);
      display: grid;
      place-items: center;
      border: 1px solid var(--border);
    }
    .strip-thumb img {
      inline-size: 100%;
      block-size: 100%;
      object-fit: cover;
    }
  `,
})
export class MediaGroupingDialogComponent implements OnDestroy {
  private readonly media = inject(MediaDomain);
  private readonly lifecycle = inject(Lifecycle);
  private readonly i18n = inject(I18n);

  readonly clusterSelected = output<readonly string[]>();
  readonly groupAccepted = output<MediaProposedGroup>();

  private readonly dialog = viewChild.required<Modal>('dialog');

  protected readonly photoIds = signal<readonly string[]>([]);
  protected readonly loading = signal(false);
  protected readonly loadError = signal(false);
  protected readonly groups = signal<readonly MediaProposedGroup[]>([]);
  protected readonly thumbs = signal<Readonly<Record<string, string>>>({});

  protected readonly form = new FormGroup({
    minutes: new FormControl('180', {
      nonNullable: true,
      validators: [Validators.required, Validators.min(1), Validators.max(1440)],
    }),
    meters: new FormControl('1000', {
      nonNullable: true,
      validators: [Validators.required, Validators.min(1), Validators.max(100000)],
    }),
    geographic: new FormControl(true, { nonNullable: true }),
  });

  private readonly subs = new Set<Subscription>();
  private readonly unregisterLifecycle: () => void;

  constructor() {
    this.unregisterLifecycle = this.lifecycle.register(() => {
      this.reset();
      this.dialog().close();
    });
  }

  open(selectedPhotoIds: readonly string[]): void {
    const unique = Array.from(new Set(selectedPhotoIds)).slice(0, 500);
    if (!unique.length) return;
    this.photoIds.set(unique);
    this.dialog().open();
    this.runPreview();
  }

  protected runPreview(): void {
    const assets = this.photoIds();
    if (!assets.length || this.form.invalid) return;
    this.cancelSubs();
    this.loading.set(true);
    this.loadError.set(false);
    const minutes = Math.max(
      1,
      Math.min(1440, Math.round(Number(this.form.controls.minutes.value) || 180)),
    );
    const meters = Math.max(
      1,
      Math.min(100000, Math.round(Number(this.form.controls.meters.value) || 1000)),
    );
    const geographic = this.form.controls.geographic.value;

    const sub = this.media
      .groupingPreview({ assets: [...assets], minutes, meters, geographic })
      .subscribe({
        next: (rows) => {
          this.groups.set(rows);
          this.loading.set(false);
          const visibleIds = new Set<string>();
          for (const g of rows) {
            for (const id of g.photos.slice(0, 8)) visibleIds.add(id);
          }
          for (const id of visibleIds) {
            const thumbSub = this.media.acquirePreview(id, 'small').subscribe({
              next: (url) => this.thumbs.update((cur) => ({ ...cur, [id]: url })),
              error: () => {
                /* keep fallback */
              },
            });
            this.track(thumbSub);
          }
        },
        error: () => {
          this.loadError.set(true);
          this.loading.set(false);
        },
      });
    this.track(sub);
  }

  protected selectCluster(ids: readonly string[]): void {
    this.clusterSelected.emit(ids);
    this.dialog().close();
  }

  protected acceptCluster(group: MediaProposedGroup): void {
    this.groupAccepted.emit(group);
    this.dialog().close();
  }

  protected thumbOf(id: string): string | null {
    const raw = this.thumbs()[id];
    return raw ? localPreview(raw) : null;
  }

  protected formatDate(value: string): string {
    return formatAssetDate(value, this.i18n);
  }

  protected reset(): void {
    this.cancelSubs();
    this.photoIds.set([]);
    this.groups.set([]);
    this.thumbs.set({});
    this.loading.set(false);
    this.loadError.set(false);
  }

  private track(sub: Subscription): void {
    this.subs.add(sub);
    sub.add(() => this.subs.delete(sub));
  }

  private cancelSubs(): void {
    for (const sub of this.subs) sub.unsubscribe();
    this.subs.clear();
  }

  ngOnDestroy(): void {
    this.unregisterLifecycle();
    this.reset();
  }
}
