import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { SessionCoordinator } from '@core/auth/session';
import { TranslatePipe } from '@core/i18n/i18n';

@Component({
  selector: 'oc-settings-nav',
  imports: [RouterLink, RouterLinkActive, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="settings-nav" [attr.aria-label]="'settings.navLabel' | t">
      <a
        routerLink="/app/settings/profile"
        routerLinkActive="active"
        ariaCurrentWhenActive="page"
        class="nav-pill"
      >
        {{ 'settings.tabProfile' | t }}
      </a>
      <a
        routerLink="/app/settings/security"
        routerLinkActive="active"
        ariaCurrentWhenActive="page"
        class="nav-pill"
      >
        {{ 'settings.tabSecurity' | t }}
      </a>
      @if (isMember()) {
        <a
          routerLink="/app/settings/space"
          routerLinkActive="active"
          ariaCurrentWhenActive="page"
          class="nav-pill"
        >
          {{ 'settings.tabSpace' | t }}
        </a>
      }
    </nav>
  `,
  styles: `
    .settings-nav {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      padding-block-end: 0.85rem;
      border-block-end: 1px solid rgba(67, 56, 202, 0.16);
    }
    .nav-pill {
      display: inline-flex;
      align-items: center;
      justify-content: center;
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
        transform 180ms ease;
    }
    .nav-pill:hover {
      background: #f5f3ff;
      border-color: rgba(67, 56, 202, 0.45);
      transform: translateY(-1px);
    }
    .nav-pill.active {
      background: linear-gradient(135deg, #4338ca 0%, #5b21b6 100%);
      color: #ffffff;
      border-color: #4338ca;
      box-shadow: 0 8px 18px -8px rgba(67, 56, 202, 0.58);
    }
  `,
})
export class SettingsNav {
  private readonly session = inject(SessionCoordinator);
  protected readonly isMember = computed(() => {
    const kind = this.session.membership().kind;
    return kind === 'pending' || kind === 'active';
  });
}
