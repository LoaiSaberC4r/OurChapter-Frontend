import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { SessionCoordinator } from '@core/auth/session';
import { TranslatePipe } from '@core/i18n/i18n';

@Component({
  selector: 'oc-settings-nav',
  imports: [RouterLink, RouterLinkActive, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="settings-nav oc-row" [attr.aria-label]="'settings.navLabel' | t">
      <a
        routerLink="/app/settings/profile"
        routerLinkActive="active"
        ariaCurrentWhenActive="page"
        class="oc-chip"
      >
        {{ 'settings.tabProfile' | t }}
      </a>
      <a
        routerLink="/app/settings/security"
        routerLinkActive="active"
        ariaCurrentWhenActive="page"
        class="oc-chip"
      >
        {{ 'settings.tabSecurity' | t }}
      </a>
      @if (isMember()) {
        <a
          routerLink="/app/settings/space"
          routerLinkActive="active"
          ariaCurrentWhenActive="page"
          class="oc-chip"
        >
          {{ 'settings.tabSpace' | t }}
        </a>
      }
    </nav>
  `,
  styles: `
    .settings-nav {
      padding-block-end: var(--s3);
      border-block-end: 1px solid var(--border);
    }
    a.active {
      background: var(--primary);
      color: var(--on-primary);
      border-color: var(--primary);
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
