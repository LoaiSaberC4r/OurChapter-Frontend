import { Component, DestroyRef, inject, input, output, signal, effect } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import type { MemoryCardModel } from '@domains/memories/index';
import {
  MediaDomain,
  type PrivateMediaHandle,
  validateExternalMediaUrl,
} from '@domains/media/index';
import { PrivateRequests } from '@core/operations/private-requests';

@Component({
  selector: 'oc-auto-reader',
  imports: [RouterLink, TranslatePipe],
  template: ` <section
    class="oc-journey sheet"
    #reader
    tabindex="0"
    [attr.aria-label]="'memories.reader' | t"
    (keydown.arrowleft)="move(-1)"
    (keydown.arrowright)="move(1)"
    (touchstart)="x = $event.touches[0]?.clientX ?? 0"
    (touchend)="swipe($event)"
  >
    <div class="spread" [class.cover]="!page()">
      @if (preview()) {
        <img [src]="preview()" [alt]="page() ? item().title : ''" />
      }
      <div class="sheet">
        @if (!page()) {
          <h2>{{ 'memories.reader' | t }}</h2>
          <button (click)="go.emit(1)">{{ 'memories.start' | t }}</button>
        } @else {
          <time>{{ i18n.civil(item().date) }}</time>
          <h2 dir="auto">{{ item().title }}</h2>
          <p class="prose" dir="auto">{{ item().description }}</p>
          <bdi>{{ item().location }}</bdi>
          @for (id of item().extras; track id) {
            <button (click)="play(id)">
              {{ 'memories.play' | t }} {{ i18n.number($index + 1) }}
            </button>
          }
          @if (url()) {
            <video [src]="url()" controls playsinline [attr.aria-label]="item().title"></video>
          }
          @if (io.error(); as error) {
            <p role="alert">{{ error | t }}</p>
          }
          @for (link of item().links; track link) {
            @if (valid(link)) {
              <a [href]="link" target="_blank" rel="noreferrer noopener"
                ><bdi>{{ link }}</bdi></a
              >
            }
          }
          <a [routerLink]="['/app/memories', item().id]" (click)="remember.emit()">{{
            'memories.cardView' | t
          }}</a>
        }
      </div>
    </div>
    <div class="actions">
      <button [disabled]="page() === 0" (click)="go.emit(page() - 1)">
        {{ 'common.previous' | t }}
      </button>
      <span aria-live="polite">{{
        (page() ? 'memories.page' : 'memories.reader') | t: { count: page() }
      }}</span>
      <button [disabled]="page() > 0 && !more()" (click)="go.emit(page() + 1)">
        {{ 'common.next' | t }}
      </button>
      @if (fullscreen) {
        <button (click)="full(reader)">{{ 'memories.full' | t }}</button>
      }
    </div>
  </section>`,
  styles: `
    section {
      background: var(--glass-bg, var(--bg));
      border: 1px solid var(--glass-border, var(--border));
      box-shadow: var(--glass-shadow, var(--shadow));
      padding: clamp(1rem, 2.5vw, 1.65rem);
      border-radius: 1.45rem;
      overflow: auto;
    }
    .spread {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(22rem, 100%), 1fr));
      box-shadow: var(--glass-shadow, var(--shadow));
      border: 1px solid var(--glass-border, var(--border));
      border-radius: 1.25rem;
      overflow: hidden;
    }
    .spread img {
      inline-size: 100%;
      block-size: 100%;
      max-block-size: 65dvh;
      object-fit: contain;
      background: var(--surface-alt);
    }
    .spread.cover img {
      object-fit: cover;
    }
    .spread .sheet {
      border-radius: 0;
      border: 0;
      align-content: center;
      padding: clamp(1.25rem, 5vw, 3.75rem);
    }
    .cover .sheet {
      background: linear-gradient(145deg, #2b1d66 0%, #4338ca 58%, #6d28d9 100%);
      color: #ffffff;
    }
    .cover .sheet h2 {
      color: #fde68a;
    }
    .cover .sheet button {
      background: #ffffff;
      color: #181436;
      border-color: rgba(253, 230, 138, 0.7);
      font-weight: 700;
    }
    .actions {
      justify-content: center;
    }
  `,
})
export class AutomaticReader {
  readonly item = input.required<MemoryCardModel>();
  readonly page = input.required<number>();
  readonly preview = input<string | null>();
  readonly more = input(false);
  readonly go = output<number>();
  readonly remember = output<void>();
  readonly i18n = inject(I18n);
  private readonly media = inject(MediaDomain);
  readonly fullscreen = document.fullscreenEnabled;
  x = 0;
  readonly url = signal('');
  private handle?: PrivateMediaHandle;
  readonly io = new PrivateRequests(() => this.release());
  constructor() {
    effect(() => {
      this.item();
      this.release();
    });
    inject(DestroyRef).onDestroy(() => this.release());
  }
  release() {
    this.handle?.release();
    this.url.set('');
  }
  valid(link: string) {
    return validateExternalMediaUrl(link).valid;
  }
  play(id: string) {
    this.release();
    const current = this.item().id;
    this.io.read(this.media.loadPlaybackUrl(id), (h) => {
      if (this.item().id !== current) {
        h.release();
        return;
      }
      this.handle = h;
      this.url.set(h.url);
    });
  }
  move(dir: number) {
    const n = this.page() + (this.i18n.locale() === 'ar' ? -dir : dir);
    if (n >= 0 && (n <= this.page() || !this.page() || this.more())) this.go.emit(n);
  }
  swipe(e: TouchEvent) {
    const diff = this.x - (e.changedTouches[0]?.clientX ?? this.x);
    if (Math.abs(diff) > 60) this.move(Math.sign(diff));
  }
  async full(el: HTMLElement) {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await el.requestFullscreen();
    } catch {
      this.io.error.set('errors.unavailable');
    }
  }
}
