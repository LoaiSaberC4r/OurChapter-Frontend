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
  LucideImage,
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
import { MemoriesDomain, memoryNumeric, type DeletedMemoryItem } from '@domains/memories/index';
import { Button } from '@shared/ui/buttons';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';
import { ScrollAwaken } from '@shared/motion/scroll-awaken';
import { LivingText } from '@shared/typography/living-text';
import { MemoryEmblem } from './memory-emblem';

@Component({
  selector: 'oc-memory-recovery-panel',
  imports: [
    TranslatePipe,
    LucideRefreshCw,
    LucideRotateCcw,
    LucideTrash2,
    LucideCheck,
    LucideX,
    LucideImage,
    Button,
    NoticeView,
    StateView,
    Modal,
    ScrollAwaken,
    LivingText,
    MemoryEmblem,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="deleted-panel oc-stack"
      ocScrollAwaken
      aria-labelledby="deleted-mem-heading"
      data-testid="memory-recovery-panel"
    >
      <div class="panel-header oc-row oc-between">
        <div class="header-identity">
          <oc-memory-emblem kind="recovery" [active]="loading()" />
          <div class="oc-stack heading-group">
            <oc-living-text
              class="panel-whisper"
              [text]="'memories.recoveryWhisper' | t"
              variant="handwritten"
              reveal="ink"
              [durationMs]="1500"
            />
            <h2 id="deleted-mem-heading">
              <oc-living-text
                tag="span"
                variant="inherit"
                [text]="'memories.deletedTitle' | t"
                reveal="curtain"
                [durationMs]="1300"
              />
            </h2>
            <p class="oc-metadata">{{ 'memories.deletedSubtitle' | t }}</p>
          </div>
        </div>
        <button
          ocButton
          variant="secondary"
          data-testid="deleted-mem-refresh"
          [loading]="loading()"
          (click)="reload()"
        >
          <svg lucideRefreshCw [size]="16" aria-hidden="true"></svg>
          {{ 'memories.refreshAction' | t }}
        </button>
      </div>

      @if (bannerMessage()) {
        <oc-notice
          [tone]="bannerTone()"
          [dismissLabel]="'common.close' | t"
          (dismiss)="bannerMessage.set('')"
          data-testid="deleted-mem-notice"
        >
          {{ bannerMessage() }}
        </oc-notice>
      }

      @if (loading() && !items().length) {
        <oc-state state="loading" [label]="'common.loading' | t" />
      } @else if (loadError()) {
        <oc-state
          state="error"
          [label]="'errors.failed' | t"
          [actionLabel]="'common.retry' | t"
          (action)="reload()"
        />
      } @else if (!items().length) {
        <div class="oc-panel empty-card oc-stack" data-testid="deleted-mem-empty">
          <h3>{{ 'memories.deletedEmptyTitle' | t }}</h3>
          <p class="oc-metadata">{{ 'memories.deletedEmptyBody' | t }}</p>
        </div>
      } @else {
        <ul class="deleted-list oc-stack" data-testid="deleted-mem-list">
          @for (item of items(); track item.id) {
            <li
              class="deleted-card oc-panel oc-stack"
              [attr.data-testid]="'deleted-mem-' + item.id"
              [attr.data-target]="item.target"
            >
              <div class="oc-row oc-between">
                <div class="oc-row">
                  <span class="kind-icon" aria-hidden="true">
                    <svg lucideImage [size]="20"></svg>
                  </span>
                  <div class="oc-stack item-meta">
                    <strong
                      ><bdi>{{ item.title || ('memories.deletedUntitled' | t) }}</bdi></strong
                    >
                    <div class="oc-row oc-metadata">
                      @if (item.memoryDate) {
                        <span
                          ><bdi>{{ formatCivil(item.memoryDate) }}</bdi></span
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
                <span class="state-badge" [attr.data-state]="item.state">
                  {{ stateLabel(item.state) }}
                </span>
              </div>

              @if (item.state === 'pending' && isOwnProposal(item)) {
                <p class="oc-metadata">{{ 'media.deletedPendingPartnerNote' | t }}</p>
              }
              @if (item.state === 'recoverable' && !activeCouple()) {
                <p class="oc-metadata">{{ 'media.deletedPendingFounderNote' | t }}</p>
              }

              <div class="oc-row">
                @if (item.state !== 'approved') {
                  <button
                    ocButton
                    variant="secondary"
                    data-testid="deleted-mem-restore"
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
                    data-testid="deleted-mem-request-permanent"
                    [blocked]="!!busyId()"
                    (click)="openConfirm('request', item)"
                  >
                    <svg lucideTrash2 [size]="16" aria-hidden="true"></svg>
                    {{ 'media.deletedRequestPermanent' | t }}
                  </button>
                }
                @if (item.state === 'pending' && canRespond(item)) {
                  <button
                    ocButton
                    variant="danger"
                    data-testid="deleted-mem-approve-permanent"
                    [blocked]="!!busyId()"
                    (click)="openConfirm('approve', item)"
                  >
                    <svg lucideCheck [size]="16" aria-hidden="true"></svg>
                    {{ 'media.deletedApprovePermanent' | t }}
                  </button>
                  <button
                    ocButton
                    variant="secondary"
                    data-testid="deleted-mem-reject-permanent"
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
      }
    </section>

    <oc-modal
      #confirmModal
      [heading]="confirmHeading()"
      [closeLabel]="'common.close' | t"
      [cancelLabel]="'common.cancel' | t"
      [confirmLabel]="confirmActionLabel()"
      [danger]="true"
      (confirmed)="runConfirmedAction()"
      (closed)="pendingAction.set(null)"
    >
      <p>{{ confirmBody() }}</p>
    </oc-modal>
  `,
  styles: `
    .deleted-panel {
      gap: var(--s4);
    }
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
    .heading-group,
    .item-meta {
      gap: var(--s1);
    }
    .empty-card {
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
    .kind-icon {
      inline-size: 2.5rem;
      block-size: 2.5rem;
      border-radius: var(--r8);
      background: var(--surface-alt);
      color: var(--primary);
      display: grid;
      place-items: center;
    }
    .state-badge {
      display: inline-flex;
      align-items: center;
      padding: 0.15rem 0.65rem;
      border-radius: 2rem;
      font-size: 0.8125rem;
      font-weight: 600;
      background: var(--surface);
      border: 1px solid var(--border);
      color: var(--text);
    }
    .state-badge[data-state='recoverable'] {
      border-color: var(--success);
      color: var(--success);
    }
    .state-badge[data-state='pending'] {
      border-color: var(--warning);
      color: var(--warning);
    }
    .state-badge[data-state='approved'] {
      border-color: var(--danger);
      color: var(--danger);
    }
  `,
})
export class MemoryRecoveryPanelComponent implements OnInit, OnDestroy {
  private readonly memoriesDomain = inject(MemoriesDomain);
  private readonly session = inject(SessionCoordinator);
  private readonly lifecycle = inject(Lifecycle);
  private readonly i18n = inject(I18n);

  readonly restored = output<void>();

  private readonly confirmModal = viewChild.required<Modal>('confirmModal');

  protected readonly items = signal<readonly DeletedMemoryItem[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly busyId = signal('');
  protected readonly bannerMessage = signal('');
  protected readonly bannerTone = signal<'success' | 'danger' | 'info'>('info');
  protected readonly pendingAction = signal<{
    kind: 'request' | 'approve';
    item: DeletedMemoryItem;
  } | null>(null);

  protected readonly activeCouple = computed(() => this.session.membership().kind === 'active');
  private readonly currentUserId = computed(() => this.session.account()?.id ?? '');

  protected readonly confirmHeading = computed(() =>
    this.pendingAction()?.kind === 'approve'
      ? this.i18n.t('media.deletedApproveConfirmTitle')
      : this.i18n.t('media.deletedRequestConfirmTitle'),
  );
  protected readonly confirmBody = computed(() =>
    this.pendingAction()?.kind === 'approve'
      ? this.i18n.t('media.deletedApproveConfirmBody')
      : this.i18n.t('media.deletedRequestConfirmBody'),
  );
  protected readonly confirmActionLabel = computed(() =>
    this.pendingAction()?.kind === 'approve'
      ? this.i18n.t('media.deletedApprovePermanent')
      : this.i18n.t('media.deletedRequestPermanent'),
  );

  private readonly subs = new Set<Subscription>();
  private readonly unregisterLifecycle: () => void;

  constructor() {
    this.unregisterLifecycle = this.lifecycle.register(() => {
      this.cancelSubs();
      this.items.set([]);
    });
  }

  ngOnInit(): void {
    this.reload();
  }

  reload(): void {
    this.cancelSubs();
    this.loading.set(true);
    this.loadError.set(false);
    const sub = this.memoriesDomain.listDeleted(0).subscribe({
      next: (rows) => {
        this.items.set(rows);
        this.loading.set(false);
      },
      error: () => {
        this.loadError.set(true);
        this.loading.set(false);
      },
    });
    this.track(sub);
  }

  protected stateLabel(state: string): string {
    if (state === 'pending') return this.i18n.t('media.deletedStatePending');
    if (state === 'approved') return this.i18n.t('media.deletedStateApproved');
    return this.i18n.t('media.deletedStateRecoverable');
  }

  protected isOwnProposal(item: DeletedMemoryItem): boolean {
    const me = this.currentUserId();
    return !!me && item.proposedBy === me;
  }

  protected canRespond(item: DeletedMemoryItem): boolean {
    const me = this.currentUserId();
    return this.activeCouple() && !!me && item.proposedBy !== me;
  }

  protected formatCivil(value: string): string {
    try {
      return this.i18n.civil(value);
    } catch {
      return value;
    }
  }

  protected formatDateTime(value: string): string {
    try {
      return this.i18n.instant(value);
    } catch {
      return value;
    }
  }

  protected restore(item: DeletedMemoryItem): void {
    this.busyId.set(item.id);
    this.bannerMessage.set('');
    const sub = this.memoriesDomain.restoreDeleted(item.id, memoryNumeric(item.version)).subscribe({
      next: () => {
        this.busyId.set('');
        this.bannerTone.set('success');
        this.bannerMessage.set(this.i18n.t('memories.deletedRestoredMemory'));
        this.restored.emit();
        this.reload();
      },
      error: (err: unknown) => this.handleError(err),
    });
    this.track(sub);
  }

  protected openConfirm(kind: 'request' | 'approve', item: DeletedMemoryItem): void {
    this.pendingAction.set({ kind, item });
    this.confirmModal().open();
  }

  protected runConfirmedAction(): void {
    const action = this.pendingAction();
    if (!action) return;
    this.busyId.set(action.item.id);
    this.bannerMessage.set('');
    const version = memoryNumeric(action.item.version);
    const req$ =
      action.kind === 'approve'
        ? this.memoriesDomain.approvePermanentDelete(action.item.id, version)
        : this.memoriesDomain.requestPermanentDelete(action.item.id, version);
    const sub = req$.subscribe({
      next: () => {
        this.busyId.set('');
        this.bannerTone.set('info');
        this.bannerMessage.set(
          this.i18n.t(
            action.kind === 'approve' ? 'media.deletedApproved' : 'media.deletedRequestSent',
          ),
        );
        this.reload();
      },
      error: (err: unknown) => this.handleError(err),
    });
    this.track(sub);
  }

  protected reject(item: DeletedMemoryItem): void {
    this.busyId.set(item.id);
    this.bannerMessage.set('');
    const sub = this.memoriesDomain
      .rejectPermanentDelete(item.id, memoryNumeric(item.version))
      .subscribe({
        next: () => {
          this.busyId.set('');
          this.bannerTone.set('info');
          this.bannerMessage.set(this.i18n.t('media.deletedRejected'));
          this.reload();
        },
        error: (err: unknown) => this.handleError(err),
      });
    this.track(sub);
  }

  private handleError(err: unknown): void {
    this.busyId.set('');
    const mapped = mapApiError(err);
    this.bannerTone.set('danger');
    if (mapped.status === 409) {
      this.bannerMessage.set(this.i18n.t('media.deletedConflict'));
      this.reload();
    } else {
      this.bannerMessage.set(mapped.title || this.i18n.t(fallbackErrorKey(mapped)));
    }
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
    this.cancelSubs();
  }
}
