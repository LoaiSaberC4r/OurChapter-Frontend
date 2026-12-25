import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, type CanDeactivateFn } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { Lifecycle } from '@core/auth/lifecycle';
import { LiveResource } from '@core/realtime/live-resource';
import {
  alignments,
  elementSchema,
  fonts,
  layers,
  literal,
  parseDesign,
  pathFor,
  printableQr,
  projection,
  sizes,
  type Artwork,
  type Design,
  type Size,
} from './design';
import { artId, dense, localKinds, newArt, noise, sample } from './fixture';
import { LiveBook } from './live-book';
import { Playback } from './playback';

type Field = 'x' | 'y' | 'width' | 'height' | 'rotation' | 'fontSize' | 'layer';
type Point = { x: number; y: number };
const origin = { x: 0, y: 0, zoom: 1 };
const clamp = (value: number) => Math.min(4, Math.max(0.35, value));
const middle = (p: Point, q: Point) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
const length = (p: Point, q: Point) => Math.max(1, Math.hypot(q.x - p.x, q.y - p.y));

@Component({
  selector: 'oc-studio-proof',
  imports: [TranslatePipe],
  providers: [LiveResource, LiveBook],
  templateUrl: './studio-proof.html',
  styleUrl: './studio-proof.scss',
  host: { '(window:beforeunload)': 'leaving($event)' },
})
export class StudioProof {
  readonly i18n = inject(I18n);
  readonly book = inject(LiveBook);
  private readonly route = inject(ActivatedRoute);
  readonly id = this.route.snapshot.queryParamMap.get('book');
  readonly kinds = localKinds;
  readonly fields = ['x', 'y', 'width', 'height', 'rotation', 'layer', 'fontSize'] as const;
  readonly alignments = alignments;
  readonly fonts = fonts;
  readonly sizes = sizes;
  readonly pathFor = pathFor;
  readonly literal = literal;
  private readonly local = signal<Design | null>(this.id === null ? sample() : null);
  readonly design = computed(() =>
    this.id === null ? this.local() : (this.book.save()?.draft() ?? null),
  );
  readonly pageIndex = signal(0);
  readonly page = computed(() => this.design()?.pages[this.pageIndex()]);
  readonly pages = computed(() => {
    const count = this.design()?.pages.length ?? 0;
    const start = Math.max(0, Math.min(count - 7, this.pageIndex() - 3));
    return Array.from({ length: Math.min(count, 7) }, (_, i) => start + i);
  });
  readonly projection = computed(() => {
    const page = this.page(),
      design = this.design();
    return page && design ? projection(page, design) : null;
  });
  readonly items = computed(() => {
    const p = this.page();
    return p ? layers(p) : [];
  });
  readonly view = computed(() => {
    const v = this.projection(),
      page = this.page(),
      design = this.design();
    if (!v || !page || !design) return [];
    return this.items().map((e) => {
      const b = v.box(e);
      const url =
        e.media === artId && this.id === null
          ? 'studio-coast.svg'
          : this.book.media().get(e.media ?? e.qr ?? '');
      return {
        e,
        x: (100 * b.x) / v.width,
        y: (100 * b.y) / v.height,
        width: (100 * b.width) / v.width,
        height: (100 * b.height) / v.height,
        size: (100 * e.fontSize * v.scale) / v.width + 'cqw',
        url,
        valid: e.kind !== 'qr' || printableQr(page, design, e),
      };
    });
  });
  readonly selection = signal<string | null>(null);
  readonly selected = computed(
    () =>
      this.items().find((e) => e.id === this.selection()) ??
      this.items().find((e) => e.kind === 'text') ??
      this.items()[0],
  );
  readonly hasPhoto = computed(() => this.items().some((e) => e.kind === 'photo' && !!e.media));
  readonly percent = computed(() => Math.round(this.transform().zoom * 100));
  readonly previous = signal<Design[]>([]);
  readonly next = signal<Design[]>([]);
  readonly inspect = signal(false);
  readonly invalid = signal(false);
  readonly transform = signal(origin);
  readonly moving = signal(false);
  readonly locked = computed(
    () =>
      this.id !== null &&
      (this.book.save()?.head()?.final !== false ||
        ['failed', 'denied', 'conflict'].includes(this.book.save()?.state() ?? '')),
  );
  readonly feedback = signal('');
  readonly playing = signal<'bed' | 'page' | 'video' | 'stopped'>('stopped');
  private readonly bed = noise(5);
  private readonly clip = noise(1);
  private readonly bedAudio = new Audio(this.bed);
  private readonly clipAudio = new Audio(this.clip);
  private readonly player = new Playback(this.bedAudio);
  private readonly paper = viewChild<ElementRef<HTMLElement>>('paper');
  private readonly pointers = new Map<number, Point>();
  private drag?: { start: Point; original: Artwork; before: Design };
  private gestureStart?: Design;
  private readonly changed = signal(false);
  private readonly needWarning = computed(() =>
    this.id === null
      ? this.changed()
      : !['saved', 'denied'].includes(this.book.save()?.state() ?? 'saved'),
  );
  private readonly mediaKey = computed(() =>
    JSON.stringify(this.page()?.elements.map((e) => [e.media, e.qr]) ?? []),
  );
  constructor() {
    const destroy = inject(DestroyRef);
    const release = inject(Lifecycle).register(() => this.resetPrivate());
    destroy.onDestroy(() => {
      release();
      this.resetPrivate();
      URL.revokeObjectURL(this.bed);
      URL.revokeObjectURL(this.clip);
    });
    this.bedAudio.loop = true;
    this.clipAudio.onended = () => {
      void this.player
        .ended(this.clipAudio)
        .then(() => this.playing.set(this.bedAudio.paused ? 'stopped' : 'bed'));
    };
    if (this.id !== null) void this.book.open(this.id);
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      if (params.get('book') !== this.id) {
        this.resetPrivate();
        this.book.close();
      }
    });
    effect(() => {
      if (this.book.failure() || this.book.save()?.state() === 'denied')
        untracked(() => this.resetPrivate());
    });
    effect(() => {
      this.mediaKey();
      const page = untracked(() => this.page());
      if (this.id !== null && page) untracked(() => void this.book.previews(page));
    });
  }

  private resetPrivate() {
    this.stopAudio();
    this.drag = undefined;
    this.gestureStart = undefined;
    this.previous.set([]);
    this.next.set([]);
    this.selection.set(null);
    this.pointers.clear();
  }
  leaving(event: BeforeUnloadEvent) {
    if (this.needWarning()) {
      event.preventDefault();
      event.returnValue = true;
    }
  }
  canLeave() {
    return !this.needWarning() || window.confirm(this.i18n.t('proof.discardWarning'));
  }
  async play(source: 'bed' | 'page') {
    const ok = await this.player.play(source === 'bed' ? this.bedAudio : this.clipAudio);
    this.playing.set(ok ? source : 'stopped');
    if (!ok) this.feedback.set('playBlocked');
  }
  stopAudio() {
    this.player.stop();
    this.playing.set('stopped');
  }
  async video(track: HTMLVideoElement) {
    track.scrollIntoView({ block: 'nearest' });
    const active = await this.player.play(track);
    this.playing.set(active ? 'video' : 'stopped');
    if (!active) this.feedback.set('playBlocked');
  }
  async videoEnded(track: HTMLVideoElement) {
    await this.player.ended(track);
    this.playing.set(this.bedAudio.paused ? 'stopped' : 'bed');
  }
  load(which: 'dense' | 'sample') {
    if (this.id !== null || !this.canLeave()) return;
    this.resetPrivate();
    this.local.set(which === 'dense' ? dense() : sample());
    this.go(0);
    this.changed.set(false);
    this.feedback.set('');
  }
  go(index: number) {
    if (!Number.isInteger(index) || !this.design()?.pages[index]) return;
    this.pageIndex.set(index);
    this.selection.set(null);
    this.transform.set(origin);
    this.stopAudio();
  }
  private record(old: Design) {
    if (this.id !== null) return;
    this.previous.update((history) => [...history.slice(-39), old]);
    this.next.set([]);
  }
  private apply(next: Design) {
    if (this.locked()) return false;
    if (this.id === null) {
      this.local.set(next);
      this.changed.set(true);
      return true;
    }
    return this.book.save()?.edit(next) ?? false;
  }
  private commit(next: Design, record = true) {
    const current = this.design();
    if (!current || this.locked()) return;
    // Full serialization runs on commits, never on paint or pointer movement.
    try {
      const checked = record ? parseDesign(next) : next;
      if (this.apply(checked) && record) this.record(current);
      this.invalid.set(false);
      this.feedback.set('');
    } catch {
      this.invalid.set(true);
    }
  }
  history(redo: boolean) {
    const current = this.design(),
      source = redo ? this.next : this.previous,
      target = redo ? this.previous : this.next;
    const entry = source().at(-1);
    if (!entry || !current || this.locked() || this.id !== null) return;
    if (this.apply(entry)) {
      source.update((v) => v.slice(0, -1));
      target.update((v) => [...v, current]);
    }
  }
  validate() {
    const current = this.design();
    if (!current) return;
    try {
      const json = JSON.stringify(current);
      const parsed = parseDesign(JSON.parse(json));
      this.feedback.set(JSON.stringify(parsed) === json ? 'roundTrip' : 'invalid');
    } catch {
      this.feedback.set('invalid');
    }
  }
  setSize(size: Size, landscape: boolean) {
    const d = this.design();
    if (this.id === null && d) this.commit({ ...d, size, landscape });
  }
  select(id: string) {
    this.selection.set(id);
  }
  setFont(value: string) {
    const font = fonts.find((f) => f === value);
    if (font) this.update({ font });
  }
  compare(design: Design) {
    return JSON.stringify(design, null, 2);
  }
  resolve(choice: 'discard' | 'keep') {
    if (
      !window.confirm(this.i18n.t(choice === 'keep' ? 'proof.keepWarning' : 'proof.discardWarning'))
    )
      return;
    this.book.save()?.resolve(choice);
  }
  private replace(elements: Artwork[], record = true) {
    const page = this.page(),
      d = this.design();
    if (!page || !d) return;
    this.commit(
      { ...d, pages: d.pages.map((p) => (p === page ? { ...page, elements } : p)) },
      record,
    );
  }
  add(kind: (typeof localKinds)[number]) {
    const p = this.page();
    if (!p || this.locked()) return;
    if (p.elements.length >= 500) {
      this.invalid.set(true);
      return;
    }
    const id = this.id === null ? artId : p.elements.find((e) => e.kind === 'photo')?.media;
    if (kind === 'photo' && !id) {
      this.feedback.set('noPhoto');
      return;
    }
    const e = newArt(
      kind,
      (this.items().at(-1)?.layer ?? 0) + 1,
      this.i18n.t('proof.caption'),
      id ?? artId,
    );
    this.replace([...p.elements, e]);
    this.select(e.id);
  }
  update(patch: Partial<Artwork>, record = true) {
    const e = this.selected(),
      page = this.page();
    if (!e || !page || this.locked()) return;
    const change = elementSchema.safeParse({ ...e, ...patch });
    if (!change.success) {
      this.invalid.set(true);
      return;
    }
    this.replace(
      page.elements.map((item) => (item.id === e.id ? change.data : item)),
      record,
    );
  }
  change(field: Field, value: number) {
    if (!Number.isFinite(value)) {
      this.invalid.set(true);
      return;
    }
    this.update({ [field]: field === 'layer' ? Math.round(value) : value });
  }
  moveLayer(delta: 1 | -1) {
    const ordered = this.items().slice(),
      selected = this.selected();
    if (!selected) return;
    const current = ordered.indexOf(selected),
      other = ordered[current + delta];
    if (!other) return;
    ordered[current] = other;
    ordered[current + delta] = selected;
    const ranks = new Map(ordered.map((e, i) => [e.id, i]));
    this.replace(
      this.page()?.elements.map((e) => ({ ...e, layer: ranks.get(e.id) ?? e.layer })) ?? [],
    );
  }
  key(event: KeyboardEvent, e: Artwork) {
    const delta = event.shiftKey ? 10 : 1;
    const dx = event.key === 'ArrowRight' ? delta : event.key === 'ArrowLeft' ? -delta : 0;
    const dy = event.key === 'ArrowDown' ? delta : event.key === 'ArrowUp' ? -delta : 0;
    if (dx || dy) {
      event.preventDefault();
      this.select(e.id);
      this.update({ x: e.x + dx, y: e.y + dy });
    }
  }
  zoom(factor: number) {
    this.transform.update((p) => ({ ...p, zoom: clamp(p.zoom * factor) }));
  }
  resetView() {
    this.transform.set(origin);
  }
  begin(event: PointerEvent) {
    if (event.button !== 0 || !(event.currentTarget instanceof HTMLElement)) return;
    const point = { x: event.clientX, y: event.clientY };
    this.pointers.set(event.pointerId, point);
    const id =
      event.target instanceof Element
        ? event.target.closest<HTMLElement>('[data-art]')?.dataset['art']
        : null;
    event.currentTarget.setPointerCapture(event.pointerId);
    if (this.pointers.size !== 1 || this.moving() || !id) {
      this.drag = undefined;
      return;
    }
    this.select(id);
    const e = this.selected(),
      design = this.design();
    if (e && design && !this.locked()) this.drag = { start: point, original: e, before: design };
  }
  move(event: PointerEvent) {
    const p = this.pointers.get(event.pointerId);
    if (!p) return;
    const q = { x: event.clientX, y: event.clientY };
    this.pointers.set(event.pointerId, q);
    const other = [...this.pointers.entries()].find(([id]) => id !== event.pointerId)?.[1];
    if (other) {
      const a = middle(p, other),
        b = middle(q, other);
      const rect = this.paper()?.nativeElement.getBoundingClientRect();
      if (!rect) return;
      const center = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      this.transform.update((v) => {
        const zoom = clamp((v.zoom * length(q, other)) / length(p, other)),
          ratio = zoom / v.zoom;
        return {
          zoom,
          x: v.x + b.x - a.x + (a.x - center.x) * (1 - ratio),
          y: v.y + b.y - a.y + (a.y - center.y) * (1 - ratio),
        };
      });
    } else if (this.drag) {
      const view = this.projection(),
        width = this.paper()?.nativeElement.getBoundingClientRect().width;
      if (!view || !width) return;
      const k = view.width / width / view.scale;
      const { original, start, before } = this.drag;
      this.gestureStart ??= before;
      this.update(
        {
          x: Math.round(original.x + (q.x - start.x) * k),
          y: Math.round(original.y + (q.y - start.y) * k),
        },
        false,
      );
    } else this.transform.update((v) => ({ ...v, x: v.x + q.x - p.x, y: v.y + q.y - p.y }));
  }
  end(event: PointerEvent) {
    if (!this.pointers.delete(event.pointerId)) return;
    this.drag = undefined;
    if (this.gestureStart) {
      if (this.design() !== this.gestureStart) this.record(this.gestureStart);
      this.gestureStart = undefined;
    }
  }
}
export const studioExit: CanDeactivateFn<StudioProof> = (component) => component.canLeave();
