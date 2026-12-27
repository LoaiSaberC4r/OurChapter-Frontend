import { present, readingWindow } from './model';
import { Component, computed, inject, signal, viewChild, ElementRef } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@core/i18n/i18n';
import { SessionCoordinator } from '@core/auth/session';
import { LiveResource } from '@core/realtime/live-resource';
import { Modal } from '@shared/ui/modal';
import { forkJoin, timer } from 'rxjs';
import { Surface } from './base';
import { type Canvas, type Item, type Schema } from './model';
import { Scene } from './scene';
import { Player, Playback } from './player';
interface Room {
  room: {
    id: string;
    revision: number;
    page: string;
    joined: boolean;
    sequence: number;
    until: string;
    request: string | null;
  };
  host: boolean;
  controls: boolean;
}
@Component({
  selector: 'oc-book-reader',
  imports: [Scene, RouterLink, TranslatePipe, Modal, Player],
  providers: [LiveResource, Playback],
  host: { '(window:keydown)': 'key($event)', '(window:resize)': 'resize()' },
  template: `<section class="bookspace">
    <div
      class="full reader"
      #root
      (pointermove)="awake()"
      (pointerdown)="awake()"
      (focusin)="awake()"
      (keydown)="awake()"
    >
      @if (manifest(); as m) {
        <header class="row split" [class.quiet]="!chrome()">
          <a routerLink="/app/books">{{ 'books.library' | t }}</a><b dir="auto">{{ m.title }}</b>
          <div class="row">
            <button (click)="toc.open()">{{ 'books.manage' | t }}</button>
            <button (click)="zoom.set(zoom() === 1 ? 1.5 : 1)">
              {{ (zoom() === 1 ? 'books.zoom' : 'books.fit') | t }}
            </button>
            <button (click)="screen()">{{ 'books.screen' | t }}</button>
            @if (canInvite() && !revision) {
              <button (click)="together.open()">{{ 'books.together' | t }}</button>
            }
          </div>
        </header>
        @if (room(); as r) {
          <div class="row room">
            <button (click)="together.open()">
              {{
                (r.room.joined
                  ? r.controls
                    ? 'books.control'
                    : 'books.follow'
                  : r.host
                    ? 'books.wait'
                    : 'books.inviteReceived'
                ) | t
              }}
            </button>
          </div>
        }
        @if (live.state() !== 'connected') {
          <p role="status">{{ 'books.reconnect' | t }}</p>
        }
        <div class="stage" [class.zoom]="zoom() > 1">
          <div
            class="spread"
            [attr.dir]="m.binding?.direction ?? 'ltr'"
            [style.inline-size]="width()"
            [class.turning]="turning()"
            [class.reverse]="reverse()"
            [class.rtl]="rtl()"
            (pointerdown)="start($event)"
            (pointerup)="end($event)"
            (pointercancel)="drag = null"
          >
            @for (p of visible(); track p.id) {
              <oc-scene [page]="p" [interactive]="true" (activate)="open($event)" />
            }
          </div>
        </div>
        <footer class="row split" [class.quiet]="!chrome()">
          <div class="row">
            <button [disabled]="!index()" (click)="seek(0)" [attr.aria-label]="'books.first' | t">
              ⏮</button
            ><button [disabled]="!index()" (click)="turn(-1)">{{ 'common.previous' | t }}</button>
            <span role="status">{{ i.number(index() + 1) }} / {{ i.number(m.pages.length) }}</span>
            <button [disabled]="index() + visible().length >= m.pages.length" (click)="turn(1)">
              {{ 'common.next' | t }}</button><button
              [disabled]="index() === m.pages.length - 1"
              (click)="seek(m.pages.length - 1)"
              [attr.aria-label]="'books.last' | t"
            >
              ⏭
            </button>
          </div>
          <input
            type="range"
            [attr.aria-label]="'books.manage' | t"
            dir="ltr"
            min="0"
            [max]="m.pages.length - 1"
            [value]="index()"
            (change)="seek(+$event.target.value)"
          />
          @for (p of visible(); track p.id) {
            @if (p.audio; as id) {
              <oc-player [id]="id" [volume]="p.details?.volume ?? 1" [loop]="!!p.details?.loop" />
            }
          }
          @if (m.soundtrack; as id) {
            <oc-player
              [id]="id"
              [track]="true"
              [volume]="m.binding?.volume ?? 1"
              [loop]="!!m.binding?.loop"
            />
          }
        </footer>
        <oc-modal #toc [heading]="'books.manage' | t" [closeLabel]="'books.close' | t">
          @for (p of m.pages; track p.id; let n = $index) {
            <button (click)="seek(n); toc.close()">{{ i.number(n + 1) }} {{ p.chapter }}</button>
          }
        </oc-modal>
        <oc-modal #together [heading]="'books.together' | t" [closeLabel]="'books.close' | t">
          @if (room(); as r) {
            <small>{{ 'books.expiry' | t }} {{ i.instant(r.room.until) }}</small>
            @if (!r.room.joined && !r.host) {
              <button (click)="action('join'); together.close()">
                {{ 'books.join' | t }}</button><button
                (click)="action('decline'); together.close()"
              >
                {{ 'books.decline' | t }}
              </button>
            } @else {
              @if (r.room.joined && !r.controls) {
                <button [attr.aria-pressed]="follow()" (click)="toggleFollow()">
                  {{ 'books.follow' | t }}</button><button (click)="action('request')">
                  {{ 'books.request' | t }}
                </button>
              }
              @if (r.controls && r.room.request) {
                <button (click)="action('grant')">{{ 'books.grant' | t }}</button>
              }
              <button (click)="leave(); together.close()">
                {{ (r.host ? 'books.end' : 'books.leave') | t }}
              </button>
            }
          } @else {
            <button (click)="action('invite'); together.close()">{{ 'books.invite' | t }}</button>
          }
        </oc-modal>
        <oc-modal
          #reveal
          [heading]="'books.' + (active()?.kind ?? 'note') | t"
          [closeLabel]="'books.close' | t"
          (closed)="active.set(null)"
        >
          @if (active(); as e) {
            @if (e.kind === 'note') {
              <article class="letter" dir="auto">{{ e.text }}</article>
              @for (a of e.attachments; track $index) {
                <oc-player [kind]="a.kind" [id]="a.id" />
              }
            } @else if (e.media) {
              <oc-player
                [id]="e.media"
                [kind]="e.kind"
                [volume]="e.volume ?? 1"
                [loop]="!!e.loop"
              />
            } @else if (e.qr) {
              <a [routerLink]="['/qr', e.qr]">{{ 'books.test' | t }}</a>
            }
          }
        </oc-modal>
      }
      @if (io.loading()) {
        <p role="status">{{ 'common.loading' | t }}</p>
      }
      @if (io.error(); as err) {
        <p role="alert">
          {{ err | t }} <button (click)="load()">{{ 'common.retry' | t }}</button>
        </p>
      }
    </div>
  </section>`,
  styles: `
    .bookspace .reader {
      color: var(--bk-reader-text);
      background: radial-gradient(ellipse at center, #4a2a1b, #24150f 72%, #1d100c);
      display: flex;
      flex-direction: column;
      padding: 0;
    }
    header,
    footer,
    .room {
      padding: 8px 20px;
      min-block-size: 60px;
      max-block-size: 26dvh;
      overflow: auto;
      background: #24150f;
    }
    footer {
      min-block-size: 100px;
      border-block-start: 1px solid #745337;
    }
    .reader :is(button, a) {
      background: #301e17;
      color: #fff2db;
      border-color: #967559;
    }
    .reader input {
      max-inline-size: 270px;
      accent-color: #f0ca82;
    }
    .stage {
      flex: 1;
      display: flex;
      min-block-size: 0;
      justify-content: safe center;
      align-items: safe center;
      overflow: auto;
      padding: 16px;
    }
    .spread {
      display: flex;
      flex-shrink: 0;
      box-shadow:
        0 5px 0 #b69a80,
        0 9px 0 #98765a,
        0 16px 40px #0009;
      touch-action: pan-y;
      perspective: 1700px;
    }
    .zoom .spread {
      touch-action: pan-x pan-y;
    }
    .spread oc-scene {
      position: relative;
      flex: 1;
    }
    .spread oc-scene:after {
      content: '';
      position: absolute;
      inset: 0;
      pointer-events: none;
      box-shadow: inset 0 0 12px #39211622;
    }
    .spread oc-scene + oc-scene:after {
      border-inline-start: 1px solid #39211633;
      box-shadow: inset 12px 0 14px -8px #39211650;
    }
    .quiet:not(:focus-within) {
      opacity: 0;
    }
    .letter {
      background: #fff5e3;
      padding: 24px;
      color: #30231c;
      font:
        700 22px/1.6 Amiri,
        Georgia,
        serif;
      white-space: pre-wrap;
      max-block-size: 55dvh;
      overflow: auto;
    }
    .turning oc-scene:last-child {
      animation: fold 520ms forwards;
      transform-origin: left;
    }
    .turning.rtl oc-scene:last-child,
    .turning.reverse oc-scene:last-child {
      transform-origin: right;
      animation-direction: reverse;
    }
    @keyframes fold {
      0% {
        transform: rotateY(0);
      }
      48% {
        transform: rotateY(-85deg);
        filter: brightness(0.75);
      }
      100% {
        transform: rotateY(0);
      }
    }
    @media (max-width: 767px) {
      header,
      footer {
        padding: 6px;
        min-block-size: 56px;
      }
      .reader .row {
        justify-content: center;
      }
      .stage {
        padding: 8px;
      }
      .turning oc-scene:last-child {
        animation-duration: 420ms;
      }
    }
  `,
})
export class Reader extends Surface {
  readonly live = inject(LiveResource);
  readonly session = inject(SessionCoordinator);
  readonly canInvite = computed(() => this.session.membership().kind === 'active');
  readonly root = viewChild.required<ElementRef<HTMLElement>>('root');
  readonly reveal = viewChild.required<Modal>('reveal');
  readonly manifest = signal<Schema['Manifest'] | null>(null);
  readonly visible = signal<Canvas[]>([]);
  readonly index = signal(0);
  readonly active = signal<Item | null>(null);
  readonly chrome = signal(true);
  readonly zoom = signal(1);
  readonly reverse = signal(false);
  readonly turning = signal(false);
  readonly room = signal<Room | null>(null);
  readonly follow = signal(true);
  readonly rtl = computed(() => this.manifest()?.binding?.direction === 'rtl');
  readonly width = computed(() => {
    const p = this.visible()[0],
      n = this.visible().length;
    if (!p) return '100%';
    const z = this.zoom();
    return 'min(' + z * 98 + '%, ' + (z * 68 * n * +p.width) / +p.height + 'dvh)';
  });
  drag: { x: number; y: number; t: number } | null = null;
  private idle?: ReturnType<typeof setTimeout>;
  private animation?: ReturnType<typeof setTimeout>;
  private pinned = 0;
  constructor() {
    super();
    this.load();
    this.awake();
    this.io.read(
      timer(1500, 2500),
      () => {
        if (!this.revision && this.canInvite() && this.live.state() === 'connected')
          void this.action('state');
      },
      'room',
    );
  }
  override clear() {
    this.room.set(null);
    this.visible.set([]);
    this.manifest.set(null);
    this.active.set(null);
    this.live.stop();
    clearTimeout(this.idle);
    clearTimeout(this.animation);
  }
  load(number = this.revision) {
    clearTimeout(this.animation);
    this.turning.set(false);
    this.pinned = number;
    this.visible.set([]);
    this.active.set(null);
    this.io.cancel('pages');
    this.io.read(
      this.api.request('GET /api/v1/books/{id}/manifest', {
        path: { id: this.id },
        query: { revision: number },
      }),
      (m) => {
        if (m.id !== this.id || !m.pages.length) {
          this.clear();
          this.io.error.set('errors.unavailable');
          return;
        }
        const start = Math.max(
          0,
          m.pages.findIndex((p) => p.id === (this.room()?.room.page ?? m.resume)),
        );
        this.manifest.set(m);
        this.seek(start, false);
        if (this.live.state() === 'stopped')
          void this.live.follow(
            { kind: 'book', id: this.id, version: +m.version },
            async (v, reason) => {
              if (reason !== 'subscribed' && !this.pinned) this.load();
              return v;
            },
            () => {
              this.clear();
              this.io.error.set('errors.unavailable');
            },
          );
      },
      'main',
      () => this.clear(),
    );
  }
  seek(n: number, user = true) {
    const m = this.manifest();
    if (!m || !m.pages[n]) return;
    const windowPages = readingWindow(m.pages, n, window.innerWidth >= 768);
    const j = present(windowPages[0]);
    const ids = windowPages.map((i) => present(m.pages[i]).id);
    const show = (pages: Canvas[]) => {
      if (!pages.every((p, i) => p.id === ids[i])) {
        this.clear();
        return;
      }
      this.index.set(j);
      this.visible.set(pages);
      if (user) {
        this.io.read(
          this.api.request('PUT /api/v1/books/{id}/bookmark', {
            path: { id: this.id },
            body: { page: present(m.pages[n]).id, revision: this.pinned },
          }),
          () => {},
          'position',
        );
        if (this.room()?.controls && this.room()?.room.joined) void this.action('turn');
        else if (this.room()?.room.joined) this.follow.set(false);
      }
    };
    this.io.read(
      forkJoin(
        ids.map((page) =>
          this.api.request('GET /api/v1/books/{id}/pages/{page}', {
            path: { id: this.id, page },
            query: { revision: this.pinned },
          }),
        ),
      ),
      show,
      'pages',
      () => this.clear(),
    );
  }
  resize() {
    this.seek(this.index(), false);
  }
  awake() {
    this.chrome.set(true);
    clearTimeout(this.idle);
    this.idle = setTimeout(() => this.chrome.set(false), 3000);
  }
  turn(delta: number) {
    this.awake();
    if (this.turning() || this.active()) return;
    const next = this.index() + (delta < 0 ? -1 : this.visible().length);
    if (!this.manifest()?.pages[next]) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.seek(next);
      return;
    }
    this.turning.set(true);
    this.reverse.set(delta < 0);
    this.animation = setTimeout(
      () => {
        this.turning.set(false);
        this.seek(next);
      },
      window.innerWidth < 768 ? 420 : 520,
    );
  }
  start(e: PointerEvent) {
    if (this.zoom() > 1 || (e.target as HTMLElement).closest('button,video,audio')) return;
    this.drag = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  end(e: PointerEvent) {
    const g = this.drag;
    this.drag = null;
    if (!g) return;
    const dx = e.clientX - g.x,
      dy = e.clientY - g.y,
      box = (e.currentTarget as HTMLElement).getBoundingClientRect(),
      x = (e.clientX - box.left) / box.width;
    const dir = this.rtl() ? -1 : 1;
    if (
      Math.abs(dx) > Math.max(12, 1.4 * Math.abs(dy)) &&
      (Math.abs(dx) > box.width * 0.35 ||
        (Math.abs(dx) > 24 && Math.abs(dx) / (e.timeStamp - g.t) > 0.55))
    )
      this.turn(-Math.sign(dx) * dir);
    else if (Math.hypot(dx, dy) < 10) {
      if (x < 0.18 || x > 0.82) this.turn((x > 0.5 ? 1 : -1) * dir);
      else this.chrome.set(!this.chrome());
    }
  }
  key(e: KeyboardEvent) {
    if (
      document.querySelector('dialog[open]') ||
      (e.target as HTMLElement).closest('input,button,video,audio')
    )
      return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
      this.turn((e.key === 'ArrowRight' ? 1 : -1) * (this.rtl() ? -1 : 1));
    if (e.key === 'Home') this.seek(0);
    if (e.key === 'End') this.seek((this.manifest()?.pages.length ?? 1) - 1);
  }
  screen() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else
      void this.root()
        .nativeElement.requestFullscreen()
        .catch(() => this.io.error.set('errors.unavailable'));
  }
  open(e: Item) {
    this.active.set(e);
    this.reveal().open();
  }
  toggleFollow() {
    this.follow.update((v) => !v);
    if (this.follow()) this.sync();
  }
  leave() {
    if (confirm(this.i.t('books.endConfirm')))
      void this.action(this.room()?.host ? 'end' : 'leave');
  }
  sync() {
    const r = this.room();
    if (!r?.room.joined) return;
    if (this.pinned !== r.room.revision) {
      this.load(r.room.revision);
      return;
    }
    if (!r.controls && this.follow() && !this.visible().some((p) => p.id === r.room.page))
      this.seek(this.manifest()?.pages.findIndex((p) => p.id === r.room.page) ?? -1, false);
  }
  async action(kind: string) {
    const previous = this.room();
    try {
      const next = await this.live.bookEvent<Room | null>(
        'ReadTogether',
        kind,
        previous?.room.id ?? null,
        this.manifest()?.version ?? 0,
        this.visible()[0]?.id ?? null,
        previous?.room.sequence ?? 0,
      );
      if (
        this.room() !== previous &&
        (kind === 'state' || this.room()?.room.id !== previous?.room.id)
      )
        return;
      if (this.inactive() || !this.manifest()) return;
      if (
        next &&
        previous &&
        next.room.id === previous.room.id &&
        next.room.sequence < previous.room.sequence
      )
        return;
      this.room.set(next);
      if (previous?.room.joined && !next) {
        this.follow.set(true);
        this.load(this.revision);
      } else this.sync();
    } catch {
      if (kind !== 'state') this.io.error.set('errors.unavailable');
    }
  }
}
