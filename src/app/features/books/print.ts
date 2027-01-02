import { present } from './model';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@core/i18n/i18n';
import { Jobs, type JobResult } from '@core/operations/jobs';
import { ScrollAwaken } from '@shared/motion/scroll-awaken';
import { LivingText } from '@shared/typography/living-text';
import { ToastService } from '@shared/ui/feedback';
import { Surface } from './base';
import { BookWorldEmblem } from './book-world-emblem';
import { Scene } from './scene';
import { ranges, originalDpi, type Item, type Schema, type Design } from './model';

export async function isValidPdfBlob(blob: Blob): Promise<boolean> {
  if (blob.size < 5) return false;
  if (blob.type.toLowerCase().startsWith('application/pdf')) return true;
  if (!blob.type || blob.type === 'application/octet-stream') {
    const header = await blob.slice(0, 5).text();
    return header === '%PDF-';
  }
  return false;
}

export function safePdfFilename(title?: string | null): string {
  const cleaned = (title ?? '')
    .replace(/[\\/:*?"<>|\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  return (cleaned || 'OurChapter') + '.pdf';
}
@Component({
  selector: 'oc-print',
  imports: [
    TranslatePipe,
    RouterLink,
    FormsModule,
    Scene,
    ScrollAwaken,
    LivingText,
    BookWorldEmblem,
  ],
  template: ` <section class="bookspace stack print-page" data-testid="book-export-page">
    <header class="row split print-hero" ocScrollAwaken>
      <div class="row print-title">
        <oc-book-world-emblem kind="export" [active]="true" />
        <div class="stack print-heading">
          <oc-living-text
            class="print-whisper"
            variant="handwritten"
            reveal="ink"
            [durationMs]="1550"
            [text]="'books.exportWhisper' | t"
          />
          <oc-living-text
            class="book-hero-h1"
            tag="h1"
            variant="display"
            reveal="curtain"
            [delayMs]="150"
            [durationMs]="1350"
            [text]="'books.export' | t"
          />
        </div>
      </div>
      <a [routerLink]="['/app/books', id]">{{ 'books.back' | t }}</a>
    </header>
    @if (io.error(); as err) {
      <p role="alert">
        {{ err | t }}
        @if (retry(); as again) {
          <button (click)="again()">{{ 'common.retry' | t }}</button>
        } @else {
          <button (click)="job() ? watch(job()) : load()">{{ 'common.retry' | t }}</button>
        }
      </p>
    }
    @if (io.loading()) {
      <p role="status">{{ 'common.loading' | t }}</p>
    }
    @if (design(); as d) {
      <div class="print-grid" [class.job]="!!job()">
        <div class="stack pane" ocScrollAwaken>
          <h2 dir="auto">{{ d.title }}</h2>
          @if (job()) {
            @if (pages()[0]; as cover) {
              <div class="proof-cover">
                <oc-scene [page]="cover" [printing]="true" [codes]="codes()" />
                @if (outcome() === 'ready') {
                  <b aria-hidden="true">✓</b>
                }
              </div>
            }
            @if (outcome() === 'pending') {
              <progress></progress>
              <p role="status">{{ 'books.preparing' | t }}</p>
              <p>{{ 'books.exportContinue' | t }}</p>
            } @else if (outcome() === 'ready') {
              <h2 class="good">{{ 'books.ready' | t }}</h2>
            } @else {
              <p role="alert">{{ 'books.' + outcome() | t }}</p>
            }
            <p class="summary-line">
              {{ 'books.pages' | t: { count: pages().length } }} · {{ size() }} ·
              {{ (high() ? 'books.high' : 'books.standard') | t }}
              @if (size() !== 'square') {
                · {{ (landscape() ? 'books.landscape' : 'books.portrait') | t }}
              }
            </p>
            <p class="summary-line">
              {{ 'books.revision' | t }} {{ i.number(revision || +(book()?.version ?? 0)) }} ·
              {{ 'books.numbers' | t }} {{ (numbers() ? 'books.on' : 'books.off') | t }} ·
              {{ 'books.codes' | t }} {{ (codes() ? 'books.on' : 'books.off') | t }}
            </p>
            @if (outcome() === 'ready') {
              @if (exportWarning(); as warn) {
                <p role="alert">{{ 'books.' + warn | t }}</p>
              }
              <p>{{ 'books.expiry' | t }} {{ i.instant(until()) }}</p>
              <p>{{ 'books.copies' | t }}</p>
              <div class="row">
                <button
                  class="primary"
                  data-testid="export-download-pdf"
                  [disabled]="downloading()"
                  (click)="download(false)"
                >
                  {{ (downloading() ? 'books.downloading' : 'books.download') | t }}</button><button
                  data-testid="export-preview-pdf"
                  [disabled]="downloading()"
                  (click)="download(true)"
                >
                  {{ 'books.preview' | t }}
                </button>
              </div>
            } @else if (outcome() === 'pending') {
              <button class="risk" [disabled]="io.busy()" (click)="cancel()">
                {{ 'books.cancel' | t }}
              </button>
            }
            @if (outcome() !== 'pending') {
              <button (click)="settings()">
                {{ 'books.settings' | t }}
              </button>
            }
            <a routerLink="/app/books">{{ 'books.library' | t }}</a>
          } @else {
            <a [routerLink]="['/app/books', id, 'versions']"
              >{{ 'books.revision' | t }} {{ i.number(revision || +(book()?.version ?? 0)) }}</a
            >
            <label
              >{{ 'books.size' | t
              }}<select [(ngModel)]="size" (ngModelChange)="landscape.set(false)">
                @for (s of ['A4', 'A5', 'square']; track s) {
                  <option [value]="s">{{ 'books.' + s | t }}</option>
                }
              </select></label
            >
            @if (size() !== 'square') {
              <label
                ><input type="checkbox" [(ngModel)]="landscape" />{{ 'books.landscape' | t }}</label
              >
            }
            <label><input type="checkbox" [(ngModel)]="high" />{{ 'books.high' | t }}</label>
            <label
              ><input type="checkbox" [(ngModel)]="covers" (change)="index.set(0)" />{{
                'books.covers' | t
              }}</label
            >
            <label><input type="checkbox" [(ngModel)]="numbers" />{{ 'books.numbers' | t }}</label>
            <label><input type="checkbox" [(ngModel)]="codes" />{{ 'books.codes' | t }}</label>
            <label
              >{{ 'books.range' | t
              }}<input type="text" dir="ltr" [(ngModel)]="range" (input)="index.set(0)"
            /></label>
            @if (!book()?.final) {
              <p class="summary-line">{{ 'books.draftExportHint' | t }}</p>
            }
            @if (!pages().length) {
              @if (!d.pages.length) {
                <p role="alert">{{ 'books.emptyPagesHint' | t }}</p>
                <a [routerLink]="['/app/books', id, 'studio']">{{ 'books.continue' | t }}</a>
              } @else {
                <p role="alert">{{ 'books.invalidRange' | t }}</p>
              }
            }
            <p class="summary-line">
              {{ 'books.pages' | t: { count: pages().length } }} · {{ size() }} ·
              {{ (high() ? 'books.high' : 'books.standard') | t }}
              @if (size() !== 'square') {
                · {{ (landscape() ? 'books.landscape' : 'books.portrait') | t }}
              }
            </p>
            <button
              class="primary"
              (click)="submit()"
              [disabled]="io.busy() || !!retry() || !pages().length || unsafe().length > 0"
            >
              {{ 'books.export' | t }}
            </button>
            @for (n of unsafe(); track n) {
              <button class="risk" (click)="index.set(n)">
                {{ 'books.qr.invalid' | t }} · {{ i.number(n + 1) }}
              </button>
            }
            @for (receipt of recent(); track receipt.id) {
              <button (click)="recover(receipt)">
                {{ 'books.resumeJob' | t }} · {{ i.instant(receipt.until) }}
              </button>
            }
          }
        </div>
        <div class="stack preview" ocScrollAwaken>
          <div class="row split">
            <h2>{{ 'books.preview' | t }}</h2>
            <button [attr.aria-pressed]="guides()" (click)="guides.set(!guides())">
              {{ 'books.guides' | t }}
            </button>
          </div>
          @if (pages()[index()]; as p) {
            <div class="row zoom">
              <button
                (click)="zoom.set(zoom() - 25)"
                [disabled]="zoom() <= 50"
                [attr.aria-label]="'books.zoomOut' | t"
              >
                −
              </button>
              <button (click)="zoom.set(100)">
                {{ 'books.fit' | t }} · {{ i.number(zoom()) }}%
              </button>
              <button
                (click)="zoom.set(zoom() + 25)"
                [disabled]="zoom() >= 300"
                [attr.aria-label]="'books.zoomIn' | t"
              >
                +
              </button>
              <button (click)="refreshPreview()">{{ 'books.refreshPreview' | t }}</button>
            </div>
            <div class="zoomport">
              @for (render of [previewKey()]; track render) {
                <div
                  class="paper"
                  [style.inline-size]="
                    'min(' +
                    zoom() +
                    '%, ' +
                    zoom() * 3.6 +
                    'px, calc(var(--height) * ' +
                    (ratio() * zoom()) / 100 +
                    '))'
                  "
                  [class.guide]="guides()"
                  [style.aspect-ratio]="ratio()"
                >
                  <oc-scene
                    [style.inline-size.%]="width()"
                    [page]="p"
                    [printing]="true"
                    [codes]="codes()"
                  />
                  @if (numbers()) {
                    <span>{{ i.number(index() + 1) }}</span>
                  }
                </div>
              }
            </div>
            <div class="row split">
              <button [disabled]="index() === 0" (click)="index.set(index() - 1)">
                {{ 'common.previous' | t }}</button>{{ i.number(index() + 1)
              }}<button [disabled]="index() >= pages().length - 1" (click)="index.set(index() + 1)">
                {{ 'common.next' | t }}
              </button>
            </div>
            @if (!revision && !book()?.final && !job()) {
              <button (click)="editPage(p.id)">{{ 'books.editPage' | t }}</button>
            }
            @for (photo of photos(); track photo.id) {
              <button (click)="inspect(photo)">
                {{ 'books.originalResolution' | t }} · {{ i.number($index + 1) }}
                @if (quality(); as q) {
                  @if (q.id === photo.id) {
                    {{ i.number(q.dpi) }} {{ 'books.dpi' | t }}
                    @if (q.dpi < 300) {
                      · {{ 'books.print.resolution' | t }}
                    }
                  }
                }
              </button>
            }
            <div class="strip">
              @for (x of pages().slice(start(), start() + 9); track x.id) {
                <button (click)="index.set(start() + $index)" [attr.aria-pressed]="x.id === p.id">
                  <oc-scene [page]="x" [printing]="true" [codes]="codes()" />{{
                    i.number(start() + $index + 1)
                  }}
                </button>
              }
            </div>
          }
        </div>
      </div>
    }
  </section>`,
  styles: `
    .print-page {
      max-inline-size: 1320px;
      margin-inline: auto;
    }
    .print-hero {
      padding: 20px;
      border-radius: 16px;
      border: 1px solid var(--bk-line);
      box-shadow: 0 18px 40px -28px rgba(4, 2, 18, 0.9);
      background:
        radial-gradient(circle at 12% 0%, rgba(16, 185, 129, 0.16), transparent 52%),
        radial-gradient(circle at 86% 100%, rgba(124, 58, 237, 0.24), transparent 55%),
        linear-gradient(145deg, rgba(24, 18, 56, 0.94), rgba(14, 10, 36, 0.96));
    }
    .print-title {
      gap: 14px;
    }
    .print-heading {
      gap: 4px;
    }
    .print-whisper {
      color: #fde68a;
      font-size: 1rem;
    }
    .print-grid {
      display: grid;
      grid-template-columns: minmax(320px, 36fr) minmax(0, 64fr);
      gap: 20px;
      align-items: start;
    }
    .summary-line {
      margin: 0;
      padding: 8px 12px;
      border-radius: 8px;
      background: var(--bk-canvas);
      border: 1px solid var(--bk-line);
      font-size: 14px;
    }
    .preview {
      background: linear-gradient(160deg, rgba(20, 15, 48, 0.92), rgba(11, 8, 28, 0.96));
      border: 1px solid var(--bk-line);
      padding: 20px;
      border-radius: 14px;
      min-inline-size: 0;
    }
    .proof-cover {
      position: relative;
      inline-size: min(55%, 160px);
      margin: auto;
    }
    .proof-cover b {
      position: absolute;
      inset-inline-end: -10px;
      inset-block-end: -10px;
      border-radius: 50%;
      background-color: #059669;
      color: white;
      font-size: 24px;
      inline-size: 40px;
      text-align: center;
    }
    .job progress {
      inline-size: 100%;
      accent-color: var(--bk-gold);
    }
    .job .pane {
      text-align: center;
    }
    .zoomport {
      --height: 62dvh;
      max-block-size: var(--height);
      overflow: auto;
      min-inline-size: 0;
    }
    .zoom {
      justify-content: center;
    }
    .paper {
      position: relative;
      display: grid;
      place-items: center;
      inline-size: min(100%, 420px);
      margin: auto;
      background: white;
      color: #181436;
      box-shadow: 0 14px 34px rgba(4, 2, 18, 0.72);
    }
    .guide::after {
      position: absolute;
      inset: 4%;
      border: 1px dashed #4f46e5;
      content: '';
    }
    .paper span {
      position: absolute;
      inset-block-end: 1%;
    }
    @media (max-width: 959px) {
      .print-grid {
        grid-template-columns: minmax(0, 1fr);
      }
      .print-grid:not(.job) .preview {
        grid-row: 1;
      }
      .zoomport {
        --height: 38dvh;
      }
      .zoom button {
        min-inline-size: 44px;
        min-block-size: 44px;
        padding-inline: 10px;
      }
    }
  `,
})
export class Print extends Surface {
  private jobs = inject(Jobs);
  private toast = inject(ToastService);
  readonly design = signal<Design | null>(null);
  readonly downloading = signal(false);
  readonly exportWarning = signal<string | null>(null);
  readonly size = signal('A4');
  readonly landscape = signal(false);
  readonly high = signal(false);
  readonly numbers = signal(false);
  readonly covers = signal(true);
  readonly codes = signal(true);
  readonly range = signal('');
  readonly index = signal(0);
  readonly guides = signal(false);
  readonly zoom = signal(100);
  readonly previewKey = signal(0);
  readonly photos = computed(
    () =>
      this.pages()[this.index()]?.elements.filter(
        (e) => e.kind === 'photo' && e.media && e.print !== false && !e.style?.hidden,
      ) ?? [],
  );
  readonly inspected = signal<{ id: string; width: number; height: number } | null>(null);
  readonly quality = computed(() => {
    const row = this.inspected(),
      page = this.pages()[this.index()];
    const element = this.photos().find((p) => p.id === row?.id);
    return row && page && element
      ? { id: row.id, dpi: originalDpi(element, row.width, row.height, this.scale(page)) }
      : null;
  });
  private scale(p: Schema['Canvas']) {
    const w = this.size() === 'A5' ? 148 : 210,
      h = this.size() === 'A4' ? 297 : 210;
    return Math.min((this.landscape() ? h : w) / +p.width, (this.landscape() ? w : h) / +p.height);
  }
  readonly unsafe = computed(() =>
    this.codes()
      ? this.pages().flatMap((p, n) =>
          p.elements.some(
            (e) =>
              e.qr &&
              e.print !== false &&
              !e.style?.hidden &&
              (+e.width * this.scale(p) < 25 ||
                +e.x < 0 ||
                +e.y < 0 ||
                +e.x + +e.width > +p.width ||
                +e.y + +e.height > +p.height),
          )
            ? [n]
            : [],
        )
      : [],
  );
  inspect(photo: Item) {
    if (!photo.media) return;
    this.inspected.set(null);
    this.io.read(
      this.media.metadata(photo.media),
      (v) => {
        if (v.id === photo.media && this.photos().some((p) => p === photo))
          this.inspected.set({ id: photo.id, width: +v.width, height: +v.height });
      },
      'resolution',
    );
  }
  refreshPreview() {
    this.inspected.set(null);
    this.io.cancel('resolution');
    this.previewKey.update((k) => k + 1);
  }
  editPage(id: string) {
    const position = this.design()?.pages.findIndex((p) => p.id === id);
    if (position === undefined || position < 0) return;
    void this.router.navigate(['/app/books', this.id, 'studio'], {
      state: { position, version: Number(this.book()?.version) },
    });
  }
  settings() {
    this.io.cancel('job');
    this.io.cancel('download');
    this.job.set('');
    this.outcome.set('pending');
    this.io.error.set(null);
  }
  readonly recent = signal<Schema['PrintReceipt'][]>([]);
  readonly job = signal('');
  readonly until = signal('');
  readonly outcome = signal<JobResult['outcome']>('pending');
  readonly pages = computed(() => {
    const pages = this.design()?.pages ?? [];
    const ids = this.range().trim() ? ranges(this.range(), pages) : null;
    return pages.filter(
      (p) => (!ids || ids.includes(p.id)) && (this.covers() || !p.details?.coverSide),
    );
  });
  readonly ratio = computed(() => {
    const r = this.size() === 'square' ? 1 : this.size() === 'A5' ? 148 / 210 : 210 / 297;
    return this.landscape() ? 1 / r : r;
  });
  readonly width = computed(() => {
    const p = this.pages()[this.index()];
    return p ? Math.min(100, (100 * +p.width) / +p.height / this.ratio()) : 100;
  });
  readonly start = computed(() => Math.max(0, this.index() - 4));
  private releases = new Set<() => void>();
  constructor() {
    super();
    this.load();
  }
  override clear() {
    this.design.set(null);
    this.inspected.set(null);
    this.job.set('');
    this.until.set('');
    this.downloading.set(false);
    this.exportWarning.set(null);
    this.recent.set([]);
    this.releases.forEach((f) => f());
    this.releases.clear();
  }
  load() {
    this.read(() => {
      const show = (d: Design) => {
        this.design.set(d);
        this.size.set(d.size ?? 'A4');
        this.landscape.set(!!d.landscape);
      };
      if (this.revision)
        this.io.read(
          this.api.request('GET /api/v1/books/{id}/revisions/{number}', {
            path: { id: this.id, number: this.revision },
          }),
          show,
          'history',
        );
      else show(present(this.book()).design);
      this.io.read(
        this.api.request('GET /api/v1/exports/books/{id}', { path: { id: this.id } }),
        (v) =>
          this.recent.set(
            v.filter((x) => +x.revision === (this.revision || Number(this.book()?.version))),
          ),
        'receipts',
      );
    });
  }
  recover(receipt: Schema['PrintReceipt']) {
    const s = receipt.settings;
    this.size.set(s.size ?? 'A4');
    this.landscape.set(!!s.landscape);
    this.high.set(!!s.highQuality);
    this.covers.set(s.includeCovers !== false);
    this.numbers.set(!!s.pageNumbers);
    this.codes.set(s.includeQr !== false);
    this.range.set(
      s.pages
        ?.map((id) => present(this.design()).pages.findIndex((p) => p.id === id) + 1)
        .join(',') ?? '',
    );
    this.index.set(0);
    this.watch(receipt.id);
  }
  submit() {
    if (this.unsafe().length || !this.pages().length) return;
    this.send(
      this.commands.prepare('POST /api/v1/exports', {
        body: {
          kind: 'pdf',
          target: this.id,
          revision: this.revision || present(this.book()).version,
          print: {
            size: this.size(),
            landscape: this.landscape(),
            highQuality: this.high(),
            pages: this.pages().map((p) => p.id),
            pageNumbers: this.numbers(),
            includeCovers: this.covers(),
            includeQr: this.codes(),
          },
        },
      }),
      (r) => this.watch(r.id),
    );
  }
  watch(id: string) {
    this.io.error.set(null);
    this.exportWarning.set(null);
    this.job.set(id);
    this.io.read(
      this.jobs.watch('export', id),
      (r) => {
        this.outcome.set(r.outcome);
        if ('until' in r.status) this.until.set(r.status.until);
        if ('warning' in r.status && typeof r.status.warning === 'string' && r.status.warning) {
          this.exportWarning.set(r.status.warning);
        }
      },
      'job',
    );
  }
  async cancel() {
    const ok = await this.dialog.confirm({
      title: this.i.t('books.cancel'),
      message: this.i.t('books.cancelConfirm'),
      confirmLabel: this.i.t('books.cancel'),
      danger: true,
    });
    if (ok && !this.inactive())
      this.io.write(
        this.api.request('DELETE /api/v1/exports/{id}', { path: { id: this.job() } }),
        () => {
          this.io.cancel('job');
          this.outcome.set('cancelled');
        },
      );
  }
  download(preview: boolean) {
    const id = this.job();
    if (!id || this.downloading()) return;
    const untilMs = this.until() ? Date.parse(this.until()) : Number.NaN;
    if (Number.isFinite(untilMs) && untilMs <= Date.now()) {
      this.outcome.set('expired');
      return;
    }
    this.downloading.set(true);
    this.io.error.set(null);
    this.io.read(
      this.api.request('GET /api/v1/exports/{id}/download', { path: { id }, maxBytes: 250000000 }),
      (blob) => {
        void isValidPdfBlob(blob).then((valid) => {
          this.downloading.set(false);
          if (!valid || id !== this.job() || this.inactive()) {
            this.io.error.set('errors.unavailable');
            return;
          }
          const pdfBlob =
            blob.type === 'application/pdf' ? blob : new Blob([blob], { type: 'application/pdf' });
          const h = this.media.createLocalPreview(pdfBlob);
          const a = document.createElement('a');
          a.href = h.url;
          a.style.display = 'none';
          if (preview) {
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
          } else {
            a.download = safePdfFilename(this.design()?.title);
          }
          document.body.appendChild(a);
          a.click();
          a.remove();
          if (!preview) {
            this.toast.success(this.i.t('books.downloadStarted'), { key: 'pdf-download' });
          }
          const release = () => h.release();
          this.releases.add(release);
          setTimeout(() => {
            release();
            this.releases.delete(release);
          }, 60000);
        });
      },
      'download',
      (err) => {
        this.downloading.set(false);
        if (err.status === 404 || err.status === 410) {
          this.outcome.set('revoked');
        }
      },
    );
  }
}
