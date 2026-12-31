import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnDestroy,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { LucideCopy, LucideRefreshCw } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { fallbackErrorKey, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { AdminDomain, adminNumeric, type TicketViewModel } from '@domains/admin/index';
import { Button } from '@shared/ui/buttons';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';
import { Pager } from '@shared/ui/navigation';

const PAGE_SIZE = 50;

@Component({
  selector: 'oc-admin-support-page',
  imports: [
    TranslatePipe,
    LucideRefreshCw,
    LucideCopy,
    Button,
    NoticeView,
    StateView,
    Modal,
    Pager,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="oc-stack admin-page" data-testid="admin-support-page">
      <header class="oc-row oc-between">
        <div class="oc-stack heading-group">
          <h1>{{ 'admin-operations.supportTitle' | t }}</h1>
          <p class="lead">{{ 'admin-operations.supportSubtitle' | t }}</p>
        </div>
        <button
          ocButton
          variant="secondary"
          data-testid="support-refresh"
          [loading]="loading()"
          (click)="load(offset())"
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
          data-testid="support-feedback"
        >
          {{ feedbackMessage() }}
        </oc-notice>
      }

      @if (loading()) {
        <oc-state state="loading" [label]="'common.loading' | t" />
      } @else if (loadError()) {
        <oc-state
          state="error"
          [label]="'admin-operations.supportLoadError' | t"
          [actionLabel]="'common.retry' | t"
          (action)="load(offset())"
        />
      } @else if (!tickets().length) {
        <oc-state state="empty" [label]="'admin-operations.supportEmpty' | t" />
      } @else {
        <div class="oc-panel table-wrap">
          <table class="admin-table" data-testid="admin-support-table">
            <thead>
              <tr>
                <th scope="col">{{ 'admin-operations.supportColId' | t }}</th>
                <th scope="col">{{ 'admin-operations.supportColUser' | t }}</th>
                <th scope="col">{{ 'admin-operations.supportColTopic' | t }}</th>
                <th scope="col">{{ 'admin-operations.supportColStatus' | t }}</th>
                <th scope="col">{{ 'admin-operations.supportColVersion' | t }}</th>
                <th scope="col">{{ 'admin-operations.supportColActions' | t }}</th>
              </tr>
            </thead>
            <tbody>
              @for (ticket of tickets(); track ticket.id) {
                <tr [attr.data-testid]="'ticket-row-' + ticket.id">
                  <td>
                    <code dir="ltr" class="id-code">{{ ticket.id }}</code>
                  </td>
                  <td>
                    <div class="oc-row id-cell">
                      <code dir="ltr" class="id-code">{{ ticket.userId }}</code>
                      <button
                        ocButton
                        variant="ghost"
                        [iconLabel]="'admin.copyId' | t"
                        (click)="copyId(ticket.userId)"
                      >
                        <svg lucideCopy [size]="14" aria-hidden="true"></svg>
                      </button>
                    </div>
                  </td>
                  <td>
                    <bdi>{{ ticket.topic }}</bdi>
                  </td>
                  <td>
                    <span class="pill" [class.ok]="ticket.closed">
                      {{
                        (ticket.closed
                          ? 'admin-operations.supportClosed'
                          : 'admin-operations.supportOpen'
                        ) | t
                      }}
                    </span>
                  </td>
                  <td>{{ formatNumber(ticket.version) }}</td>
                  <td>
                    @if (!ticket.closed) {
                      <button
                        ocButton
                        variant="secondary"
                        [attr.data-testid]="'ticket-resolve-' + ticket.id"
                        [loading]="busyId() === ticket.id"
                        [blocked]="!!busyId()"
                        (click)="promptResolve(ticket)"
                      >
                        {{ 'admin-operations.supportResolve' | t }}
                      </button>
                    } @else {
                      <span class="oc-metadata">—</span>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <oc-pager
          [label]="'admin-operations.supportTitle' | t"
          [previousLabel]="'common.previous' | t"
          [nextLabel]="'common.next' | t"
          [hasPrevious]="offset() > 0"
          [hasNext]="tickets().length === pageSize"
          [busy]="loading()"
          [current]="'admin.accountsPaginationPage' | t: { offset: offset() }"
          (page)="changePage($event)"
        />
      }
    </div>

    <oc-modal
      #confirmModal
      [heading]="'admin-operations.supportResolveConfirmTitle' | t"
      [closeLabel]="'common.close' | t"
      [cancelLabel]="'common.cancel' | t"
      [confirmLabel]="'admin-operations.supportResolve' | t"
      (confirmed)="confirmResolve()"
      (closed)="pendingTicket.set(null)"
    >
      @if (pendingTicket(); as t) {
        <p>{{ 'admin-operations.supportResolveConfirmBody' | t: { id: t.id } }}</p>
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
      max-inline-size: 10rem;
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
  `,
})
export class AdminSupportPage implements OnInit, OnDestroy {
  private readonly admin = inject(AdminDomain);
  private readonly lifecycle = inject(Lifecycle);
  private readonly i18n = inject(I18n);

  private readonly confirmModal = viewChild.required<Modal>('confirmModal');

  protected readonly pageSize = PAGE_SIZE;
  protected readonly offset = signal(0);
  protected readonly tickets = signal<readonly TicketViewModel[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly busyId = signal('');
  protected readonly feedbackMessage = signal('');
  protected readonly feedbackTone = signal<'success' | 'danger' | 'warning' | 'info'>('info');
  protected readonly pendingTicket = signal<TicketViewModel | null>(null);

  private activeSub?: Subscription;
  private mutationSub?: Subscription;
  private readonly unregister: () => void;

  constructor() {
    this.unregister = this.lifecycle.register(() => {
      this.cancel();
      this.tickets.set([]);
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
    this.activeSub = this.admin.listSupportTickets(this.offset()).subscribe({
      next: (rows) => {
        this.tickets.set(rows);
        this.loading.set(false);
      },
      error: () => {
        this.tickets.set([]);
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
      this.feedbackTone.set('info');
      this.feedbackMessage.set(this.i18n.t('admin.copiedId'));
    } catch {
      /* optional */
    }
  }

  protected promptResolve(ticket: TicketViewModel): void {
    if (this.busyId()) return;
    this.pendingTicket.set(ticket);
    this.confirmModal().open();
  }

  protected confirmResolve(): void {
    const ticket = this.pendingTicket();
    if (!ticket || this.busyId()) return;
    this.busyId.set(ticket.id);
    this.feedbackMessage.set('');
    this.mutationSub?.unsubscribe();
    this.mutationSub = this.admin
      .resolveSupportTicket(ticket.id, adminNumeric(ticket.version))
      .subscribe({
        next: () => {
          this.busyId.set('');
          this.feedbackTone.set('success');
          this.feedbackMessage.set(this.i18n.t('admin-operations.supportResolvedBanner'));
          this.load(this.offset());
        },
        error: (err: unknown) => {
          this.busyId.set('');
          const mapped = mapApiError(err);
          if (mapped.status === 409) {
            this.feedbackTone.set('warning');
            this.feedbackMessage.set(this.i18n.t('admin-operations.supportConflictBanner'));
            this.load(this.offset());
            return;
          }
          this.feedbackTone.set('danger');
          this.feedbackMessage.set(mapped.title || this.i18n.t(fallbackErrorKey(mapped)));
        },
      });
  }

  protected formatNumber(value: number | string | null | undefined): string {
    return this.i18n.number(adminNumeric(value));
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
