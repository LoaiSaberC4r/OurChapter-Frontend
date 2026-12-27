import {
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { NgStyle } from '@angular/common';
import { HttpContext } from '@angular/common/http';
import { ApiClient } from '@core/http/api-client';
import { HANDLE_DENIAL } from '@core/http/api-context';
import { TranslatePipe } from '@core/i18n/i18n';
import { MediaDomain } from '@domains/media/index';
import { Lifecycle } from '@core/auth/lifecycle';
import { map } from 'rxjs';
import { LucideMail, LucideHeadphones, LucideVideo, LucideImageOff } from '@lucide/angular';
import type { Canvas, Item } from './model';

@Component({
  selector: 'oc-private-image',
  imports: [LucideImageOff, TranslatePipe],
  template: `@if (url()) {
      <img
        alt=""
        [src]="url()"
        [style.object-fit]="fit()"
        [style.object-position]="origin()"
        [style.transform-origin]="origin()"
        [style.transform]="'scale(' + zoom() + ')'"
        draggable="false"
      />
    } @else if (failed()) {
      <svg lucideImageOff [attr.aria-label]="'errors.unavailable' | t"></svg>
    }`,
  styles: `
    :host {
      display: grid;
      place-items: center;
      overflow: hidden;
      min-inline-size: 0;
      min-block-size: 0;
    }
    img {
      display: block;
      inline-size: 100%;
      block-size: 100%;
      min-block-size: 0;
      pointer-events: none;
    }
  `,
})
export class Picture {
  readonly id = input.required<string>();
  readonly qr = input(false);
  readonly refresh = input(0);
  readonly fit = input('cover');
  readonly zoom = input<number | string>(1);
  readonly origin = input('50% 50%');
  readonly url = signal('');
  readonly failed = signal(false);
  private media = inject(MediaDomain);
  private api = inject(ApiClient);
  private life = inject(Lifecycle);
  constructor() {
    effect((cleanup) => {
      const id = this.id(),
        qr = this.qr();
      this.refresh();
      this.url.set('');
      this.failed.set(false);
      if (!id) return;
      untracked(() => {
        const stream = qr
          ? this.api
              .request('GET /api/v1/qr/{id}/image', {
                path: { id },
                context: new HttpContext().set(HANDLE_DENIAL, true),
              })
              .pipe(map((blob) => this.media.createLocalPreview(blob)))
          : this.media.loadPreview(id, 'preview');
        let release: (() => void) | undefined;
        const sub = stream.subscribe({
          next: (h) => {
            release = () => h.release();
            this.url.set(h.url);
          },
          error: () => this.failed.set(true),
        });
        const stop = () => {
          sub.unsubscribe();
          release?.();
          this.url.set('');
        };
        const unregister = this.life.register(stop);
        cleanup(() => {
          unregister();
          stop();
        });
      });
    });
  }
}
@Component({
  selector: 'oc-cover',
  imports: [Picture],
  template: `<div class="cover">
    <b dir="auto">{{ title() }}</b>
    @if (photo(); as id) {
      <oc-private-image [id]="id" />
    }
  </div>`,
  styles: `
    :host {
      display: block;
      inline-size: 100%;
    }
  `,
})
export class Cover {
  readonly title = input.required<string>();
  readonly photo = input<string | null | undefined>();
}

@Component({
  selector: 'oc-scene',
  imports: [Picture, NgStyle, TranslatePipe, LucideMail, LucideHeadphones, LucideVideo],
  template: `<div
    class="paper"
    dir="ltr"
    [style.aspect-ratio]="page().width + '/' + page().height"
    [style.background-color]="page().background || '#fff'"
  >
    @for (e of layers(); track e.id) {
      @if (
        !e.style?.hidden &&
        (!printing() ||
          (e.print !== false &&
            (e.kind !== 'qr' || codes()) &&
            (e.kind !== 'note' || e.printFallback)))
      ) {
        <div
          class="item"
          [attr.data-kind]="e.kind"
          [attr.data-icon]="e.icon"
          [class.selected]="selected().includes(e.id)"
          [class.remote]="remote() === e.id"
          [ngStyle]="geometry(e)"
          [attr.dir]="e.style?.direction || 'auto'"
          [attr.data-item]="e.id"
          [style.animation-name]="interactive() && e.animation ? 'bk-' + e.animation : 'none'"
          [style.animation-duration.s]="e.style?.seconds ?? 1"
        >
          @if (e.media && (e.kind === 'photo' || e.kind === 'video')) {
            <oc-private-image
              [id]="e.media"
              [fit]="e.style?.fit ?? 'contain'"
              [origin]="origin(e)"
              [zoom]="e.style?.zoom ?? 1"
            />
          } @else if (e.qr) {
            <oc-private-image
              [id]="e.qr"
              [qr]="true"
              [refresh]="qrVersions()[e.qr] ?? 0"
              fit="contain"
            />
          } @else if (e.kind === 'note' && !printing()) {
            <svg lucideMail aria-hidden="true"></svg>
          } @else if (e.kind === 'audio') {
            <svg lucideHeadphones aria-hidden="true"></svg>
          } @else if (e.kind === 'sticker' || e.kind === 'decoration') {
            <span>{{ e.icon === 'heart' ? '♥' : e.icon === 'star' ? '★' : e.text || '❧' }}</span>
          } @else if (e.kind !== 'shape' && e.kind !== 'frame') {
            <span>{{ printing() ? (e.printFallback ?? e.text) : e.text }}</span>
          }
          @if (interactive() && ['note', 'video', 'audio', 'qr'].includes(e.kind)) {
            <button
              class="play"
              [attr.aria-label]="'books.' + e.kind | t"
              (click)="activate.emit(e)"
            >
              @if (e.kind === 'video') {
                <svg lucideVideo></svg>
              }
            </button>
          }
          @if (edit()) {
            <button
              class="hit"
              [attr.aria-label]="'books.' + e.kind | t"
              (pointerdown)="grip.emit({ e, event: $event })"
              (click)="pick.emit(e)"
            ></button>
          }
        </div>
      }
    }
  </div>`,
  styles: `
    :host {
      display: block;
      inline-size: 100%;
      min-inline-size: 0;
      container-type: inline-size;
    }
    .paper {
      position: relative;
      overflow: hidden;
      box-shadow: 0 3px 10px #321b1226;
      isolation: isolate;
      user-select: none;
    }
    .item {
      position: absolute;
      overflow: hidden;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
      transform-origin: center;
      color: #111;
    }
    oc-private-image,
    .play,
    .hit {
      position: absolute;
      inset: 0;
      inline-size: 100%;
      block-size: 100%;
      min-block-size: 0;
      min-inline-size: 0;
    }
    button.play,
    button.hit {
      background: transparent;
      border: 0;
      padding: 0;
      min-block-size: 0;
      touch-action: manipulation;
    }
    button.hit {
      touch-action: none;
      cursor: move;
      border-radius: 0;
    }
    button:focus-visible {
      outline-offset: -3px;
    }
    .item.selected {
      outline: 2px solid #794b36;
      outline-offset: -2px;
    }
    .item.remote {
      outline: 2px solid #7837ba;
    }
    [data-kind='shape'] {
      background: currentColor;
    }
    [data-kind='frame'] {
      border: 0.5cqw solid currentColor;
    }
    [data-icon='ellipse'] {
      border-radius: 50%;
    }
    [data-icon='diamond'] {
      clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%);
    }
    [data-icon='triangle'] {
      clip-path: polygon(50% 0, 100% 100%, 0 100%);
    }
    [data-kind='note'],
    [data-kind='audio'],
    [data-kind='decoration'],
    [data-kind='sticker'] {
      display: grid;
      place-items: center;
    }
    [data-kind='sticker'] span,
    [data-kind='decoration'] span {
      font-size: 12cqw;
      line-height: 1;
    }
    svg {
      inline-size: 60%;
      block-size: 60%;
      stroke-width: 1.4;
    }
    .play svg {
      background: #24150fab;
      color: white;
      padding: 2%;
      border-radius: 50%;
      inline-size: 18%;
      block-size: auto;
    }
  `,
})
export class Scene {
  readonly page = input.required<Canvas>();
  readonly selected = input<string[]>([]);
  readonly remote = input<string | null>(null);
  readonly layers = computed(() => [...this.page().elements].sort((a, b) => +a.layer - +b.layer));
  readonly edit = input(false);
  readonly interactive = input(false);
  readonly printing = input(false);
  readonly codes = input(true);
  readonly qrVersions = input<Readonly<Record<string, number>>>({});
  readonly pick = output<Item>();
  readonly activate = output<Item>();
  readonly grip = output<{ e: Item; event: PointerEvent }>();
  origin(e: Item) {
    return Number(e.style?.panX ?? 0.5) * 100 + '% ' + Number(e.style?.panY ?? 0.5) * 100 + '%';
  }
  geometry(e: Item) {
    const s = e.style,
      w = +this.page().width,
      h = +this.page().height;
    const unit = (n: number | string) => (+n / w) * 100 + 'cqw';
    return {
      'inset-inline-start': null,
      left: (+e.x / w) * 100 + '%',
      top: (+e.y / h) * 100 + '%',
      width: (+e.width / w) * 100 + '%',
      height: (+e.height / h) * 100 + '%',
      transform:
        'rotate(' +
        (e.rotation ?? 0) +
        'deg) scale(' +
        (s?.flipX ? -1 : 1) +
        ',' +
        (s?.flipY ? -1 : 1) +
        ')',
      opacity: s?.opacity ?? 1,
      'border-radius': s?.radius ? unit(s.radius) : null,
      'box-shadow': s?.shadow ? '0 .48cqw 1.43cqw #0003' : null,
      color: e.color ?? '#111',
      'font-family': e.font ?? 'sans-serif',
      'font-size': unit(e.fontSize ?? 18),
      'font-weight': e.bold ? 'bold' : 'normal',
      'font-style': e.italic ? 'italic' : 'normal',
      'line-height': s?.lineHeight ?? (s ? 1.5 : 'normal'),
      'letter-spacing': unit(s?.spacing ?? 0),
      'text-align': e.alignment ?? 'start',
    };
  }
}
