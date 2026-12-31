import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { LucideCopy, LucideRefreshCw } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { AdminDomain, adminNumeric, type CoupleInfoModel } from '@domains/admin/index';
import { Button } from '@shared/ui/buttons';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Pager } from '@shared/ui/navigation';
import { formatStorageBytes } from '@shared/utils/catalog-artwork';

const PAGE_SIZE = 50;

@Component({
  selector: 'oc-admin-couples-page',
  imports: [TranslatePipe, LucideRefreshCw, LucideCopy, Button, NoticeView, StateView, Pager],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="oc-stack admin-page" data-testid="admin-couples-page">
      <header class="oc-row oc-between">
        <div class="oc-stack heading-group">
          <h1>{{ 'admin.couplesTitle' | t }}</h1>
          <p class="lead">{{ 'admin.couplesSubtitle' | t }}</p>
        </div>
        <button
          ocButton
          variant="secondary"
          data-testid="couples-refresh"
          [loading]="loading()"
          (click)="load(offset())"
        >
          <svg lucideRefreshCw [size]="16" aria-hidden="true"></svg>
          {{ (loading() ? 'admin.refreshing' : 'admin.refresh') | t }}
        </button>
      </header>

      <oc-notice tone="info">{{ 'admin.couplesPrivacyNotice' | t }}</oc-notice>

      @if (copiedNotice()) {
        <oc-notice tone="info" [dismissLabel]="'common.close' | t" (dismiss)="copiedNotice.set('')">
          {{ copiedNotice() }}
        </oc-notice>
      }

      @if (loading()) {
        <oc-state state="loading" [label]="'common.loading' | t" />
      } @else if (loadError()) {
        <oc-state
          state="error"
          [label]="'admin.couplesLoadError' | t"
          [actionLabel]="'common.retry' | t"
          (action)="load(offset())"
        />
      } @else if (!couples().length) {
        <oc-state state="empty" [label]="'admin.couplesEmpty' | t" />
      } @else {
        <div class="oc-panel table-wrap">
          <table class="admin-table" data-testid="admin-couples-table">
            <thead>
              <tr>
                <th scope="col">{{ 'admin.couplesColId' | t }}</th>
                <th scope="col">{{ 'admin.couplesColActive' | t }}</th>
                <th scope="col">{{ 'admin.couplesColRestricted' | t }}</th>
                <th scope="col">{{ 'admin.couplesColMembers' | t }}</th>
                <th scope="col">{{ 'admin.couplesColMemories' | t }}</th>
                <th scope="col">{{ 'admin.couplesColStorage' | t }}</th>
              </tr>
            </thead>
            <tbody>
              @for (item of couples(); track item.id) {
                <tr>
                  <td>
                    <div class="oc-row id-cell">
                      <code dir="ltr" class="id-code">{{ item.id }}</code>
                      <button
                        ocButton
                        variant="ghost"
                        [iconLabel]="'admin.copyId' | t"
                        (click)="copyId(item.id)"
                      >
                        <svg lucideCopy [size]="15" aria-hidden="true"></svg>
                      </button>
                    </div>
                  </td>
                  <td>
                    <span class="pill" [class.ok]="item.active">
                      {{ (item.active ? 'admin.couplesActive' : 'admin.couplesPending') | t }}
                    </span>
                  </td>
                  <td>
                    <span class="pill" [class.danger]="item.restricted">
                      {{
                        (item.restricted ? 'admin.couplesRestricted' : 'admin.couplesNormal') | t
                      }}
                    </span>
                  </td>
                  <td>{{ formatNumber(item.members) }}</td>
                  <td>{{ formatNumber(item.memories) }}</td>
                  <td>{{ formatBytes(item.originalBytes) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <oc-pager
          [label]="'admin.couplesTitle' | t"
          [previousLabel]="'common.previous' | t"
          [nextLabel]="'common.next' | t"
          [hasPrevious]="offset() > 0"
          [hasNext]="couples().length === pageSize"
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
    .id-cell {
      gap: var(--s1);
      flex-wrap: nowrap;
    }
    .id-code {
      font-size: 0.8125rem;
      max-inline-size: 12rem;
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
  `,
})
export class AdminCouplesPage implements OnInit, OnDestroy {
  private readonly admin = inject(AdminDomain);
  private readonly lifecycle = inject(Lifecycle);
  private readonly i18n = inject(I18n);

  protected readonly pageSize = PAGE_SIZE;
  protected readonly offset = signal(0);
  protected readonly couples = signal<readonly CoupleInfoModel[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly copiedNotice = signal('');

  private activeSub?: Subscription;
  private readonly unregister: () => void;

  constructor() {
    this.unregister = this.lifecycle.register(() => {
      this.activeSub?.unsubscribe();
      this.couples.set([]);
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
    this.activeSub = this.admin.listCouples(this.offset()).subscribe({
      next: (rows) => {
        this.couples.set(rows);
        this.loading.set(false);
      },
      error: () => {
        this.couples.set([]);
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

  protected async copyId(id: string): Promise<void> {
    try {
      await navigator.clipboard?.writeText(id);
      this.copiedNotice.set(this.i18n.t('admin.copiedId'));
    } catch {
      /* optional */
    }
  }

  protected formatNumber(value: number | string | null | undefined): string {
    return this.i18n.number(adminNumeric(value));
  }

  protected formatBytes(value: number | string | null | undefined): string {
    return formatStorageBytes(value, this.i18n.locale());
  }

  ngOnDestroy(): void {
    this.unregister();
    this.activeSub?.unsubscribe();
  }
}
