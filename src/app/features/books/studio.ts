import { present } from './model';
import { Component, computed, signal, viewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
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
import { TranslatePipe } from '@core/i18n/i18n';
import { LiveResource } from '@core/realtime/live-resource';
import { SessionCoordinator } from '@core/auth/session';
import {
  MediaPickerDialogComponent,
  VoiceRecorderComponent,
  UploadCenterComponent,
} from '@features/media/index';
import type { VoiceRecordingResult, MediaAssetRef, MediaFilterKind } from '@domains/media/index';
import { Modal } from '@shared/ui/modal';
import { Scene, Picture } from './scene';
import { Draft } from './draft';
import {
  element,
  blank,
  clamp,
  uid,
  reordered,
  updateChapter,
  reorderChapter,
  type Canvas,
  type Schema,
  type Item,
  type Style,
  type Design,
} from './model';
import { QrDesigner } from './qr';
@Component({
  selector: 'oc-studio',
  providers: [LiveResource],
  imports: [
    FormsModule,
    Scene,
    Picture,
    Modal,
    TranslatePipe,
    RouterLink,
    MediaPickerDialogComponent,
    VoiceRecorderComponent,
    UploadCenterComponent,
    QrDesigner,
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
  ],
  templateUrl: './studio.html',
  styleUrl: './studio.scss',
  host: { '(window:keydown)': 'key($event)', '(window:beforeunload)': 'before($event)' },
})
export class Studio extends Draft {
  readonly auth = inject(SessionCoordinator);
  readonly invalid = computed(() =>
    this.warnings().some((w) => w.code === 'media.missing' || w.code === 'qr.invalid'),
  );
  layer(l: Item) {
    this.pick(l);
    this.panel.set('layers');
  }
  removeAttachment(i: number) {
    this.setItem({ attachments: this.selected()?.attachments?.filter((a, n) => n !== i) });
  }
  slider(key: string) {
    const s = this.selected()?.style;
    return key === 'panX'
      ? (s?.panX ?? 0.5)
      : key === 'panY'
        ? (s?.panY ?? 0.5)
        : key === 'radius'
          ? (s?.radius ?? 0)
          : (s?.zoom ?? 1);
  }
  adjust(key: string, value: number) {
    this.style({ [key]: value });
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
  readonly photos = signal<readonly Schema['AssetInfo'][]>([]);
  readonly strip = computed(() => {
    const start = Math.max(0, this.index() - 6);
    return (
      this.work()
        ?.pages.slice(start, start + 14)
        .map((page, i) => ({ page, i: start + i })) ?? []
    );
  });
  readonly remote = signal<string | null>(null);
  readonly tentative = signal<Canvas | null>(null);
  readonly properties = ['x', 'y', 'width', 'height', 'rotation'] as const;
  readonly qrOpen = signal(false);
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
  override canDeactivate() {
    return (
      (!(this.recording() || this.uploads.hasActiveUploads()) ||
        confirm(this.i.t('books.voiceLeave'))) &&
      super.canDeactivate()
    );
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
  constructor() {
    super();
    this.destroy.onDestroy(() => this.uploads.dispose());
    this.io.read(
      this.api.request('GET /api/v1/catalog', {}),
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
    this.io.read(
      this.media.list({ kind: 'photo', limit: 12 }),
      (v) => this.photos.set(v.items),
      'photos',
    );
  }
  override clear() {
    super.clear();
    this.uploads.clearAll(true);
    this.voiceOpen.set(false);
    this.recording.set(false);
    this.clipboard = [];
    this.source.set(null);
    this.drag = undefined;
    this.tentative.set(null);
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
    if (!selected || (selected.style?.locked && !unlock)) return;
    this.patch(
      {
        elements: present(this.page()).elements.map((e) =>
          e.id === selected.id ? { ...e, ...patch } : e,
        ),
      },
      typing,
    );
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
  note() {
    const text = prompt(this.i.t('books.note'));
    if (text?.trim()) this.add('note', undefined, text);
  }
  pick(e: Item) {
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
      intent === 'cover'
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
    this.panel.set('insert');
  }
  orderPage(direction: number) {
    const d = present(this.work()),
      i = this.index();
    if (
      this.page()?.details?.coverSide ||
      d.pages[i + direction]?.details?.coverSide ||
      this.page()?.details?.spread ||
      d.pages[i + direction]?.details?.spread
    )
      return;
    this.change({ pages: reordered(d.pages, i, direction) });
    this.selectPage(i + direction);
  }
  removePage() {
    if (!confirm(this.i.t('books.deletePageConfirm'))) return;
    const spread = this.page()?.details?.spread;
    const pages = present(this.work())
      .pages.filter((_, i) => i !== this.index())
      .map((p) =>
        spread && p.details?.spread === spread
          ? { ...p, details: { ...p.details, spread: null } }
          : p,
      );
    this.change({ pages });
    this.selectPage(this.index());
  }
  chapter() {
    const name = prompt(this.i.t('books.chapter'));
    const binding = present(present(this.work()).binding);
    if (!name?.trim() || name.length > 200) return;
    this.change({
      binding: { ...binding, chapters: [...binding.chapters, { id: uid(), title: name }] },
    });
  }
  manageChapter(id: string, action: string, from: number) {
    const d = present(this.work()),
      page = this.page()?.id;
    const current = present(d.binding?.chapters[from]);
    if (current.id !== id) return;
    if (action === 'rename') {
      const title = prompt(this.i.t('books.renameChapter'), current.title);
      if (title?.trim() && title.length <= 200) this.edit(updateChapter(d, id, title));
    } else if (action === 'remove') {
      if (confirm(this.i.t('books.removeChapter'))) this.edit(updateChapter(d, id, null));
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
  pair() {
    const p = present(this.page()),
      pair = p.details?.spread;
    if (!pair && !this.canPair()) return;
    const spread = pair ? null : uid(),
      n = this.index();
    this.change({
      pages: present(this.work()).pages.map((x, j) =>
        (pair ? x.details?.spread === pair : j === n || j === n + 1)
          ? { ...x, details: { ...x.details, spread } }
          : x,
      ),
    });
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
  order(delta: number) {
    const items = this.layers();
    const index = items.findIndex((e) => e.id === this.selected()?.id);
    this.patch({
      elements: reordered(items, index, delta)
        .reverse()
        .map((e, layer) => ({ ...e, layer })),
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
  start({ e, event }: { e: Item; event: PointerEvent }) {
    if (e.style?.locked || this.multi() || !event.isPrimary) return;
    const node = event.currentTarget as HTMLElement;
    node.setPointerCapture(event.pointerId);
    this.pick(e);
    const page = present(this.page());
    this.drag = {
      id: event.pointerId,
      page,
      x: event.clientX,
      y: event.clientY,
      scale:
        +page.width /
        present(present(node.parentElement).parentElement).getBoundingClientRect().width,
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
    const g = this.drag;
    if (g && event.pointerId === g.id) {
      const e = present(this.selected());
      g.dx = Math.round((event.clientX - g.x) * g.scale);
      g.dy = Math.round((event.clientY - g.y) * g.scale);
      const cx = (+g.page.width - +e.width) / 2 - +e.x,
        cy = (+g.page.height - +e.height) / 2 - +e.y;
      if (Math.abs(g.dx - cx) < 6 * g.scale) g.dx = cx;
      if (Math.abs(g.dy - cy) < 6 * g.scale) g.dy = cy;
      this.tentative.set(this.moved(g.page, g.dx, g.dy));
    }
    if (this.live.state() === 'connected' && Date.now() - this.pointerTime > 450 && this.page()) {
      this.pointerTime = Date.now();
      const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
      void this.live
        .bookEvent<{ page: string; element: string } | null>(
          'Point',
          present(this.page()).id,
          this.selected()?.id ?? null,
          (event.clientX - rect.left) / rect.width,
          (event.clientY - rect.top) / rect.height,
        )
        .then((p) => {
          this.remote.set(p && p.page === this.page()?.id ? p.element : null);
        })
        .catch(() => this.remote.set(null));
    }
  }
  end(cancel = false) {
    const g = this.drag;
    if (!cancel && g && g.page === this.page() && (g.dx || g.dy))
      this.patch(this.moved(g.page, g.dx, g.dy));
    this.drag = undefined;
    this.tentative.set(null);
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
        this.read();
      },
    );
  }
  catalog(c: Schema['CatalogView']) {
    this.flush(() => {
      if (confirm(this.i.t('books.layoutConfirm')))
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
