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
import { ActivatedRoute } from '@angular/router';
import { LucidePencil, LucidePlus, LucideRefreshCw } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { fallbackErrorKey, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe, type MessageKey } from '@core/i18n/i18n';
import {
  AdminCatalogDomain,
  adminNumeric,
  HEX_COLOR_RE,
  parseThemePalette,
  serializeThemePalette,
  SUPPORTED_FONTS,
  type CatalogViewModel,
  type SupportedFontFamily,
} from '@domains/admin/index';
import { Choice, Field, type Option } from '@shared/forms/fields';
import { Button } from '@shared/ui/buttons';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';
import { hexColorValidator, trimmedTextValidator } from '@shared/utils/validators';

@Component({
  selector: 'oc-admin-themes-page',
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
    <div class="oc-stack admin-page" [attr.data-testid]="'admin-' + kind() + '-page'">
      <header class="oc-row oc-between">
        <div class="oc-stack heading-group">
          <h1>
            {{
              (kind() === 'space-theme'
                ? 'admin-catalog.spaceThemesTitle'
                : 'admin-catalog.bookThemesTitle'
              ) | t
            }}
          </h1>
          <p class="lead">
            {{
              (kind() === 'space-theme'
                ? 'admin-catalog.spaceThemesSubtitle'
                : 'admin-catalog.bookThemesSubtitle'
              ) | t
            }}
          </p>
        </div>
        <div class="oc-row actions">
          <button ocButton data-testid="admin-theme-create-btn" (click)="openCreate()">
            <svg lucidePlus [size]="16" aria-hidden="true"></svg>
            {{
              (kind() === 'space-theme'
                ? 'admin-catalog.themesCreateSpace'
                : 'admin-catalog.themesCreateBook'
              ) | t
            }}
          </button>
          <button ocButton variant="secondary" [loading]="loading()" (click)="load()">
            <svg lucideRefreshCw [size]="16" aria-hidden="true"></svg>
            {{ (loading() ? 'admin.refreshing' : 'admin.refresh') | t }}
          </button>
        </div>
      </header>

      @if (kind() === 'space-theme') {
        <oc-notice tone="info">{{ 'admin-catalog.spaceThemesSeparationNote' | t }}</oc-notice>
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

      @if (loading()) {
        <oc-state state="loading" [label]="'common.loading' | t" />
      } @else if (loadError()) {
        <oc-state
          state="error"
          [label]="'admin-catalog.loadError' | t"
          [actionLabel]="'common.retry' | t"
          (action)="load()"
        />
      } @else if (!themes().length) {
        <oc-state state="empty" [label]="'admin-catalog.emptyTitle' | t" />
      } @else {
        <div class="themes-grid" data-testid="admin-themes-grid">
          @for (item of themes(); track item.id) {
            @let palette = parsePalette(item.definition);
            <article class="oc-panel oc-stack theme-card" [class.unpublished]="!item.published">
              <div
                class="palette-preview oc-stack"
                [style.background]="palette.background"
                [style.color]="palette.text"
                [style.font-family]="palette.font"
              >
                <strong dir="rtl"
                  ><bdi>{{ item.arabic }}</bdi></strong
                >
                <span dir="ltr"
                  ><bdi>{{ item.english }}</bdi></span
                >
              </div>

              <div class="oc-row pills">
                <span class="pill" [class.ok]="item.published">
                  {{
                    (item.published
                      ? 'admin-catalog.publishedBadge'
                      : 'admin-catalog.unpublishedBadge'
                    ) | t
                  }}
                </span>
                <span class="pill"
                  ><code dir="ltr">{{ palette.font }}</code></span
                >
                <span class="pill">
                  {{ 'admin-catalog.fieldVersion' | t: { version: numericOf(item.version) } }}
                </span>
              </div>

              <div class="oc-row color-meta">
                <code dir="ltr">{{ palette.background }}</code>
                <code dir="ltr">{{ palette.text }}</code>
              </div>

              <div class="oc-row card-actions">
                <button
                  ocButton
                  variant="secondary"
                  [attr.data-testid]="'admin-theme-edit-' + item.id"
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
        (editingItem() ? 'admin-catalog.themesEditTitle' : 'admin-catalog.themesCreateTitle') | t
      "
      [closeLabel]="'common.close' | t"
      (closed)="resetEditor()"
    >
      <form
        class="oc-stack editor-form"
        [formGroup]="form"
        (ngSubmit)="saveEditor()"
        novalidate
        data-testid="admin-theme-editor-form"
      >
        @if (editorError()) {
          <oc-notice tone="danger">{{ editorError() }}</oc-notice>
        }

        <oc-field
          id="theme-en"
          dir="ltr"
          [label]="'admin-catalog.fieldEnglish' | t"
          [control]="form.controls.english"
          [required]="true"
          [maxLength]="120"
        />
        <oc-field
          id="theme-ar"
          dir="rtl"
          [label]="'admin-catalog.fieldArabic' | t"
          [control]="form.controls.arabic"
          [required]="true"
          [maxLength]="120"
        />

        <div class="oc-row color-row">
          <oc-field
            id="theme-bg"
            dir="ltr"
            [label]="'admin-catalog.themesBackgroundLabel' | t"
            [control]="form.controls.background"
            [required]="true"
            [maxLength]="7"
          />
          <input
            type="color"
            class="color-picker"
            [attr.aria-label]="'admin-catalog.themesBackgroundLabel' | t"
            [value]="safeHex(form.controls.background.value, '#FFF5E3')"
            (input)="pickColor(form.controls.background, $event)"
          />
        </div>

        <div class="oc-row color-row">
          <oc-field
            id="theme-text"
            dir="ltr"
            [label]="'admin-catalog.themesTextLabel' | t"
            [control]="form.controls.text"
            [required]="true"
            [maxLength]="7"
          />
          <input
            type="color"
            class="color-picker"
            [attr.aria-label]="'admin-catalog.themesTextLabel' | t"
            [value]="safeHex(form.controls.text.value, '#794B36')"
            (input)="pickColor(form.controls.text, $event)"
          />
        </div>

        <oc-field
          id="theme-font"
          type="select"
          [label]="'admin-catalog.themesFontLabel' | t"
          [control]="form.controls.font"
          [options]="fontOptions()"
        />

        <div
          class="palette-preview live-preview oc-stack"
          [style.background]="safeHex(form.controls.background.value, '#FFF5E3')"
          [style.color]="safeHex(form.controls.text.value, '#794B36')"
          [style.font-family]="form.controls.font.value"
        >
          <small>{{ 'admin-catalog.themesPreviewTitle' | t }}</small>
          <strong dir="rtl">{{ 'admin-catalog.themesSampleAr' | t }}</strong>
          <span dir="ltr">{{ 'admin-catalog.themesSampleEn' | t }}</span>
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
          <button ocButton kind="submit" data-testid="admin-theme-save-btn" [loading]="saving()">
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
    .heading-group {
      gap: var(--s1);
    }
    .lead {
      color: var(--muted);
      margin: 0;
    }
    .actions,
    .pills,
    .color-meta,
    .card-actions {
      gap: var(--s2);
      flex-wrap: wrap;
    }
    .themes-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr));
      gap: var(--s4);
    }
    .theme-card {
      gap: var(--s3);
    }
    .theme-card.unpublished {
      opacity: 0.8;
    }
    .palette-preview {
      padding: var(--s4);
      border-radius: var(--r12);
      border: 1px solid var(--border);
      gap: var(--s1);
      min-block-size: 6rem;
      justify-content: center;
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
    .color-row {
      align-items: flex-end;
      gap: var(--s2);
    }
    .color-picker {
      inline-size: var(--target);
      block-size: var(--target);
      border: 1px solid var(--control-outline);
      border-radius: var(--r8);
      padding: 0.2rem;
      background: var(--surface);
      cursor: pointer;
    }
    .editor-footer {
      padding-block-start: var(--s3);
      border-block-start: 1px solid var(--border);
    }
  `,
})
export class AdminThemesPage implements OnInit, OnDestroy {
  private readonly catalog = inject(AdminCatalogDomain);
  private readonly route = inject(ActivatedRoute);
  private readonly lifecycle = inject(Lifecycle);
  private readonly i18n = inject(I18n);

  private readonly editorModal = viewChild.required<Modal>('editorModal');
  private readonly unpublishModal = viewChild.required<Modal>('unpublishModal');

  protected readonly kind = signal<'theme' | 'space-theme'>(
    this.route.snapshot.data['catalogKind'] === 'space-theme' ? 'space-theme' : 'theme',
  );
  protected readonly themes = signal<readonly CatalogViewModel[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly busyId = signal('');
  protected readonly feedbackMessage = signal('');
  protected readonly feedbackTone = signal<'success' | 'danger' | 'warning' | 'info'>('info');

  protected readonly editingItem = signal<CatalogViewModel | null>(null);
  protected readonly toggleTarget = signal<CatalogViewModel | null>(null);
  protected readonly extraFields = signal<Readonly<Record<string, unknown>>>({});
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
    background: new FormControl('#FFF5E3', {
      nonNullable: true,
      validators: [trimmedTextValidator(7, true), hexColorValidator()],
    }),
    text: new FormControl('#794B36', {
      nonNullable: true,
      validators: [trimmedTextValidator(7, true), hexColorValidator()],
    }),
    font: new FormControl<string>('serif', { nonNullable: true }),
    published: new FormControl(true, { nonNullable: true }),
  });

  private readonly subs = new Set<Subscription>();
  private readonly unregister: () => void;

  constructor() {
    this.unregister = this.lifecycle.register(() => {
      this.cancelSubs();
      this.themes.set([]);
    });
  }

  ngOnInit(): void {
    const sub = this.route.data.subscribe((data) => {
      const nextKind = data['catalogKind'] === 'space-theme' ? 'space-theme' : 'theme';
      this.kind.set(nextKind);
      this.load();
    });
    this.track(sub);
  }

  protected parsePalette(def: string | null | undefined) {
    return parseThemePalette(def);
  }

  protected numericOf(val: number | string | null | undefined): number {
    return adminNumeric(val);
  }

  protected displayName(item: CatalogViewModel): string {
    return this.i18n.locale() === 'ar' ? item.arabic || item.english : item.english || item.arabic;
  }

  protected safeHex(val: string, fallback: string): string {
    return HEX_COLOR_RE.test(val.trim()) ? val.trim() : fallback;
  }

  protected pickColor(control: FormControl<string>, event: Event): void {
    control.setValue((event.target as HTMLInputElement).value.toUpperCase());
    control.markAsDirty();
  }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set(false);
    const targetKind = this.kind();
    const sub = this.catalog.list().subscribe({
      next: (all) => {
        this.themes.set(all.filter((item) => item.kind === targetKind));
        this.loading.set(false);
      },
      error: () => {
        this.themes.set([]);
        this.loadError.set(true);
        this.loading.set(false);
      },
    });
    this.track(sub);
  }

  protected openCreate(): void {
    this.resetEditor();
    this.editingItem.set(null);
    this.form.reset({
      english: '',
      arabic: '',
      background: '#FFF5E3',
      text: '#794B36',
      font: 'serif',
      published: true,
    });
    this.editorModal().open();
  }

  protected openEdit(item: CatalogViewModel): void {
    this.resetEditor();
    this.editingItem.set(item);
    const parsed = parseThemePalette(item.definition);
    this.extraFields.set(parsed.extra);
    this.form.reset({
      english: item.english,
      arabic: item.arabic,
      background: parsed.background,
      text: parsed.text,
      font: parsed.font,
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
    const fontVal = this.form.controls.font.value;
    if (!(SUPPORTED_FONTS as readonly string[]).includes(fontVal)) {
      this.editorError.set(this.i18n.t('admin-catalog.validationDefinitionInvalid'));
      return;
    }
    const definition = serializeThemePalette({
      background: this.form.controls.background.value.trim(),
      text: this.form.controls.text.value.trim(),
      font: fontVal as SupportedFontFamily,
      extra: this.extraFields(),
    });
    const editing = this.editingItem();
    const payload = {
      kind: this.kind(),
      english: this.form.controls.english.value.trim(),
      arabic: this.form.controls.arabic.value.trim(),
      definition,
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
        kind: this.kind(),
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
    this.extraFields.set({});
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
