import {
  Component,
  Injectable,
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
import { MediaDomain, type PrivateMediaHandle } from '@domains/media/index';
import { Lifecycle } from '@core/auth/lifecycle';
import { finalize, map, type Observable, of, shareReplay } from 'rxjs';
import { LucideMail, LucideHeadphones, LucideVideo, LucideImageOff } from '@lucide/angular';
import type { Canvas, Item } from './model';

export type TransformHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'rotate';

export function resolveCanvasFont(font?: string | null): string {
  switch (font) {
    case 'serif':
      return "'Amiri', 'Lora Variable', Georgia, serif";
    case 'monospace':
      return "ui-monospace, 'Cascadia Mono', Consolas, monospace";
    case 'sans-serif':
    case null:
    case undefined:
    case '':
      return "'Tajawal', 'Noto Sans Arabic Variable', 'Inter Variable', sans-serif";
    default:
      return font;
  }
}

@Injectable({ providedIn: 'root' })
export class QrImageCache {
  private readonly api = inject(ApiClient);
  private readonly media = inject(MediaDomain);
  private readonly life = inject(Lifecycle);
  private readonly pool = new Map<string, PrivateMediaHandle>();
  private readonly inflight = new Map<string, Observable<string>>();
  constructor() {
    this.life.register(() => this.clear());
  }
  acquire(id: string, version: number): Observable<string> {
    const key = `${id}:${version}`;
    const cached = this.pool.get(key);
    if (cached) return of(cached.url);
    const active = this.inflight.get(key);
    if (active) return active;
    const epoch = this.life.epoch();
    const req$ = this.api
      .request('GET /api/v1/qr/{id}/image', {
        path: { id },
        context: new HttpContext().set(HANDLE_DENIAL, true),
      })
      .pipe(
        map((blob) => {
          if (epoch !== this.life.epoch()) throw new Error('qr.expired');
          const handle = this.media.createLocalPreview(blob);
          if (this.pool.size >= 48) {
            const oldest = this.pool.keys().next().value;
            if (oldest) {
              this.pool.get(oldest)?.release();
              this.pool.delete(oldest);
            }
          }
          this.pool.set(key, handle);
          return handle.url;
        }),
        finalize(() => this.inflight.delete(key)),
        shareReplay(1),
      );
    this.inflight.set(key, req$);
    return req$;
  }
  clear() {
    this.inflight.clear();
    for (const h of this.pool.values()) h.release();
    this.pool.clear();
  }
}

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
  private qrCache = inject(QrImageCache);
  private life = inject(Lifecycle);
  constructor() {
    effect((cleanup) => {
      const id = this.id(),
        qr = this.qr(),
        ver = this.refresh();
      this.url.set('');
      this.failed.set(false);
      if (!id) return;
      untracked(() => {
        const stream = qr
          ? this.qrCache.acquire(id, ver)
          : this.media.acquirePreview(id, 'preview');
        const sub = stream.subscribe({
          next: (url) => this.url.set(url),
          error: () => this.failed.set(true),
        });
        const stop = () => {
          sub.unsubscribe();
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
    <div class="paper-clip">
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
                (dblclick)="doubleTap.emit(e)"
              ></button>
            }
          </div>
        }
      }
    </div>
    @if (edit() && activeHandleTarget(); as active) {
      <div class="transform-overlay" [ngStyle]="overlayGeometry(active)">
        @if (transformLabel(); as badge) {
          <span class="transform-badge" aria-hidden="true">{{ badge }}</span>
        }
        @for (h of resizeHandles; track h) {
          <button
            type="button"
            class="t-handle"
            [class]="'t-handle h-' + h"
            [attr.data-handle]="h"
            [attr.aria-label]="'books.resizeHandle' | t"
            (pointerdown)="onHandleDown(active, h, $event)"
          ></button>
        }
        @if (active.kind !== 'qr') {
          <span class="rotate-stem" aria-hidden="true"></span>
          <button
            type="button"
            class="t-handle h-rotate"
            data-handle="rotate"
            [attr.aria-label]="'books.rotation' | t"
            (pointerdown)="onHandleDown(active, 'rotate', $event)"
          >
            ↻
          </button>
        }
      </div>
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
      box-shadow: 0 3px 10px #321b1226;
      isolation: isolate;
      user-select: none;
    }
    .paper-clip {
      position: absolute;
      inset: 0;
      overflow: hidden;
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
      outline: 2px solid #4f46e5;
      outline-offset: -2px;
    }
    [data-kind='text'],
    [data-kind='date'],
    [data-kind='note'] {
      padding-inline: 0.45cqw;
    }
    .transform-overlay {
      position: absolute;
      pointer-events: none;
      transform-origin: center;
      z-index: 20;
      border: 2px solid #4f46e5;
      box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.72);
    }
    .transform-badge {
      position: absolute;
      inset-block-start: -34px;
      inset-inline-start: 50%;
      transform: translateX(-50%);
      padding: 2px 8px;
      border-radius: 999px;
      background: #140f30;
      color: #fde68a;
      border: 1px solid rgba(253, 230, 138, 0.55);
      font-size: 12px;
      font-weight: 700;
      white-space: nowrap;
      pointer-events: none;
      box-shadow: 0 4px 12px rgba(4, 2, 18, 0.5);
    }
    .t-handle {
      position: absolute;
      pointer-events: auto;
      padding: 0;
      min-block-size: 0;
      min-inline-size: 0;
      inline-size: 14px;
      block-size: 14px;
      border-radius: 50%;
      background: #ffffff;
      border: 2.5px solid #4f46e5;
      box-shadow: 0 2px 6px rgba(14, 10, 36, 0.45);
      touch-action: none;
      transform: translate(-50%, -50%);
    }
    .t-handle:hover,
    .t-handle:focus-visible {
      background: #fde68a;
      border-color: #312e81;
    }
    .h-nw {
      left: 0;
      top: 0;
      cursor: nwse-resize;
    }
    .h-n {
      left: 50%;
      top: 0;
      inline-size: 20px;
      block-size: 9px;
      border-radius: 999px;
      cursor: ns-resize;
    }
    .h-ne {
      left: 100%;
      top: 0;
      cursor: nesw-resize;
    }
    .h-e {
      left: 100%;
      top: 50%;
      inline-size: 9px;
      block-size: 20px;
      border-radius: 999px;
      cursor: ew-resize;
    }
    .h-se {
      left: 100%;
      top: 100%;
      cursor: nwse-resize;
    }
    .h-s {
      left: 50%;
      top: 100%;
      inline-size: 20px;
      block-size: 9px;
      border-radius: 999px;
      cursor: ns-resize;
    }
    .h-sw {
      left: 0;
      top: 100%;
      cursor: nesw-resize;
    }
    .h-w {
      left: 0;
      top: 50%;
      inline-size: 9px;
      block-size: 20px;
      border-radius: 999px;
      cursor: ew-resize;
    }
    .rotate-stem {
      position: absolute;
      left: 50%;
      top: -24px;
      inline-size: 2px;
      block-size: 24px;
      background: #4f46e5;
      transform: translateX(-50%);
      pointer-events: none;
    }
    .h-rotate {
      left: 50%;
      top: -28px;
      inline-size: 26px;
      block-size: 26px;
      display: grid;
      place-items: center;
      font-size: 14px;
      font-weight: 700;
      color: #181436;
      background: #fde68a;
      border: 2px solid #4f46e5;
      cursor: grab;
    }
    .h-rotate:active {
      cursor: grabbing;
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
      background: rgba(14, 10, 36, 0.82);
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
  readonly transformLabel = input<string | null>(null);
  readonly pick = output<Item>();
  readonly activate = output<Item>();
  readonly grip = output<{ e: Item; event: PointerEvent }>();
  readonly handleDown = output<{ e: Item; handle: TransformHandle; event: PointerEvent }>();
  readonly doubleTap = output<Item>();
  readonly resizeHandles: readonly Exclude<TransformHandle, 'rotate'>[] = [
    'nw',
    'n',
    'ne',
    'e',
    'se',
    's',
    'sw',
    'w',
  ];
  readonly activeHandleTarget = computed(() => {
    const sel = this.selected();
    if (sel.length !== 1) return null;
    const item = this.page().elements.find((x) => x.id === sel[0]);
    if (!item || item.style?.locked || item.style?.hidden || item.panorama) return null;
    return item;
  });
  onHandleDown(e: Item, handle: TransformHandle, event: PointerEvent) {
    event.stopPropagation();
    event.preventDefault();
    this.handleDown.emit({ e, handle, event });
  }
  overlayGeometry(e: Item) {
    const w = +this.page().width,
      h = +this.page().height;
    return {
      left: (+e.x / w) * 100 + '%',
      top: (+e.y / h) * 100 + '%',
      width: (+e.width / w) * 100 + '%',
      height: (+e.height / h) * 100 + '%',
      transform: 'rotate(' + (e.rotation ?? 0) + 'deg)',
    };
  }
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
      'font-family': resolveCanvasFont(e.font),
      'font-size': unit(e.fontSize ?? 18),
      'font-weight': e.bold ? 'bold' : 'normal',
      'font-style': e.italic ? 'italic' : 'normal',
      'line-height': s?.lineHeight ?? (s ? 1.5 : 'normal'),
      'letter-spacing': unit(s?.spacing ?? 0),
      'text-align': e.alignment ?? 'start',
    };
  }
}
