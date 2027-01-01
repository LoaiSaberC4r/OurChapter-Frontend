import { NotificationBell } from './notification-bell';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  TemplateRef,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import {
  LucideBell,
  LucideBookOpen,
  LucideCamera,
  LucideCompass,
  LucideFolderOpen,
  LucideHeart,
  LucideHourglass,
  LucideHouse,
  LucideImages,
  LucideLogOut,
  LucideMenu,
  LucideRotateCcw,
  LucideShield,
  LucideSparkles,
  LucideUser,
} from '@lucide/angular';
import { TranslatePipe } from '@core/i18n/i18n';
import { Avatar } from '@shared/ui/cards';
import { Menu } from '@shared/ui/menu';
import { Modal } from '@shared/ui/modal';
import type { Option } from '@shared/forms/fields';
import { Identity, Language } from './identity';
import {
  visibleItems,
  type NavigationItem,
  type ShellAccess,
  type WorkspaceNavIcon,
} from './access';

@Component({
  selector: 'oc-nav-icon',
  imports: [
    LucideBell,
    LucideBookOpen,
    LucideCamera,
    LucideCompass,
    LucideFolderOpen,
    LucideHeart,
    LucideHourglass,
    LucideHouse,
    LucideImages,
    LucideRotateCcw,
    LucideShield,
    LucideSparkles,
    LucideUser,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @switch (icon()) {
      @case ('home') {
        <svg lucideHouse [size]="size()" aria-hidden="true"></svg>
      }
      @case ('memories') {
        <svg lucideImages [size]="size()" aria-hidden="true"></svg>
      }
      @case ('categories') {
        <svg lucideFolderOpen [size]="size()" aria-hidden="true"></svg>
      }
      @case ('media') {
        <svg lucideCamera [size]="size()" aria-hidden="true"></svg>
      }
      @case ('books') {
        <svg lucideBookOpen [size]="size()" aria-hidden="true"></svg>
      }
      @case ('journey') {
        <svg lucideCompass [size]="size()" aria-hidden="true"></svg>
      }
      @case ('inbox') {
        <svg lucideBell [size]="size()" aria-hidden="true"></svg>
      }
      @case ('capsules') {
        <svg lucideHourglass [size]="size()" aria-hidden="true"></svg>
      }
      @case ('recovery') {
        <svg lucideRotateCcw [size]="size()" aria-hidden="true"></svg>
      }
      @case ('space') {
        <svg lucideHeart [size]="size()" aria-hidden="true"></svg>
      }
      @case ('profile') {
        <svg lucideUser [size]="size()" aria-hidden="true"></svg>
      }
      @case ('security') {
        <svg lucideShield [size]="size()" aria-hidden="true"></svg>
      }
      @case ('onboarding') {
        <svg lucideSparkles [size]="size()" aria-hidden="true"></svg>
      }
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
  `,
})
class NavIcon {
  readonly icon = input<WorkspaceNavIcon | undefined>(undefined);
  readonly size = input(18);
}

@Component({
  selector: 'oc-navigation-frame',
  imports: [
    NotificationBell,
    TranslatePipe,
    RouterLink,
    RouterLinkActive,
    LucideLogOut,
    LucideMenu,
    Avatar,
    Menu,
    Modal,
    Identity,
    Language,
    NgTemplateOutlet,
    NavIcon,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` @if (allowed()) {
      <a class="oc-skip" href="#main">{{ 'common.skip' | t }}</a>
      <div
        class="frame"
        [class.admin]="admin()"
        [class.sanctuary]="!admin()"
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
                    <oc-nav-icon [icon]="item.icon" [size]="18" />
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
          <header class="oc-row oc-between">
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
              } @else {
                <bdi class="header-title">{{ name() }}</bdi>
              }
            </div>
            <div class="oc-row header-end">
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
            </div>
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
  readonly access = input.required<ShellAccess>();
  readonly admin = input(false);
  readonly topBarOnly = input(false);
  readonly grant = input('');
  readonly items = input.required<readonly NavigationItem[]>();
  readonly body = input.required<TemplateRef<unknown> | null>();
  readonly avatarPreview = input('');
  readonly avatarAlt = input('');
  readonly statusBadge = input('');
  readonly accountLabel = input('');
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
