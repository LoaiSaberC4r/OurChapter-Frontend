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
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { fallbackErrorKey, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import {
  MediaDomain,
  numeric,
  type MediaAsset,
  type MediaDependencies,
} from '@domains/media/index';
import { Button } from '@shared/ui/buttons';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';
import { mediaAssetTitle } from './media-helpers';

@Component({
  selector: 'oc-media-delete-dialog',
  imports: [TranslatePipe, Modal, Button, NoticeView, StateView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <oc-modal
      #dialog
      [heading]="'media.deleteTitle' | t"
      [closeLabel]="'common.close' | t"
      (closed)="reset()"
    >
      <div class="delete-body oc-stack" data-testid="media-delete-dialog">
        @if (asset(); as item) {
          <p class="target-label">
            <strong>{{ assetTitle(item) }}</strong>
          </p>

          @if (loadingDeps()) {
            <oc-state state="loading" [label]="'media.deleteCheckingDeps' | t" />
          } @else if (depsError()) {
            <oc-state
              state="error"
              [label]="'media.deleteDepsError' | t"
              [actionLabel]="'common.retry' | t"
              (action)="checkDependencies(item)"
            />
          } @else if (dependencies(); as deps) {
            @if (isBlocked()) {
              <oc-notice tone="danger" data-testid="delete-blocked-notice">
                <strong>{{ 'media.deleteBlockedTitle' | t }}</strong>
              </oc-notice>
              <p class="oc-metadata">{{ 'media.deleteBlockedBody' | t }}</p>
            } @else if (hasSoftWarnings()) {
              <oc-notice tone="warning" data-testid="delete-warning-notice">
                <strong>{{ 'media.deleteWarningTitle' | t }}</strong>
              </oc-notice>
              <p class="oc-metadata">{{ 'media.deleteWarningBody' | t }}</p>
            } @else {
              <p class="oc-metadata">{{ 'media.deleteReadyBody' | t }}</p>
            }

            @if (
              deps.couplePhoto ||
              deps.memories.length ||
              deps.categories.length ||
              deps.books.length
            ) {
              <ul class="dep-list" data-testid="delete-dependency-list">
                @if (deps.couplePhoto) {
                  <li>{{ 'media.detailsDepCouplePhoto' | t }}</li>
                }
                @if (deps.memories.length) {
                  <li>{{ 'media.detailsDepMemories' | t: { count: deps.memories.length } }}</li>
                }
                @if (deps.categories.length) {
                  <li>{{ 'media.detailsDepCategories' | t: { count: deps.categories.length } }}</li>
                }
                @if (deps.books.length) {
                  <li>{{ 'media.detailsDepBooks' | t: { count: deps.books.length } }}</li>
                }
              </ul>
            }

            @if (submitError()) {
              <oc-notice tone="danger" data-testid="delete-error-notice">
                {{ submitError() }}
              </oc-notice>
            }

            <div class="oc-row">
              <button ocButton variant="secondary" (click)="close()">
                {{ 'common.cancel' | t }}
              </button>
              <button
                ocButton
                variant="danger"
                data-testid="delete-confirm"
                [loading]="deleting()"
                [blocked]="isBlocked()"
                (click)="confirmDelete(item)"
              >
                {{ (deleting() ? 'media.deleting' : 'media.deleteConfirm') | t }}
              </button>
            </div>
          }
        }
      </div>
    </oc-modal>
  `,
  styles: `
    .delete-body {
      gap: var(--s3);
    }
    .target-label {
      margin: 0;
    }
    .dep-list {
      margin: 0;
      padding: var(--s3);
      padding-inline-start: 1.75rem;
      border-radius: var(--r8);
      background: var(--surface-alt);
      display: grid;
      gap: var(--s1);
    }
  `,
})
export class MediaDeleteDialogComponent implements OnDestroy {
  private readonly media = inject(MediaDomain);
  private readonly lifecycle = inject(Lifecycle);
  private readonly i18n = inject(I18n);

  readonly deleted = output<string>();

  private readonly dialog = viewChild.required<Modal>('dialog');

  protected readonly asset = signal<MediaAsset | null>(null);
  protected readonly loadingDeps = signal(false);
  protected readonly depsError = signal(false);
  protected readonly dependencies = signal<MediaDependencies | null>(null);
  protected readonly deleting = signal(false);
  protected readonly submitError = signal('');

  private sub?: Subscription;
  private readonly unregisterLifecycle: () => void;

  // Backend Recovery.Independent blocks deletion when referenced by Couple Space photo or any Memory.
  protected readonly isBlocked = computed(() => {
    const deps = this.dependencies();
    return !!deps && (deps.couplePhoto || deps.memories.length > 0);
  });

  protected readonly hasSoftWarnings = computed(() => {
    const deps = this.dependencies();
    return !!deps && !this.isBlocked() && (deps.categories.length > 0 || deps.books.length > 0);
  });

  constructor() {
    this.unregisterLifecycle = this.lifecycle.register(() => {
      this.reset();
      this.dialog().close();
    });
  }

  open(item: MediaAsset): void {
    this.asset.set(item);
    this.submitError.set('');
    this.dialog().open();
    this.checkDependencies(item);
  }

  close(): void {
    this.dialog().close();
  }

  protected checkDependencies(item: MediaAsset): void {
    this.sub?.unsubscribe();
    this.loadingDeps.set(true);
    this.depsError.set(false);
    this.dependencies.set(null);
    this.submitError.set('');
    this.sub = this.media.dependencies(item.id).subscribe({
      next: (deps) => {
        this.dependencies.set(deps);
        this.loadingDeps.set(false);
      },
      error: () => {
        this.depsError.set(true);
        this.loadingDeps.set(false);
      },
    });
  }

  protected confirmDelete(item: MediaAsset): void {
    if (this.deleting() || this.isBlocked()) return;
    this.deleting.set(true);
    this.submitError.set('');
    this.sub?.unsubscribe();
    this.sub = this.media.softDeleteMedia(item.id, numeric(item.version)).subscribe({
      next: () => {
        this.deleting.set(false);
        this.media.invalidatePreview(item.id);
        this.dialog().close();
        this.deleted.emit(item.id);
      },
      error: (error: unknown) => {
        const mapped = mapApiError(error);
        this.submitError.set(
          mapped.status === 409
            ? mapped.title || this.i18n.t('media.deleteConflict')
            : mapped.title || this.i18n.t(fallbackErrorKey(mapped)),
        );
        this.deleting.set(false);
        if (mapped.status === 409) {
          this.checkDependencies(item);
        }
      },
    });
  }

  protected assetTitle(item: MediaAsset): string {
    return mediaAssetTitle(item, this.i18n);
  }

  protected reset(): void {
    this.sub?.unsubscribe();
    this.sub = undefined;
    this.asset.set(null);
    this.dependencies.set(null);
    this.loadingDeps.set(false);
    this.depsError.set(false);
    this.deleting.set(false);
    this.submitError.set('');
  }

  ngOnDestroy(): void {
    this.unregisterLifecycle();
    this.reset();
  }
}
