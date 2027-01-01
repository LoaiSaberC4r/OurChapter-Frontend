import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideImage } from '@lucide/angular';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { categoryNumeric, type CategoryModel } from '@domains/categories/index';
import { LivingText } from '@shared/typography/living-text';
import { localPreview } from '@shared/ui/cards';
import { StateView } from '@shared/ui/feedback';
import { SanctuaryEmblem } from './sanctuary-emblem';

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

@Component({
  selector: 'oc-category-folios',
  imports: [RouterLink, TranslatePipe, LivingText, StateView, SanctuaryEmblem, LucideImage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="folios-section oc-stack"
      aria-labelledby="categories-overview-heading"
      data-testid="categories-section"
    >
      <div class="section-head">
        <div class="head-cluster">
          <oc-sanctuary-emblem kind="folio" />
          <div class="head-copy">
            <oc-living-text
              tag="h2"
              headingId="categories-overview-heading"
              class="section-title"
              variant="display"
              reveal="curtain"
              [delayMs]="100"
              [durationMs]="1350"
              [text]="'workspace.categoriesOverviewTitle' | t"
            />
            <oc-living-text
              class="section-sub"
              variant="body"
              reveal="ink"
              [delayMs]="320"
              [durationMs]="1750"
              [text]="'workspace.categoriesWhisper' | t"
            />
          </div>
        </div>
        <a routerLink="/app/categories" class="twilight-link">
          {{ 'workspace.categoriesViewAll' | t }}
        </a>
      </div>

      @if (loading()) {
        <oc-state state="loading" [label]="'common.loading' | t" />
      } @else if (error()) {
        <oc-state
          state="error"
          [label]="'workspace.categoriesOverviewUnavailable' | t"
          [actionLabel]="'workspace.retrySection' | t"
          (action)="retry.emit()"
        />
      } @else if (categories().length) {
        <div class="folios-grid">
          @for (cat of categories(); track cat.id) {
            <button
              type="button"
              class="folio-card"
              [style.--folio-accent]="safeAccent(cat.color)"
              (click)="openCategory.emit(cat.id)"
            >
              <span class="folio-tab" aria-hidden="true"></span>
              <span class="folio-body">
                <span class="folio-sheet">
                  @if (previewOf(cat.id); as src) {
                    <img [src]="src" [alt]="cat.name" loading="lazy" (error)="markFailed(src)" />
                  } @else {
                    <span class="folio-placeholder" aria-hidden="true">
                      <svg lucideImage [size]="24"></svg>
                    </span>
                  }
                </span>
                <span class="folio-meta">
                  <bdi class="folio-name">{{ cat.name }}</bdi>
                  <small class="folio-count">{{ categoryMeta(cat) }}</small>
                </span>
              </span>
            </button>
          }
        </div>
      } @else {
        <oc-state state="empty" [label]="'workspace.categoriesOverviewEmpty' | t" />
      }
    </section>
  `,
  styleUrl: './category-folios.scss',
})
export class CategoryFolios {
  private readonly i18n = inject(I18n);

  readonly categories = input.required<readonly CategoryModel[]>();
  readonly loading = input(false);
  readonly error = input(false);
  readonly previews = input<Readonly<Record<string, string>>>({});

  readonly openCategory = output<string>();
  readonly retry = output<void>();

  private readonly failedUrls = signal<ReadonlySet<string>>(new Set());

  protected safeAccent(color: string | null | undefined): string {
    const clean = color?.trim() ?? '';
    return HEX_COLOR.test(clean) ? clean : '#7c3aed';
  }

  protected previewOf(categoryId: string): string | null {
    const raw = this.previews()[categoryId] ?? '';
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

  protected categoryMeta(cat: CategoryModel): string {
    return this.i18n.t('categories.memoryCount', { count: categoryNumeric(cat.memoryCount) });
  }
}
