import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LucideRefreshCw, LucideShield } from '@lucide/angular';
import { AdminPermissionsService, type AdminPermission } from '@core/auth/permissions';
import { SessionCoordinator } from '@core/auth/session';
import { TranslatePipe, type MessageKey } from '@core/i18n/i18n';
import { Button } from '@shared/ui/buttons';
import { NoticeView, StateView } from '@shared/ui/feedback';

@Component({
  selector: 'oc-admin-entry-page',
  imports: [
    RouterLink,
    TranslatePipe,
    LucideShield,
    LucideRefreshCw,
    Button,
    NoticeView,
    StateView,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (failed()) {
      <oc-state
        state="error"
        [label]="'admin.accessUnavailableBody' | t"
        [actionLabel]="'admin.retryPermissions' | t"
        (action)="resolve(true)"
        data-testid="admin-entry-error"
      />
    } @else if (actionOnlyLanding()) {
      <section
        class="oc-panel oc-stack landing-card"
        aria-labelledby="admin-action-only-heading"
        data-testid="admin-action-only-landing"
      >
        <div class="oc-row">
          <svg lucideShield [size]="28" aria-hidden="true"></svg>
          <h1 id="admin-action-only-heading">{{ 'admin.actionOnlyTitle' | t }}</h1>
        </div>

        <oc-notice tone="info">{{ 'admin.actionOnlyBody' | t }}</oc-notice>

        <div class="oc-stack grants-box">
          <h2>{{ 'admin.actionOnlyAssignedHeading' | t }}</h2>
          <ul class="grants-list" data-testid="admin-action-only-grants">
            @for (perm of assignedPermissions(); track perm) {
              <li class="grant-item oc-stack">
                <span class="oc-row">
                  <strong>{{ permNameKey(perm) | t }}</strong>
                  <code dir="ltr" class="oc-metadata">{{ perm }}</code>
                </span>
                <small class="oc-metadata">{{ permDescKey(perm) | t }}</small>
              </li>
            }
          </ul>
        </div>

        <div class="oc-row actions">
          <button
            ocButton
            variant="secondary"
            data-testid="admin-action-only-refresh"
            [loading]="refreshing()"
            (click)="resolve(true)"
          >
            <svg lucideRefreshCw [size]="16" aria-hidden="true"></svg>
            {{ 'admin.refreshPermissions' | t }}
          </button>
          @if (hasCoupleSpace()) {
            <a class="oc-btn secondary" routerLink="/app/home">
              {{ 'admin.goToWorkspace' | t }}
            </a>
          }
        </div>
      </section>
    } @else {
      <oc-state
        state="loading"
        [label]="'admin.checkingAccess' | t"
        data-testid="admin-entry-loading"
      />
    }
  `,
  styles: `
    .landing-card {
      max-inline-size: 42rem;
      margin-inline: auto;
      gap: var(--s4);
    }
    .grants-box {
      gap: var(--s2);
    }
    .grants-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: var(--s2);
    }
    .grant-item {
      padding: var(--s3);
      border: 1px solid var(--border);
      border-radius: var(--r12);
      gap: 0.25rem;
    }
    .actions {
      gap: var(--s2);
      flex-wrap: wrap;
    }
  `,
})
export class AdminEntryPage implements OnInit {
  private readonly permissions = inject(AdminPermissionsService);
  private readonly session = inject(SessionCoordinator);
  private readonly router = inject(Router);

  protected readonly failed = signal(false);
  protected readonly actionOnlyLanding = signal(false);
  protected readonly refreshing = signal(false);

  protected readonly assignedPermissions = this.permissions.permissions;
  protected readonly hasCoupleSpace = computed(() => {
    const kind = this.session.membership().kind;
    return kind === 'active' || kind === 'pending';
  });

  async ngOnInit(): Promise<void> {
    await this.resolve(false);
  }

  protected permNameKey(perm: AdminPermission): MessageKey {
    return `admin.perm_${perm.replaceAll('.', '_')}_name` as MessageKey;
  }

  protected permDescKey(perm: AdminPermission): MessageKey {
    return `admin.perm_${perm.replaceAll('.', '_')}_desc` as MessageKey;
  }

  protected async resolve(force: boolean): Promise<void> {
    this.failed.set(false);
    this.refreshing.set(force);
    try {
      const state = await this.permissions.discover({ force });
      if (state === 'error') {
        this.actionOnlyLanding.set(false);
        this.failed.set(true);
        return;
      }
      const landing = this.permissions.firstAuthorizedRoute();
      if (landing) {
        this.actionOnlyLanding.set(false);
        await this.router.navigateByUrl(landing, { replaceUrl: true });
        return;
      }
      if (this.permissions.isAdmin()) {
        this.actionOnlyLanding.set(true);
        return;
      }
      this.actionOnlyLanding.set(false);
      await this.router.navigate(['/admin/access-denied'], { replaceUrl: true });
    } finally {
      this.refreshing.set(false);
    }
  }
}
