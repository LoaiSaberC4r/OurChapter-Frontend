import { Component, inject, effect, untracked, signal } from '@angular/core';
import { Router } from '@angular/router';
import { WorkspaceDomain } from '@domains/workspace/index';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { PrivateRequests } from '@core/operations/private-requests';
import { LiveResource } from '@core/realtime/live-resource';
import { NotificationSettings } from './notification-settings';
import type { components } from '@generated/api';
type Notice = components['schemas']['NoticeView'];
@Component({
  selector: 'oc-inbox',
  imports: [TranslatePipe, NotificationSettings],
  template: ` <section class="oc-journey">
    <h1>{{ 'memories.inbox' | t }}</h1>
    <oc-notification-settings />
    <div class="actions">
      <button [attr.aria-pressed]="!unread" (click)="unread = false; load()">
        {{ 'memories.all' | t }}
      </button>
      <button [attr.aria-pressed]="unread" (click)="unread = true; load()">
        {{ 'memories.unread' | t }}
      </button>
      <button [disabled]="io.busy()" (click)="readAll()">{{ 'memories.markAll' | t }}</button>
    </div>
    @if (io.loading()) {
      <p role="status">{{ 'common.loading' | t }}</p>
    }
    @if (io.error(); as e) {
      <p role="alert">
        {{ e | t }} <button (click)="load()">{{ 'common.retry' | t }}</button>
      </p>
    }
    @for (n of rows(); track n.id) {
      <article class="sheet" [class.inset]="!n.read">
        <strong>{{ n.message }}</strong>
        <time [attr.datetime]="n.at">{{ relative(n.at) }} · {{ i18n.instant(n.at) }}</time>
        <div class="actions">
          <button (click)="open(n)" [disabled]="io.busy()">{{ 'memories.open' | t }}</button>
          @if (!n.read) {
            <button (click)="read(n)" [disabled]="io.busy()">{{ 'memories.mark' | t }}</button>
          }
          <button (click)="dismiss(n)" [disabled]="io.busy()">{{ 'memories.delete' | t }}</button>
        </div>
      </article>
    } @empty {
      @if (!io.loading() && !io.error()) {
        <p>{{ 'memories.none' | t }}</p>
      }
    }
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
export class NotificationsPage {
  readonly i18n = inject(I18n);
  readonly live = inject(LiveResource);
  private readonly router = inject(Router);
  private readonly api = inject(WorkspaceDomain);
  readonly rows = signal<Notice[]>([]);
  readonly io = new PrivateRequests(() => this.rows.set([]));
  unread = false;
  offset = 0;
  constructor() {
    effect(() => {
      this.live.revision();
      this.i18n.locale();
      untracked(() => this.load(this.offset));
    });
  }
  load(offset = 0) {
    this.offset = offset;
    this.io.read(
      this.api.notices(this.unread, offset),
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
    this.io.write(this.api.read(n.id), () => this.load(this.offset));
  }
  readAll() {
    this.io.write(this.api.readAll(), () => this.load());
  }
  dismiss(n: Notice) {
    if (confirm(this.i18n.t('memories.confirm')))
      this.io.write(this.api.dismiss(n.id), () => this.load(this.offset));
  }
  open(n: Notice) {
    this.io.read(
      this.api.target(n.id),
      (target) => {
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
}
