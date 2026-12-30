import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { LucideRefreshCw } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { AdminDomain, type AuditViewModel } from '@domains/admin/index';
import { Button } from '@shared/ui/buttons';
import { StateView } from '@shared/ui/feedback';
import { Pager } from '@shared/ui/navigation';

const PAGE_SIZE = 100;

@Component({
  selector: 'oc-admin-audit-page',
  imports: [TranslatePipe, LucideRefreshCw, Button, StateView, Pager],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="oc-stack admin-page" data-testid="admin-audit-page">
      <header class="oc-row oc-between">
        <div class="oc-stack heading-group">
          <h1>{{ 'admin-operations.auditTitle' | t }}</h1>
          <p class="lead">{{ 'admin-operations.auditSubtitle' | t }}</p>
        </div>
        <button
          ocButton
          variant="secondary"
          data-testid="audit-refresh"
          [loading]="loading()"
          (click)="load(offset())"
        >
          <svg lucideRefreshCw [size]="16" aria-hidden="true"></svg>
          {{ (loading() ? 'admin.refreshing' : 'admin.refresh') | t }}
        </button>
      </header>

      @if (loading()) {
        <oc-state state="loading" [label]="'common.loading' | t" />
      } @else if (loadError()) {
        <oc-state
          state="error"
          [label]="'admin-operations.auditLoadError' | t"
          [actionLabel]="'common.retry' | t"
          (action)="load(offset())"
        />
      } @else if (!logs().length) {
        <oc-state state="empty" [label]="'admin-operations.auditEmpty' | t" />
      } @else {
        <div class="oc-panel table-wrap">
          <table class="admin-table" data-testid="admin-audit-table">
            <thead>
              <tr>
                <th scope="col">{{ 'admin-operations.auditColAction' | t }}</th>
                <th scope="col">{{ 'admin-operations.auditColTime' | t }}</th>
                <th scope="col">{{ 'admin-operations.auditColActor' | t }}</th>
                <th scope="col">{{ 'admin-operations.auditColTarget' | t }}</th>
                <th scope="col">{{ 'admin-operations.auditColMetadata' | t }}</th>
              </tr>
            </thead>
            <tbody>
              @for (entry of logs(); track $index) {
                <tr>
                  <td>
                    <code dir="ltr">{{ entry.action }}</code>
                  </td>
                  <td>
                    <bdi>{{ formatInstant(entry.at) }}</bdi>
                  </td>
                  <td>
                    <code dir="ltr" class="id-code">{{ entry.userId }}</code>
                  </td>
                  <td>
                    <code dir="ltr" class="id-code">{{ entry.target || '—' }}</code>
                  </td>
                  <td>
                    <bdi>{{ entry.fields || entry.description || '—' }}</bdi>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <oc-pager
          [label]="'admin-operations.auditTitle' | t"
          [previousLabel]="'common.previous' | t"
          [nextLabel]="'common.next' | t"
          [hasPrevious]="offset() > 0"
          [hasNext]="logs().length === pageSize"
          [busy]="loading()"
          [current]="'admin.accountsPaginationPage' | t: { offset: offset() }"
          (page)="changePage($event)"
        />
      }
    </div>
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
  `,
})
export class AdminAuditPage implements OnInit, OnDestroy {
  private readonly admin = inject(AdminDomain);
  private readonly lifecycle = inject(Lifecycle);
  private readonly i18n = inject(I18n);

  protected readonly pageSize = PAGE_SIZE;
  protected readonly offset = signal(0);
  protected readonly logs = signal<readonly AuditViewModel[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);

  private activeSub?: Subscription;
  private readonly unregister: () => void;

  constructor() {
    this.unregister = this.lifecycle.register(() => {
      this.activeSub?.unsubscribe();
      this.logs.set([]);
    });
  }

  ngOnInit(): void {
    this.load(0);
  }

  protected load(nextOffset: number): void {
    this.activeSub?.unsubscribe();
    this.offset.set(Math.max(0, nextOffset));
    this.loading.set(true);
    this.loadError.set(false);
    this.activeSub = this.admin.listAuditLogs(this.offset()).subscribe({
      next: (rows) => {
        this.logs.set(rows);
        this.loading.set(false);
      },
      error: () => {
        this.logs.set([]);
        this.loadError.set(true);
        this.loading.set(false);
      },
    });
  }

  protected changePage(direction: 'previous' | 'next'): void {
    this.load(
      direction === 'previous' ? Math.max(0, this.offset() - PAGE_SIZE) : this.offset() + PAGE_SIZE,
    );
  }

  protected formatInstant(value: string | null | undefined): string {
    if (!value) return '—';
    try {
      return this.i18n.instant(value);
    } catch {
      return value;
    }
  }

  ngOnDestroy(): void {
    this.unregister();
    this.activeSub?.unsubscribe();
  }
}
