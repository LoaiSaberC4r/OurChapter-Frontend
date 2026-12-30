import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import {
  LucideBookOpen,
  LucideCake,
  LucideCalendar,
  LucideCalendarHeart,
  LucideCamera,
  LucideCoffee,
  LucideFaceGrinning,
  LucideFolderOpen,
  LucideGem,
  LucideGift,
  LucideHeart,
  LucideHeartHandshake,
  LucideHouse,
  LucideHouseHeart,
  LucideMapPin,
  LucideMountain,
  LucideMusic,
  LucidePartyPopper,
  LucidePlane,
  LucideSparkles,
  LucideStar,
  LucideSun,
  LucideTreePalm,
  LucideTrophy,
  LucideUsers,
  LucideUtensils,
} from '@lucide/angular';

@Component({
  selector: 'oc-category-icon',
  imports: [
    LucideHeart,
    LucideGem,
    LucideHeartHandshake,
    LucideTreePalm,
    LucideCake,
    LucideCalendarHeart,
    LucidePlane,
    LucideCoffee,
    LucideMountain,
    LucideGift,
    LucidePartyPopper,
    LucideHouseHeart,
    LucideUsers,
    LucideUtensils,
    LucideSparkles,
    LucideSun,
    LucideTrophy,
    LucideHouse,
    LucideFaceGrinning,
    LucideCamera,
    LucideCalendar,
    LucideStar,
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
      @case ('ring') {
        <svg lucideGem [size]="size()" aria-hidden="true"></svg>
      }
      @case ('wedding') {
        <svg lucideHeartHandshake [size]="size()" aria-hidden="true"></svg>
      }
      @case ('island') {
        <svg lucideTreePalm [size]="size()" aria-hidden="true"></svg>
      }
      @case ('cake') {
        <svg lucideCake [size]="size()" aria-hidden="true"></svg>
      }
      @case ('calendar-heart') {
        <svg lucideCalendarHeart [size]="size()" aria-hidden="true"></svg>
      }
      @case ('plane') {
        <svg lucidePlane [size]="size()" aria-hidden="true"></svg>
      }
      @case ('coffee') {
        <svg lucideCoffee [size]="size()" aria-hidden="true"></svg>
      }
      @case ('mountain') {
        <svg lucideMountain [size]="size()" aria-hidden="true"></svg>
      }
      @case ('gift') {
        <svg lucideGift [size]="size()" aria-hidden="true"></svg>
      }
      @case ('party') {
        <svg lucidePartyPopper [size]="size()" aria-hidden="true"></svg>
      }
      @case ('family') {
        <svg lucideHouseHeart [size]="size()" aria-hidden="true"></svg>
      }
      @case ('users') {
        <svg lucideUsers [size]="size()" aria-hidden="true"></svg>
      }
      @case ('utensils') {
        <svg lucideUtensils [size]="size()" aria-hidden="true"></svg>
      }
      @case ('sparkles') {
        <svg lucideSparkles [size]="size()" aria-hidden="true"></svg>
      }
      @case ('sun') {
        <svg lucideSun [size]="size()" aria-hidden="true"></svg>
      }
      @case ('trophy') {
        <svg lucideTrophy [size]="size()" aria-hidden="true"></svg>
      }
      @case ('home') {
        <svg lucideHouse [size]="size()" aria-hidden="true"></svg>
      }
      @case ('smile') {
        <svg lucideFaceGrinning [size]="size()" aria-hidden="true"></svg>
      }
      @case ('camera') {
        <svg lucideCamera [size]="size()" aria-hidden="true"></svg>
      }
      @case ('calendar') {
        <svg lucideCalendar [size]="size()" aria-hidden="true"></svg>
      }
      @case ('star') {
        <svg lucideStar [size]="size()" aria-hidden="true"></svg>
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
