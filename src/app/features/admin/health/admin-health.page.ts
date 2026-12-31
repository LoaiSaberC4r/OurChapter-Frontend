import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { LucideActivity, LucideRefreshCw } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { AdminDomain, adminNumeric, type ServiceHealthModel } from '@domains/admin/index';
import { Button } from '@shared/ui/buttons';
import { Stat } from '@shared/ui/cards';
import { StateView } from '@shared/ui/feedback';

@Component({
  selector: 'oc-admin-health-page',
  imports: [TranslatePipe, LucideRefreshCw, LucideActivity, Button, Stat, StateView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="oc-stack admin-page" data-testid="admin-health-page">
      <header class="oc-row oc-between">
        <div class="oc-stack heading-group">
          <h1>{{ 'admin-operations.healthTitle' | t }}</h1>
          <p class="lead">{{ 'admin-operations.healthSubtitle' | t }}</p>
        </div>
        <button
          ocButton
          variant="secondary"
          data-testid="health-refresh"
          [loading]="loading()"
          (click)="load()"
        >
          <svg lucideRefreshCw [size]="16" aria-hidden="true"></svg>
          {{ (loading() ? 'admin.refreshing' : 'admin.refresh') | t }}
        </button>
      </header>

      <section class="oc-panel oc-row offset-bar">
        <div class="oc-stack field-group">
          <label class="oc-label" for="health-offset">
            {{ 'admin-operations.healthOffsetLabel' | t }}
          </label>
          <input
            id="health-offset"
            type="number"
            min="0"
            dir="ltr"
            class="oc-input"
            [value]="offset()"
            (input)="onOffsetChange($event)"
          />
          <small class="oc-metadata">{{ 'admin-operations.healthOffsetHelp' | t }}</small>
        </div>
        <button ocButton [loading]="loading()" (click)="load()">
          <svg lucideActivity [size]="16" aria-hidden="true"></svg>
          {{ 'admin-operations.healthRunCheck' | t }}
        </button>
      </section>

      @if (loading()) {
        <oc-state state="loading" [label]="'common.loading' | t" />
      } @else if (loadError()) {
        <oc-state
          state="error"
          [label]="'admin.healthLoadError' | t"
          [actionLabel]="'common.retry' | t"
          (action)="load()"
        />
      } @else if (health(); as h) {
        <div class="kpi-grid" data-testid="admin-health-metrics">
          <oc-stat
            [label]="'admin.healthDatabase' | t"
            [value]="(h.database ? 'admin.healthDatabaseUp' : 'admin.healthDatabaseDown') | t"
          />
          <oc-stat [label]="'admin.healthFailedJobs' | t" [value]="formatNumber(h.failedJobs)" />
          <oc-stat
            [label]="'admin.healthMissingObjects' | t"
            [value]="formatNumber(h.missingObjects)"
          />
        </div>
      }
    </div>
  `,
  styles: `
    .admin-page {
      gap: var(--s4);
    }
    .heading-group,
    .field-group {
      gap: var(--s1);
    }
    .lead {
      color: var(--muted);
      margin: 0;
    }
    .offset-bar {
      align-items: flex-end;
      gap: var(--s3);
      flex-wrap: wrap;
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
      gap: var(--s3);
    }
  `,
})
export class AdminHealthPage implements OnInit, OnDestroy {
  private readonly admin = inject(AdminDomain);
  private readonly lifecycle = inject(Lifecycle);
  private readonly i18n = inject(I18n);

  protected readonly offset = signal(0);
  protected readonly health = signal<ServiceHealthModel | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);

  private activeSub?: Subscription;
  private readonly unregister: () => void;

  constructor() {
    this.unregister = this.lifecycle.register(() => {
      this.activeSub?.unsubscribe();
      this.health.set(null);
    });
  }

  ngOnInit(): void {
    this.load();
  }

  protected onOffsetChange(event: Event): void {
    const val = Number((event.target as HTMLInputElement).value);
    this.offset.set(Number.isFinite(val) && val >= 0 ? Math.floor(val) : 0);
  }

  protected load(): void {
    this.activeSub?.unsubscribe();
    this.loading.set(true);
    this.loadError.set(false);
    this.activeSub = this.admin.getHealth(this.offset()).subscribe({
      next: (data) => {
        this.health.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.health.set(null);
        this.loadError.set(true);
        this.loading.set(false);
      },
    });
  }

  protected formatNumber(value: number | string | null | undefined): string {
    return this.i18n.number(adminNumeric(value));
  }

  ngOnDestroy(): void {
    this.unregister();
    this.activeSub?.unsubscribe();
  }
}
