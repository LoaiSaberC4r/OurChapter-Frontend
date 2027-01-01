import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import {
  LucideBell,
  LucideBookOpen,
  LucideCamera,
  LucideCompass,
  LucideFolderOpen,
  LucideHeart,
  LucideHourglass,
  LucideHouse,
  LucideImages,
  LucideRotateCcw,
  LucideShield,
  LucideSparkles,
  LucideUser,
} from '@lucide/angular';
import type { WorkspaceNavIcon } from './access';

@Component({
  selector: 'oc-nav-icon',
  imports: [
    LucideBell,
    LucideBookOpen,
    LucideCamera,
    LucideCompass,
    LucideFolderOpen,
    LucideHeart,
    LucideHourglass,
    LucideHouse,
    LucideImages,
    LucideRotateCcw,
    LucideShield,
    LucideSparkles,
    LucideUser,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @switch (icon()) {
      @case ('home') {
        <svg lucideHouse [size]="size()" aria-hidden="true"></svg>
      }
      @case ('memories') {
        <svg lucideImages [size]="size()" aria-hidden="true"></svg>
      }
      @case ('categories') {
        <svg lucideFolderOpen [size]="size()" aria-hidden="true"></svg>
      }
      @case ('media') {
        <svg lucideCamera [size]="size()" aria-hidden="true"></svg>
      }
      @case ('books') {
        <svg lucideBookOpen [size]="size()" aria-hidden="true"></svg>
      }
      @case ('journey') {
        <svg lucideCompass [size]="size()" aria-hidden="true"></svg>
      }
      @case ('inbox') {
        <svg lucideBell [size]="size()" aria-hidden="true"></svg>
      }
      @case ('capsules') {
        <svg lucideHourglass [size]="size()" aria-hidden="true"></svg>
      }
      @case ('recovery') {
        <svg lucideRotateCcw [size]="size()" aria-hidden="true"></svg>
      }
      @case ('space') {
        <svg lucideHeart [size]="size()" aria-hidden="true"></svg>
      }
      @case ('profile') {
        <svg lucideUser [size]="size()" aria-hidden="true"></svg>
      }
      @case ('security') {
        <svg lucideShield [size]="size()" aria-hidden="true"></svg>
      }
      @case ('onboarding') {
        <svg lucideSparkles [size]="size()" aria-hidden="true"></svg>
      }
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
  `,
})
export class NavIcon {
  readonly icon = input<WorkspaceNavIcon | undefined>(undefined);
  readonly size = input(18);
}

@Component({
  selector: 'oc-canopy-crest',
  imports: [NavIcon, LucideSparkles],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="canopy-crest" [class.twilight]="twilight()">
      <span class="medallion" aria-hidden="true">
        <span class="medallion-inner">
          @if (avatarPreview()) {
            <img [src]="avatarPreview()" alt="" />
          } @else {
            <svg lucideSparkles [size]="16" aria-hidden="true"></svg>
          }
        </span>
        <span class="live-gem" [class.active]="active()"></span>
      </span>
      <div class="crest-meta">
        <bdi class="header-title">{{ name() }}</bdi>
        @if (pageLabel() || statusBadge()) {
          <div class="chapter-trail">
            @if (pageLabel()) {
              <span class="trail-page">
                @if (pageIcon()) {
                  <oc-nav-icon [icon]="pageIcon()" [size]="13" />
                }
                <span>{{ pageLabel() }}</span>
              </span>
            }
            @if (pageLabel() && statusBadge()) {
              <span class="trail-spark" aria-hidden="true">✦</span>
            }
            @if (statusBadge()) {
              <span class="trail-status">{{ statusBadge() }}</span>
            }
          </div>
        }
      </div>
    </div>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    .canopy-crest {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      min-width: 0;
    }
    .medallion {
      position: relative;
      inline-size: 2.55rem;
      block-size: 2.55rem;
      border-radius: 50%;
      padding: 2px;
      background: conic-gradient(from 40deg, #fde68a, #7c3aed, #a5b4fc, #fde68a);
      box-shadow: 0 0 18px -4px rgba(124, 58, 237, 0.55);
      flex-shrink: 0;
      transition: transform 280ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .canopy-crest:hover .medallion {
      transform: scale(1.06);
    }
    .medallion-inner {
      display: grid;
      place-items: center;
      inline-size: 100%;
      block-size: 100%;
      border-radius: 50%;
      padding: 2px;
      background: #140f30;
      color: #fde68a;
      overflow: hidden;
    }
    .medallion-inner img {
      inline-size: 100%;
      block-size: 100%;
      border-radius: 50%;
      object-fit: cover;
      display: block;
    }
    .live-gem {
      position: absolute;
      inset-block-end: 0;
      inset-inline-end: 0;
      inline-size: 0.66rem;
      block-size: 0.66rem;
      border-radius: 50%;
      background: #fbbf24;
      border: 2px solid #140f30;
    }
    .live-gem.active {
      background: #34d399;
      box-shadow: 0 0 8px rgba(52, 211, 153, 0.85);
    }
    .crest-meta {
      display: grid;
      gap: 0.08rem;
      min-width: 0;
    }
    .header-title {
      display: block;
      font: 700 1.06rem/1.2 var(--display);
      color: var(--text);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .chapter-trail {
      display: flex;
      align-items: center;
      gap: 0.38rem;
      font-size: 0.76rem;
      color: var(--muted);
      min-width: 0;
      overflow: hidden;
    }
    .trail-page {
      display: inline-flex;
      align-items: center;
      gap: 0.28rem;
      color: var(--primary);
      font-weight: 700;
      white-space: nowrap;
    }
    .twilight .trail-page {
      color: #fde68a;
    }
    .trail-spark {
      opacity: 0.65;
      font-size: 0.68rem;
    }
    .trail-status {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    @media (max-width: 56rem) {
      .trail-spark,
      .trail-status {
        display: none;
      }
    }
    @media (max-width: 47.99rem) {
      .medallion {
        display: none;
      }
    }
    @media (prefers-reduced-motion: no-preference) {
      .live-gem.active {
        animation: oc-gem-pulse 2.6s ease-in-out infinite;
      }
    }
    @keyframes oc-gem-pulse {
      0%,
      100% {
        opacity: 0.72;
        transform: scale(0.92);
      }
      50% {
        opacity: 1;
        transform: scale(1.2);
      }
    }
  `,
})
export class CanopyCrest {
  readonly name = input('');
  readonly avatarPreview = input('');
  readonly active = input(false);
  readonly twilight = input(false);
  readonly pageIcon = input<WorkspaceNavIcon | undefined>(undefined);
  readonly pageLabel = input('');
  readonly statusBadge = input('');
}
