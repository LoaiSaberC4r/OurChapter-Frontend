import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnDestroy,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { LucideDatabase, LucideRefreshCw } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { fallbackErrorKey, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import type { CommandTicket } from '@core/operations/commands';
import { AdminDomain, type AdminReceiptModel, type BackupStatusModel } from '@domains/admin/index';
import { Button } from '@shared/ui/buttons';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';
import { Pager } from '@shared/ui/navigation';

const PAGE_SIZE = 50;

@Component({
  selector: 'oc-admin-backups-page',
  imports: [
    TranslatePipe,
    LucideRefreshCw,
    LucideDatabase,
    Button,
    NoticeView,
    StateView,
    Modal,
    Pager,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="oc-stack admin-page" data-testid="admin-backups-page">
      <header class="oc-row oc-between">
        <div class="oc-stack heading-group">
          <h1>{{ 'admin-operations.backupsTitle' | t }}</h1>
          <p class="lead">{{ 'admin-operations.backupsSubtitle' | t }}</p>
        </div>
        <div class="oc-row actions">
          <button
            ocButton
            data-testid="backups-start-btn"
            [loading]="starting()"
            [blocked]="starting() || !!busyId()"
            (click)="startModal.open()"
          >
            <svg lucideDatabase [size]="16" aria-hidden="true"></svg>
            {{ 'admin-operations.backupsStartAction' | t }}
          </button>
          <button
            ocButton
            variant="secondary"
            data-testid="backups-refresh"
            [loading]="loading()"
            (click)="load(offset())"
          >
            <svg lucideRefreshCw [size]="16" aria-hidden="true"></svg>
            {{ (loading() ? 'admin.refreshing' : 'admin.refresh') | t }}
          </button>
        </div>
      </header>

      <oc-notice tone="info">{{ 'admin-operations.backupsBoundaryNotice' | t }}</oc-notice>

      @if (feedbackMessage()) {
        <oc-notice
          [tone]="feedbackTone()"
          [dismissLabel]="'common.close' | t"
          (dismiss)="feedbackMessage.set('')"
          data-testid="backups-feedback"
        >
          {{ feedbackMessage() }}
        </oc-notice>
      }

      @if (loading()) {
        <oc-state state="loading" [label]="'common.loading' | t" />
      } @else if (loadError()) {
        <oc-state
          state="error"
          [label]="'admin-operations.backupsLoadError' | t"
          [actionLabel]="'common.retry' | t"
          (action)="load(offset())"
        />
      } @else if (!backups().length) {
        <oc-state state="empty" [label]="'admin-operations.backupsEmpty' | t" />
      } @else {
        <div class="oc-panel table-wrap">
          <table class="admin-table" data-testid="admin-backups-table">
            <thead>
              <tr>
                <th scope="col">{{ 'admin-operations.backupsColId' | t }}</th>
                <th scope="col">{{ 'admin-operations.backupsColState' | t }}</th>
                <th scope="col">{{ 'admin-operations.backupsColCreated' | t }}</th>
                <th scope="col">{{ 'admin-operations.backupsColCompleted' | t }}</th>
                <th scope="col">{{ 'admin-operations.backupsColVerification' | t }}</th>
                <th scope="col">{{ 'admin-operations.backupsColVerifiedAt' | t }}</th>
                <th scope="col">{{ 'admin-operations.backupsColActions' | t }}</th>
              </tr>
            </thead>
            <tbody>
              @for (item of backups(); track item.id) {
                <tr [attr.data-testid]="'backup-row-' + item.id">
                  <td>
                    <code dir="ltr" class="id-code">{{ item.id }}</code>
                  </td>
                  <td>
                    <span
                      class="pill"
                      [class.ok]="item.state === 'completed'"
                      [class.danger]="item.state === 'failed'"
                    >
                      {{ item.state }}
                    </span>
                  </td>
                  <td>{{ formatInstant(item.created) }}</td>
                  <td>{{ formatInstant(item.completed) }}</td>
                  <td>{{ item.verification || '—' }}</td>
                  <td>{{ formatInstant(item.verified) }}</td>
                  <td>
                    <div class="oc-row row-actions">
                      <button ocButton variant="ghost" (click)="inspectBackup(item.id)">
                        {{ 'admin-operations.backupsInspectAction' | t }}
                      </button>
                      @if (item.state === 'completed' && !item.retired) {
                        <button
                          ocButton
                          variant="secondary"
                          [attr.data-testid]="'backup-verify-' + item.id"
                          [loading]="busyId() === item.id"
                          [blocked]="!!busyId() || starting()"
                          (click)="openVerify(item)"
                        >
                          {{ 'admin-operations.backupsVerifyAction' | t }}
                        </button>
                      }
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <oc-pager
          [label]="'admin-operations.backupsTitle' | t"
          [previousLabel]="'common.previous' | t"
          [nextLabel]="'common.next' | t"
          [hasPrevious]="offset() > 0"
          [hasNext]="backups().length === pageSize"
          [busy]="loading()"
          [current]="'admin.accountsPaginationPage' | t: { offset: offset() }"
          (page)="changePage($event)"
        />
      }
    </div>

    <oc-modal
      #startModal
      [heading]="'admin-operations.backupsStartConfirmTitle' | t"
      [closeLabel]="'common.close' | t"
      [cancelLabel]="'common.cancel' | t"
      [confirmLabel]="'admin-operations.backupsStartAction' | t"
      (confirmed)="startManualBackup()"
    >
      <p>{{ 'admin-operations.backupsStartConfirmBody' | t }}</p>
    </oc-modal>

    <oc-modal
      #verifyModal
      [heading]="'admin-operations.backupsVerifyTitle' | t"
      [closeLabel]="'common.close' | t"
      [cancelLabel]="'common.cancel' | t"
      [confirmLabel]="'admin-operations.backupsVerifyAction' | t"
      (confirmed)="confirmVerify()"
      (closed)="verifyTarget.set(null); verifyUntil.set('')"
    >
      @if (verifyTarget(); as target) {
        <div class="oc-stack">
          <p>{{ 'admin-operations.backupsVerifyBody' | t: { id: target.id } }}</p>
          <label class="oc-label" for="verify-until-input">
            {{ 'admin-operations.backupsVerifyUntilLabel' | t }}
          </label>
          <input
            id="verify-until-input"
            type="text"
            dir="ltr"
            class="oc-input"
            [value]="verifyUntil()"
            (input)="verifyUntil.set(inputValue($event))"
          />
          <small class="oc-metadata">{{ 'admin-operations.backupsVerifyUntilHint' | t }}</small>
        </div>
      }
    </oc-modal>

    <oc-modal
      #detailModal
      [heading]="'admin-operations.backupsDetailTitle' | t"
      [closeLabel]="'common.close' | t"
      (closed)="selectedBackup.set(null)"
    >
      @if (selectedBackup(); as b) {
        <dl class="detail-list oc-stack">
          <div class="detail-row">
            <dt>{{ 'admin-operations.backupsColId' | t }}</dt>
            <dd>
              <code dir="ltr">{{ b.id }}</code>
            </dd>
          </div>
          <div class="detail-row">
            <dt>{{ 'admin-operations.backupsColState' | t }}</dt>
            <dd>{{ b.state }}</dd>
          </div>
          <div class="detail-row">
            <dt>{{ 'admin-operations.backupsColCreated' | t }}</dt>
            <dd>{{ formatInstant(b.created) }}</dd>
          </div>
          <div class="detail-row">
            <dt>{{ 'admin-operations.backupsColCompleted' | t }}</dt>
            <dd>{{ formatInstant(b.completed) }}</dd>
          </div>
          <div class="detail-row">
            <dt>{{ 'admin-operations.backupsColVerification' | t }}</dt>
            <dd>{{ b.verification || '—' }}</dd>
          </div>
          <div class="detail-row">
            <dt>{{ 'admin-operations.backupsColVerifiedAt' | t }}</dt>
            <dd>{{ formatInstant(b.verified) }}</dd>
          </div>
          <div class="detail-row">
            <dt>{{ 'admin-operations.backupsColRetired' | t }}</dt>
            <dd>{{ formatInstant(b.retired) }}</dd>
          </div>
          <div class="detail-row">
            <dt>{{ 'admin-operations.jobsDetailFailure' | t }}</dt>
            <dd>
              {{
                b.failure || b.verificationFailure || ('admin-operations.jobsDetailNoFailure' | t)
              }}
            </dd>
          </div>
        </dl>
      }
    </oc-modal>
  `,
  styles: `
    .admin-page {
      gap: var(--s4);
    }
    .heading-group {
      gap: var(--s1);
    }
    .lead {
      color: var(--muted);
      margin: 0;
    }
    .actions,
    .row-actions {
      gap: var(--s2);
      flex-wrap: wrap;
    }
    .table-wrap {
      overflow-x: auto;
      padding: var(--s2);
    }
    .admin-table {
      inline-size: 100%;
      border-collapse: collapse;
    }
    th,
    td {
      text-align: start;
      padding: var(--s2) var(--s3);
      border-block-end: 1px solid var(--border);
    }
    thead th {
      color: var(--muted);
      font-size: 0.8125rem;
      white-space: nowrap;
    }
    .id-code {
      font-size: 0.8125rem;
      max-inline-size: 11rem;
      display: inline-block;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .pill {
      padding: 0.15rem 0.6rem;
      border-radius: 2rem;
      border: 1px solid var(--border);
      font-size: 0.8rem;
      font-weight: 600;
    }
    .pill.ok {
      color: var(--success);
      border-color: var(--success);
    }
    .pill.danger {
      color: var(--danger);
      border-color: var(--danger);
    }
    .detail-list {
      gap: var(--s2);
    }
    .detail-row {
      display: grid;
      gap: 0.15rem;
      padding-block-end: var(--s2);
      border-block-end: 1px solid var(--border);
    }
    .detail-row dt {
      font-size: 0.8125rem;
      color: var(--muted);
      font-weight: 600;
    }
  `,
})
export class AdminBackupsPage implements OnInit, OnDestroy {
  private readonly admin = inject(AdminDomain);
  private readonly lifecycle = inject(Lifecycle);
  private readonly i18n = inject(I18n);

  private readonly verifyModal = viewChild.required<Modal>('verifyModal');
  private readonly detailModal = viewChild.required<Modal>('detailModal');

  protected readonly pageSize = PAGE_SIZE;
  protected readonly offset = signal(0);
  protected readonly backups = signal<readonly BackupStatusModel[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly starting = signal(false);
  protected readonly busyId = signal('');
  protected readonly feedbackMessage = signal('');
  protected readonly feedbackTone = signal<'success' | 'danger' | 'warning' | 'info'>('info');
  protected readonly verifyTarget = signal<BackupStatusModel | null>(null);
  protected readonly verifyUntil = signal('');
  protected readonly selectedBackup = signal<BackupStatusModel | null>(null);

  private pendingTicket?: CommandTicket<AdminReceiptModel>;
  private readonly subs = new Set<Subscription>();
  private readonly unregister: () => void;

  constructor() {
    this.unregister = this.lifecycle.register(() => {
      this.cancelSubs();
      this.pendingTicket?.discard();
      this.pendingTicket = undefined;
      this.backups.set([]);
      this.selectedBackup.set(null);
    });
  }

  ngOnInit(): void {
    this.load(0);
  }

  protected inputValue(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected load(nextOffset: number): void {
    this.offset.set(Math.max(0, nextOffset));
    this.loading.set(true);
    this.loadError.set(false);
    const sub = this.admin.listBackups(this.offset()).subscribe({
      next: (rows) => {
        this.backups.set(rows);
        this.loading.set(false);
      },
      error: () => {
        this.backups.set([]);
        this.loadError.set(true);
        this.loading.set(false);
      },
    });
    this.track(sub);
  }

  protected changePage(direction: 'previous' | 'next'): void {
    this.load(
      direction === 'previous' ? Math.max(0, this.offset() - PAGE_SIZE) : this.offset() + PAGE_SIZE,
    );
  }

  protected inspectBackup(id: string): void {
    const sub = this.admin.getBackup(id).subscribe({
      next: (detail) => {
        this.selectedBackup.set(detail);
        this.detailModal().open();
      },
      error: (err: unknown) => {
        this.handleMutationError(err);
      },
    });
    this.track(sub);
  }

  protected startManualBackup(): void {
    if (this.starting()) return;
    this.starting.set(true);
    this.feedbackMessage.set('');
    this.pendingTicket?.discard();
    const ticket = this.admin.prepareStartBackup();
    this.pendingTicket = ticket;
    const sub = ticket.send().subscribe({
      next: (receipt) => {
        this.starting.set(false);
        this.pendingTicket = undefined;
        this.feedbackTone.set('success');
        this.feedbackMessage.set(
          this.i18n.t('admin-operations.backupsStartQueued', { id: receipt.id }),
        );
        this.load(0);
      },
      error: (err: unknown) => {
        this.starting.set(false);
        this.handleMutationError(err);
      },
    });
    this.track(sub);
  }

  protected openVerify(item: BackupStatusModel): void {
    if (this.busyId()) return;
    this.verifyTarget.set(item);
    this.verifyUntil.set('');
    this.verifyModal().open();
  }

  protected confirmVerify(): void {
    const target = this.verifyTarget();
    if (!target || this.busyId()) return;
    const until = this.verifyUntil().trim() || undefined;
    this.busyId.set(target.id);
    this.feedbackMessage.set('');
    const sub = this.admin.verifyBackup(target.id, until).subscribe({
      next: (receipt) => {
        this.busyId.set('');
        this.feedbackTone.set('success');
        this.feedbackMessage.set(
          this.i18n.t('admin-operations.backupsVerifyQueued', { id: receipt.id }),
        );
        this.load(this.offset());
      },
      error: (err: unknown) => {
        this.busyId.set('');
        this.handleMutationError(err);
      },
    });
    this.track(sub);
  }

  private handleMutationError(err: unknown): void {
    const mapped = mapApiError(err);
    if (mapped.code === 'backup.provider_managed') {
      this.feedbackTone.set('warning');
      this.feedbackMessage.set(this.i18n.t('admin-operations.backupsProviderManaged'));
      return;
    }
    if (mapped.code === 'backup.configuration') {
      this.feedbackTone.set('warning');
      this.feedbackMessage.set(this.i18n.t('admin-operations.backupsConfigUnavailable'));
      return;
    }
    this.feedbackTone.set('danger');
    this.feedbackMessage.set(mapped.title || this.i18n.t(fallbackErrorKey(mapped)));
  }

  protected formatInstant(value: string | null | undefined): string {
    if (!value) return '—';
    try {
      return this.i18n.instant(value);
    } catch {
      return value;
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
    this.unregister();
    this.cancelSubs();
    this.pendingTicket?.discard();
  }
}
