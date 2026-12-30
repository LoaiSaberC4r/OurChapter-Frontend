import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { LucideRefreshCw } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { I18n, TranslatePipe, type MessageKey } from '@core/i18n/i18n';
import { AdminDomain, adminNumeric, type SecurityCountModel } from '@domains/admin/index';
import { Button } from '@shared/ui/buttons';
import { Stat } from '@shared/ui/cards';
import { StateView } from '@shared/ui/feedback';

const KNOWN_EVENTS = new Set([
  'security.rate',
  'security.denied',
  'refresh.reuse',
  'permissions.changed',
  'login.failed',
  'recovery.failed',
  'reset.failed',
]);

@Component({
  selector: 'oc-admin-security-page',
  imports: [TranslatePipe, LucideRefreshCw, Button, Stat, StateView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="oc-stack admin-page" data-testid="admin-security-page">
      <header class="oc-row oc-between">
        <div class="oc-stack heading-group">
          <h1>{{ 'admin-operations.securityTitle' | t }}</h1>
          <p class="lead">{{ 'admin-operations.securitySubtitle' | t }}</p>
        </div>
        <button
          ocButton
          variant="secondary"
          data-testid="security-refresh"
          [loading]="loading()"
          (click)="load()"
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
          [label]="'admin-operations.securityLoadError' | t"
          [actionLabel]="'common.retry' | t"
          (action)="load()"
        />
      } @else {
        <div class="kpi-grid">
          <oc-stat
            [label]="'admin-operations.securityTotalEvents' | t"
            [value]="formatNumber(totalEvents())"
          />
        </div>

        @if (!counts().length) {
          <oc-state state="empty" [label]="'admin-operations.securityEmpty' | t" />
        } @else {
          <div class="oc-panel table-wrap">
            <table class="admin-table" data-testid="admin-security-table">
              <thead>
                <tr>
                  <th scope="col">{{ 'admin-operations.securityColEvent' | t }}</th>
                  <th scope="col">{{ 'admin-operations.securityColCount' | t }}</th>
                </tr>
              </thead>
              <tbody>
                @for (row of counts(); track row.event) {
                  <tr>
                    <td>
                      <div class="oc-stack">
                        <strong>{{ eventLabel(row.event) }}</strong>
                        <code dir="ltr" class="oc-metadata">{{ row.event }}</code>
                      </div>
                    </td>
                    <td>{{ formatNumber(row.occurrences) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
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
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
      gap: var(--s3);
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
    }
  `,
})
export class AdminSecurityPage implements OnInit, OnDestroy {
  private readonly admin = inject(AdminDomain);
  private readonly lifecycle = inject(Lifecycle);
  private readonly i18n = inject(I18n);

  protected readonly counts = signal<readonly SecurityCountModel[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly totalEvents = computed(() =>
    this.counts().reduce((sum, item) => sum + adminNumeric(item.occurrences), 0),
  );

  private activeSub?: Subscription;
  private readonly unregister: () => void;

  constructor() {
    this.unregister = this.lifecycle.register(() => {
      this.activeSub?.unsubscribe();
      this.counts.set([]);
    });
  }

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.activeSub?.unsubscribe();
    this.loading.set(true);
    this.loadError.set(false);
    this.activeSub = this.admin.getSecurity().subscribe({
      next: (rows) => {
        this.counts.set(rows);
        this.loading.set(false);
      },
      error: () => {
        this.counts.set([]);
        this.loadError.set(true);
        this.loading.set(false);
      },
    });
  }

  protected eventLabel(event: string): string {
    if (KNOWN_EVENTS.has(event)) {
      return this.i18n.t(`admin-operations.sec_${event.replaceAll('.', '_')}` as MessageKey);
    }
    return event;
  }

  protected formatNumber(value: number | string | null | undefined): string {
    return this.i18n.number(adminNumeric(value));
  }

  ngOnDestroy(): void {
    this.unregister();
    this.activeSub?.unsubscribe();
  }
}
