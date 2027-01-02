import {
  Component,
  inject,
  input,
  output,
  signal,
  DestroyRef,
  computed,
  OnInit,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FeatureAvailabilityService } from '@core/features/feature-availability';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { PrivateRequests } from '@core/operations/private-requests';
import { MemoriesDomain, MemoryComposerHandoff } from '@domains/memories/index';
import type { CategoryModel } from '@domains/categories/index';
import type { components } from '@generated/api';
import { DialogService } from '@shared/ui/dialog';
import { timer, type Subscription } from 'rxjs';

export interface BulkRow {
  id: string;
  version: number | string;
  title: string;
}
@Component({
  selector: 'oc-bulk',
  imports: [FormsModule, TranslatePipe],
  template: ` <section class="oc-journey">
    @if (visible().length || selection().length) {
      <div class="actions">
        <button [disabled]="!visible().length" (click)="changed.emit(visible())">
          {{ 'memories.selectAll' | t }}
        </button>
        @if (selection().length) {
          <strong>{{ 'memories.selected' | t: { count: selection().length } }}</strong><button
            (click)="changed.emit([])"
          >
            {{ 'memories.clear' | t }}
          </button>
        }
      </div>
    }
    @if (bulkDisabled()) {
      <div class="sheet" data-testid="bulk-feature-disabled">
        <p role="status">{{ 'memories.bulkDisabled' | t }}</p>
      </div>
    } @else if (bulkUnavailable()) {
      <div class="sheet" data-testid="bulk-feature-error">
        <p role="alert">
          {{ 'errors.featureAvailabilityError' | t }}
          <button
            type="button"
            data-testid="bulk-feature-retry"
            (click)="retryFeatureAvailability()"
          >
            {{ 'common.retry' | t }}
          </button>
        </p>
      </div>
    } @else if (uncertain()) {
      <div class="sheet">
        <p role="status">{{ 'memories.uncertainBulk' | t }}</p>
        @for (name of names.values(); track $index) {
          <bdi>{{ name }}</bdi>
        }
        <div class="actions">
          @if (ticket) {
            <button (click)="retry()" [disabled]="io.busy()">{{ 'common.retry' | t }}</button>
          }
          <button (click)="reconcile()" [disabled]="io.busy()">{{ 'memories.refresh' | t }}</button>
        </div>
      </div>
    } @else if (selection().length && !running() && (!job || status())) {
      <div class="sheet">
        <label
          >{{ 'memories.bulk' | t }}
          <select [(ngModel)]="action">
            @for (a of restore() ? ['restore'] : actions; track a) {
              <option [value]="a">{{ 'memories.' + a | t }}</option>
            }
          </select></label
        >
        @if (!restore()) {
          @if (action.includes('Categories')) {
            <label
              >{{ 'memories.category' | t
              }}<select multiple [(ngModel)]="cats">
                @for (c of categories(); track c.id) {
                  <option [value]="c.id">{{ c.name }}</option>
                }
              </select></label
            >
          }
          @if (action.includes('Tags')) {
            <label>{{ 'memories.tagsList' | t }}<input [(ngModel)]="tags" /></label>
          }
          @if (action === 'updateOccurrenceDate') {
            <label
              >{{ 'memories.updateOccurrenceDate' | t }}<input type="date" [(ngModel)]="date"
            /></label>
          }
        }
        <button
          class="accent"
          data-testid="bulk-apply-btn"
          (click)="submit()"
          [disabled]="io.busy() || !valid() || !bulkEnabled()"
        >
          {{ 'memories.apply' | t }}
        </button>
      </div>
    }
    @if (history().length && !uncertain()) {
      <div class="actions">
        <label
          >{{ 'memories.recentJobs' | t }}
          <select [ngModel]="job" (ngModelChange)="resume($event)" [disabled]="io.busy()">
            @for (id of history(); track id) {
              <option [value]="id">{{ i18n.number(historyOffset + $index + 1) }}</option>
            }
          </select>
        </label>
        @if (historyOffset) {
          <button (click)="lookup(historyOffset - 20)">{{ 'common.previous' | t }}</button>
        }
        @if (history().length === 20) {
          <button (click)="lookup(historyOffset + 20)">{{ 'common.next' | t }}</button>
        }
      </div>
    }
    @if (status(); as s) {
      <div class="sheet">
        <p role="status">
          {{
            'memories.' +
              (s.state === 'cancel-requested' ? 'cancelling' : running() ? 'pending' : s.state) | t
          }}
          ·
          {{
            'memories.bulkProgress'
              | t: { done: +s.processed, total: +s.total, success: +s.succeeded }
          }}
        </p>
        <progress
          max="100"
          [value]="+s.progress"
          [attr.aria-label]="'memories.bulk' | t"
        ></progress>
        @if (running() && s.state !== 'cancel-requested') {
          <button (click)="cancel(s.id)" [disabled]="io.busy()">{{ 'common.cancel' | t }}</button>
        }
        @if (resultOffset > 0) {
          <button (click)="loadResults(resultOffset - 100)">{{ 'common.previous' | t }}</button>
        }
        @if (resultOffset + results().length < +s.total && results().length === 100) {
          <button (click)="loadResults(resultOffset + 100)">{{ 'common.next' | t }}</button>
        }
        @for (row of results(); track row.source) {
          <p>
            <bdi>{{ names.get(row.source) ?? i18n.number(resultOffset + $index + 1) }}</bdi> ·
            {{ outcome(row.outcome) | t }}
          </p>
        }
      </div>
    }
    @if (io.error(); as e) {
      <p role="alert">
        {{ e | t }}
        @if (job) {
          <button (click)="poll()">{{ 'common.retry' | t }}</button>
        } @else if (!uncertain()) {
          <button (click)="lookup()">{{ 'common.retry' | t }}</button>
        }
      </p>
    }
  </section>`,
})
export class BulkPanel implements OnInit {
  private readonly handoff = inject(MemoryComposerHandoff);
  private readonly dialog = inject(DialogService);
  readonly features = inject(FeatureAvailabilityService);
  readonly bulkEnabled = computed(() => this.features.isEnabled('bulk'));
  readonly bulkDisabled = computed(() => this.features.isConfirmedDisabled('bulk'));
  readonly bulkUnavailable = computed(() => this.features.state() === 'error');
  ngOnInit() {
    void this.features.load();
    const pending = this.handoff.pendingBulk.get(this.restore());
    if (pending) this.resume(pending);
    else this.lookup();
  }
  retryFeatureAvailability() {
    void this.features.refresh();
  }
  readonly history = signal<string[]>([]);
  historyOffset = 0;
  lookup(offset = 0) {
    this.io.read(this.api.recentBulk(this.restore(), offset), (ids) => {
      if (!ids.length && offset) return this.lookup(offset - 20);
      this.history.set(ids);
      this.historyOffset = offset;
      if (ids[0]) this.resume(ids[0]);
    });
  }
  resume(id: string) {
    this.io.cancel('items');
    this.names.clear();
    for (const row of this.visible()) this.names.set(row.id, row.title);
    this.results.set([]);
    this.status.set(null);
    this.job = id;
    this.resultOffset = 0;
    this.attempts = 0;
    this.poll();
  }
  outcome(value?: string | null) {
    switch (value) {
      case 'succeeded':
        return 'memories.succeeded';
      case 'conflict':
        return 'memories.bulkConflict';
      case 'unavailable':
        return 'errors.unavailable';
      case 'invalid':
        return 'memories.bulkInvalid';
      case null:
      case undefined:
        return 'memories.unprocessed';
      default:
        return 'memories.failed';
    }
  }
  readonly selection = input.required<BulkRow[]>();
  readonly visible = input<BulkRow[]>([]);
  readonly categories = input<readonly CategoryModel[]>([]);
  readonly restore = input(false);
  readonly changed = output<BulkRow[]>();
  readonly done = output<void>();
  readonly actions = [
    'addCategories',
    'removeCategories',
    'replaceCategories',
    'addTags',
    'removeTags',
    'updateOccurrenceDate',
    'softDelete',
  ];
  action = 'addCategories';
  tags = '';
  cats: string[] = [];
  date = '';
  job = '';
  resultOffset = 0;
  names = new Map<string, string>();
  readonly status = signal<components['schemas']['WorkStatus'] | null>(null);
  readonly results = signal<components['schemas']['ItemResult'][]>([]);
  readonly running = computed(
    () =>
      !!this.status() && !['completed', 'failed', 'cancelled'].includes(this.status()?.state ?? ''),
  );
  private readonly api = inject(MemoriesDomain);
  protected readonly i18n = inject(I18n);
  private timer?: Subscription;
  private attempts = 0;
  ticket?: ReturnType<MemoriesDomain['bulk']>;
  readonly uncertain = signal(false);
  retry() {
    const ticket = this.ticket;
    if (!ticket || this.io.busy()) return;
    this.ticket = undefined;
    this.send(ticket, true);
  }
  reconcile() {
    this.ticket?.discard();
    this.ticket = undefined;
    this.uncertain.set(false);
    this.lookup();
    this.io.error.set(null);
    this.names.clear();
    this.changed.emit([]);
    this.done.emit();
  }
  readonly io = new PrivateRequests(() => {
    this.timer?.unsubscribe();
    this.history.set([]);
    this.ticket?.discard();
    this.ticket = undefined;
    this.job = '';
    this.names.clear();
    this.results.set([]);
    this.status.set(null);
  });
  constructor() {
    inject(DestroyRef).onDestroy(() => this.timer?.unsubscribe());
  }
  valid() {
    return (
      this.selection().length <= 1000 &&
      (this.restore() ||
        (this.action.includes('Categories')
          ? this.cats.length > 0 && this.cats.length <= 100
          : this.action.includes('Tags')
            ? this.validTags()
            : this.action === 'updateOccurrenceDate'
              ? !!this.date
              : true))
    );
  }
  validTags() {
    const tags = this.tags
      .split(/[,،]/)
      .map((t) => t.trim())
      .filter(Boolean);
    return tags.length > 0 && tags.length <= 100 && tags.every((t) => t.length <= 100);
  }
  async submit() {
    if (!this.bulkEnabled()) {
      this.io.error.set(
        this.bulkUnavailable() ? 'errors.featureAvailabilityError' : 'memories.bulkDisabled',
      );
      return;
    }
    const rows = this.selection();
    const action = this.restore() ? 'restore' : this.action;
    if (!this.valid() || !rows.length || this.io.busy()) return;
    const ok = await this.dialog.confirm({
      title: this.i18n.t(`memories.${action}`) + ' · ' + this.i18n.number(rows.length),
      message: rows
        .slice(0, 4)
        .map((x) => x.title)
        .join('\n'),
      confirmLabel: this.i18n.t(`memories.${action}`),
      danger: action === 'softDelete',
    });
    if (!ok || this.io.busy()) return;
    this.io.cancel('main');
    this.io.cancel('items');
    this.history.set([]);
    this.names = new Map(rows.map((r) => [r.id, r.title]));
    this.results.set([]);
    this.status.set(null);
    this.job = '';
    const ticket = this.api.bulk({
      items: rows.map(({ id, version }) => ({ id, version })),
      action,
      categories: action.includes('Categories') ? this.cats : undefined,
      tags: action.includes('Tags')
        ? this.tags
            .split(/[,،]/)
            .map((x) => x.trim())
            .filter(Boolean)
        : undefined,
      date: action === 'updateOccurrenceDate' ? this.date : undefined,
    });
    this.send(ticket, false);
  }
  private send(ticket: ReturnType<MemoriesDomain['bulk']>, replay: boolean) {
    this.io.write(
      ticket.send(),
      (r) => {
        this.changed.emit([]);
        this.uncertain.set(false);
        this.job = r.id;
        this.handoff.pendingBulk.set(this.restore(), r.id);
        this.attempts = 0;
        this.poll();
      },
      (error) => {
        if (error.code === 'feature.disabled') {
          ticket.discard();
          this.uncertain.set(false);
          this.io.error.set('memories.bulkDisabled');
          void this.features.refresh({ deduplicate: true });
          return;
        }
        if (error.status === 0 || error.status >= 500) {
          this.uncertain.set(true);
          if (!replay) this.ticket = ticket;
        } else {
          ticket.discard();
          this.uncertain.set(false);
        }
      },
    );
  }
  poll() {
    this.timer?.unsubscribe();
    this.io.read(
      this.api.bulkStatus(this.job),
      (s) => {
        this.status.set(s);
        if (this.running()) {
          if (++this.attempts < 90) this.timer = timer(2000).subscribe(() => this.poll());
          else {
            this.io.error.set('errors.slow');
            this.attempts = 0;
          }
        } else {
          this.handoff.pendingBulk.delete(this.restore());
          this.loadResults(0, true);
        }
      },
      'main',
      (error) => {
        if (error.status === 403 || error.status === 404) {
          this.handoff.pendingBulk.delete(this.restore());
          this.job = '';
          this.status.set(null);
          this.results.set([]);
          this.names.clear();
        }
      },
    );
  }
  loadResults(offset: number, refresh = false) {
    this.io.read(
      this.api.bulkItems(this.job, offset),
      (items) => {
        this.resultOffset = offset;
        this.results.set(items);
        if (refresh) this.done.emit();
      },
      'items',
    );
  }
  cancel(id: string) {
    this.io.write(this.api.bulkCancel(id), () => this.poll());
  }
}
