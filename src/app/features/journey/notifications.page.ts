import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { Router } from '@angular/router';
import { ApiClient } from '@core/http/api-client';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { PrivateRequests } from '@core/operations/private-requests';
import { LiveResource } from '@core/realtime/live-resource';
import { MediaDomain } from '@domains/media/index';
import { WorkspaceDomain } from '@domains/workspace/index';
import type { components } from '@generated/api';
import { ScrollAwaken } from '@shared/motion/scroll-awaken';
import { LivingText } from '@shared/typography/living-text';
import { DialogService } from '@shared/ui/dialog';
import { StateView, ToastService } from '@shared/ui/feedback';
import { NotificationSettings } from './notification-settings';
import { NotificationsEmblem } from './notifications-emblem';

type Notice = components['schemas']['NoticeView'];

@Component({
  selector: 'oc-inbox',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TranslatePipe,
    NotificationSettings,
    ScrollAwaken,
    LivingText,
    StateView,
    NotificationsEmblem,
  ],
  styleUrl: './notifications.page.scss',
  template: ` <section class="lantern-inbox" data-testid="notifications-page">
    <header class="sanctuary-header" ocScrollAwaken>
      <div class="header-identity">
        <oc-notifications-emblem kind="lantern" [active]="io.loading()" />
        <div class="heading-group">
          <oc-living-text
            class="whisper-line"
            variant="handwritten"
            reveal="ink"
            [durationMs]="1600"
            [text]="'memories.inboxWhisper' | t"
          />
          <oc-living-text
            tag="h1"
            class="page-title-living"
            variant="display"
            reveal="curtain"
            [delayMs]="180"
            [durationMs]="1350"
            [text]="'memories.inbox' | t"
          />
          <oc-living-text
            class="lead-living"
            variant="body"
            reveal="rise"
            [delayMs]="340"
            [durationMs]="1200"
            [text]="'memories.inboxSubtitle' | t"
          />
        </div>
      </div>
    </header>

    <oc-notification-settings />

    <section class="dispatch-panel" ocScrollAwaken aria-labelledby="inbox-stream-heading">
      <div class="dispatch-bar">
        <div class="section-head">
          <oc-notifications-emblem kind="dispatch" [active]="io.busy()" />
          <div class="heading-group">
            <oc-living-text
              tag="h2"
              headingId="inbox-stream-heading"
              class="section-title"
              variant="display"
              reveal="curtain"
              [delayMs]="100"
              [durationMs]="1350"
              [text]="'memories.inboxStreamTitle' | t"
            />
          </div>
        </div>
        <div class="filter-row">
          <button
            type="button"
            class="oc-chip"
            [attr.aria-pressed]="!unread()"
            (click)="unread.set(false); load()"
          >
            {{ 'memories.all' | t }}
          </button>
          <button
            type="button"
            class="oc-chip"
            [attr.aria-pressed]="unread()"
            (click)="unread.set(true); load()"
          >
            {{ 'memories.unread' | t }}
          </button>
          <button
            type="button"
            class="oc-btn secondary glass-btn"
            [disabled]="io.busy() || !hasUnread()"
            (click)="readAll()"
          >
            {{ 'memories.markAll' | t }}
          </button>
        </div>
      </div>

      @if (io.loading()) {
        <oc-state state="loading" [label]="'common.loading' | t" />
      }
      @if (io.error(); as e) {
        <div class="alert-bar" role="alert">
          <span>{{ e | t }}</span>
          <button type="button" class="oc-btn secondary glass-btn" (click)="load()">
            {{ 'common.retry' | t }}
          </button>
        </div>
      }

      <div class="lantern-stream">
        @for (n of rows(); track n.id) {
          <article class="lantern-card" [class.inset]="!n.read">
            <div class="lantern-head">
              @if (!n.read) {
                <span class="beacon-dot" aria-hidden="true"></span>
              }
              <strong class="lantern-msg">{{ n.message }}</strong>
            </div>
            <time class="lantern-time" [attr.datetime]="n.at"
              >{{ relative(n.at) }} · {{ i18n.instant(n.at) }}</time
            >
            <div class="card-actions">
              <button
                type="button"
                class="oc-btn cta-open"
                (click)="open(n)"
                [disabled]="io.busy()"
              >
                {{ 'memories.open' | t }}
              </button>
              @if (!n.read) {
                <button
                  type="button"
                  class="oc-btn secondary glass-btn"
                  (click)="read(n)"
                  [disabled]="io.busy()"
                >
                  {{ 'memories.mark' | t }}
                </button>
              }
              <button
                type="button"
                class="oc-btn secondary glass-btn"
                (click)="dismiss(n)"
                [disabled]="io.busy()"
              >
                {{ 'memories.delete' | t }}
              </button>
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
export class NotificationsPage {
  readonly i18n = inject(I18n);
  readonly live = inject(LiveResource);
  private readonly dialog = inject(DialogService);
  private readonly router = inject(Router);
  private readonly http = inject(ApiClient);
  private readonly media = inject(MediaDomain);
  private readonly api = inject(WorkspaceDomain);
  private readonly toast = inject(ToastService);
  readonly rows = signal<Notice[]>([]);
  readonly unread = signal(false);
  readonly offset = signal(0);
  readonly hasUnread = computed(() => this.rows().some((n) => !n.read));
  readonly io = new PrivateRequests(() => this.rows.set([]));

  constructor() {
    effect(() => {
      this.live.revision();
      this.i18n.locale();
      untracked(() => this.load(this.offset()));
    });
  }

  load(offset = 0) {
    this.offset.set(offset);
    this.io.read(
      this.api.notices(this.unread(), offset),
      (rows) => this.rows.set(rows),
      'main',
      () => this.rows.set([]),
    );
  }

  relative(at: string) {
    const minutes = (Date.parse(at) - Date.now()) / 60000;
    const f = new Intl.RelativeTimeFormat(this.i18n.locale(), { numeric: 'auto' });
    return minutes < -1440
      ? f.format(Math.round(minutes / 1440), 'day')
      : minutes < -60
        ? f.format(Math.round(minutes / 60), 'hour')
        : f.format(Math.round(minutes), 'minute');
  }

  read(n: Notice) {
    this.io.write(this.api.read(n.id), () => this.load(this.offset()));
  }

  readAll() {
    this.io.write(this.api.readAll(), () => {
      this.toast.success(this.i18n.t('memories.markAll'), { key: 'inbox-read-all' });
      this.load();
    });
  }

  async dismiss(n: Notice) {
    const ok = await this.dialog.confirm({
      title: this.i18n.t('memories.delete'),
      message: this.i18n.t('memories.confirm'),
      confirmLabel: this.i18n.t('memories.delete'),
      danger: true,
    });
    if (ok) this.io.write(this.api.dismiss(n.id), () => this.load(this.offset()));
  }

  open(n: Notice) {
    this.io.read(
      this.api.target(n.id),
      (target) => {
        if (target.kind === 'export' && target.id) {
          this.downloadExport(n, target.id);
          return;
        }
        const paths: Record<string, string[]> = {
          'account-history': ['/app/settings/security'],
          space: ['/app/settings/space'],
          date: ['/app/journey'],
          rediscovery: ['/app/journey'],
          approval: ['/app/recovery'],
        };
        const path =
          target.kind === 'memory' && target.id
            ? ['/app/memories', target.id]
            : target.kind === 'capsule' && target.id
              ? ['/app/capsules', target.id]
              : target.kind === 'reading' && target.id
                ? ['/app/books', target.id, 'read']
                : target.kind === 'book' && target.id
                  ? ['/app/journey/linked-book', target.id]
                  : paths[target.kind];
        if (!path) {
          this.io.error.set('errors.unavailable');
          return;
        }
        if (!n.read) this.io.write(this.api.read(n.id), () => void this.router.navigate(path));
        else void this.router.navigate(path);
      },
      'target',
    );
  }

  private downloadExport(n: Notice, exportId: string) {
    this.io.read(
      this.http.request('GET /api/v1/exports/{id}/download', {
        path: { id: exportId },
        maxBytes: 250000000,
      }),
      (blob) => {
        const mime = blob.type.toLowerCase();
        const isPdf = mime.startsWith('application/pdf');
        const isZip = mime.startsWith('application/zip');
        if (!isPdf && !isZip) {
          this.io.error.set('errors.unavailable');
          return;
        }
        const handle = this.media.createLocalPreview(blob);
        const link = document.createElement('a');
        link.href = handle.url;
        link.download = isPdf ? 'OurChapter.pdf' : 'OurChapter.zip';
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => handle.release(), 60000);
        this.toast.success(this.i18n.t('books.downloadStarted'), { key: 'notice-export-dl' });
        if (!n.read) this.io.write(this.api.read(n.id), () => this.load(this.offset()));
      },
      'exportDownload',
    );
  }
}
