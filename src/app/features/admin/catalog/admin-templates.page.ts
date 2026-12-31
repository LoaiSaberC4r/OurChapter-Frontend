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
import { LucidePencil, LucidePlus, LucideRefreshCw, LucideTrash2 } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { fallbackErrorKey, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe, type MessageKey } from '@core/i18n/i18n';
import {
  AdminCatalogDomain,
  adminNumeric,
  HEX_COLOR_RE,
  parseTemplateCanvas,
  serializeTemplateCanvas,
  TEMPLATE_ELEMENT_KINDS,
  validateTemplateCanvas,
  type CatalogViewModel,
  type TemplateCanvasData,
  type TemplateElementKind,
  type TemplateSlotData,
} from '@domains/admin/index';
import { Choice, Field } from '@shared/forms/fields';
import { Button } from '@shared/ui/buttons';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';
import { generateUuid } from '@shared/utils/uuid';
import { hexColorValidator, trimmedTextValidator } from '@shared/utils/validators';

@Component({
  selector: 'oc-admin-templates-page',
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    LucideRefreshCw,
    LucidePlus,
    LucidePencil,
    LucideTrash2,
    Button,
    Field,
    Choice,
    NoticeView,
    StateView,
    Modal,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="oc-stack admin-page" data-testid="admin-templates-page">
      <header class="oc-row oc-between">
        <div class="oc-stack heading-group">
          <h1>{{ 'admin-catalog.templatesTitle' | t }}</h1>
          <p class="lead">{{ 'admin-catalog.templatesSubtitle' | t }}</p>
        </div>
        <div class="oc-row actions">
          <button ocButton data-testid="admin-template-create-btn" (click)="openCreate()">
            <svg lucidePlus [size]="16" aria-hidden="true"></svg>
            {{ 'admin-catalog.templatesCreateAction' | t }}
          </button>
          <button
            ocButton
            variant="secondary"
            data-testid="admin-templates-refresh"
            [loading]="loading()"
            (click)="load()"
          >
            <svg lucideRefreshCw [size]="16" aria-hidden="true"></svg>
            {{ (loading() ? 'admin.refreshing' : 'admin.refresh') | t }}
          </button>
        </div>
      </header>

      <oc-notice tone="info">{{ 'admin-catalog.templatesExistingNote' | t }}</oc-notice>

      @if (feedbackMessage()) {
        <oc-notice
          [tone]="feedbackTone()"
          [dismissLabel]="'common.close' | t"
          (dismiss)="feedbackMessage.set('')"
          data-testid="admin-templates-feedback"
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
      } @else if (!templates().length) {
        <oc-state state="empty" [label]="'admin-catalog.emptyTitle' | t" />
      } @else {
        <div class="templates-grid" data-testid="admin-templates-grid">
          @for (item of templates(); track item.id) {
            @let canvas = parseCanvas(item.definition);
            <article class="oc-panel oc-stack tpl-card" [class.unpublished]="!item.published">
              <div class="mini-stage">
                @if (canvas) {
                  <div
                    class="mini-page"
                    dir="ltr"
                    [style.aspect-ratio]="canvas.width + '/' + canvas.height"
                    [style.background]="canvas.background || '#ffffff'"
                  >
                    @for (slot of canvas.elements; track slot.id) {
                      <div
                        class="mini-slot"
                        [attr.data-kind]="slot.kind"
                        [style.left.%]="(slot.x / canvas.width) * 100"
                        [style.top.%]="(slot.y / canvas.height) * 100"
                        [style.width.%]="(slot.width / canvas.width) * 100"
                        [style.height.%]="(slot.height / canvas.height) * 100"
                        [style.z-index]="slot.layer"
                      ></div>
                    }
                  </div>
                }
              </div>

              <div class="oc-stack names">
                <strong dir="rtl"
                  ><bdi>{{ item.arabic }}</bdi></strong
                >
                <span dir="ltr" class="oc-metadata"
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
                @if (canvas) {
                  <span class="pill">
                    {{ 'admin-catalog.templatesSlotCount' | t: { count: canvas.elements.length } }}
                  </span>
                }
                <span class="pill">
                  {{ 'admin-catalog.fieldVersion' | t: { version: numericOf(item.version) } }}
                </span>
              </div>

              <div class="oc-row card-actions">
                <button
                  ocButton
                  variant="secondary"
                  [attr.data-testid]="'admin-template-edit-' + item.id"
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
      variant="viewer"
      [heading]="
        (editingItem() ? 'admin-catalog.templatesEditTitle' : 'admin-catalog.templatesCreateTitle')
          | t
      "
      [closeLabel]="'common.close' | t"
      (closed)="resetEditor()"
    >
      <form
        class="oc-stack editor-form"
        [formGroup]="form"
        (ngSubmit)="saveEditor()"
        novalidate
        data-testid="admin-template-editor-form"
      >
        @if (editorError()) {
          <oc-notice tone="danger">{{ editorError() }}</oc-notice>
        }

        <div class="two-col">
          <oc-field
            id="tpl-en"
            testId="tpl-en"
            dir="ltr"
            [label]="'admin-catalog.fieldEnglish' | t"
            [control]="form.controls.english"
            [required]="true"
            [maxLength]="120"
          />
          <oc-field
            id="tpl-ar"
            testId="tpl-ar"
            dir="rtl"
            [label]="'admin-catalog.fieldArabic' | t"
            [control]="form.controls.arabic"
            [required]="true"
            [maxLength]="120"
          />
        </div>

        <div class="three-col">
          <oc-field
            id="tpl-width"
            type="number"
            dir="ltr"
            [label]="'admin-catalog.templatesWidth' | t"
            [control]="form.controls.width"
          />
          <oc-field
            id="tpl-height"
            type="number"
            dir="ltr"
            [label]="'admin-catalog.templatesHeight' | t"
            [control]="form.controls.height"
          />
          <oc-field
            id="tpl-bg"
            dir="ltr"
            [label]="'admin-catalog.templatesBackground' | t"
            [control]="form.controls.background"
            [maxLength]="7"
          />
        </div>

        <div class="editor-split">
          <section class="oc-stack slots-panel">
            <div class="oc-row oc-between">
              <h3>{{ 'admin-catalog.templatesSlotsTitle' | t }}</h3>
              <button ocButton type="button" variant="secondary" (click)="addSlot()">
                <svg lucidePlus [size]="15" aria-hidden="true"></svg>
                {{ 'admin-catalog.templatesAddSlot' | t }}
              </button>
            </div>
            @for (slot of slots(); track slot.id; let idx = $index) {
              <div class="oc-panel oc-stack slot-row">
                <div class="oc-row oc-between">
                  <select
                    class="oc-input slot-kind"
                    [attr.aria-label]="'admin-catalog.templatesSlotKind' | t"
                    [value]="slot.kind"
                    (change)="updateSlot(idx, { kind: asSlotKind(selectValue($event)) })"
                  >
                    @for (k of elementKinds; track k) {
                      <option [value]="k">{{ slotKindKey(k) | t }}</option>
                    }
                  </select>
                  <button
                    ocButton
                    type="button"
                    variant="ghost"
                    [iconLabel]="'admin-catalog.templatesRemoveSlot' | t"
                    (click)="removeSlot(idx)"
                  >
                    <svg lucideTrash2 [size]="15" aria-hidden="true"></svg>
                  </button>
                </div>
                <div class="coords-grid">
                  <label class="coord-field">
                    <span>{{ 'admin-catalog.templatesSlotX' | t }}</span>
                    <input
                      type="number"
                      dir="ltr"
                      class="oc-input"
                      [value]="slot.x"
                      (input)="updateSlot(idx, { x: numInput($event) })"
                    />
                  </label>
                  <label class="coord-field">
                    <span>{{ 'admin-catalog.templatesSlotY' | t }}</span>
                    <input
                      type="number"
                      dir="ltr"
                      class="oc-input"
                      [value]="slot.y"
                      (input)="updateSlot(idx, { y: numInput($event) })"
                    />
                  </label>
                  <label class="coord-field">
                    <span>{{ 'admin-catalog.templatesSlotW' | t }}</span>
                    <input
                      type="number"
                      dir="ltr"
                      class="oc-input"
                      [value]="slot.width"
                      (input)="updateSlot(idx, { width: numInput($event) })"
                    />
                  </label>
                  <label class="coord-field">
                    <span>{{ 'admin-catalog.templatesSlotH' | t }}</span>
                    <input
                      type="number"
                      dir="ltr"
                      class="oc-input"
                      [value]="slot.height"
                      (input)="updateSlot(idx, { height: numInput($event) })"
                    />
                  </label>
                  <label class="coord-field">
                    <span>{{ 'admin-catalog.templatesSlotLayer' | t }}</span>
                    <input
                      type="number"
                      dir="ltr"
                      class="oc-input"
                      [value]="slot.layer"
                      (input)="updateSlot(idx, { layer: numInput($event) })"
                    />
                  </label>
                </div>
              </div>
            }
          </section>

          <section class="oc-stack preview-panel">
            <h3>{{ 'admin-catalog.templatesPreviewTitle' | t }}</h3>
            @let live = previewCanvas();
            <div class="mini-stage">
              <div
                class="mini-page"
                dir="ltr"
                [style.aspect-ratio]="live.width + '/' + live.height"
                [style.background]="live.background || '#ffffff'"
              >
                @for (slot of live.elements; track slot.id) {
                  <div
                    class="mini-slot"
                    [attr.data-kind]="slot.kind"
                    [style.left.%]="(slot.x / live.width) * 100"
                    [style.top.%]="(slot.y / live.height) * 100"
                    [style.width.%]="(slot.width / live.width) * 100"
                    [style.height.%]="(slot.height / live.height) * 100"
                    [style.z-index]="slot.layer"
                  ></div>
                }
              </div>
            </div>
          </section>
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
          <button ocButton kind="submit" data-testid="admin-template-save-btn" [loading]="saving()">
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
    .templates-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr));
      gap: var(--s4);
    }
    .tpl-card {
      gap: var(--s3);
    }
    .tpl-card.unpublished {
      opacity: 0.8;
    }
    .mini-stage {
      background: var(--surface-alt);
      border-radius: var(--r12);
      padding: var(--s3);
      display: grid;
      place-items: center;
      min-block-size: 12rem;
    }
    .mini-page {
      position: relative;
      inline-size: min(100%, 9.5rem);
      border: 1px solid var(--border);
      box-shadow: 0 3px 10px rgb(0 0 0 / 10%);
      overflow: hidden;
    }
    .mini-slot {
      position: absolute;
      border: 1px solid var(--primary);
      background: rgb(114 84 72 / 14%);
    }
    .mini-slot[data-kind='text'],
    .mini-slot[data-kind='date'] {
      border-style: dashed;
      background: rgb(180 145 123 / 18%);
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
      gap: var(--s4);
    }
    .two-col,
    .three-col {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
      gap: var(--s3);
    }
    .editor-split {
      display: grid;
      grid-template-columns: minmax(0, 1.5fr) minmax(11rem, 0.9fr);
      gap: var(--s4);
      align-items: start;
    }
    @media (max-width: 48rem) {
      .editor-split {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    .slot-row {
      gap: var(--s2);
      padding: var(--s3);
    }
    .slot-kind {
      inline-size: auto;
    }
    .coords-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(4.5rem, 1fr));
      gap: var(--s2);
    }
    .coord-field {
      display: grid;
      gap: 0.15rem;
      font-size: 0.78rem;
      color: var(--muted);
    }
    .editor-footer {
      padding-block-start: var(--s3);
      border-block-start: 1px solid var(--border);
    }
  `,
})
export class AdminTemplatesPage implements OnInit, OnDestroy {
  private readonly catalog = inject(AdminCatalogDomain);
  private readonly lifecycle = inject(Lifecycle);
  private readonly i18n = inject(I18n);

  private readonly editorModal = viewChild.required<Modal>('editorModal');
  private readonly unpublishModal = viewChild.required<Modal>('unpublishModal');

  protected readonly elementKinds = TEMPLATE_ELEMENT_KINDS;
  protected readonly templates = signal<readonly CatalogViewModel[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly busyId = signal('');
  protected readonly feedbackMessage = signal('');
  protected readonly feedbackTone = signal<'success' | 'danger' | 'warning' | 'info'>('info');

  protected readonly editingItem = signal<CatalogViewModel | null>(null);
  protected readonly toggleTarget = signal<CatalogViewModel | null>(null);
  protected readonly canvasId = signal(generateUuid());
  protected readonly canvasExtra = signal<Readonly<Record<string, unknown>>>({});
  protected readonly slots = signal<readonly TemplateSlotData[]>([]);
  protected readonly editorError = signal('');
  protected readonly saving = signal(false);

  protected readonly form = new FormGroup({
    english: new FormControl('', {
      nonNullable: true,
      validators: [trimmedTextValidator(120, true)],
    }),
    arabic: new FormControl('', {
      nonNullable: true,
      validators: [trimmedTextValidator(120, true)],
    }),
    width: new FormControl('800', { nonNullable: true }),
    height: new FormControl('1132', { nonNullable: true }),
    background: new FormControl('', {
      nonNullable: true,
      validators: [hexColorValidator()],
    }),
    published: new FormControl(true, { nonNullable: true }),
  });

  protected readonly previewCanvas = computed<TemplateCanvasData>(() => {
    const w = Math.max(1, Math.min(10000, Number(this.form.controls.width.value) || 800));
    const h = Math.max(1, Math.min(10000, Number(this.form.controls.height.value) || 1132));
    const bg = this.form.controls.background.value.trim();
    return {
      id: this.canvasId(),
      width: w,
      height: h,
      background: HEX_COLOR_RE.test(bg) ? bg : null,
      elements: this.slots(),
      extra: this.canvasExtra(),
    };
  });

  private readonly subs = new Set<Subscription>();
  private readonly unregister: () => void;

  constructor() {
    this.unregister = this.lifecycle.register(() => {
      this.cancelSubs();
      this.templates.set([]);
    });
  }

  ngOnInit(): void {
    this.load();
  }

  protected parseCanvas(def: string | null | undefined): TemplateCanvasData | null {
    return parseTemplateCanvas(def);
  }

  protected numericOf(val: number | string | null | undefined): number {
    return adminNumeric(val);
  }

  protected displayName(item: CatalogViewModel): string {
    return this.i18n.locale() === 'ar' ? item.arabic || item.english : item.english || item.arabic;
  }

  protected selectValue(event: Event): string {
    return (event.target as HTMLSelectElement).value;
  }

  protected numInput(event: Event): number {
    const v = Number((event.target as HTMLInputElement).value);
    return Number.isFinite(v) ? v : 0;
  }

  protected asSlotKind(value: string): TemplateElementKind {
    return (TEMPLATE_ELEMENT_KINDS as readonly string[]).includes(value)
      ? (value as TemplateElementKind)
      : 'placeholder';
  }

  protected slotKindKey(kind: TemplateElementKind): MessageKey {
    return `admin-catalog.slot_${kind}` as MessageKey;
  }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set(false);
    const sub = this.catalog.list().subscribe({
      next: (all) => {
        this.templates.set(all.filter((item) => item.kind === 'template'));
        this.loading.set(false);
      },
      error: () => {
        this.templates.set([]);
        this.loadError.set(true);
        this.loading.set(false);
      },
    });
    this.track(sub);
  }

  protected openCreate(): void {
    this.resetEditor();
    this.editingItem.set(null);
    this.canvasId.set(generateUuid());
    this.slots.set([
      {
        id: generateUuid(),
        kind: 'placeholder',
        x: 40,
        y: 40,
        width: 720,
        height: 660,
        layer: 0,
      },
      {
        id: generateUuid(),
        kind: 'text',
        x: 40,
        y: 740,
        width: 720,
        height: 330,
        layer: 1,
      },
    ]);
    this.form.reset({
      english: '',
      arabic: '',
      width: '800',
      height: '1132',
      background: '',
      published: true,
    });
    this.editorModal().open();
  }

  protected openEdit(item: CatalogViewModel): void {
    this.resetEditor();
    this.editingItem.set(item);
    const parsed = parseTemplateCanvas(item.definition);
    this.canvasId.set(parsed?.id ?? generateUuid());
    this.canvasExtra.set(parsed?.extra ?? {});
    this.slots.set(parsed?.elements ?? []);
    this.form.reset({
      english: item.english,
      arabic: item.arabic,
      width: String(parsed?.width ?? 800),
      height: String(parsed?.height ?? 1132),
      background: parsed?.background ?? '',
      published: item.published,
    });
    this.editorModal().open();
  }

  protected addSlot(): void {
    this.slots.update((list) => [
      ...list,
      {
        id: generateUuid(),
        kind: 'placeholder',
        x: 60,
        y: 60,
        width: 300,
        height: 300,
        layer: list.length,
      },
    ]);
  }

  protected updateSlot(index: number, patch: Partial<TemplateSlotData>): void {
    this.slots.update((list) =>
      list.map((slot, i) => (i === index ? { ...slot, ...patch } : slot)),
    );
  }

  protected removeSlot(index: number): void {
    this.slots.update((list) => list.filter((_, i) => i !== index));
  }

  protected saveEditor(): void {
    if (this.saving()) return;
    this.editorError.set('');
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.editorError.set(this.i18n.t('admin-catalog.validationDefinitionInvalid'));
      return;
    }
    const canvasData: TemplateCanvasData = {
      id: this.canvasId(),
      width: Number(this.form.controls.width.value) || 0,
      height: Number(this.form.controls.height.value) || 0,
      background: this.form.controls.background.value.trim() || null,
      elements: this.slots(),
      extra: this.canvasExtra(),
    };
    const errorCode = validateTemplateCanvas(canvasData);
    if (errorCode) {
      this.editorError.set(
        this.i18n.t(
          errorCode === 'forbidden-private-ref'
            ? 'admin-catalog.templatesForbiddenRef'
            : errorCode === 'too-large'
              ? 'admin-catalog.validationDefinitionTooLarge'
              : 'admin-catalog.templatesInvalidBounds',
        ),
      );
      return;
    }

    const editing = this.editingItem();
    const payload = {
      kind: 'template',
      english: this.form.controls.english.value.trim(),
      arabic: this.form.controls.arabic.value.trim(),
      definition: serializeTemplateCanvas(canvasData),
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
    if (item.published) {
      this.unpublishModal().open();
    } else {
      this.confirmToggle();
    }
  }

  protected confirmToggle(): void {
    const item = this.toggleTarget();
    if (!item || this.busyId()) return;
    const nextPublished = !item.published;
    this.busyId.set(item.id);
    const sub = this.catalog
      .update(item.id, {
        kind: 'template',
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
    this.canvasExtra.set({});
    this.slots.set([]);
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
