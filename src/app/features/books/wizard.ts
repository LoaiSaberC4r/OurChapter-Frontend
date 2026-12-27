import { present } from './model';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { LucideBookOpen, LucideLibrary, LucideImages, LucideCheck } from '@lucide/angular';
import { switchMap, timer } from 'rxjs';
import { TranslatePipe } from '@core/i18n/i18n';
import { Jobs } from '@core/operations/jobs';
import { MemoriesDomain, type MemoryCardModel } from '@domains/memories/index';
import { CategoriesDomain, type CategoryModel } from '@domains/categories/index';
import { type MediaAssetRef } from '@domains/media/index';
import { MediaPickerDialogComponent } from '@features/media/index';
import { Surface } from './base';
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
    LucideBookOpen,
    LucideLibrary,
    LucideImages,
    LucideCheck,
    TranslatePipe,
    MediaPickerDialogComponent,
    Cover,
    Picture,
    Scene,
  ],
  templateUrl: './wizard.html',
  styles: `
    .choices {
      text-align: center;
    }
    .choices h1 {
      margin-block: 32px;
    }
    .choices > div {
      margin-block-start: 32px;
    }
    .choice {
      padding: 0 0 20px;
      overflow: hidden;
    }
    .choice svg {
      inline-size: 40%;
      block-size: 170px;
      stroke-width: 0.8;
      color: #794b36;
    }
    .art {
      display: grid;
      place-items: center;
      inline-size: 100%;
      background: #f0e4d3;
      min-block-size: 230px;
    }
    .choice:nth-child(2) .art {
      background: #e1e3cf;
      color: #45462e;
    }
    .choice p,
    .choice h2,
    .choice button {
      margin-inline: 16px;
    }
    .pick {
      display: grid;
      grid-template-columns: minmax(0, 3fr) minmax(240px, 1fr);
      gap: 16px;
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
      max-block-size: 65dvh;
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
    .preview {
      background: #e8e2df;
      padding: 32px;
      border-radius: 12px;
    }
    .preview oc-scene {
      max-inline-size: 330px;
      margin: auto;
    }
    .swatch {
      display: block;
      inline-size: 36px;
      block-size: 36px;
      border: 1px solid #897267;
      border-radius: 50%;
    }
    @media (max-width: 959px) {
      .pick {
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
      .art {
        min-block-size: 128px;
      }
      .choice svg {
        block-size: 100px;
      }
    }
  `,
})
export class Wizard extends Surface {
  private memories = inject(MemoriesDomain);
  private categories = inject(CategoriesDomain);
  private jobs = inject(Jobs);
  readonly step = signal(this.router.currentNavigation()?.extras.state?.['quick'] ? 1 : 0);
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
  constructor() {
    super();
    this.load();
    this.io.read(this.categories.list(), (v) => this.cats.set(v), 'categories');
    this.io.read(
      this.api.request('GET /api/v1/books/generation/jobs', {}),
      (p) => this.pending.set(p),
      'pending',
    );
    this.io.read(
      this.api.request('GET /api/v1/catalog', {}),
      (c) => this.catalog.set(c.filter((x) => x.published && !!x.definition)),
      'catalog',
    );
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
  reset() {
    if (confirm(this.i.t('books.clearConfirm'))) this.tray.set([]);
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
  start(n: number) {
    this.step.set(n);
    this.quick.set(n === 1);
    if (n === -1) this.load();
  }
  back() {
    if (this.step() === 4) {
      this.job.set('');
      this.page.set(0);
      this.proposal.set(null);
    }
    this.step.update((n) => (n === -1 || (n === 2 && !this.quick()) ? 0 : n - 1));
  }
  copy(id: string) {
    if (confirm(this.i.t('books.copyConfirm')))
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
  swatch(c: Schema['CatalogView']) {
    try {
      const p: unknown = JSON.parse(c.definition ?? '{}');
      return p &&
        typeof p === 'object' &&
        'background' in p &&
        typeof p.background === 'string' &&
        /^#[0-9a-f]{6}$/i.test(p.background)
        ? p.background
        : '#fff';
    } catch {
      return '#fff';
    }
  }
}
