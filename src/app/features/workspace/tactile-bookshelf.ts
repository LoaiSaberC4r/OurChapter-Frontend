import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideBookOpen, LucidePlus } from '@lucide/angular';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { bookCoverMediaId, type BookSummaryModel } from '@domains/workspace/index';
import { MotionPreferencesService } from '@shared/motion/motion';
import { LivingText } from '@shared/typography/living-text';
import { localPreview } from '@shared/ui/cards';
import { StateView } from '@shared/ui/feedback';
import { SanctuaryEmblem } from './sanctuary-emblem';

@Component({
  selector: 'oc-tactile-bookshelf',
  imports: [
    RouterLink,
    TranslatePipe,
    LivingText,
    StateView,
    SanctuaryEmblem,
    LucideBookOpen,
    LucidePlus,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="bookshelf-section oc-stack"
      [attr.data-dir]="motion.isRtl() ? 'rtl' : 'ltr'"
      aria-labelledby="recent-books-heading"
      data-testid="books-section"
    >
      <div class="section-head">
        <div class="head-cluster">
          <oc-sanctuary-emblem kind="tome" />
          <div class="head-copy">
            <h2 id="recent-books-heading">
              <a routerLink="/app/books" class="head-link">
                <oc-living-text
                  tag="span"
                  variant="display"
                  reveal="curtain"
                  [delayMs]="100"
                  [durationMs]="1350"
                  [text]="'books.library' | t"
                />
              </a>
            </h2>
            <oc-living-text
              class="section-sub"
              variant="body"
              reveal="ink"
              [delayMs]="320"
              [durationMs]="1750"
              [text]="'workspace.booksWhisper' | t"
            />
          </div>
        </div>
        <a routerLink="/app/books" class="twilight-link">
          {{ 'workspace.booksViewAll' | t }}
        </a>
      </div>

      @if (loading()) {
        <oc-state state="loading" [label]="'common.loading' | t" />
      } @else if (error()) {
        <oc-state
          state="error"
          [label]="'workspace.recentBooksUnavailable' | t"
          [actionLabel]="'workspace.retrySection' | t"
          (action)="retry.emit()"
        />
      } @else if (books().length) {
        <div class="shelf-stage">
          <span class="gallery-cone" aria-hidden="true"></span>
          <div class="books-row">
            @for (book of books(); track book.id) {
              <button type="button" class="book-volume" (click)="openBook.emit(book.id)">
                <span class="book-shell">
                  <span class="book-spine" aria-hidden="true"></span>
                  <span class="book-pages-edge" aria-hidden="true"></span>
                  <span class="book-cover">
                    @if (coverOf(book); as src) {
                      <img
                        [src]="src"
                        [alt]="bookCoverAlt(book)"
                        loading="lazy"
                        (error)="markFailed(src)"
                      />
                    } @else {
                      <span class="velvet-cover" aria-hidden="true">
                        <svg viewBox="0 0 120 150" class="velvet-filigree">
                          <rect
                            x="12"
                            y="12"
                            width="96"
                            height="126"
                            rx="6"
                            fill="none"
                            stroke="rgba(224,231,255,0.42)"
                            stroke-width="1.2"
                          />
                          <rect
                            x="19"
                            y="19"
                            width="82"
                            height="112"
                            rx="4"
                            fill="none"
                            stroke="rgba(253,230,138,0.34)"
                            stroke-width="0.9"
                          />
                          <path
                            d="M60 56 C52 46 40 52 44 63 C48 73 60 80 60 80 C60 80 72 73 76 63 C80 52 68 46 60 56 Z"
                            fill="rgba(196,181,253,0.42)"
                            stroke="#fde68a"
                            stroke-width="1.2"
                          />
                        </svg>
                      </span>
                    }
                    <span class="cover-sheen" aria-hidden="true"></span>
                  </span>
                </span>

                <span class="book-details">
                  <bdi class="book-title">{{ book.title }}</bdi>
                  @if (bookMeta(book); as meta) {
                    <small class="book-updated"
                      ><bdi>{{ meta }}</bdi></small
                    >
                  }
                  <span class="book-badges">
                    <span class="book-seal" [class.final]="book.final">
                      {{
                        (book.final ? 'workspace.bookStatusFinal' : 'workspace.bookStatusDraft') | t
                      }}
                    </span>
                    <small class="book-ver">
                      {{ 'workspace.bookVersion' | t: { version: numberOf(book.version) } }}
                    </small>
                  </span>
                </span>
              </button>
            }
          </div>
          <div class="shelf-ledge" aria-hidden="true"></div>
        </div>
      } @else {
        <div class="books-empty">
          <div class="empty-book-icon" aria-hidden="true">
            <svg lucideBookOpen [size]="28"></svg>
          </div>
          <p>{{ 'workspace.recentBooksEmpty' | t }}</p>
          <a routerLink="/app/books/new" class="twilight-cta">
            <svg lucidePlus [size]="16" aria-hidden="true"></svg>
            {{ 'workspace.booksEmptyCta' | t }}
          </a>
        </div>
      }
    </section>
  `,
  styleUrl: './tactile-bookshelf.scss',
})
export class TactileBookshelf {
  private readonly i18n = inject(I18n);
  protected readonly motion = inject(MotionPreferencesService);

  readonly books = input.required<readonly BookSummaryModel[]>();
  readonly loading = input(false);
  readonly error = input(false);
  readonly photoUrls = input<Readonly<Record<string, string>>>({});

  readonly openBook = output<string>();
  readonly retry = output<void>();

  private readonly failedUrls = signal<ReadonlySet<string>>(new Set());

  protected coverOf(book: BookSummaryModel): string | null {
    const id = bookCoverMediaId(book);
    if (!id) return null;
    const raw = this.photoUrls()[id] ?? '';
    if (!raw || this.failedUrls().has(raw)) return null;
    return localPreview(raw);
  }

  protected markFailed(url: string) {
    this.failedUrls.update((set) => {
      const next = new Set(set);
      next.add(url);
      return next;
    });
  }

  protected bookCoverAlt(book: BookSummaryModel): string {
    return this.i18n.t('workspace.recentBooksCoverAlt', { title: book.title });
  }

  protected numberOf(value: number | string): number {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
  }

  protected bookMeta(book: BookSummaryModel): string {
    const raw = book.updated ?? book.created;
    if (!raw) return '';
    try {
      return this.i18n.t('workspace.bookUpdated', { date: this.i18n.instant(raw) });
    } catch {
      return '';
    }
  }
}
