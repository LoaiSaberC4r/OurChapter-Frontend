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

interface PendingPermissionSave {
  readonly targetId: string;
  readonly version: string;
  readonly permissions: readonly string[];
  readonly added: readonly string[];
  readonly removed: readonly string[];
  readonly sequence: number;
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
            [blocked]="saving()"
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
              [disabled]="saving()"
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
              [disabled]="saving()"
              [value]="targetInput()"
              (input)="onTargetInput($event)"
            />
            <small class="oc-metadata">{{ 'admin.permissionsTargetIdHint' | t }}</small>
          </div>
          <button
            ocButton
            data-testid="permissions-load-btn"
            [loading]="loadingTarget()"
            [blocked]="saving()"
            (click)="loadFromInput()"
          >
            {{ 'admin.permissionsLoadTarget' | t }}
          </button>
        </div>

        @if (hasTargetInputMismatch()) {
          <oc-notice tone="warning" data-testid="permissions-target-mismatch">
            {{ 'admin.permissionsTargetMismatch' | t }}
          </oc-notice>
        }
      </section>

      @if (loadingCatalog() || loadingTarget()) {
        <oc-state
          state="loading"
          [label]="(loadingTarget() ? 'admin.permissionsLoadingTarget' : 'common.loading') | t"
          data-testid="permissions-loading"
        />
      } @else if (loadError()) {
        <oc-state
          state="error"
          [label]="'admin.permissionsLoadError' | t"
          [actionLabel]="'common.retry' | t"
          (action)="loadTargetPermissions(loadedTargetId())"
        />
      } @else if (hasMatchedLoadedData() && serverSet(); as current) {
        <section class="oc-panel oc-stack" data-testid="permissions-editor">
          <div class="oc-row oc-between target-summary">
            <div class="oc-stack">
              <strong class="oc-row">
                <svg lucideShield [size]="18" aria-hidden="true"></svg>
                <bdi dir="ltr">{{ targetEmail() || loadedDataOwnerId() }}</bdi>
              </strong>
              <code dir="ltr" class="oc-metadata" data-testid="permissions-loaded-target-id">{{
                loadedDataOwnerId()
              }}</code>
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
              [blocked]="!canSubmitSave()"
              (click)="openSaveConfirm()"
            >
              {{ 'admin.permissionsSaveAction' | t }}
            </button>
            <button
              ocButton
              variant="secondary"
              data-testid="permissions-reset-btn"
              [blocked]="!hasPendingChanges() || saving() || loadingTarget()"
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
      (closed)="pendingSave.set(null)"
    >
      @if (pendingSave(); as snapshot) {
        <div class="oc-stack">
          <p>{{ 'admin.permissionsConfirmBody' | t }}</p>
          <p class="oc-metadata">
            <code dir="ltr">{{ snapshot.targetId }}</code>
          </p>
          @if (snapshot.added.length) {
            <p>
              <strong
                >{{
                  'admin.permissionsPendingAdded' | t: { count: snapshot.added.length }
                }}:</strong
              >
              <code dir="ltr">{{ snapshot.added.join(', ') }}</code>
            </p>
          }
          @if (snapshot.removed.length) {
            <p>
              <strong
                >{{
                  'admin.permissionsPendingRemoved' | t: { count: snapshot.removed.length }
                }}:</strong
              >
              <code dir="ltr">{{ snapshot.removed.join(', ') }}</code>
            </p>
          }
        </div>
      }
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
  protected readonly loadedDataOwnerId = signal('');
  protected readonly serverSet = signal<PermissionSetModel | null>(null);
  protected readonly draftPermissions = signal<readonly string[]>([]);
  protected readonly pendingSave = signal<PendingPermissionSave | null>(null);

  protected readonly loadingCatalog = signal(true);
  protected readonly loadingTarget = signal(false);
  protected readonly loadError = signal(false);
  protected readonly saving = signal(false);
  protected readonly feedbackMessage = signal('');
  protected readonly feedbackTone = signal<'success' | 'danger' | 'warning' | 'info'>('info');

  protected readonly hasMatchedLoadedData = computed(
    () =>
      !!this.loadedTargetId() &&
      this.loadedDataOwnerId() === this.loadedTargetId() &&
      this.serverSet() !== null &&
      !this.loadingTarget(),
  );

  protected readonly hasTargetInputMismatch = computed(() => {
    const owner = this.loadedDataOwnerId();
    const typed = this.targetInput().trim();
    return !!owner && !!typed && typed !== owner;
  });

  protected readonly isSelfTarget = computed(
    () => !!this.loadedDataOwnerId() && this.session.account()?.id === this.loadedDataOwnerId(),
  );

  protected readonly targetEmail = computed(() => {
    const id = this.loadedDataOwnerId();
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

  protected readonly canSubmitSave = computed(
    () =>
      this.hasMatchedLoadedData() &&
      !this.hasTargetInputMismatch() &&
      !this.isSelfTarget() &&
      this.hasPendingChanges() &&
      !this.saving() &&
      !this.loadingTarget(),
  );

  private loadSequence = 0;
  private targetLoadSub?: Subscription;
  private saveSub?: Subscription;
  private readonly subs = new Set<Subscription>();
  private readonly unregister: () => void;

  constructor() {
    this.unregister = this.lifecycle.register(() => {
      this.loadSequence++;
      this.cancelAllSubs();
      this.clearLoadedState();
      this.loadedTargetId.set('');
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

  protected onTargetInput(event: Event): void {
    if (this.saving()) return;
    const value = (event.target as HTMLInputElement).value;
    this.targetInput.set(value);
    if (value.trim() !== this.loadedDataOwnerId()) {
      this.pendingSave.set(null);
    }
  }

  protected onAccountPicked(event: Event): void {
    if (this.saving()) return;
    const id = (event.target as HTMLSelectElement).value.trim();
    this.targetInput.set(id);
    if (!id) {
      this.loadSequence++;
      this.targetLoadSub?.unsubscribe();
      this.targetLoadSub = undefined;
      this.loadedTargetId.set('');
      this.loadingTarget.set(false);
      this.clearLoadedState();
      return;
    }
    if (UUID_RE.test(id)) {
      this.loadTargetPermissions(id);
    }
  }

  protected loadFromInput(): void {
    if (this.saving()) return;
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
    if (!this.hasMatchedLoadedData() || this.saving() || this.loadingTarget()) return false;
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
    if (!this.hasMatchedLoadedData() || this.saving() || this.loadingTarget()) return;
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
    if (!this.canSubmitSave()) return;
    const targetId = this.loadedDataOwnerId();
    const server = this.serverSet();
    if (!targetId || !server || targetId !== this.loadedTargetId()) return;

    // Preserve immutable permissions unconditionally even if disabled checkboxes cannot be toggled.
    const immutableExisting = server.permissions.filter(
      (p) => p === 'permissions.manage' || !this.permissions.hasPermission(p),
    );
    const mutableSelected = this.draftPermissions().filter(
      (p) => p !== 'permissions.manage' && this.permissions.hasPermission(p),
    );
    const payloadPermissions = [...new Set([...immutableExisting, ...mutableSelected])].sort();

    this.pendingSave.set({
      targetId,
      version: server.version,
      permissions: payloadPermissions,
      added: [...this.pendingAdded()],
      removed: [...this.pendingRemoved()],
      sequence: this.loadSequence,
    });
    this.confirmModal().open();
  }

  protected confirmSave(): void {
    const snapshot = this.pendingSave();
    this.pendingSave.set(null);
    if (!snapshot || this.saving() || this.loadingTarget()) return;

    // Guard against stale confirmation dialogs or target drift.
    if (
      snapshot.sequence !== this.loadSequence ||
      snapshot.targetId !== this.loadedTargetId() ||
      snapshot.targetId !== this.loadedDataOwnerId() ||
      snapshot.version !== this.serverSet()?.version ||
      this.hasTargetInputMismatch() ||
      this.session.account()?.id === snapshot.targetId
    ) {
      return;
    }

    const requestSequence = snapshot.sequence;
    this.saving.set(true);
    this.feedbackMessage.set('');
    this.saveSub?.unsubscribe();
    this.saveSub = this.admin
      .assignAccountPermissions(snapshot.targetId, {
        permissions: [...snapshot.permissions],
        version: snapshot.version,
      })
      .subscribe({
        next: (updated) => {
          this.saving.set(false);
          if (
            requestSequence !== this.loadSequence ||
            this.loadedTargetId() !== snapshot.targetId
          ) {
            return;
          }
          this.serverSet.set(updated);
          this.loadedDataOwnerId.set(snapshot.targetId);
          this.draftPermissions.set([...updated.permissions]);
          this.feedbackTone.set('success');
          this.feedbackMessage.set(this.i18n.t('admin.permissionsSavedBanner'));
        },
        error: (err: unknown) => {
          this.saving.set(false);
          if (
            requestSequence !== this.loadSequence ||
            this.loadedTargetId() !== snapshot.targetId
          ) {
            return;
          }
          const mapped = mapApiError(err);
          if (mapped.status === 409) {
            // Discard obsolete version and reload the authoritative server state.
            this.loadTargetPermissions(snapshot.targetId, {
              preserveBanner: {
                tone: 'warning',
                message: this.i18n.t('admin.permissionsConflictBanner'),
              },
            });
            return;
          }
          this.feedbackTone.set('danger');
          this.feedbackMessage.set(mapped.title || this.i18n.t(fallbackErrorKey(mapped)));
        },
      });
  }

  protected loadTargetPermissions(
    targetId: string,
    options: {
      preserveBanner?: { tone: 'success' | 'danger' | 'warning' | 'info'; message: string };
    } = {},
  ): void {
    const normalizedId = targetId.trim();
    if (!normalizedId || this.saving()) return;

    // Supersede and cancel any previous account permission load immediately.
    const seq = ++this.loadSequence;
    this.targetLoadSub?.unsubscribe();
    this.targetLoadSub = undefined;
    this.pendingSave.set(null);

    this.clearLoadedState();
    this.loadedTargetId.set(normalizedId);
    this.loadingTarget.set(true);
    if (options.preserveBanner) {
      this.feedbackTone.set(options.preserveBanner.tone);
      this.feedbackMessage.set(options.preserveBanner.message);
    } else {
      this.feedbackMessage.set('');
    }

    this.targetLoadSub = this.admin.getAccountPermissions(normalizedId).subscribe({
      next: (set) => {
        if (seq !== this.loadSequence || this.loadedTargetId() !== normalizedId) {
          return;
        }
        this.serverSet.set(set);
        this.loadedDataOwnerId.set(normalizedId);
        this.draftPermissions.set([...set.permissions]);
        this.loadingTarget.set(false);
      },
      error: (err: unknown) => {
        if (seq !== this.loadSequence || this.loadedTargetId() !== normalizedId) {
          return;
        }
        this.clearLoadedState();
        this.loadingTarget.set(false);
        this.loadError.set(true);
        const mapped = mapApiError(err);
        this.feedbackTone.set('danger');
        this.feedbackMessage.set(mapped.title || this.i18n.t(fallbackErrorKey(mapped)));
      },
    });
  }

  private clearLoadedState(): void {
    this.serverSet.set(null);
    this.loadedDataOwnerId.set('');
    this.draftPermissions.set([]);
    this.pendingSave.set(null);
    this.loadError.set(false);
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

  private cancelAllSubs(): void {
    this.targetLoadSub?.unsubscribe();
    this.targetLoadSub = undefined;
    this.saveSub?.unsubscribe();
    this.saveSub = undefined;
    for (const sub of this.subs) sub.unsubscribe();
    this.subs.clear();
  }

  ngOnDestroy(): void {
    this.loadSequence++;
    this.unregister();
    this.cancelAllSubs();
  }
}
