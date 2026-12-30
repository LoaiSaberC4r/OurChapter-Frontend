import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnDestroy,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideCopy, LucideRefreshCw, LucideShield } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { AdminPermissionsService } from '@core/auth/permissions';
import { SessionCoordinator } from '@core/auth/session';
import { fallbackErrorKey, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { AdminDomain, type AccountInfoModel } from '@domains/admin/index';
import { Button } from '@shared/ui/buttons';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';
import { Pager } from '@shared/ui/navigation';

const PAGE_SIZE = 50;

@Component({
  selector: 'oc-admin-accounts-page',
  imports: [
    RouterLink,
    TranslatePipe,
    LucideRefreshCw,
    LucideCopy,
    LucideShield,
    Button,
    NoticeView,
    StateView,
    Modal,
    Pager,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="oc-stack admin-page" data-testid="admin-accounts-page">
      <header class="oc-row oc-between">
        <div class="oc-stack heading-group">
          <h1>{{ 'admin.accountsTitle' | t }}</h1>
          <p class="lead">{{ 'admin.accountsSubtitle' | t }}</p>
        </div>
        <button
          ocButton
          variant="secondary"
          data-testid="accounts-refresh"
          [loading]="loading()"
          (click)="loadAccounts(offset())"
        >
          <svg lucideRefreshCw [size]="16" aria-hidden="true"></svg>
          {{ (loading() ? 'admin.refreshing' : 'admin.refresh') | t }}
        </button>
      </header>

      @if (feedbackMessage()) {
        <oc-notice
          [tone]="feedbackTone()"
          [dismissLabel]="'common.close' | t"
          (dismiss)="feedbackMessage.set('')"
          data-testid="accounts-feedback"
        >
          {{ feedbackMessage() }}
        </oc-notice>
      }

      <div class="oc-panel filter-box oc-stack">
        <label class="oc-label" for="accounts-local-filter">
          {{ 'admin.accountsLocalFilterLabel' | t }}
        </label>
        <input
          id="accounts-local-filter"
          type="search"
          class="oc-input"
          data-testid="accounts-local-filter"
          [value]="localFilter()"
          [placeholder]="'admin.accountsLocalFilterPlaceholder' | t"
          (input)="localFilter.set(inputValue($event))"
        />
        <small class="oc-metadata">{{ 'admin.accountsLocalFilterHint' | t }}</small>
      </div>

      @if (loading()) {
        <oc-state state="loading" [label]="'common.loading' | t" />
      } @else if (loadError()) {
        <oc-state
          state="error"
          [label]="'admin.accountsLoadError' | t"
          [actionLabel]="'common.retry' | t"
          (action)="loadAccounts(offset())"
        />
      } @else if (!accounts().length) {
        <oc-state state="empty" [label]="'admin.accountsEmpty' | t" />
      } @else if (!filteredAccounts().length) {
        <oc-state state="empty" [label]="'admin.accountsFilterEmpty' | t" />
      } @else {
        <div class="oc-panel table-wrap">
          <table class="admin-table" data-testid="admin-accounts-table">
            <thead>
              <tr>
                <th scope="col">{{ 'admin.accountsColId' | t }}</th>
                <th scope="col">{{ 'admin.accountsColEmail' | t }}</th>
                <th scope="col">{{ 'admin.accountsColConfirmed' | t }}</th>
                <th scope="col">{{ 'admin.accountsColStatus' | t }}</th>
                <th scope="col">{{ 'admin.accountsColActions' | t }}</th>
              </tr>
            </thead>
            <tbody>
              @for (acc of filteredAccounts(); track acc.id) {
                <tr [attr.data-testid]="'account-row-' + acc.id">
                  <td>
                    <div class="oc-row id-cell">
                      <code dir="ltr" class="id-code">{{ acc.id }}</code>
                      <button
                        ocButton
                        variant="ghost"
                        [iconLabel]="'admin.copyId' | t"
                        [attr.data-testid]="'copy-account-' + acc.id"
                        (click)="copyId(acc.id)"
                      >
                        <svg lucideCopy [size]="15" aria-hidden="true"></svg>
                      </button>
                    </div>
                  </td>
                  <td>
                    <div class="oc-row">
                      <bdi dir="ltr">{{ acc.email || '—' }}</bdi>
                      @if (isSelf(acc.id)) {
                        <span class="pill">{{ 'admin.accountsCurrentBadge' | t }}</span>
                      }
                    </div>
                  </td>
                  <td>
                    <span class="pill" [class.ok]="acc.confirmed">
                      {{
                        (acc.confirmed ? 'admin.accountsConfirmedYes' : 'admin.accountsConfirmedNo')
                          | t
                      }}
                    </span>
                  </td>
                  <td>
                    <span
                      class="pill"
                      [class.danger]="acc.suspended"
                      [class.ok]="!acc.suspended"
                      [attr.data-testid]="'account-status-' + acc.id"
                    >
                      {{
                        (acc.suspended
                          ? 'admin.accountsStatusSuspended'
                          : 'admin.accountsStatusActive'
                        ) | t
                      }}
                    </span>
                  </td>
                  <td>
                    <div class="oc-row row-actions">
                      @if (isSelf(acc.id)) {
                        <small class="oc-metadata">{{ 'admin.accountsSelfProtected' | t }}</small>
                      } @else {
                        <button
                          ocButton
                          [variant]="acc.suspended ? 'secondary' : 'danger'"
                          [attr.data-testid]="'toggle-suspend-' + acc.id"
                          [loading]="busyId() === acc.id"
                          [blocked]="!!busyId()"
                          (click)="promptSuspension(acc)"
                        >
                          {{
                            (acc.suspended ? 'admin.accountsReactivate' : 'admin.accountsSuspend')
                              | t
                          }}
                        </button>
                        @if (canManagePermissions()) {
                          <a
                            class="oc-btn ghost"
                            [routerLink]="['/admin/permissions']"
                            [queryParams]="{ account: acc.id }"
                            [attr.data-testid]="'manage-permissions-' + acc.id"
                          >
                            <svg lucideShield [size]="15" aria-hidden="true"></svg>
                            {{ 'admin.accountsManagePermissions' | t }}
                          </a>
                        }
                      }
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <oc-pager
          [label]="'admin.accountsTitle' | t"
          [previousLabel]="'common.previous' | t"
          [nextLabel]="'common.next' | t"
          [hasPrevious]="offset() > 0"
          [hasNext]="accounts().length === pageSize"
          [busy]="loading()"
          [current]="'admin.accountsPaginationPage' | t: { offset: offset() }"
          (page)="changePage($event)"
        />
      }
    </div>

    <oc-modal
      #confirmModal
      [heading]="
        (pendingTarget()?.suspended
          ? 'admin.accountsReactivateTitle'
          : 'admin.accountsSuspendTitle'
        ) | t
      "
      [closeLabel]="'common.close' | t"
      [cancelLabel]="'common.cancel' | t"
      [confirmLabel]="
        (pendingTarget()?.suspended ? 'admin.accountsReactivate' : 'admin.accountsSuspend') | t
      "
      [danger]="!pendingTarget()?.suspended"
      (confirmed)="confirmSuspension()"
      (closed)="pendingTarget.set(null)"
    >
      @if (pendingTarget(); as target) {
        <p data-testid="suspend-confirm-body">
          {{
            (target.suspended ? 'admin.accountsReactivateBody' : 'admin.accountsSuspendBody')
              | t: { email: target.email || target.id }
          }}
        </p>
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
    .filter-box {
      gap: var(--s2);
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
      vertical-align: middle;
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
      display: inline-flex;
      align-items: center;
      padding: 0.15rem 0.6rem;
      border-radius: 2rem;
      font-size: 0.8rem;
      font-weight: 600;
      border: 1px solid var(--border);
    }
    .pill.ok {
      color: var(--success);
      border-color: var(--success);
    }
    .pill.danger {
      color: var(--danger);
      border-color: var(--danger);
    }
    .row-actions {
      gap: var(--s2);
      flex-wrap: wrap;
    }
  `,
})
export class AdminAccountsPage implements OnInit, OnDestroy {
  private readonly admin = inject(AdminDomain);
  private readonly session = inject(SessionCoordinator);
  private readonly permissions = inject(AdminPermissionsService);
  private readonly lifecycle = inject(Lifecycle);
  private readonly i18n = inject(I18n);

  private readonly confirmModal = viewChild.required<Modal>('confirmModal');

  protected readonly pageSize = PAGE_SIZE;
  protected readonly offset = signal(0);
  protected readonly accounts = signal<readonly AccountInfoModel[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly busyId = signal('');
  protected readonly localFilter = signal('');
  protected readonly feedbackMessage = signal('');
  protected readonly feedbackTone = signal<'success' | 'danger' | 'info' | 'warning'>('info');
  protected readonly pendingTarget = signal<AccountInfoModel | null>(null);

  protected readonly canManagePermissions = computed(() =>
    this.permissions.hasPermission('permissions.manage'),
  );

  protected readonly filteredAccounts = computed(() => {
    const q = this.localFilter().trim().toLowerCase();
    const list = this.accounts();
    if (!q) return list;
    return list.filter(
      (acc) => acc.id.toLowerCase().includes(q) || (acc.email ?? '').toLowerCase().includes(q),
    );
  });

  private activeSub?: Subscription;
  private mutationSub?: Subscription;
  private readonly unregister: () => void;

  constructor() {
    this.unregister = this.lifecycle.register(() => {
      this.cancel();
      this.accounts.set([]);
    });
  }

  ngOnInit(): void {
    this.loadAccounts(0);
  }

  protected inputValue(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected isSelf(id: string): boolean {
    return this.session.account()?.id === id;
  }

  protected loadAccounts(nextOffset: number): void {
    this.activeSub?.unsubscribe();
    this.offset.set(Math.max(0, nextOffset));
    this.loading.set(true);
    this.loadError.set(false);
    this.activeSub = this.admin.listAccounts(this.offset()).subscribe({
      next: (rows) => {
        this.accounts.set(rows);
        this.loading.set(false);
      },
      error: () => {
        this.accounts.set([]);
        this.loadError.set(true);
        this.loading.set(false);
      },
    });
  }

  protected changePage(direction: 'previous' | 'next'): void {
    const next =
      direction === 'previous' ? Math.max(0, this.offset() - PAGE_SIZE) : this.offset() + PAGE_SIZE;
    this.loadAccounts(next);
  }

  protected async copyId(id: string): Promise<void> {
    try {
      await navigator.clipboard?.writeText(id);
      this.feedbackTone.set('info');
      this.feedbackMessage.set(this.i18n.t('admin.copiedId'));
    } catch {
      /* clipboard permission optional */
    }
  }

  protected promptSuspension(acc: AccountInfoModel): void {
    if (this.isSelf(acc.id) || this.busyId()) return;
    this.pendingTarget.set(acc);
    this.confirmModal().open();
  }

  protected confirmSuspension(): void {
    const target = this.pendingTarget();
    if (!target || this.isSelf(target.id) || this.busyId()) return;
    const nextSuspended = !target.suspended;
    this.busyId.set(target.id);
    this.feedbackMessage.set('');
    this.mutationSub?.unsubscribe();
    this.mutationSub = this.admin.setAccountSuspension(target.id, nextSuspended).subscribe({
      next: () => {
        this.busyId.set('');
        this.feedbackTone.set('success');
        this.feedbackMessage.set(
          this.i18n.t(
            nextSuspended ? 'admin.accountsSuspendedBanner' : 'admin.accountsReactivatedBanner',
          ),
        );
        this.loadAccounts(this.offset());
      },
      error: (err: unknown) => {
        this.busyId.set('');
        const mapped = mapApiError(err);
        this.feedbackTone.set('danger');
        this.feedbackMessage.set(mapped.title || this.i18n.t(fallbackErrorKey(mapped)));
      },
    });
  }

  private cancel(): void {
    this.activeSub?.unsubscribe();
    this.mutationSub?.unsubscribe();
    this.activeSub = undefined;
    this.mutationSub = undefined;
  }

  ngOnDestroy(): void {
    this.unregister();
    this.cancel();
  }
}
