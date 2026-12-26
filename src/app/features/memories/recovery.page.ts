import { Component, computed, inject, effect, signal, untracked } from '@angular/core';
import { TranslatePipe, I18n } from '@core/i18n/i18n';
import { SessionCoordinator } from '@core/auth/session';
import { LiveResource } from '@core/realtime/live-resource';
import { PrivateRequests } from '@core/operations/private-requests';
import { MemoriesDomain, type DeletedMemoryItem } from '@domains/memories/index';
import { BulkPanel, type BulkRow } from './bulk';
@Component({
  selector: 'oc-recovery',
  imports: [TranslatePipe, BulkPanel],
  template: ` <section class="oc-journey">
    <h1>{{ 'memories.recovery' | t }}</h1>
    <div class="actions">
      @for (k of ['', 'memory', 'category', 'media', 'book']; track k) {
        <button [attr.aria-pressed]="kind() === k" (click)="kind.set(k); load()">
          {{ 'memories.' + (k || 'all') | t }}
        </button>
      }
    </div>
    <oc-bulk
      [restore]="true"
      [selection]="selected()"
      [visible]="available()"
      (changed)="selected.set($event)"
      (done)="load()"
    />
    @if (io.error(); as e) {
      <p role="alert">
        {{ e | t }} <button (click)="load()">{{ 'common.retry' | t }}</button>
      </p>
    }
    @if (io.loading()) {
      <p role="status">{{ 'common.loading' | t }}</p>
    }
    <div class="flow">
      @for (row of rows(); track row.id) {
        <article class="sheet">
          <small
            >{{ 'memories.' + row.kind | t }} ·
            {{ 'memories.' + (row.state === 'pending' ? 'approval' : row.state) | t }}</small
          >
          <h2 dir="auto">{{ title(row) }}</h2>
          @if (row.memoryDate) {
            <time>{{ i18n.civil(row.memoryDate) }}</time>
          }
          @if (row.kind !== 'space') {
            <p>{{ 'memories.due' | t }} · {{ i18n.instant(row.due) }} · {{ days(row.due) }}</p>
          }
          @if (row.kind === 'memory' && row.targetVersion && row.state !== 'approved') {
            <label
              ><input type="checkbox" [checked]="marked(row.target)" (change)="toggle(row)" />{{
                'memories.select' | t
              }}</label
            >
          }
          <div class="actions">
            @if (row.kind !== 'space' && row.state !== 'approved') {
              <button [disabled]="io.busy()" (click)="act(row, 'restore')">
                {{ 'memories.restore' | t }}
              </button>
            }
            @if (row.state === 'recoverable') {
              <button [disabled]="io.busy()" (click)="act(row, 'request')">
                {{ 'memories.request' | t }}
              </button>
            }
            @if (row.state === 'pending' && row.proposedBy && row.proposedBy !== user()?.id) {
              <button [disabled]="io.busy()" (click)="act(row, 'approve')">
                {{ 'memories.approve' | t }}
              </button>
              <button [disabled]="io.busy()" (click)="act(row, 'reject')">
                {{ 'memories.reject' | t }}
              </button>
            }
          </div>
        </article>
      } @empty {
        @if (!io.loading() && !io.error()) {
          <p>{{ 'memories.none' | t }}</p>
        }
      }
    </div>
    <div class="actions">
      @if (offset) {
        <button (click)="load(offset - 50)">{{ 'common.previous' | t }}</button>
      }
      @if (rows().length === 50) {
        <button (click)="load(offset + 50)">{{ 'common.next' | t }}</button>
      }
    </div>
  </section>`,
})
export class RecoveryPage {
  readonly api = inject(MemoriesDomain);
  readonly user = inject(SessionCoordinator).account;
  readonly live = inject(LiveResource);
  readonly i18n = inject(I18n);
  readonly kind = signal('');
  readonly rows = signal<readonly DeletedMemoryItem[]>([]);
  readonly selected = signal<BulkRow[]>([]);
  offset = 0;
  readonly io = new PrivateRequests(() => {
    this.rows.set([]);
    this.selected.set([]);
  });
  readonly available = computed(() =>
    this.rows()
      .filter((x) => x.kind === 'memory' && x.targetVersion && x.state !== 'approved')
      .map((x) => ({ id: x.target, title: this.title(x), version: Number(x.targetVersion) })),
  );
  constructor() {
    effect(() => {
      this.live.revision();
      untracked(() => this.load(this.offset));
    });
  }
  title(row: DeletedMemoryItem) {
    return row.title || row.mime || this.i18n.t(`memories.${row.kind}`);
  }
  days(due: string) {
    return new Intl.RelativeTimeFormat(this.i18n.locale(), { numeric: 'auto' }).format(
      Math.ceil((Date.parse(due) - Date.now()) / 86400000),
      'day',
    );
  }
  marked(id: string) {
    return this.selected().some((x) => x.id === id);
  }
  toggle(row: DeletedMemoryItem) {
    this.selected.update((s) =>
      this.marked(row.target)
        ? s.filter((x) => x.id !== row.target)
        : [...s, ...this.available().filter((x) => x.id === row.target)],
    );
  }
  load(offset = 0) {
    this.offset = offset;
    this.selected.set([]);
    this.io.read(
      this.api.deleted(offset, this.kind() || undefined),
      (rows) => this.rows.set(rows),
      'main',
      () => this.rows.set([]),
    );
  }
  act(row: DeletedMemoryItem, action: 'restore' | 'request' | 'approve' | 'reject') {
    if (!confirm(this.i18n.t(`memories.${action}`) + ' · ' + this.title(row))) return;
    const call = {
      restore: 'restoreDeleted',
      request: 'requestPermanentDelete',
      approve: 'approvePermanentDelete',
      reject: 'rejectPermanentDelete',
    } as const;
    this.io.write(this.api[call[action]](row.id, +row.version), () => this.load(this.offset));
  }
}
