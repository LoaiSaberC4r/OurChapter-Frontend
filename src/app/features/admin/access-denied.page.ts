import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { LucideShield } from '@lucide/angular';
import { AdminPermissionsService } from '@core/auth/permissions';
import { SessionCoordinator } from '@core/auth/session';
import { TranslatePipe } from '@core/i18n/i18n';
import { Button } from '@shared/ui/buttons';
import { NoticeView } from '@shared/ui/feedback';

@Component({
  selector: 'oc-admin-access-denied-page',
  imports: [RouterLink, TranslatePipe, LucideShield, Button, NoticeView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="oc-panel oc-stack denied-card"
      aria-labelledby="admin-denied-heading"
      data-testid="admin-access-denied"
    >
      <div class="oc-row">
        <svg lucideShield [size]="28" aria-hidden="true"></svg>
        <h1 id="admin-denied-heading">
          {{ (isUnavailable() ? 'admin.accessUnavailableTitle' : 'admin.accessDeniedTitle') | t }}
        </h1>
      </div>

      <oc-notice [tone]="isUnavailable() ? 'warning' : 'danger'">
        {{ (isUnavailable() ? 'admin.accessUnavailableBody' : 'admin.accessDeniedBody') | t }}
      </oc-notice>

      <div class="oc-row actions">
        @if (isUnavailable()) {
          <button
            ocButton
            data-testid="admin-denied-retry"
            [loading]="retrying()"
            (click)="retryDiscovery()"
          >
            {{ 'admin.retryPermissions' | t }}
          </button>
        }
        @if (adminHome(); as route) {
          <a class="oc-btn" [routerLink]="route" data-testid="admin-denied-home">
            {{ 'admin.goToAdminHome' | t }}
          </a>
        }
        @if (hasCoupleSpace()) {
          <a class="oc-btn secondary" routerLink="/app/home" data-testid="admin-denied-workspace">
            {{ 'admin.goToWorkspace' | t }}
          </a>
        } @else if (isUnpaired()) {
          <a
            class="oc-btn secondary"
            routerLink="/onboarding"
            data-testid="admin-denied-onboarding"
          >
            {{ 'admin.goToOnboarding' | t }}
          </a>
        }
      </div>
    </section>
  `,
  styles: `
    .denied-card {
      max-inline-size: 40rem;
      margin-inline: auto;
      gap: var(--s4);
    }
    .actions {
      gap: var(--s2);
      flex-wrap: wrap;
    }
  `,
})
export class AdminAccessDeniedPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly session = inject(SessionCoordinator);
  private readonly permissions = inject(AdminPermissionsService);

  protected readonly retrying = signal(false);
  protected readonly isUnavailable = computed(
    () =>
      this.route.snapshot.queryParamMap.get('reason') === 'unavailable' ||
      this.permissions.state() === 'error',
  );
  protected readonly adminHome = computed(() => this.permissions.firstAuthorizedRoute());
  protected readonly hasCoupleSpace = computed(() => {
    const kind = this.session.membership().kind;
    return kind === 'active' || kind === 'pending';
  });
  protected readonly isUnpaired = computed(() => this.session.membership().kind === 'unpaired');

  protected async retryDiscovery(): Promise<void> {
    if (this.retrying()) return;
    this.retrying.set(true);
    try {
      const state = await this.permissions.discover({ probeReadable: true, force: true });
      const landing = this.permissions.firstAuthorizedRoute();
      if (state === 'ready' && landing) {
        await this.router.navigateByUrl(landing);
      }
    } finally {
      this.retrying.set(false);
    }
  }
}
