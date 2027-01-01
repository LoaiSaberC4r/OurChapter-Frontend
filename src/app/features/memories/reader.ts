import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import type { MemoryCardModel } from '@domains/memories/index';
import {
  MediaDomain,
  type PrivateMediaHandle,
  validateExternalMediaUrl,
} from '@domains/media/index';
import { PrivateRequests } from '@core/operations/private-requests';
import { BookSwipe } from '@shared/motion/book-swipe';
import { PageCurlOverlay, type PageCurlEvent } from '@shared/motion/page-curl';

@Component({
  selector: 'oc-auto-reader',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe, BookSwipe, PageCurlOverlay],
  template: ` <section
    class="oc-journey auto-book-shell"
    #reader
    tabindex="0"
    ocBookSwipe
    (swipeNext)="turn(1)"
    (swipePrev)="turn(-1)"
    [attr.aria-label]="'memories.reader' | t"
    (keydown.arrowleft)="keyTurn(-1)"
    (keydown.arrowright)="keyTurn(1)"
  >
    <div class="spread" [class.cover]="!page()">
      <oc-page-curl-overlay [curl]="curl()" />
      <div class="photo-page">
        @if (preview(); as src) {
          <img class="photo-ambilight" [src]="src" alt="" aria-hidden="true" />
          <img class="photo-main" [src]="src" [alt]="page() ? item().title : ''" />
        }
      </div>
      <div class="story-page">
        @if (!page()) {
          <h2>{{ 'memories.reader' | t }}</h2>
          <button type="button" class="cover-start-btn" (click)="turn(1)">
            {{ 'memories.start' | t }}
          </button>
        } @else {
          <time class="story-date">{{ i18n.civil(item().date) }}</time>
          <h2 dir="auto">{{ item().title }}</h2>
          <p class="prose" dir="auto">{{ item().description }}</p>
          @if (item().location) {
            <span class="story-loc"
              ><bdi>{{ item().location }}</bdi></span
            >
          }
          @for (id of item().extras; track id) {
            <button type="button" (click)="play(id)">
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
          <a
            class="open-chapter-link"
            [routerLink]="['/app/memories', item().id]"
            (click)="remember.emit()"
            >{{ 'memories.cardView' | t }}</a
          >
        }
      </div>
    </div>
    <div class="actions">
      <button type="button" [disabled]="page() === 0" (click)="turn(-1)">
        {{ 'common.previous' | t }}
      </button>
      <span class="page-counter" aria-live="polite">{{
        (page() ? 'memories.page' : 'memories.reader') | t: { count: page() }
      }}</span>
      <button type="button" [disabled]="page() > 0 && !more()" (click)="turn(1)">
        {{ 'common.next' | t }}
      </button>
      @if (fullscreen) {
        <button type="button" (click)="full(reader)">{{ 'memories.full' | t }}</button>
      }
    </div>
  </section>`,
  styles: `
    .auto-book-shell {
      display: grid;
      gap: 1.1rem;
      background: var(--glass-bg, var(--bg));
      border: 1px solid var(--glass-border, var(--border));
      box-shadow: var(--glass-shadow, var(--shadow));
      padding: clamp(0.9rem, 2.5vw, 1.65rem);
      border-radius: 1.5rem;
      overflow: hidden;
    }
    .spread {
      position: relative;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(21rem, 100%), 1fr));
      box-shadow:
        0 26px 56px -22px rgba(4, 2, 18, 0.92),
        0 0 0 1px rgba(253, 230, 138, 0.28);
      border-radius: 1.15rem;
      overflow: hidden;
      background: #fffbf2;
      color: #1b1640;
      touch-action: pan-y;
    }
    .photo-page {
      position: relative;
      display: grid;
      place-items: center;
      min-block-size: clamp(18rem, 42vh, 28rem);
      background: #140f32;
      overflow: hidden;
      padding: 1.25rem;
    }
    .photo-ambilight {
      position: absolute;
      inset: -12%;
      inline-size: 124%;
      block-size: 124%;
      object-fit: cover;
      filter: blur(30px) saturate(1.4) brightness(0.65);
      pointer-events: none;
    }
    .photo-main {
      position: relative;
      z-index: 1;
      max-inline-size: 100%;
      max-block-size: 56dvh;
      inline-size: auto;
      block-size: auto;
      object-fit: contain;
      border-radius: 0.45rem;
      box-shadow:
        0 18px 40px -14px rgba(4, 2, 18, 0.85),
        0 0 0 6px #fffbf2;
    }
    .story-page {
      display: grid;
      gap: 0.85rem;
      align-content: center;
      padding: clamp(1.35rem, 4.5vw, 3.2rem);
      background:
        linear-gradient(
          90deg,
          rgba(24, 20, 58, 0.06),
          transparent 16%,
          transparent 84%,
          rgba(24, 20, 58, 0.04)
        ),
        linear-gradient(180deg, #fffdf8 0%, #f8f1e4 100%);
      color: #1b1640;
    }
    .story-date {
      color: #5b21b6;
      font-weight: 700;
      font-size: 0.92rem;
    }
    .story-page h2 {
      margin: 0;
      font-family: var(--display);
      color: #151034;
    }
    .story-page .prose {
      margin: 0;
      color: #2c2552;
      line-height: 1.85;
    }
    .story-loc {
      color: #524a78;
      font-weight: 600;
      font-size: 0.9rem;
    }
    .open-chapter-link {
      justify-self: start;
      color: #4338ca;
      font-weight: 700;
      text-decoration: underline;
    }
    .cover .story-page {
      background: linear-gradient(145deg, #271b5e 0%, #4338ca 58%, #6d28d9 100%);
      color: #ffffff;
    }
    .cover .story-page h2 {
      color: #fde68a;
    }
    .cover-start-btn {
      justify-self: start;
      background: #ffffff;
      color: #181436;
      border-color: rgba(253, 230, 138, 0.7);
      font-weight: 700;
    }
    .actions {
      justify-content: center;
      color: #f8f7ff;
    }
    .page-counter {
      color: #fde68a;
      font-weight: 700;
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
  readonly url = signal('');
  readonly curl = signal<PageCurlEvent | null>(null);
  private curlSeq = 0;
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
  turn(delta: 1 | -1) {
    const n = this.page() + delta;
    if (n < 0 || (delta > 0 && this.page() > 0 && !this.more())) return;
    this.curl.set({ seq: ++this.curlSeq, direction: delta > 0 ? 'forward' : 'backward' });
    this.go.emit(n);
  }
  keyTurn(dir: -1 | 1) {
    const delta = (this.i18n.locale() === 'ar' ? -dir : dir) as 1 | -1;
    this.turn(delta);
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
