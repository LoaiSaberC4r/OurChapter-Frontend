import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { LucideHeart, LucideShield, LucideUser } from '@lucide/angular';
import { SessionCoordinator } from '@core/auth/session';
import { TranslatePipe } from '@core/i18n/i18n';

@Component({
  selector: 'oc-settings-nav',
  imports: [RouterLink, RouterLinkActive, TranslatePipe, LucideUser, LucideShield, LucideHeart],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav
      class="settings-nav"
      [class.twilight]="twilight()"
      [attr.aria-label]="'settings.navLabel' | t"
    >
      <a
        routerLink="/app/settings/profile"
        routerLinkActive="active"
        ariaCurrentWhenActive="page"
        class="nav-pill"
      >
        <svg class="tab-ic" lucideUser [size]="16" aria-hidden="true"></svg>
        <span>{{ 'settings.tabProfile' | t }}</span>
      </a>
      <a
        routerLink="/app/settings/security"
        routerLinkActive="active"
        ariaCurrentWhenActive="page"
        class="nav-pill"
      >
        <svg class="tab-ic" lucideShield [size]="16" aria-hidden="true"></svg>
        <span>{{ 'settings.tabSecurity' | t }}</span>
      </a>
      @if (isMember()) {
        <a
          routerLink="/app/settings/space"
          routerLinkActive="active"
          ariaCurrentWhenActive="page"
          class="nav-pill"
        >
          <svg class="tab-ic" lucideHeart [size]="16" aria-hidden="true"></svg>
          <span>{{ 'settings.tabSpace' | t }}</span>
        </a>
      }
    </nav>
  `,
  styles: `
    .settings-nav {
      display: flex;
      flex-wrap: wrap;
      gap: 0.55rem;
      padding-block-end: 0.85rem;
      border-block-end: 1px solid rgba(67, 56, 202, 0.16);
    }
    .settings-nav.twilight {
      border-block-end-color: rgba(199, 210, 254, 0.16);
    }
    .nav-pill {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.45rem;
      min-block-size: 2.75rem;
      padding-inline: 1.05rem;
      border-radius: 999px;
      border: 1px solid rgba(67, 56, 202, 0.22);
      background: #ffffff;
      color: #312e81;
      font-size: 0.875rem;
      font-weight: 700;
      text-decoration: none;
      transition:
        background 180ms ease,
        border-color 180ms ease,
        color 180ms ease,
        box-shadow 180ms ease,
        transform 180ms ease;
    }
    .tab-ic {
      flex-shrink: 0;
      transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .nav-pill:hover {
      background: #f5f3ff;
      border-color: rgba(67, 56, 202, 0.45);
      transform: translateY(-1px);
    }
    .nav-pill:hover .tab-ic {
      transform: scale(1.14) rotate(-4deg);
    }
    .nav-pill.active {
      background: linear-gradient(135deg, #4338ca 0%, #5b21b6 100%);
      color: #ffffff;
      border-color: #4338ca;
      box-shadow: 0 8px 18px -8px rgba(67, 56, 202, 0.58);
    }
    .twilight .nav-pill {
      background: rgba(255, 255, 255, 0.06);
      border-color: rgba(199, 210, 254, 0.22);
      color: #e0e7ff;
    }
    .twilight .nav-pill:hover {
      background: rgba(124, 58, 237, 0.24);
      border-color: rgba(199, 210, 254, 0.42);
      color: #ffffff;
    }
    .twilight .nav-pill.active {
      background: linear-gradient(135deg, #4338ca 0%, #7c3aed 100%);
      border-color: rgba(253, 230, 138, 0.48);
      color: #ffffff;
      box-shadow: 0 12px 26px -10px rgba(124, 58, 237, 0.85);
    }
    .twilight .nav-pill.active .tab-ic {
      color: #fde68a;
    }
    .twilight .nav-pill:focus-visible {
      outline: 2px solid #fde68a;
      outline-offset: 2px;
    }
  `,
})
export class SettingsNav {
  readonly twilight = input(false);
  private readonly session = inject(SessionCoordinator);
  protected readonly isMember = computed(() => {
    const kind = this.session.membership().kind;
    return kind === 'pending' || kind === 'active';
  });
}
