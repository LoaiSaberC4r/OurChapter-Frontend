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
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { LucidePencil, LucidePlus, LucideRefreshCw } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { fallbackErrorKey, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe, type MessageKey } from '@core/i18n/i18n';
import {
  AdminCatalogDomain,
  adminNumeric,
  SUPPORTED_FONTS,
  type CatalogViewModel,
} from '@domains/admin/index';
import { Choice, Field, type Option } from '@shared/forms/fields';
import { Button } from '@shared/ui/buttons';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';
import { trimmedTextValidator } from '@shared/utils/validators';

@Component({
  selector: 'oc-admin-fonts-page',
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    LucideRefreshCw,
    LucidePlus,
    LucidePencil,
    Button,
    Field,
    Choice,
    NoticeView,
    StateView,
    Modal,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="oc-stack admin-page" data-testid="admin-fonts-page">
      <header class="oc-row oc-between">
        <div class="oc-stack heading-group">
          <h1>{{ 'admin-catalog.fontsTitle' | t }}</h1>
          <p class="lead">{{ 'admin-catalog.fontsSubtitle' | t }}</p>
        </div>
        <div class="oc-row actions">
          <button ocButton data-testid="admin-font-create-btn" (click)="openCreate()">
            <svg lucidePlus [size]="16" aria-hidden="true"></svg>
            {{ 'admin-catalog.fontsCreateAction' | t }}
          </button>
          <button ocButton variant="secondary" [loading]="loading()" (click)="load()">
            <svg lucideRefreshCw [size]="16" aria-hidden="true"></svg>
            {{ (loading() ? 'admin.refreshing' : 'admin.refresh') | t }}
          </button>
        </div>
      </header>

      @if (feedbackMessage()) {
        <oc-notice
          [tone]="feedbackTone()"
          [dismissLabel]="'common.close' | t"
          (dismiss)="feedbackMessage.set('')"
        >
          {{ feedbackMessage() }}
        </oc-notice>
      }

      @if (loading()) {
        <oc-state state="loading" [label]="'common.loading' | t" />
      } @else if (loadError()) {
        <oc-state
          state="error"
          [label]="'admin-catalog.loadError' | t"
          [actionLabel]="'common.retry' | t"
          (action)="load()"
        />
      } @else if (!fonts().length) {
        <oc-state state="empty" [label]="'admin-catalog.emptyTitle' | t" />
      } @else {
        <div class="fonts-grid" data-testid="admin-fonts-grid">
          @for (item of fonts(); track item.id) {
            <article class="oc-panel oc-stack font-card" [class.unpublished]="!item.published">
              <div class="oc-row oc-between">
                <div class="oc-stack names">
                  <strong dir="rtl"
                    ><bdi>{{ item.arabic }}</bdi></strong
                  >
                  <span dir="ltr" class="oc-metadata"
                    ><bdi>{{ item.english }}</bdi></span
                  >
                </div>
                <span class="pill" [class.ok]="item.published">
                  {{
                    (item.published
                      ? 'admin-catalog.publishedBadge'
                      : 'admin-catalog.unpublishedBadge'
                    ) | t
                  }}
                </span>
              </div>

              <div class="sample-box oc-stack" [style.font-family]="safeFont(item.definition)">
                <p dir="rtl">{{ 'admin-catalog.fontsSampleAr' | t }}</p>
                <p dir="ltr">{{ 'admin-catalog.fontsSampleEn' | t }}</p>
              </div>

              <div class="oc-row pills">
                <code dir="ltr">{{ item.definition }}</code>
                <span class="pill">
                  {{ 'admin-catalog.fieldVersion' | t: { version: numericOf(item.version) } }}
                </span>
              </div>

              <div class="oc-row card-actions">
                <button
                  ocButton
                  variant="secondary"
                  [blocked]="!!busyId()"
                  (click)="openEdit(item)"
                >
                  <svg lucidePencil [size]="15" aria-hidden="true"></svg>
                  {{ 'admin-catalog.editItem' | t }}
                </button>
                <button
                  ocButton
                  [variant]="item.published ? 'ghost' : 'primary'"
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
      }
    </div>

    <oc-modal
      #editorModal
      [heading]="
        (editingItem() ? 'admin-catalog.fontsEditTitle' : 'admin-catalog.fontsCreateTitle') | t
      "
      [closeLabel]="'common.close' | t"
      (closed)="resetEditor()"
    >
      <form class="oc-stack editor-form" [formGroup]="form" (ngSubmit)="saveEditor()" novalidate>
        @if (editorError()) {
          <oc-notice tone="danger">{{ editorError() }}</oc-notice>
        }

        <oc-field
          id="font-en"
          dir="ltr"
          [label]="'admin-catalog.fieldEnglish' | t"
          [control]="form.controls.english"
          [required]="true"
          [maxLength]="120"
        />
        <oc-field
          id="font-ar"
          dir="rtl"
          [label]="'admin-catalog.fieldArabic' | t"
          [control]="form.controls.arabic"
          [required]="true"
          [maxLength]="120"
        />
        <oc-field
          id="font-family"
          type="select"
          [label]="'admin-catalog.fontsFamilyLabel' | t"
          [control]="form.controls.family"
          [options]="fontOptions()"
        />

        <div class="sample-box oc-stack" [style.font-family]="safeFont(form.controls.family.value)">
          <p dir="rtl">{{ 'admin-catalog.fontsSampleAr' | t }}</p>
          <p dir="ltr">{{ 'admin-catalog.fontsSampleEn' | t }}</p>
        </div>

        <oc-choice
          kind="checkbox"
          [label]="'admin-catalog.fieldPublished' | t"
          [checked]="form.controls.published"
        />

        <div class="oc-row oc-between editor-footer">
          <button ocButton type="button" variant="secondary" (click)="editorModal.close()">
            {{ 'common.cancel' | t }}
          </button>
          <button ocButton kind="submit" [loading]="saving()">
            {{
              (saving()
                ? 'admin-catalog.savingAction'
                : editingItem()
                  ? 'admin-catalog.saveAction'
                  : 'admin-catalog.createAction'
              ) | t
            }}
          </button>
        </div>
      </form>
    </oc-modal>

    <oc-modal
      #unpublishModal
      [heading]="'admin-catalog.unpublishConfirmTitle' | t"
      [closeLabel]="'common.close' | t"
      [cancelLabel]="'common.cancel' | t"
      [confirmLabel]="'admin-catalog.unpublishAction' | t"
      [danger]="true"
      (confirmed)="confirmToggle()"
      (closed)="toggleTarget.set(null)"
    >
      @if (toggleTarget(); as item) {
        <p>{{ 'admin-catalog.unpublishConfirmBody' | t: { name: displayName(item) } }}</p>
      }
    </oc-modal>
  `,
  styles: `
    .admin-page {
      gap: var(--s4);
    }
    .heading-group,
    .names {
      gap: var(--s1);
    }
    .lead {
      color: var(--muted);
      margin: 0;
    }
    .actions,
    .pills,
    .card-actions {
      gap: var(--s2);
      flex-wrap: wrap;
    }
    .fonts-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr));
      gap: var(--s4);
    }
    .font-card {
      gap: var(--s3);
    }
    .font-card.unpublished {
      opacity: 0.8;
    }
    .sample-box {
      padding: var(--s3);
      border-radius: var(--r12);
      background: var(--surface-alt);
      border: 1px solid var(--border);
      gap: var(--s2);
    }
    .sample-box p {
      margin: 0;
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
    .editor-form {
      gap: var(--s3);
    }
    .editor-footer {
      padding-block-start: var(--s3);
      border-block-start: 1px solid var(--border);
    }
  `,
})
export class AdminFontsPage implements OnInit, OnDestroy {
  private readonly catalog = inject(AdminCatalogDomain);
  private readonly lifecycle = inject(Lifecycle);
  private readonly i18n = inject(I18n);

  private readonly editorModal = viewChild.required<Modal>('editorModal');
  private readonly unpublishModal = viewChild.required<Modal>('unpublishModal');

  protected readonly fonts = signal<readonly CatalogViewModel[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly busyId = signal('');
  protected readonly feedbackMessage = signal('');
  protected readonly feedbackTone = signal<'success' | 'danger' | 'warning' | 'info'>('info');

  protected readonly editingItem = signal<CatalogViewModel | null>(null);
  protected readonly toggleTarget = signal<CatalogViewModel | null>(null);
  protected readonly editorError = signal('');
  protected readonly saving = signal(false);

  protected readonly fontOptions = computed<readonly Option[]>(() =>
    SUPPORTED_FONTS.map((f) => ({
      value: f,
      label: this.i18n.t(`admin-catalog.font_${f}` as MessageKey),
    })),
  );

  protected readonly form = new FormGroup({
    english: new FormControl('', {
      nonNullable: true,
      validators: [trimmedTextValidator(120, true)],
    }),
    arabic: new FormControl('', {
      nonNullable: true,
      validators: [trimmedTextValidator(120, true)],
    }),
    family: new FormControl('sans-serif', { nonNullable: true }),
    published: new FormControl(true, { nonNullable: true }),
  });

  private readonly subs = new Set<Subscription>();
  private readonly unregister: () => void;

  constructor() {
    this.unregister = this.lifecycle.register(() => {
      this.cancelSubs();
      this.fonts.set([]);
    });
  }

  ngOnInit(): void {
    this.load();
  }

  protected safeFont(value: string | null | undefined): string {
    return value && (SUPPORTED_FONTS as readonly string[]).includes(value) ? value : 'sans-serif';
  }

  protected numericOf(val: number | string | null | undefined): number {
    return adminNumeric(val);
  }

  protected displayName(item: CatalogViewModel): string {
    return this.i18n.locale() === 'ar' ? item.arabic || item.english : item.english || item.arabic;
  }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set(false);
    const sub = this.catalog.list().subscribe({
      next: (all) => {
        this.fonts.set(all.filter((item) => item.kind === 'font'));
        this.loading.set(false);
      },
      error: () => {
        this.fonts.set([]);
        this.loadError.set(true);
        this.loading.set(false);
      },
    });
    this.track(sub);
  }

  protected openCreate(): void {
    this.resetEditor();
    this.editingItem.set(null);
    this.form.reset({ english: '', arabic: '', family: 'sans-serif', published: true });
    this.editorModal().open();
  }

  protected openEdit(item: CatalogViewModel): void {
    this.resetEditor();
    this.editingItem.set(item);
    this.form.reset({
      english: item.english,
      arabic: item.arabic,
      family: this.safeFont(item.definition),
      published: item.published,
    });
    this.editorModal().open();
  }

  protected saveEditor(): void {
    if (this.saving()) return;
    this.editorError.set('');
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.editorError.set(this.i18n.t('admin-catalog.validationDefinitionInvalid'));
      return;
    }
    const family = this.form.controls.family.value;
    if (!(SUPPORTED_FONTS as readonly string[]).includes(family)) {
      this.editorError.set(this.i18n.t('admin-catalog.validationDefinitionInvalid'));
      return;
    }
    const editing = this.editingItem();
    const payload = {
      kind: 'font',
      english: this.form.controls.english.value.trim(),
      arabic: this.form.controls.arabic.value.trim(),
      definition: family,
      published: this.form.controls.published.value,
      version: editing ? adminNumeric(editing.version) : 0,
      rightsConfirmed: false,
    };

    this.saving.set(true);
    const req$ = editing ? this.catalog.update(editing.id, payload) : this.catalog.create(payload);
    const sub = req$.subscribe({
      next: () => {
        this.saving.set(false);
        this.feedbackTone.set('success');
        this.feedbackMessage.set(
          this.i18n.t(editing ? 'admin-catalog.savedBanner' : 'admin-catalog.createdBanner'),
        );
        this.editorModal().close();
        this.load();
      },
      error: (err: unknown) => {
        this.saving.set(false);
        const mapped = mapApiError(err);
        if (mapped.status === 409) {
          this.editorModal().close();
          this.feedbackTone.set('warning');
          this.feedbackMessage.set(this.i18n.t('admin-catalog.conflictBanner'));
          this.load();
          return;
        }
        this.editorError.set(mapped.title || this.i18n.t(fallbackErrorKey(mapped)));
      },
    });
    this.track(sub);
  }

  protected promptToggle(item: CatalogViewModel): void {
    if (this.busyId()) return;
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
        kind: 'font',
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

  protected resetEditor(): void {
    this.editingItem.set(null);
    this.editorError.set('');
    this.saving.set(false);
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
