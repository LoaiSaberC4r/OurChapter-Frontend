import {
  Component,
  ElementRef,
  Injectable,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { TranslatePipe } from '@core/i18n/i18n';
import { MediaDomain } from '@domains/media/index';
import { PrivateRequests } from '@core/operations/private-requests';

export interface MediaTimelineCommand {
  action: 'play' | 'pause' | 'seek';
  position: number;
}

export interface RemoteMediaCue {
  sequence: number;
  state: 'playing' | 'paused';
  position: number;
}

@Injectable()
export class Playback {
  private active?: HTMLMediaElement;
  private resume?: HTMLMediaElement;
  private track?: HTMLMediaElement;
  start(node: HTMLMediaElement, soundtrack: boolean) {
    if (soundtrack) {
      this.track = node;
      this.resume = undefined;
    }
    if (this.active !== node) {
      if (this.active === this.track && this.track && !this.track.paused && !soundtrack)
        this.resume = this.track;
      this.active?.pause();
      this.active = node;
    }
  }
  ended(node: HTMLMediaElement) {
    if (node !== this.active) return;
    this.active = undefined;
    const track = this.resume;
    this.resume = undefined;
    if (track?.isConnected && track !== node) void track.play().catch(() => undefined);
  }
  detach(node: HTMLMediaElement) {
    if (this.track === node) {
      this.resume = undefined;
      this.track = undefined;
    }
    if (this.active === node) this.active = undefined;
    node.pause();
    node.removeAttribute('src');
    node.load();
  }
}

@Component({
  selector: 'oc-player',
  imports: [TranslatePipe],
  template: ` @if (io.error()) {
      <p role="alert">{{ 'errors.unavailable' | t }}</p>
    }
    @if (gestureNeeded()) {
      <button class="primary" (click)="resumeGesture()">{{ 'books.mediaSyncGesture' | t }}</button>
    }
    @if (url()) {
      @if (kind() === 'video') {
        <video
          #node
          controls
          playsinline
          [src]="url()"
          [loop]="loop()"
          (play)="onPlay(node)"
          (pause)="onPause(node)"
          (seeked)="onSeek(node)"
          (ended)="ended(node)"
          (error)="fail()"
        ></video>
      } @else if (kind() === 'photo') {
        <img alt="" [src]="url()" />
      } @else {
        <div class="audio-shell">
          <div class="wave-bars" aria-hidden="true">
            @for (bar of bars; track $index) {
              <span [style.block-size.%]="bar"></span>
            }
          </div>
          <audio
            #node
            controls
            [src]="url()"
            [loop]="loop()"
            (play)="onPlay(node)"
            (pause)="onPause(node)"
            (seeked)="onSeek(node)"
            (ended)="ended(node)"
            (error)="fail()"
          ></audio>
        </div>
      }
    } @else {
      <button [disabled]="io.loading()" (click)="load()">
        {{
          (io.loading()
            ? 'common.loading'
            : track()
              ? 'books.track'
              : kind() === 'video'
                ? 'books.video'
                : 'books.listen'
          ) | t
        }}
      </button>
    }`,
  styles: `
    :host {
      display: block;
      max-inline-size: 100%;
    }
    video,
    img,
    audio {
      inline-size: 100%;
      max-block-size: 50dvh;
      display: block;
      object-fit: contain;
    }
    video {
      block-size: 100%;
      border-radius: 10px;
      background: #090617;
    }
    audio {
      min-inline-size: 180px;
    }
    .audio-shell {
      display: grid;
      gap: 10px;
      padding: 12px;
      border-radius: 12px;
      background: var(--bk-panel, #171236);
      border: 1px solid var(--bk-line, rgba(199, 210, 254, 0.22));
    }
    .wave-bars {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      block-size: 36px;
    }
    .wave-bars span {
      inline-size: 4px;
      border-radius: 999px;
      background: linear-gradient(180deg, #fde68a, #7c3aed);
      opacity: 0.9;
    }
  `,
})
export class Player {
  readonly id = input.required<string>();
  readonly kind = input('audio');
  readonly track = input(false);
  readonly loop = input(false);
  readonly volume = input<number | string>(1);
  readonly remoteCue = input<RemoteMediaCue | null>(null);
  readonly timeline = output<MediaTimelineCommand>();
  readonly url = signal('');
  readonly gestureNeeded = signal(false);
  readonly bars = [28, 52, 76, 40, 92, 64, 84, 48, 70, 96, 56, 36, 68, 82, 44, 62, 78, 34];
  readonly node = viewChild<ElementRef<HTMLMediaElement>>('node');
  private media = inject(MediaDomain);
  private playback = inject(Playback, { optional: true }) ?? new Playback();
  private release?: () => void;
  private suppressRemote = false;
  private lastCueSeq = -1;
  readonly io = new PrivateRequests(() => this.clear());
  constructor() {
    effect(() => {
      this.id();
      untracked(() => {
        this.io.cancel('main');
        this.clear();
      });
    });
    effect(() => {
      const cue = this.remoteCue();
      if (!cue || cue.sequence <= this.lastCueSeq) return;
      this.lastCueSeq = cue.sequence;
      untracked(() => this.applyRemote(cue));
    });
  }
  load(afterLoad?: () => void) {
    this.io.read(
      this.kind() === 'photo'
        ? this.media.loadPreview(this.id(), 'preview')
        : this.media.loadPlaybackUrl(this.id()),
      (h) => {
        this.release = () => h.release();
        this.url.set(h.url);
        if (afterLoad) queueMicrotask(afterLoad);
      },
    );
  }
  private applyRemote(cue: RemoteMediaCue) {
    if (this.kind() === 'photo') return;
    if (!this.url()) {
      this.load(() => this.applyRemote(cue));
      return;
    }
    const el = this.node()?.nativeElement;
    if (!el) return;
    this.suppressRemote = true;
    try {
      if (Math.abs(el.currentTime - cue.position) > 0.75) el.currentTime = cue.position;
      if (cue.state === 'playing') {
        el.volume = +this.volume();
        this.playback.start(el, this.track());
        void el
          .play()
          .then(() => this.gestureNeeded.set(false))
          .catch(() => this.gestureNeeded.set(true));
      } else {
        this.gestureNeeded.set(false);
        el.pause();
      }
    } finally {
      setTimeout(() => (this.suppressRemote = false), 120);
    }
  }
  resumeGesture() {
    const el = this.node()?.nativeElement;
    if (!el) return;
    el.volume = +this.volume();
    this.playback.start(el, this.track());
    void el
      .play()
      .then(() => this.gestureNeeded.set(false))
      .catch(() => this.gestureNeeded.set(true));
  }
  onPlay(node: HTMLMediaElement) {
    node.volume = +this.volume();
    this.playback.start(node, this.track());
    if (!this.suppressRemote) this.timeline.emit({ action: 'play', position: node.currentTime });
  }
  onPause(node: HTMLMediaElement) {
    if (!this.suppressRemote) this.timeline.emit({ action: 'pause', position: node.currentTime });
  }
  onSeek(node: HTMLMediaElement) {
    if (!this.suppressRemote) this.timeline.emit({ action: 'seek', position: node.currentTime });
  }
  ended(node: HTMLMediaElement) {
    this.playback.ended(node);
  }
  clear() {
    const node = this.node()?.nativeElement;
    if (node) this.playback.detach(node);
    this.release?.();
    this.release = undefined;
    this.url.set('');
    this.gestureNeeded.set(false);
    this.lastCueSeq = -1;
  }
  fail() {
    this.clear();
    this.io.error.set('errors.unavailable');
  }
}
