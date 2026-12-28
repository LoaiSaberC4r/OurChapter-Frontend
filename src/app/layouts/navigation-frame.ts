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
import { LucideLogOut, LucideMenu } from '@lucide/angular';
import { TranslatePipe } from '@core/i18n/i18n';
import { Avatar } from '@shared/ui/cards';
import { Menu } from '@shared/ui/menu';
import { Modal } from '@shared/ui/modal';
import type { Option } from '@shared/forms/fields';
import { Identity, Language } from './identity';
import { visibleItems, type NavigationItem, type ShellAccess } from './access';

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
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` @if (allowed()) {
      <a class="oc-skip" href="#main">{{ 'common.skip' | t }}</a>
      <div class="frame" [class.admin]="admin()" [class.top-bar-only]="topBarOnly()">
        @if (!topBarOnly()) {
          <aside>
            <div class="oc-stack">
              <oc-identity />
              @if (name()) {
                <div class="couple-chip oc-row">
                  @if (avatarPreview()) {
                    <oc-avatar [preview]="avatarPreview()" [alt]="avatarAlt()" />
                  }
                  <div class="oc-flow">
                    <bdi class="couple-name">{{ name() }}</bdi>
                    @if (statusBadge()) {
                      <small class="oc-metadata">{{ statusBadge() }}</small>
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
                  >{{ item.label | t }}</a
                >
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
                      >{{ item.label | t }}</a
                    >
                  }
                </nav>
              } @else {
                <bdi>{{ name() }}</bdi>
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
                >{{ item.label | t }}</a
              >
            }
            <button class="oc-btn ghost" type="button" (click)="drawer.open()">
              {{ 'navigation.more' | t }}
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
        <nav [attr.aria-label]="'navigation.primary' | t">
          @for (item of visible(); track item.path) {
            <a
              [routerLink]="item.path"
              routerLinkActive="active"
              ariaCurrentWhenActive="page"
              [routerLinkActiveOptions]="{ exact: true }"
              (click)="drawer.close()"
              >{{ item.label | t }}</a
            >
          }
          @if (signOutLabel()) {
            <button type="button" class="oc-btn secondary" (click)="drawer.close(); signOut.emit()">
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
