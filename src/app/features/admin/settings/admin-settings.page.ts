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
import { LucideRefreshCw, LucideSettings } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { fallbackErrorKey, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe, type MessageKey } from '@core/i18n/i18n';
import {
  AdminDomain,
  adminNumeric,
  parseFeatureSetting,
  serializeFeatureSetting,
  SUPPORTED_SETTING_KEYS,
  type CatalogViewModel,
  type SupportedSettingKey,
} from '@domains/admin/index';
import { Button } from '@shared/ui/buttons';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';

interface SettingCardRow {
  readonly key: SupportedSettingKey;
  readonly record: CatalogViewModel | null;
  readonly enabled: boolean;
  readonly published: boolean;
  readonly version: number;
  readonly extra: Readonly<Record<string, unknown>>;
}

interface PendingSettingChange {
  readonly row: SettingCardRow;
  readonly nextEnabled: boolean;
  readonly nextPublished: boolean;
}

const DEFAULT_NAMES: Readonly<Record<SupportedSettingKey, { en: string; ar: string }>> = {
  generation: { en: 'Book Generation', ar: 'إنشاء الكتب' },
  import: { en: 'Data Import', ar: 'استيراد البيانات' },
  bulk: { en: 'Bulk Operations', ar: 'العمليات المجمعة' },
};

@Component({
  selector: 'oc-admin-settings-page',
  imports: [TranslatePipe, LucideRefreshCw, LucideSettings, Button, NoticeView, StateView, Modal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="oc-stack admin-page" data-testid="admin-settings-page">
      <header class="oc-row oc-between">
        <div class="oc-stack heading-group">
          <h1>{{ 'admin-operations.settingsTitle' | t }}</h1>
          <p class="lead">{{ 'admin-operations.settingsSubtitle' | t }}</p>
        </div>
        <button
          ocButton
          variant="secondary"
          data-testid="settings-refresh"
          [loading]="loading()"
          (click)="load()"
        >
          <svg lucideRefreshCw [size]="16" aria-hidden="true"></svg>
          {{ (loading() ? 'admin.refreshing' : 'admin.refresh') | t }}
        </button>
      </header>

      <oc-notice tone="info">{{ 'admin-operations.settingsInfraNotice' | t }}</oc-notice>

      @if (feedbackMessage()) {
        <oc-notice
          [tone]="feedbackTone()"
          [dismissLabel]="'common.close' | t"
          (dismiss)="feedbackMessage.set('')"
          data-testid="settings-feedback"
        >
          {{ feedbackMessage() }}
        </oc-notice>
      }

      @if (loading()) {
        <oc-state state="loading" [label]="'common.loading' | t" />
      } @else if (loadError()) {
        <oc-state
          state="error"
          [label]="'admin-operations.settingsLoadError' | t"
          [actionLabel]="'common.retry' | t"
          (action)="load()"
        />
      } @else {
        <div class="settings-grid" data-testid="admin-settings-grid">
          @for (row of rows(); track row.key) {
            <article
              class="oc-panel oc-stack setting-card"
              [attr.data-testid]="'setting-card-' + row.key"
            >
              <div class="oc-row oc-between">
                <div class="oc-stack">
                  <h2 class="oc-row">
                    <svg lucideSettings [size]="18" aria-hidden="true"></svg>
                    {{ settingNameKey(row.key) | t }}
                  </h2>
                  <code dir="ltr" class="oc-metadata">{{ row.key }}</code>
                </div>
                @if (row.record) {
                  <span class="pill">
                    {{ 'admin.versionBadge' | t: { version: row.version } }}
                  </span>
                }
              </div>

              <p class="oc-metadata">{{ settingDescKey(row.key) | t }}</p>

              <div class="oc-row badges">
                <span
                  class="pill"
                  [class.ok]="row.enabled"
                  [class.danger]="!row.enabled"
                  [attr.data-testid]="'setting-enabled-' + row.key"
                >
                  {{
                    (row.enabled
                      ? 'admin-operations.settingsEnabled'
                      : 'admin-operations.settingsDisabled'
                    ) | t
                  }}
                </span>
                @if (row.record) {
                  <span class="pill" [class.ok]="row.published">
                    {{
                      (row.published
                        ? 'admin-operations.settingsPublished'
                        : 'admin-operations.settingsUnpublished'
                      ) | t
                    }}
                  </span>
                }
              </div>

              <div class="oc-row actions">
                @if (row.record) {
                  <button
                    ocButton
                    [variant]="row.enabled ? 'danger' : 'primary'"
                    [attr.data-testid]="'setting-toggle-' + row.key"
                    [loading]="busyKey() === row.key"
                    [blocked]="!!busyKey()"
                    (click)="promptChange(row, !row.enabled, row.published)"
                  >
                    {{
                      (row.enabled
                        ? 'admin-operations.settingsToggleDisable'
                        : 'admin-operations.settingsToggleEnable'
                      ) | t
                    }}
                  </button>
                  <button
                    ocButton
                    variant="secondary"
                    [attr.data-testid]="'setting-publish-' + row.key"
                    [blocked]="!!busyKey()"
                    (click)="promptChange(row, row.enabled, !row.published)"
                  >
                    {{
                      (row.published
                        ? 'admin-operations.settingsUnpublish'
                        : 'admin-operations.settingsPublish'
                      ) | t
                    }}
                  </button>
                } @else {
                  <button
                    ocButton
                    [attr.data-testid]="'setting-init-' + row.key"
                    [loading]="busyKey() === row.key"
                    [blocked]="!!busyKey()"
                    (click)="promptChange(row, true, true)"
                  >
                    {{ 'admin-operations.settingsInitialize' | t }}
                  </button>
                }
              </div>
            </article>
          }
        </div>
      }
    </div>

    <oc-modal
      #confirmModal
      [heading]="'admin-operations.settingsConfirmTitle' | t"
      [closeLabel]="'common.close' | t"
      [cancelLabel]="'common.cancel' | t"
      [confirmLabel]="'admin-catalog.saveAction' | t"
      [danger]="pendingChange() ? !pendingChange()!.nextEnabled : false"
      (confirmed)="confirmChange()"
      (closed)="pendingChange.set(null)"
    >
      @if (pendingChange(); as change) {
        <p data-testid="setting-confirm-body">
          {{
            'admin-operations.settingsConfirmBody'
              | t
                : {
                    name: settingName(change.row.key),
                    state: stateSummary(change.nextEnabled, change.nextPublished),
                  }
          }}
        </p>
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
    .settings-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));
      gap: var(--s4);
    }
    .setting-card {
      gap: var(--s3);
    }
    .badges,
    .actions {
      gap: var(--s2);
      flex-wrap: wrap;
    }
    .pill {
      padding: 0.15rem 0.65rem;
      border-radius: 2rem;
      border: 1px solid var(--border);
      font-size: 0.8rem;
      font-weight: 600;
    }
    .pill.ok {
      color: var(--success);
      border-color: var(--success);
    }
    .pill.danger {
      color: var(--danger);
      border-color: var(--danger);
    }
  `,
})
export class AdminSettingsPage implements OnInit, OnDestroy {
  private readonly admin = inject(AdminDomain);
  private readonly lifecycle = inject(Lifecycle);
  private readonly i18n = inject(I18n);

  private readonly confirmModal = viewChild.required<Modal>('confirmModal');

  protected readonly rawSettings = signal<readonly CatalogViewModel[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly busyKey = signal('');
  protected readonly feedbackMessage = signal('');
  protected readonly feedbackTone = signal<'success' | 'danger' | 'warning' | 'info'>('info');
  protected readonly pendingChange = signal<PendingSettingChange | null>(null);

  protected readonly rows = computed<readonly SettingCardRow[]>(() => {
    const byKey = new Map<SupportedSettingKey, CatalogViewModel>();
    for (const item of this.rawSettings()) {
      const parsed = parseFeatureSetting(item.definition);
      if (parsed && !byKey.has(parsed.key)) {
        byKey.set(parsed.key, item);
      }
    }
    return SUPPORTED_SETTING_KEYS.map((key) => {
      const record = byKey.get(key) ?? null;
      const parsed = record ? parseFeatureSetting(record.definition) : null;
      return {
        key,
        record,
        enabled: parsed?.enabled ?? true,
        published: record?.published ?? true,
        version: record ? adminNumeric(record.version) : 0,
        extra: parsed?.extra ?? {},
      };
    });
  });

  private activeSub?: Subscription;
  private mutationSub?: Subscription;
  private readonly unregister: () => void;

  constructor() {
    this.unregister = this.lifecycle.register(() => {
      this.cancel();
      this.rawSettings.set([]);
    });
  }

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.activeSub?.unsubscribe();
    this.loading.set(true);
    this.loadError.set(false);
    this.activeSub = this.admin.listSettings().subscribe({
      next: (items) => {
        this.rawSettings.set(items);
        this.loading.set(false);
      },
      error: () => {
        this.rawSettings.set([]);
        this.loadError.set(true);
        this.loading.set(false);
      },
    });
  }

  protected settingNameKey(key: SupportedSettingKey): MessageKey {
    return `admin-operations.setting_${key}_name` as MessageKey;
  }

  protected settingDescKey(key: SupportedSettingKey): MessageKey {
    return `admin-operations.setting_${key}_desc` as MessageKey;
  }

  protected settingName(key: SupportedSettingKey): string {
    return this.i18n.t(this.settingNameKey(key));
  }

  protected stateSummary(enabled: boolean, published: boolean): string {
    const enLabel = this.i18n.t(
      enabled ? 'admin-operations.settingsEnabled' : 'admin-operations.settingsDisabled',
    );
    const pubLabel = this.i18n.t(
      published ? 'admin-operations.settingsPublished' : 'admin-operations.settingsUnpublished',
    );
    return `${enLabel} (${pubLabel})`;
  }

  protected promptChange(row: SettingCardRow, nextEnabled: boolean, nextPublished: boolean): void {
    if (this.busyKey()) return;
    this.pendingChange.set({ row, nextEnabled, nextPublished });
    this.confirmModal().open();
  }

  protected confirmChange(): void {
    const change = this.pendingChange();
    if (!change || this.busyKey()) return;
    const { row, nextEnabled, nextPublished } = change;
    const definition = serializeFeatureSetting({
      key: row.key,
      enabled: nextEnabled,
      extra: row.extra,
    });
    const defaults = DEFAULT_NAMES[row.key];
    const body = {
      kind: 'setting',
      english: row.record?.english || defaults.en,
      arabic: row.record?.arabic || defaults.ar,
      definition,
      published: nextPublished,
      version: row.version,
      rightsConfirmed: false,
    };
    this.busyKey.set(row.key);
    this.feedbackMessage.set('');
    this.mutationSub?.unsubscribe();
    const request$ = row.record
      ? this.admin.updateSetting(row.record.id, body)
      : this.admin.createSetting(body);
    this.mutationSub = request$.subscribe({
      next: () => {
        this.busyKey.set('');
        this.feedbackTone.set('success');
        this.feedbackMessage.set(this.i18n.t('admin-operations.settingsSavedBanner'));
        this.load();
      },
      error: (err: unknown) => {
        this.busyKey.set('');
        const mapped = mapApiError(err);
        if (mapped.status === 409) {
          this.feedbackTone.set('warning');
          this.feedbackMessage.set(this.i18n.t('admin-operations.settingsConflictBanner'));
          this.load();
          return;
        }
        this.feedbackTone.set('danger');
        this.feedbackMessage.set(mapped.title || this.i18n.t(fallbackErrorKey(mapped)));
      },
    });
  }

  private cancel(): void {
    this.activeSub?.unsubscribe();
    this.mutationSub?.unsubscribe();
    this.activeSub = undefined;
    this.mutationSub = undefined;
  }

  ngOnDestroy(): void {
    this.unregister();
    this.cancel();
  }
}
