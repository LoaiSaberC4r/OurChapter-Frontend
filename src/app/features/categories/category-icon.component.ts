import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import {
  LucideBookOpen,
  LucideCalendar,
  LucideCamera,
  LucideFolderOpen,
  LucideGift,
  LucideHeart,
  LucideHome,
  LucideMapPin,
  LucideMusic,
  LucidePlane,
  LucideSparkles,
  LucideStar,
  LucideUtensils,
} from '@lucide/angular';

@Component({
  selector: 'oc-category-icon',
  imports: [
    LucideHeart,
    LucideSparkles,
    LucidePlane,
    LucideCamera,
    LucideHome,
    LucideUtensils,
    LucideCalendar,
    LucideStar,
    LucideGift,
    LucideMusic,
    LucideMapPin,
    LucideBookOpen,
    LucideFolderOpen,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @switch (icon()) {
      @case ('heart') {
        <svg lucideHeart [size]="size()" aria-hidden="true"></svg>
      }
      @case ('sparkles') {
        <svg lucideSparkles [size]="size()" aria-hidden="true"></svg>
      }
      @case ('plane') {
        <svg lucidePlane [size]="size()" aria-hidden="true"></svg>
      }
      @case ('camera') {
        <svg lucideCamera [size]="size()" aria-hidden="true"></svg>
      }
      @case ('home') {
        <svg lucideHome [size]="size()" aria-hidden="true"></svg>
      }
      @case ('utensils') {
        <svg lucideUtensils [size]="size()" aria-hidden="true"></svg>
      }
      @case ('calendar') {
        <svg lucideCalendar [size]="size()" aria-hidden="true"></svg>
      }
      @case ('star') {
        <svg lucideStar [size]="size()" aria-hidden="true"></svg>
      }
      @case ('gift') {
        <svg lucideGift [size]="size()" aria-hidden="true"></svg>
      }
      @case ('music') {
        <svg lucideMusic [size]="size()" aria-hidden="true"></svg>
      }
      @case ('map-pin') {
        <svg lucideMapPin [size]="size()" aria-hidden="true"></svg>
      }
      @case ('book-open') {
        <svg lucideBookOpen [size]="size()" aria-hidden="true"></svg>
      }
      @default {
        <svg lucideFolderOpen [size]="size()" aria-hidden="true"></svg>
      }
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
  `,
})
export class CategoryIconComponent {
  readonly icon = input<string | null | undefined>(null);
  readonly size = input(18);
}
