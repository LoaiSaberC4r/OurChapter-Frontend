import { present } from './model';
import { Component, type ElementRef, computed, signal, viewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  LucideScan,
  LucideUndo2,
  LucideRedo2,
  LucidePlus,
  LucideLayers,
  LucideTrash2,
  LucideCopy,
  LucideType,
  LucideImages,
  LucideShapes,
  LucideQrCode,
  LucideMail,
  LucideBookOpen,
} from '@lucide/angular';
import { FeatureAvailabilityService } from '@core/features/feature-availability';
import { TranslatePipe } from '@core/i18n/i18n';
import { LiveResource } from '@core/realtime/live-resource';
import { SessionCoordinator } from '@core/auth/session';
import { Jobs, type JobResult } from '@core/operations/jobs';
import {
  MediaPickerDialogComponent,
  VoiceRecorderComponent,
  UploadCenterComponent,
} from '@features/media/index';
import type { VoiceRecordingResult, MediaAssetRef, MediaFilterKind } from '@domains/media/index';
import { Modal } from '@shared/ui/modal';
import { ToastService } from '@shared/ui/feedback';
import { ScrollAwaken } from '@shared/motion/scroll-awaken';
import { LivingText } from '@shared/typography/living-text';
import { BookWorldEmblem } from './book-world-emblem';
import { Scene, Picture, Cover, resolveCanvasFont, type TransformHandle } from './scene';
import { Draft } from './draft';
import {
  element,
  blank,
  clamp,
  uid,
  same,
  reordered,
  updateChapter,
  reorderChapter,
  movePages,
  separate,
  panoramaPages,
  type Panorama,
  type Canvas,
  type Schema,
  type Item,
  type Style,
  type Design,
} from './model';
import { QrDesigner } from './qr';
import { isValidPdfBlob } from './print';

interface PointerEventPayload {
  page: string;
  element: string | null;
  x: number;
  y: number;
  author?: string | null;
}

interface RegenSession {
  scope: 'page' | 'photos' | 'chapter' | 'layout' | 'cover' | 'theme';
  baseVersion: number;
  jobId: string;
  state: JobResult['outcome'] | 'idle';
  proposals: Schema['Proposals'] | null;
  choiceIndex: number;
  previewPage: number;
}

interface SizePlan {
  size: string;
  landscape: boolean;
  baseVersion: number;
  previewJobId: string;
  previewState: JobResult['outcome'] | 'idle';
  previewWarning: string | null;
  pdfUrl: string;
  releasePdf?: () => void;
}

interface PrivateTemplate {
  id: string;
  count: number;
  slots: {
    kind: string;
    x: number;
    y: number;
    width: number;
    height: number;
    rotation?: number;
    style?: Style;
  }[];
}

@Component({
  selector: 'oc-studio',
  providers: [LiveResource],
  imports: [
    FormsModule,
    Scene,
    Picture,
    Cover,
    Modal,
    TranslatePipe,
    RouterLink,
    MediaPickerDialogComponent,
    VoiceRecorderComponent,
    UploadCenterComponent,
    QrDesigner,
    LucideScan,
    LucideUndo2,
    LucideRedo2,
    LucidePlus,
    LucideLayers,
    LucideTrash2,
    LucideCopy,
    LucideType,
    LucideImages,
    LucideShapes,
    LucideQrCode,
    LucideMail,
    LucideBookOpen,
    ScrollAwaken,
    LivingText,
    BookWorldEmblem,
  ],
  templateUrl: './studio.html',
  styleUrl: './studio.scss',
  host: {
    '(window:keydown)': 'key($event)',
    '(window:beforeunload)': 'before($event)',
    '(window:resize)': 'onResize()',
  },
})
export class Studio extends Draft {
  readonly auth = inject(SessionCoordinator);
  private readonly jobs = inject(Jobs);
  private readonly toast = inject(ToastService);
  private readonly arrival = this.router.currentNavigation()?.extras.state;
  private reviewOpenedFromArrival = false;

  protected override onLoaded(book: Schema['BookView']) {
    const position = this.arrival?.['position'];
    if (
      this.arrival?.['version'] === +book.version &&
      typeof position === 'number' &&
      Number.isSafeInteger(position) &&
      book.design.pages[position]
    )
      this.selectPage(position);
    this.syncSizeDraft();
    if (this.arrival?.['openReview'] === true && !book.final && !this.reviewOpenedFromArrival) {
      this.reviewOpenedFromArrival = true;
      this.review();
    }
  }

  readonly wide = signal(typeof window !== 'undefined' ? window.innerWidth >= 1440 : true);
  onResize() {
    this.wide.set(window.innerWidth >= 1440);
  }
  readonly textEditor = viewChild<ElementRef<HTMLTextAreaElement>>('studioTextInput');
  readonly transformLabel = signal<string | null>(null);
  rounded(value: number | string | null | undefined): number {
    const n = Number(value ?? 0);
    return Number.isFinite(n) ? Math.round(n) : 0;
  }
  adjustFontSize(delta: number) {
    const e = this.selected();
    if (!e || e.style?.locked) return;
    const next = clamp(Math.round(+(e.fontSize ?? 18) + delta), 8, 512);
    this.setItem({ fontSize: next });
  }
  centerSelected() {
    const p = this.page(),
      e = this.selected();
    if (!p || !e || e.panorama || e.style?.locked) return;
    this.setItem({
      x: Math.round((+p.width - +e.width) / 2),
      y: Math.round((+p.height - +e.height) / 2),
    });
  }
  onDoubleTap(item: Item) {
    this.pick(item);
    if (['text', 'date', 'note'].includes(item.kind)) {
      setTimeout(() => {
        const el = this.textEditor()?.nativeElement;
        if (el) {
          el.focus();
          el.select();
        }
      }, 0);
    }
  }
  readonly showStartPanel = computed(
    () =>
      !this.focus() &&
      (this.panel() === 'insert' || this.panel() === 'assets' || (this.wide() && !!this.panel())),
  );
  readonly endPanel = computed(() => {
    if (this.focus() || !this.panel()) return '';
    if (this.panel() === 'insert' || this.panel() === 'assets') return this.wide() ? 'edit' : '';
    return this.panel();
  });

  readonly invalid = computed(() =>
    this.warnings().some((w) => w.code === 'media.missing' || w.code === 'qr.invalid'),
  );
  readonly mediaCheckOk = computed(() => !this.warnings().some((w) => w.code === 'media.missing'));
  readonly qrCheckOk = computed(() => !this.warnings().some((w) => w.code === 'qr.invalid'));
  readonly layoutCheckOk = computed(
    () =>
      !this.warnings().some((w) =>
        ['canvas.bounds', 'canvas.overlap', 'print.resolution', 'text.overflow'].includes(w.code),
      ),
  );

  layer(l: Item) {
    this.pick(l);
    this.panel.set('layers');
  }
  removeAttachment(i: number) {
    this.setItem({ attachments: this.selected()?.attachments?.filter((a, n) => n !== i) });
  }
  slider(key: string) {
    const item = this.cropDraft() ?? this.selected();
    const s = item?.style;
    return key === 'panX'
      ? (s?.panX ?? 0.5)
      : key === 'panY'
        ? (s?.panY ?? 0.5)
        : key === 'radius'
          ? (s?.radius ?? 0)
          : (s?.zoom ?? 1);
  }
  adjust(key: string, value: number) {
    if (this.cropActive()) {
      this.cropDraft.update((item) =>
        item ? { ...item, style: { ...item.style, [key]: value } } : null,
      );
      this.applyCropTentative();
    } else {
      this.style({ [key]: value });
    }
  }
  locate(id: string) {
    const index = present(this.work()).pages.findIndex((p) =>
      p.elements.some((e) => e.id === id || e.media === id),
    );
    if (index < 0) return;
    this.selectPage(index);
    this.selection.set([id]);
    this.panel.set('edit');
  }

  readonly picker = viewChild.required(MediaPickerDialogComponent);
  readonly panel = signal('insert');
  readonly focus = signal(false);
  readonly index = signal(0);
  readonly page = computed(() => this.work()?.pages[this.index()]);
  readonly selection = signal<string[]>([]);
  readonly multi = signal(false);
  readonly selected = computed(() =>
    this.page()?.elements.find((e) => e.id === this.selection()[0]),
  );
  readonly layers = computed(() =>
    [...(this.page()?.elements ?? [])].sort((a, b) => +b.layer - +a.layer),
  );
  readonly zoom = signal(100);
  readonly ratio = signal(false);
  readonly placement = signal('insert');
  readonly allowed = signal<Exclude<MediaFilterKind, 'all'>[]>(['photo', 'audio', 'video']);
  readonly warnings = signal<Schema['Warning'][]>([]);
  readonly reviewed = signal(false);
  readonly final = signal(false);
  readonly source = signal<Schema['RefreshPreview'] | null>(null);
  readonly fields = signal<string[]>([]);
  readonly applicable = computed(() => [
    ...new Set(
      this.source()
        ?.current.elements.map((e) => e.sourceField)
        .filter((x): x is string => !!x),
    ),
  ]);
  readonly assets = signal<Schema['CatalogView'][]>([]);
  readonly themes = computed(() => this.assets().filter((c) => c.kind === 'theme'));
  readonly fontOptions = computed(() => {
    const allowed = ['serif', 'sans-serif', 'monospace'] as const;
    const published = this.assets().filter(
      (c) =>
        c.kind === 'font' &&
        c.published &&
        allowed.includes(c.definition as (typeof allowed)[number]),
    );
    const locale = this.i.locale();
    const labelByValue = new Map<string, string>();
    for (const item of published) {
      const value = item.definition as string;
      if (!labelByValue.has(value)) {
        labelByValue.set(
          value,
          locale === 'ar' ? item.arabic || item.english : item.english || item.arabic,
        );
      }
    }
    return allowed.map((value) => ({
      value,
      label: labelByValue.get(value) ?? this.i.t(`books.${value}`),
      family: resolveCanvasFont(value),
    }));
  });
  readonly photos = signal<readonly Schema['AssetInfo'][]>([]);
  readonly swatches = ['#181436', '#4f46e5', '#b45309', '#be123c', '#1f6f54', '#f5efe6'];
  readonly audioIcons = [
    { id: 'mic', key: 'books.iconMic', symbol: '🎙' },
    { id: 'music', key: 'books.iconMusic', symbol: '♫' },
    { id: 'heart', key: 'books.iconHeart', symbol: '♥' },
    { id: 'star', key: 'books.iconStar', symbol: '★' },
    { id: 'wave', key: 'books.iconWave', symbol: '≈' },
  ] as const;
  readonly strip = computed(() => {
    const start = Math.max(0, this.index() - 6);
    return (
      this.work()
        ?.pages.slice(start, start + 14)
        .map((page, i) => ({ page, i: start + i })) ?? []
    );
  });

  // Snap guides during drag
  readonly snapX = signal(false);
  readonly snapY = signal(false);

  // Tentative interactive crop mode (20L)
  readonly cropActive = signal(false);
  readonly cropDraft = signal<Item | null>(null);
  readonly cropPreset = signal<'free' | 'square' | 'portrait' | 'landscape'>('free');
  beginCrop() {
    const sel = this.selected();
    if (!sel || (sel.kind !== 'photo' && sel.kind !== 'video')) return;
    this.cropDraft.set({ ...sel, style: { ...sel.style } });
    this.cropActive.set(true);
    this.cropPreset.set('free');
  }
  setCropPreset(preset: 'free' | 'square' | 'portrait' | 'landscape') {
    const item = this.cropDraft() ?? this.selected();
    if (!item) return;
    if (!this.cropActive()) this.beginCrop();
    this.cropPreset.set(preset);
    const w = +item.width;
    const h =
      preset === 'square'
        ? w
        : preset === 'portrait'
          ? Math.round((w * 5) / 4)
          : preset === 'landscape'
            ? Math.round((w * 9) / 16)
            : +item.height;
    this.cropDraft.update((d) =>
      d
        ? {
            ...d,
            height: clamp(h, 40, +(this.page()?.height ?? 1132)),
            style: { ...d.style, fit: 'cover' },
          }
        : null,
    );
    this.applyCropTentative();
  }
  toggleCropStyle(patch: Partial<Style>) {
    if (this.cropActive()) {
      this.cropDraft.update((d) => (d ? { ...d, style: { ...d.style, ...patch } } : null));
      this.applyCropTentative();
    } else {
      this.style(patch);
    }
  }
  private applyCropTentative() {
    const p = this.page(),
      draft = this.cropDraft();
    if (!p || !draft) return;
    this.tentative.set({
      ...p,
      elements: p.elements.map((e) => (e.id === draft.id ? draft : e)),
    });
  }
  applyCrop() {
    const draft = this.cropDraft();
    if (!draft) return;
    this.cropActive.set(false);
    this.cropDraft.set(null);
    this.tentative.set(null);
    this.setItem({ height: draft.height, style: draft.style });
  }
  cancelCrop() {
    this.cropActive.set(false);
    this.cropDraft.set(null);
    this.tentative.set(null);
  }

  // Private local templates (in-memory only — personal payloads stripped!)
  readonly privateTemplates = signal<PrivateTemplate[]>([]);
  savePrivateTemplate() {
    const p = this.page();
    if (!p || !p.elements.length) return;
    const slots = p.elements
      .filter((e) => !e.panorama && e.kind !== 'note' && e.kind !== 'qr')
      .map((e) => ({
        kind: e.kind,
        x: +e.x,
        y: +e.y,
        width: +e.width,
        height: +e.height,
        rotation: +(e.rotation ?? 0),
        style: e.style
          ? { fit: e.style.fit, radius: e.style.radius, shadow: e.style.shadow }
          : undefined,
      }));
    if (!slots.length) return;
    this.privateTemplates.update((all) => [
      { id: uid(), count: slots.length, slots },
      ...all.slice(0, 7),
    ]);
  }
  applyPrivateTemplate(tpl: PrivateTemplate) {
    const p = this.page();
    if (!p) return;
    const existingMedia = p.elements.filter((e) => e.media).map((e) => e.media);
    const existingText = p.elements.filter((e) => e.kind === 'text').map((e) => e.text ?? '');
    let mIdx = 0;
    let tIdx = 0;
    const nextElements: Item[] = tpl.slots.map((s, layer) => {
      const base = element(s.kind, p);
      return {
        ...base,
        x: s.x,
        y: s.y,
        width: s.width,
        height: s.height,
        rotation: s.rotation ?? 0,
        layer,
        style: { ...base.style, ...s.style },
        media:
          s.kind === 'photo' || s.kind === 'video'
            ? (existingMedia[mIdx++] ?? undefined)
            : undefined,
        text: s.kind === 'text' ? (existingText[tIdx++] ?? '') : undefined,
      };
    });
    this.patch({ elements: nextElements });
    this.selection.set([]);
  }

  // Cover title/date visibility helpers (22R)
  readonly isCoverPage = computed(() => !!this.page()?.details?.coverSide);
  readonly hasCoverTitle = computed(
    () => !!this.page()?.elements.some((e) => e.kind === 'text' && !e.style?.hidden),
  );
  readonly hasCoverDate = computed(
    () => !!this.page()?.elements.some((e) => e.kind === 'date' && !e.style?.hidden),
  );
  toggleCoverField(kind: 'text' | 'date', show: boolean) {
    const p = this.page();
    if (!p) return;
    const existing = p.elements.find((e) => e.kind === kind);
    if (existing) {
      this.patch({
        elements: p.elements.map((e) =>
          e.id === existing.id ? { ...e, style: { ...e.style, hidden: !show } } : e,
        ),
      });
    } else if (show) {
      if (kind === 'text') this.add('text', undefined, this.work()?.title ?? '');
      else this.add('date');
    }
  }

  // Chapter page lookup (22C)
  chapterPages(chapterId: string) {
    return (
      this.work()
        ?.pages.map((page, i) => ({ page, i }))
        .filter((x) => x.page.details?.chapterId === chapterId) ?? []
    );
  }

  // Workstream D: Local copy from conflict
  readonly localCopyId = signal('');
  copyLocalWork() {
    const d = this.work();
    if (!d || this.io.busy()) return;
    this.send(
      this.commands.prepare('POST /api/v1/books', {
        body: {
          design: {
            ...d,
            title: `${d.title} (${this.i.t('books.mine')})`.slice(0, 200),
          },
        },
      }),
      (receipt) => {
        this.localCopyId.set(receipt.id);
      },
    );
  }

  // Workstream B1: Existing-book Regeneration
  readonly features = inject(FeatureAvailabilityService);
  readonly generationEnabled = computed(() => this.features.isEnabled('generation'));
  readonly generationDisabled = computed(() => this.features.isConfirmedDisabled('generation'));
  readonly generationUnavailable = computed(() => this.features.state() === 'error');
  readonly generationChecking = computed(
    () => this.features.state() === 'unknown' || this.features.state() === 'loading',
  );
  readonly pendingRegenJobs = signal<string[]>([]);
  readonly regen = signal<RegenSession | null>(null);
  readonly regenThemeId = signal('');
  readonly regenChoice = computed(() => {
    const r = this.regen();
    return r?.proposals?.choices[r.choiceIndex] ?? null;
  });
  readonly regenChangedCount = computed(() => {
    const current = this.work()?.pages ?? [];
    const proposed = this.regenChoice()?.design.pages ?? [];
    let count = Math.abs(current.length - proposed.length);
    const min = Math.min(current.length, proposed.length);
    for (let i = 0; i < min; i++) {
      if (!same(current[i], proposed[i])) count++;
    }
    return count;
  });
  readonly regenPreservedCount = computed(() => {
    const pages = this.work()?.pages ?? [];
    return pages.reduce(
      (sum, p) => sum + p.elements.filter((e) => e.style?.locked || e.panorama).length,
      0,
    );
  });
  readonly regenStale = computed(() => {
    const r = this.regen();
    return !!r && Number(this.book()?.version ?? 0) !== r.baseVersion;
  });

  openRegenerate() {
    this.panel.set('regenerate');
    void this.features.refresh({ deduplicate: true });
    this.io.read(
      this.api.request('GET /api/v1/books/generation/jobs', {}),
      (ids) => this.pendingRegenJobs.set(ids),
      'pendingRegen',
    );
  }

  retryGenerationAvailability() {
    void this.features.refresh();
  }

  startRegenerate(
    scope: 'page' | 'photos' | 'chapter' | 'layout' | 'cover' | 'theme',
    themeId?: string,
  ) {
    if (!this.generationEnabled()) {
      this.io.error.set(
        this.generationUnavailable()
          ? 'errors.featureAvailabilityError'
          : 'books.generationDisabled',
      );
      return;
    }
    const d = this.work(),
      p = this.page();
    if (!d || !p || this.book()?.final || this.conflict()) return;
    if (scope === 'chapter' && !p.details?.chapterId && !p.chapter) return;
    const chosenTheme = themeId ?? (this.regenThemeId() || this.themes()[0]?.id || undefined);
    if (scope === 'theme' && !chosenTheme) return;
    this.flush(() => {
      const freshBook = this.book();
      const freshDesign = this.work();
      const freshPage = this.page();
      if (!freshBook || !freshDesign || !freshPage) return;
      const baseVersion = Number(freshBook.version);
      this.panel.set('regenerate');
      this.regen.set({
        scope,
        baseVersion,
        jobId: '',
        state: 'pending',
        proposals: null,
        choiceIndex: 0,
        previewPage: this.index(),
      });
      this.send(
        this.commands.prepare('POST /api/v1/books/{id}/regeneration', {
          path: { id: this.id },
          body: {
            title: freshDesign.title || this.i.t('books.book'),
            strategy: 'completeJourney',
            size: freshDesign.size ?? 'A4',
            landscape: freshDesign.size === 'square' ? false : !!freshDesign.landscape,
            language: freshDesign.language ?? this.i.locale(),
            version: baseVersion,
            change: scope,
            page: scope === 'page' || scope === 'photos' ? freshPage.id : null,
            chapterId: scope === 'chapter' ? (freshPage.details?.chapterId ?? null) : null,
            chapter: scope === 'chapter' ? (freshPage.chapter ?? null) : null,
            theme: scope === 'theme' ? (chosenTheme ?? null) : null,
            styles: ['balanced', 'photoFirst'],
          },
        }),
        (receipt) => {
          this.regen.update((r) => (r ? { ...r, jobId: receipt.id, state: 'pending' } : null));
          this.watchRegeneration(receipt.id, baseVersion, scope);
        },
        (error) => {
          this.regen.set(null);
          if (error.code === 'feature.disabled') {
            this.io.error.set('books.generationDisabled');
          }
        },
      );
    });
  }

  resumeRegeneration(jobId: string) {
    const baseVersion = Number(this.book()?.version ?? 0);
    this.panel.set('regenerate');
    this.regen.set({
      scope: 'layout',
      baseVersion,
      jobId,
      state: 'pending',
      proposals: null,
      choiceIndex: 0,
      previewPage: this.index(),
    });
    this.watchRegeneration(jobId, baseVersion, 'layout');
  }

  private watchRegeneration(jobId: string, baseVersion: number, scope: RegenSession['scope']) {
    this.io.read(
      this.jobs.watch('generation', jobId),
      (res) => {
        this.regen.update((r) =>
          r && r.jobId === jobId ? { ...r, state: res.outcome, scope, baseVersion } : r,
        );
        if (res.outcome === 'completed' || res.outcome === 'partial') {
          this.io.read(
            this.api.request('GET /api/v1/books/generation/jobs/{id}/proposals', {
              path: { id: jobId },
            }),
            (proposals) => {
              this.regen.update((r) =>
                r && r.jobId === jobId
                  ? {
                      ...r,
                      proposals,
                      choiceIndex: 0,
                      previewPage: Math.min(
                        this.index(),
                        Math.max(0, (proposals.choices[0]?.design.pages.length ?? 1) - 1),
                      ),
                    }
                  : r,
              );
            },
            'regenProposals',
          );
        }
      },
      'regenJob',
    );
  }

  acceptRegeneration() {
    const r = this.regen();
    if (!r || !r.jobId || !r.proposals || this.regenStale() || this.io.busy()) return;
    this.send(
      this.commands.prepare('POST /api/v1/books/{id}/regeneration/{proposalId}/accept', {
        path: { id: this.id, proposalId: r.jobId },
        body: { index: r.choiceIndex },
      }),
      (receipt) => {
        this.live.acknowledge(Number(receipt.version));
        this.pendingRegenJobs.update((all) => all.filter((id) => id !== r.jobId));
        this.regen.set(null);
        this.panel.set('insert');
        this.refresh();
      },
    );
  }

  cancelRegeneration() {
    const r = this.regen();
    this.io.cancel('regenJob');
    this.io.cancel('regenProposals');
    if (r?.jobId && r.state === 'pending') {
      this.io.write(
        this.api.request('POST /api/v1/books/generation/jobs/{id}/cancel', {
          path: { id: r.jobId },
        }),
        () => {},
        () => {},
      );
    }
    this.regen.set(null);
    this.panel.set('insert');
  }

  // Workstream B2: Safe Book Size & Orientation Settings
  readonly sizePlan = signal<SizePlan | null>(null);
  readonly sizeDraft = signal('A4');
  readonly landscapeDraft = signal(false);
  readonly sizeChanged = computed(() => {
    const d = this.work();
    if (!d) return false;
    const curSize = d.size ?? 'A4';
    const nextSize = this.sizeDraft();
    const curLand = curSize === 'square' ? false : !!d.landscape;
    const nextLand = nextSize === 'square' ? false : this.landscapeDraft();
    return curSize !== nextSize || curLand !== nextLand;
  });
  readonly sizePreviewStale = computed(() => {
    const plan = this.sizePlan();
    return !!plan?.previewJobId && Number(this.book()?.version ?? 0) !== plan.baseVersion;
  });

  private syncSizeDraft() {
    const d = this.work() ?? this.book()?.design;
    if (!d) return;
    const sz = d.size ?? 'A4';
    this.sizeDraft.set(sz);
    this.landscapeDraft.set(sz === 'square' ? false : !!d.landscape);
  }

  openSizeSettings() {
    this.syncSizeDraft();
    this.cancelSizePreview(false);
    this.panel.set('settings');
  }

  setSizeChoice(size: string, landscape: boolean) {
    this.sizeDraft.set(size);
    this.landscapeDraft.set(size === 'square' ? false : landscape);
    this.cancelSizePreview(false);
  }

  queueSizePreview() {
    const d = this.work();
    if (!d || !this.sizeChanged() || this.book()?.final) return;
    const nextSize = this.sizeDraft();
    const nextLandscape = nextSize === 'square' ? false : this.landscapeDraft();
    // Empty book fast path: direct update with no preview required.
    if (!d.pages.length) {
      this.change({ size: nextSize, landscape: nextLandscape });
      this.panel.set('insert');
      return;
    }
    this.flush(() => {
      const b = this.book();
      if (!b || b.final) return;
      const baseVersion = Number(b.version);
      this.sizePlan.set({
        size: nextSize,
        landscape: nextLandscape,
        baseVersion,
        previewJobId: '',
        previewState: 'pending',
        previewWarning: null,
        pdfUrl: '',
      });
      this.send(
        this.commands.prepare('POST /api/v1/books/{id}/preview', {
          path: { id: this.id },
          body: { size: nextSize, landscape: nextLandscape, revision: baseVersion },
        }),
        (receipt) => {
          this.sizePlan.update((p) => (p ? { ...p, previewJobId: receipt.id } : null));
          this.io.read(
            this.jobs.watch('export', receipt.id),
            (res) => {
              const warning =
                'warning' in res.status && typeof res.status.warning === 'string'
                  ? res.status.warning
                  : null;
              this.sizePlan.update((p) =>
                p && p.previewJobId === receipt.id
                  ? { ...p, previewState: res.outcome, previewWarning: warning }
                  : p,
              );
              if (res.outcome === 'ready') {
                this.io.read(
                  this.api.request('GET /api/v1/exports/{id}/download', {
                    path: { id: receipt.id },
                    maxBytes: 250000000,
                  }),
                  (blob) => {
                    void isValidPdfBlob(blob).then((valid) => {
                      if (!valid) return;
                      const handle = this.media.createLocalPreview(blob);
                      this.sizePlan.update((p) => {
                        if (!p || p.previewJobId !== receipt.id) {
                          handle.release();
                          return p;
                        }
                        p.releasePdf?.();
                        return { ...p, pdfUrl: handle.url, releasePdf: () => handle.release() };
                      });
                    });
                  },
                  'sizePdf',
                );
              }
            },
            'sizePreview',
          );
        },
      );
    });
  }

  confirmSizeChange() {
    const b = this.book(),
      d = this.work(),
      plan = this.sizePlan();
    if (
      !b ||
      !d ||
      !plan ||
      plan.previewState !== 'ready' ||
      !plan.previewJobId ||
      this.sizePreviewStale() ||
      this.dirty() ||
      this.io.busy()
    )
      return;
    const resized: Design = { ...d, size: plan.size, landscape: plan.landscape };
    this.send(
      this.commands.prepare('PUT /api/v1/books/{id}/canvas', {
        path: { id: this.id },
        body: {
          version: b.version,
          design: resized,
          layoutPreview: plan.previewJobId,
        },
      }),
      (receipt) => {
        this.live.acknowledge(Number(receipt.version));
        plan.releasePdf?.();
        this.sizePlan.set(null);
        this.panel.set('insert');
        this.refresh();
      },
    );
  }

  cancelSizePreview(closePanel = true) {
    const plan = this.sizePlan();
    this.io.cancel('sizePreview');
    this.io.cancel('sizePdf');
    if (plan?.previewJobId) {
      this.io.write(
        this.api.request('DELETE /api/v1/exports/{id}', { path: { id: plan.previewJobId } }),
        () => {},
        () => {},
      );
    }
    plan?.releasePdf?.();
    this.sizePlan.set(null);
    if (closePanel) this.panel.set('insert');
  }

  readonly pointer = signal<PointerEventPayload | null>(null);
  readonly peer = computed(() => {
    const p = this.pointer();
    return this.live.state() === 'connected' &&
      this.live.people() !== 1 &&
      p?.page === this.page()?.id
      ? p
      : null;
  });
  private pointerExpiry?: ReturnType<typeof setTimeout>;
  private pointerSequence = 0;
  private resetPointer() {
    clearTimeout(this.pointerExpiry);
    this.pointerSequence++;
    this.pointer.set(null);
  }
  private showPeerPointer(p: PointerEventPayload | null) {
    clearTimeout(this.pointerExpiry);
    if (!p || p.page !== this.page()?.id || !(p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1)) {
      this.pointer.set(null);
      return;
    }
    this.pointer.set(p);
    this.pointerExpiry = setTimeout(() => this.pointer.set(null), 5000);
  }

  readonly tentative = signal<Canvas | null>(null);
  readonly properties = ['x', 'y', 'width', 'height', 'rotation'] as const;
  readonly qrOpen = signal(false);
  readonly qrVersions = signal<Record<string, number>>({});
  readonly qrUses = computed(() => {
    const id = this.selected()?.qr;
    if (!this.qrOpen() || !id) return 0;
    return (
      this.work()?.pages.reduce(
        (sum, p) => sum + p.elements.filter((e) => e.qr === id).length,
        0,
      ) ?? 0
    );
  });
  qrChanged({ id, revoked }: { id: string; revoked: boolean }) {
    if (this.inactive() || !this.work()) return;
    this.qrVersions.update((v) => ({ ...v, [id]: (v[id] ?? 0) + 1 }));
    if (!revoked) return;
    // Revocation cannot be undone. Keep unrelated history and retire all local placements.
    const active = (e: Item) => e.qr !== id;
    const without = (d: Design) => ({
      ...d,
      pages: d.pages.map((p) =>
        p.elements.some((e) => e.qr === id) ? { ...p, elements: p.elements.filter(active) } : p,
      ),
    });
    this.edit(without(present(this.work())));
    this.past.update((items) => items.map(without));
    this.future.update((items) => items.map(without));
    this.clipboard = this.clipboard.filter(active);
    this.selection.set([]);
  }
  readonly voiceOpen = signal(false);
  readonly recording = signal(false);
  readonly uploads = this.media.createUploadManager();
  readonly recordings = computed(() =>
    this.uploads
      .entries()
      .filter((x) => x.kind === 'audio' && x.status() === 'ready' && !!x.assetId()),
  );
  record(audio: VoiceRecordingResult) {
    void this.uploads.addFiles([audio.file], 'shared', { voiceSeconds: audio.durationSeconds });
  }
  useRecording(id: string | null, dialog: Modal) {
    if (!id || !this.page() || this.conflict() || this.inactive()) return;
    this.add('audio', id);
    dialog.close();
  }
  override async canDeactivate(): Promise<boolean> {
    if (this.recording() || this.uploads.hasActiveUploads()) {
      const ok = await this.dialog.confirm({
        title: this.i.t('books.record'),
        message: this.i.t('books.voiceLeave'),
        danger: true,
      });
      if (!ok) return false;
    }
    return super.canDeactivate();
  }
  private clipboard: Item[] = [];
  private pointerTime = 0;
  private drag?: {
    id: number;
    page: Canvas;
    x: number;
    y: number;
    scale: number;
    dx: number;
    dy: number;
  };
  private transform?: {
    id: number;
    page: Canvas;
    itemId: string;
    handle: TransformHandle;
    paperRect: DOMRect;
    scaleX: number;
    scaleY: number;
    startClientX: number;
    startClientY: number;
    orig: Item;
    startAngleDeg: number;
    nextPatch: Partial<Item> | null;
  };
  constructor() {
    super();
    const unsubPointer = this.live.onBookEvent('pointer', (_, payload) => {
      if (this.inactive()) return;
      this.showPeerPointer((payload as PointerEventPayload | null) ?? null);
    });
    this.destroy.onDestroy(() => {
      unsubPointer();
      this.stopGesture();
      clearTimeout(this.pointerExpiry);
      this.sizePlan()?.releasePdf?.();
      this.uploads.dispose();
    });
    this.io.read(
      this.cache.catalog(),
      (a) =>
        this.assets.set(
          a.filter(
            (c) =>
              !!c.definition &&
              c.published &&
              [
                'theme',
                'template',
                'sticker',
                'frame',
                'background',
                'decoration',
                'font',
              ].includes(c.kind),
          ),
        ),
      'catalog',
    );
    this.io.read(this.cache.photos(), (v) => this.photos.set(v.items), 'photos');
  }
  override clear() {
    super.clear();
    this.uploads.clearAll(true);
    this.qrVersions.set({});
    this.qrOpen.set(false);
    this.voiceOpen.set(false);
    this.closePanorama();
    this.cancelCrop();
    this.cancelSizePreview(false);
    this.regen.set(null);
    this.localCopyId.set('');
    this.recording.set(false);
    this.clipboard = [];
    this.source.set(null);
    this.stopGesture();
    this.resetPointer();
    this.photos.set([]);
    this.selection.set([]);
  }
  change(value: Partial<Design>, typing = false) {
    this.edit({ ...present(this.work()), ...value }, typing);
  }
  patch(value: Partial<Canvas>, typing = false) {
    this.change(
      {
        pages: present(this.work()).pages.map((p, i) =>
          i === this.index() ? { ...p, ...value } : p,
        ),
      },
      typing,
    );
  }
  setItem(patch: Partial<Item>, typing = false, unlock = false) {
    const selected = this.selected();
    if (!selected || selected.panorama || (selected.style?.locked && !unlock)) return;
    this.patch(
      {
        elements: present(this.page()).elements.map((e) =>
          e.id === selected.id ? { ...e, ...patch } : e,
        ),
      },
      typing,
    );
  }
  setLayerStyle(target: Item, s: Partial<Style>) {
    if (target.panorama) return;
    this.patch({
      elements: present(this.page()).elements.map((e) =>
        e.id === target.id ? { ...e, style: { ...e.style, ...s } } : e,
      ),
    });
  }
  style(s: Partial<Style>) {
    this.setItem(
      { style: { ...this.selected()?.style, ...s } },
      false,
      'locked' in s || 'hidden' in s,
    );
  }
  property(key: (typeof this.properties)[number], value: number) {
    const e = present(this.selected());
    if (!Number.isFinite(value)) return;
    const v =
      key === 'rotation'
        ? clamp(value, -360, 360)
        : key === 'width' || key === 'height'
          ? clamp(value, 1, 10000)
          : clamp(value, -10000, 10000);
    const patch: Partial<Item> = { [key]: v };
    if (this.ratio() || e.kind === 'qr') {
      if (key === 'width') patch.height = clamp((v * +e.height) / +e.width, 1, 10000);
      if (key === 'height') patch.width = clamp((v * +e.width) / +e.height, 1, 10000);
    }
    this.setItem(patch, true);
  }
  add(kind: string, id?: string, text?: string) {
    const p = this.page();
    if (!p || p.elements.length >= 500) return;
    const e = element(kind, p, id);
    if (text !== undefined) e.text = text;
    if (kind === 'date')
      e.text = new Intl.DateTimeFormat(this.i.locale(), {
        timeZone: this.i.zone(),
        dateStyle: 'long',
      }).format(new Date());
    if (kind === 'note' && !text) return;
    this.insert([e]);
  }
  insert(items: Item[]) {
    const p = present(this.page());
    if (p.elements.length + items.length > 500) return;
    this.patch({ elements: [...p.elements, ...items] });
    this.selection.set(items.map((e) => e.id));
    this.panel.set('edit');
  }
  async note() {
    const text = await this.dialog.prompt({
      title: this.i.t('books.note'),
      label: this.i.t('books.note'),
      placeholder: this.i.t('books.notePlaceholder'),
      multiline: true,
      maxLength: 20000,
      tone: 'wax',
      confirmLabel: this.i.t('books.addNoteAction'),
    });
    if (text?.trim() && !this.inactive() && this.page()) this.add('note', undefined, text.trim());
  }
  pick(e: Item) {
    this.cancelCrop();
    if (this.multi()) {
      this.selection.update((s) =>
        s.includes(e.id) ? s.filter((id) => id !== e.id) : [...s, e.id],
      );
      return;
    }
    const g = e.style?.group;
    this.selection.set([
      e.id,
      ...(g
        ? present(this.page())
            .elements.filter((x) => x.id !== e.id && x.style?.group === g)
            .map((x) => x.id)
        : []),
    ]);
    this.panel.set('edit');
  }
  openPicker(intent = 'insert') {
    this.placement.set(intent);
    this.allowed.set(
      intent === 'cover' || intent === 'panorama'
        ? ['photo']
        : intent === 'track' || intent === 'audio'
          ? ['audio', 'voice']
          : intent === 'replace'
            ? [present(this.selected()).kind as 'photo' | 'video' | 'audio']
            : ['photo', 'audio', 'video', 'voice'],
    );
    setTimeout(() => {
      if (!this.inactive()) this.picker().open();
    }, 0);
  }
  picked(items: readonly MediaAssetRef[]) {
    const item = items[0];
    if (!item) return;
    switch (this.placement()) {
      case 'panorama':
        this.crop.update((c) => c && { ...c, media: item.id, panX: 0.5, panY: 0.5, zoom: 1 });
        break;
      case 'track':
        this.change({ soundtrack: item.id });
        break;
      case 'audio':
        this.patch({ audio: item.id });
        break;
      case 'replace':
        this.setItem({
          media: item.id,
          sourceField: null,
          style: { ...this.selected()?.style, panX: 0.5, panY: 0.5, zoom: 1 },
        });
        break;
      case 'attachment':
        this.setItem({
          attachments: [...(this.selected()?.attachments ?? []), { id: item.id, kind: item.kind }],
        });
        break;
      default:
        this.insert(
          items.map((x, i) => ({
            ...element(x.kind, present(this.page()), x.id),
            x: 40 + i * 18,
            y: 40 + i * 18,
            layer: this.layers().length + i,
          })),
        );
    }
  }
  selectPage(n: number) {
    this.stopGesture();
    this.resetPointer();
    this.cancelCrop();
    this.index.set(clamp(n, 0, Math.max(0, present(this.work()).pages.length - 1)));
    this.selection.set([]);
    this.source.set(null);
    this.tentative.set(null);
  }
  addPage(side?: string, copy = false) {
    const d = present(this.work());
    if (d.pages.length >= 500) return;
    const pages = [...d.pages],
      base = blank(d.size ?? 'A4', !!d.landscape);
    const p = copy
      ? {
          ...present(this.page()),
          id: uid(),
          details: { chapterId: this.page()?.details?.chapterId },
          elements: this.copies(present(this.page()).elements, false),
        }
      : { ...base, details: { coverSide: side } };
    const at =
      side === 'front'
        ? 0
        : side === 'back'
          ? pages.length
          : Math.max(0, pages.length - (pages.at(-1)?.details?.coverSide === 'back' ? 1 : 0));
    pages.splice(at, 0, p);
    this.change({ pages });
    this.selectPage(at);
  }
  cover(side: string) {
    const idx = present(this.work()).pages.findIndex((p) => p.details?.coverSide === side);
    if (idx >= 0) this.selectPage(idx);
    else this.addPage(side);
    this.panel.set('pages');
  }
  movable(direction: number) {
    const pages = present(this.work()).pages;
    return movePages(pages, this.index(), direction) !== pages;
  }
  orderPage(direction: number) {
    const d = present(this.work()),
      selected = this.page()?.id;
    const pages = movePages(d.pages, this.index(), direction);
    if (pages === d.pages) return;
    this.change({ pages });
    this.selectPage(pages.findIndex((p) => p.id === selected));
  }
  async removePage() {
    const ok = await this.dialog.confirm({
      title: this.i.t('books.deletePage'),
      message: this.i.t('books.deletePageConfirm'),
      confirmLabel: this.i.t('books.deletePage'),
      danger: true,
    });
    if (!ok || this.inactive() || !this.work()) return;
    const spread = this.page()?.details?.spread;
    const pages = present(this.work())
      .pages.filter((_, i) => i !== this.index())
      .map((p) => (spread && p.details?.spread === spread ? separate(p) : p));
    this.change({ pages });
    this.selectPage(this.index());
  }
  async chapter() {
    const name = await this.dialog.prompt({
      title: this.i.t('books.addChapter'),
      label: this.i.t('books.chapter'),
      placeholder: this.i.t('books.chapterPlaceholder'),
      maxLength: 200,
      confirmLabel: this.i.t('books.addChapter'),
    });
    if (!name?.trim() || name.length > 200 || this.inactive() || !this.work()) return;
    const binding = present(present(this.work()).binding);
    this.change({
      binding: { ...binding, chapters: [...binding.chapters, { id: uid(), title: name.trim() }] },
    });
  }
  async manageChapter(id: string, action: string, from: number) {
    const d = present(this.work()),
      page = this.page()?.id;
    const current = present(d.binding?.chapters[from]);
    if (current.id !== id) return;
    if (action === 'rename') {
      const title = await this.dialog.prompt({
        title: this.i.t('books.renameChapter'),
        label: this.i.t('books.chapter'),
        initialValue: current.title,
        maxLength: 200,
        confirmLabel: this.i.t('books.apply'),
      });
      if (title?.trim() && title.length <= 200 && !this.inactive() && this.work())
        this.edit(updateChapter(present(this.work()), id, title.trim()));
    } else if (action === 'remove') {
      const ok = await this.dialog.confirm({
        title: this.i.t('books.remove'),
        message: this.i.t('books.removeChapter'),
        confirmLabel: this.i.t('books.remove'),
        danger: true,
      });
      if (ok && !this.inactive() && this.work())
        this.edit(updateChapter(present(this.work()), id, null));
    } else {
      const next = reorderChapter(d, from, action === 'up' ? -1 : 1);
      this.edit(next);
      this.selectPage(next.pages.findIndex((p) => p.id === page));
    }
  }
  readonly canPair = computed(() => {
    const a = this.page(),
      b = this.work()?.pages[this.index() + 1];
    return (
      !!a &&
      !!b &&
      !a.details?.coverSide &&
      !b.details?.coverSide &&
      !b.details?.spread &&
      +a.width === +b.width &&
      +a.height === +b.height &&
      (a.details?.chapterId ?? null) === (b.details?.chapterId ?? null)
    );
  });
  async pair() {
    const p = present(this.page()),
      pair = p.details?.spread;
    if (!pair && !this.canPair()) return;
    if (pair) {
      const ok = await this.dialog.confirm({
        title: this.i.t('books.unpairPages'),
        message: this.i.t('books.separateHint'),
        confirmLabel: this.i.t('books.unpairPages'),
      });
      if (!ok || this.inactive() || !this.work()) return;
    }
    const spread = pair ? null : uid(),
      n = this.index();
    this.change({
      pages: present(this.work()).pages.map((x, j) =>
        (pair ? x.details?.spread === pair : j === n || j === n + 1)
          ? pair
            ? separate(x)
            : { ...x, details: { ...x.details, spread } }
          : x,
      ),
    });
  }
  readonly crop = signal<Panorama | null>(null);
  readonly guide = signal(true);
  readonly preview = computed(() => {
    const crop = this.crop(),
      design = this.work();
    return design && crop ? panoramaPages(design, crop) : null;
  });
  readonly foldWidth = computed(() => {
    const d = this.work(),
      p = this.page();
    if (!p || !d) return 0;
    const w = d.size === 'A5' ? 148 : 210;
    const h = d.size === 'A4' || !d.size ? 297 : 210;
    const scale = Math.min((d.landscape ? h : w) / +p.width, (d.landscape ? w : h) / +p.height);
    return 500 / (scale * +p.width);
  });
  readonly currentPanorama = computed(() => this.page()?.elements.find((e) => e.panorama));
  private cropPages: Canvas[] = [];
  readonly cropFields = ['panX', 'panY', 'zoom'] as const;
  previewBlank() {
    return this.cropPages;
  }
  setCropField(field: (typeof this.cropFields)[number], value: number) {
    this.updateCrop({ [field]: value });
  }
  openPanorama(dialog: Modal) {
    const spread = this.page()?.details?.spread;
    if (!spread) return;
    const originals = present(this.work()).pages.filter((p) => p.details?.spread === spread);
    if (originals.length !== 2) return;
    this.cropPages = originals;
    const [a, b] = originals.map((p) => p.elements.find((e) => e.panorama));
    this.crop.set({
      spread,
      media: a?.media ?? '',
      ids: [a?.id ?? uid(), b?.id ?? uid()],
      panX: Number(a?.style?.panX ?? 0.5),
      panY: Number(a?.style?.panY ?? 0.5),
      zoom: Number(a?.style?.zoom ?? 1),
    });
    this.guide.set(true);
    dialog.open();
  }
  closePanorama() {
    this.cropPages = [];
    this.crop.set(null);
  }
  updateCrop(patch: Partial<Panorama>) {
    this.crop.update((c) => c && { ...c, ...patch });
  }
  staleCrop() {
    const current = this.work()?.pages.filter((p) => p.details?.spread === this.crop()?.spread);
    return !current || current.length !== 2 || current.some((p, n) => p !== this.cropPages[n]);
  }
  commitPanorama(dialog: Modal, remove = false) {
    const crop = this.crop(),
      preview = this.preview();
    if (!crop || !preview || this.staleCrop() || this.conflict() || this.inactive()) return;
    const pages = present(this.work()).pages.map((p) => {
      if (p.details?.spread !== crop.spread) return p;
      return remove
        ? { ...p, elements: p.elements.filter((e) => !e.panorama) }
        : present(preview.find((next) => next.id === p.id));
    });
    this.change({ pages });
    this.selection.set([]);
    dialog.close();
  }
  assign(id: string) {
    const d = present(this.work()),
      page = present(this.page()),
      spread = page.details?.spread;
    const chapter = d.binding?.chapters.find((c) => c.id === id)?.title ?? null;
    this.change({
      pages: d.pages.map((p) =>
        p.id === page.id || (spread && p.details?.spread === spread)
          ? { ...p, chapter, details: { ...p.details, chapterId: id || null } }
          : p,
      ),
    });
  }
  order(delta: number, targetId?: string) {
    const items = this.layers().filter((e) => !e.panorama);
    const background = this.currentPanorama();
    const id = targetId ?? this.selected()?.id;
    const index = items.findIndex((e) => e.id === id);
    if (index < 0) return;
    this.patch({
      elements: [
        ...(background ? [{ ...background, layer: -1 }] : []),
        ...reordered(items, index, delta)
          .reverse()
          .map((e, layer) => ({ ...e, layer })),
      ],
    });
  }
  group(yes: boolean) {
    const group = yes ? uid() : null;
    this.patch({
      elements: present(this.page()).elements.map((e) =>
        this.selection().includes(e.id) && !e.style?.locked
          ? { ...e, style: { ...e.style, group } }
          : e,
      ),
    });
  }
  remove() {
    this.patch({
      elements: present(this.page()).elements.filter(
        (e) => e.style?.locked || !this.selection().includes(e.id),
      ),
    });
    this.selection.set([]);
  }
  private copies(items: Item[], offset = true) {
    return items.map((e) => ({
      ...e,
      id: uid(),
      panorama: false,
      x: +e.x + (offset ? 12 : 0),
      y: +e.y + (offset ? 12 : 0),
      style: { ...e.style, group: null, locked: false },
    }));
  }
  copy() {
    this.clipboard = this.page()?.elements.filter((e) => this.selection().includes(e.id)) ?? [];
  }
  paste() {
    if (this.clipboard.length) this.insert(this.copies(this.clipboard));
  }
  duplicate() {
    this.copy();
    this.paste();
  }
  private fingers = new Map<number, { x: number; y: number }>();
  private pinch?: { distance: number; zoom: number; x: number; y: number };
  private hold?: ReturnType<typeof setTimeout>;
  private frame = 0;
  private ignoreTap = false;
  private stopGesture() {
    clearTimeout(this.hold);
    cancelAnimationFrame(this.frame);
    this.fingers.clear();
    this.pinch = undefined;
    this.ignoreTap = false;
    this.end(true);
  }
  tap(item: Item) {
    if (!this.ignoreTap) this.pick(item);
    this.ignoreTap = false;
  }
  touchDown(event: PointerEvent, paper: HTMLElement) {
    if (event.pointerType !== 'touch') return;
    if (!this.fingers.size) this.ignoreTap = false;
    this.fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const [a, b] = this.fingers.values();
    if (!a || !b) return;
    clearTimeout(this.hold);
    this.end(true);
    this.ignoreTap = true;
    const rect = paper.getBoundingClientRect();
    this.pinch = {
      distance: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
      zoom: this.zoom(),
      x: ((a.x + b.x) / 2 - rect.left) / rect.width,
      y: ((a.y + b.y) / 2 - rect.top) / rect.height,
    };
  }
  touchMove(event: PointerEvent, paper: HTMLElement, viewport: HTMLElement) {
    const last = this.fingers.get(event.pointerId);
    if (!last) return;
    this.fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const [a, b] = this.fingers.values();
    const pinch = this.pinch;
    if (pinch && a && b) {
      this.setZoom(Math.round((pinch.zoom * Math.hypot(b.x - a.x, b.y - a.y)) / pinch.distance));
      cancelAnimationFrame(this.frame);
      this.frame = requestAnimationFrame(() => {
        if (!paper.isConnected) return;
        const r = paper.getBoundingClientRect();
        viewport.scrollBy(
          r.left + pinch.x * r.width - (a.x + b.x) / 2,
          r.top + pinch.y * r.height - (a.y + b.y) / 2,
        );
      });
    } else if (!this.drag && !this.transform && !pinch) {
      viewport.scrollBy(last.x - event.clientX, last.y - event.clientY);
    }
  }
  release(event: PointerEvent, cancel = false) {
    clearTimeout(this.hold);
    this.fingers.delete(event.pointerId);
    if (!this.fingers.size) this.pinch = undefined;
    if (this.drag?.id === event.pointerId || this.transform?.id === event.pointerId)
      this.end(cancel);
  }
  startTransform({ e, handle, event }: { e: Item; handle: TransformHandle; event: PointerEvent }) {
    if (e.style?.locked || e.panorama || this.multi() || !event.isPrimary) return;
    const node = event.currentTarget as HTMLElement;
    const paperEl = node.closest('.paper') as HTMLElement | null;
    if (!paperEl) return;
    node.setPointerCapture(event.pointerId);
    const prevPanel = this.panel();
    this.pick(e);
    if (event.pointerType === 'touch') this.panel.set(prevPanel);
    const page = present(this.page());
    const paperRect = paperEl.getBoundingClientRect();
    const scaleX = +page.width / Math.max(1, paperRect.width);
    const scaleY = +page.height / Math.max(1, paperRect.height);
    const screenCx =
      paperRect.left + ((+e.x + +e.width / 2) / Math.max(1, +page.width)) * paperRect.width;
    const screenCy =
      paperRect.top + ((+e.y + +e.height / 2) / Math.max(1, +page.height)) * paperRect.height;
    const startAngleDeg =
      (Math.atan2(event.clientY - screenCy, event.clientX - screenCx) * 180) / Math.PI;
    this.drag = undefined;
    this.transform = {
      id: event.pointerId,
      page,
      itemId: e.id,
      handle,
      paperRect,
      scaleX,
      scaleY,
      startClientX: event.clientX,
      startClientY: event.clientY,
      orig: { ...e },
      startAngleDeg,
      nextPatch: null,
    };
  }
  private applyTransformMove(event: PointerEvent) {
    const tr = this.transform;
    if (!tr || event.pointerId !== tr.id) return false;
    if (this.page() !== tr.page) {
      this.end(true);
      return true;
    }
    const { orig, handle, page, paperRect } = tr;
    let nextPatch: Partial<Item>;
    if (handle === 'rotate') {
      const screenCx =
        paperRect.left + ((+orig.x + +orig.width / 2) / Math.max(1, +page.width)) * paperRect.width;
      const screenCy =
        paperRect.top +
        ((+orig.y + +orig.height / 2) / Math.max(1, +page.height)) * paperRect.height;
      const curAngle =
        (Math.atan2(event.clientY - screenCy, event.clientX - screenCx) * 180) / Math.PI;
      const raw = +(orig.rotation ?? 0) + (curAngle - tr.startAngleDeg);
      let deg = ((((raw + 180) % 360) + 360) % 360) - 180;
      if (event.shiftKey) {
        deg = Math.round(deg / 15) * 15;
      } else {
        for (const snap of [-180, -90, 0, 90, 180]) {
          if (Math.abs(deg - snap) <= 4) {
            deg = snap === -180 ? 180 : snap;
            break;
          }
        }
      }
      deg = Math.round(clamp(deg, -360, 360));
      nextPatch = { rotation: deg };
      this.transformLabel.set(`${deg}°`);
    } else {
      const dxW = (event.clientX - tr.startClientX) * tr.scaleX;
      const dyW = (event.clientY - tr.startClientY) * tr.scaleY;
      const rad = (+(orig.rotation ?? 0) * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const dxL = dxW * cos + dyW * sin;
      const dyL = -dxW * sin + dyW * cos;
      const sx = handle.includes('e') ? 1 : handle.includes('w') ? -1 : 0;
      const sy = handle.includes('s') ? 1 : handle.includes('n') ? -1 : 0;
      const isCorner = sx !== 0 && sy !== 0;
      const origW = Math.max(1, +orig.width);
      const origH = Math.max(1, +orig.height);
      const minSize = 24;
      let newW = clamp(origW + sx * dxL, minSize, 10000);
      let newH = clamp(origH + sy * dyL, minSize, 10000);
      const lockRatio =
        orig.kind === 'qr' || (isCorner && !event.altKey) || this.ratio() || event.shiftKey;
      if (lockRatio) {
        const aspect = origW / origH;
        if (isCorner) {
          const sw = newW / origW;
          const sh = newH / origH;
          const sc = Math.abs(sw - 1) >= Math.abs(sh - 1) ? sw : sh;
          newW = clamp(origW * sc, minSize, 10000);
          newH = clamp(origH * sc, minSize, 10000);
          if (newW === minSize) newH = clamp(newW / aspect, minSize, 10000);
          else if (newH === minSize) newW = clamp(newH * aspect, minSize, 10000);
        } else if (sx !== 0) {
          newH = clamp(newW / aspect, minSize, 10000);
        } else if (sy !== 0) {
          newW = clamp(newH * aspect, minSize, 10000);
        }
      }
      const dw = newW - origW;
      const dh = newH - origH;
      const shiftXLocal = (sx * dw) / 2;
      const shiftYLocal = (sy * dh) / 2;
      const shiftXWorld = shiftXLocal * cos - shiftYLocal * sin;
      const shiftYWorld = shiftXLocal * sin + shiftYLocal * cos;
      const newCx = +orig.x + origW / 2 + shiftXWorld;
      const newCy = +orig.y + origH / 2 + shiftYWorld;
      const finalW = Math.round(newW);
      const finalH = Math.round(newH);
      nextPatch = {
        x: clamp(Math.round(newCx - newW / 2), -10000, 10000),
        y: clamp(Math.round(newCy - newH / 2), -10000, 10000),
        width: finalW,
        height: finalH,
      };
      if (isCorner && ['text', 'date', 'note'].includes(orig.kind)) {
        const fontScale = finalW / origW;
        nextPatch.fontSize = clamp(Math.round(+(orig.fontSize ?? 18) * fontScale), 8, 512);
        this.transformLabel.set(`${finalW} × ${finalH} · ${nextPatch.fontSize}px`);
      } else {
        this.transformLabel.set(`${finalW} × ${finalH}`);
      }
    }
    tr.nextPatch = nextPatch;
    this.tentative.set({
      ...page,
      elements: page.elements.map((item) =>
        item.id === tr.itemId ? { ...item, ...nextPatch } : item,
      ),
    });
    return true;
  }
  start({ e, event }: { e: Item; event: PointerEvent }) {
    if (event.pointerType !== 'touch') this.ignoreTap = false;
    if (e.style?.locked || this.multi() || !event.isPrimary) return;
    const node = event.currentTarget as HTMLElement;
    node.setPointerCapture(event.pointerId);
    const panel = this.panel();
    this.pick(e);
    if (event.pointerType === 'touch') {
      // Keep the artboard stationary while dragging. A tap opens the inspector.
      this.panel.set(panel);
      this.hold = setTimeout(() => {
        if (this.drag?.id !== event.pointerId || this.page() !== this.drag.page) return;
        this.end(true);
        this.ignoreTap = true;
        this.panel.set('layers');
      }, 550);
    }
    const page = present(this.page());
    this.drag = {
      id: event.pointerId,
      page,
      x: event.clientX,
      y: event.clientY,
      scale:
        +page.width /
        Math.max(
          1,
          (
            (node.closest('.paper') as HTMLElement | null) ??
            present(present(node.parentElement).parentElement)
          ).getBoundingClientRect().width,
        ),
      dx: 0,
      dy: 0,
    };
  }
  moved(p: Canvas, dx: number, dy: number): Canvas {
    return {
      ...p,
      elements: p.elements.map((e) =>
        this.selection().includes(e.id) && !e.style?.locked
          ? { ...e, x: clamp(+e.x + dx, -10000, 10000), y: clamp(+e.y + dy, -10000, 10000) }
          : e,
      ),
    };
  }
  move(event: PointerEvent) {
    if (this.applyTransformMove(event)) return;
    const g = this.drag;
    if (g && event.pointerId === g.id) {
      const e = this.selected();
      if (!e || this.page() !== g.page) {
        this.end(true);
        return;
      }
      if (event.pointerType === 'touch') {
        if (!g.dx && !g.dy && Math.hypot(event.clientX - g.x, event.clientY - g.y) < 5) return;
        this.ignoreTap = true;
        clearTimeout(this.hold);
      }
      g.dx = Math.round((event.clientX - g.x) * g.scale);
      g.dy = Math.round((event.clientY - g.y) * g.scale);
      const cx = (+g.page.width - +e.width) / 2 - +e.x,
        cy = (+g.page.height - +e.height) / 2 - +e.y;
      const sx = Math.abs(g.dx - cx) < 6 * g.scale;
      const sy = Math.abs(g.dy - cy) < 6 * g.scale;
      if (sx) g.dx = cx;
      if (sy) g.dy = cy;
      this.snapX.set(sx);
      this.snapY.set(sy);
      this.tentative.set(this.moved(g.page, g.dx, g.dy));
    }
    if (
      !this.pinch &&
      this.live.state() === 'connected' &&
      this.live.people() !== 1 &&
      Date.now() - this.pointerTime > 450 &&
      this.page()
    ) {
      this.pointerTime = Date.now();
      const seq = ++this.pointerSequence;
      const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
      void this.live
        .bookEvent<PointerEventPayload | null>(
          'Point',
          present(this.page()).id,
          this.selected()?.id ?? null,
          clamp((event.clientX - rect.left) / Math.max(1, rect.width), 0, 1),
          clamp((event.clientY - rect.top) / Math.max(1, rect.height), 0, 1),
        )
        .then((p) => {
          if (seq !== this.pointerSequence || this.inactive()) return;
          this.showPeerPointer(p);
        })
        .catch(() => {
          if (seq === this.pointerSequence) this.resetPointer();
        });
    }
  }
  end(cancel = false) {
    const tr = this.transform;
    if (!cancel && tr && tr.page === this.page() && tr.nextPatch) {
      this.patch({
        elements: tr.page.elements.map((item) =>
          item.id === tr.itemId ? { ...item, ...tr.nextPatch } : item,
        ),
      });
    }
    this.transform = undefined;
    this.transformLabel.set(null);
    const g = this.drag;
    if (!cancel && g && g.page === this.page() && (g.dx || g.dy))
      this.patch(this.moved(g.page, g.dx, g.dy));
    this.drag = undefined;
    this.snapX.set(false);
    this.snapY.set(false);
    if (!this.cropActive()) this.tentative.set(null);
  }
  key(event: KeyboardEvent) {
    if (
      event.isComposing ||
      !this.work() ||
      this.conflict() ||
      this.book()?.final ||
      (event.target as HTMLElement)?.closest('input,select,textarea,dialog,[contenteditable]')
    )
      return;
    const k = event.key.toLowerCase(),
      ctrl = event.ctrlKey || event.metaKey;
    if (k === 'escape') {
      this.end(true);
      this.cancelCrop();
      this.focus.set(false);
      this.selection.set([]);
      this.panel.set('');
      return;
    }
    if (ctrl && k === 'z') this.undo(event.shiftKey);
    else if (ctrl && k === 'y') this.undo(true);
    else if (ctrl && k === 's') this.save();
    else if (ctrl && k === 'v') this.paste();
    else if (!this.selected()) return;
    else if (ctrl && k === 'c') this.copy();
    else if (ctrl && k === 'd') this.duplicate();
    else if (k === 'delete') this.remove();
    else if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(k)) {
      const n = event.shiftKey ? 10 : 1;
      this.patch(
        this.moved(
          present(this.page()),
          k === 'arrowleft' ? -n : k === 'arrowright' ? n : 0,
          k === 'arrowup' ? -n : k === 'arrowdown' ? n : 0,
        ),
      );
    } else return;
    event.preventDefault();
  }
  before(e: BeforeUnloadEvent) {
    if (this.dirty() || this.recording() || this.uploads.hasActiveUploads()) {
      e.preventDefault();
      e.returnValue = true;
    }
  }
  private reviewedVersion = 0;
  review() {
    this.flush(() => {
      const version = Number(this.book()?.version);
      this.io.read(
        this.api.request('GET /api/v1/books/{id}/quality', { path: { id: this.id } }),
        (r) => {
          if (this.dirty() || version !== Number(this.book()?.version)) return;
          this.reviewedVersion = version;
          this.warnings.set(r);
          this.reviewed.set(false);
          this.panel.set('review');
        },
      );
    });
  }
  currentReview() {
    return this.reviewed() && this.reviewedVersion === Number(this.book()?.version);
  }
  approve() {
    if (
      this.dirty() ||
      !this.currentReview() ||
      this.warnings().some((w) => w.code === 'media.missing' || w.code === 'qr.invalid')
    )
      return;
    this.send(
      this.commands.prepare('POST /api/v1/books/{id}/finalize', {
        path: { id: this.id },
        body: { version: present(this.book()).version },
      }),
      () => {
        this.final.set(true);
        this.toast.success(this.i.t('books.approved'), { key: 'book-finalized' });
        this.read();
      },
    );
  }
  catalog(c: Schema['CatalogView']) {
    if (c.kind === 'theme') {
      this.startRegenerate('theme', c.id);
      return;
    }
    this.flush(() => {
      void this.dialog
        .confirm({
          title: this.i.t('books.apply'),
          message: this.i.t('books.layoutConfirm'),
          confirmLabel: this.i.t('books.apply'),
        })
        .then((ok) => {
          if (!ok || this.inactive() || !this.book() || !this.page()) return;
          this.send(
            this.commands.prepare('POST /api/v1/books/{id}/layout', {
              path: { id: this.id },
              body: {
                version: present(this.book()).version,
                page: present(this.page()).id,
                catalogId: c.id,
              },
            }),
            () => this.refresh(),
          );
        });
    });
  }
  previewSource() {
    this.flush(() =>
      this.io.read(
        this.api.request('GET /api/v1/books/{id}/pages/{page}/source', {
          path: { id: this.id, page: present(this.page()).id },
        }),
        (r) => {
          this.source.set(r);
          this.fields.set([]);
          this.panel.set('source');
        },
      ),
    );
  }
  toggle(field: string) {
    this.fields.update((f) => (f.includes(field) ? f.filter((x) => x !== field) : [...f, field]));
  }
  applySource() {
    const r = present(this.source());
    this.send(
      this.commands.prepare('POST /api/v1/books/{id}/pages/{page}/source', {
        path: { id: this.id, page: r.current.id },
        body: { version: r.version, sourceVersion: r.sourceVersion, fields: this.fields() },
      }),
      () => {
        this.source.set(null);
        this.panel.set('');
        this.refresh();
      },
    );
  }
  goAfter(view: string) {
    this.flush(() => this.go(view));
  }
  setZoom(n: number) {
    this.zoom.set(clamp(n, 25, 400));
  }
}
