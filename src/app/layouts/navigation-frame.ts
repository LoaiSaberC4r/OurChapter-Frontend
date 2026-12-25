import { ChangeDetectionStrategy, Component, computed, input, TemplateRef } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { LucideMenu } from '@lucide/angular';
import { TranslatePipe } from '@core/i18n/i18n';
import { Modal } from '@shared/ui/modal';
import { Identity, Language } from './identity';
import { visibleItems, type NavigationItem, type ShellAccess } from './access';

@Component({
  selector: 'oc-navigation-frame',
  imports: [
    TranslatePipe,
    RouterLink,
    RouterLinkActive,
    LucideMenu,
    Modal,
    Identity,
    Language,
    NgTemplateOutlet,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` @if (allowed()) {
      <div class="frame" [class.admin]="admin()">
        <aside>
          <oc-identity />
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
        </aside>
        <div class="content">
          <header class="oc-row oc-between">
            <button
              type="button"
              class="oc-btn secondary icon menu"
              [attr.aria-label]="'navigation.menu' | t"
              (click)="drawer.open()"
            >
              <svg lucideMenu aria-hidden="true"></svg>
            </button>
            <bdi>{{ name() }}</bdi><oc-language />
          </header>
          <main><ng-container [ngTemplateOutlet]="body()" /></main>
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
  readonly grant = input('');
  readonly items = input.required<readonly NavigationItem[]>();
  readonly body = input.required<TemplateRef<unknown> | null>();
  protected readonly name = computed(() => {
    const value = this.access();
    return value.kind === 'member' ? value.spaceName : '';
  });
  protected readonly allowed = computed(() => {
    const value = this.access();
    return this.admin()
      ? value.kind === 'admin' && !!this.grant() && value.grants.includes(this.grant())
      : value.kind === 'member';
  });
  protected readonly visible = computed(() => visibleItems(this.access(), this.items()));
  protected readonly primary = computed(() =>
    this.visible()
      .filter((item) => item.primary)
      .slice(0, 4),
  );
}
