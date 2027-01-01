import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  LucideCalendar,
  LucideImage,
  LucideMapPin,
  LucidePencil,
  LucideSparkles,
} from '@lucide/angular';
import { TranslatePipe } from '@core/i18n/i18n';
import type { MemoryCardModel } from '@domains/memories/index';
import { Discussion } from './discussion';

/**
 * Full-Twilight Living Memory Card with photo-reactive Ambilight glow, specular hover sheen,
 * floating high-contrast date/location pills, tinted category glass badges, and twilight social controls.
 */
@Component({
  selector: 'oc-memory-gallery-card',
  imports: [
    RouterLink,
    TranslatePipe,
    LucideCalendar,
    LucideMapPin,
    LucideImage,
    LucidePencil,
    LucideSparkles,
    Discussion,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './memory-gallery-card.scss',
  template: `
    <article
      class="memory-card"
      [class.is-selected]="selected()"
      [class.is-timeline]="timelineMode()"
      [attr.data-testid]="'memory-card-' + item().id"
    >
      @if (preview(); as ambilight) {
        <img class="card-ambilight" [src]="ambilight" alt="" aria-hidden="true" />
      }

      <div class="media-stage">
        <a
          class="photo-link"
          [routerLink]="['/app/memories', item().id]"
          (click)="remembered.emit()"
        >
          <div class="photo-box">
            @if (preview(); as src) {
              <img
                [src]="src"
                [alt]="'memories.cardPhotoAlt' | t: { title: item().title }"
                loading="lazy"
              />
            } @else {
              <span class="photo-fallback" aria-hidden="true">
                <svg lucideImage [size]="34"></svg>
              </span>
            }
          </div>
        </a>

        <label class="select-pill" [class.checked]="selected()">
          <input type="checkbox" [checked]="selected()" (change)="toggled.emit(item())" />
          <span>{{ 'memories.select' | t }}</span>
        </label>

        <div class="photo-meta-ribbon">
          <span class="date-pill">
            <svg lucideCalendar [size]="13" aria-hidden="true"></svg>
            <time [attr.datetime]="item().date">{{ formattedDate() }}</time>
          </span>
          @if (item().location) {
            <span class="location-pill">
              <svg lucideMapPin [size]="13" aria-hidden="true"></svg>
              <bdi>{{ item().location }}</bdi>
            </span>
          }
        </div>
      </div>

      <div class="card-body">
        <a
          class="title-link"
          [routerLink]="['/app/memories', item().id]"
          (click)="remembered.emit()"
        >
          <h2 class="card-title">
            <bdi>{{ item().title }}</bdi>
          </h2>
        </a>

        @if (item().categories?.length) {
          <div class="cat-badges" data-testid="memory-card-categories">
            @for (cat of item().categories ?? []; track cat.id) {
              @if (!cat.hidden) {
                <span class="cat-badge" [style.--cat-accent]="cat.color || '#a5b4fc'">
                  <span class="cat-dot" aria-hidden="true"></span>
                  <bdi>{{ cat.name }}</bdi>
                </span>
              }
            }
          </div>
        }

        <div class="social-wrap">
          <oc-social [id]="item().id" [summary]="item().social" (changed)="socialChanged.emit()" />
        </div>

        <div class="card-actions">
          <a
            class="card-open-btn"
            [routerLink]="['/app/memories', item().id]"
            [attr.data-testid]="'memory-open-' + item().id"
            (click)="remembered.emit()"
          >
            <svg lucideSparkles [size]="14" aria-hidden="true"></svg>
            {{ 'memories.cardView' | t }}
          </a>
          <a
            class="card-edit-btn"
            [routerLink]="['/app/memories', item().id, 'edit']"
            [attr.data-testid]="'memory-edit-' + item().id"
            (click)="remembered.emit()"
          >
            <svg lucidePencil [size]="14" aria-hidden="true"></svg>
            {{ 'memories.cardEdit' | t }}
          </a>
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
}
