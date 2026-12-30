import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnDestroy,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { LucideRefreshCw, LucideShield } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import {
  ALL_ADMIN_PERMISSIONS,
  AdminPermissionsService,
  type AdminPermission,
} from '@core/auth/permissions';
import { SessionCoordinator } from '@core/auth/session';
import { fallbackErrorKey, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe, type MessageKey } from '@core/i18n/i18n';
import {
  AdminDomain,
  UUID_RE,
  type AccountInfoModel,
  type PermissionSetModel,
} from '@domains/admin/index';
import { Button } from '@shared/ui/buttons';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';

interface PermissionGroupDef {
  readonly id: string;
  readonly label: MessageKey;
  readonly permissions: readonly AdminPermission[];
}

const PERMISSION_GROUPS: readonly PermissionGroupDef[] = [
  {
    id: 'overview',
    label: 'admin.permissionsGroupOverview',
    permissions: ['platform.read'],
  },
  {
    id: 'users',
    label: 'admin.permissionsGroupUsers',
    permissions: ['accounts.manage', 'permissions.manage', 'couples.read'],
  },
  {
    id: 'content',
    label: 'admin.permissionsGroupContent',
    permissions: ['catalog.manage', 'settings.manage'],
  },
  {
    id: 'operations',
    label: 'admin.permissionsGroupOperations',
    permissions: ['jobs.manage', 'jobs.retry', 'storage.manage', 'backup.manage', 'search.manage'],
  },
  {
    id: 'governance',
    label: 'admin.permissionsGroupGovernance',
    permissions: ['security.read', 'support.manage', 'audit.read'],
  },
];

@Component({
  selector: 'oc-admin-permissions-page',
  imports: [TranslatePipe, LucideRefreshCw, LucideShield, Button, NoticeView, StateView, Modal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="oc-stack admin-page" data-testid="admin-permissions-page">
      <header class="oc-row oc-between">
        <div class="oc-stack heading-group">
          <h1>{{ 'admin.permissionsTitle' | t }}</h1>
          <p class="lead">{{ 'admin.permissionsSubtitle' | t }}</p>
        </div>
        @if (loadedTargetId()) {
          <button
            ocButton
            variant="secondary"
            data-testid="permissions-refresh"
            [loading]="loadingTarget()"
            (click)="loadTargetPermissions(loadedTargetId())"
          >
            <svg lucideRefreshCw [size]="16" aria-hidden="true"></svg>
            {{ (loadingTarget() ? 'admin.refreshing' : 'admin.refresh') | t }}
          </button>
        }
      </header>

      <oc-notice tone="info">{{ 'admin.permissionsRulesNotice' | t }}</oc-notice>

      @if (feedbackMessage()) {
        <oc-notice
          [tone]="feedbackTone()"
          [dismissLabel]="'common.close' | t"
          (dismiss)="feedbackMessage.set('')"
          data-testid="permissions-feedback"
        >
          {{ feedbackMessage() }}
        </oc-notice>
      }

      <section class="oc-panel oc-stack target-picker">
        @if (loadedAccounts().length) {
          <div class="oc-stack field-group">
            <label class="oc-label" for="perm-account-select">
              {{ 'admin.permissionsSelectAccount' | t }}
            </label>
            <select
              id="perm-account-select"
              class="oc-input"
              data-testid="permissions-account-select"
              [value]="targetInput()"
              (change)="onAccountPicked($event)"
            >
              <option value="">{{ 'admin.permissionsSelectAccountPlaceholder' | t }}</option>
              @for (acc of loadedAccounts(); track acc.id) {
                <option [value]="acc.id">
                  {{ acc.email || acc.id }}
                </option>
              }
            </select>
          </div>
        }

        <div class="oc-row lookup-row">
          <div class="oc-stack field-group lookup-input">
            <label class="oc-label" for="perm-target-id">
              {{ 'admin.permissionsTargetIdLabel' | t }}
            </label>
            <input
              id="perm-target-id"
              type="text"
              dir="ltr"
              class="oc-input"
              data-testid="permissions-target-input"
              [value]="targetInput()"
              (input)="targetInput.set(inputValue($event))"
            />
            <small class="oc-metadata">{{ 'admin.permissionsTargetIdHint' | t }}</small>
          </div>
          <button
            ocButton
            data-testid="permissions-load-btn"
            [loading]="loadingTarget()"
            (click)="loadFromInput()"
          >
            {{ 'admin.permissionsLoadTarget' | t }}
          </button>
        </div>
      </section>

      @if (loadingCatalog() || loadingTarget()) {
        <oc-state state="loading" [label]="'common.loading' | t" />
      } @else if (loadError()) {
        <oc-state
          state="error"
          [label]="'admin.permissionsLoadError' | t"
          [actionLabel]="'common.retry' | t"
          (action)="loadTargetPermissions(loadedTargetId())"
        />
      } @else if (serverSet(); as current) {
        <section class="oc-panel oc-stack" data-testid="permissions-editor">
          <div class="oc-row oc-between target-summary">
            <div class="oc-stack">
              <strong class="oc-row">
                <svg lucideShield [size]="18" aria-hidden="true"></svg>
                <bdi dir="ltr">{{ targetEmail() || loadedTargetId() }}</bdi>
              </strong>
              <code dir="ltr" class="oc-metadata">{{ loadedTargetId() }}</code>
            </div>
            <div class="oc-row">
              <span class="pill" data-testid="permissions-assigned-count">
                {{ 'admin.permissionsAssignedCount' | t: { count: selectedPermissions().length } }}
              </span>
              <span class="pill" data-testid="permissions-version">
                {{ 'admin.versionBadge' | t: { version: current.version } }}
              </span>
            </div>
          </div>

          @if (isSelfTarget()) {
            <oc-notice tone="warning" data-testid="permissions-self-warning">
              {{ 'admin.permissionsSelfNotice' | t }}
            </oc-notice>
          }

          <div class="groups-grid">
            @for (group of groupedSupportedPermissions(); track group.id) {
              <fieldset class="perm-group oc-stack">
                <legend class="group-legend">{{ group.label | t }}</legend>
                @for (perm of group.permissions; track perm) {
                  <label
                    class="perm-row"
                    [class.locked]="!canTogglePermission(perm)"
                    [attr.data-testid]="'perm-row-' + perm"
                  >
                    <input
                      type="checkbox"
                      [checked]="isSelected(perm)"
                      [disabled]="!canTogglePermission(perm)"
                      [attr.data-testid]="'perm-check-' + perm"
                      (change)="togglePermission(perm)"
                    />
                    <span class="perm-copy oc-stack">
                      <span class="oc-row">
                        <strong>{{ permNameKey(perm) | t }}</strong>
                        <code dir="ltr" class="perm-code">{{ perm }}</code>
                      </span>
                      <small class="oc-metadata">{{ permDescKey(perm) | t }}</small>
                    </span>
                  </label>
                }
              </fieldset>
            }
          </div>

          <section class="pending-box oc-stack" data-testid="permissions-pending-summary">
            <h2>{{ 'admin.permissionsPendingChanges' | t }}</h2>
            @if (!hasPendingChanges()) {
              <p class="oc-metadata">{{ 'admin.permissionsNoChanges' | t }}</p>
            } @else {
              <div class="pending-cols">
                @if (pendingAdded().length) {
                  <div class="oc-stack">
                    <strong class="added-label">
                      {{ 'admin.permissionsPendingAdded' | t: { count: pendingAdded().length } }}
                    </strong>
                    <ul class="pending-list">
                      @for (p of pendingAdded(); track p) {
                        <li>
                          <code dir="ltr">{{ p }}</code>
                        </li>
                      }
                    </ul>
                  </div>
                }
                @if (pendingRemoved().length) {
                  <div class="oc-stack">
                    <strong class="removed-label">
                      {{
                        'admin.permissionsPendingRemoved' | t: { count: pendingRemoved().length }
                      }}
                    </strong>
                    <ul class="pending-list">
                      @for (p of pendingRemoved(); track p) {
                        <li>
                          <code dir="ltr">{{ p }}</code>
                        </li>
                      }
                    </ul>
                  </div>
                }
              </div>
            }
          </section>

          <div class="oc-row actions">
            <button
              ocButton
              data-testid="permissions-save-btn"
              [loading]="saving()"
              [blocked]="isSelfTarget() || !hasPendingChanges() || saving()"
              (click)="openSaveConfirm()"
            >
              {{ 'admin.permissionsSaveAction' | t }}
            </button>
            <button
              ocButton
              variant="secondary"
              data-testid="permissions-reset-btn"
              [blocked]="!hasPendingChanges() || saving()"
              (click)="resetDraft()"
            >
              {{ 'admin.permissionsResetAction' | t }}
            </button>
          </div>
        </section>
      }
    </div>

    <oc-modal
      #confirmModal
      [heading]="'admin.permissionsConfirmTitle' | t"
      [closeLabel]="'common.close' | t"
      [cancelLabel]="'common.cancel' | t"
      [confirmLabel]="'admin.permissionsSaveAction' | t"
      (confirmed)="confirmSave()"
    >
      <div class="oc-stack">
        <p>{{ 'admin.permissionsConfirmBody' | t }}</p>
        @if (pendingAdded().length) {
          <p>
            <strong
              >{{ 'admin.permissionsPendingAdded' | t: { count: pendingAdded().length } }}:</strong
            >
            <code dir="ltr">{{ pendingAdded().join(', ') }}</code>
          </p>
        }
        @if (pendingRemoved().length) {
          <p>
            <strong
              >{{
                'admin.permissionsPendingRemoved' | t: { count: pendingRemoved().length }
              }}:</strong
            >
            <code dir="ltr">{{ pendingRemoved().join(', ') }}</code>
          </p>
        }
      </div>
    </oc-modal>
  `,
  styles: `
    .admin-page {
      gap: var(--s4);
    }
    .heading-group {
      gap: var(--s1);
    }
    .lead {
      color: var(--muted);
      margin: 0;
    }
    .target-picker {
      gap: var(--s3);
    }
    .field-group {
      gap: var(--s1);
    }
    .lookup-row {
      align-items: flex-end;
      gap: var(--s3);
      flex-wrap: wrap;
    }
    .lookup-input {
      flex: 1 1 20rem;
    }
    .target-summary {
      padding-block-end: var(--s3);
      border-block-end: 1px solid var(--border);
    }
    .pill {
      padding: 0.2rem 0.65rem;
      border-radius: 2rem;
      border: 1px solid var(--border);
      font-size: 0.8125rem;
      font-weight: 600;
    }
    .groups-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr));
      gap: var(--s4);
    }
    .perm-group {
      border: 1px solid var(--border);
      border-radius: var(--r12);
      padding: var(--s3);
      margin: 0;
      gap: var(--s2);
    }
    .group-legend {
      font-weight: 700;
      padding-inline: var(--s2);
    }
    .perm-row {
      display: flex;
      align-items: flex-start;
      gap: var(--s2);
      padding: var(--s2);
      border-radius: var(--r8);
      cursor: pointer;
    }
    .perm-row.locked {
      opacity: 0.72;
      cursor: not-allowed;
    }
    .perm-copy {
      gap: 0.15rem;
    }
    .perm-code {
      font-size: 0.78rem;
      color: var(--muted);
    }
    .pending-box {
      padding: var(--s3);
      border-radius: var(--r12);
      background: var(--surface-alt);
      gap: var(--s2);
    }
    .pending-cols {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
      gap: var(--s3);
    }
    .added-label {
      color: var(--success);
    }
    .removed-label {
      color: var(--danger);
    }
    .pending-list {
      margin: 0;
      padding-inline-start: var(--s4);
    }
    .actions {
      gap: var(--s2);
    }
  `,
})
export class AdminPermissionsPage implements OnInit, OnDestroy {
  private readonly admin = inject(AdminDomain);
  private readonly session = inject(SessionCoordinator);
  private readonly permissions = inject(AdminPermissionsService);
  private readonly lifecycle = inject(Lifecycle);
  private readonly route = inject(ActivatedRoute);
  private readonly i18n = inject(I18n);

  private readonly confirmModal = viewChild.required<Modal>('confirmModal');

  protected readonly supportedPermissions = signal<readonly string[]>([]);
  protected readonly loadedAccounts = signal<readonly AccountInfoModel[]>([]);
  protected readonly targetInput = signal('');
  protected readonly loadedTargetId = signal('');
  protected readonly serverSet = signal<PermissionSetModel | null>(null);
  protected readonly draftPermissions = signal<readonly string[]>([]);

  protected readonly loadingCatalog = signal(true);
  protected readonly loadingTarget = signal(false);
  protected readonly loadError = signal(false);
  protected readonly saving = signal(false);
  protected readonly feedbackMessage = signal('');
  protected readonly feedbackTone = signal<'success' | 'danger' | 'warning' | 'info'>('info');

  protected readonly isSelfTarget = computed(
    () => !!this.loadedTargetId() && this.session.account()?.id === this.loadedTargetId(),
  );

  protected readonly targetEmail = computed(() => {
    const id = this.loadedTargetId();
    if (!id) return '';
    return this.loadedAccounts().find((a) => a.id === id)?.email ?? '';
  });

  protected readonly groupedSupportedPermissions = computed(() => {
    const supported = new Set(
      this.supportedPermissions().length ? this.supportedPermissions() : ALL_ADMIN_PERMISSIONS,
    );
    return PERMISSION_GROUPS.map((group) => ({
      ...group,
      permissions: group.permissions.filter((p) => supported.has(p)),
    })).filter((g) => g.permissions.length > 0);
  });

  protected readonly selectedPermissions = computed(() => this.draftPermissions());

  protected readonly pendingAdded = computed(() => {
    const server = new Set(this.serverSet()?.permissions ?? []);
    return this.draftPermissions().filter((p) => !server.has(p));
  });

  protected readonly pendingRemoved = computed(() => {
    const draft = new Set(this.draftPermissions());
    return (this.serverSet()?.permissions ?? []).filter((p) => !draft.has(p));
  });

  protected readonly hasPendingChanges = computed(
    () => this.pendingAdded().length > 0 || this.pendingRemoved().length > 0,
  );

  private readonly subs = new Set<Subscription>();
  private readonly unregister: () => void;

  constructor() {
    this.unregister = this.lifecycle.register(() => {
      this.cancelSubs();
      this.serverSet.set(null);
      this.draftPermissions.set([]);
      this.loadedAccounts.set([]);
    });
  }

  ngOnInit(): void {
    this.loadCatalogAndAccounts();
    const initialAccount = this.route.snapshot.queryParamMap.get('account')?.trim() ?? '';
    if (initialAccount && UUID_RE.test(initialAccount)) {
      this.targetInput.set(initialAccount);
      this.loadTargetPermissions(initialAccount);
    }
  }

  protected inputValue(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected onAccountPicked(event: Event): void {
    const id = (event.target as HTMLSelectElement).value.trim();
    this.targetInput.set(id);
    if (id && UUID_RE.test(id)) {
      this.loadTargetPermissions(id);
    }
  }

  protected loadFromInput(): void {
    const id = this.targetInput().trim();
    if (!UUID_RE.test(id)) {
      this.feedbackTone.set('warning');
      this.feedbackMessage.set(this.i18n.t('admin.permissionsInvalidUuid'));
      return;
    }
    this.feedbackMessage.set('');
    this.loadTargetPermissions(id);
  }

  protected canTogglePermission(perm: AdminPermission): boolean {
    if (this.isSelfTarget()) return false;
    if (perm === 'permissions.manage') return false;
    return this.permissions.hasPermission(perm);
  }

  protected isSelected(perm: string): boolean {
    return this.draftPermissions().includes(perm);
  }

  protected togglePermission(perm: AdminPermission): void {
    if (!this.canTogglePermission(perm)) return;
    this.draftPermissions.update((current) =>
      current.includes(perm) ? current.filter((p) => p !== perm) : [...current, perm].sort(),
    );
  }

  protected resetDraft(): void {
    const current = this.serverSet();
    if (!current) return;
    this.draftPermissions.set([...current.permissions]);
  }

  protected permNameKey(perm: AdminPermission): MessageKey {
    return `admin.perm_${perm.replaceAll('.', '_')}_name` as MessageKey;
  }

  protected permDescKey(perm: AdminPermission): MessageKey {
    return `admin.perm_${perm.replaceAll('.', '_')}_desc` as MessageKey;
  }

  protected openSaveConfirm(): void {
    if (this.isSelfTarget() || !this.hasPendingChanges() || this.saving()) return;
    this.confirmModal().open();
  }

  protected confirmSave(): void {
    const targetId = this.loadedTargetId();
    const server = this.serverSet();
    if (!targetId || !server || this.isSelfTarget() || this.saving()) return;

    // Preserve immutable permissions unconditionally even if disabled checkboxes cannot be toggled.
    const immutableExisting = server.permissions.filter(
      (p) => p === 'permissions.manage' || !this.permissions.hasPermission(p),
    );
    const mutableSelected = this.draftPermissions().filter(
      (p) => p !== 'permissions.manage' && this.permissions.hasPermission(p),
    );
    const payloadPermissions = [...new Set([...immutableExisting, ...mutableSelected])].sort();

    this.saving.set(true);
    this.feedbackMessage.set('');
    const sub = this.admin
      .assignAccountPermissions(targetId, {
        permissions: payloadPermissions,
        version: server.version,
      })
      .subscribe({
        next: (updated) => {
          this.saving.set(false);
          this.serverSet.set(updated);
          this.draftPermissions.set([...updated.permissions]);
          this.feedbackTone.set('success');
          this.feedbackMessage.set(this.i18n.t('admin.permissionsSavedBanner'));
        },
        error: (err: unknown) => {
          this.saving.set(false);
          const mapped = mapApiError(err);
          if (mapped.status === 409) {
            this.feedbackTone.set('warning');
            this.feedbackMessage.set(this.i18n.t('admin.permissionsConflictBanner'));
            this.loadTargetPermissions(targetId);
            return;
          }
          this.feedbackTone.set('danger');
          this.feedbackMessage.set(mapped.title || this.i18n.t(fallbackErrorKey(mapped)));
        },
      });
    this.track(sub);
  }

  protected loadTargetPermissions(targetId: string): void {
    if (!targetId) return;
    this.loadedTargetId.set(targetId);
    this.loadingTarget.set(true);
    this.loadError.set(false);
    const sub = this.admin.getAccountPermissions(targetId).subscribe({
      next: (set) => {
        this.serverSet.set(set);
        this.draftPermissions.set([...set.permissions]);
        this.loadingTarget.set(false);
      },
      error: (err: unknown) => {
        this.serverSet.set(null);
        this.draftPermissions.set([]);
        this.loadingTarget.set(false);
        this.loadError.set(true);
        const mapped = mapApiError(err);
        this.feedbackTone.set('danger');
        this.feedbackMessage.set(mapped.title || this.i18n.t(fallbackErrorKey(mapped)));
      },
    });
    this.track(sub);
  }

  private loadCatalogAndAccounts(): void {
    this.loadingCatalog.set(true);
    const sub = this.admin.listSupportedPermissions().subscribe({
      next: (list) => {
        this.supportedPermissions.set(list);
        this.loadingCatalog.set(false);
      },
      error: () => {
        this.supportedPermissions.set([...ALL_ADMIN_PERMISSIONS]);
        this.loadingCatalog.set(false);
      },
    });
    this.track(sub);

    if (this.permissions.hasPermission('accounts.manage')) {
      const accSub = this.admin.listAccounts(0).subscribe({
        next: (rows) => this.loadedAccounts.set(rows),
        error: () => {
          /* account selector remains optional */
        },
      });
      this.track(accSub);
    }
  }

  private track(sub: Subscription): void {
    this.subs.add(sub);
    sub.add(() => this.subs.delete(sub));
  }

  private cancelSubs(): void {
    for (const sub of this.subs) sub.unsubscribe();
    this.subs.clear();
  }

  ngOnDestroy(): void {
    this.unregister();
    this.cancelSubs();
  }
}
