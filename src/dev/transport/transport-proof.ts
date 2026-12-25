import { ChangeDetectionStrategy, Component, inject, signal, type OnDestroy } from '@angular/core';
import { Lifecycle } from '@core/auth/lifecycle';
import { SessionCoordinator } from '@core/auth/session';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { ProtectedMedia, type PrivateUrl } from '@core/media-transport/protected-media';
import { RangePlayer } from '@core/media-transport/range-player';
import { Uploads, type UploadTask } from '@core/media-transport/uploads';
import { mapApiError } from '@core/http/api-error';

@Component({
  selector: 'oc-transport-proof',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe],
  template: `
    <main>
      <button type="button" (click)="i18n.toggle()">{{ 'transport.language' | t }}</button>
      <h1>{{ 'transport.title' | t }}</h1>
      <p>{{ 'transport.private' | t }}</p>
      @if (session.state() === 'authenticated' || session.state() === 'refreshing') {
        <section>
          <h2>{{ 'transport.upload' | t }}</h2>
          <label
            >{{ 'transport.file' | t
            }}<input type="file" (change)="select($event)" data-testid="file"
          /></label>
          @if (task(); as upload) {
            <progress
              [value]="upload.received()"
              [max]="upload.size"
              [attr.aria-label]="'transport.progress' | t"
            ></progress>
            <p role="status" data-testid="state">{{ message(upload.state()) }}</p>
            @if (upload.state() === 'uploading') {
              <button type="button" data-testid="pause" (click)="upload.pause()">
                {{ 'transport.pause' | t }}
              </button>
            }
            @if (upload.state() === 'paused' && !upload.busy()) {
              <button type="button" data-testid="resume" (click)="upload.resume()">
                {{ 'transport.resume' | t }}
              </button>
            }
            @if (upload.canCancel) {
              <button type="button" data-testid="cancel" (click)="upload.cancel()">
                {{ 'transport.cancel' | t }}
              </button>
            }
            @if (upload.canRetryProcessing) {
              <button type="button" data-testid="retry" (click)="upload.retryProcessing()">
                {{ 'transport.retry' | t }}
              </button>
            }
            @if (upload.state() === 'processing' && !upload.busy()) {
              <button type="button" (click)="upload.check()">{{ 'transport.refresh' | t }}</button>
            }
            @if (upload.assetId; as id) {
              <button type="button" data-testid="asset" (click)="preview(id)">
                {{ 'transport.open' | t }}
              </button>
            }
          }
        </section>
        <section>
          <h2>{{ 'transport.authorized' | t }}</h2>
          <label
            >{{ 'transport.id' | t
            }}<input #input type="text" dir="ltr" autocomplete="off" data-testid="id"
          /></label>
          <button type="button" data-testid="preview" (click)="preview(input.value)">
            {{ 'transport.open' | t }}
          </button>
          <button type="button" data-testid="range" (click)="readRange(input.value)">
            {{ 'transport.range' | t }}
          </button>
          @if (player.supported()) {
            <button type="button" data-testid="play" (click)="play(audio, input.value)">
              {{ 'transport.play' | t }}
            </button>
          } @else {
            <p>{{ 'transport.unsupported' | t }}</p>
          }
          <audio #audio controls [attr.aria-label]="'transport.player' | t"></audio>
          @if (image(); as url) {
            <img [src]="url" [alt]="'transport.alt' | t" />
          }
          <p data-testid="read" role="status">{{ message(readState()) }}</p>
        </section>
      } @else {
        <p role="status">{{ 'transport.signIn' | t }}</p>
      }
    </main>
  `,
  styles: [
    `
      main {
        max-inline-size: 50rem;
        margin: auto;
        padding: 1.5rem;
      }
      section {
        background: var(--surface, #fff);
        border: 1px solid var(--border, #e6ded4);
        padding: 1.25rem;
        border-radius: 1rem;
        margin-block: 1rem;
      }
      input,
      button,
      audio,
      progress,
      img {
        display: block;
        max-inline-size: 100%;
        margin-block: 0.6rem;
      }
      input,
      button {
        min-block-size: 44px;
        padding-inline: 0.75rem;
        border-radius: 0.5rem;
        border: 1px solid currentColor;
      }
      button {
        background: #725448;
        color: white;
        cursor: pointer;
      }
      audio,
      progress {
        inline-size: 100%;
      }
      img {
        max-block-size: 15rem;
      }
    `,
  ],
})
export class TransportProof implements OnDestroy {
  readonly session = inject(SessionCoordinator);
  readonly i18n = inject(I18n);
  readonly player = inject(RangePlayer);
  readonly task = signal<UploadTask | undefined>(undefined);
  readonly image = signal<string | undefined>(undefined);
  readonly readState = signal<
    'idle' | 'loading' | 'failed' | 'denied' | 'ready' | 'rangeReady' | 'playing'
  >('idle');
  private readonly uploads = inject(Uploads);
  private readonly media = inject(ProtectedMedia);
  private readonly lifecycle = inject(Lifecycle);
  private stop?: () => void;
  private url?: PrivateUrl;
  private cancel?: () => void;
  private detach?: () => void;

  message(key: string) {
    return this.i18n.t(`transport.${key}`);
  }

  select(event: Event) {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    const file = input.files?.[0];
    if (!file) return;
    this.task()?.dispose();
    this.task.set(this.uploads.select([{ file, scope: 'personal' }])[0]);
    input.value = '';
  }
  private clear() {
    this.stop?.();
    this.cancel?.();
    this.url?.release();
    this.image.set(undefined);
    this.detach?.();
  }
  private begin() {
    this.clear();
    this.readState.set('loading');
    this.detach = this.lifecycle.register(() => {
      this.clear();
      this.readState.set('denied');
    });
  }
  preview(id: string) {
    this.begin();
    const sub = this.media.read(id, 'preview').subscribe({
      next: (part) => {
        if (part.mime !== 'image/jpeg') {
          this.readState.set('failed');
          return;
        }
        this.url = this.media.objectUrl(part.blob);
        this.image.set(this.url.url);
        this.readState.set('ready');
      },
      error: (e: unknown) =>
        this.readState.set(mapApiError(e).kind === 'unavailable' ? 'denied' : 'failed'),
    });
    this.cancel = () => sub.unsubscribe();
  }
  readRange(id: string) {
    this.begin();
    const sub = this.media.read(id, 'original', { start: 0, end: 63 }).subscribe({
      next: () => this.readState.set('rangeReady'),
      error: (e: unknown) =>
        this.readState.set(mapApiError(e).kind === 'unavailable' ? 'denied' : 'failed'),
    });
    this.cancel = () => sub.unsubscribe();
  }
  play(element: HTMLAudioElement, id: string) {
    this.begin();
    this.stop = this.player.play(element, id, () => this.readState.set('failed'), 4096);
    this.readState.set('playing');
  }
  ngOnDestroy() {
    this.task()?.dispose();
    this.clear();
  }
}
