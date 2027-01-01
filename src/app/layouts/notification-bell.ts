import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideBell } from '@lucide/angular';
import { LiveResource } from '@core/realtime/live-resource';
import { WorkspaceDomain } from '@domains/workspace/index';
import { PrivateRequests } from '@core/operations/private-requests';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import type { NoticeModel } from '@domains/workspace/index';

@Component({
  selector: 'oc-bell',
  host: { '[attr.data-variant]': 'variant()' },
  imports: [TranslatePipe, RouterLink, LucideBell],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <details #menu (toggle)="toggle(menu)" (keydown.escape)="menu.open = false">
    <summary
      class="bell-trigger"
      [class.dock-mode]="variant() === 'dock'"
      [class.has-unread]="count() > 0"
      [class.chime]="chiming()"
      [attr.aria-label]="('memories.inbox' | t) + ' ' + i18n.number(count())"
    >
      <svg class="bell-svg" lucideBell [size]="18" aria-hidden="true"></svg>
      @if (count()) {
        <strong class="bell-badge">{{ i18n.number(count()) }}</strong>
      }
    </summary>
    <div class="bell-panel oc-panel oc-stack" [class.velvet-bell]="variant() === 'dock'">
      @if (live.state() === 'offline') {
        <small class="bell-status">{{ 'memories.offline' | t }}</small>
      }
      @if (io.loading()) {
        <small class="bell-status">{{ 'common.loading' | t }}</small>
      }
      @if (io.error(); as e) {
        <p role="alert" class="bell-error">
          {{ e | t }}
          <button type="button" class="oc-btn secondary" (click)="load()">
            {{ 'common.retry' | t }}
          </button>
        </p>
      }
      @for (n of notices(); track n.id) {
        <a class="bell-item" routerLink="/app/notifications" (click)="menu.open = false">
          <span class="bell-msg"
            ><bdi>{{ n.message }}</bdi></span
          >
          <small class="bell-time"
            ><bdi>{{ i18n.instant(n.at) }}</bdi></small
          >
        </a>
      }
      <a class="bell-all" routerLink="/app/notifications" (click)="menu.open = false">{{
        'memories.inbox' | t
      }}</a>
    </div>
  </details>`,
  styles: `
    details {
      position: relative;
    }
    .bell-trigger {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.34rem;
      min-inline-size: var(--target);
      min-block-size: var(--target);
      padding-inline: 0.62rem;
      border-radius: 999px;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--primary);
      list-style: none;
      cursor: pointer;
      transition:
        background-color 180ms ease,
        border-color 180ms ease,
        box-shadow 180ms ease;
    }
    .bell-trigger::-webkit-details-marker {
      display: none;
    }
    .bell-trigger:hover {
      background: var(--surface-alt);
      border-color: var(--primary);
    }
    .bell-trigger.has-unread {
      border-color: rgba(67, 56, 202, 0.36);
      background: #f5f3ff;
    }
    .bell-trigger.dock-mode {
      border-color: transparent;
      background: transparent;
      color: var(--dock-fg, #312e81);
    }
    .bell-trigger.dock-mode:hover {
      background: var(--dock-hover, rgba(124, 58, 237, 0.14));
      border-color: transparent;
    }
    .bell-trigger.dock-mode.has-unread {
      background: var(--dock-bell-live-bg, rgba(253, 230, 138, 0.16));
      color: var(--dock-bell-live-fg, #4338ca);
    }
    .bell-badge {
      font-size: 0.74rem;
      line-height: 1.2;
      color: var(--on-primary);
      background: var(--primary);
      border-radius: 999px;
      padding: 0.1rem 0.42rem;
      min-inline-size: 1.3rem;
      text-align: center;
    }
    .dock-mode .bell-badge {
      background: var(--dock-badge-bg, linear-gradient(135deg, #4338ca, #7c3aed));
      color: var(--dock-badge-fg, #ffffff);
      font-weight: 800;
      box-shadow: var(--dock-badge-glow, none);
    }
    .bell-panel {
      position: absolute;
      z-index: 12;
      inset-inline-end: 0;
      inset-block-start: calc(100% + 0.55rem);
      inline-size: min(21rem, 86vw);
      max-block-size: 60dvh;
      overflow-y: auto;
      padding: 0.75rem;
      border-radius: var(--r16);
      border: 1px solid var(--border);
      background: var(--surface);
      box-shadow: var(--shadow);
      gap: 0.4rem;
    }
    .bell-panel.velvet-bell {
      background:
        radial-gradient(240px 100px at 80% 0%, rgba(124, 58, 237, 0.3), transparent 72%), #130e2c;
      border-color: rgba(199, 210, 254, 0.24);
      color: #f8f7ff;
      box-shadow: 0 24px 52px -18px rgba(4, 2, 18, 0.94);
    }
    .velvet-bell .bell-status {
      color: #c7d2fe;
    }
    .velvet-bell .bell-item {
      color: #f8f7ff;
    }
    .velvet-bell .bell-item:hover {
      background: rgba(124, 58, 237, 0.26);
    }
    .velvet-bell .bell-time {
      color: #a5b4fc;
    }
    .velvet-bell .bell-all {
      background: rgba(124, 58, 237, 0.28);
      color: #fde68a;
      border: 1px solid rgba(253, 230, 138, 0.28);
    }
    .velvet-bell .bell-all:hover {
      background: #4338ca;
      color: #ffffff;
    }
    .bell-status {
      color: var(--muted);
      font-size: 0.85rem;
    }
    .bell-error {
      display: grid;
      gap: 0.5rem;
      color: var(--danger);
      margin: 0;
    }
    .velvet-bell .bell-error {
      color: #fca5a5;
    }
    .bell-item {
      display: grid;
      gap: 0.15rem;
      padding: 0.6rem 0.7rem;
      border-radius: var(--r12);
      text-decoration: none;
      color: var(--text);
      transition: background-color 150ms ease;
    }
    .bell-item:hover {
      background: var(--surface-alt);
    }
    .bell-msg {
      font-size: 0.9rem;
      font-weight: 500;
    }
    .bell-time {
      font-size: 0.78rem;
      color: var(--muted);
    }
    .bell-all {
      display: flex;
      align-items: center;
      justify-content: center;
      min-block-size: var(--target);
      border-radius: var(--r12);
      background: var(--surface-alt);
      color: var(--primary);
      font-weight: 700;
      font-size: 0.875rem;
      text-decoration: none;
    }
    .bell-all:hover {
      background: var(--primary);
      color: var(--on-primary);
    }
    @media (max-width: 42rem) {
      .bell-panel {
        position: fixed;
        inset-inline: var(--s3);
        inset-block-start: 4.5rem;
        inline-size: auto;
      }
    }
    @media (prefers-reduced-motion: no-preference) {
      .bell-trigger.has-unread .bell-svg {
        transform-origin: 50% 15%;
        animation: oc-bell-idle-sway 4.4s ease-in-out infinite;
      }
      .bell-trigger.chime .bell-svg,
      .bell-trigger:hover .bell-svg {
        transform-origin: 50% 15%;
        animation: oc-bell-chime 680ms cubic-bezier(0.22, 1, 0.36, 1);
      }
      details[open] .bell-panel {
        animation: oc-bell-open 180ms cubic-bezier(0.22, 1, 0.36, 1);
      }
    }
    @keyframes oc-bell-idle-sway {
      0%,
      78%,
      100% {
        transform: rotate(0deg);
      }
      84% {
        transform: rotate(9deg);
      }
      90% {
        transform: rotate(-7deg);
      }
      95% {
        transform: rotate(4deg);
      }
    }
    @keyframes oc-bell-chime {
      0%,
      100% {
        transform: rotate(0deg);
      }
      20% {
        transform: rotate(15deg);
      }
      45% {
        transform: rotate(-12deg);
      }
      70% {
        transform: rotate(7deg);
      }
      85% {
        transform: rotate(-4deg);
      }
    }
    @keyframes oc-bell-open {
      from {
        opacity: 0;
        transform: translate3d(0, -0.35rem, 0);
      }
      to {
        opacity: 1;
        transform: translate3d(0, 0, 0);
      }
    }
  `,
})
export class NotificationBell {
  readonly variant = input<'default' | 'dock'>('default');
  readonly live = inject(LiveResource);
  readonly i18n = inject(I18n);
  private readonly api = inject(WorkspaceDomain);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fallback = signal(0);
  readonly count = computed(() => this.live.unread() ?? this.fallback());
  readonly notices = signal<NoticeModel[]>([]);
  protected readonly chiming = signal(false);
  readonly io = new PrivateRequests(() => {
    this.notices.set([]);
    this.fallback.set(0);
  });
  private opened = false;
  private lastCount = 0;
  private chimeTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.chimeTimer) clearTimeout(this.chimeTimer);
    });
    effect(() => {
      const current = this.count();
      if (current > this.lastCount && this.lastCount >= 0 && current > 0) {
        untracked(() => this.triggerChime());
      }
      this.lastCount = current;
    });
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

  private triggerChime() {
    this.chiming.set(false);
    if (this.chimeTimer) clearTimeout(this.chimeTimer);
    queueMicrotask(() => {
      this.chiming.set(true);
      this.chimeTimer = setTimeout(() => this.chiming.set(false), 720);
    });
  }
}
