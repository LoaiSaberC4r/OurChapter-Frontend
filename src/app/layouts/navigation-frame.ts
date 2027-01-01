import { NotificationBell } from './notification-bell';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  TemplateRef,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { LucideLogOut, LucideMenu, LucideSparkles } from '@lucide/angular';
import { TranslatePipe } from '@core/i18n/i18n';
import { ScrollTelemetryService } from '@shared/motion/scroll-awaken';
import { Avatar } from '@shared/ui/cards';
import { Menu } from '@shared/ui/menu';
import { Modal } from '@shared/ui/modal';
import type { Option } from '@shared/forms/fields';
import { CanopyCrest, NavIcon } from './canopy-crest';
import { Identity, Language } from './identity';
import {
  visibleItems,
  type NavigationItem,
  type ShellAccess,
  type WorkspaceNavIcon,
} from './access';

@Component({
  selector: 'oc-navigation-frame',
  imports: [
    NotificationBell,
    TranslatePipe,
    RouterLink,
    RouterLinkActive,
    LucideLogOut,
    LucideMenu,
    LucideSparkles,
    Avatar,
    Menu,
    Modal,
    Identity,
    Language,
    NgTemplateOutlet,
    CanopyCrest,
    NavIcon,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` @if (allowed()) {
      <a class="oc-skip" href="#main">{{ 'common.skip' | t }}</a>
      <div
        class="frame"
        [class.admin]="admin()"
        [class.sanctuary]="!admin()"
        [class.twilight]="!admin() && twilight()"
        [class.top-bar-only]="topBarOnly()"
      >
        @if (!topBarOnly()) {
          <aside>
            <div class="aside-top oc-stack">
              <oc-identity />
              @if (name()) {
                <div class="couple-chip oc-row">
                  @if (avatarPreview()) {
                    <oc-avatar [preview]="avatarPreview()" [alt]="avatarAlt()" />
                  }
                  <div class="oc-flow chip-text">
                    <bdi class="couple-name">{{ name() }}</bdi>
                    @if (statusBadge()) {
                      <small class="chip-status">
                        <span
                          class="status-dot"
                          [class.active]="isMemberActive()"
                          aria-hidden="true"
                        ></span>
                        <span>{{ statusBadge() }}</span>
                      </small>
                    }
                  </div>
                </div>
              }
            </div>
            <nav [attr.aria-label]="'navigation.primary' | t">
              @for (item of visible(); track item.path) {
                <a
                  [routerLink]="item.path"
                  routerLinkActive="active"
                  ariaCurrentWhenActive="page"
                  [routerLinkActiveOptions]="{ exact: true }"
                >
                  @if (item.icon) {
                    <oc-nav-icon class="nav-ic" [icon]="item.icon" [size]="18" />
                  }
                  <span>{{ item.label | t }}</span>
                </a>
              }
            </nav>
            @if (signOutLabel()) {
              <button
                type="button"
                class="oc-btn ghost sign-out"
                data-testid="sidebar-signout"
                (click)="signOut.emit()"
              >
                <svg lucideLogOut [size]="18" aria-hidden="true"></svg>
                {{ signOutLabel() }}
              </button>
            }
          </aside>
        }
        <div class="content">
          <header
            class="oc-row oc-between"
            [class.canopy-header]="!admin() && !topBarOnly()"
            [class.is-scrolled]="!admin() && scroll.scrolled()"
          >
            <div class="oc-row header-start">
              <button
                type="button"
                class="oc-btn secondary icon menu"
                [attr.aria-label]="'navigation.menu' | t"
                (click)="drawer.open()"
              >
                <svg lucideMenu aria-hidden="true"></svg>
              </button>
              @if (topBarOnly()) {
                <oc-identity />
                <nav class="top-nav" [attr.aria-label]="'navigation.primary' | t">
                  @for (item of primary(); track item.path) {
                    <a
                      [routerLink]="item.path"
                      routerLinkActive="active"
                      ariaCurrentWhenActive="page"
                      [routerLinkActiveOptions]="{ exact: item.path !== '/app/books' }"
                    >
                      @if (item.icon) {
                        <oc-nav-icon [icon]="item.icon" [size]="16" />
                      }
                      <span>{{ item.label | t }}</span>
                    </a>
                  }
                </nav>
              } @else if (!admin()) {
                <oc-canopy-crest
                  [name]="name()"
                  [avatarPreview]="avatarPreview()"
                  [active]="isMemberActive()"
                  [twilight]="twilight()"
                  [pageIcon]="activePageIcon()"
                  [pageLabel]="activePageLabel()"
                  [statusBadge]="statusBadge()"
                />
              } @else {
                <bdi class="header-title">{{ name() }}</bdi>
              }
            </div>

            <div class="oc-row header-end">
              @if (!admin() && !topBarOnly()) {
                @if (access().kind === 'member') {
                  <a
                    routerLink="/app/memories/new"
                    class="quick-memory-btn"
                    [attr.aria-label]="'workspace.quickNewMemory' | t"
                  >
                    <svg class="qm-spark" lucideSparkles [size]="15" aria-hidden="true"></svg>
                    <span class="qm-label">{{ 'workspace.quickNewMemory' | t }}</span>
                  </a>
                }
                <div class="instrument-dock">
                  @if (accountActions().length && access().kind === 'member') {
                    <oc-bell variant="dock" />
                    <span class="dock-sep" aria-hidden="true"></span>
                  }
                  <oc-language [compact]="true" />
                </div>
                @if (accountActions().length && accountLabel()) {
                  <oc-menu
                    id="workspace-account-menu"
                    variant="canopy"
                    [label]="accountLabel()"
                    [ariaLabel]="'workspace.accountMenuLabel' | t"
                    [monogram]="accountMonogram()"
                    [headerTitle]="accountLabel()"
                    [headerEmail]="accountEmail()"
                    [latinLabel]="accountLatinLabel()"
                    [items]="accountActions()"
                    (picked)="accountAction.emit($event)"
                  />
                }
              } @else {
                @if (!admin() && accountActions().length && access().kind === 'member') {
                  <oc-bell />
                }
                @if (accountActions().length && accountLabel()) {
                  <oc-menu
                    id="workspace-account-menu"
                    [label]="accountLabel()"
                    [items]="accountActions()"
                    (picked)="accountAction.emit($event)"
                  />
                }
                <oc-language />
              }
            </div>

            @if (!admin() && !topBarOnly()) {
              <div class="comet-track" aria-hidden="true">
                <div
                  class="comet-fill"
                  [class.visible]="scroll.progress() > 0.015"
                  [style.--comet-p]="scroll.progress()"
                >
                  <span class="comet-head"></span>
                </div>
              </div>
            }
          </header>
          <main id="main" tabindex="-1"><ng-container [ngTemplateOutlet]="body()" /></main>
        </div>
        @if (!admin() && primary().length) {
          <nav class="bottom" [attr.aria-label]="'navigation.primary' | t">
            @for (item of primary(); track item.path) {
              <a
                [routerLink]="item.path"
                routerLinkActive="active"
                ariaCurrentWhenActive="page"
                [routerLinkActiveOptions]="{ exact: true }"
              >
                @if (item.icon) {
                  <oc-nav-icon [icon]="item.icon" [size]="18" />
                }
                <span class="bottom-label">{{ item.label | t }}</span>
              </a>
            }
            <button class="oc-btn ghost bottom-more" type="button" (click)="drawer.open()">
              <svg lucideMenu [size]="18" aria-hidden="true"></svg>
              <span class="bottom-label">{{ 'navigation.more' | t }}</span>
            </button>
          </nav>
        }
      </div>
      <oc-modal
        #drawer
        [class.twilight-drawer]="!admin() && twilight()"
        variant="drawer"
        [heading]="'navigation.menu' | t"
        [closeLabel]="'common.close' | t"
      >
        <nav class="drawer-nav" [attr.aria-label]="'navigation.primary' | t">
          @for (item of visible(); track item.path) {
            <a
              [routerLink]="item.path"
              routerLinkActive="active"
              ariaCurrentWhenActive="page"
              [routerLinkActiveOptions]="{ exact: true }"
              (click)="drawer.close()"
            >
              @if (item.icon) {
                <oc-nav-icon [icon]="item.icon" [size]="18" />
              }
              <span>{{ item.label | t }}</span>
            </a>
          }
          @if (signOutLabel()) {
            <button
              type="button"
              class="oc-btn secondary drawer-signout"
              (click)="drawer.close(); signOut.emit()"
            >
              <svg lucideLogOut [size]="18" aria-hidden="true"></svg>
              {{ signOutLabel() }}
            </button>
          }
        </nav></oc-modal
      >
    } @else {
      <p role="status">{{ 'common.unavailable' | t }}</p>
    }`,
  styleUrl: './navigation-frame.scss',
})
export class NavigationFrame {
  protected readonly scroll = inject(ScrollTelemetryService);

  readonly access = input.required<ShellAccess>();
  readonly admin = input(false);
  readonly topBarOnly = input(false);
  readonly twilight = input(false);
  readonly activePageIcon = input<WorkspaceNavIcon | undefined>(undefined);
  readonly activePageLabel = input('');
  readonly grant = input('');
  readonly items = input.required<readonly NavigationItem[]>();
  readonly body = input.required<TemplateRef<unknown> | null>();
  readonly avatarPreview = input('');
  readonly avatarAlt = input('');
  readonly statusBadge = input('');
  readonly accountLabel = input('');
  readonly accountEmail = input('');
  readonly accountMonogram = input('');
  readonly accountLatinLabel = input(false);
  readonly accountActions = input<readonly Option[]>([]);
  readonly signOutLabel = input('');
  readonly accountAction = output<string>();
  readonly signOut = output<void>();

  protected readonly name = computed(() => {
    const value = this.access();
    if (value.kind === 'member') return value.spaceName;
    if (value.kind === 'account') return value.accountName;
    return '';
  });
  protected readonly isMemberActive = computed(() => {
    const value = this.access();
    return value.kind === 'member' && value.membership === 'active';
  });
  protected readonly allowed = computed(() => {
    const value = this.access();
    return this.admin()
      ? value.kind === 'admin' && !!this.grant() && value.grants.includes(this.grant())
      : value.kind === 'member' || value.kind === 'account';
  });
  protected readonly visible = computed(() => visibleItems(this.access(), this.items()));
  protected readonly primary = computed(() =>
    this.visible()
      .filter((item) => item.primary)
      .slice(0, this.topBarOnly() ? 5 : 4),
  );
}
