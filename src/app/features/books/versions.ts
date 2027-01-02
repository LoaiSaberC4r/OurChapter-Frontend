import { present } from './model';
import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { TranslatePipe } from '@core/i18n/i18n';
import { Jobs, type JobResult } from '@core/operations/jobs';
import { ScrollAwaken } from '@shared/motion/scroll-awaken';
import { LivingText } from '@shared/typography/living-text';
import { Modal } from '@shared/ui/modal';
import { Surface } from './base';
import { BookWorldEmblem } from './book-world-emblem';
import { Cover, Scene } from './scene';
import type { Schema, Design } from './model';

interface RestorePlan {
  number: number;
  design: Design;
  crossSize: boolean;
  previewJobId: string;
  previewState: JobResult['outcome'];
  previewWarning: string | null;
  previewUntil: string;
  pdfUrl: string;
  releasePdf?: () => void;
}

@Component({
  selector: 'oc-versions',
  imports: [
    RouterLink,
    TranslatePipe,
    Scene,
    Cover,
    Modal,
    ScrollAwaken,
    LivingText,
    BookWorldEmblem,
  ],
  template: ` <section class="bookspace stack versions-page" data-testid="book-versions-page">
    <header class="pane row split versions-hero" ocScrollAwaken>
      <div class="row versions-title">
        <oc-book-world-emblem kind="versions" [active]="true" />
        <div class="stack versions-heading">
          <oc-living-text
            class="versions-whisper"
            variant="handwritten"
            reveal="ink"
            [durationMs]="1550"
            [text]="'books.versionsWhisper' | t"
          />
          <oc-living-text
            class="book-hero-h1"
            tag="h1"
            variant="display"
            reveal="curtain"
            [delayMs]="150"
            [durationMs]="1350"
            [text]="'books.history' | t"
          />
        </div>
      </div>
      <a [routerLink]="['/app/books', id]">{{ 'books.back' | t }}</a>
    </header>
    @if (io.loading()) {
      <p role="status">{{ 'common.loading' | t }}</p>
    }
    @if (io.error(); as err) {
      <p role="alert">
        {{ err | t }} <button (click)="load()">{{ 'common.retry' | t }}</button>
      </p>
    }
    @if (book(); as b) {
      <div class="versions-grid">
        <div class="stack timeline">
          @for (row of rows(); track row.number) {
            <article
              class="pane row timeline-card"
              [class.edition]="row.action === 'finalize'"
              ocScrollAwaken
            >
              <div class="timeline-thumb">
                <oc-cover [title]="b.design.title" [photo]="b.design.cover" />
              </div>
              <div class="stack timeline-body">
                <label class="row split">
                  <span class="row">
                    <input
                      type="checkbox"
                      [disabled]="chosen().length === 2 && !chosen().includes(+row.number)"
                      [checked]="chosen().includes(+row.number)"
                      (change)="toggle(+row.number)"
                    />
                    @if (row.action === 'finalize' && row.edition) {
                      <b>{{ 'books.edition' | t: { number: i.number(+row.edition) } }}</b>
                    } @else {
                      <b
                        >{{ (row.action === 'finalize' ? 'books.final' : 'books.revision') | t }}
                        {{ i.number(+row.number) }}</b
                      >
                    }
                  </span>
                  @if (row.authorName) {
                    <small>{{ 'books.byAuthor' | t: { name: row.authorName } }}</small>
                  }
                </label>
                @if (row.recorded) {
                  <small>{{ i.instant(row.recorded) }}</small>
                }
                <div class="row">
                  <button (click)="go('read', id, +row.number)">{{ 'books.read' | t }}</button>
                  <button (click)="go('export', id, +row.number)">{{ 'books.export' | t }}</button>
                  @if (row.number !== b.version) {
                    <button [disabled]="io.busy()" (click)="beginRestore(+row.number)">
                      {{ 'books.restore' | t }}
                    </button>
                  }
                </div>
              </div>
            </article>
          }
          @if (more()) {
            <button (click)="load(true)">{{ 'books.more' | t }}</button>
          }
        </div>
        <div class="stack compare pane" ocScrollAwaken>
          <div class="row split">
            <h2>{{ 'books.compare' | t }}</h2>
            <button class="primary" [disabled]="chosen().length !== 2" (click)="compare()">
              {{ 'books.compare' | t }}
            </button>
          </div>
          @if (designs().length) {
            <div class="two">
              @for (d of designs(); track $index) {
                <div class="stack">
                  <div class="row split">
                    <h3 dir="auto">{{ d.title }}</h3>
                    @if (chosen()[$index]; as revNum) {
                      <small>{{ 'books.revision' | t }} {{ i.number(revNum) }}</small>
                    }
                  </div>
                  @if (d.pages[index()]; as p) {
                    <oc-scene [page]="p" />
                  } @else {
                    <p>{{ 'errors.unavailable' | t }}</p>
                  }
                </div>
              }
            </div>
            <div class="row split">
              <div class="row">
                <button [disabled]="!index()" (click)="index.set(index() - 1)">
                  {{ 'common.previous' | t }}</button><span>{{ i.number(index() + 1) }}</span
                ><button [disabled]="last()" (click)="index.set(index() + 1)">
                  {{ 'common.next' | t }}
                </button>
              </div>
              @if (chosen()[0]; as targetRev) {
                @if (targetRev !== +b.version) {
                  <button [disabled]="io.busy()" (click)="beginRestore(targetRev)">
                    {{ 'books.restore' | t }}
                  </button>
                }
              }
            </div>
            <div class="stack diffs">
              @for (diff of differences(); track $index) {
                <p class="diff-row">
                  <b>{{ 'books.' + diff.kind | t }}</b> · {{ 'books.' + diff.change | t }}
                  @if (diff.fields.length) {
                    · {{ diff.fields.join(', ') }}
                  }
                </p>
              } @empty {
                <p>{{ 'books.identical' | t }}</p>
              }
            </div>
          } @else {
            <p class="compare-hint">
              {{ 'books.compareHint' | t: { count: i.number(chosen().length) } }}
            </p>
          }
        </div>
      </div>

      <oc-modal
        #restoreModal
        [heading]="'books.restore' | t"
        [closeLabel]="'books.cancel' | t"
        (closed)="cancelRestore()"
      >
        @if (restorePlan(); as plan) {
          <div class="bookspace stack">
            @if (b.final) {
              <p>{{ 'books.reopenToRestore' | t }}</p>
            }
            @if (plan.crossSize) {
              <p>
                {{
                  'books.crossSizeRestoreHint'
                    | t: { size: formatLabel(plan.design.size, !!plan.design.landscape) }
                }}
              </p>
              <p>{{ 'books.pages' | t: { count: plan.design.pages.length } }}</p>
              @if (plan.design.pages[0]; as firstPage) {
                <div class="restore-preview">
                  <oc-scene [page]="firstPage" [printing]="true" />
                </div>
              }
              @if (!plan.previewJobId) {
                <button class="primary" [disabled]="io.busy()" (click)="queueRestorePreview()">
                  {{ 'books.previewSize' | t }}
                </button>
              } @else if (plan.previewState === 'pending') {
                <progress></progress>
                <p role="status">{{ 'books.preparing' | t }}</p>
              } @else if (plan.previewState === 'ready') {
                <p class="good">{{ 'books.previewReady' | t }}</p>
                @if (plan.previewWarning) {
                  <p role="alert">{{ 'books.' + plan.previewWarning | t }}</p>
                }
                @if (plan.pdfUrl) {
                  <a [href]="plan.pdfUrl" target="_blank" rel="noopener noreferrer">
                    {{ 'books.openRenderedPdf' | t }}
                  </a>
                }
                <button class="primary" [disabled]="io.busy()" (click)="confirmRestore()">
                  {{ 'books.confirmRestore' | t }}
                </button>
              } @else {
                <p role="alert">{{ 'books.failed' | t }}</p>
                <button [disabled]="io.busy()" (click)="queueRestorePreview()">
                  {{ 'common.retry' | t }}
                </button>
              }
            } @else {
              <p>{{ 'books.restoreConfirm' | t: { number: i.number(plan.number) } }}</p>
              <button class="primary" [disabled]="io.busy()" (click)="confirmRestore()">
                {{ 'books.restore' | t }}
              </button>
            }
          </div>
        }
      </oc-modal>
    }
  </section>`,
  styles: `
    .versions-page {
      max-inline-size: 1320px;
      margin-inline: auto;
    }
    .versions-hero {
      background:
        radial-gradient(circle at 12% 0%, rgba(124, 58, 237, 0.24), transparent 55%),
        linear-gradient(145deg, rgba(24, 18, 56, 0.94), rgba(14, 10, 36, 0.96));
    }
    .versions-title {
      gap: 14px;
    }
    .versions-heading {
      gap: 4px;
    }
    .versions-whisper {
      color: #fde68a;
      font-size: 1rem;
    }
    .versions-grid {
      display: grid;
      grid-template-columns: minmax(300px, 420px) minmax(0, 1fr);
      gap: 20px;
      align-items: start;
    }
    .timeline-card {
      align-items: start;
      gap: 14px;
      flex-wrap: nowrap;
      transition:
        border-color 220ms ease,
        transform 260ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .timeline-card:hover {
      border-color: rgba(253, 230, 138, 0.45);
      transform: translateY(-2px);
    }
    .timeline-card.edition {
      border-inline-start: 4px solid var(--bk-gold);
      background:
        linear-gradient(145deg, rgba(253, 230, 138, 0.08), transparent 45%), var(--bk-panel);
    }
    .timeline-thumb {
      flex: 0 0 72px;
    }
    .timeline-body {
      flex: 1;
      min-inline-size: 0;
      gap: 6px;
    }
    .compare {
      position: sticky;
      inset-block-start: 20px;
      max-block-size: 80dvh;
      overflow: auto;
    }
    .diff-row {
      margin: 0;
      padding: 6px 10px;
      border-radius: 6px;
      background: var(--bk-canvas);
      font-size: 14px;
    }
    .restore-preview {
      max-inline-size: 240px;
      margin-inline: auto;
    }
    @media (max-width: 959px) {
      .versions-grid {
        grid-template-columns: minmax(0, 1fr);
      }
      .compare {
        grid-row: 1;
        position: static;
        max-block-size: none;
      }
      .compare .two {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
  `,
})
export class Versions extends Surface {
  private readonly jobs = inject(Jobs);
  readonly restoreModal = viewChild<Modal>('restoreModal');
  readonly rows = signal<Schema['RevisionInfo'][]>([]);
  readonly more = signal(false);
  readonly chosen = signal<number[]>([]);
  readonly designs = signal<Design[]>([]);
  readonly differences = signal<Schema['Difference'][]>([]);
  readonly index = signal(0);
  readonly restorePlan = signal<RestorePlan | null>(null);
  readonly hasActivePreview = computed(() => !!this.restorePlan()?.previewJobId);

  constructor() {
    super();
    this.read(() => this.load());
  }
  override clear() {
    this.releasePlan();
    this.rows.set([]);
    this.designs.set([]);
    this.differences.set([]);
  }
  private releasePlan() {
    const plan = this.restorePlan();
    plan?.releasePdf?.();
    this.restorePlan.set(null);
  }
  formatLabel(size?: string | null, landscape?: boolean) {
    const s = size ?? 'A4';
    return s === 'square'
      ? this.i.t('books.square')
      : `${s} · ${this.i.t(landscape ? 'books.landscape' : 'books.portrait')}`;
  }
  load(append = false) {
    const old = append ? this.rows() : [];
    this.io.read(
      this.api.request('GET /api/v1/books/{id}/revisions', {
        path: { id: this.id },
        query: { after: old[0]?.number ?? 0 },
      }),
      (v) => {
        this.rows.set([...v.reverse(), ...old]);
        this.more.set(v.length === 100);
      },
      'revisions',
      () => this.clear(),
    );
  }
  toggle(n: number) {
    this.io.cancel('compare');
    this.designs.set([]);
    this.chosen.update((c) =>
      c.includes(n) ? c.filter((x) => x !== n) : [...c, n].sort((a, b) => a - b),
    );
  }
  compare() {
    const from = present(this.chosen()[0]),
      to = present(this.chosen()[1]),
      id = this.id;
    const revision = (number: number) =>
      this.api.request('GET /api/v1/books/{id}/revisions/{number}', { path: { id, number } });
    this.io.read(
      forkJoin([
        revision(from),
        revision(to),
        this.api.request('GET /api/v1/books/{id}/versions/compare', {
          path: { id },
          query: { from, to },
        }),
      ]),
      ([a, b, d]) => {
        this.designs.set([a, b]);
        this.index.set(0);
        this.differences.set(d);
      },
      'compare',
      () => this.clear(),
    );
  }
  last() {
    return this.designs().every((d) => d.pages.length <= this.index() + 1);
  }
  beginRestore(number: number) {
    const current = this.book();
    if (!current) return;
    this.io.read(
      this.api.request('GET /api/v1/books/{id}/revisions/{number}', {
        path: { id: this.id, number },
      }),
      (candidate) => {
        const curDesign = current.design;
        const curSize = curDesign.size ?? 'A4';
        const candSize = candidate.size ?? 'A4';
        const curLandscape = curSize === 'square' ? false : !!curDesign.landscape;
        const candLandscape = candSize === 'square' ? false : !!candidate.landscape;
        const crossSize =
          candidate.pages.length > 0 && (curSize !== candSize || curLandscape !== candLandscape);
        this.releasePlan();
        this.restorePlan.set({
          number,
          design: candidate,
          crossSize,
          previewJobId: '',
          previewState: 'pending',
          previewWarning: null,
          previewUntil: '',
          pdfUrl: '',
        });
        this.restoreModal()?.open();
      },
      'restoreCandidate',
    );
  }
  queueRestorePreview() {
    const plan = this.restorePlan();
    if (!plan) return;
    const size = plan.design.size ?? 'A4';
    const landscape = size === 'square' ? false : !!plan.design.landscape;
    this.send(
      this.commands.prepare('POST /api/v1/books/{id}/preview', {
        path: { id: this.id },
        body: { size, landscape, revision: plan.number },
      }),
      (receipt) => {
        this.restorePlan.update((p) =>
          p ? { ...p, previewJobId: receipt.id, previewState: 'pending' } : null,
        );
        this.io.read(
          this.jobs.watch('export', receipt.id),
          (res) => {
            const warning =
              'warning' in res.status && typeof res.status.warning === 'string'
                ? res.status.warning
                : null;
            const until = 'until' in res.status ? res.status.until : '';
            this.restorePlan.update((p) =>
              p && p.previewJobId === receipt.id
                ? { ...p, previewState: res.outcome, previewWarning: warning, previewUntil: until }
                : p,
            );
            if (res.outcome === 'ready') {
              this.io.read(
                this.api.request('GET /api/v1/exports/{id}/download', {
                  path: { id: receipt.id },
                  maxBytes: 250000000,
                }),
                (blob) => {
                  if (blob.type !== 'application/pdf') return;
                  const handle = this.media.createLocalPreview(blob);
                  this.restorePlan.update((p) => {
                    if (!p || p.previewJobId !== receipt.id) {
                      handle.release();
                      return p;
                    }
                    p.releasePdf?.();
                    return { ...p, pdfUrl: handle.url, releasePdf: () => handle.release() };
                  });
                },
                'restorePdf',
              );
            }
          },
          'restorePreview',
        );
      },
    );
  }
  confirmRestore() {
    const b = this.book(),
      plan = this.restorePlan();
    if (!b || !plan) return;
    if (plan.crossSize && (!plan.previewJobId || plan.previewState !== 'ready')) return;
    const submitRestore = (version: number | string) => {
      this.send(
        this.commands.prepare('POST /api/v1/books/{id}/revisions/{number}/restore', {
          path: { id: this.id, number: plan.number },
          body: {
            version,
            layoutPreview: plan.crossSize ? plan.previewJobId : null,
          },
        }),
        () => {
          this.releasePlan();
          this.restoreModal()?.close();
          this.go('studio');
        },
      );
    };
    if (b.final) {
      this.send(
        this.commands.prepare('POST /api/v1/books/{id}/reopen', {
          path: { id: this.id },
          body: { version: b.version },
        }),
        (reopened) => submitRestore(reopened.version ?? +b.version + 1),
      );
    } else {
      submitRestore(b.version);
    }
  }
  cancelRestore() {
    const plan = this.restorePlan();
    this.io.cancel('restorePreview');
    this.io.cancel('restorePdf');
    if (plan?.previewJobId) {
      this.io.write(
        this.api.request('DELETE /api/v1/exports/{id}', { path: { id: plan.previewJobId } }),
        () => {},
        () => {},
      );
    }
    this.releasePlan();
  }
}
