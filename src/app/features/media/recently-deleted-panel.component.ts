import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnDestroy,
  OnInit,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  LucideCheck,
  LucideFileText,
  LucideFilm,
  LucideImage,
  LucideMic,
  LucideMusic,
  LucideRefreshCw,
  LucideRotateCcw,
  LucideTrash2,
  LucideX,
} from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { SessionCoordinator } from '@core/auth/session';
import { fallbackErrorKey, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { MediaDomain, numeric, shortAssetCode, type DeletedMediaItem } from '@domains/media/index';
import { Button } from '@shared/ui/buttons';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';
import { ScrollAwaken } from '@shared/motion/scroll-awaken';
import { LivingText } from '@shared/typography/living-text';
import { DarkroomEmblem } from './darkroom-emblem';
import { formatAssetDateTime, formatAssetSize, mediaKindLabel } from './media-helpers';

@Component({
  selector: 'oc-recently-deleted-panel',
  imports: [
    TranslatePipe,
    LucideRefreshCw,
    LucideRotateCcw,
    LucideTrash2,
    LucideCheck,
    LucideX,
    LucideImage,
    LucideFilm,
    LucideMusic,
    LucideMic,
    LucideFileText,
    Button,
    NoticeView,
    StateView,
    Modal,
    ScrollAwaken,
    LivingText,
    DarkroomEmblem,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="deleted-panel oc-stack"
      ocScrollAwaken
      aria-labelledby="deleted-heading"
      data-testid="recently-deleted-panel"
    >
      <div class="panel-header oc-row oc-between">
        <div class="header-identity">
          <oc-darkroom-emblem kind="vault" [active]="loading()" />
          <div class="oc-stack heading-group">
            <oc-living-text
              class="panel-whisper"
              [text]="'media.vaultWhisper' | t"
              variant="handwritten"
              reveal="ink"
              [durationMs]="1500"
            />
            <h2 id="deleted-heading">
              <oc-living-text
                tag="span"
                variant="inherit"
                [text]="'media.deletedTitle' | t"
                reveal="curtain"
                [durationMs]="1300"
              />
            </h2>
            <p class="oc-metadata">{{ 'media.deletedSubtitle' | t }}</p>
          </div>
        </div>
        <button
          ocButton
          variant="secondary"
          data-testid="deleted-refresh"
          [loading]="loading()"
          (click)="reload()"
        >
          <svg lucideRefreshCw [size]="16" aria-hidden="true"></svg>
          {{ 'media.refreshAction' | t }}
        </button>
      </div>

      @if (bannerMessage()) {
        <oc-notice
          [tone]="bannerTone()"
          [dismissLabel]="'common.close' | t"
          (dismiss)="bannerMessage.set('')"
          data-testid="deleted-status-notice"
        >
          {{ bannerMessage() }}
        </oc-notice>
      }

      @if (loading() && !items().length) {
        <oc-state state="loading" [label]="'media.deletedLoading' | t" />
      } @else if (loadError()) {
        <oc-state
          state="error"
          [label]="'media.deletedError' | t"
          [actionLabel]="'common.retry' | t"
          (action)="reload()"
        />
      } @else if (!items().length) {
        <div class="oc-panel empty-card oc-stack" data-testid="deleted-empty">
          <h3>{{ 'media.deletedEmptyTitle' | t }}</h3>
          <p class="oc-metadata">{{ 'media.deletedEmptyBody' | t }}</p>
        </div>
      } @else {
        <ul class="deleted-list oc-stack" data-testid="deleted-list">
          @for (item of items(); track item.id) {
            <li
              class="deleted-card oc-panel oc-stack"
              [attr.data-testid]="'deleted-item-' + item.id"
              [attr.data-target]="item.target"
            >
              <div class="card-top">
                <div class="kind-icon" aria-hidden="true">
                  @if (item.mediaKind === 'photo') {
                    <svg lucideImage [size]="22"></svg>
                  } @else if (item.mediaKind === 'video') {
                    <svg lucideFilm [size]="22"></svg>
                  } @else if (item.voice) {
                    <svg lucideMic [size]="22"></svg>
                  } @else if (item.mediaKind === 'audio') {
                    <svg lucideMusic [size]="22"></svg>
                  } @else {
                    <svg lucideFileText [size]="22"></svg>
                  }
                </div>

                <div class="card-info oc-stack">
                  <div class="oc-row oc-between">
                    <strong>{{ itemHeading(item) }}</strong>
                    <span
                      class="state-badge"
                      [attr.data-state]="item.state"
                      data-testid="deleted-state"
                    >
                      {{ stateLabel(item.state) }}
                    </span>
                  </div>
                  <div class="oc-row oc-metadata">
                    @if (item.mime) {
                      <span dir="ltr"
                        ><bdi>{{ item.mime }}</bdi></span
                      >
                    }
                    @if (item.size !== null && item.size !== undefined) {
                      <span
                        ><bdi>{{ sizeText(item.size) }}</bdi></span
                      >
                    }
                    <span>
                      <bdi>{{
                        'media.deletedRecoverUntil' | t: { date: formatDateTime(item.due) }
                      }}</bdi>
                    </span>
                  </div>
                </div>
              </div>

              @if (item.state === 'pending' && isOwnProposal(item)) {
                <p class="oc-metadata" data-testid="deleted-waiting-partner">
                  {{ 'media.deletedPendingPartnerNote' | t }}
                </p>
              }

              @if (item.state === 'recoverable' && !activeCouple()) {
                <p class="oc-metadata" data-testid="deleted-pending-founder-note">
                  {{ 'media.deletedPendingFounderNote' | t }}
                </p>
              }

              <div class="oc-row">
                @if (item.state !== 'approved') {
                  <button
                    ocButton
                    variant="secondary"
                    data-testid="deleted-restore"
                    [loading]="busyId() === item.id"
                    [blocked]="!!busyId()"
                    (click)="restore(item)"
                  >
                    <svg lucideRotateCcw [size]="16" aria-hidden="true"></svg>
                    {{ 'media.deletedRestore' | t }}
                  </button>
                }

                @if (item.state === 'recoverable' && activeCouple()) {
                  <button
                    ocButton
                    variant="danger"
                    data-testid="deleted-request-permanent"
                    [blocked]="!!busyId()"
                    (click)="openRequestConfirm(item)"
                  >
                    <svg lucideTrash2 [size]="16" aria-hidden="true"></svg>
                    {{ 'media.deletedRequestPermanent' | t }}
                  </button>
                }

                @if (item.state === 'pending' && canPartnerDecide(item)) {
                  <button
                    ocButton
                    variant="danger"
                    data-testid="deleted-approve-permanent"
                    [blocked]="!!busyId()"
                    (click)="openApproveConfirm(item)"
                  >
                    <svg lucideCheck [size]="16" aria-hidden="true"></svg>
                    {{ 'media.deletedApprovePermanent' | t }}
                  </button>
                  <button
                    ocButton
                    variant="secondary"
                    data-testid="deleted-reject-permanent"
                    [loading]="busyId() === item.id"
                    [blocked]="!!busyId()"
                    (click)="reject(item)"
                  >
                    <svg lucideX [size]="16" aria-hidden="true"></svg>
                    {{ 'media.deletedRejectPermanent' | t }}
                  </button>
                }
              </div>
            </li>
          }
        </ul>

        @if (hasMore()) {
          <div class="load-more-row">
            <button ocButton variant="secondary" [loading]="loadingMore()" (click)="loadMore()">
              {{ 'media.deletedLoadMore' | t }}
            </button>
          </div>
        }
      }

      <oc-modal
        #requestModal
        [heading]="'media.deletedRequestConfirmTitle' | t"
        [closeLabel]="'common.close' | t"
        [cancelLabel]="'common.cancel' | t"
        [confirmLabel]="'media.deletedRequestPermanent' | t"
        [danger]="true"
        (confirmed)="confirmRequestPermanent()"
        (closed)="pendingActionItem.set(null)"
      >
        <p>{{ 'media.deletedRequestConfirmBody' | t }}</p>
      </oc-modal>

      <oc-modal
        #approveModal
        [heading]="'media.deletedApproveConfirmTitle' | t"
        [closeLabel]="'common.close' | t"
        [cancelLabel]="'common.cancel' | t"
        [confirmLabel]="'media.deletedApprovePermanent' | t"
        [danger]="true"
        (confirmed)="confirmApprovePermanent()"
        (closed)="pendingActionItem.set(null)"
      >
        <p>{{ 'media.deletedApproveConfirmBody' | t }}</p>
      </oc-modal>
    </section>
  `,
  styles: `
    .panel-header {
      padding: clamp(1rem, 2.2vw, 1.45rem);
      border-radius: 1.35rem;
      background: var(--glass-bg, var(--surface));
      border: 1px solid var(--glass-border, var(--border));
      box-shadow: var(--glass-shadow, var(--shadow));
    }
    .header-identity {
      display: flex;
      align-items: center;
      gap: 0.9rem;
    }
    .panel-whisper {
      color: var(--warning);
      font-size: 0.98rem;
    }
    .heading-group {
      gap: var(--s1);
    }
    .empty-card {
      text-align: center;
      justify-items: center;
      padding: var(--s8);
      gap: var(--s2);
      background: var(--glass-bg, var(--surface));
      border-color: var(--glass-border, var(--border));
    }
    .deleted-list {
      list-style: none;
      margin: 0;
      padding: 0;
      gap: var(--s3);
    }
    .deleted-card {
      gap: var(--s3);
      background: var(--glass-bg, var(--surface));
      border-color: var(--glass-border, var(--border));
      box-shadow: var(--glass-shadow, none);
    }
    .card-top {
      display: grid;
      grid-template-columns: 3rem minmax(0, 1fr);
      gap: var(--s3);
      align-items: center;
    }
    .kind-icon {
      inline-size: 3rem;
      block-size: 3rem;
      border-radius: var(--r12);
      background: var(--surface-alt);
      color: var(--primary);
      display: grid;
      place-items: center;
    }
    .card-info {
      gap: var(--s1);
    }
    .state-badge {
      padding: 0.15rem 0.6rem;
      border-radius: 2rem;
      font-size: 0.8125rem;
      font-weight: 600;
      background: var(--surface);
      border: 1px solid var(--border);
      color: var(--text);
    }
    .state-badge[data-state='pending'] {
      border-color: var(--warning);
      color: var(--warning);
    }
    .state-badge[data-state='approved'] {
      border-color: var(--danger);
      color: var(--danger);
    }
    .load-more-row {
      display: flex;
      justify-content: center;
    }
  `,
})
export class RecentlyDeletedPanelComponent implements OnInit, OnDestroy {
  private readonly media = inject(MediaDomain);
  private readonly session = inject(SessionCoordinator);
  private readonly lifecycle = inject(Lifecycle);
  private readonly i18n = inject(I18n);

  readonly restored = output<string>();

  private readonly requestModal = viewChild.required<Modal>('requestModal');
  private readonly approveModal = viewChild.required<Modal>('approveModal');

  protected readonly items = signal<readonly DeletedMediaItem[]>([]);
  protected readonly loading = signal(false);
  protected readonly loadingMore = signal(false);
  protected readonly loadError = signal(false);
  protected readonly hasMore = signal(false);
  protected readonly busyId = signal('');
  protected readonly bannerMessage = signal('');
  protected readonly bannerTone = signal<'success' | 'warning' | 'danger' | 'info'>('info');
  protected readonly pendingActionItem = signal<DeletedMediaItem | null>(null);

  protected readonly activeCouple = computed(() => this.session.space()?.active === true);
  private readonly currentUserId = computed(() => this.session.account()?.id ?? '');

  private readonly subs = new Set<Subscription>();
  private readonly unregisterLifecycle: () => void;

  constructor() {
    this.unregisterLifecycle = this.lifecycle.register(() => this.clearAll());
  }

  ngOnInit(): void {
    this.reload();
  }

  reload(): void {
    this.cancelSubs();
    this.loading.set(true);
    this.loadError.set(false);
    const sub = this.media.listDeleted(0, 'media').subscribe({
      next: (rows) => {
        const mediaRows = rows.filter((r) => r.kind === 'media');
        this.items.set(mediaRows);
        this.hasMore.set(rows.length >= 50);
        this.loading.set(false);
      },
      error: () => {
        this.loadError.set(true);
        this.loading.set(false);
      },
    });
    this.track(sub);
  }

  protected loadMore(): void {
    if (this.loadingMore()) return;
    this.loadingMore.set(true);
    const offset = this.items().length;
    const sub = this.media.listDeleted(offset, 'media').subscribe({
      next: (rows) => {
        const mediaRows = rows.filter((r) => r.kind === 'media');
        this.items.update((cur) => [...cur, ...mediaRows]);
        this.hasMore.set(rows.length >= 50);
        this.loadingMore.set(false);
      },
      error: () => {
        this.loadingMore.set(false);
      },
    });
    this.track(sub);
  }

  protected restore(item: DeletedMediaItem): void {
    if (this.busyId()) return;
    this.busyId.set(item.id);
    this.bannerMessage.set('');
    const sub = this.media.restoreDeleted(item.id, numeric(item.version)).subscribe({
      next: () => {
        this.busyId.set('');
        this.bannerTone.set('success');
        this.bannerMessage.set(this.i18n.t('media.deletedRestored'));
        this.items.update((list) => list.filter((x) => x.id !== item.id));
        this.restored.emit(item.target);
      },
      error: (error: unknown) => this.handleMutationError(error),
    });
    this.track(sub);
  }

  protected openRequestConfirm(item: DeletedMediaItem): void {
    this.pendingActionItem.set(item);
    this.requestModal().open();
  }

  protected confirmRequestPermanent(): void {
    const item = this.pendingActionItem();
    this.pendingActionItem.set(null);
    if (!item || this.busyId()) return;
    this.busyId.set(item.id);
    this.bannerMessage.set('');
    const sub = this.media.requestPermanentDelete(item.id, numeric(item.version)).subscribe({
      next: () => {
        this.busyId.set('');
        this.bannerTone.set('info');
        this.bannerMessage.set(this.i18n.t('media.deletedRequestSent'));
        this.reload();
      },
      error: (error: unknown) => this.handleMutationError(error),
    });
    this.track(sub);
  }

  protected openApproveConfirm(item: DeletedMediaItem): void {
    this.pendingActionItem.set(item);
    this.approveModal().open();
  }

  protected confirmApprovePermanent(): void {
    const item = this.pendingActionItem();
    this.pendingActionItem.set(null);
    if (!item || this.busyId()) return;
    this.busyId.set(item.id);
    this.bannerMessage.set('');
    const sub = this.media.approvePermanentDelete(item.id, numeric(item.version)).subscribe({
      next: () => {
        this.busyId.set('');
        this.bannerTone.set('warning');
        this.bannerMessage.set(this.i18n.t('media.deletedApproved'));
        this.reload();
      },
      error: (error: unknown) => this.handleMutationError(error),
    });
    this.track(sub);
  }

  protected reject(item: DeletedMediaItem): void {
    if (this.busyId()) return;
    this.busyId.set(item.id);
    this.bannerMessage.set('');
    const sub = this.media.rejectPermanentDelete(item.id, numeric(item.version)).subscribe({
      next: () => {
        this.busyId.set('');
        this.bannerTone.set('info');
        this.bannerMessage.set(this.i18n.t('media.deletedRejected'));
        this.reload();
      },
      error: (error: unknown) => this.handleMutationError(error),
    });
    this.track(sub);
  }

  protected isOwnProposal(item: DeletedMediaItem): boolean {
    const me = this.currentUserId();
    return !!me && !!item.proposedBy && item.proposedBy === me;
  }

  protected canPartnerDecide(item: DeletedMediaItem): boolean {
    if (item.state !== 'pending' || !this.activeCouple()) return false;
    const me = this.currentUserId();
    return !item.proposedBy || (!!me && item.proposedBy !== me);
  }

  protected itemHeading(item: DeletedMediaItem): string {
    const label = item.mediaKind
      ? mediaKindLabel(item.mediaKind, item.voice, this.i18n)
      : this.i18n.t('media.kindAttachment');
    return this.i18n.t('media.itemTitle', {
      kind: label,
      code: shortAssetCode(item.target),
    });
  }

  protected stateLabel(state: string): string {
    switch (state) {
      case 'pending':
        return this.i18n.t('media.deletedStatePending');
      case 'approved':
        return this.i18n.t('media.deletedStateApproved');
      default:
        return this.i18n.t('media.deletedStateRecoverable');
    }
  }

  protected sizeText(size: number | string): string {
    return formatAssetSize(size, this.i18n);
  }

  protected formatDateTime(value: string): string {
    return formatAssetDateTime(value, this.i18n);
  }

  private handleMutationError(error: unknown): void {
    this.busyId.set('');
    const mapped = mapApiError(error);
    if (mapped.status === 409) {
      this.bannerTone.set('warning');
      this.bannerMessage.set(mapped.title || this.i18n.t('media.deletedConflict'));
      this.reload();
      return;
    }
    this.bannerTone.set('danger');
    this.bannerMessage.set(mapped.title || this.i18n.t(fallbackErrorKey(mapped)));
  }

  private track(sub: Subscription): void {
    this.subs.add(sub);
    sub.add(() => this.subs.delete(sub));
  }

  private cancelSubs(): void {
    for (const sub of this.subs) sub.unsubscribe();
    this.subs.clear();
  }

  private clearAll(): void {
    this.cancelSubs();
    this.items.set([]);
    this.loading.set(false);
    this.loadingMore.set(false);
    this.busyId.set('');
    this.bannerMessage.set('');
    this.pendingActionItem.set(null);
  }

  ngOnDestroy(): void {
    this.unregisterLifecycle();
    this.clearAll();
  }
}
