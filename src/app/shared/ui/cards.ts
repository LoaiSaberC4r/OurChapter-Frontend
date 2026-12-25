import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { LucideImage, LucideLockKeyhole, LucideUserRound } from '@lucide/angular';

export function localPreview(value: string, origin = location.origin): string | null {
  if (!value.startsWith('blob:' + origin + '/')) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'blob:' && url.origin === origin && !url.search && !url.hash
      ? url.href
      : null;
  } catch {
    return null;
  }
}

@Component({
  selector: 'oc-card',
  imports: [LucideImage, LucideLockKeyhole],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<button
    type="button"
    [class]="kind()"
    [disabled]="disabled() || locked()"
    [attr.aria-pressed]="selected()"
    (click)="choose.emit()"
  >
    <span class="photo">
      @if (locked()) {
        <svg lucideLockKeyhole aria-hidden="true"></svg>
      } @else if (source(); as src) {
        <img [src]="src" [alt]="alt()" loading="lazy" (error)="failed.set(src)" />
      } @else {
        <svg lucideImage aria-hidden="true"></svg>
      }
    </span>
    <span class="caption">
      <bdi class="oc-title">{{ locked() ? lockedLabel() : title() }}</bdi>
      @if (!locked()) {
        <small
          ><bdi>{{ meta() }}</bdi></small
        ><ng-content />
      }
    </span>
  </button>`,
  styles: `
    :host {
      min-width: 0;
    }
    button {
      display: grid;
      text-align: start;
      gap: 0.65rem;
      background: transparent;
      border: 0;
      padding: 0;
      inline-size: 100%;
      grid-template-columns: minmax(0, 1fr);
      border-radius: var(--r12);
    }
    .photo {
      display: grid;
      place-items: center;
      aspect-ratio: 4/3;
      background: var(--surface-alt);
      color: var(--primary);
      overflow: hidden;
      border-radius: var(--r12);
      transition: box-shadow var(--motion);
      width: 100%;
    }
    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      min-height: 0;
    }
    .book .photo {
      aspect-ratio: 4/5;
    }
    .category .photo {
      aspect-ratio: 5/3;
    }
    .media .photo {
      aspect-ratio: 1;
    }
    button:hover:enabled .photo {
      box-shadow: var(--shadow);
    }
    button[aria-pressed='true'] .photo {
      outline: 3px solid var(--primary);
      outline-offset: 2px;
    }
    .caption {
      display: grid;
      gap: 0.2rem;
    }
    .oc-title {
      font-size: 1.13rem;
    }
    button:disabled {
      color: var(--muted);
    }
  `,
})
export class PhotoCard {
  readonly kind = input<'media' | 'memory' | 'book' | 'category'>('memory');
  readonly title = input.required<string>();
  readonly meta = input('');
  readonly alt = input('');
  readonly preview = input('');
  readonly lockedLabel = input.required<string>();
  readonly locked = input(false);
  readonly disabled = input(false);
  readonly selected = input<boolean | null>(null);
  readonly choose = output<void>();
  protected readonly failed = signal('');
  protected readonly source = computed(() =>
    this.preview() !== this.failed() ? localPreview(this.preview()) : null,
  );
}

@Component({
  selector: 'oc-avatar',
  imports: [LucideUserRound],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (source(); as url) {
      <img [alt]="alt()" [src]="url" loading="lazy" (error)="failed.set(url)" />
    } @else {
      <svg
        lucideUserRound
        [attr.aria-label]="alt() || null"
        [attr.aria-hidden]="!alt()"
        [attr.role]="alt() ? 'img' : null"
      ></svg>
    }`,
  styles: `
    :host {
      display: grid;
      place-items: center;
      border-radius: 50%;
      overflow: hidden;
      background: var(--surface-alt);
      color: var(--primary);
      width: 3rem;
      height: 3rem;
    }
    img {
      height: 100%;
      width: 100%;
      object-fit: cover;
    }
  `,
})
export class Avatar {
  readonly alt = input('');
  readonly preview = input('');
  protected readonly failed = signal('');
  protected readonly source = computed(() =>
    this.preview() !== this.failed() ? localPreview(this.preview()) : null,
  );
}

@Component({
  selector: 'oc-couple-header',
  imports: [Avatar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="oc-row">
    <oc-avatar [preview]="preview()" />
    <div>
      <bdi class="oc-title">{{ heading() }}</bdi>
      <div class="oc-meta"><ng-content /></div>
    </div>
  </div>`,
})
export class CoupleHeader {
  readonly preview = input('');
  readonly heading = input.required<string>();
}

@Component({
  selector: 'oc-stat',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<dl class="oc-panel">
    <dt>{{ label() }}</dt>
    <dd class="oc-title">
      <bdi>{{ value() }}</bdi>
    </dd>
  </dl>`,
})
export class Stat {
  readonly label = input.required<string>();
  readonly value = input.required<string>();
}

@Component({
  selector: 'oc-date-group',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<section class="oc-stack">
    <h3>
      <time [attr.datetime]="date()">{{ label() }}</time>
    </h3>
    <ng-content />
  </section>`,
  styles: `
    section {
      padding-inline-start: 1.25rem;
      border-inline-start: 2px solid var(--border);
      position: relative;
    }
    section::before {
      content: '';
      position: absolute;
      border-radius: 50%;
      inline-size: 0.75rem;
      block-size: 0.75rem;
      background: var(--primary);
      inset-inline-start: -0.45rem;
      inset-block-start: 0.5rem;
    }
  `,
})
export class DateGroup {
  readonly label = input.required<string>();
  readonly date = input.required<string>();
}
