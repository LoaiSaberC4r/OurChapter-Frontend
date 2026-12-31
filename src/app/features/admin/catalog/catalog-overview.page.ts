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
import { RouterLink } from '@angular/router';
import { LucideLayoutGrid, LucideList, LucideRefreshCw } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { fallbackErrorKey, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe, type MessageKey } from '@core/i18n/i18n';
import {
  AdminCatalogDomain,
  adminNumeric,
  CATALOG_KINDS,
  parseCategoryDefinition,
  type CatalogKind,
  type CatalogViewModel,
} from '@domains/admin/index';
import { Button } from '@shared/ui/buttons';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';

const KIND_ROUTES = new Map<CatalogKind, string>([
  ['category', '/admin/catalog/categories'],
  ['template', '/admin/catalog/templates'],
  ['theme', '/admin/catalog/themes'],
  ['space-theme', '/admin/catalog/space-themes'],
  ['font', '/admin/catalog/fonts'],
  ['frame', '/admin/catalog/frames'],
  ['sticker', '/admin/catalog/stickers'],
  ['decoration', '/admin/catalog/decorations'],
  ['background', '/admin/catalog/backgrounds'],
]);

@Component({
  selector: 'oc-admin-catalog-overview-page',
  imports: [
    RouterLink,
    TranslatePipe,
    LucideRefreshCw,
    LucideLayoutGrid,
    LucideList,
    Button,
    NoticeView,
    StateView,
    Modal,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="oc-stack admin-page" data-testid="admin-catalog-overview">
      <header class="oc-row oc-between">
        <div class="oc-stack heading-group">
          <h1>{{ 'admin-catalog.overviewTitle' | t }}</h1>
          <p class="lead">{{ 'admin-catalog.overviewSubtitle' | t }}</p>
        </div>
        <div class="oc-row actions">
          <button
            ocButton
            variant="ghost"
            [iconLabel]="(gridView() ? 'admin-catalog.viewList' : 'admin-catalog.viewGrid') | t"
            (click)="gridView.update((v) => !v)"
          >
            @if (gridView()) {
              <svg lucideList [size]="18" aria-hidden="true"></svg>
            } @else {
              <svg lucideLayoutGrid [size]="18" aria-hidden="true"></svg>
            }
          </button>
          <button ocButton variant="secondary" [loading]="loading()" (click)="load()">
            <svg lucideRefreshCw [size]="16" aria-hidden="true"></svg>
            {{ (loading() ? 'admin.refreshing' : 'admin.refresh') | t }}
          </button>
        </div>
      </header>

      <oc-notice tone="info">{{ 'admin-catalog.capNotice' | t }}</oc-notice>

      @if (!loading() && !loadError() && publishedCategoriesCount() === 0) {
        <oc-notice tone="danger">
          {{ 'admin-catalog.categoriesNonePublishedWarning' | t }}
        </oc-notice>
      }

      @if (feedbackMessage()) {
        <oc-notice
          [tone]="feedbackTone()"
          [dismissLabel]="'common.close' | t"
          (dismiss)="feedbackMessage.set('')"
        >
          {{ feedbackMessage() }}
        </oc-notice>
      }

      <div class="oc-row quick-links">
        @for (k of catalogKinds; track k) {
          <a class="oc-btn secondary" [routerLink]="routeForKind(k)">
            {{ kindLabelKey(k) | t }}
          </a>
        }
      </div>

      <section class="oc-panel filters-row">
        <input
          type="search"
          class="oc-input"
          data-testid="catalog-overview-search"
          [attr.aria-label]="'admin-catalog.searchLabel' | t"
          [placeholder]="'admin-catalog.searchPlaceholder' | t"
          [value]="search()"
          (input)="search.set(inputValue($event))"
        />
        <select
          class="oc-input"
          data-testid="catalog-overview-kind"
          [attr.aria-label]="'admin-catalog.filterKind' | t"
          [value]="kindFilter()"
          (change)="kindFilter.set(selectValue($event))"
        >
          <option value="">{{ 'admin-catalog.filterKindAll' | t }}</option>
          @for (k of catalogKinds; track k) {
            <option [value]="k">{{ kindLabelKey(k) | t }}</option>
          }
        </select>
        <select
          class="oc-input"
          data-testid="catalog-overview-status"
          [attr.aria-label]="'admin-catalog.filterStatus' | t"
          [value]="statusFilter()"
          (change)="statusFilter.set(selectValue($event))"
        >
          <option value="all">{{ 'admin-catalog.filterStatusAll' | t }}</option>
          <option value="published">{{ 'admin-catalog.filterStatusPublished' | t }}</option>
          <option value="unpublished">{{ 'admin-catalog.filterStatusUnpublished' | t }}</option>
        </select>
      </section>

      @if (loading()) {
        <oc-state state="loading" [label]="'common.loading' | t" />
      } @else if (loadError()) {
        <oc-state
          state="error"
          [label]="'admin-catalog.loadError' | t"
          [actionLabel]="'common.retry' | t"
          (action)="load()"
        />
      } @else if (!filteredItems().length) {
        <oc-state state="empty" [label]="'admin-catalog.emptyTitle' | t" />
      } @else {
        <p class="oc-metadata">
          {{ 'admin-catalog.loadedCount' | t: { count: filteredItems().length } }}
        </p>

        @if (gridView()) {
          <div class="catalog-grid">
            @for (item of filteredItems(); track item.id) {
              <article class="oc-panel oc-stack item-card">
                <div class="oc-row oc-between">
                  <span class="pill">{{ kindLabel(item.kind) }}</span>
                  <span class="pill" [class.ok]="item.published">
                    {{
                      (item.published
                        ? 'admin-catalog.publishedBadge'
                        : 'admin-catalog.unpublishedBadge'
                      ) | t
                    }}
                  </span>
                </div>
                <strong dir="rtl"
                  ><bdi>{{ item.arabic }}</bdi></strong
                >
                <span dir="ltr" class="oc-metadata"
                  ><bdi>{{ item.english }}</bdi></span
                >
                <div class="oc-row actions">
                  <a class="oc-btn secondary" [routerLink]="routeForKind(item.kind)">
                    {{ 'admin-catalog.editItem' | t }}
                  </a>
                  <button
                    ocButton
                    variant="ghost"
                    [loading]="busyId() === item.id"
                    [blocked]="!!busyId()"
                    (click)="promptToggle(item)"
                  >
                    {{
                      (item.published
                        ? 'admin-catalog.unpublishAction'
                        : 'admin-catalog.publishAction'
                      ) | t
                    }}
                  </button>
                </div>
              </article>
            }
          </div>
        } @else {
          <div class="oc-panel table-wrap">
            <table class="admin-table">
              <thead>
                <tr>
                  <th scope="col">{{ 'admin-catalog.filterKind' | t }}</th>
                  <th scope="col">{{ 'admin-catalog.fieldEnglish' | t }}</th>
                  <th scope="col">{{ 'admin-catalog.fieldArabic' | t }}</th>
                  <th scope="col">{{ 'admin-catalog.filterStatus' | t }}</th>
                  <th scope="col">{{ 'admin.accountsColActions' | t }}</th>
                </tr>
              </thead>
              <tbody>
                @for (item of filteredItems(); track item.id) {
                  <tr>
                    <td>{{ kindLabel(item.kind) }}</td>
                    <td dir="ltr">
                      <bdi>{{ item.english }}</bdi>
                    </td>
                    <td dir="rtl">
                      <bdi>{{ item.arabic }}</bdi>
                    </td>
                    <td>
                      <span class="pill" [class.ok]="item.published">
                        {{
                          (item.published
                            ? 'admin-catalog.publishedBadge'
                            : 'admin-catalog.unpublishedBadge'
                          ) | t
                        }}
                      </span>
                    </td>
                    <td>
                      <div class="oc-row actions">
                        <a class="oc-btn secondary" [routerLink]="routeForKind(item.kind)">
                          {{ 'admin-catalog.editItem' | t }}
                        </a>
                        <button
                          ocButton
                          variant="ghost"
                          [loading]="busyId() === item.id"
                          [blocked]="!!busyId()"
                          (click)="promptToggle(item)"
                        >
                          {{
                            (item.published
                              ? 'admin-catalog.unpublishAction'
                              : 'admin-catalog.publishAction'
                            ) | t
                          }}
                        </button>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      }
    </div>

    <oc-modal
      #unpublishModal
      [heading]="
        (isLastCategory()
          ? 'admin-catalog.categoriesLastUnpublishTitle'
          : 'admin-catalog.unpublishConfirmTitle'
        ) | t
      "
      [closeLabel]="'common.close' | t"
      [cancelLabel]="'common.cancel' | t"
      [confirmLabel]="'admin-catalog.unpublishAction' | t"
      [danger]="true"
      (confirmed)="confirmToggle()"
      (closed)="toggleTarget.set(null)"
    >
      @if (toggleTarget(); as item) {
        <p>
          @if (isLastCategory()) {
            {{ 'admin-catalog.categoriesLastUnpublishBody' | t }}
          } @else {
            {{ 'admin-catalog.unpublishConfirmBody' | t: { name: displayName(item) } }}
          }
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
    .actions,
    .quick-links {
      gap: var(--s2);
      flex-wrap: wrap;
    }
    .filters-row {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr));
      gap: var(--s3);
    }
    .catalog-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr));
      gap: var(--s3);
    }
    .item-card {
      gap: var(--s2);
    }
    .table-wrap {
      overflow-x: auto;
      padding: var(--s2);
    }
    .admin-table {
      inline-size: 100%;
      border-collapse: collapse;
    }
    th,
    td {
      text-align: start;
      padding: var(--s2) var(--s3);
      border-block-end: 1px solid var(--border);
    }
    thead th {
      color: var(--muted);
      font-size: 0.8125rem;
    }
    .pill {
      padding: 0.12rem 0.55rem;
      border-radius: 2rem;
      border: 1px solid var(--border);
      font-size: 0.78rem;
      font-weight: 600;
    }
    .pill.ok {
      color: var(--success);
      border-color: var(--success);
    }
  `,
})
export class AdminCatalogOverviewPage implements OnInit, OnDestroy {
  private readonly catalog = inject(AdminCatalogDomain);
  private readonly lifecycle = inject(Lifecycle);
  private readonly i18n = inject(I18n);

  private readonly unpublishModal = viewChild.required<Modal>('unpublishModal');

  protected readonly catalogKinds = CATALOG_KINDS;
  protected readonly items = signal<readonly CatalogViewModel[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly gridView = signal(false);
  protected readonly search = signal('');
  protected readonly kindFilter = signal('');
  protected readonly statusFilter = signal('all');
  protected readonly busyId = signal('');
  protected readonly feedbackMessage = signal('');
  protected readonly feedbackTone = signal<'success' | 'danger' | 'warning' | 'info'>('info');
  protected readonly toggleTarget = signal<CatalogViewModel | null>(null);

  protected readonly publishedCategoriesCount = computed(
    () => this.items().filter((i) => i.kind === 'category' && i.published).length,
  );

  protected readonly isLastCategory = computed(() => {
    const target = this.toggleTarget();
    return (
      !!target &&
      target.kind === 'category' &&
      target.published &&
      this.publishedCategoriesCount() === 1
    );
  });

  protected readonly filteredItems = computed(() => {
    const q = this.search().trim().toLowerCase();
    const kind = this.kindFilter();
    const status = this.statusFilter();
    return this.items().filter((item) => {
      if (kind && item.kind !== kind) return false;
      if (status === 'published' && !item.published) return false;
      if (status === 'unpublished' && item.published) return false;
      if (!q) return true;
      return item.english.toLowerCase().includes(q) || item.arabic.toLowerCase().includes(q);
    });
  });

  private readonly subs = new Set<Subscription>();
  private readonly unregister: () => void;

  constructor() {
    this.unregister = this.lifecycle.register(() => {
      this.cancelSubs();
      this.items.set([]);
    });
  }

  ngOnInit(): void {
    this.load();
  }

  protected inputValue(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected selectValue(event: Event): string {
    return (event.target as HTMLSelectElement).value;
  }

  protected kindLabelKey(kind: CatalogKind): MessageKey {
    return `admin-catalog.kind_${kind}` as MessageKey;
  }

  protected kindLabel(kind: string): string {
    return (CATALOG_KINDS as readonly string[]).includes(kind)
      ? this.i18n.t(this.kindLabelKey(kind as CatalogKind))
      : kind;
  }

  protected routeForKind(kind: string): string {
    return KIND_ROUTES.get(kind as CatalogKind) ?? '/admin/catalog';
  }

  protected displayName(item: CatalogViewModel): string {
    return this.i18n.locale() === 'ar' ? item.arabic || item.english : item.english || item.arabic;
  }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set(false);
    const sub = this.catalog.list().subscribe({
      next: (rows) => {
        this.items.set(rows.filter((r) => r.kind !== 'setting'));
        this.loading.set(false);
      },
      error: () => {
        this.items.set([]);
        this.loadError.set(true);
        this.loading.set(false);
      },
    });
    this.track(sub);
  }

  protected promptToggle(item: CatalogViewModel): void {
    if (this.busyId()) return;
    if (
      !item.published &&
      item.kind === 'category' &&
      parseCategoryDefinition(item.definition).artwork
    ) {
      this.feedbackTone.set('warning');
      this.feedbackMessage.set(this.i18n.t('admin-catalog.categoriesRightsRequired'));
      return;
    }
    this.toggleTarget.set(item);
    if (item.published) this.unpublishModal().open();
    else this.confirmToggle();
  }

  protected confirmToggle(): void {
    const item = this.toggleTarget();
    if (!item || this.busyId()) return;
    const nextPublished = !item.published;
    this.busyId.set(item.id);
    const sub = this.catalog
      .update(item.id, {
        kind: item.kind,
        english: item.english,
        arabic: item.arabic,
        definition: item.definition ?? null,
        published: nextPublished,
        version: adminNumeric(item.version),
        rightsConfirmed: false,
      })
      .subscribe({
        next: () => {
          this.busyId.set('');
          this.toggleTarget.set(null);
          this.feedbackTone.set('success');
          this.feedbackMessage.set(
            this.i18n.t(
              nextPublished ? 'admin-catalog.publishedBanner' : 'admin-catalog.unpublishedBanner',
            ),
          );
          this.load();
        },
        error: (err: unknown) => {
          this.busyId.set('');
          this.toggleTarget.set(null);
          const mapped = mapApiError(err);
          this.feedbackTone.set(mapped.status === 409 ? 'warning' : 'danger');
          this.feedbackMessage.set(
            mapped.status === 409
              ? this.i18n.t('admin-catalog.conflictBanner')
              : mapped.title || this.i18n.t(fallbackErrorKey(mapped)),
          );
          if (mapped.status === 409) this.load();
        },
      });
    this.track(sub);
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
