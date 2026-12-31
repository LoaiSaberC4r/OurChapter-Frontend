import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import {
  ActivatedRoute,
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import {
  LucideArrowLeftRight,
  LucideLogOut,
  LucideMenu,
  LucidePanelLeft,
  LucideShield,
} from '@lucide/angular';
import { filter } from 'rxjs';
import {
  AdminPermissionsService,
  isAdminPermission,
  type AdminPermission,
} from '@core/auth/permissions';
import { SessionCoordinator } from '@core/auth/session';
import { FeatureAvailabilityService } from '@core/features/feature-availability';
import { I18n, TranslatePipe, type MessageKey } from '@core/i18n/i18n';
import type { Option } from '@shared/forms/fields';
import { Menu } from '@shared/ui/menu';
import { Modal } from '@shared/ui/modal';
import { Trail, type Crumb } from '@shared/ui/navigation';
import { Identity, Language } from '../identity';

interface AdminNavEntry {
  readonly path: string;
  readonly label: MessageKey;
  readonly permission: AdminPermission;
  readonly exact?: boolean;
}

interface AdminNavGroup {
  readonly id: string;
  readonly label: MessageKey;
  readonly items: readonly AdminNavEntry[];
}

const ADMIN_NAV_GROUPS: readonly AdminNavGroup[] = [
  {
    id: 'overview',
    label: 'admin.groupOverview',
    items: [
      { path: '/admin/dashboard', label: 'admin.navDashboard', permission: 'platform.read' },
      { path: '/admin/health', label: 'admin.navHealth', permission: 'platform.read' },
    ],
  },
  {
    id: 'users',
    label: 'admin.groupUsers',
    items: [
      { path: '/admin/accounts', label: 'admin.navAccounts', permission: 'accounts.manage' },
      {
        path: '/admin/permissions',
        label: 'admin.navPermissions',
        permission: 'permissions.manage',
      },
      { path: '/admin/couples', label: 'admin.navCouples', permission: 'couples.read' },
    ],
  },
  {
    id: 'content',
    label: 'admin.groupContent',
    items: [
      {
        path: '/admin/catalog',
        label: 'admin.navCatalog',
        permission: 'catalog.manage',
        exact: true,
      },
      {
        path: '/admin/catalog/categories',
        label: 'admin.navCategories',
        permission: 'catalog.manage',
      },
      {
        path: '/admin/catalog/templates',
        label: 'admin.navTemplates',
        permission: 'catalog.manage',
      },
      { path: '/admin/catalog/themes', label: 'admin.navBookThemes', permission: 'catalog.manage' },
      {
        path: '/admin/catalog/space-themes',
        label: 'admin.navSpaceThemes',
        permission: 'catalog.manage',
      },
      { path: '/admin/catalog/fonts', label: 'admin.navFonts', permission: 'catalog.manage' },
      { path: '/admin/catalog/frames', label: 'admin.navFrames', permission: 'catalog.manage' },
      { path: '/admin/catalog/stickers', label: 'admin.navStickers', permission: 'catalog.manage' },
      {
        path: '/admin/catalog/decorations',
        label: 'admin.navDecorations',
        permission: 'catalog.manage',
      },
      {
        path: '/admin/catalog/backgrounds',
        label: 'admin.navBackgrounds',
        permission: 'catalog.manage',
      },
    ],
  },
  {
    id: 'operations',
    label: 'admin.groupOperations',
    items: [
      { path: '/admin/jobs', label: 'admin.navJobs', permission: 'jobs.manage' },
      { path: '/admin/storage', label: 'admin.navStorage', permission: 'storage.manage' },
      { path: '/admin/backups', label: 'admin.navBackups', permission: 'backup.manage' },
      { path: '/admin/search', label: 'admin.navSearch', permission: 'search.manage' },
    ],
  },
  {
    id: 'governance',
    label: 'admin.groupGovernance',
    items: [
      { path: '/admin/settings', label: 'admin.navSettings', permission: 'settings.manage' },
      { path: '/admin/security', label: 'admin.navSecurity', permission: 'security.read' },
      { path: '/admin/support', label: 'admin.navSupport', permission: 'support.manage' },
      { path: '/admin/audit', label: 'admin.navAudit', permission: 'audit.read' },
    ],
  },
];

@Component({
  selector: 'oc-admin-layout',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    TranslatePipe,
    LucideShield,
    LucideMenu,
    LucidePanelLeft,
    LucideLogOut,
    LucideArrowLeftRight,
    Identity,
    Language,
    Menu,
    Modal,
    Trail,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './admin-layout.scss',
  template: `
    <a class="oc-skip" href="#admin-main">{{ 'common.skip' | t }}</a>
    <div class="admin-frame" [class.collapsed]="sidebarCollapsed()" data-testid="admin-shell">
      <aside class="admin-sidebar" [attr.aria-label]="'navigation.primary' | t">
        <div class="sidebar-brand">
          <div class="oc-stack">
            <oc-identity />
            <span class="portal-badge">
              <svg lucideShield [size]="14" aria-hidden="true"></svg>
              {{ 'admin.portalBadge' | t }}
            </span>
          </div>
        </div>

        <nav
          class="nav-groups"
          [attr.aria-label]="'admin.portalTitle' | t"
          data-testid="admin-sidebar-nav"
        >
          @for (group of visibleGroups(); track group.id) {
            <section class="nav-group" [attr.data-testid]="'admin-nav-group-' + group.id">
              <h2 class="group-title">{{ group.label | t }}</h2>
              @for (item of group.items; track item.path) {
                <a
                  class="nav-link"
                  [routerLink]="item.path"
                  routerLinkActive="active"
                  ariaCurrentWhenActive="page"
                  [routerLinkActiveOptions]="{ exact: !!item.exact }"
                  [attr.data-testid]="'admin-nav-' + item.path.slice(7).replaceAll('/', '-')"
                >
                  {{ item.label | t }}
                </a>
              }
            </section>
          }
        </nav>

        <div class="sidebar-footer">
          @if (hasCoupleSpace()) {
            <a class="oc-btn secondary" routerLink="/app/home" data-testid="admin-switch-workspace">
              <svg lucideArrowLeftRight [size]="16" aria-hidden="true"></svg>
              {{ 'admin.switchToWorkspace' | t }}
            </a>
          }
          <button
            type="button"
            class="oc-btn ghost"
            data-testid="admin-sidebar-signout"
            (click)="signOut()"
          >
            <svg lucideLogOut [size]="16" aria-hidden="true"></svg>
            {{ 'admin.signOut' | t }}
          </button>
        </div>
      </aside>

      <div class="admin-main-column">
        <header class="admin-topbar">
          <div class="topbar-start">
            <button
              type="button"
              class="oc-btn secondary icon mobile-menu-btn"
              data-testid="admin-mobile-menu"
              [attr.aria-label]="'admin.openNavigation' | t"
              (click)="drawer.open()"
            >
              <svg lucideMenu [size]="18" aria-hidden="true"></svg>
            </button>

            <button
              type="button"
              class="oc-btn ghost icon collapse-toggle"
              data-testid="admin-collapse-sidebar"
              [attr.aria-label]="
                (sidebarCollapsed() ? 'admin.expandSidebar' : 'admin.collapseSidebar') | t
              "
              [attr.aria-pressed]="sidebarCollapsed()"
              (click)="sidebarCollapsed.update((v) => !v)"
            >
              <svg lucidePanelLeft [size]="18" aria-hidden="true"></svg>
            </button>

            <div class="topbar-titles">
              <oc-trail [label]="'navigation.trail' | t" [crumbs]="breadcrumbs()" />
              <span class="topbar-heading" data-testid="admin-page-title">
                {{ pageTitleKey() | t }}
              </span>
            </div>
          </div>

          <div class="topbar-end">
            @if (hasCoupleSpace()) {
              <a
                class="oc-btn secondary"
                routerLink="/app/home"
                data-testid="admin-topbar-switch-workspace"
              >
                <svg lucideArrowLeftRight [size]="16" aria-hidden="true"></svg>
                {{ 'admin.switchToWorkspace' | t }}
              </a>
            }
            @if (adminDisplayName()) {
              <oc-menu
                id="admin-account-menu"
                [label]="adminDisplayName()"
                [items]="accountMenuItems()"
                (picked)="onAccountAction($event)"
              />
            }
            <oc-language />
          </div>
        </header>

        <main id="admin-main" tabindex="-1" class="admin-body">
          <router-outlet />
        </main>
      </div>
    </div>

    <oc-modal
      #drawer
      variant="drawer"
      [heading]="'admin.portalTitle' | t"
      [closeLabel]="'common.close' | t"
    >
      <nav
        class="drawer-nav"
        [attr.aria-label]="'admin.portalTitle' | t"
        data-testid="admin-drawer-nav"
      >
        @for (group of visibleGroups(); track group.id) {
          <section class="nav-group">
            <h2 class="group-title">{{ group.label | t }}</h2>
            @for (item of group.items; track item.path) {
              <a
                class="nav-link"
                [routerLink]="item.path"
                routerLinkActive="active"
                ariaCurrentWhenActive="page"
                [routerLinkActiveOptions]="{ exact: !!item.exact }"
                (click)="drawer.close()"
              >
                {{ item.label | t }}
              </a>
            }
          </section>
        }
        @if (hasCoupleSpace()) {
          <a class="oc-btn secondary" routerLink="/app/home" (click)="drawer.close()">
            <svg lucideArrowLeftRight [size]="16" aria-hidden="true"></svg>
            {{ 'admin.switchToWorkspace' | t }}
          </a>
        }
        <button type="button" class="oc-btn secondary" (click)="drawer.close(); signOut()">
          <svg lucideLogOut [size]="16" aria-hidden="true"></svg>
          {{ 'admin.signOut' | t }}
        </button>
      </nav>
    </oc-modal>
  `,
})
export class AdminLayout {
  private readonly session = inject(SessionCoordinator);
  private readonly permissions = inject(AdminPermissionsService);
  private readonly features = inject(FeatureAvailabilityService);
  private readonly i18n = inject(I18n);
  private readonly router = inject(Router);
  private readonly activatedRoute = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly sidebarCollapsed = signal(false);
  private readonly currentUrl = signal(this.router.url);
  private readonly activeRouteLabel = signal<MessageKey>('admin.portalTitle');

  protected readonly visibleGroups = computed(() => {
    const granted = this.permissions.permissions();
    return ADMIN_NAV_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((item) => granted.includes(item.permission)),
    })).filter((group) => group.items.length > 0);
  });

  protected readonly hasCoupleSpace = computed(() => {
    const kind = this.session.membership().kind;
    return kind === 'active' || kind === 'pending';
  });

  protected readonly adminDisplayName = computed(() => {
    const acc = this.session.account();
    if (!acc) return '';
    return acc.displayName?.trim() || acc.email;
  });

  protected readonly pageTitleKey = this.activeRouteLabel.asReadonly();

  protected readonly breadcrumbs = computed<readonly Crumb[]>(() => {
    const url = this.currentUrl().split(/[?#]/)[0] ?? '/admin';
    const crumbs: Crumb[] = [{ path: '/admin', label: this.i18n.t('admin.portalTitle') }];
    if (url.startsWith('/admin/catalog/')) {
      crumbs.push({ path: '/admin/catalog', label: this.i18n.t('admin.navCatalog') });
    }
    const labelKey = this.activeRouteLabel();
    if (labelKey !== 'admin.portalTitle' && url !== '/admin') {
      crumbs.push({ path: url, label: this.i18n.t(labelKey) });
    }
    return crumbs;
  });

  protected readonly accountMenuItems = computed<readonly Option[]>(() => {
    const items: Option[] = [
      { value: 'profile', label: this.i18n.t('admin.profileSettings') },
      { value: 'security', label: this.i18n.t('admin.securitySettings') },
    ];
    if (this.hasCoupleSpace()) {
      items.push({ value: 'workspace', label: this.i18n.t('admin.switchToWorkspace') });
    }
    items.push({ value: 'signout', label: this.i18n.t('admin.signOut') });
    return items;
  });

  private destroyed = false;

  constructor() {
    this.syncRouteMetadata();
    if (this.session.accessToken() && !this.permissions.isFresh()) {
      void this.revalidateActiveView();
    }

    const onReturn = () => {
      if (
        typeof document !== 'undefined' &&
        document.visibilityState === 'visible' &&
        this.session.accessToken() &&
        !this.permissions.isFresh()
      ) {
        void this.revalidateActiveView();
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onReturn);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('focus', onReturn);
    }

    const sub = this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => {
        this.currentUrl.set(event.urlAfterRedirects);
        this.syncRouteMetadata();
      });

    this.destroyRef.onDestroy(() => {
      this.destroyed = true;
      sub.unsubscribe();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onReturn);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', onReturn);
      }
    });

    let seenDenial = this.permissions.denialCount();
    effect(() => {
      const currentDenial = this.permissions.denialCount();
      if (currentDenial > seenDenial) {
        seenDenial = currentDenial;
        if (this.session.accessToken()) {
          untracked(() => void this.revalidateActiveView());
        }
      }
    });

    effect(() => {
      if (this.session.state() === 'reauth-required') {
        void this.router.navigate(['/auth/login'], { queryParams: { reason: 'expired' } });
      }
    });
  }

  private activeRequiredGrant(): AdminPermission | null {
    let cursor: ActivatedRoute | null = this.activatedRoute;
    while (cursor?.firstChild) cursor = cursor.firstChild;
    const access = cursor?.snapshot?.data?.['access'] as
      { kind?: string; grant?: unknown } | undefined;
    if (access?.kind === 'admin' && isAdminPermission(access.grant)) {
      return access.grant;
    }
    return null;
  }

  private async revalidateActiveView(): Promise<void> {
    const state = await this.permissions.discover();
    if (this.destroyed || !this.session.accessToken()) return;
    const path = this.router.url.split(/[?#]/)[0] ?? '';
    if (path === '/admin' || path === '/admin/access-denied') return;
    if (state === 'error') {
      void this.router.navigateByUrl('/admin/access-denied?reason=unavailable', {
        replaceUrl: true,
      });
      return;
    }
    const requiredGrant = this.activeRequiredGrant();
    if (
      state === 'denied' ||
      !this.permissions.isAdmin() ||
      (requiredGrant && !this.permissions.hasPermission(requiredGrant))
    ) {
      void this.router.navigate(['/admin/access-denied'], { replaceUrl: true });
    }
  }

  private syncRouteMetadata(): void {
    let cursor: ActivatedRoute | null = this.activatedRoute;
    while (cursor?.firstChild) cursor = cursor.firstChild;
    const label = cursor?.snapshot?.data?.['label'] as MessageKey | undefined;
    this.activeRouteLabel.set(label ?? 'admin.portalTitle');
  }

  protected onAccountAction(action: string): void {
    switch (action) {
      case 'profile':
        void this.router.navigate(['/app/settings/profile']);
        break;
      case 'security':
        void this.router.navigate(['/app/settings/security']);
        break;
      case 'workspace':
        void this.router.navigate(['/app/home']);
        break;
      case 'signout':
        void this.signOut();
        break;
    }
  }

  protected async signOut(): Promise<void> {
    this.permissions.clear();
    this.features.clear();
    await this.session.logout();
    this.session.setBanner('signed-out');
    await this.router.navigate(['/auth/login']);
  }
}
