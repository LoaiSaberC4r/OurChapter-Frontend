import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AdminPermissionsService } from '@core/auth/permissions';
import { TranslatePipe } from '@core/i18n/i18n';
import { StateView } from '@shared/ui/feedback';

@Component({
  selector: 'oc-admin-entry-page',
  imports: [TranslatePipe, StateView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (failed()) {
      <oc-state
        state="error"
        [label]="'admin.accessUnavailableBody' | t"
        [actionLabel]="'admin.retryPermissions' | t"
        (action)="resolve()"
        data-testid="admin-entry-error"
      />
    } @else {
      <oc-state
        state="loading"
        [label]="'admin.checkingAccess' | t"
        data-testid="admin-entry-loading"
      />
    }
  `,
})
export class AdminEntryPage implements OnInit {
  private readonly permissions = inject(AdminPermissionsService);
  private readonly router = inject(Router);
  protected readonly failed = signal(false);

  async ngOnInit(): Promise<void> {
    await this.resolve();
  }

  protected async resolve(): Promise<void> {
    this.failed.set(false);
    const state = await this.permissions.discover({ probeReadable: true });
    if (state === 'error') {
      this.failed.set(true);
      return;
    }
    const landing = this.permissions.firstAuthorizedRoute();
    if (landing) {
      await this.router.navigateByUrl(landing, { replaceUrl: true });
      return;
    }
    await this.router.navigate(['/admin/access-denied'], { replaceUrl: true });
  }
}
