import { inject, Injectable } from '@angular/core';
import { Lifecycle } from '@core/auth/lifecycle';
import { mapApiError } from '@core/http/api-error';
import { firstValueFrom, Subject, takeUntil } from 'rxjs';
import { ProtectedMedia } from './protected-media';

export type StreamMode = 'mse' | 'fallback';

export interface ProgressivePlaybackOptions {
  readonly knownDuration?: number;
  readonly videoChunkBytes?: number;
  readonly audioChunkBytes?: number;
  readonly fallbackMaxBytes?: number;
  readonly onMode?: (mode: StreamMode) => void;
  readonly onReady?: () => void;
  readonly onProgress?: (loaded: number, total: number) => void;
  readonly onFailure: () => void;
}

export interface Mp4SegmentRef {
  readonly startTime: number;
  readonly endTime: number;
  readonly byteStart: number;
  readonly byteEnd: number;
}

export interface Mp4HeaderInfo {
  readonly fragmented: boolean;
  readonly initEnd: number;
  readonly codecMime: string | null;
  readonly segments: readonly Mp4SegmentRef[];
  readonly duration: number | null;
}

type MediaSourceConstructor = typeof MediaSource;

function getMediaSourceCtor(): { ctor: MediaSourceConstructor; managed: boolean } | null {
  const win = typeof window !== 'undefined' ? (window as unknown as Record<string, unknown>) : null;
  const managed = win?.['ManagedMediaSource'];
  if (typeof managed === 'function' && 'isTypeSupported' in managed) {
    return { ctor: managed as MediaSourceConstructor, managed: true };
  }
  if (typeof MediaSource !== 'undefined' && typeof MediaSource.isTypeSupported === 'function') {
    return { ctor: MediaSource, managed: false };
  }
  return null;
}

function readU32(view: DataView, offset: number): number {
  return view.getUint32(offset, false);
}

function readBoxType(bytes: Uint8Array, offset: number): string {
  return String.fromCharCode(
    bytes[offset] ?? 0,
    bytes[offset + 1] ?? 0,
    bytes[offset + 2] ?? 0,
    bytes[offset + 3] ?? 0,
  );
}

function hex2(n: number): string {
  return n.toString(16).padStart(2, '0');
}

function scanMoov(
  bytes: Uint8Array,
  view: DataView,
  start: number,
  end: number,
): { fragmented: boolean; videoCodec: string | null; hasAudio: boolean } {
  let fragmented = false;
  let videoCodec: string | null = null;
  let hasAudio = false;
  const containers = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl']);

  const walk = (pos: number, limit: number) => {
    let cursor = pos;
    while (cursor + 8 <= limit) {
      let size = readU32(view, cursor);
      const type = readBoxType(bytes, cursor + 4);
      let headerLen = 8;
      if (size === 1 && cursor + 16 <= limit) {
        size = Number(view.getBigUint64(cursor + 8, false));
        headerLen = 16;
      } else if (size === 0) {
        size = limit - cursor;
      }
      if (size < headerLen || cursor + size > limit) break;
      const boxEnd = cursor + size;
      const bodyStart = cursor + headerLen;

      if (type === 'mvex') {
        fragmented = true;
      } else if (type === 'stsd' && bodyStart + 8 <= boxEnd) {
        // FullBox: 4 bytes version/flags + 4 bytes entry_count
        walk(bodyStart + 8, boxEnd);
      } else if (type === 'avc1' || type === 'avc3') {
        // VisualSampleEntry has 78 bytes of fixed header before child boxes (avcC)
        if (!videoCodec) videoCodec = 'avc1.4d401f';
        if (bodyStart + 78 < boxEnd) walk(bodyStart + 78, boxEnd);
      } else if (type === 'avcC' && bodyStart + 4 <= boxEnd) {
        const profile = bytes[bodyStart + 1] ?? 0x4d;
        const compat = bytes[bodyStart + 2] ?? 0x40;
        const level = bytes[bodyStart + 3] ?? 0x1f;
        videoCodec = `avc1.${hex2(profile)}${hex2(compat)}${hex2(level)}`;
      } else if (type === 'mp4a') {
        hasAudio = true;
      } else if (containers.has(type)) {
        walk(bodyStart, boxEnd);
      }
      cursor = boxEnd;
    }
  };

  walk(start, end);
  return { fragmented, videoCodec, hasAudio };
}

function parseSidx(
  view: DataView,
  boxStart: number,
  boxEnd: number,
): { segments: Mp4SegmentRef[]; duration: number } | null {
  if (boxStart + 24 > boxEnd) return null;
  const version = view.getUint8(boxStart + 8);
  const timescale = readU32(view, boxStart + 16);
  if (!timescale) return null;
  let cursor = boxStart + 20;
  let earliest: number;
  let firstOffset: number;
  if (version === 0) {
    if (cursor + 8 > boxEnd) return null;
    earliest = readU32(view, cursor);
    firstOffset = readU32(view, cursor + 4);
    cursor += 8;
  } else {
    if (cursor + 16 > boxEnd) return null;
    earliest = Number(view.getBigUint64(cursor, false));
    firstOffset = Number(view.getBigUint64(cursor + 8, false));
    cursor += 16;
  }
  if (cursor + 4 > boxEnd) return null;
  const refCount = view.getUint16(cursor + 2, false);
  cursor += 4;
  if (refCount === 0 || cursor + refCount * 12 > boxEnd) return null;

  const segments: Mp4SegmentRef[] = [];
  let byteCursor = boxEnd + firstOffset;
  let timeTicks = earliest;
  let totalTicks = 0;
  for (let i = 0; i < refCount; i++) {
    const firstWord = readU32(view, cursor);
    const refType = (firstWord >>> 31) & 1;
    const referencedSize = firstWord & 0x7fffffff;
    const subsegDuration = readU32(view, cursor + 4);
    cursor += 12;
    if (refType !== 0 || referencedSize === 0) return null;
    const startTime = (timeTicks - earliest) / timescale;
    timeTicks += subsegDuration;
    totalTicks += subsegDuration;
    const endTime = (timeTicks - earliest) / timescale;
    segments.push({
      startTime,
      endTime,
      byteStart: byteCursor,
      byteEnd: byteCursor + referencedSize - 1,
    });
    byteCursor += referencedSize;
  }
  return { segments, duration: totalTicks / timescale };
}

/**
 * Inspects the leading ISO-BMFF boxes of a video/mp4 playback derivative to
 * verify fragmented MP4 (mvex), determine exact H.264/AAC codec parameters,
 * and parse global_sidx fragment tables for instant authenticated seeking.
 */
export function inspectMp4Header(buffer: ArrayBuffer): Mp4HeaderInfo {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  let cursor = 0;
  let fragmented = false;
  let videoCodec: string | null = null;
  let hasAudio = false;
  let initEnd = 0;
  let segments: Mp4SegmentRef[] = [];
  let duration: number | null = null;

  while (cursor + 8 <= bytes.length) {
    let size = readU32(view, cursor);
    const type = readBoxType(bytes, cursor + 4);
    let headerLen = 8;
    if (size === 1 && cursor + 16 <= bytes.length) {
      size = Number(view.getBigUint64(cursor + 8, false));
      headerLen = 16;
    } else if (size === 0) {
      size = bytes.length - cursor;
    }
    if (size < headerLen || cursor + size > bytes.length) break;
    const boxEnd = cursor + size;

    if (type === 'moov') {
      const info = scanMoov(bytes, view, cursor + headerLen, boxEnd);
      fragmented = info.fragmented;
      videoCodec = info.videoCodec;
      hasAudio = info.hasAudio;
      initEnd = boxEnd;
    } else if (type === 'sidx' && !segments.length) {
      const parsed = parseSidx(view, cursor, boxEnd);
      if (parsed) {
        segments = parsed.segments;
        duration = parsed.duration;
      }
      initEnd = Math.max(initEnd, boxEnd);
    } else if (type === 'sidx') {
      initEnd = Math.max(initEnd, boxEnd);
    } else if (type === 'moof' || type === 'mdat') {
      break;
    }
    cursor = boxEnd;
  }

  let codecMime: string | null = null;
  if (videoCodec) {
    codecMime = hasAudio
      ? `video/mp4; codecs="${videoCodec}, mp4a.40.2"`
      : `video/mp4; codecs="${videoCodec}"`;
  }
  return { fragmented, initEnd, codecMime, segments, duration };
}

function isTimeBuffered(ranges: TimeRanges, time: number): boolean {
  for (let i = 0; i < ranges.length; i++) {
    if (time >= ranges.start(i) - 0.1 && time <= ranges.end(i) + 0.1) return true;
  }
  return false;
}

function bufferedAheadOf(ranges: TimeRanges, time: number): number {
  for (let i = 0; i < ranges.length; i++) {
    const start = ranges.start(i);
    const end = ranges.end(i);
    if (time >= start - 0.25 && time <= end + 0.25) {
      return Math.max(0, end - time);
    }
  }
  return 0;
}

@Injectable({ providedIn: 'root' })
export class RangePlayer {
  private readonly media = inject(ProtectedMedia);
  private readonly lifecycle = inject(Lifecycle);

  supported(): boolean {
    const mse = getMediaSourceCtor();
    return !!mse && mse.ctor.isTypeSupported('audio/mpeg');
  }

  supportsVideoMse(codecMime = 'video/mp4; codecs="avc1.4d401f, mp4a.40.2"'): boolean {
    const mse = getMediaSourceCtor();
    return !!mse && mse.ctor.isTypeSupported(codecMime);
  }

  /**
   * Preserved MP3 audio range proof entry point used by /dev/transport.
   */
  play(
    element: HTMLAudioElement,
    id: string,
    onFailure: () => void,
    partSize = 64 * 1024,
  ): () => void {
    if (!this.supported()) throw new Error('MediaSource MP3 not supported');
    const release = this.attachProgressive(element, id, {
      audioChunkBytes: partSize,
      onReady: () => {
        void element.play().catch(onFailure);
      },
      onFailure,
    });
    element.addEventListener('ended', release, { once: true });
    return release;
  }

  /**
   * Attaches authenticated progressive streaming to a <video> or <audio> element.
   * Starts playback after the first bounded Range chunk via MediaSource (or Safari
   * ManagedMediaSource) for fragmented MP4 videos and MP3 audio, supports exact
   * seeking via sidx tables without downloading skipped middle bytes, prunes old
   * buffer behind playhead to cap RAM, refreshes expired access tokens transparently
   * through ProtectedMedia, and falls back cleanly for non-fragmented/legacy browsers.
   */
  attachProgressive(
    element: HTMLMediaElement,
    id: string,
    options: ProgressivePlaybackOptions,
  ): () => void {
    const abort = new AbortController();
    const listenerOpts = { signal: abort.signal };
    const stopRequests = new Subject<void>();
    const isVideo = element.tagName.toLowerCase() === 'video';
    const chunkSize = isVideo
      ? Math.min(2_097_152, Math.max(16_384, options.videoChunkBytes ?? 524_288))
      : Math.min(524_288, Math.max(4_096, options.audioChunkBytes ?? 131_072));
    const fallbackMaxBytes = options.fallbackMaxBytes ?? 150_000_000;

    let activeUrl: { release(): void } | undefined;
    let readySignalled = false;
    let released = false;

    const release = () => {
      if (released) return;
      released = true;
      abort.abort();
      stopRequests.next();
      stopRequests.complete();
      element.pause();
      element.removeAttribute('src');
      element.load();
      activeUrl?.release();
      activeUrl = undefined;
      unregister();
    };
    const unregister = this.lifecycle.register(release);

    const fail = () => {
      if (released) return;
      release();
      options.onFailure();
    };

    const signalReady = () => {
      if (!readySignalled && !released) {
        readySignalled = true;
        options.onReady?.();
      }
    };

    const fetchRange = (start: number, end: number) =>
      firstValueFrom(this.media.read(id, 'playback', { start, end }).pipe(takeUntil(stopRequests)));

    void (async () => {
      try {
        const firstPart = await fetchRange(0, chunkSize - 1);
        if (released) return;
        options.onProgress?.(firstPart.end + 1, firstPart.total);

        const firstBytes = await firstPart.blob.arrayBuffer();
        if (released) return;

        const mse = getMediaSourceCtor();
        let mseMime: string | null = null;
        let mp4Info: Mp4HeaderInfo | null = null;

        if (firstPart.mime === 'video/mp4') {
          mp4Info = inspectMp4Header(firstBytes);
          if (
            mp4Info.fragmented &&
            mp4Info.codecMime &&
            mse?.ctor.isTypeSupported(mp4Info.codecMime)
          ) {
            mseMime = mp4Info.codecMime;
          }
        } else if (firstPart.mime === 'audio/mpeg' && mse?.ctor.isTypeSupported('audio/mpeg')) {
          mseMime = 'audio/mpeg';
        }

        if (mse && mseMime) {
          options.onMode?.('mse');
          const mseStarted = await this.streamViaMse(
            element,
            mse,
            mseMime,
            firstBytes,
            firstPart.end + 1,
            firstPart.total,
            firstPart.mime,
            chunkSize,
            mp4Info,
            options,
            abort.signal,
            listenerOpts,
            fetchRange,
            (handle) => {
              activeUrl = handle;
            },
            signalReady,
            fail,
          );
          if (mseStarted || released) return;
          // Initial MSE append was rejected before playback started; release MSE handle and use protected fallback.
          activeUrl?.release();
          activeUrl = undefined;
          element.removeAttribute('src');
          element.load();
        }

        // Compatible protected fallback for non-fragmented MP4 or browsers without MSE.
        options.onMode?.('fallback');
        if (firstPart.total > fallbackMaxBytes) {
          fail();
          return;
        }
        const chunks: Blob[] = [firstPart.blob];
        let offset = firstPart.end + 1;
        const total = firstPart.total;
        while (!released && offset < total) {
          const nextPart = await fetchRange(offset, offset + 1_048_575);
          if (released) return;
          if (nextPart.total !== total || nextPart.mime !== firstPart.mime) {
            fail();
            return;
          }
          chunks.push(nextPart.blob);
          offset = nextPart.end + 1;
          options.onProgress?.(offset, total);
        }
        if (released) return;
        const combined = new Blob(chunks, { type: firstPart.mime });
        const ref = this.media.objectUrl(combined);
        activeUrl = ref;
        element.addEventListener('error', fail, listenerOpts);
        element.src = ref.url;
        signalReady();
      } catch {
        fail();
      }
    })();

    return release;
  }

  private async streamViaMse(
    element: HTMLMediaElement,
    mse: { ctor: MediaSourceConstructor; managed: boolean },
    codecMime: string,
    initialBytes: ArrayBuffer,
    initialNextOffset: number,
    totalBytes: number,
    expectedMime: string,
    chunkSize: number,
    mp4Info: Mp4HeaderInfo | null,
    options: ProgressivePlaybackOptions,
    signal: AbortSignal,
    listenerOpts: AddEventListenerOptions,
    fetchRange: (start: number, end: number) => ReturnType<RangePlayer['readRange']>,
    registerHandle: (handle: { release(): void }) => void,
    signalReady: () => void,
    fail: () => void,
  ): Promise<boolean> {
    if (mse.managed) {
      (element as HTMLMediaElement & { disableRemotePlayback?: boolean }).disableRemotePlayback =
        true;
    }
    const source = new mse.ctor();
    const ref = this.media.objectUrl(source);
    registerHandle(ref);

    const segments = mp4Info?.segments ?? [];
    const dataEnd = segments.length
      ? (segments[segments.length - 1]?.byteEnd ?? totalBytes - 1) + 1
      : totalBytes;

    let offset = initialNextOffset;
    let fetching = false;
    let retryCount = 0;
    let pendingSeekOffset: number | null = null;
    let buffer: SourceBuffer | null = null;
    let endSignalled = false;
    let firstAppendDone = false;
    let resolveStartup!: (ok: boolean) => void;
    const startupPromise = new Promise<boolean>((resolve) => {
      resolveStartup = resolve;
    });

    const settleStartup = (ok: boolean) => {
      if (!firstAppendDone) {
        firstAppendDone = true;
        resolveStartup(ok);
      }
    };
    signal.addEventListener('abort', () => settleStartup(false), { once: true });

    const onRuntimeError = () => {
      if (!firstAppendDone) {
        settleStartup(false);
        return;
      }
      fail();
    };

    const closeStreamIfDone = () => {
      if (
        !signal.aborted &&
        !endSignalled &&
        source.readyState === 'open' &&
        buffer &&
        !buffer.updating
      ) {
        endSignalled = true;
        try {
          source.endOfStream();
        } catch {
          /* ignore if already ended */
        }
      }
    };

    const pump = async () => {
      if (signal.aborted || !buffer || buffer.updating || fetching || source.readyState !== 'open')
        return;

      if (pendingSeekOffset !== null) {
        offset = pendingSeekOffset;
        pendingSeekOffset = null;
        endSignalled = false;
        try {
          buffer.abort();
        } catch {
          /* ignore abort when idle */
        }
      }

      if (offset >= dataEnd || offset >= totalBytes) {
        closeStreamIfDone();
        return;
      }

      const current = Number.isFinite(element.currentTime) ? element.currentTime : 0;
      const buffered = buffer.buffered;
      if (buffered.length > 0) {
        // Evict already-played media behind the playhead to keep browser RAM bounded.
        const oldest = buffered.start(0);
        if (oldest < current - 25 && current > 30) {
          try {
            buffer.remove(0, current - 15);
            return;
          } catch {
            /* fall through if remove not permitted */
          }
        }
        // Only buffer ~20 seconds ahead of current playback position.
        const ahead = bufferedAheadOf(buffered, current);
        if (ahead >= 20) return;
      }

      fetching = true;
      const requestEnd = Math.min(totalBytes - 1, offset + chunkSize - 1);
      try {
        const part = await fetchRange(offset, requestEnd);
        if (signal.aborted) return;
        if (part.mime !== expectedMime || part.total !== totalBytes) {
          fail();
          return;
        }
        const bytes = await part.blob.arrayBuffer();
        if (signal.aborted || !buffer || source.readyState !== 'open') return;
        retryCount = 0;
        offset = part.end + 1;
        options.onProgress?.(Math.min(offset, totalBytes), totalBytes);
        if (pendingSeekOffset !== null) {
          // A newer seek superseded this chunk; discard without appending stale bytes.
          fetching = false;
          trigger();
          return;
        }
        buffer.appendBuffer(bytes);
      } catch (error) {
        if (signal.aborted) return;
        const mapped = mapApiError(error);
        if (mapped.kind === 'range') {
          offset = totalBytes;
          closeStreamIfDone();
          return;
        }
        if (
          retryCount < 2 &&
          (mapped.status === 0 || mapped.status === 429 || mapped.status >= 500)
        ) {
          retryCount++;
          fetching = false;
          setTimeout(() => {
            if (!signal.aborted) trigger();
          }, retryCount * 750);
          return;
        }
        fail();
      } finally {
        fetching = false;
      }
    };

    const trigger = () => {
      void pump().catch(fail);
    };

    const handleSeeking = () => {
      if (signal.aborted || !buffer) return;
      const target = element.currentTime;
      if (!Number.isFinite(target) || target < 0) return;
      if (isTimeBuffered(buffer.buffered, target)) {
        trigger();
        return;
      }
      if (segments.length > 0) {
        // Jump directly to the exact sidx keyframe segment covering the seek target.
        const seg =
          segments.find((s) => target >= s.startTime && target < s.endTime) ??
          segments[segments.length - 1];
        if (seg) {
          pendingSeekOffset = seg.byteStart;
          trigger();
        }
      } else {
        // Audio or non-indexed fMP4: continue pumping forward until target is buffered.
        trigger();
      }
    };

    source.addEventListener(
      'sourceopen',
      () => {
        if (signal.aborted) return;
        try {
          const targetDuration = mp4Info?.duration ?? options.knownDuration;
          let durationApplied = false;
          const applyDuration = () => {
            if (
              durationApplied ||
              !targetDuration ||
              !Number.isFinite(targetDuration) ||
              targetDuration <= 0 ||
              source.readyState !== 'open' ||
              buffer?.updating
            )
              return;
            if (!Number.isFinite(source.duration) || source.duration <= 0) {
              try {
                source.duration = targetDuration;
                durationApplied = true;
              } catch {
                /* ignore if browser refuses duration update */
              }
            } else {
              durationApplied = true;
            }
          };
          buffer = source.addSourceBuffer(codecMime);
          buffer.addEventListener(
            'updateend',
            () => {
              if (!signal.aborted) {
                settleStartup(true);
                applyDuration();
                signalReady();
                trigger();
              }
            },
            listenerOpts,
          );
          buffer.addEventListener('error', onRuntimeError, listenerOpts);
          element.addEventListener('timeupdate', trigger, listenerOpts);
          element.addEventListener('waiting', trigger, listenerOpts);
          element.addEventListener('seeking', handleSeeking, listenerOpts);
          buffer.appendBuffer(initialBytes);
        } catch {
          onRuntimeError();
        }
      },
      { ...listenerOpts, once: true },
    );

    element.addEventListener('error', onRuntimeError, listenerOpts);
    element.src = ref.url;
    return startupPromise;
  }

  private readRange(id: string, start: number, end: number) {
    return firstValueFrom(this.media.read(id, 'playback', { start, end }));
  }
}
