import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideBell } from '@lucide/angular';
import { LiveResource } from '@core/realtime/live-resource';
import { WorkspaceDomain } from '@domains/workspace/index';
import { PrivateRequests } from '@core/operations/private-requests';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import type { NoticeModel } from '@domains/workspace/index';
@Component({
  selector: 'oc-bell',
  imports: [TranslatePipe, RouterLink, LucideBell],
  template: ` <details #menu (toggle)="toggle(menu)" (keydown.escape)="menu.open = false">
    <summary [attr.aria-label]="('memories.inbox' | t) + ' ' + i18n.number(count())">
      <svg lucideBell [size]="19" aria-hidden="true"></svg>
      @if (count()) {
        <strong>{{ i18n.number(count()) }}</strong>
      }
    </summary>
    <div class="oc-panel oc-stack">
      @if (live.state() === 'offline') {
        <small>{{ 'memories.offline' | t }}</small>
      }
      @if (io.loading()) {
        <small>{{ 'common.loading' | t }}</small>
      }
      @if (io.error(); as e) {
        <p role="alert">
          {{ e | t }}
          <button class="oc-btn secondary" (click)="load()">{{ 'common.retry' | t }}</button>
        </p>
      }
      @for (n of notices(); track n.id) {
        <a routerLink="/app/notifications" (click)="menu.open = false"
          >{{ n.message }} · {{ i18n.instant(n.at) }}</a
        >
      }
      <a routerLink="/app/notifications" (click)="menu.open = false">{{ 'memories.inbox' | t }}</a>
    </div>
  </details>`,
  styles: `
    details {
      position: relative;
    }
    summary {
      display: flex;
      align-items: center;
      justify-content: center;
      min-inline-size: var(--target);
      min-block-size: var(--target);
      list-style: none;
      cursor: pointer;
    }
    strong {
      font-size: 0.8rem;
      color: var(--on-primary);
      background: var(--primary);
      border-radius: var(--r16);
      padding-inline: 0.4rem;
    }
    .oc-panel {
      position: absolute;
      z-index: 5;
      inset-inline-end: 0;
      inline-size: min(20rem, 85vw);
      max-block-size: 60dvh;
      overflow-y: auto;
      box-shadow: var(--shadow);
    }
    @media (max-width: 42rem) {
      .oc-panel {
        position: fixed;
        inset-inline: var(--s3);
        inline-size: auto;
      }
    }
  `,
})
export class NotificationBell {
  readonly live = inject(LiveResource);
  readonly i18n = inject(I18n);
  private readonly api = inject(WorkspaceDomain);
  private readonly fallback = signal(0);
  readonly count = computed(() => this.live.unread() ?? this.fallback());
  readonly notices = signal<NoticeModel[]>([]);
  readonly io = new PrivateRequests(() => {
    this.notices.set([]);
    this.fallback.set(0);
  });
  private opened = false;
  constructor() {
    effect(() => {
      const state = this.live.state();
      if (state === 'offline' && this.live.unread() === null) {
        untracked(() => this.io.read(this.api.unread(), (n) => this.fallback.set(+n)));
      }
    });
    effect(() => {
      this.live.revision();
      if (this.opened) untracked(() => this.load());
    });
  }
  toggle(menu: HTMLDetailsElement) {
    this.opened = menu.open;
    if (menu.open) this.load();
    else this.notices.set([]);
  }
  load() {
    this.io.read(this.api.notices(), (list) => this.notices.set(list.slice(0, 4)));
  }
}
