import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowLeft, LucideCheckCircle2 } from '@lucide/angular';
import { TranslatePipe } from '@core/i18n/i18n';
import { LiveResource } from '@core/realtime/live-resource';
import { ScrollAwaken } from '@shared/motion/scroll-awaken';
import { LivingText } from '@shared/typography/living-text';
import { ToastService } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';
import { Surface } from './base';
import { BookWorldEmblem } from './book-world-emblem';
import { present, type Schema } from './model';
import { Cover } from './scene';

@Component({
  selector: 'oc-details',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TranslatePipe,
    RouterLink,
    Cover,
    Modal,
    ScrollAwaken,
    LivingText,
    BookWorldEmblem,
    LucideArrowLeft,
    LucideCheckCircle2,
  ],
  template: `<section class="bookspace stack details-page" data-testid="book-details-page">
    <a class="back-pill" routerLink="/app/books">
      <svg lucideArrowLeft [size]="16" class="oc-direction" aria-hidden="true"></svg>
      {{ 'books.library' | t }}
    </a>
    @if (io.loading()) {
      <p role="status">{{ 'common.loading' | t }}</p>
    }
    @if (io.error(); as err) {
      <p role="alert">
        {{ err | t }}
        <button (click)="retry() ? retry()?.() : read()">{{ 'common.retry' | t }}</button>
      </p>
    }
    @if (book(); as b) {
      <article class="pane hero-card two" ocScrollAwaken>
        <div class="cover-stage">
          <oc-cover [title]="b.design.title" [photo]="b.design.cover" />
        </div>
        <div class="stack">
          <div class="row badges">
            <oc-book-world-emblem kind="details" />
            <span class="badge" [class.final]="b.final">{{
              (b.final ? 'books.final' : 'books.draft') | t
            }}</span>
            @if (b.editions) {
              <span class="badge">{{
                'books.edition' | t: { number: i.number(+b.editions) }
              }}</span>
            }
          </div>
          <oc-living-text
            class="whisper-line"
            variant="handwritten"
            reveal="ink"
            [durationMs]="1550"
            [text]="'books.detailsWhisper' | t"
          />
          <oc-living-text
            class="book-hero-h1"
            tag="h1"
            variant="display"
            reveal="curtain"
            [delayMs]="160"
            [durationMs]="1350"
            [text]="b.design.title"
          />
          <small
            >{{ 'books.pages' | t: { count: b.design.pages.length } }} ·
            {{ 'books.chapters' | t: { count: b.design.binding?.chapters?.length ?? 0 } }} ·
            {{ 'books.' + (b.design.size || 'A4') | t }}
            @if (b.design.size !== 'square') {
              · {{ (b.design.landscape ? 'books.landscape' : 'books.portrait') | t }}
            }
          </small>
          @if (b.design.description) {
            <p dir="auto">{{ b.design.description }}</p>
          }
          <p class="status-hint">
            {{ (b.final ? 'books.finalStatusHint' : 'books.draftStatusHint') | t }}
          </p>
          <div class="actions">
            @if (b.final) {
              <button class="primary" [disabled]="io.busy()" (click)="reopen()">
                {{ 'books.reopen' | t }}
              </button>
            } @else {
              <a class="primary" [routerLink]="['studio']">{{ 'books.continue' | t }}</a>
              <a
                class="finalize-cta"
                [routerLink]="['studio']"
                [state]="{ openReview: true }"
                data-testid="book-review-finalize"
              >
                <svg lucideCheckCircle2 [size]="16" aria-hidden="true"></svg>
                {{ 'books.reviewAndFinalize' | t }}
              </a>
            }
            <a [routerLink]="['read']">{{ 'books.read' | t }}</a>
            <a [routerLink]="['versions']">{{ 'books.history' | t }}</a>
            <a [routerLink]="['export']">{{ 'books.export' | t }}</a>
            <button (click)="copy()" [disabled]="io.busy()">{{ 'books.copy' | t }}</button>
            <button class="risk" (click)="remove.open()" [disabled]="io.busy()">
              {{ 'books.deleteBook' | t }}
            </button>
          </div>
        </div>
      </article>
      <section class="pane stack activity-card" ocScrollAwaken>
        <div class="row">
          <oc-book-world-emblem kind="activity" />
          <oc-living-text
            class="book-hero-h2"
            tag="h2"
            variant="display"
            reveal="curtain"
            [delayMs]="120"
            [durationMs]="1300"
            [text]="'books.activity' | t"
          />
        </div>
        @for (item of activities(); track item.id) {
          <div class="row split activity-row">
            <span>{{ 'books.' + activityKey(item.action) | t }}</span>
            <small>{{ i.instant(item.at) }}</small>
          </div>
        } @empty {
          <small>{{ 'books.noActivity' | t }}</small>
        }
      </section>
      <oc-modal
        #remove
        [heading]="'books.deleteBook' | t"
        [danger]="true"
        [closeLabel]="'books.cancel' | t"
        [confirmLabel]="'books.deleteBook' | t"
        (confirmed)="drop()"
        >{{ 'books.recovery' | t }}</oc-modal
      >
    }
  </section>`,
  styles: `
    .details-page {
      max-inline-size: 1040px;
      margin-inline: auto;
    }
    .back-pill {
      justify-self: start;
      border-radius: 999px;
      padding-inline: 16px;
      color: #fde68a;
      border-color: rgba(253, 230, 138, 0.34);
    }
    .status-hint {
      margin: 0;
      color: var(--bk-secondary);
      font-size: 0.92rem;
      line-height: 1.55;
    }
    .finalize-cta {
      background: linear-gradient(135deg, rgba(16, 185, 129, 0.2), rgba(5, 150, 105, 0.32));
      border-color: rgba(110, 231, 183, 0.52);
      color: #ecfdf5;
    }
    .finalize-cta:hover {
      background: linear-gradient(135deg, rgba(16, 185, 129, 0.32), rgba(5, 150, 105, 0.45));
      border-color: #6ee7b7;
    }
    .hero-card {
      align-items: center;
      grid-template-columns: minmax(170px, 250px) minmax(0, 1fr);
    }
    .cover-stage {
      display: grid;
      place-items: center;
    }
    .hero-card oc-cover {
      max-inline-size: 225px;
      margin: auto;
    }
    .whisper-line {
      color: #fde68a;
      font-size: 1.05rem;
    }
    @media (max-width: 767px) {
      .hero-card {
        grid-template-columns: minmax(0, 1fr);
      }
      .hero-card oc-cover {
        max-inline-size: 170px;
      }
    }
    .badges {
      gap: 10px;
    }
    .badge {
      padding: 4px 12px;
      border-radius: 999px;
      font-size: 13px;
      font-weight: 700;
      background: var(--bk-tint);
      border: 1px solid rgba(253, 230, 138, 0.35);
      color: #fef3c7;
    }
    .badge.final {
      background: var(--bk-success-bg);
      border-color: rgba(110, 231, 183, 0.45);
      color: var(--bk-success);
    }
    .actions {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 10px;
    }
    .activity-row {
      padding-block: 8px;
      border-block-end: 1px solid var(--bk-line);
    }
    .activity-row:last-child {
      border-block-end: 0;
    }
  `,
})
export class Details extends Surface {
  private live = inject(LiveResource);
  private toast = inject(ToastService);
  readonly activities = signal<Schema['AuditView'][]>([]);

  constructor() {
    super();
    effect(() => {
      this.live.revision();
      untracked(() => {
        if (!this.io.busy()) {
          this.read(() => this.loadActivities());
        }
      });
    });
  }

  override clear() {
    this.activities.set([]);
  }

  loadActivities() {
    this.io.read(
      this.api.request('GET /api/v1/books/{id}/activities', { path: { id: this.id } }),
      (rows) => this.activities.set(rows.slice(0, 12)),
      'activities',
      () => this.activities.set([]),
    );
  }

  activityKey(action: string): string {
    if (action.endsWith('.created')) return 'created';
    if (action.endsWith('.deleted')) return 'deleteBook';
    if (action.endsWith('.restored')) return 'restore';
    return 'modified';
  }

  reopen() {
    this.send(
      this.commands.prepare('POST /api/v1/books/{id}/reopen', {
        path: { id: this.id },
        body: { version: present(this.book()).version },
      }),
      () => {
        this.toast.success(this.i.t('books.reopen'), { key: 'book-reopen' });
        this.go('studio');
      },
    );
  }

  copy() {
    this.send(
      this.commands.prepare('POST /api/v1/books/{id}/duplicate', {
        path: { id: this.id },
        query: {},
      }),
      (x) => this.go('studio', x.id),
    );
  }

  drop() {
    this.io.write(
      this.api.request('POST /api/v1/deleted', {
        body: { kind: 'book', target: this.id, version: present(this.book()).version },
      }),
      () => void this.router.navigate(['/app/books']),
    );
  }
}
