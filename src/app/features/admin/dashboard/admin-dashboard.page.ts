import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideActivity, LucideRefreshCw } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { AdminPermissionsService, type AdminPermission } from '@core/auth/permissions';
import { I18n, TranslatePipe, type MessageKey } from '@core/i18n/i18n';
import {
  AdminDomain,
  adminNumeric,
  type PlatformStatsModel,
  type ServiceHealthModel,
} from '@domains/admin/index';
import { Button } from '@shared/ui/buttons';
import { Stat } from '@shared/ui/cards';
import { StateView } from '@shared/ui/feedback';
import { formatStorageBytes } from '@shared/utils/catalog-artwork';

interface QuickAction {
  readonly label: MessageKey;
  readonly path: string;
  readonly queryParams?: Readonly<Record<string, string>>;
  readonly permission: AdminPermission;
  readonly testId: string;
}

const QUICK_ACTIONS: readonly QuickAction[] = [
  {
    label: 'admin.quickManageCategories',
    path: '/admin/catalog/categories',
    permission: 'catalog.manage',
    testId: 'quick-categories',
  },
  {
    label: 'admin.quickManageAccounts',
    path: '/admin/accounts',
    permission: 'accounts.manage',
    testId: 'quick-accounts',
  },
  {
    label: 'admin.quickReviewFailedJobs',
    path: '/admin/jobs',
    queryParams: { state: 'failed' },
    permission: 'jobs.manage',
    testId: 'quick-failed-jobs',
  },
  {
    label: 'admin.quickReviewStorage',
    path: '/admin/storage',
    permission: 'storage.manage',
    testId: 'quick-storage',
  },
  {
    label: 'admin.quickReviewBackups',
    path: '/admin/backups',
    permission: 'backup.manage',
    testId: 'quick-backups',
  },
  {
    label: 'admin.quickManageTemplates',
    path: '/admin/catalog/templates',
    permission: 'catalog.manage',
    testId: 'quick-templates',
  },
  {
    label: 'admin.quickManageSettings',
    path: '/admin/settings',
    permission: 'settings.manage',
    testId: 'quick-settings',
  },
];

@Component({
  selector: 'oc-admin-dashboard-page',
  imports: [RouterLink, TranslatePipe, LucideRefreshCw, LucideActivity, Button, Stat, StateView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="oc-stack admin-page" data-testid="admin-dashboard">
      <header class="oc-row oc-between page-header">
        <div class="oc-stack heading-group">
          <h1>{{ 'admin.dashboardTitle' | t }}</h1>
          <p class="lead">{{ 'admin.dashboardSubtitle' | t }}</p>
        </div>
        <button
          ocButton
          variant="secondary"
          data-testid="admin-dashboard-refresh"
          [loading]="statsLoading() || healthLoading()"
          (click)="refreshAll()"
        >
          <svg lucideRefreshCw [size]="16" aria-hidden="true"></svg>
          {{ (statsLoading() || healthLoading() ? 'admin.refreshing' : 'admin.refresh') | t }}
        </button>
      </header>

      <section
        class="oc-stack"
        aria-labelledby="kpi-section-heading"
        data-testid="admin-kpi-section"
      >
        <h2 id="kpi-section-heading" class="oc-sr">{{ 'admin.dashboardTitle' | t }}</h2>
        @if (statsLoading()) {
          <oc-state state="loading" [label]="'common.loading' | t" />
        } @else if (statsError()) {
          <oc-state
            state="error"
            [label]="'admin.statsLoadError' | t"
            [actionLabel]="'common.retry' | t"
            (action)="loadStats()"
            data-testid="admin-stats-error"
          />
        } @else if (stats(); as s) {
          <div class="kpi-grid">
            <oc-stat [label]="'admin.kpiAccounts' | t" [value]="formatNumber(s.accounts)" />
            <oc-stat [label]="'admin.kpiSpaces' | t" [value]="formatNumber(s.spaces)" />
            <oc-stat [label]="'admin.kpiMemories' | t" [value]="formatNumber(s.memories)" />
            <oc-stat [label]="'admin.kpiBooks' | t" [value]="formatNumber(s.books)" />
            <oc-stat [label]="'admin.kpiStorage' | t" [value]="formatBytes(s.bytes)" />
            <oc-stat [label]="'admin.kpiJobs' | t" [value]="formatNumber(s.jobs)" />
            <oc-stat [label]="'admin.kpiPendingJobs' | t" [value]="formatNumber(s.pendingJobs)" />
            <oc-stat [label]="'admin.kpiRunningJobs' | t" [value]="formatNumber(s.runningJobs)" />
            <oc-stat [label]="'admin.kpiFailedJobs' | t" [value]="formatNumber(s.failedJobs)" />
          </div>
        }
      </section>

      <section
        class="oc-panel oc-stack"
        aria-labelledby="health-summary-heading"
        data-testid="admin-health-summary"
      >
        <div class="oc-row oc-between">
          <h2 id="health-summary-heading" class="oc-row">
            <svg lucideActivity [size]="18" aria-hidden="true"></svg>
            {{ 'admin.healthSummaryTitle' | t }}
          </h2>
          <a class="oc-btn ghost" routerLink="/admin/health">{{ 'admin.navHealth' | t }}</a>
        </div>

        @if (healthLoading()) {
          <oc-state state="loading" [label]="'common.loading' | t" />
        } @else if (healthError()) {
          <oc-state
            state="error"
            [label]="'admin.healthLoadError' | t"
            [actionLabel]="'common.retry' | t"
            (action)="loadHealth()"
            data-testid="admin-health-error"
          />
        } @else if (health(); as h) {
          <div class="health-grid">
            <div class="health-card">
              <span class="oc-metadata">{{ 'admin.healthDatabase' | t }}</span>
              <span
                class="status-badge"
                [class.ok]="h.database"
                [class.bad]="!h.database"
                data-testid="health-db-status"
              >
                {{ (h.database ? 'admin.healthDatabaseUp' : 'admin.healthDatabaseDown') | t }}
              </span>
            </div>
            <div class="health-card">
              <span class="oc-metadata">{{ 'admin.healthFailedJobs' | t }}</span>
              <strong data-testid="health-failed-jobs">{{ formatNumber(h.failedJobs) }}</strong>
            </div>
            <div class="health-card">
              <span class="oc-metadata">{{ 'admin.healthMissingObjects' | t }}</span>
              <strong data-testid="health-missing-objects">{{
                formatNumber(h.missingObjects)
              }}</strong>
            </div>
          </div>
        }
      </section>

      @if (authorizedQuickActions().length) {
        <section
          class="oc-panel oc-stack"
          aria-labelledby="quick-actions-heading"
          data-testid="admin-quick-actions"
        >
          <h2 id="quick-actions-heading">{{ 'admin.quickActionsTitle' | t }}</h2>
          <div class="quick-grid">
            @for (action of authorizedQuickActions(); track action.testId) {
              <a
                class="oc-btn secondary"
                [routerLink]="action.path"
                [queryParams]="action.queryParams"
                [attr.data-testid]="action.testId"
              >
                {{ action.label | t }}
              </a>
            }
          </div>
        </section>
      }
    </div>
  `,
  styles: `
    .admin-page {
      gap: var(--s6);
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
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
      gap: var(--s3);
    }
    .health-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
      gap: var(--s3);
    }
    .health-card {
      display: grid;
      gap: var(--s2);
      padding: var(--s3);
      border-radius: var(--r12);
      border: 1px solid var(--border);
      background: var(--bg);
    }
    .status-badge {
      inline-size: fit-content;
      padding: 0.2rem 0.7rem;
      border-radius: 2rem;
      font-size: 0.875rem;
      font-weight: 600;
      border: 1px solid var(--border);
    }
    .status-badge.ok {
      color: var(--success);
      border-color: var(--success);
    }
    .status-badge.bad {
      color: var(--danger);
      border-color: var(--danger);
    }
    .quick-grid {
      display: flex;
      flex-wrap: wrap;
      gap: var(--s2);
    }
  `,
})
export class AdminDashboardPage implements OnInit, OnDestroy {
  private readonly admin = inject(AdminDomain);
  private readonly permissions = inject(AdminPermissionsService);
  private readonly lifecycle = inject(Lifecycle);
  private readonly i18n = inject(I18n);

  protected readonly stats = signal<PlatformStatsModel | null>(null);
  protected readonly statsLoading = signal(true);
  protected readonly statsError = signal(false);

  protected readonly health = signal<ServiceHealthModel | null>(null);
  protected readonly healthLoading = signal(true);
  protected readonly healthError = signal(false);

  protected readonly authorizedQuickActions = computed(() => {
    const granted = this.permissions.permissions();
    return QUICK_ACTIONS.filter((action) => granted.includes(action.permission));
  });

  private statsSub?: Subscription;
  private healthSub?: Subscription;
  private readonly unregister: () => void;

  constructor() {
    this.unregister = this.lifecycle.register(() => {
      this.cancel();
      this.stats.set(null);
      this.health.set(null);
    });
  }

  ngOnInit(): void {
    this.refreshAll();
  }

  protected refreshAll(): void {
    this.loadStats();
    this.loadHealth();
  }

  protected loadStats(): void {
    this.statsSub?.unsubscribe();
    this.statsLoading.set(true);
    this.statsError.set(false);
    this.statsSub = this.admin.getStatistics().subscribe({
      next: (data) => {
        this.stats.set(data);
        this.statsLoading.set(false);
      },
      error: () => {
        this.stats.set(null);
        this.statsError.set(true);
        this.statsLoading.set(false);
      },
    });
  }

  protected loadHealth(): void {
    this.healthSub?.unsubscribe();
    this.healthLoading.set(true);
    this.healthError.set(false);
    this.healthSub = this.admin.getHealth(0).subscribe({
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
  }

  protected formatNumber(value: number | string | null | undefined): string {
    return this.i18n.number(adminNumeric(value));
  }

  protected formatBytes(value: number | string | null | undefined): string {
    return formatStorageBytes(value, this.i18n.locale());
  }

  private cancel(): void {
    this.statsSub?.unsubscribe();
    this.healthSub?.unsubscribe();
    this.statsSub = undefined;
    this.healthSub = undefined;
  }

  ngOnDestroy(): void {
    this.unregister();
    this.cancel();
  }
}
