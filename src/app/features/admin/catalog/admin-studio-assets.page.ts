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
  parseStudioElement,
  serializeStudioElement,
  STUDIO_ANIMATIONS,
  type CatalogViewModel,
  type StudioAnimation,
  type StudioAssetKind,
} from '@domains/admin/index';
import { Choice, Field, type Option } from '@shared/forms/fields';
import { Button } from '@shared/ui/buttons';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';
import { generateUuid } from '@shared/utils/uuid';
import { hexColorValidator, trimmedTextValidator } from '@shared/utils/validators';

const PRIMITIVE_PRESETS: Readonly<Record<'frame' | 'sticker' | 'decoration', readonly string[]>> = {
  frame: ['ellipse', 'rectangle'],
  sticker: ['heart', 'star', 'diamond', 'triangle', 'ellipse', 'rectangle'],
  decoration: ['star', 'heart', 'diamond', 'triangle', 'ellipse', 'rectangle'],
};

@Component({
  selector: 'oc-admin-studio-assets-page',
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
    <div class="oc-stack admin-page" [attr.data-testid]="'admin-assets-' + kind()">
      <header class="oc-row oc-between">
        <div class="oc-stack heading-group">
          <h1>{{ titleKey() | t }}</h1>
          <p class="lead">{{ subtitleKey() | t }}</p>
        </div>
        <div class="oc-row actions">
          <button ocButton data-testid="admin-asset-create-btn" (click)="openCreate()">
            <svg lucidePlus [size]="16" aria-hidden="true"></svg>
            {{ 'admin-catalog.assetsCreateAction' | t }}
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
      } @else if (!assets().length) {
        <oc-state state="empty" [label]="'admin-catalog.emptyTitle' | t" />
      } @else {
        <div class="assets-grid" data-testid="admin-assets-grid">
          @for (item of assets(); track item.id) {
            <article class="oc-panel oc-stack asset-card" [class.unpublished]="!item.published">
              @if (kind() === 'background') {
                <div
                  class="bg-swatch"
                  [style.background]="safeHex(item.definition ?? '', '#FFF5E3')"
                >
                  <code dir="ltr" class="swatch-label">{{ item.definition || '#FFF5E3' }}</code>
                </div>
              } @else {
                @let el = parseElement(item.definition);
                <div class="element-preview">
                  <div
                    class="primitive-glyph"
                    [attr.data-kind]="el.kind"
                    [attr.data-icon]="el.icon"
                    [style.color]="el.color"
                  >
                    @if (el.kind !== 'frame') {
                      <span>{{ glyphFor(el.icon) }}</span>
                    }
                  </div>
                </div>
              }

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
        (editingItem() ? 'admin-catalog.assetsEditTitle' : 'admin-catalog.assetsCreateTitle') | t
      "
      [closeLabel]="'common.close' | t"
      (closed)="resetEditor()"
    >
      <form class="oc-stack editor-form" [formGroup]="form" (ngSubmit)="saveEditor()" novalidate>
        @if (editorError()) {
          <oc-notice tone="danger">{{ editorError() }}</oc-notice>
        }

        <oc-field
          id="asset-en"
          dir="ltr"
          [label]="'admin-catalog.fieldEnglish' | t"
          [control]="form.controls.english"
          [required]="true"
          [maxLength]="120"
        />
        <oc-field
          id="asset-ar"
          dir="rtl"
          [label]="'admin-catalog.fieldArabic' | t"
          [control]="form.controls.arabic"
          [required]="true"
          [maxLength]="120"
        />

        <div class="oc-row color-row">
          <oc-field
            id="asset-color"
            dir="ltr"
            [label]="'admin-catalog.assetsColorLabel' | t"
            [control]="form.controls.color"
            [required]="true"
            [maxLength]="7"
          />
          <input
            type="color"
            class="color-picker"
            [attr.aria-label]="'admin-catalog.assetsColorLabel' | t"
            [value]="safeHex(form.controls.color.value, '#794B36')"
            (input)="pickColor($event)"
          />
        </div>

        @if (kind() !== 'background') {
          <oc-field
            id="asset-icon"
            dir="ltr"
            [label]="'admin-catalog.assetsIconLabel' | t"
            [help]="'admin-catalog.assetsIconHelp' | t"
            [control]="form.controls.icon"
            [required]="true"
            [maxLength]="32"
          />

          <div class="oc-row preset-row">
            @for (preset of iconPresets(); track preset) {
              <button
                type="button"
                class="oc-chip"
                [attr.aria-pressed]="form.controls.icon.value === preset"
                (click)="form.controls.icon.setValue(preset)"
              >
                <code dir="ltr">{{ preset }}</code>
              </button>
            }
          </div>

          <oc-field
            id="asset-animation"
            type="select"
            [label]="'admin-catalog.assetsAnimationLabel' | t"
            [control]="form.controls.animation"
            [options]="animationOptions()"
          />

          <div class="element-preview">
            <div
              class="primitive-glyph"
              [attr.data-kind]="kind()"
              [attr.data-icon]="form.controls.icon.value"
              [style.color]="safeHex(form.controls.color.value, '#794B36')"
            >
              @if (kind() !== 'frame') {
                <span>{{ glyphFor(form.controls.icon.value) }}</span>
              }
            </div>
          </div>
        } @else {
          <div class="bg-swatch" [style.background]="safeHex(form.controls.color.value, '#FFF5E3')">
            <code dir="ltr" class="swatch-label">{{ form.controls.color.value }}</code>
          </div>
        }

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
    .card-actions,
    .preset-row {
      gap: var(--s2);
      flex-wrap: wrap;
    }
    .assets-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 16rem), 1fr));
      gap: var(--s4);
    }
    .asset-card {
      gap: var(--s3);
    }
    .asset-card.unpublished {
      opacity: 0.8;
    }
    .bg-swatch {
      block-size: 7rem;
      border-radius: var(--r12);
      border: 1px solid var(--border);
      display: grid;
      place-items: center;
    }
    .swatch-label {
      padding: 0.2rem 0.6rem;
      border-radius: var(--r8);
      background: rgb(255 255 255 / 85%);
      color: #222;
      font-size: 0.82rem;
    }
    .element-preview {
      block-size: 7rem;
      border-radius: var(--r12);
      border: 1px solid var(--border);
      background: var(--surface-alt);
      display: grid;
      place-items: center;
    }
    .primitive-glyph {
      inline-size: 4rem;
      block-size: 4rem;
      display: grid;
      place-items: center;
      font-size: 2.25rem;
      line-height: 1;
    }
    .primitive-glyph[data-kind='frame'] {
      border: 4px solid currentColor;
      border-radius: var(--r8);
    }
    .primitive-glyph[data-kind='frame'][data-icon='ellipse'] {
      border-radius: 50%;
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
export class AdminStudioAssetsPage implements OnInit, OnDestroy {
  private readonly catalog = inject(AdminCatalogDomain);
  private readonly route = inject(ActivatedRoute);
  private readonly lifecycle = inject(Lifecycle);
  private readonly i18n = inject(I18n);

  private readonly editorModal = viewChild.required<Modal>('editorModal');
  private readonly unpublishModal = viewChild.required<Modal>('unpublishModal');

  protected readonly kind = signal<StudioAssetKind>('frame');
  protected readonly assets = signal<readonly CatalogViewModel[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly busyId = signal('');
  protected readonly feedbackMessage = signal('');
  protected readonly feedbackTone = signal<'success' | 'danger' | 'warning' | 'info'>('info');

  protected readonly editingItem = signal<CatalogViewModel | null>(null);
  protected readonly toggleTarget = signal<CatalogViewModel | null>(null);
  protected readonly elementId = signal(generateUuid());
  protected readonly elementCoords = signal({ x: 320, y: 480, width: 160, height: 160, layer: 8 });
  protected readonly elementExtra = signal<Readonly<Record<string, unknown>>>({});
  protected readonly editorError = signal('');
  protected readonly saving = signal(false);

  protected readonly titleKey = computed<MessageKey>(() => {
    switch (this.kind()) {
      case 'frame':
        return 'admin-catalog.assetsFramesTitle';
      case 'sticker':
        return 'admin-catalog.assetsStickersTitle';
      case 'decoration':
        return 'admin-catalog.assetsDecorationsTitle';
      case 'background':
        return 'admin-catalog.assetsBackgroundsTitle';
    }
  });

  protected readonly subtitleKey = computed<MessageKey>(() => {
    switch (this.kind()) {
      case 'frame':
        return 'admin-catalog.assetsFramesSubtitle';
      case 'sticker':
        return 'admin-catalog.assetsStickersSubtitle';
      case 'decoration':
        return 'admin-catalog.assetsDecorationsSubtitle';
      case 'background':
        return 'admin-catalog.assetsBackgroundsSubtitle';
    }
  });

  protected readonly iconPresets = computed<readonly string[]>(() => {
    const k = this.kind();
    return k === 'background' ? [] : PRIMITIVE_PRESETS[k];
  });

  protected readonly animationOptions = computed<readonly Option[]>(() => [
    { value: '', label: this.i18n.t('admin-catalog.assetsAnimationNone') },
    ...STUDIO_ANIMATIONS.map((a) => ({
      value: a,
      label: this.i18n.t(`admin-catalog.assetsAnim_${a}` as MessageKey),
    })),
  ]);

  protected readonly form = new FormGroup({
    english: new FormControl('', {
      nonNullable: true,
      validators: [trimmedTextValidator(120, true)],
    }),
    arabic: new FormControl('', {
      nonNullable: true,
      validators: [trimmedTextValidator(120, true)],
    }),
    color: new FormControl('#794B36', {
      nonNullable: true,
      validators: [trimmedTextValidator(7, true), hexColorValidator()],
    }),
    icon: new FormControl('ellipse', {
      nonNullable: true,
      validators: [trimmedTextValidator(32, false)],
    }),
    animation: new FormControl('', { nonNullable: true }),
    published: new FormControl(true, { nonNullable: true }),
  });

  private readonly subs = new Set<Subscription>();
  private readonly unregister: () => void;

  constructor() {
    this.unregister = this.lifecycle.register(() => {
      this.cancelSubs();
      this.assets.set([]);
    });
  }

  ngOnInit(): void {
    const sub = this.route.data.subscribe((data) => {
      const k = data['catalogKind'];
      const valid: StudioAssetKind =
        k === 'sticker' || k === 'decoration' || k === 'background' ? k : 'frame';
      this.kind.set(valid);
      this.load();
    });
    this.track(sub);
  }

  protected parseElement(def: string | null | undefined) {
    const k = this.kind();
    return parseStudioElement(k === 'background' ? 'frame' : k, def);
  }

  protected glyphFor(icon: string): string {
    switch (icon) {
      case 'heart':
        return '♥';
      case 'star':
        return '★';
      case 'diamond':
        return '◆';
      case 'triangle':
        return '▲';
      case 'ellipse':
        return '●';
      case 'rectangle':
        return '■';
      default:
        return '✦';
    }
  }

  protected safeHex(val: string, fallback: string): string {
    return HEX_COLOR_RE.test(val.trim()) ? val.trim() : fallback;
  }

  protected pickColor(event: Event): void {
    this.form.controls.color.setValue((event.target as HTMLInputElement).value.toUpperCase());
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
    const targetKind = this.kind();
    const sub = this.catalog.list().subscribe({
      next: (all) => {
        this.assets.set(all.filter((item) => item.kind === targetKind));
        this.loading.set(false);
      },
      error: () => {
        this.assets.set([]);
        this.loadError.set(true);
        this.loading.set(false);
      },
    });
    this.track(sub);
  }

  protected openCreate(): void {
    this.resetEditor();
    this.editingItem.set(null);
    const k = this.kind();
    this.elementId.set(generateUuid());
    this.elementCoords.set({ x: 320, y: 480, width: 160, height: 160, layer: 8 });
    this.form.reset({
      english: '',
      arabic: '',
      color: k === 'background' ? '#FFF5E3' : '#794B36',
      icon: k === 'frame' ? 'ellipse' : k === 'sticker' ? 'heart' : 'star',
      animation: '',
      published: true,
    });
    this.editorModal().open();
  }

  protected openEdit(item: CatalogViewModel): void {
    this.resetEditor();
    this.editingItem.set(item);
    const k = this.kind();
    if (k === 'background') {
      this.form.reset({
        english: item.english,
        arabic: item.arabic,
        color: this.safeHex(item.definition ?? '', '#FFF5E3'),
        icon: '',
        animation: '',
        published: item.published,
      });
    } else {
      const parsed = parseStudioElement(k, item.definition);
      this.elementId.set(parsed.id);
      this.elementCoords.set({
        x: parsed.x,
        y: parsed.y,
        width: parsed.width,
        height: parsed.height,
        layer: parsed.layer,
      });
      this.elementExtra.set(parsed.extra);
      this.form.reset({
        english: item.english,
        arabic: item.arabic,
        color: parsed.color,
        icon: parsed.icon,
        animation: parsed.animation ?? '',
        published: item.published,
      });
    }
    this.editorModal().open();
  }

  protected saveEditor(): void {
    if (this.saving()) return;
    this.editorError.set('');
    this.form.markAllAsTouched();
    const k = this.kind();
    const iconVal = this.form.controls.icon.value.trim();
    if (
      this.form.invalid ||
      (k !== 'background' && (!iconVal || iconVal.length > 32 || /[<>]/.test(iconVal)))
    ) {
      this.editorError.set(this.i18n.t('admin-catalog.validationDefinitionInvalid'));
      return;
    }

    let definition: string;
    if (k === 'background') {
      definition = this.form.controls.color.value.trim();
    } else {
      const anim = this.form.controls.animation.value;
      const coords = this.elementCoords();
      definition = serializeStudioElement({
        id: this.elementId(),
        kind: k,
        x: coords.x,
        y: coords.y,
        width: coords.width,
        height: coords.height,
        layer: coords.layer,
        icon: iconVal,
        color: this.form.controls.color.value.trim(),
        animation: (STUDIO_ANIMATIONS as readonly string[]).includes(anim)
          ? (anim as StudioAnimation)
          : null,
        extra: this.elementExtra(),
      });
    }

    const editing = this.editingItem();
    const payload = {
      kind: k,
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
    this.elementExtra.set({});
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
