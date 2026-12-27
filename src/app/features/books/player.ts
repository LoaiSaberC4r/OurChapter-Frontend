import {
  Component,
  ElementRef,
  Injectable,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { TranslatePipe } from '@core/i18n/i18n';

import { MediaDomain } from '@domains/media/index';
import { PrivateRequests } from '@core/operations/private-requests';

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
    @if (url()) {
      @if (kind() === 'video') {
        <video
          #node
          controls
          playsinline
          [src]="url()"
          [loop]="loop()"
          (play)="play(node)"
          (ended)="ended(node)"
          (error)="fail()"
        ></video>
      } @else if (kind() === 'photo') {
        <img alt="" [src]="url()" />
      } @else {
        <audio
          #node
          controls
          [src]="url()"
          [loop]="loop()"
          (play)="play(node)"
          (ended)="ended(node)"
          (error)="fail()"
        ></audio>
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
    }
    audio {
      min-inline-size: 180px;
    }
  `,
})
export class Player {
  readonly id = input.required<string>();
  readonly kind = input('audio');
  readonly track = input(false);
  readonly loop = input(false);
  readonly volume = input<number | string>(1);
  readonly url = signal('');
  readonly node = viewChild<ElementRef<HTMLMediaElement>>('node');
  private media = inject(MediaDomain);
  private playback = inject(Playback, { optional: true }) ?? new Playback();
  private release?: () => void;
  readonly io = new PrivateRequests(() => this.clear());
  constructor() {
    effect(() => {
      this.id();
      untracked(() => {
        this.io.cancel('main');
        this.clear();
      });
    });
  }
  load() {
    this.io.read(
      this.kind() === 'photo'
        ? this.media.loadPreview(this.id(), 'preview')
        : this.media.loadPlaybackUrl(this.id()),
      (h) => {
        this.release = () => h.release();
        this.url.set(h.url);
      },
    );
  }
  play(node: HTMLMediaElement) {
    node.volume = +this.volume();
    this.playback.start(node, this.track());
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
  }
  fail() {
    this.clear();
    this.io.error.set('errors.unavailable');
  }
}
