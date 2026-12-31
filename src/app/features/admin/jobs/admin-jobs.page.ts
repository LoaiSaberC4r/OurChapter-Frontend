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
import { ActivatedRoute } from '@angular/router';
import { LucideRefreshCw } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { AdminPermissionsService } from '@core/auth/permissions';
import { fallbackErrorKey, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe, type MessageKey } from '@core/i18n/i18n';
import {
  AdminDomain,
  adminNumeric,
  JOB_KINDS,
  JOB_STATES,
  type JobViewModel,
} from '@domains/admin/index';
import { Button } from '@shared/ui/buttons';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';
import { Pager } from '@shared/ui/navigation';

const PAGE_SIZE = 50;

@Component({
  selector: 'oc-admin-jobs-page',
  imports: [TranslatePipe, LucideRefreshCw, Button, NoticeView, StateView, Modal, Pager],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="oc-stack admin-page" data-testid="admin-jobs-page">
      <header class="oc-row oc-between">
        <div class="oc-stack heading-group">
          <h1>{{ 'admin-operations.jobsTitle' | t }}</h1>
          <p class="lead">{{ 'admin-operations.jobsSubtitle' | t }}</p>
        </div>
        <button
          ocButton
          variant="secondary"
          data-testid="jobs-refresh"
          [loading]="loading()"
          (click)="loadJobs(offset())"
        >
          <svg lucideRefreshCw [size]="16" aria-hidden="true"></svg>
          {{ (loading() ? 'admin.refreshing' : 'admin.refresh') | t }}
        </button>
      </header>

      @if (!hasRetryPermission()) {
        <oc-notice tone="info" data-testid="jobs-retry-notice">
          {{ 'admin-operations.jobsRetryUnavailableNotice' | t }}
        </oc-notice>
      }

      @if (feedbackMessage()) {
        <oc-notice
          [tone]="feedbackTone()"
          [dismissLabel]="'common.close' | t"
          (dismiss)="feedbackMessage.set('')"
          data-testid="jobs-feedback"
        >
          {{ feedbackMessage() }}
        </oc-notice>
      }

      <section class="oc-panel filters-row">
        <div class="oc-stack filter-field">
          <label class="oc-label" for="jobs-state-filter">
            {{ 'admin-operations.jobsFilterState' | t }}
          </label>
          <select
            id="jobs-state-filter"
            class="oc-input"
            data-testid="jobs-state-filter"
            [value]="stateFilter()"
            (change)="onStateFilterChange($event)"
          >
            <option value="">{{ 'admin-operations.jobsFilterStateAll' | t }}</option>
            @for (st of jobStates; track st) {
              <option [value]="st">{{ jobStateKey(st) | t }}</option>
            }
          </select>
        </div>

        <div class="oc-stack filter-field">
          <label class="oc-label" for="jobs-kind-filter">
            {{ 'admin-operations.jobsFilterKind' | t }}
          </label>
          <select
            id="jobs-kind-filter"
            class="oc-input"
            data-testid="jobs-kind-filter"
            [value]="kindFilter()"
            (change)="onKindFilterChange($event)"
          >
            <option value="">{{ 'admin-operations.jobsFilterKindAll' | t }}</option>
            @for (kind of jobKinds; track kind) {
              <option [value]="kind">{{ kind }}</option>
            }
          </select>
        </div>
      </section>

      @if (loading()) {
        <oc-state state="loading" [label]="'common.loading' | t" />
      } @else if (loadError()) {
        <oc-state
          state="error"
          [label]="'admin-operations.jobsLoadError' | t"
          [actionLabel]="'common.retry' | t"
          (action)="loadJobs(offset())"
        />
      } @else if (!jobs().length) {
        <oc-state state="empty" [label]="'admin-operations.jobsEmpty' | t" />
      } @else {
        <div class="oc-panel table-wrap">
          <table class="admin-table" data-testid="admin-jobs-table">
            <thead>
              <tr>
                <th scope="col">{{ 'admin-operations.jobsColId' | t }}</th>
                <th scope="col">{{ 'admin-operations.jobsColKind' | t }}</th>
                <th scope="col">{{ 'admin-operations.jobsColState' | t }}</th>
                <th scope="col">{{ 'admin-operations.jobsColAttempts' | t }}</th>
                <th scope="col">{{ 'admin-operations.jobsColProgress' | t }}</th>
                <th scope="col">{{ 'admin-operations.jobsColDue' | t }}</th>
                <th scope="col">{{ 'admin-operations.jobsColActions' | t }}</th>
              </tr>
            </thead>
            <tbody>
              @for (job of jobs(); track job.id) {
                <tr [attr.data-testid]="'job-row-' + job.id">
                  <td>
                    <code dir="ltr" class="id-code">{{ job.id }}</code>
                  </td>
                  <td>
                    <code dir="ltr">{{ job.kind }}</code>
                  </td>
                  <td>
                    <span
                      class="pill"
                      [class.danger]="job.state === 'failed'"
                      [class.ok]="job.state === 'completed'"
                    >
                      {{ jobStateLabel(job.state) }}
                    </span>
                  </td>
                  <td>{{ formatNumber(job.attempts) }} / {{ formatNumber(job.maxAttempts) }}</td>
                  <td>{{ formatNumber(job.progress) }}%</td>
                  <td>
                    <bdi>{{ formatInstant(job.due) }}</bdi>
                  </td>
                  <td>
                    <div class="oc-row row-actions">
                      <button
                        ocButton
                        variant="ghost"
                        [attr.data-testid]="'job-inspect-' + job.id"
                        (click)="inspectJob(job.id)"
                      >
                        {{ 'admin-operations.jobsInspect' | t }}
                      </button>
                      @if (canCancel(job)) {
                        <button
                          ocButton
                          variant="secondary"
                          [attr.data-testid]="'job-cancel-' + job.id"
                          [loading]="busyId() === job.id"
                          [blocked]="!!busyId()"
                          (click)="promptAction(job, 'cancel')"
                        >
                          {{ 'admin-operations.jobsCancel' | t }}
                        </button>
                      }
                      @if (canRetry(job)) {
                        <button
                          ocButton
                          variant="primary"
                          [attr.data-testid]="'job-retry-' + job.id"
                          [loading]="busyId() === job.id"
                          [blocked]="!!busyId()"
                          (click)="promptAction(job, 'retry')"
                        >
                          {{ 'admin-operations.jobsRetry' | t }}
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
          [label]="'admin-operations.jobsTitle' | t"
          [previousLabel]="'common.previous' | t"
          [nextLabel]="'common.next' | t"
          [hasPrevious]="offset() > 0"
          [hasNext]="jobs().length === pageSize"
          [busy]="loading()"
          [current]="'admin.accountsPaginationPage' | t: { offset: offset() }"
          (page)="changePage($event)"
        />
      }
    </div>

    <oc-modal
      #detailModal
      [heading]="'admin-operations.jobsDetailTitle' | t"
      [closeLabel]="'common.close' | t"
      (closed)="selectedJob.set(null)"
    >
      @if (selectedJob(); as job) {
        <dl class="detail-list oc-stack" data-testid="job-detail-panel">
          <div class="detail-row">
            <dt>{{ 'admin-operations.jobsColId' | t }}</dt>
            <dd>
              <code dir="ltr">{{ job.id }}</code>
            </dd>
          </div>
          <div class="detail-row">
            <dt>{{ 'admin-operations.jobsColKind' | t }}</dt>
            <dd>
              <code dir="ltr">{{ job.kind }}</code>
            </dd>
          </div>
          <div class="detail-row">
            <dt>{{ 'admin-operations.jobsColState' | t }}</dt>
            <dd>{{ jobStateLabel(job.state) }}</dd>
          </div>
          <div class="detail-row">
            <dt>{{ 'admin-operations.jobsColAttempts' | t }}</dt>
            <dd>{{ formatNumber(job.attempts) }} / {{ formatNumber(job.maxAttempts) }}</dd>
          </div>
          <div class="detail-row">
            <dt>{{ 'admin-operations.jobsColProgress' | t }}</dt>
            <dd>{{ formatNumber(job.progress) }}%</dd>
          </div>
          <div class="detail-row">
            <dt>{{ 'admin-operations.jobsDetailCreated' | t }}</dt>
            <dd>{{ formatInstant(job.created) }}</dd>
          </div>
          <div class="detail-row">
            <dt>{{ 'admin-operations.jobsDetailStarted' | t }}</dt>
            <dd>{{ formatInstant(job.started) }}</dd>
          </div>
          <div class="detail-row">
            <dt>{{ 'admin-operations.jobsDetailCompleted' | t }}</dt>
            <dd>{{ formatInstant(job.completed) }}</dd>
          </div>
          <div class="detail-row">
            <dt>{{ 'admin-operations.jobsDetailFailure' | t }}</dt>
            <dd>
              @if (job.failure) {
                <bdi>{{ job.failure }}</bdi>
              } @else {
                {{ 'admin-operations.jobsDetailNoFailure' | t }}
              }
            </dd>
          </div>
        </dl>
      }
    </oc-modal>

    <oc-modal
      #actionModal
      [heading]="
        (pendingAction()?.kind === 'retry'
          ? 'admin-operations.jobsRetryTitle'
          : 'admin-operations.jobsCancelTitle'
        ) | t
      "
      [closeLabel]="'common.close' | t"
      [cancelLabel]="'common.cancel' | t"
      [confirmLabel]="
        (pendingAction()?.kind === 'retry'
          ? 'admin-operations.jobsRetry'
          : 'admin-operations.jobsCancel'
        ) | t
      "
      [danger]="pendingAction()?.kind === 'cancel'"
      (confirmed)="confirmAction()"
      (closed)="pendingAction.set(null)"
    >
      @if (pendingAction(); as act) {
        <p data-testid="job-action-confirm-body">
          {{
            (act.kind === 'retry'
              ? 'admin-operations.jobsRetryBody'
              : 'admin-operations.jobsCancelBody'
            ) | t: { id: act.job.id, kind: act.job.kind }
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
    .filters-row {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
      gap: var(--s3);
    }
    .filter-field {
      gap: var(--s1);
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
    .row-actions {
      gap: var(--s2);
      flex-wrap: wrap;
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
export class AdminJobsPage implements OnInit, OnDestroy {
  private readonly admin = inject(AdminDomain);
  private readonly permissions = inject(AdminPermissionsService);
  private readonly lifecycle = inject(Lifecycle);
  private readonly route = inject(ActivatedRoute);
  private readonly i18n = inject(I18n);

  private readonly detailModal = viewChild.required<Modal>('detailModal');
  private readonly actionModal = viewChild.required<Modal>('actionModal');

  protected readonly pageSize = PAGE_SIZE;
  protected readonly jobStates = JOB_STATES;
  protected readonly jobKinds = JOB_KINDS;

  protected readonly offset = signal(0);
  protected readonly stateFilter = signal('');
  protected readonly kindFilter = signal('');
  protected readonly jobs = signal<readonly JobViewModel[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly busyId = signal('');
  protected readonly feedbackMessage = signal('');
  protected readonly feedbackTone = signal<'success' | 'danger' | 'warning' | 'info'>('info');
  protected readonly selectedJob = signal<JobViewModel | null>(null);
  protected readonly pendingAction = signal<{ job: JobViewModel; kind: 'cancel' | 'retry' } | null>(
    null,
  );

  protected readonly hasRetryPermission = computed(() =>
    this.permissions.hasPermission('jobs.retry'),
  );

  private readonly subs = new Set<Subscription>();
  private readonly unregister: () => void;

  constructor() {
    this.unregister = this.lifecycle.register(() => {
      this.cancelSubs();
      this.jobs.set([]);
      this.selectedJob.set(null);
    });
  }

  ngOnInit(): void {
    const initialState = this.route.snapshot.queryParamMap.get('state') ?? '';
    if ((JOB_STATES as readonly string[]).includes(initialState)) {
      this.stateFilter.set(initialState);
    }
    this.loadJobs(0);
  }

  protected onStateFilterChange(event: Event): void {
    this.stateFilter.set((event.target as HTMLSelectElement).value);
    this.loadJobs(0);
  }

  protected onKindFilterChange(event: Event): void {
    this.kindFilter.set((event.target as HTMLSelectElement).value);
    this.loadJobs(0);
  }

  protected loadJobs(nextOffset: number): void {
    this.offset.set(Math.max(0, nextOffset));
    this.loading.set(true);
    this.loadError.set(false);
    const sub = this.admin
      .listJobs({
        state: this.stateFilter() || undefined,
        kind: this.kindFilter() || undefined,
        offset: this.offset(),
      })
      .subscribe({
        next: (rows) => {
          this.jobs.set(rows);
          this.loading.set(false);
        },
        error: () => {
          this.jobs.set([]);
          this.loadError.set(true);
          this.loading.set(false);
        },
      });
    this.track(sub);
  }

  protected changePage(direction: 'previous' | 'next'): void {
    this.loadJobs(
      direction === 'previous' ? Math.max(0, this.offset() - PAGE_SIZE) : this.offset() + PAGE_SIZE,
    );
  }

  protected canCancel(job: JobViewModel): boolean {
    if (!this.permissions.hasPermission('jobs.manage')) return false;
    if (!['pending', 'retry-scheduled', 'running'].includes(job.state)) return false;
    if (
      (job.kind === 'backup' || job.kind === 'restore-check') &&
      !this.permissions.hasPermission('backup.manage')
    ) {
      return false;
    }
    return true;
  }

  protected canRetry(job: JobViewModel): boolean {
    if (job.state !== 'failed') return false;
    if (!this.permissions.hasPermission('jobs.retry')) return false;
    if (
      (job.kind === 'backup' || job.kind === 'restore-check' || job.kind === 'retire-backup') &&
      !this.permissions.hasPermission('backup.manage')
    ) {
      return false;
    }
    if (job.kind === 'search-rebuild' && !this.permissions.hasPermission('search.manage')) {
      return false;
    }
    return true;
  }

  protected inspectJob(id: string): void {
    const sub = this.admin.getJob(id).subscribe({
      next: (job) => {
        this.selectedJob.set(job);
        this.detailModal().open();
      },
      error: (err: unknown) => {
        const mapped = mapApiError(err);
        this.feedbackTone.set('danger');
        this.feedbackMessage.set(mapped.title || this.i18n.t(fallbackErrorKey(mapped)));
      },
    });
    this.track(sub);
  }

  protected promptAction(job: JobViewModel, kind: 'cancel' | 'retry'): void {
    if (this.busyId()) return;
    this.pendingAction.set({ job, kind });
    this.actionModal().open();
  }

  protected confirmAction(): void {
    const act = this.pendingAction();
    if (!act || this.busyId()) return;
    this.busyId.set(act.job.id);
    this.feedbackMessage.set('');
    const request$ =
      act.kind === 'retry' ? this.admin.retryJob(act.job.id) : this.admin.cancelJob(act.job.id);
    const sub = request$.subscribe({
      next: () => {
        this.busyId.set('');
        this.feedbackTone.set('success');
        this.feedbackMessage.set(
          this.i18n.t(
            act.kind === 'retry'
              ? 'admin-operations.jobsRetriedBanner'
              : 'admin-operations.jobsCancelledBanner',
          ),
        );
        this.loadJobs(this.offset());
      },
      error: (err: unknown) => {
        this.busyId.set('');
        const mapped = mapApiError(err);
        this.feedbackTone.set('danger');
        this.feedbackMessage.set(mapped.title || this.i18n.t(fallbackErrorKey(mapped)));
      },
    });
    this.track(sub);
  }

  protected jobStateKey(state: string): MessageKey {
    return `admin-operations.jobState_${state}` as MessageKey;
  }

  protected jobStateLabel(state: string): string {
    return (JOB_STATES as readonly string[]).includes(state)
      ? this.i18n.t(this.jobStateKey(state))
      : state;
  }

  protected formatNumber(value: number | string | null | undefined): string {
    return this.i18n.number(adminNumeric(value));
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
  }
}
