import { inject, Injectable } from '@angular/core';
import { Lifecycle } from '@core/auth/lifecycle';
import { firstValueFrom, Subject, takeUntil } from 'rxjs';
import { ProtectedMedia } from './protected-media';

// Proof for the server's MP3 derivative. Ordinary MP4 is not necessarily fragmented for MediaSource.
@Injectable({ providedIn: 'root' })
export class RangePlayer {
  private readonly media = inject(ProtectedMedia);
  private readonly lifecycle = inject(Lifecycle);

  supported(): boolean {
    return typeof MediaSource !== 'undefined' && MediaSource.isTypeSupported('audio/mpeg');
  }

  play(
    element: HTMLAudioElement,
    id: string,
    onFailure: () => void,
    partSize = 64 * 1024,
  ): () => void {
    if (!this.supported()) throw new Error('MediaSource MP3 not supported');
    const source = new MediaSource();
    const ref = this.media.objectUrl(source);
    const abort = new AbortController();
    const options = { signal: abort.signal };
    const stopRequests = new Subject<void>();
    const release = () => {
      if (abort.signal.aborted) return;
      abort.abort();
      stopRequests.next();
      element.pause();
      element.removeAttribute('src');
      element.load();
      ref.release();
      unregister();
    };
    const unregister = this.lifecycle.register(release);
    const fail = () => {
      if (!abort.signal.aborted) {
        release();
        onFailure();
      }
    };
    const start = () => {
      try {
        const buffer = source.addSourceBuffer('audio/mpeg');
        let offset = 0;
        let total: number | undefined;
        let fetching = false;
        const pump = async () => {
          if (abort.signal.aborted || buffer.updating || fetching || source.readyState !== 'open')
            return;
          if (total !== undefined && offset === total) {
            source.endOfStream();
            return;
          }
          const current = element.currentTime;
          if (buffer.buffered.length) {
            if (buffer.buffered.start(0) < current - 30) {
              buffer.remove(0, current - 15);
              return;
            }
            if (buffer.buffered.end(buffer.buffered.length - 1) > current + 20) return;
          }
          fetching = true;
          try {
            const part = await firstValueFrom(
              this.media
                .read(id, 'playback', { start: offset, end: offset + partSize - 1 })
                .pipe(takeUntil(stopRequests)),
            );
            if (part.mime !== 'audio/mpeg' || (total !== undefined && total !== part.total)) {
              fail();
              return;
            }
            const bytes = await part.blob.arrayBuffer();
            if (abort.signal.aborted) return;
            total = part.total;
            offset = part.end + 1;
            buffer.appendBuffer(bytes);
          } catch {
            fail();
          } finally {
            fetching = false;
          }
        };
        const trigger = () => {
          void pump().catch(fail);
        };
        buffer.addEventListener('updateend', trigger, options);
        buffer.addEventListener('error', fail, options);
        element.addEventListener('timeupdate', trigger, options);
        trigger();
      } catch {
        fail();
      }
    };
    source.addEventListener('sourceopen', start, { ...options, once: true });
    element.addEventListener('error', fail, options);
    element.addEventListener('ended', release, options);
    element.src = ref.url;
    void element.play().catch(fail);
    return release;
  }
}
