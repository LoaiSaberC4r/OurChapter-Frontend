import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { SessionCoordinator } from '@core/auth/session';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { PrivateRequests } from '@core/operations/private-requests';
import { LiveResource } from '@core/realtime/live-resource';
import { MemoriesDomain, type DeletedMemoryItem } from '@domains/memories/index';
import { ScrollAwaken } from '@shared/motion/scroll-awaken';
import { LivingText } from '@shared/typography/living-text';
import { DialogService } from '@shared/ui/dialog';
import { StateView, ToastService } from '@shared/ui/feedback';
import { BulkPanel, type BulkRow } from './bulk';
import { RecoveryEmblem } from './recovery-emblem';

@Component({
  selector: 'oc-recovery',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, BulkPanel, ScrollAwaken, LivingText, StateView, RecoveryEmblem],
  styleUrl: './recovery.page.scss',
  template: ` <section class="recovery-hearth" data-testid="recovery-page">
    <header class="sanctuary-header" ocScrollAwaken>
      <div class="header-identity">
        <oc-recovery-emblem kind="hearth" [active]="io.loading()" />
        <div class="heading-group">
          <oc-living-text
            class="whisper-line"
            variant="handwritten"
            reveal="ink"
            [durationMs]="1600"
            [text]="'memories.recoveryWhisper' | t"
          />
          <oc-living-text
            tag="h1"
            class="page-title-living"
            variant="display"
            reveal="curtain"
            [delayMs]="180"
            [durationMs]="1350"
            [text]="'memories.recovery' | t"
          />
          <oc-living-text
            class="lead-living"
            variant="body"
            reveal="rise"
            [delayMs]="340"
            [durationMs]="1200"
            [text]="'memories.recoverySubtitle' | t"
          />
        </div>
      </div>
    </header>

    <section class="hearth-panel" ocScrollAwaken aria-labelledby="recovery-stream-heading">
      <div class="toolbar-bar">
        <div class="section-head">
          <oc-recovery-emblem kind="filter" [active]="io.busy()" />
          <div class="heading-group">
            <oc-living-text
              tag="h2"
              headingId="recovery-stream-heading"
              class="section-title"
              variant="display"
              reveal="curtain"
              [delayMs]="100"
              [durationMs]="1350"
              [text]="'memories.recoveryStreamTitle' | t"
            />
          </div>
        </div>
        <div class="filter-row" role="group" [attr.aria-label]="'memories.recovery' | t">
          @for (k of ['', 'memory', 'category', 'media', 'book']; track k) {
            <button
              type="button"
              class="oc-chip"
              [attr.aria-pressed]="kind() === k"
              (click)="kind.set(k); load()"
            >
              {{ 'memories.' + (k || 'all') | t }}
            </button>
          }
        </div>
      </div>

      <oc-bulk
        [restore]="true"
        [selection]="selected()"
        [visible]="available()"
        (changed)="selected.set($event)"
        (done)="load()"
      />

      @if (io.error(); as e) {
        <div class="alert-bar" role="alert">
          <span>{{ e | t }}</span>
          <button type="button" class="oc-btn secondary glass-btn" (click)="load()">
            {{ 'common.retry' | t }}
          </button>
        </div>
      }
      @if (io.loading()) {
        <oc-state state="loading" [label]="'common.loading' | t" />
      }

      <div class="items-grid">
        @for (row of rows(); track row.id) {
          <article class="hearth-card" [attr.data-state]="row.state">
            <div class="card-top">
              <span class="state-pill">
                {{ 'memories.' + row.kind | t }} ·
                {{ 'memories.' + (row.state === 'pending' ? 'approval' : row.state) | t }}
              </span>
              <oc-recovery-emblem [kind]="row.state === 'pending' ? 'dualkey' : 'hourglass'" />
            </div>

            <h2 dir="auto">{{ title(row) }}</h2>
            @if (row.memoryDate) {
              <time class="meta-time">{{ i18n.civil(row.memoryDate) }}</time>
            }
            @if (row.kind !== 'space') {
              <p class="due-chip">
                {{ 'memories.due' | t }} · {{ i18n.instant(row.due) }} · {{ days(row.due) }}
              </p>
            }
            @if (row.kind === 'memory' && row.targetVersion && row.state !== 'approved') {
              <label class="select-label">
                <input type="checkbox" [checked]="marked(row.target)" (change)="toggle(row)" />
                <span>{{ 'memories.select' | t }}</span>
              </label>
            }
            <div class="card-actions">
              @if (row.kind !== 'space' && row.state !== 'approved') {
                <button
                  type="button"
                  class="oc-btn cta-restore"
                  [disabled]="io.busy()"
                  (click)="act(row, 'restore')"
                >
                  {{ 'memories.restore' | t }}
                </button>
              }
              @if (row.state === 'recoverable') {
                <button
                  type="button"
                  class="oc-btn secondary glass-btn"
                  [disabled]="io.busy()"
                  (click)="act(row, 'request')"
                >
                  {{ 'memories.request' | t }}
                </button>
              }
              @if (row.state === 'pending' && row.proposedBy && row.proposedBy !== user()?.id) {
                <button
                  type="button"
                  class="oc-btn cta-danger"
                  [disabled]="io.busy()"
                  (click)="act(row, 'approve')"
                >
                  {{ 'memories.approve' | t }}
                </button>
                <button
                  type="button"
                  class="oc-btn secondary glass-btn"
                  [disabled]="io.busy()"
                  (click)="act(row, 'reject')"
                >
                  {{ 'memories.reject' | t }}
                </button>
              }
            </div>
          </article>
        } @empty {
          @if (!io.loading() && !io.error()) {
            <p class="empty-sanctuary">{{ 'memories.none' | t }}</p>
          }
        }
      </div>

      @if (offset() || rows().length === 50) {
        <div class="filter-row">
          @if (offset()) {
            <button type="button" class="oc-btn secondary glass-btn" (click)="load(offset() - 50)">
              {{ 'common.previous' | t }}
            </button>
          }
          @if (rows().length === 50) {
            <button type="button" class="oc-btn secondary glass-btn" (click)="load(offset() + 50)">
              {{ 'common.next' | t }}
            </button>
          }
        </div>
      }
    </section>
  </section>`,
})
export class RecoveryPage {
  readonly api = inject(MemoriesDomain);
  readonly user = inject(SessionCoordinator).account;
  readonly live = inject(LiveResource);
  readonly i18n = inject(I18n);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(DialogService);
  readonly kind = signal('');
  readonly offset = signal(0);
  readonly rows = signal<readonly DeletedMemoryItem[]>([]);
  readonly selected = signal<BulkRow[]>([]);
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
      untracked(() => this.load(this.offset()));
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
    this.offset.set(offset);
    this.selected.set([]);
    this.io.read(
      this.api.deleted(offset, this.kind() || undefined),
      (rows) => this.rows.set(rows),
      'main',
      () => this.rows.set([]),
    );
  }

  async act(row: DeletedMemoryItem, action: 'restore' | 'request' | 'approve' | 'reject') {
    const ok = await this.dialog.confirm({
      title: this.i18n.t(`memories.${action}`),
      message: this.title(row),
      confirmLabel: this.i18n.t(`memories.${action}`),
      danger: action === 'request' || action === 'approve',
    });
    if (!ok) return;
    const call = {
      restore: 'restoreDeleted',
      request: 'requestPermanentDelete',
      approve: 'approvePermanentDelete',
      reject: 'rejectPermanentDelete',
    } as const;
    this.io.write(this.api[call[action]](row.id, +row.version), () => {
      this.toast.success(this.i18n.t(`memories.${action}`), { key: `recovery-${action}` });
      this.load(this.offset());
    });
  }
}
