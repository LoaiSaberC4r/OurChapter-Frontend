import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  LucideBookOpen,
  LucideCalendar,
  LucideImage,
  LucideMapPin,
  LucidePencil,
} from '@lucide/angular';
import { TranslatePipe } from '@core/i18n/i18n';
import type { MemoryCardModel } from '@domains/memories/index';
import { Discussion } from './discussion';

/**
 * Velvet Keepsake Book Folio Memory Card (DD-021):
 * - Tactile hardcover book silhouette with stitched golden spine and layered ivory page edges.
 * - Hanging silk bookmark ribbon tinted by the memory's primary category.
 * - 100% uncropped full-frame photograph (`object-fit: contain`) mounted over soft photo-reactive Ambilight.
 * - Quiet icon-forward social controls & 3D hover cover reveal.
 */
@Component({
  selector: 'oc-memory-gallery-card',
  imports: [
    RouterLink,
    TranslatePipe,
    LucideBookOpen,
    LucideCalendar,
    LucideMapPin,
    LucideImage,
    LucidePencil,
    Discussion,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './memory-gallery-card.scss',
  template: `
    <article
      class="memory-folio"
      [class.is-selected]="selected()"
      [class.is-timeline]="timelineMode()"
      [style.--ribbon-color]="primaryCategory()?.color || '#fde68a'"
      [attr.data-testid]="'memory-card-' + item().id"
    >
      <span class="book-spine" aria-hidden="true"></span>
      <span class="page-edges" aria-hidden="true"></span>

      @if (primaryCategory(); as ribbonCat) {
        <span class="silk-ribbon" aria-hidden="true">
          <bdi>{{ ribbonCat.name }}</bdi>
        </span>
      }

      @if (preview(); as ambilight) {
        <img class="card-ambilight" [src]="ambilight" alt="" aria-hidden="true" />
      }

      <div class="folio-stage">
        <a
          class="photo-link"
          [routerLink]="['/app/memories', item().id]"
          (click)="remembered.emit()"
        >
          <div class="photo-frame">
            @if (preview(); as src) {
              <img class="photo-backdrop" [src]="src" alt="" aria-hidden="true" />
              <img
                class="photo-full"
                [src]="src"
                [alt]="'memories.cardPhotoAlt' | t: { title: item().title }"
                loading="lazy"
              />
            } @else {
              <span class="photo-fallback" aria-hidden="true">
                <svg lucideImage [size]="34"></svg>
              </span>
            }
            <span class="photo-corner c-tl" aria-hidden="true"></span>
            <span class="photo-corner c-tr" aria-hidden="true"></span>
            <span class="photo-corner c-bl" aria-hidden="true"></span>
            <span class="photo-corner c-br" aria-hidden="true"></span>
          </div>
        </a>

        <label class="select-pill" [class.checked]="selected()">
          <input type="checkbox" [checked]="selected()" (change)="toggled.emit(item())" />
          <span>{{ 'memories.select' | t }}</span>
        </label>
      </div>

      <div class="folio-body">
        <div class="folio-meta">
          <span class="meta-stamp">
            <svg lucideCalendar [size]="13" aria-hidden="true"></svg>
            <time [attr.datetime]="item().date">{{ formattedDate() }}</time>
          </span>
          @if (item().location) {
            <span class="meta-stamp location">
              <svg lucideMapPin [size]="13" aria-hidden="true"></svg>
              <bdi>{{ item().location }}</bdi>
            </span>
          }
        </div>

        <a
          class="title-link"
          [routerLink]="['/app/memories', item().id]"
          (click)="remembered.emit()"
        >
          <h2 class="folio-title">
            <bdi>{{ item().title }}</bdi>
          </h2>
        </a>

        @if (item().description) {
          <p class="folio-excerpt" dir="auto">{{ item().description }}</p>
        }

        @if (visibleCategories().length) {
          <div class="cat-badges" data-testid="memory-card-categories">
            @for (cat of visibleCategories(); track cat.id) {
              <span class="cat-badge" [style.--cat-accent]="cat.color || '#a5b4fc'">
                <span class="cat-dot" aria-hidden="true"></span>
                <bdi>{{ cat.name }}</bdi>
              </span>
            }
          </div>
        }

        <div class="folio-footer">
          <div class="social-wrap">
            <oc-social
              [id]="item().id"
              [summary]="item().social"
              [compact]="true"
              (changed)="socialChanged.emit()"
            />
          </div>

          <div class="folio-actions">
            <a
              class="folio-open-btn"
              [routerLink]="['/app/memories', item().id]"
              [attr.data-testid]="'memory-open-' + item().id"
              (click)="remembered.emit()"
            >
              <svg lucideBookOpen [size]="15" aria-hidden="true"></svg>
              <span>{{ 'memories.cardView' | t }}</span>
            </a>
            <a
              class="folio-edit-btn"
              [routerLink]="['/app/memories', item().id, 'edit']"
              [attr.data-testid]="'memory-edit-' + item().id"
              [attr.aria-label]="'memories.cardEdit' | t"
              [attr.title]="'memories.cardEdit' | t"
              (click)="remembered.emit()"
            >
              <svg lucidePencil [size]="15" aria-hidden="true"></svg>
            </a>
          </div>
        </div>
      </div>
    </article>
  `,
})
export class MemoryGalleryCard {
  readonly item = input.required<MemoryCardModel>();
  readonly preview = input<string | null>(null);
  readonly selected = input(false);
  readonly timelineMode = input(false);
  readonly formattedDate = input.required<string>();

  readonly toggled = output<MemoryCardModel>();
  readonly remembered = output<void>();
  readonly socialChanged = output<void>();

  protected readonly visibleCategories = computed(() =>
    (this.item().categories ?? []).filter((cat) => !cat.hidden),
  );

  protected readonly primaryCategory = computed(() => this.visibleCategories()[0] ?? null);
}
