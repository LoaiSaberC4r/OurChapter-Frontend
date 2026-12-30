import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnDestroy,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { LucideHardDrive, LucideRefreshCw } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { fallbackErrorKey, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import type { CommandTicket } from '@core/operations/commands';
import {
  AdminDomain,
  adminNumeric,
  type AdminReceiptModel,
  type JobViewModel,
  type StorageHealthModel,
} from '@domains/admin/index';
import { Button } from '@shared/ui/buttons';
import { Stat } from '@shared/ui/cards';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';

@Component({
  selector: 'oc-admin-storage-page',
  imports: [
    TranslatePipe,
    LucideRefreshCw,
    LucideHardDrive,
    Button,
    Stat,
    NoticeView,
    StateView,
    Modal,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="oc-stack admin-page" data-testid="admin-storage-page">
      <header class="oc-row oc-between">
        <div class="oc-stack heading-group">
          <h1>{{ 'admin-operations.storageTitle' | t }}</h1>
          <p class="lead">{{ 'admin-operations.storageSubtitle' | t }}</p>
        </div>
        <div class="oc-row actions">
          <button
            ocButton
            data-testid="storage-reconcile-btn"
            [loading]="starting()"
            [blocked]="starting()"
            (click)="promptReconcile()"
          >
            <svg lucideHardDrive [size]="16" aria-hidden="true"></svg>
            {{ 'admin-operations.storageReconcileAction' | t }}
          </button>
          <button
            ocButton
            variant="secondary"
            data-testid="storage-refresh"
            [loading]="healthLoading() || historyLoading()"
            (click)="refreshAll()"
          >
            <svg lucideRefreshCw [size]="16" aria-hidden="true"></svg>
            {{ (healthLoading() || historyLoading() ? 'admin.refreshing' : 'admin.refresh') | t }}
          </button>
        </div>
      </header>

      <oc-notice tone="info">{{ 'admin-operations.storagePrivacyNotice' | t }}</oc-notice>

      @if (feedbackMessage()) {
        <oc-notice
          [tone]="feedbackTone()"
          [dismissLabel]="'common.close' | t"
          (dismiss)="feedbackMessage.set('')"
          data-testid="storage-feedback"
        >
          {{ feedbackMessage() }}
        </oc-notice>
      }

      @if (healthLoading()) {
        <oc-state state="loading" [label]="'common.loading' | t" />
      } @else if (healthError()) {
        <oc-state
          state="error"
          [label]="'admin-operations.storageLoadError' | t"
          [actionLabel]="'common.retry' | t"
          (action)="loadHealth()"
        />
      } @else if (health(); as h) {
        <div class="kpi-grid" data-testid="storage-health-stats">
          <oc-stat
            [label]="'admin-operations.storagePublished' | t"
            [value]="formatNumber(h.published)"
          />
          <oc-stat
            [label]="'admin-operations.storageStaged' | t"
            [value]="formatNumber(h.staged)"
          />
          <oc-stat
            [label]="'admin-operations.storageMissing' | t"
            [value]="formatNumber(h.missing)"
          />
          <oc-stat
            [label]="'admin-operations.storageDamaged' | t"
            [value]="formatNumber(h.damaged)"
          />
          <oc-stat
            [label]="'admin-operations.storageLastVerified' | t"
            [value]="formatLastVerified(h.lastVerified)"
          />
        </div>
      }

      <section class="oc-panel oc-stack" aria-labelledby="reconcile-history-heading">
        <h2 id="reconcile-history-heading">{{ 'admin-operations.storageHistoryTitle' | t }}</h2>
        @if (historyLoading()) {
          <oc-state state="loading" [label]="'common.loading' | t" />
        } @else if (historyError()) {
          <oc-state
            state="error"
            [label]="'admin-operations.storageLoadError' | t"
            [actionLabel]="'common.retry' | t"
            (action)="loadHistory()"
          />
        } @else if (!reconciliations().length) {
          <p class="oc-metadata">{{ 'admin-operations.storageHistoryEmpty' | t }}</p>
        } @else {
          <div class="table-wrap">
            <table class="admin-table" data-testid="storage-reconcile-table">
              <thead>
                <tr>
                  <th scope="col">{{ 'admin-operations.jobsColId' | t }}</th>
                  <th scope="col">{{ 'admin-operations.jobsColState' | t }}</th>
                  <th scope="col">{{ 'admin-operations.jobsColProgress' | t }}</th>
                  <th scope="col">{{ 'admin-operations.jobsDetailCreated' | t }}</th>
                  <th scope="col">{{ 'admin-operations.jobsDetailCompleted' | t }}</th>
                  <th scope="col">{{ 'admin-operations.jobsDetailFailure' | t }}</th>
                </tr>
              </thead>
              <tbody>
                @for (job of reconciliations(); track job.id) {
                  <tr>
                    <td>
                      <code dir="ltr">{{ job.id }}</code>
                    </td>
                    <td>{{ job.state }}</td>
                    <td>{{ formatNumber(job.progress) }}%</td>
                    <td>{{ formatInstant(job.created) }}</td>
                    <td>{{ formatInstant(job.completed) }}</td>
                    <td>{{ job.failure || ('admin-operations.jobsDetailNoFailure' | t) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    </div>

    <oc-modal
      #confirmModal
      [heading]="'admin-operations.storageReconcileConfirmTitle' | t"
      [closeLabel]="'common.close' | t"
      [cancelLabel]="'common.cancel' | t"
      [confirmLabel]="'admin-operations.storageReconcileAction' | t"
      (confirmed)="startReconciliation()"
    >
      <p>{{ 'admin-operations.storageReconcileConfirmBody' | t }}</p>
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
    .actions {
      gap: var(--s2);
      flex-wrap: wrap;
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
      gap: var(--s3);
    }
    .table-wrap {
      overflow-x: auto;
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
    }
  `,
})
export class AdminStoragePage implements OnInit, OnDestroy {
  private readonly admin = inject(AdminDomain);
  private readonly lifecycle = inject(Lifecycle);
  private readonly i18n = inject(I18n);

  private readonly confirmModal = viewChild.required<Modal>('confirmModal');

  protected readonly health = signal<StorageHealthModel | null>(null);
  protected readonly healthLoading = signal(true);
  protected readonly healthError = signal(false);

  protected readonly reconciliations = signal<readonly JobViewModel[]>([]);
  protected readonly historyLoading = signal(true);
  protected readonly historyError = signal(false);

  protected readonly starting = signal(false);
  protected readonly feedbackMessage = signal('');
  protected readonly feedbackTone = signal<'success' | 'danger' | 'warning' | 'info'>('info');

  private pendingTicket?: CommandTicket<AdminReceiptModel>;
  private readonly subs = new Set<Subscription>();
  private readonly unregister: () => void;

  constructor() {
    this.unregister = this.lifecycle.register(() => {
      this.cancelSubs();
      this.pendingTicket?.discard();
      this.pendingTicket = undefined;
      this.health.set(null);
      this.reconciliations.set([]);
    });
  }

  ngOnInit(): void {
    this.refreshAll();
  }

  protected refreshAll(): void {
    this.loadHealth();
    this.loadHistory();
  }

  protected loadHealth(): void {
    this.healthLoading.set(true);
    this.healthError.set(false);
    const sub = this.admin.getStorageHealth().subscribe({
      next: (data) => {
        this.health.set(data);
        this.healthLoading.set(false);
      },
      error: () => {
        this.health.set(null);
        this.healthError.set(true);
        this.healthLoading.set(false);
      },
    });
    this.track(sub);
  }

  protected loadHistory(): void {
    this.historyLoading.set(true);
    this.historyError.set(false);
    const sub = this.admin.listStorageReconciliations().subscribe({
      next: (rows) => {
        this.reconciliations.set(rows);
        this.historyLoading.set(false);
      },
      error: () => {
        this.reconciliations.set([]);
        this.historyError.set(true);
        this.historyLoading.set(false);
      },
    });
    this.track(sub);
  }

  protected promptReconcile(): void {
    if (this.starting()) return;
    this.confirmModal().open();
  }

  protected startReconciliation(): void {
    if (this.starting()) return;
    this.starting.set(true);
    this.feedbackMessage.set('');
    this.pendingTicket?.discard();
    const ticket = this.admin.prepareStorageReconciliation();
    this.pendingTicket = ticket;
    const sub = ticket.send().subscribe({
      next: (receipt) => {
        this.starting.set(false);
        this.pendingTicket = undefined;
        this.feedbackTone.set('success');
        this.feedbackMessage.set(
          this.i18n.t('admin-operations.storageReconcileQueued', { id: receipt.id }),
        );
        this.refreshAll();
      },
      error: (err: unknown) => {
        this.starting.set(false);
        const mapped = mapApiError(err);
        this.feedbackTone.set('danger');
        this.feedbackMessage.set(mapped.title || this.i18n.t(fallbackErrorKey(mapped)));
      },
    });
    this.track(sub);
  }

  protected formatNumber(value: number | string | null | undefined): string {
    return this.i18n.number(adminNumeric(value));
  }

  protected formatLastVerified(value: string | null | undefined): string {
    if (!value) return this.i18n.t('admin-operations.storageNeverVerified');
    return this.formatInstant(value);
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
