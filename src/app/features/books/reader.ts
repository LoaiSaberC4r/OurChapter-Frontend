import { present, readingWindow, clamp } from './model';
import {
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
  ElementRef,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@core/i18n/i18n';
import { SessionCoordinator } from '@core/auth/session';
import { LiveResource } from '@core/realtime/live-resource';
import { Modal } from '@shared/ui/modal';
import { forkJoin } from 'rxjs';
import { Surface } from './base';
import { type Canvas, type Item, type Schema } from './model';
import { Scene } from './scene';
import { Player, Playback, type MediaTimelineCommand, type RemoteMediaCue } from './player';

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

interface MediaSyncView {
  session: string;
  optedIn: boolean;
  partnerOptedIn: boolean;
  active: boolean;
  sequence: number;
  page: string | null;
  element: string | null;
  state: 'playing' | 'paused';
  position: number;
  updatedBy: string | null;
  at: string;
}

interface PlaybackPolicy {
  requiresGesture?: boolean;
  exclusiveAudio?: boolean;
  pauseSoundtrackDuringPageAudio?: boolean;
  resumePreviousSoundtrack?: boolean;
}

@Component({
  selector: 'oc-book-reader',
  imports: [Scene, RouterLink, TranslatePipe, Modal, Player],
  providers: [LiveResource, Playback],
  host: { '(window:keydown)': 'key($event)', '(window:resize)': 'resize()' },
  template: `<section class="bookspace">
    <div
      class="full reader"
      [class.light]="theme() === 'light'"
      [attr.data-theme]="theme()"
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
            <button
              [attr.aria-pressed]="theme() === 'light'"
              (click)="theme.set(theme() === 'dark' ? 'light' : 'dark')"
            >
              {{ (theme() === 'dark' ? 'books.sessionThemeLight' : 'books.sessionThemeDark') | t }}
            </button>
            <button (click)="screen()">{{ 'books.screen' | t }}</button>
            @if (canInvite() && !revision) {
              <button (click)="together.open()">{{ 'books.together' | t }}</button>
            }
          </div>
        </header>
        @if (room(); as r) {
          <div class="row split session-strip">
            <div class="row room">
              <span class="role-badge">{{
                (r.host ? 'books.hostLabel' : 'books.guestLabel') | t
              }}</span>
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
            @if (r.room.joined) {
              <div class="row room-bar">
                @if (!r.controls) {
                  <button [attr.aria-pressed]="follow()" (click)="toggleFollow()">
                    {{ (follow() ? 'books.followingPartner' : 'books.soloMode') | t }}
                  </button>
                }
                <button [attr.aria-pressed]="!!mediaSync()?.optedIn" (click)="toggleMediaSync()">
                  {{
                    (mediaSync()?.optedIn ? 'books.mediaSyncOptOut' : 'books.mediaSyncOptIn') | t
                  }}
                </button>
                @if (mediaSync(); as ms) {
                  @if (ms.active) {
                    <span class="sync-pill active">{{ 'books.mediaSyncActive' | t }}</span>
                  } @else if (ms.optedIn || ms.partnerOptedIn) {
                    <span class="sync-pill">{{ 'books.mediaSyncWaiting' | t }}</span>
                  }
                }
              </div>
            }
          </div>
        }
        @if (live.state() !== 'connected') {
          <p role="status">{{ 'books.reconnect' | t }}</p>
        }
        <div class="stage" [class.zoom]="zoom() > 1">
          <button
            class="side-turn prev"
            [class.quiet]="!chrome()"
            [disabled]="!index()"
            [attr.aria-label]="'common.previous' | t"
            (click)="turn(-1)"
          >
            {{ rtl() ? '›' : '‹' }}
          </button>
          <div
            class="spread"
            [attr.dir]="m.binding?.direction ?? 'ltr'"
            [style.inline-size]="width()"
            [class.turning]="turning()"
            [class.reverse]="reverse()"
            [class.rtl]="rtl()"
            [attr.data-turn-state]="turnState()"
            [attr.data-turn-progress]="turnProgress().toFixed(2)"
            [attr.data-turn-corner]="turnCorner()"
            [attr.data-turn-direction]="turnDirection()"
            [attr.data-frame-p95]="frameP95()"
            (pointerdown)="start($event)"
            (pointermove)="dragMove($event)"
            (pointerup)="end($event)"
            (pointercancel)="cancelDrag()"
          >
            @for (p of visible(); track p.id) {
              <oc-scene [page]="p" [interactive]="true" (activate)="open($event)" />
            }
            @if (turning()) {
              <div class="turn-layer" [class.top-curl]="turnCorner() === 'top'" aria-hidden="true">
                @if (turnUnderPage(); as under) {
                  <div class="under-sheet" [style.clip-path]="underClip()">
                    <oc-scene [page]="under" />
                  </div>
                }
                <div class="curl-shadow" [style]="shadowStyle()"></div>
                @if (turnLeadPage(); as lead) {
                  <div class="curl-front" [style]="frontStyle()">
                    <oc-scene [page]="lead" />
                  </div>
                }
                <div class="curl-back" [style]="backStyle()">
                  <span class="paper-edge"></span>
                </div>
              </div>
            }
          </div>
          <button
            class="side-turn next"
            [class.quiet]="!chrome()"
            [disabled]="index() + visible().length >= m.pages.length"
            [attr.aria-label]="'common.next' | t"
            (click)="turn(1)"
          >
            {{ rtl() ? '‹' : '›' }}
          </button>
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
              <oc-player
                [id]="id"
                [volume]="p.details?.volume ?? 1"
                [loop]="!!p.details?.loop"
                [remoteCue]="cueFor(p.id, p.id)"
                (timeline)="onTimeline(p.id, p.id, $event)"
              />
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
          <div class="bookspace stack">
            @for (p of m.pages; track p.id; let n = $index) {
              <button (click)="seek(n); toc.close()">{{ i.number(n + 1) }} {{ p.chapter }}</button>
            }
          </div>
        </oc-modal>
        <oc-modal #together [heading]="'books.together' | t" [closeLabel]="'books.close' | t">
          <div class="bookspace stack">
            @if (room(); as r) {
              <small>{{ 'books.expiry' | t }} {{ i.instant(r.room.until) }}</small>
              @if (!r.room.joined && !r.host) {
                <button class="primary" (click)="action('join'); together.close()">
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
                  <button class="primary" (click)="action('grant')">{{ 'books.grant' | t }}</button>
                }
                @if (r.room.joined) {
                  <div class="pane stack">
                    <b>{{ 'books.mediaSync' | t }}</b>
                    <small>{{ 'books.mediaSyncSoloHint' | t }}</small>
                    <button
                      [attr.aria-pressed]="!!mediaSync()?.optedIn"
                      (click)="toggleMediaSync()"
                    >
                      {{
                        (mediaSync()?.optedIn ? 'books.mediaSyncOptOut' : 'books.mediaSyncOptIn')
                          | t
                      }}
                    </button>
                  </div>
                }
                <button class="risk" (click)="leave(); together.close()">
                  {{ (r.host ? 'books.end' : 'books.leave') | t }}
                </button>
              }
            } @else {
              <button class="primary" (click)="action('invite'); together.close()">
                {{ 'books.invite' | t }}
              </button>
            }
          </div>
        </oc-modal>
        <oc-modal
          #reveal
          [heading]="'books.' + (active()?.kind ?? 'note') | t"
          [closeLabel]="'books.close' | t"
          (closed)="active.set(null); letterOpen.set(true)"
        >
          @if (active(); as e) {
            <div class="bookspace stack">
              @if (e.kind === 'note') {
                <div class="envelope" [class.sealed]="!letterOpen()">
                  <div class="envelope-flap">
                    <span class="wax-seal" [attr.aria-label]="'books.waxSeal' | t">♥</span>
                    <button (click)="letterOpen.set(!letterOpen())">
                      {{ (letterOpen() ? 'books.closeLetter' : 'books.openLetter') | t }}
                    </button>
                  </div>
                  @if (letterOpen()) {
                    <article class="letter" dir="auto">{{ e.text }}</article>
                  } @else {
                    <p class="sealed-hint">{{ 'books.letterFromPartner' | t }}</p>
                  }
                </div>
                @if (e.attachments?.length) {
                  <div class="stack attachments">
                    <b>{{ 'books.attachmentsLabel' | t }}</b>
                    @for (a of e.attachments; track $index) {
                      <div class="pane">
                        <oc-player [kind]="a.kind" [id]="a.id" />
                      </div>
                    }
                  </div>
                }
              } @else if (e.media) {
                <oc-player
                  [id]="e.media"
                  [kind]="e.kind"
                  [volume]="e.volume ?? 1"
                  [loop]="!!e.loop"
                  [remoteCue]="cueFor(activePageId(), e.id)"
                  (timeline)="onTimeline(activePageId(), e.id, $event)"
                />
              } @else if (e.qr) {
                <a [routerLink]="['/qr', e.qr]">{{ 'books.test' | t }}</a>
              }
            </div>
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
      background: radial-gradient(
        ellipse at center,
        var(--bk-reader-center),
        var(--bk-reader-background) 72%,
        var(--bk-reader-edge)
      );
      display: flex;
      flex-direction: column;
      padding: 0;
    }
    .bookspace .reader.light {
      color: #181436;
      background: radial-gradient(ellipse at center, #fdfcff, #f2f0fa 76%, #e4e0f2);
    }
    header,
    footer,
    .session-strip {
      padding: 8px 20px;
      min-block-size: 56px;
      max-block-size: 26dvh;
      overflow: auto;
      background: rgba(15, 11, 38, 0.94);
      border-block-end: 1px solid var(--bk-reader-line);
    }
    .light header,
    .light footer,
    .light .session-strip {
      background: #f8f7fe;
      border-block-end: 1px solid #d8d4ec;
    }
    footer {
      min-block-size: 92px;
      border-block-start: 1px solid var(--bk-reader-line);
      border-block-end: 0;
    }
    .light footer {
      border-block-start: 1px solid #d8d4ec;
      border-block-end: 0;
    }
    .reader :is(button, a) {
      background: rgba(28, 21, 66, 0.92);
      color: #f8f7ff;
      border-color: rgba(199, 210, 254, 0.34);
    }
    .reader :is(button, a):hover {
      background: rgba(124, 58, 237, 0.32);
      border-color: rgba(253, 230, 138, 0.52);
    }
    .reader.light :is(button, a) {
      background: #ffffff;
      color: #181436;
      border-color: #c5bfe0;
    }
    .reader.light :is(button, a):hover {
      background: #ede9fe;
      border-color: #4f46e5;
    }
    .reader input {
      max-inline-size: 270px;
      accent-color: #fde68a;
    }
    .reader.light input {
      accent-color: #4f46e5;
    }
    .role-badge,
    .sync-pill {
      display: inline-flex;
      align-items: center;
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 13px;
      background: rgba(124, 58, 237, 0.32);
      color: #fef3c7;
      border: 1px solid rgba(253, 230, 138, 0.3);
    }
    .light .role-badge,
    .light .sync-pill {
      background: #ede9fe;
      color: #312e81;
      border-color: #c4b5fd;
    }
    .sync-pill.active {
      background: #065f46;
      color: #ecfdf5;
      border-color: rgba(110, 231, 183, 0.45);
    }
    .stage {
      flex: 1;
      display: flex;
      min-block-size: 0;
      justify-content: safe center;
      align-items: safe center;
      gap: 16px;
      overflow: auto;
      padding: 16px 24px;
      position: relative;
    }
    .side-turn {
      flex: 0 0 44px;
      inline-size: 44px;
      block-size: 44px;
      border-radius: 50%;
      font-size: 22px;
      padding: 0;
    }
    .spread {
      position: relative;
      display: flex;
      flex-shrink: 0;
      box-shadow:
        0 5px 0 #c7c2d8,
        0 9px 0 #9f98ba,
        0 20px 46px rgba(3, 1, 16, 0.85);
      touch-action: pan-y;
      perspective: 1800px;
      overflow: hidden;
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
      box-shadow: inset 0 0 12px rgba(24, 20, 54, 0.16);
    }
    .spread oc-scene + oc-scene:after {
      border-inline-start: 1px solid rgba(24, 20, 54, 0.24);
      box-shadow: inset 12px 0 14px -8px rgba(24, 20, 54, 0.34);
    }
    .turn-layer {
      position: absolute;
      inset: 0;
      pointer-events: none;
      z-index: 6;
      overflow: hidden;
    }
    .under-sheet,
    .curl-front {
      position: absolute;
      inset-block: 0;
      inset-inline-end: 0;
      inline-size: 50%;
      overflow: hidden;
    }
    .spread:not(:has(> oc-scene + oc-scene)) .under-sheet,
    .spread:not(:has(> oc-scene + oc-scene)) .curl-front {
      inline-size: 100%;
    }
    .rtl .under-sheet,
    .rtl .curl-front,
    .reverse:not(.rtl) .under-sheet,
    .reverse:not(.rtl) .curl-front {
      inset-inline-end: auto;
      inset-inline-start: 0;
    }
    .curl-shadow {
      position: absolute;
      inset-block: 0;
      pointer-events: none;
      background: linear-gradient(90deg, transparent, rgba(12, 9, 30, 0.45) 55%, transparent);
    }
    .curl-back {
      position: absolute;
      inset-block: 0;
      background: linear-gradient(90deg, #e5e0f0 0%, #f8f6fc 46%, #d5cde6 100%);
      box-shadow:
        -8px 0 22px rgba(12, 9, 30, 0.42),
        6px 0 18px rgba(12, 9, 30, 0.25);
      border-inline: 1.5px solid #c4badb;
      transform-origin: center;
    }
    .paper-edge {
      position: absolute;
      inset-block: 0;
      inset-inline-end: 0;
      inline-size: 3px;
      background: linear-gradient(180deg, #fffdf9, #d0c8e2);
    }
    .quiet:not(:focus-within) {
      opacity: 0;
    }
    .envelope {
      background: linear-gradient(180deg, #f6ead8 0%, #fff8ec 32%);
      border: 1px solid #d4bea4;
      border-radius: 14px;
      overflow: hidden;
      box-shadow: 0 10px 28px rgba(4, 2, 18, 0.45);
      color: #181436;
    }
    .envelope-flap {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 18px;
      background: linear-gradient(135deg, #ecd8bd, #f7ecdc);
      border-block-end: 1px solid #d7c1a5;
    }
    .envelope-flap button {
      background: #181436;
      color: #f8f7ff;
      border-color: #312e81;
    }
    .wax-seal {
      display: inline-grid;
      place-items: center;
      inline-size: 38px;
      block-size: 38px;
      border-radius: 50%;
      background: radial-gradient(circle at 35% 30%, #be123c, #881337);
      color: #ffe8d6;
      box-shadow: 0 3px 8px rgba(136, 19, 55, 0.55);
      font-size: 16px;
    }
    .letter {
      background: #fff9ef;
      padding: 24px;
      color: #181436;
      font: 700 22px/1.6 var(--display, Amiri, Georgia, serif);
      white-space: pre-wrap;
      max-block-size: 52dvh;
      overflow: auto;
    }
    .sealed-hint {
      padding: 28px 20px;
      text-align: center;
      color: #4a3f5c;
      margin: 0;
    }
    @media (max-width: 767px) {
      header,
      footer,
      .session-strip {
        padding: 6px;
        min-block-size: 52px;
      }
      .side-turn {
        display: none;
      }
      .reader .row {
        justify-content: center;
      }
      .stage {
        padding: 8px;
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
  readonly policy = signal<PlaybackPolicy | null>(null);
  readonly visible = signal<Canvas[]>([]);
  readonly index = signal(0);
  readonly active = signal<Item | null>(null);
  readonly activePageId = signal('');
  readonly letterOpen = signal(true);
  readonly chrome = signal(true);
  readonly zoom = signal(1);
  readonly theme = signal<'dark' | 'light'>('dark');
  readonly reverse = signal(false);
  readonly turnState = signal<'idle' | 'dragging' | 'turning' | 'cancelling'>('idle');
  readonly turnProgress = signal(0);
  readonly turnDirection = signal<1 | -1>(1);
  readonly turnCorner = signal<'top' | 'bottom'>('bottom');
  readonly turnPreviewPages = signal<Canvas[]>([]);
  readonly turnFrameMs = signal<number[]>([]);
  readonly turning = computed(() => this.turnState() !== 'idle');
  readonly frameP95 = computed(() => {
    const frames = [...this.turnFrameMs()].sort((a, b) => a - b);
    const sample = frames[Math.min(frames.length - 1, Math.floor(frames.length * 0.95))];
    return sample !== undefined ? sample.toFixed(1) : '0';
  });
  readonly turnLeadPage = computed(() => {
    const pages = this.visible();
    if (!pages.length) return null;
    return this.turnDirection() > 0 ? (pages.at(-1) ?? pages[0] ?? null) : (pages[0] ?? null);
  });
  readonly turnUnderPage = computed(() => {
    const next = this.turnPreviewPages();
    if (!next.length) return null;
    return this.turnDirection() > 0 ? (next[0] ?? null) : (next.at(-1) ?? next[0] ?? null);
  });
  readonly room = signal<Room | null>(null);
  readonly mediaSync = signal<MediaSyncView | null>(null);
  readonly follow = signal(true);
  readonly rtl = computed(() => this.manifest()?.binding?.direction === 'rtl');
  readonly width = computed(() => {
    const p = this.visible()[0],
      n = this.visible().length;
    if (!p) return '100%';
    const z = this.zoom();
    return 'min(' + z * 98 + '%, ' + (z * 68 * n * +p.width) / +p.height + 'dvh)';
  });

  private drag: {
    id: number;
    x: number;
    y: number;
    t: number;
    width: number;
    corner: 'top' | 'bottom';
    moved: boolean;
  } | null = null;
  private idle?: ReturnType<typeof setTimeout>;
  private turnFallback?: ReturnType<typeof setTimeout>;
  private raf = 0;
  private pinned = 0;
  private nearby = new Map<string, Canvas>();

  constructor() {
    super();
    this.io.read(this.cache.playback(), (p) => this.policy.set(p as PlaybackPolicy), 'policy');
    const unsubReading = this.live.onBookEvent('reading', (_, payload) => {
      if (this.inactive() || !this.manifest()) return;
      this.applyRoom((payload as Room | null) ?? null);
    });
    const unsubMedia = this.live.onBookEvent('readingMedia', (_, payload) => {
      if (this.inactive() || !this.manifest()) return;
      this.applyMediaSync((payload as MediaSyncView | null) ?? null);
    });
    this.destroy.onDestroy(() => {
      unsubReading();
      unsubMedia();
      cancelAnimationFrame(this.raf);
      clearTimeout(this.turnFallback);
      clearTimeout(this.idle);
    });
    effect(() => {
      const state = this.live.state();
      const can = this.canInvite();
      if (state === 'connected' && can && !this.revision) {
        untracked(() => void this.action('state'));
      }
    });
    this.load();
    this.awake();
  }

  override clear() {
    cancelAnimationFrame(this.raf);
    clearTimeout(this.turnFallback);
    clearTimeout(this.idle);
    this.nearby.clear();
    this.turnState.set('idle');
    this.turnProgress.set(0);
    this.turnPreviewPages.set([]);
    this.room.set(null);
    this.mediaSync.set(null);
    this.visible.set([]);
    this.manifest.set(null);
    this.active.set(null);
    this.live.stop();
  }

  load(number = this.revision) {
    cancelAnimationFrame(this.raf);
    clearTimeout(this.turnFallback);
    this.turnState.set('idle');
    this.turnProgress.set(0);
    this.turnPreviewPages.set([]);
    this.nearby.clear();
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
            { unread: false },
          );
      },
      'main',
      () => this.clear(),
    );
  }

  private cachePage(page: Canvas) {
    if (this.nearby.size >= 8 && !this.nearby.has(page.id)) {
      const oldest = this.nearby.keys().next().value;
      if (oldest) this.nearby.delete(oldest);
    }
    this.nearby.set(page.id, page);
  }

  private preloadAdjacent(currentIndex: number, currentCount: number) {
    const m = this.manifest();
    if (!m) return;
    const wide = window.innerWidth >= 768;
    const candidateIndices = [currentIndex + currentCount, currentIndex - 1].filter(
      (idx) => idx >= 0 && idx < m.pages.length,
    );
    const missingIds: string[] = [];
    for (const idx of candidateIndices) {
      for (const wi of readingWindow(m.pages, idx, wide)) {
        const pid = m.pages[wi]?.id;
        if (pid && !this.nearby.has(pid) && !missingIds.includes(pid)) missingIds.push(pid);
      }
    }
    if (!missingIds.length) return;
    this.io.read(
      forkJoin(
        missingIds.slice(0, 4).map((page) =>
          this.api.request('GET /api/v1/books/{id}/pages/{page}', {
            path: { id: this.id, page },
            query: { revision: this.pinned },
          }),
        ),
      ),
      (pages) => {
        for (const p of pages) this.cachePage(p);
      },
      'preload',
    );
  }

  private targetIndex(delta: number) {
    return this.index() + (delta < 0 ? -1 : this.visible().length);
  }

  private resolvePreviewPages(delta: number): Canvas[] {
    const m = this.manifest();
    const next = this.targetIndex(delta);
    if (!m || !m.pages[next]) return [];
    const win = readingWindow(m.pages, next, window.innerWidth >= 768);
    return win.map((wi) => this.nearby.get(m.pages[wi]?.id ?? '')).filter((p): p is Canvas => !!p);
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
      for (const p of pages) this.cachePage(p);
      this.index.set(j);
      this.visible.set(pages);
      this.preloadAdjacent(j, pages.length);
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
        else if (this.room()?.room.joined) {
          this.follow.set(false);
          if (this.mediaSync()?.optedIn) void this.mediaAction('optout');
        }
      }
    };
    const cached = ids.map((id) => this.nearby.get(id));
    if (cached.every((p): p is Canvas => !!p)) {
      show(cached);
      return;
    }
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
    const dir: 1 | -1 = delta < 0 ? -1 : 1;
    const next = this.targetIndex(dir);
    if (!this.manifest()?.pages[next]) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.seek(next);
      return;
    }
    this.turnCorner.set('bottom');
    this.turnDirection.set(dir);
    this.reverse.set(dir < 0);
    this.turnPreviewPages.set(this.resolvePreviewPages(dir));
    this.animateTurn(dir, 0, true);
  }

  private animateTurn(dir: 1 | -1, from: number, commit: boolean) {
    cancelAnimationFrame(this.raf);
    clearTimeout(this.turnFallback);
    const fullDuration = commit ? (window.innerWidth < 768 ? 420 : 520) : 180;
    const duration = Math.max(80, fullDuration * (commit ? 1 - from : Math.max(0.25, from)));
    this.turnState.set(commit ? 'turning' : 'cancelling');
    let start = 0;
    let last = 0;
    let settled = false;
    const samples: number[] = [];
    const finish = () => {
      if (settled) return;
      settled = true;
      cancelAnimationFrame(this.raf);
      clearTimeout(this.turnFallback);
      this.turnFallback = undefined;
      if (samples.length) this.turnFrameMs.set(samples.slice(-60));
      this.turnState.set('idle');
      this.turnProgress.set(0);
      this.turnPreviewPages.set([]);
      if (commit) this.seek(this.targetIndex(dir));
    };
    const step = (ts: number) => {
      if (settled) return;
      if (!start) {
        start = ts;
        last = ts;
      } else {
        samples.push(ts - last);
        last = ts;
      }
      const t = clamp((ts - start) / duration, 0, 1);
      const eased = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      const p = commit ? from + (1 - from) * eased : from * (1 - eased);
      this.turnProgress.set(clamp(p, 0, 1));
      if (t < 1) {
        this.raf = requestAnimationFrame(step);
        return;
      }
      finish();
    };
    // Guard against throttled/stalled requestAnimationFrame in headless or background tabs.
    this.turnFallback = setTimeout(finish, Math.ceil(duration) + 120);
    this.raf = requestAnimationFrame(step);
  }

  underClip() {
    const p = this.turnProgress() * 100;
    const leftEdge = this.rtl() !== this.turnDirection() < 0;
    return leftEdge ? `inset(0 ${100 - p}% 0 0)` : `inset(0 0 0 ${100 - p}%)`;
  }

  frontStyle() {
    const p = this.turnProgress();
    const leftEdge = this.rtl() !== this.turnDirection() < 0;
    const skew = (this.turnCorner() === 'top' ? 1 : -1) * Math.sin(p * Math.PI) * 5;
    const clip = leftEdge ? `inset(0 0 0 ${p * 100}%)` : `inset(0 ${p * 100}% 0 0)`;
    return {
      'clip-path': clip,
      transform: `skewY(${skew.toFixed(2)}deg)`,
      filter: `brightness(${(1 - p * 0.14).toFixed(3)})`,
    };
  }

  backStyle() {
    const p = this.turnProgress();
    const leftEdge = this.rtl() !== this.turnDirection() < 0;
    const leafWidth = Math.sin(p * Math.PI) * 34;
    const pos = p * 100;
    const skew = (this.turnCorner() === 'top' ? -1 : 1) * Math.sin(p * Math.PI) * 8;
    const single = this.visible().length === 1;
    const span = single ? pos : 50 + (leftEdge ? -pos / 2 : (100 - pos) / 2);
    return {
      width: `${leafWidth.toFixed(2)}%`,
      left: leftEdge ? `${(single ? pos : pos / 2).toFixed(2)}%` : 'auto',
      right: leftEdge ? 'auto' : `${(single ? pos : pos / 2).toFixed(2)}%`,
      transform: `skewY(${skew.toFixed(2)}deg)`,
      opacity: p > 0.01 && p < 0.99 ? 1 : 0,
      'z-index': span ? 3 : 3,
    };
  }

  shadowStyle() {
    const p = this.turnProgress();
    const leftEdge = this.rtl() !== this.turnDirection() < 0;
    const offset = this.visible().length === 1 ? p * 100 : p * 50;
    return {
      width: '14%',
      left: leftEdge ? `${offset.toFixed(2)}%` : 'auto',
      right: leftEdge ? 'auto' : `${offset.toFixed(2)}%`,
      opacity: (Math.sin(p * Math.PI) * 0.85).toFixed(3),
    };
  }

  start(e: PointerEvent) {
    if (
      this.zoom() > 1 ||
      this.turnState() === 'turning' ||
      (e.target as HTMLElement).closest('button,video,audio,a,input')
    )
      return;
    const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const yFrac = (e.clientY - box.top) / Math.max(1, box.height);
    this.drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      t: e.timeStamp,
      width: Math.max(160, box.width),
      corner: yFrac < 0.5 ? 'top' : 'bottom',
      moved: false,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  dragMove(e: PointerEvent) {
    const g = this.drag;
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x,
      dy = e.clientY - g.y;
    if (!g.moved && Math.abs(dx) <= Math.max(10, 1.2 * Math.abs(dy))) return;
    const dir: 1 | -1 = -Math.sign(dx || -1) * (this.rtl() ? -1 : 1) < 0 ? -1 : 1;
    const next = this.targetIndex(dir);
    if (!this.manifest()?.pages[next]) return;
    if (!g.moved) {
      g.moved = true;
      this.turnCorner.set(g.corner);
      this.turnDirection.set(dir);
      this.reverse.set(dir < 0);
      this.turnPreviewPages.set(this.resolvePreviewPages(dir));
      this.turnState.set('dragging');
    }
    this.turnProgress.set(clamp(Math.abs(dx) / g.width, 0, 1));
  }

  cancelDrag() {
    const g = this.drag;
    this.drag = null;
    if (g?.moved && this.turnState() === 'dragging') {
      this.animateTurn(this.turnDirection(), this.turnProgress(), false);
    }
  }

  end(e: PointerEvent) {
    const g = this.drag;
    this.drag = null;
    if (!g) return;
    const dx = e.clientX - g.x,
      dy = e.clientY - g.y,
      box = (e.currentTarget as HTMLElement).getBoundingClientRect(),
      x = (e.clientX - box.left) / Math.max(1, box.width);
    const dir = this.rtl() ? -1 : 1;
    if (g.moved) {
      const progress = this.turnProgress();
      const velocity = Math.abs(dx) / Math.max(1, e.timeStamp - g.t);
      const shouldCommit = progress >= 0.35 || (Math.abs(dx) > 24 && velocity > 0.55);
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        this.turnState.set('idle');
        this.turnProgress.set(0);
        this.turnPreviewPages.set([]);
        if (shouldCommit) this.seek(this.targetIndex(this.turnDirection()));
      } else {
        this.animateTurn(this.turnDirection(), progress, shouldCommit);
      }
      return;
    }
    if (
      Math.abs(dx) > Math.max(12, 1.4 * Math.abs(dy)) &&
      (Math.abs(dx) > box.width * 0.35 ||
        (Math.abs(dx) > 24 && Math.abs(dx) / Math.max(1, e.timeStamp - g.t) > 0.55))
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
    const owner = this.visible().find((p) => p.elements.some((x) => x.id === e.id));
    this.activePageId.set(owner?.id ?? this.visible()[0]?.id ?? '');
    this.letterOpen.set(true);
    this.active.set(e);
    this.reveal().open();
  }

  toggleFollow() {
    this.follow.update((v) => !v);
    if (this.follow()) {
      this.sync();
    } else if (this.mediaSync()?.optedIn) {
      void this.mediaAction('optout');
    }
  }

  async leave() {
    const ok = await this.dialog.confirm({
      title: this.i.t(this.room()?.host ? 'books.end' : 'books.leave'),
      message: this.i.t('books.endConfirm'),
      confirmLabel: this.i.t(this.room()?.host ? 'books.end' : 'books.leave'),
      danger: true,
    });
    if (ok && !this.inactive()) void this.action(this.room()?.host ? 'end' : 'leave');
  }

  private applyRoom(next: Room | null) {
    const previous = this.room();
    if (
      next &&
      previous &&
      next.room.id === previous.room.id &&
      next.room.sequence < previous.room.sequence
    )
      return;
    this.room.set(next);
    if (!next || !next.room.joined) {
      this.mediaSync.set(null);
    } else if (!this.mediaSync() || this.mediaSync()?.session !== next.room.id) {
      void this.mediaAction('state');
    }
    if (previous?.room.joined && !next) {
      this.follow.set(true);
      this.load(this.revision);
    } else {
      this.sync();
    }
  }

  private applyMediaSync(next: MediaSyncView | null) {
    const current = this.mediaSync();
    if (next && current && next.session === current.session && next.sequence < current.sequence)
      return;
    this.mediaSync.set(next);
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
      if (this.inactive() || !this.manifest()) return;
      this.applyRoom(next);
    } catch {
      if (kind !== 'state') this.io.error.set('errors.unavailable');
    }
  }

  toggleMediaSync() {
    if (!this.room()?.room.joined) return;
    const opted = !!this.mediaSync()?.optedIn;
    if (!opted && !this.room()?.controls && !this.follow()) this.follow.set(true);
    void this.mediaAction(opted ? 'optout' : 'optin');
  }

  cueFor(pageId: string, elementId: string): RemoteMediaCue | null {
    const r = this.room(),
      ms = this.mediaSync();
    if (!r?.room.joined || !ms?.active || (!r.controls && !this.follow())) return null;
    if (ms.page !== pageId || ms.element !== elementId) return null;
    return { sequence: ms.sequence, state: ms.state, position: ms.position };
  }

  onTimeline(pageId: string, elementId: string, cmd: MediaTimelineCommand) {
    const r = this.room(),
      ms = this.mediaSync();
    if (!r?.room.joined || !ms?.active || (!r.controls && !this.follow())) return;
    void this.mediaAction(cmd.action, pageId, elementId, cmd.position);
  }

  async mediaAction(
    action: 'state' | 'optin' | 'optout' | 'play' | 'pause' | 'seek',
    page?: string,
    element?: string,
    position?: number,
  ) {
    const r = this.room();
    if (!r?.room.joined) return;
    const seq = this.mediaSync()?.sequence ?? 0;
    try {
      const next = await this.live.bookEvent<MediaSyncView | null>(
        'ReadMedia',
        action,
        r.room.id,
        seq,
        page ?? null,
        element ?? null,
        position ?? null,
      );
      if (this.inactive() || !this.manifest()) return;
      this.applyMediaSync(next);
    } catch {
      if (action !== 'state') {
        void this.mediaAction('state');
      }
    }
  }
}
