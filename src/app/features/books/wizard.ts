import { present } from './model';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { LucideCheck } from '@lucide/angular';
import { switchMap, timer } from 'rxjs';
import { FeatureAvailabilityService } from '@core/features/feature-availability';
import { TranslatePipe } from '@core/i18n/i18n';
import { Jobs } from '@core/operations/jobs';
import { MemoriesDomain, type MemoryCardModel } from '@domains/memories/index';
import { CategoriesDomain, type CategoryModel } from '@domains/categories/index';
import { type MediaAssetRef } from '@domains/media/index';
import { MediaPickerDialogComponent } from '@features/media/index';
import { ScrollAwaken } from '@shared/motion/scroll-awaken';
import { LivingText } from '@shared/typography/living-text';
import { Surface } from './base';
import { BookWorldEmblem } from './book-world-emblem';
import { Cover, Picture, Scene } from './scene';
import { blank, reordered, element, type Schema, type Design } from './model';
type Entry = {
  key: string;
  title: string;
  photo: string;
  source: Schema['Placement'];
  date: string;
};
@Component({
  selector: 'oc-wizard',
  imports: [
    RouterLink,
    FormsModule,
    LucideCheck,
    TranslatePipe,
    MediaPickerDialogComponent,
    Cover,
    Picture,
    Scene,
    ScrollAwaken,
    LivingText,
    BookWorldEmblem,
  ],
  templateUrl: './wizard.html',
  styles: `
    .wizard-hero {
      display: grid;
      justify-items: center;
      gap: 10px;
      text-align: center;
      padding: clamp(18px, 3vw, 28px);
      border-radius: 20px;
      background:
        radial-gradient(circle at 18% 0%, rgba(124, 58, 237, 0.28), transparent 58%),
        radial-gradient(circle at 86% 100%, rgba(253, 230, 138, 0.14), transparent 55%),
        linear-gradient(150deg, rgba(26, 20, 62, 0.94), rgba(14, 10, 36, 0.96));
      border: 1px solid rgba(199, 210, 254, 0.24);
      box-shadow: 0 22px 46px -28px rgba(4, 2, 18, 0.92);
    }
    .wizard-whisper {
      color: #fde68a;
      font-size: 1.05rem;
    }
    .wizard-lead {
      margin: 0;
      max-inline-size: 54ch;
      color: var(--bk-secondary);
    }
    .choices {
      text-align: center;
    }
    .choices > .tiles {
      margin-block-start: 18px;
    }
    .choice {
      padding: 0 0 22px;
      overflow: hidden;
      min-block-size: 480px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      transition:
        transform 320ms cubic-bezier(0.22, 1, 0.36, 1),
        border-color 240ms ease,
        box-shadow 300ms ease;
    }
    .choice:hover {
      transform: translateY(-4px);
      border-color: rgba(253, 230, 138, 0.48);
      box-shadow: 0 24px 44px -26px rgba(124, 58, 237, 0.62);
    }
    .art {
      display: grid;
      place-items: center;
      inline-size: 100%;
      background:
        radial-gradient(circle at 22% 18%, rgba(253, 230, 138, 0.22), transparent 56%),
        linear-gradient(145deg, #271e5c, #140f36);
      min-block-size: 250px;
      padding: 18px;
      position: relative;
      overflow: hidden;
      border-block-end: 1px solid rgba(199, 210, 254, 0.16);
    }
    .choice:nth-child(2) .art {
      background:
        radial-gradient(circle at 78% 20%, rgba(110, 231, 183, 0.2), transparent 56%),
        linear-gradient(145deg, #1b284d, #111536);
    }
    .choice:nth-child(3) .art {
      background:
        radial-gradient(circle at 50% 18%, rgba(196, 181, 253, 0.24), transparent 56%),
        linear-gradient(145deg, #2f1a4e, #161038);
    }
    .book-art {
      inline-size: min(260px, 88%);
      block-size: auto;
      filter: drop-shadow(0 16px 26px rgba(4, 2, 18, 0.72));
    }
    .choice p,
    .choice h2,
    .choice button {
      margin-inline: 18px;
    }
    .created-card {
      max-inline-size: 560px;
      margin: 12px auto;
      align-items: center;
    }
    .created-badge {
      display: inline-grid;
      place-items: center;
      inline-size: 56px;
      block-size: 56px;
      border-radius: 50%;
      background: linear-gradient(135deg, #10b981, #059669);
      color: #fff;
      box-shadow: 0 12px 24px -10px rgba(16, 185, 129, 0.75);
      margin: auto;
    }
    .pick {
      display: grid;
      grid-template-columns: minmax(0, 71fr) minmax(260px, 26fr);
      gap: 20px;
    }
    .results {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
    }
    .results button {
      display: block;
      text-align: start;
      padding: 6px;
      inline-size: 100%;
    }
    .results oc-private-image {
      aspect-ratio: 5/3;
      inline-size: 100%;
    }
    .tray {
      max-block-size: 68dvh;
      overflow: auto;
    }
    .tray oc-private-image {
      inline-size: 68px;
      aspect-ratio: 1.5;
    }
    .step {
      border-radius: 50%;
      inline-size: 44px;
      min-block-size: 44px;
      padding: 0;
    }
    .review-grid {
      display: grid;
      grid-template-columns: minmax(280px, 31fr) minmax(0, 66fr);
      gap: 20px;
      align-items: start;
      margin-block-end: 16px;
    }
    .preview {
      background: linear-gradient(160deg, rgba(20, 15, 48, 0.92), rgba(11, 8, 28, 0.96));
      border: 1px solid var(--bk-line);
      padding: 18px 22px;
      border-radius: 14px;
    }
    .spread-pair {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 4px;
      max-inline-size: 560px;
      inline-size: 100%;
      margin: auto;
      box-shadow: 0 18px 36px rgba(4, 2, 18, 0.7);
    }
    .spread-pair.single {
      grid-template-columns: minmax(0, 1fr);
      max-inline-size: 330px;
    }
    .preview > oc-scene {
      max-inline-size: 330px;
      margin: auto;
    }
    .swatch {
      display: inline-flex;
      inline-size: 36px;
      block-size: 36px;
      border: 1px solid var(--bk-outline);
      border-radius: 50%;
      overflow: hidden;
      flex: 0 0 36px;
    }
    .swatch i {
      flex: 1;
      display: block;
    }
    .thumb-reorder {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      flex: 0 0 92px;
    }
    .thumb-reorder > button {
      inline-size: 100%;
      padding: 4px;
      flex-direction: column;
      gap: 2px;
    }
    .thumb-reorder oc-scene {
      max-inline-size: 58px;
    }
    .thumb-move button {
      min-block-size: 30px;
      min-inline-size: 34px;
      padding: 2px 6px;
      font-size: 13px;
    }
    @media (max-width: 959px) {
      .pick,
      .review-grid {
        grid-template-columns: minmax(0, 1fr);
      }
      .tray {
        grid-row: 1;
        max-block-size: 210px;
      }
      .results {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .choices .tiles {
        grid-template-columns: 1fr;
      }
      .choice {
        min-block-size: auto;
      }
      .art {
        min-block-size: 150px;
      }
      .spread-pair {
        grid-template-columns: minmax(0, 1fr);
        max-inline-size: 300px;
      }
    }
  `,
})
export class Wizard extends Surface {
  private memories = inject(MemoriesDomain);
  private categories = inject(CategoriesDomain);
  private jobs = inject(Jobs);
  readonly features = inject(FeatureAvailabilityService);
  readonly generationEnabled = computed(() => this.features.isEnabled('generation'));
  readonly generationDisabled = computed(() => this.features.isConfirmedDisabled('generation'));
  readonly generationUnavailable = computed(() => this.features.state() === 'error');
  readonly generationChecking = computed(
    () => this.features.state() === 'unknown' || this.features.state() === 'loading',
  );
  readonly step = signal(0);
  private readonly requestedQuick = !!this.router.currentNavigation()?.extras.state?.['quick'];
  readonly quick = signal(true);
  readonly choices = [
    { title: 'books.quick', hint: 'books.quickHint', action: 'books.quickAction' },
    { title: 'books.studio', hint: 'books.studioHint', action: 'books.studioAction' },
    { title: 'books.copy', hint: 'books.copyHint', action: 'books.copyAction' },
  ] as const;
  readonly steps = ['memories', 'details', 'design', 'review'];
  readonly rows = signal<MemoryCardModel[]>([]);
  readonly cats = signal<readonly CategoryModel[]>([]);
  readonly tray = signal<Entry[]>([]);
  readonly detail = signal<Schema['MemoryView'] | null>(null);
  readonly copies = signal<Schema['BookInfo'][]>([]);
  readonly catalog = signal<Schema['CatalogView'][]>([]);
  readonly pending = signal<string[]>([]);
  readonly job = signal('');
  readonly proposal = signal<Schema['Proposal'] | null>(null);
  readonly page = signal(0);
  readonly result = signal('');
  readonly failed = signal(false);
  readonly title = signal('');
  readonly description = signal('');
  readonly dedication = signal('');
  readonly cover = signal('');
  readonly size = signal('A4');
  readonly landscape = signal(false);
  readonly language = signal<string>(this.i.locale());
  readonly style = signal('balanced');
  readonly theme = signal('');
  readonly template = signal('');
  readonly search = signal('');
  readonly category = signal('');
  readonly fav = signal(false);
  readonly year = signal('');
  readonly offset = signal(0);
  readonly pickingCover = signal(false);
  readonly design = computed<Design>(() => {
    const page = blank(this.size(), this.landscape());
    const photo = this.cover();
    const cover = {
      ...blank(this.size(), this.landscape()),
      details: { coverSide: 'front' },
      elements: [
        { ...element('text', page), text: this.title(), alignment: 'center', y: 60, bold: true },
        { ...element('photo', page, photo), y: +page.height * 0.28 },
      ],
    };
    const dedication = {
      ...blank(this.size(), this.landscape()),
      elements: [{ ...element('text', page), text: this.dedication() }],
    };
    return {
      title: this.title(),
      size: this.size(),
      language: this.language(),
      description: this.description(),
      dedication: this.dedication(),
      landscape: this.landscape(),
      cover: photo || null,
      pages: [...(photo ? [cover] : []), ...(this.dedication() ? [dedication] : []), page],
      binding: { direction: this.language() === 'ar' ? 'rtl' : 'ltr', chapters: [] },
    };
  });
  private categoriesLoaded = false;
  constructor() {
    super();
    void this.features.load().then((state) => {
      if (
        this.requestedQuick &&
        state === 'ready' &&
        this.generationEnabled() &&
        this.step() === 0
      ) {
        this.start(1);
      }
    });
    effect(() => {
      if (this.generationDisabled() && this.quick() && this.step() > 0 && !this.job()) {
        untracked(() => this.step.set(0));
      }
    });
    this.io.read(
      this.api.request('GET /api/v1/books/generation/jobs', {}),
      (p) => this.pending.set(p),
      'pending',
    );
    this.io.read(
      this.cache.catalog(),
      (c) =>
        this.catalog.set(
          c.filter(
            (x) => x.published && !!x.definition && (x.kind === 'theme' || x.kind === 'template'),
          ),
        ),
      'catalog',
    );
  }
  private ensureCategories() {
    if (this.categoriesLoaded) return;
    this.categoriesLoaded = true;
    this.io.read(this.categories.list(), (v) => this.cats.set(v), 'categories');
  }
  override clear() {
    this.rows.set([]);
    this.tray.set([]);
    this.copies.set([]);
    this.detail.set(null);
    this.proposal.set(null);
    this.title.set('');
    this.description.set('');
    this.dedication.set('');
    this.cover.set('');
    this.pending.set([]);
    this.cats.set([]);
    this.categoriesLoaded = false;
  }
  load(offset = 0) {
    this.offset.set(offset);
    if (this.step() === -1) {
      this.io.read(
        timer(250).pipe(
          switchMap(() =>
            this.api.request('POST /api/v1/books/search', {
              body: { offset, search: this.search() },
            }),
          ),
        ),
        (v) => this.copies.set(v),
      );
      return;
    }
    const y = /^\d{4}$/.test(this.year()) ? this.year() : null;
    this.io.read(
      timer(250).pipe(
        switchMap(() =>
          this.memories.list({
            offset,
            limit: 12,
            search: this.search(),
            category: this.category() || undefined,
            favorite: this.fav() ? 'personal' : undefined,
            from: y ? y + '-01-01' : undefined,
            until: y ? y + '-12-31' : undefined,
          }),
        ),
      ),
      (x) => this.rows.set(x.items),
    );
  }
  has(key: string) {
    return this.tray().some((e) => e.key === key);
  }
  remove(key: string) {
    this.tray.update((t) => t.filter((e) => e.key !== key));
  }
  move(j: number, n: number) {
    this.tray.update((t) => reordered(t, j, n));
  }
  async reset() {
    const ok = await this.dialog.confirm({
      title: this.i.t('books.clear'),
      message: this.i.t('books.clearConfirm'),
      confirmLabel: this.i.t('books.clear'),
      danger: true,
    });
    if (ok && !this.inactive()) this.tray.set([]);
  }
  whole(m: MemoryCardModel) {
    if (this.has(m.id)) {
      this.remove(m.id);
      return;
    }
    this.tray.update((t) => [
      ...t.filter((e) => e.source.memory?.id !== m.id),
      {
        key: m.id,
        title: m.title,
        date: m.date,
        photo: m.primary,
        source: { memory: { id: m.id, version: m.version } },
      },
    ]);
  }
  open(m: MemoryCardModel) {
    this.io.read(this.memories.get(m.id), (d) => this.detail.set(d), 'detail');
  }
  part(id: string) {
    const m = present(this.detail());
    const key = m.id + id;
    if (this.has(key)) {
      this.remove(key);
      return;
    }
    this.io.read(
      this.media.metadata(id),
      (a) => {
        if (this.has(key) || this.detail()?.id !== m.id) return;
        this.remove(m.id);
        this.tray.update((t) => [
          ...t,
          {
            key,
            title: m.content.title,
            date: m.content.date,
            photo: id,
            source: {
              memory: { id: m.id, version: m.version },
              photos: [{ id, version: a.version }],
            },
          },
        ]);
      },
      key,
    );
  }
  pick(refs: readonly MediaAssetRef[]) {
    for (const a of refs) {
      if (this.pickingCover()) {
        this.cover.set(a.id);
        return;
      }
      if (!this.has(a.id))
        this.tray.update((t) => [
          ...t,
          {
            key: a.id,
            title: this.i.t('books.photo'),
            date: a.captured?.slice(0, 10) ?? '',
            photo: a.id,
            source: { memory: null, photos: [{ id: a.id, version: a.version }] },
          },
        ]);
    }
  }
  retryFeatureAvailability() {
    void this.features.refresh();
  }
  start(n: number) {
    if (n === 1 && !this.generationEnabled()) return;
    this.step.set(n);
    this.quick.set(n === 1);
    if (n === 1) {
      this.ensureCategories();
      this.load();
    } else if (n === -1) {
      this.load();
    }
  }
  back() {
    if (this.step() === 4) {
      this.job.set('');
      this.page.set(0);
      this.proposal.set(null);
    }
    this.step.update((n) => (n === -1 || (n === 2 && !this.quick()) ? 0 : n - 1));
  }
  async copy(id: string) {
    const ok = await this.dialog.confirm({
      title: this.i.t('books.copy'),
      message: this.i.t('books.copyConfirm'),
      confirmLabel: this.i.t('books.copy'),
    });
    if (ok && !this.inactive())
      this.send(
        this.commands.prepare('POST /api/v1/books/{id}/duplicate', { path: { id }, query: {} }),
        (r) => this.go('studio', r.id),
      );
  }
  generate() {
    if (!this.quick()) {
      this.step.set(4);
      return;
    }
    if (!this.generationEnabled()) {
      this.io.error.set(
        this.generationUnavailable()
          ? 'errors.featureAvailabilityError'
          : 'books.generationDisabled',
      );
      return;
    }
    const data = {
      title: this.title(),
      description: this.description(),
      dedication: this.dedication(),
      language: this.language(),
      size: this.size(),
      landscape: this.landscape(),
      theme: this.theme() || null,
      template: this.template() || null,
      group: 'manual',
      strategy: 'ordered',
      styles: [this.style()],
      cover: this.cover() || null,
      placements: this.tray().map((e) => e.source),
    };
    this.failed.set(false);
    this.send(this.commands.prepare('POST /api/v1/books/generation/preview', { body: data }), () =>
      queueMicrotask(() => {
        if (!this.inactive())
          this.send(
            this.commands.prepare('POST /api/v1/books/generation/jobs', { body: data }),
            (r) => this.watch(r.id),
            (error) => {
              if (error.code === 'feature.disabled') {
                this.io.error.set('books.generationDisabled');
              }
            },
          );
      }),
    );
  }
  watch(id: string) {
    this.step.set(4);
    this.quick.set(true);
    this.job.set(id);
    this.failed.set(false);
    this.io.read(
      this.jobs.watch('generation', id),
      (r) => {
        if (r.outcome === 'completed')
          this.io.read(
            this.api.request('GET /api/v1/books/generation/jobs/{id}/proposals', { path: { id } }),
            (v) => {
              this.proposal.set(v.choices[0] ?? null);
              this.title.set(v.choices[0]?.design.title ?? '');
            },
            'proposal',
          );
        else if (r.outcome !== 'pending') this.failed.set(true);
      },
      'watch',
    );
  }
  cancel() {
    this.io.write(
      this.api.request('POST /api/v1/books/generation/jobs/{id}/cancel', {
        path: { id: this.job() },
      }),
      () => {
        this.io.cancel('watch');
        this.back();
      },
    );
  }
  create() {
    const ticket = this.quick()
      ? this.commands.prepare('POST /api/v1/books/generation/jobs/{id}/accept', {
          path: { id: this.job() },
          body: { index: 0 },
        })
      : this.commands.prepare('POST /api/v1/books', { body: { design: this.design() } });
    this.send(ticket, (r) => this.result.set(r.id));
  }
  reorderPreviewPage(idx: number, delta: number) {
    const p = this.proposal();
    if (p) {
      const pages = reordered(p.design.pages, idx, delta);
      if (pages !== p.design.pages) {
        this.proposal.set({ ...p, design: { ...p.design, pages } });
        this.page.set(idx + delta);
      }
    }
  }
  swatch(c: Schema['CatalogView'], key: 'background' | 'accent' = 'background') {
    try {
      const p: unknown = JSON.parse(c.definition ?? '{}');
      if (p && typeof p === 'object') {
        const rec = p as Record<string, unknown>;
        const candidate = key === 'accent' ? (rec['accent'] ?? rec['text']) : rec['background'];
        if (typeof candidate === 'string' && /^#[0-9a-f]{6}$/i.test(candidate)) {
          return candidate;
        }
      }
      return key === 'accent' ? '#4f46e5' : '#fff5e3';
    } catch {
      return key === 'accent' ? '#4f46e5' : '#fff5e3';
    }
  }
}
