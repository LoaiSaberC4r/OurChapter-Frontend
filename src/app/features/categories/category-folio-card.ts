import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  LucideArrowDown,
  LucideArrowUp,
  LucideEye,
  LucideEyeOff,
  LucideGripVertical,
  LucideImage,
  LucidePencil,
  LucideRotateCcw,
  LucideSparkles,
  LucideTrash2,
} from '@lucide/angular';
import { TranslatePipe } from '@core/i18n/i18n';
import { categoryNumeric, type CategoryModel } from '@domains/categories/index';
import { Button } from '@shared/ui/buttons';
import { CategoryIconComponent } from './category-icon.component';

function iconContrastColor(hex: string | null | undefined): string {
  const clean = (hex ?? '').trim();
  const match = /^#([0-9a-f]{6})$/i.exec(clean);
  if (!match) return '#ffffff';
  const raw = match[1] ?? '7c3aed';
  const r = parseInt(raw.slice(0, 2), 16);
  const g = parseInt(raw.slice(2, 4), 16);
  const b = parseInt(raw.slice(4, 6), 16);
  const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luma > 0.62 ? '#140f30' : '#ffffff';
}

/**
 * Hand-bound Illuminated Velvet Archive Folio card for S13 Categories.
 * Displays sculpted category-color index tab, live ambient color aura,
 * auto-contrasting floating medallion, tactile reorder controls, and clear actions.
 */
@Component({
  selector: 'oc-category-folio-card',
  imports: [
    RouterLink,
    TranslatePipe,
    LucidePencil,
    LucideEye,
    LucideEyeOff,
    LucideRotateCcw,
    LucideTrash2,
    LucideArrowUp,
    LucideArrowDown,
    LucideGripVertical,
    LucideImage,
    LucideSparkles,
    Button,
    CategoryIconComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './category-folio-card.scss',
  template: `
    <article
      class="category-card"
      [class.hidden-cat]="category().hidden"
      [class.drag-over]="dragOver()"
      [style.--folio-accent]="category().color || '#7c3aed'"
      [attr.draggable]="canReorder()"
      [attr.data-testid]="'category-card-' + category().id"
      [attr.data-position]="category().position"
      (dragstart)="dragStart.emit($event)"
      (dragover)="dragOverEvent.emit($event)"
      (dragleave)="dragLeave.emit()"
      (drop)="dropped.emit($event)"
      (dragend)="dragEnd.emit()"
    >
      <div class="folio-tab-bar" aria-hidden="true">
        <span class="folio-tab-tongue"></span>
        <span class="folio-tab-line"></span>
      </div>

      <span class="folio-aura" aria-hidden="true"></span>

      <div class="cover-wrap">
        @if (preview(); as src) {
          <img
            [src]="src"
            [alt]="'categories.formImageAlt' | t: { name: category().name }"
            loading="lazy"
          />
        } @else {
          <span class="cover-fallback" aria-hidden="true">
            <svg lucideImage [size]="34"></svg>
          </span>
        }

        <span
          class="icon-pill"
          [style.background]="category().color || null"
          [style.color]="medallionForeground()"
          [class.colored]="!!category().color"
          aria-hidden="true"
        >
          <oc-category-icon [icon]="category().icon" [size]="19" />
        </span>

        <span class="cover-count-badge" data-testid="category-memory-count">
          {{ 'categories.memoryCount' | t: { count: memoryCount() } }}
        </span>
      </div>

      <div class="card-body">
        <div class="card-title-row">
          <h2 class="card-title">
            <bdi>{{ category().name }}</bdi>
          </h2>

          @if (canReorder()) {
            <div class="order-controls">
              <span
                class="drag-handle"
                [attr.title]="'categories.dragHandleLabel' | t: { name: category().name }"
                aria-hidden="true"
              >
                <svg lucideGripVertical [size]="16"></svg>
              </span>
              <button
                ocButton
                variant="ghost"
                class="order-btn"
                [attr.data-testid]="'category-move-up-' + category().id"
                [iconLabel]="'categories.moveUpLabel' | t: { name: category().name }"
                [blocked]="isFirst() || reordering() || busy()"
                (click)="moveUp.emit()"
              >
                <svg lucideArrowUp [size]="16" aria-hidden="true"></svg>
              </button>
              <button
                ocButton
                variant="ghost"
                class="order-btn"
                [attr.data-testid]="'category-move-down-' + category().id"
                [iconLabel]="'categories.moveDownLabel' | t: { name: category().name }"
                [blocked]="isLast() || reordering() || busy()"
                (click)="moveDown.emit()"
              >
                <svg lucideArrowDown [size]="16" aria-hidden="true"></svg>
              </button>
            </div>
          }
        </div>

        <div class="badges-row">
          <span class="pill">
            {{ (category().isDefault ? 'categories.badgeDefault' : 'categories.badgeCustom') | t }}
          </span>
          @if (category().hidden) {
            <span class="pill pill-hidden" data-testid="category-hidden-badge">
              {{ 'categories.badgeHidden' | t }}
            </span>
          }
        </div>

        @if (category().description) {
          <p class="card-desc">
            <bdi>{{ category().description }}</bdi>
          </p>
        }

        <div class="card-actions">
          @if (!category().hidden) {
            <a
              class="browse-btn"
              [routerLink]="['/app/memories']"
              [queryParams]="{ category: category().id }"
              [attr.data-testid]="'category-browse-' + category().id"
            >
              <svg lucideSparkles [size]="14" aria-hidden="true"></svg>
              {{ 'categories.browseMemories' | t }}
            </a>
          }
          <button
            ocButton
            variant="secondary"
            class="folio-btn"
            [attr.data-testid]="'category-edit-' + category().id"
            [blocked]="busy() || reordering()"
            (click)="edit.emit()"
          >
            <svg lucidePencil [size]="15" aria-hidden="true"></svg>
            {{ 'categories.editAction' | t }}
          </button>
          <button
            ocButton
            variant="ghost"
            class="folio-btn"
            [attr.data-testid]="'category-toggle-hidden-' + category().id"
            [loading]="toggling()"
            [blocked]="busy() || reordering()"
            (click)="toggleVisibility.emit()"
          >
            @if (category().hidden) {
              <svg lucideEye [size]="15" aria-hidden="true"></svg>
              {{ 'categories.showAction' | t }}
            } @else {
              <svg lucideEyeOff [size]="15" aria-hidden="true"></svg>
              {{ 'categories.hideAction' | t }}
            }
          </button>
          @if (category().isDefault) {
            <button
              ocButton
              variant="ghost"
              class="folio-btn"
              [attr.data-testid]="'category-reset-' + category().id"
              [blocked]="busy() || reordering()"
              (click)="resetDefault.emit()"
            >
              <svg lucideRotateCcw [size]="15" aria-hidden="true"></svg>
              {{ 'categories.resetAction' | t }}
            </button>
          }
          <button
            ocButton
            variant="danger"
            [attr.data-testid]="'category-delete-' + category().id"
            [blocked]="busy() || reordering()"
            (click)="remove.emit()"
          >
            <svg lucideTrash2 [size]="15" aria-hidden="true"></svg>
            {{ 'categories.deleteAction' | t }}
          </button>
        </div>
      </div>
    </article>
  `,
})
export class CategoryFolioCard {
  readonly category = input.required<CategoryModel>();
  readonly preview = input<string | null>(null);
  readonly canReorder = input(false);
  readonly isFirst = input(false);
  readonly isLast = input(false);
  readonly reordering = input(false);
  readonly busy = input(false);
  readonly toggling = input(false);
  readonly dragOver = input(false);

  readonly moveUp = output<void>();
  readonly moveDown = output<void>();
  readonly edit = output<void>();
  readonly toggleVisibility = output<void>();
  readonly resetDefault = output<void>();
  readonly remove = output<void>();
  readonly dragStart = output<DragEvent>();
  readonly dragOverEvent = output<DragEvent>();
  readonly dragLeave = output<void>();
  readonly dropped = output<DragEvent>();
  readonly dragEnd = output<void>();

  protected readonly memoryCount = computed(() => categoryNumeric(this.category().memoryCount));
  protected readonly medallionForeground = computed(() => iconContrastColor(this.category().color));
}
