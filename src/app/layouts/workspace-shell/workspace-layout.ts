import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  OnDestroy,
  signal,
  untracked,
} from '@angular/core';
import { BrowserPush } from '@core/operations/browser-push';
import { LiveResource } from '@core/realtime/live-resource';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, Subscription } from 'rxjs';
import { AdminPermissionsService } from '@core/auth/permissions';
import { SessionCoordinator } from '@core/auth/session';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { MediaDomain } from '@domains/media/index';
import type { Option } from '@shared/forms/fields';
import { StateView } from '@shared/ui/feedback';
import {
  accountProjection,
  memberProjection,
  type NavigationItem,
  type ShellAccess,
} from '../access';
import { WorkspaceShell } from './workspace-shell';

const MEMBER_ITEMS: readonly NavigationItem[] = [
  { path: '/app/home', label: 'navigation.home', scope: 'member', primary: true, icon: 'home' },
  {
    path: '/app/memories',
    label: 'navigation.memories',
    scope: 'member',
    primary: true,
    icon: 'memories',
  },
  {
    path: '/app/categories',
    label: 'navigation.categories',
    scope: 'member',
    primary: true,
    icon: 'categories',
  },
  { path: '/app/media', label: 'navigation.media', scope: 'member', primary: true, icon: 'media' },
  { path: '/app/books', label: 'books.library', scope: 'member', primary: true, icon: 'books' },
  {
    path: '/app/journey',
    label: 'memories.journey',
    scope: 'member',
    primary: false,
    icon: 'journey',
  },
  {
    path: '/app/notifications',
    label: 'memories.inbox',
    scope: 'member',
    primary: false,
    icon: 'inbox',
  },
  {
    path: '/app/capsules',
    label: 'memories.capsules',
    scope: 'member',
    primary: false,
    icon: 'capsules',
  },
  {
    path: '/app/recovery',
    label: 'memories.recovery',
    scope: 'member',
    primary: false,
    icon: 'recovery',
  },
  {
    path: '/app/settings/space',
    label: 'navigation.space',
    scope: 'member',
    primary: false,
    icon: 'space',
  },
  {
    path: '/app/settings/profile',
    label: 'navigation.profile',
    scope: 'account',
    primary: false,
    icon: 'profile',
  },
  {
    path: '/app/settings/security',
    label: 'navigation.security',
    scope: 'account',
    primary: false,
    icon: 'security',
  },
];

const UNPAIRED_ITEMS: readonly NavigationItem[] = [
  {
    path: '/onboarding',
    label: 'navigation.onboarding',
    scope: 'account',
    primary: true,
    icon: 'onboarding',
  },
  {
    path: '/app/settings/profile',
    label: 'navigation.profile',
    scope: 'account',
    primary: true,
    icon: 'profile',
  },
  {
    path: '/app/settings/security',
    label: 'navigation.security',
    scope: 'account',
    primary: true,
    icon: 'security',
  },
];

@Component({
  selector: 'oc-workspace-layout',
  providers: [LiveResource],
  imports: [RouterOutlet, TranslatePipe, WorkspaceShell, StateView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (bootstrap() === 'recoverable-failure') {
      <main id="main" tabindex="-1" class="oc-container recovery">
        <oc-state
          state="offline"
          [label]="'workspace.recoverableError' | t"
          [actionLabel]="'common.retry' | t"
          (action)="retryBootstrap()"
        />
      </main>
    } @else {
      <oc-workspace-shell
        [access]="access()"
        [items]="navItems()"
        [topBarOnly]="topBarOnly()"
        [twilight]="twilight()"
        [activePageIcon]="activeNavItem()?.icon"
        [activePageLabel]="activePageLabel()"
        [avatarPreview]="photoUrl()"
        [avatarAlt]="'workspace.couplePhotoAlt' | t"
        [statusBadge]="statusBadge()"
        [accountLabel]="accountLabel()"
        [accountEmail]="accountFullEmail()"
        [accountMonogram]="accountMonogram()"
        [accountLatinLabel]="accountLatinLabel()"
        [accountActions]="accountActions()"
        [signOutLabel]="'workspace.signOut' | t"
        (accountAction)="onAccountAction($event)"
        (signOut)="onSignOut()"
      >
        <ng-template>
          <router-outlet />
        </ng-template>
      </oc-workspace-shell>
    }
  `,
  styles: `
    .recovery {
      padding-block: var(--s12);
      max-inline-size: 36rem;
    }
  `,
})
export class WorkspaceLayout implements OnDestroy {
  private readonly session = inject(SessionCoordinator);
  private readonly permissions = inject(AdminPermissionsService);
  private readonly media = inject(MediaDomain);
  private readonly i18n = inject(I18n);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly currentUrl = signal(this.router.url);
  protected readonly topBarOnly = computed(() => {
    const clean = this.currentUrl().split(/[?#]/)[0] ?? '';
    return clean.startsWith('/app/books/');
  });
  protected readonly twilight = computed(() => {
    const clean = this.currentUrl().split(/[?#]/)[0] ?? '';
    return (
      clean === '/app/home' ||
      clean === '/app/memories' ||
      clean === '/app/categories' ||
      clean === '/app/media' ||
      clean === '/app/books' ||
      clean === '/app/journey' ||
      clean === '/app/notifications' ||
      clean === '/app/capsules' ||
      clean.startsWith('/app/capsules/') ||
      clean === '/app/recovery' ||
      clean === '/app/settings/space' ||
      clean === '/app/settings/profile' ||
      clean === '/app/settings/security'
    );
  });
  protected readonly bootstrap = this.session.bootstrapState;
  protected readonly photoUrl = signal('');
  private photoSub?: Subscription;
  private loadedPhotoId = '';

  protected readonly access = computed<ShellAccess>(() => {
    if (!this.session.accessToken()) return { kind: 'hidden' };
    const membership = this.session.membership();
    const space = this.session.space();
    const account = this.session.account();
    if (space && (membership.kind === 'active' || membership.kind === 'pending')) {
      return memberProjection(membership, space);
    }
    if (account && membership.kind === 'unpaired') {
      return accountProjection(membership, account);
    }
    // Keep the validated shell mounted during in-place revalidation (snapshots are cleared immediately on denial/logout/error).
    if (membership.kind === 'unknown' && account) {
      if (space && account.spaceId === space.id) {
        return memberProjection(
          { kind: space.active ? 'active' : 'pending', user: account.id, space: space.id },
          space,
        );
      }
      if (account.spaceId === null) {
        return accountProjection({ kind: 'unpaired', user: account.id }, account);
      }
    }
    return { kind: 'hidden' };
  });

  protected readonly navItems = computed<readonly NavigationItem[]>(() =>
    this.access().kind === 'member' ? MEMBER_ITEMS : UNPAIRED_ITEMS,
  );

  protected readonly activeNavItem = computed<NavigationItem | undefined>(() => {
    const clean = this.currentUrl().split(/[?#]/)[0] ?? '';
    let best: NavigationItem | undefined;
    for (const item of this.navItems()) {
      if (clean === item.path || clean.startsWith(`${item.path}/`)) {
        if (!best || item.path.length > best.path.length) best = item;
      }
    }
    return best;
  });

  protected readonly activePageLabel = computed(() => {
    const item = this.activeNavItem();
    return item ? this.i18n.t(item.label) : '';
  });

  protected readonly statusBadge = computed(() => {
    const current = this.access();
    if (current.kind !== 'member') return '';
    return current.membership === 'active'
      ? this.i18n.t('workspace.statusActive')
      : this.i18n.t('workspace.statusPending');
  });

  protected readonly accountFullEmail = computed(() =>
    (this.session.account()?.email ?? '').trim().toLowerCase(),
  );

  protected readonly accountLatinLabel = computed(
    () => !this.session.account()?.displayName?.trim(),
  );

  protected readonly accountLabel = computed(() => {
    const acc = this.session.account();
    if (!acc) return '';
    const display = acc.displayName?.trim();
    if (display) return display;
    const email = (acc.email ?? '').trim().toLowerCase();
    const at = email.indexOf('@');
    return at > 0 ? email.slice(0, at) : email;
  });

  protected readonly accountMonogram = computed(() => {
    const text = this.accountLabel().trim();
    if (!text) return '';
    return (Array.from(text)[0] ?? '').toUpperCase();
  });

  protected readonly accountActions = computed<readonly Option[]>(() => {
    const items: Option[] = [
      {
        value: 'profile',
        label: this.i18n.t('workspace.accountSettings'),
        subtitle: this.i18n.t('workspace.accountSettingsSub'),
        icon: 'profile',
        tone: 'gold',
      },
      {
        value: 'security',
        label: this.i18n.t('workspace.securitySettings'),
        subtitle: this.i18n.t('workspace.securitySettingsSub'),
        icon: 'security',
        tone: 'indigo',
      },
    ];
    if (this.access().kind === 'member') {
      items.push({
        value: 'space',
        label: this.i18n.t('workspace.spaceSettings'),
        subtitle: this.i18n.t('workspace.spaceSettingsSub'),
        icon: 'space',
        tone: 'violet',
      });
    }
    if (this.permissions.isAdmin()) {
      items.push({
        value: 'admin',
        label: this.i18n.t('workspace.switchToAdmin'),
        subtitle: this.i18n.t('workspace.switchToAdminSub'),
        icon: 'admin',
        tone: 'gold',
      });
    }
    items.push({
      value: 'signout',
      label: this.i18n.t('workspace.signOut'),
      subtitle: this.i18n.t('workspace.signOutSub'),
      icon: 'signout',
      tone: 'rose',
    });
    return items;
  });

  private readonly push = inject(BrowserPush);
  private readonly live = inject(LiveResource);
  private readonly liveSpace = computed(() => this.session.space()?.id);

  constructor() {
    const navSub = this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => this.currentUrl.set(e.urlAfterRedirects));
    this.destroyRef.onDestroy(() => navSub.unsubscribe());
    effect(() => {
      const space = this.liveSpace();
      untracked(() => {
        if (space) void this.push.bindExisting();
        if (space)
          void this.live.follow(
            { kind: 'space', id: space, version: 0 },
            async () => 0,
            () => {
              void this.session.revalidate();
            },
          );
        else this.live.stop();
      });
    });
    effect(() => {
      const current = this.access();
      const space = this.session.space();
      const targetId = current.kind === 'member' && space ? space.photoId : '';
      if (!targetId) {
        this.releasePhoto();
        return;
      }
      if (targetId === this.loadedPhotoId) return;
      this.releasePhoto();
      this.loadedPhotoId = targetId;
      this.photoSub = this.media.acquirePreview(targetId).subscribe({
        next: (url) => {
          this.photoUrl.set(url);
        },
        error: () => {
          this.photoUrl.set('');
        },
      });
    });

    // If session expires while inside the workspace (for example cross-tab logout), navigate to login.
    effect(() => {
      if (this.session.state() === 'reauth-required') {
        void this.router.navigate(['/auth/login'], { queryParams: { reason: 'expired' } });
      }
    });
  }

  protected async retryBootstrap() {
    await this.session.revalidate();
  }

  protected onAccountAction(action: string) {
    switch (action) {
      case 'profile':
        void this.router.navigate(['/app/settings/profile']);
        break;
      case 'security':
        void this.router.navigate(['/app/settings/security']);
        break;
      case 'space':
        void this.router.navigate(['/app/settings/space']);
        break;
      case 'admin':
        void this.router.navigate(['/admin']);
        break;
      case 'signout':
        void this.onSignOut();
        break;
    }
  }

  protected async onSignOut() {
    this.releasePhoto();
    await this.session.logout();
    this.session.setBanner('signed-out');
    await this.router.navigate(['/auth/login']);
  }

  private releasePhoto() {
    this.photoSub?.unsubscribe();
    this.photoSub = undefined;
    this.loadedPhotoId = '';
    this.photoUrl.set('');
  }

  ngOnDestroy() {
    this.releasePhoto();
  }
}
