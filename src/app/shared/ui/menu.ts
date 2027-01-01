import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import {
  LucideChevronDown,
  LucideEllipsisVertical,
  LucideHeart,
  LucideLogOut,
  LucideShield,
  LucideSparkles,
  LucideUser,
} from '@lucide/angular';
import type { Option } from '../forms/fields';

@Component({
  selector: 'oc-menu',
  host: {
    '[attr.id]': 'null',
    '[attr.data-variant]': 'variant()',
  },
  imports: [
    CdkMenu,
    CdkMenuItem,
    CdkMenuTrigger,
    LucideChevronDown,
    LucideEllipsisVertical,
    LucideUser,
    LucideShield,
    LucideHeart,
    LucideSparkles,
    LucideLogOut,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      [class]="
        variant() === 'canopy'
          ? 'canopy-trigger'
          : compact()
            ? 'oc-btn secondary icon compact-trigger'
            : 'oc-btn secondary'
      "
      [cdkMenuTriggerFor]="panel"
      [attr.aria-describedby]="showTip() && tooltip() ? id() : null"
      (focus)="showTip.set(true)"
      (blur)="showTip.set(false)"
      (mouseenter)="showTip.set(true)"
      (mouseleave)="showTip.set(false)"
      (keydown.escape)="showTip.set(false)"
      (click)="showTip.set(false)"
    >
      @if (compact()) {
        <span class="oc-sr">{{ label() }}</span>
        <svg lucideEllipsisVertical [size]="18" aria-hidden="true"></svg>
      } @else {
        @if (variant() === 'canopy' && monogram()) {
          <span class="mono-ring" aria-hidden="true">{{ monogram() }}</span>
        }
        <bdi class="trigger-label" [attr.dir]="latinLabel() ? 'ltr' : 'auto'">{{ label() }}</bdi>
        <svg class="trigger-chevron" lucideChevronDown [size]="16" aria-hidden="true"></svg>
      }
    </button>
    @if (showTip() && tooltip()) {
      <span role="tooltip" [id]="id()">{{ tooltip() }}</span>
    }
    <ng-template #panel>
      <div
        cdkMenu
        [class]="variant() === 'canopy' ? 'velvet-panel' : 'oc-stack oc-panel'"
        [attr.aria-label]="ariaLabel() || label()"
      >
        @if (variant() === 'canopy' && (headerTitle() || headerEmail())) {
          <div class="pop-identity">
            @if (monogram()) {
              <span class="pop-avatar" aria-hidden="true">{{ monogram() }}</span>
            }
            <div class="pop-id-meta">
              @if (headerTitle()) {
                <strong class="pop-name"
                  ><bdi [attr.dir]="latinLabel() ? 'ltr' : 'auto'">{{ headerTitle() }}</bdi></strong
                >
              }
              @if (headerEmail()) {
                <small class="pop-email"
                  ><bdi dir="ltr">{{ headerEmail() }}</bdi></small
                >
              }
            </div>
          </div>
        }
        <div [class]="variant() === 'canopy' ? 'pop-list' : 'oc-stack'">
          @for (item of items(); track item.value) {
            @if (variant() === 'canopy' && item.tone === 'rose') {
              <div class="pop-sep" role="separator"></div>
            }
            <button
              type="button"
              [class]="
                variant() === 'canopy'
                  ? item.tone === 'rose'
                    ? 'pop-item danger'
                    : 'pop-item'
                  : 'oc-btn ghost'
              "
              cdkMenuItem
              [cdkMenuItemDisabled]="!!item.disabled"
              (cdkMenuItemTriggered)="picked.emit(item.value)"
            >
              @if (variant() === 'canopy' && item.icon) {
                <span class="icon-well" [attr.data-tone]="item.tone ?? 'indigo'" aria-hidden="true">
                  @switch (item.icon) {
                    @case ('profile') {
                      <svg lucideUser [size]="16" aria-hidden="true"></svg>
                    }
                    @case ('security') {
                      <svg lucideShield [size]="16" aria-hidden="true"></svg>
                    }
                    @case ('space') {
                      <svg lucideHeart [size]="16" aria-hidden="true"></svg>
                    }
                    @case ('admin') {
                      <svg lucideSparkles [size]="16" aria-hidden="true"></svg>
                    }
                    @case ('signout') {
                      <svg lucideLogOut [size]="16" aria-hidden="true"></svg>
                    }
                  }
                </span>
              }
              @if (variant() === 'canopy' && item.subtitle) {
                <span class="item-copy">
                  <span class="item-title">{{ item.label }}</span>
                  <span class="item-sub">{{ item.subtitle }}</span>
                </span>
              } @else {
                <span class="item-title">{{ item.label }}</span>
              }
            </button>
          }
        </div>
      </div>
    </ng-template>
  `,
  styles: `
    :host {
      position: relative;
      display: inline-block;
    }
    .oc-panel {
      padding: var(--s2);
      box-shadow: var(--shadow);
      gap: 0;
      background: var(--surface);
    }
    .compact-trigger {
      border-radius: 50%;
      flex-shrink: 0;
    }
    .canopy-trigger {
      display: inline-flex;
      align-items: center;
      gap: 0.48rem;
      min-block-size: var(--target);
      padding-block: 0.2rem;
      padding-inline-start: 0.3rem;
      padding-inline-end: 0.72rem;
      border-radius: 999px;
      border: 1px solid var(--canopy-trigger-border, rgba(67, 56, 202, 0.24));
      background: var(--canopy-trigger-bg, #ffffff);
      color: var(--canopy-trigger-fg, #1e1b4b);
      font: 700 0.86rem var(--body);
      cursor: pointer;
      max-inline-size: 14rem;
    }
    @media (prefers-reduced-motion: no-preference) {
      .canopy-trigger {
        transition:
          background-color 180ms ease,
          border-color 180ms ease,
          box-shadow 180ms ease,
          transform 180ms ease;
      }
    }
    .canopy-trigger:hover {
      background: var(--canopy-trigger-hover-bg, #f5f3ff);
      border-color: var(--canopy-trigger-hover-border, rgba(67, 56, 202, 0.45));
      transform: translateY(-1px);
    }
    .canopy-trigger[aria-expanded='true'] {
      background: var(--canopy-trigger-open-bg, rgba(124, 58, 237, 0.16));
      border-color: var(--canopy-trigger-open-border, rgba(253, 230, 138, 0.55));
      box-shadow: 0 0 0 3px var(--canopy-trigger-ring, rgba(124, 58, 237, 0.18));
    }
    .canopy-trigger:focus-visible {
      outline: 2px solid var(--focus, #4338ca);
      outline-offset: 2px;
    }
    .mono-ring {
      inline-size: 1.95rem;
      block-size: 1.95rem;
      border-radius: 50%;
      background: linear-gradient(135deg, #4338ca 0%, #7c3aed 100%);
      border: 1.5px solid rgba(253, 230, 138, 0.72);
      color: #fef3c7;
      display: grid;
      place-items: center;
      font: 700 0.86rem var(--display);
      flex-shrink: 0;
      box-shadow: 0 0 12px rgba(124, 58, 237, 0.45);
      transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .canopy-trigger:hover .mono-ring {
      transform: scale(1.06);
    }
    .trigger-label {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      min-inline-size: 0;
    }
    .trigger-chevron {
      flex-shrink: 0;
      color: var(--canopy-chevron, #6366f1);
      transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .canopy-trigger[aria-expanded='true'] .trigger-chevron {
      transform: rotate(180deg);
    }
    .velvet-panel {
      inline-size: min(19.5rem, calc(100vw - 1.5rem));
      border-radius: 1.25rem;
      background:
        radial-gradient(240px 120px at 82% 0%, rgba(124, 58, 237, 0.34), transparent 74%), #130e2c;
      border: 1px solid rgba(199, 210, 254, 0.26);
      box-shadow:
        0 26px 56px -18px rgba(4, 2, 18, 0.92),
        inset 0 1px 0 rgba(255, 255, 255, 0.12);
      color: #f8f7ff;
      overflow: hidden;
      margin-block-start: 0.45rem;
    }
    .pop-identity {
      display: flex;
      align-items: center;
      gap: 0.78rem;
      padding: 0.9rem 1rem;
      background: linear-gradient(135deg, rgba(67, 56, 202, 0.26), rgba(124, 58, 237, 0.12));
      border-block-end: 1px solid rgba(199, 210, 254, 0.14);
    }
    .pop-avatar {
      inline-size: 2.5rem;
      block-size: 2.5rem;
      border-radius: 50%;
      background: linear-gradient(135deg, #4338ca, #7c3aed);
      border: 2px solid rgba(253, 230, 138, 0.72);
      display: grid;
      place-items: center;
      font: 700 1.02rem var(--display);
      color: #fef3c7;
      flex-shrink: 0;
    }
    .pop-id-meta {
      min-inline-size: 0;
      display: grid;
      gap: 0.12rem;
    }
    .pop-name {
      font: 700 0.95rem var(--display);
      color: #ffffff;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .pop-email {
      font-size: 0.76rem;
      color: #c7d2fe;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .pop-list {
      padding: 0.48rem;
      display: grid;
      gap: 0.2rem;
    }
    .pop-sep {
      block-size: 1px;
      background: rgba(199, 210, 254, 0.14);
      margin: 0.22rem 0.45rem;
    }
    .pop-item {
      display: flex;
      align-items: center;
      gap: 0.72rem;
      inline-size: 100%;
      min-block-size: var(--target);
      padding: 0.48rem 0.62rem;
      border-radius: 0.88rem;
      border: 1px solid transparent;
      background: transparent;
      color: #f8f7ff;
      text-align: start;
      cursor: pointer;
      transition:
        background-color 180ms ease,
        border-color 180ms ease,
        transform 180ms ease;
    }
    .pop-item:hover,
    .pop-item:focus-visible {
      background: linear-gradient(135deg, rgba(124, 58, 237, 0.3), rgba(67, 56, 202, 0.2));
      border-color: rgba(199, 210, 254, 0.24);
      outline: none;
    }
    .pop-item:focus-visible {
      box-shadow: 0 0 0 2px #fde68a;
    }
    .pop-item.danger:hover,
    .pop-item.danger:focus-visible {
      background: rgba(220, 38, 38, 0.18);
      border-color: rgba(252, 165, 165, 0.34);
    }
    .icon-well {
      inline-size: 2.1rem;
      block-size: 2.1rem;
      border-radius: 0.72rem;
      display: grid;
      place-items: center;
      flex-shrink: 0;
      transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .pop-item:hover .icon-well {
      transform: scale(1.08);
    }
    .icon-well[data-tone='gold'] {
      background: rgba(253, 230, 138, 0.14);
      border: 1px solid rgba(253, 230, 138, 0.34);
      color: #fde68a;
    }
    .icon-well[data-tone='indigo'] {
      background: rgba(165, 180, 252, 0.16);
      border: 1px solid rgba(165, 180, 252, 0.3);
      color: #c7d2fe;
    }
    .icon-well[data-tone='violet'] {
      background: rgba(167, 139, 250, 0.18);
      border: 1px solid rgba(196, 181, 253, 0.34);
      color: #ddd6fe;
    }
    .icon-well[data-tone='rose'] {
      background: rgba(252, 165, 165, 0.14);
      border: 1px solid rgba(252, 165, 165, 0.32);
      color: #fca5a5;
    }
    .item-copy {
      display: grid;
      gap: 0.08rem;
      min-inline-size: 0;
    }
    .item-title {
      font-size: 0.87rem;
      font-weight: 700;
      color: #ffffff;
    }
    .item-sub {
      font-size: 0.74rem;
      color: #c7d2fe;
    }
    .pop-item.danger .item-title {
      color: #fecaca;
    }
    .pop-item.danger .item-sub {
      color: #fca5a5;
    }
    [role='tooltip'] {
      position: absolute;
      inset-block-end: calc(100% + 0.25rem);
      inset-inline-start: 0;
      z-index: 4;
      color: white;
      background: var(--text);
      padding: var(--s2);
      border-radius: var(--r8);
      font-size: 0.875rem;
      inline-size: max-content;
      max-inline-size: min(13rem, 68vw);
    }
    @media (prefers-reduced-motion: no-preference) {
      .velvet-panel {
        animation: oc-velvet-pop 200ms cubic-bezier(0.22, 1, 0.36, 1);
      }
    }
    @keyframes oc-velvet-pop {
      from {
        opacity: 0;
        transform: translate3d(0, -0.35rem, 0) scale(0.98);
      }
      to {
        opacity: 1;
        transform: translate3d(0, 0, 0) scale(1);
      }
    }
  `,
})
export class Menu {
  readonly id = input.required<string>();
  readonly label = input.required<string>();
  readonly ariaLabel = input('');
  readonly tooltip = input('');
  readonly items = input.required<readonly Option[]>();
  readonly variant = input<'default' | 'canopy'>('default');
  readonly compact = input(false);
  readonly monogram = input('');
  readonly headerTitle = input('');
  readonly headerEmail = input('');
  readonly latinLabel = input(false);
  readonly picked = output<string>();
  protected readonly showTip = signal(false);
}
