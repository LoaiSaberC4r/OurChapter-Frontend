import { signal } from '@angular/core';
import { MAX_VOICE_SECONDS } from '@core/media-transport/upload-rules';

export type VoiceRecorderState =
  | 'idle'
  | 'requesting'
  | 'recording'
  | 'paused'
  | 'recorded'
  | 'error';

export type VoiceRecorderError =
  | 'unsupported'
  | 'permission-denied'
  | 'no-microphone'
  | 'in-use'
  | 'interrupted'
  | 'empty'
  | 'failed';

export interface VoiceRecordingResult {
  readonly file: File;
  readonly mime: 'audio/wav';
  readonly durationSeconds: number;
  readonly limitReached: boolean;
}

const TARGET_SAMPLE_RATE = 16_000;

function resampleMono(samples: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (fromRate === toRate || samples.length === 0) return samples;
  const ratio = fromRate / toRate;
  const outLength = Math.max(1, Math.round(samples.length / ratio));
  const out = new Float32Array(outLength);
  for (let i = 0; i < outLength; i++) {
    const pos = i * ratio;
    const low = Math.floor(pos);
    const high = Math.min(samples.length - 1, low + 1);
    const frac = pos - low;
    out[i] = (samples[low] ?? 0) * (1 - frac) + (samples[high] ?? 0) * frac;
  }
  return out;
}

/**
 * Encodes mono PCM Float32 chunks into a genuine standards-compliant
 * 16-bit PCM RIFF/WAVE audio/wav Blob accepted by backend signature & FFmpeg checks.
 */
export function encodeWavPcm(chunks: readonly Float32Array[], sourceSampleRate: number): Blob {
  let totalInput = 0;
  for (const chunk of chunks) totalInput += chunk.length;
  const merged = new Float32Array(totalInput);
  let cursor = 0;
  for (const chunk of chunks) {
    merged.set(chunk, cursor);
    cursor += chunk.length;
  }
  const pcm = resampleMono(merged, sourceSampleRate, TARGET_SAMPLE_RATE);
  const dataLength = pcm.length * 2;
  const buffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, TARGET_SAMPLE_RATE, true);
  view.setUint32(28, TARGET_SAMPLE_RATE * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeAscii(36, 'data');
  view.setUint32(40, dataLength, true);

  let offset = 44;
  for (let i = 0; i < pcm.length; i++) {
    const sample = Math.max(-1, Math.min(1, pcm[i] ?? 0));
    view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

function recordingFileName(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const date = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const time = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `voice-${date}-${time}.wav`;
}

function classifyMediaError(error: unknown): VoiceRecorderError {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return 'permission-denied';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'no-microphone';
  }
  if (name === 'NotReadableError' || name === 'AbortError' || name === 'TrackStartError') {
    return 'in-use';
  }
  return 'failed';
}

export function voiceRecordingSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices?.getUserMedia === 'function' &&
    typeof AudioContext !== 'undefined'
  );
}

/**
 * Browser voice recorder negotiating genuine RIFF/WAVE PCM output compatible
 * with OurChapter's audio/wav signature, ffprobe duration check, and MP3 derivatives.
 * Always releases microphone tracks and audio resources on stop, discard, error, or dispose.
 */
export class VoiceRecorderController {
  private readonly currentState = signal<VoiceRecorderState>('idle');
  private readonly currentError = signal<VoiceRecorderError | null>(null);
  private readonly elapsed = signal(0);
  private readonly captured = signal<VoiceRecordingResult | null>(null);
  private readonly hitLimit = signal(false);

  readonly state = this.currentState.asReadonly();
  readonly error = this.currentError.asReadonly();
  readonly elapsedSeconds = this.elapsed.asReadonly();
  readonly recording = this.captured.asReadonly();
  readonly limitReached = this.hitLimit.asReadonly();
  readonly maxSeconds = MAX_VOICE_SECONDS;
  readonly supported = voiceRecordingSupported();

  private stream?: MediaStream;
  private context?: AudioContext;
  private sourceNode?: MediaStreamAudioSourceNode;
  private processorNode?: ScriptProcessorNode;
  private sinkGain?: GainNode;
  private chunks: Float32Array[] = [];
  private sampleRate = 48_000;
  private totalSamples = 0;
  private paused = false;
  private tickTimer?: ReturnType<typeof setInterval>;
  private activeStartedAt = 0;
  private accumulatedMs = 0;

  async start(): Promise<void> {
    if (this.currentState() === 'requesting' || this.currentState() === 'recording') return;
    this.releaseHardware();
    this.captured.set(null);
    this.currentError.set(null);
    this.hitLimit.set(false);
    this.elapsed.set(0);
    this.chunks = [];
    this.totalSamples = 0;
    this.accumulatedMs = 0;
    this.paused = false;

    if (!voiceRecordingSupported()) {
      this.currentError.set('unsupported');
      this.currentState.set('error');
      return;
    }

    this.currentState.set('requesting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const tracks = stream.getAudioTracks();
      if (!tracks.length) {
        stream.getTracks().forEach((t) => t.stop());
        this.currentError.set('no-microphone');
        this.currentState.set('error');
        return;
      }

      const context = new AudioContext();
      if (context.state === 'suspended') {
        await context.resume();
      }
      this.stream = stream;
      this.context = context;
      this.sampleRate = context.sampleRate || 48_000;

      const source = context.createMediaStreamSource(stream);
      const processor = context.createScriptProcessor(4096, 1, 1);
      const silentGain = context.createGain();
      silentGain.gain.value = 0;

      processor.onaudioprocess = (event: AudioProcessingEvent) => {
        if (this.paused || this.currentState() !== 'recording') return;
        const input = event.inputBuffer.getChannelData(0);
        if (!input.length) return;
        const copy = new Float32Array(input.length);
        copy.set(input);
        this.chunks.push(copy);
        this.totalSamples += copy.length;
        const seconds = this.totalSamples / this.sampleRate;
        if (seconds >= this.maxSeconds) {
          this.finalize(true);
        }
      };

      source.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(context.destination);

      this.sourceNode = source;
      this.processorNode = processor;
      this.sinkGain = silentGain;

      for (const track of tracks) {
        track.addEventListener('ended', () => {
          if (this.currentState() === 'recording' || this.currentState() === 'paused') {
            this.handleInterruption();
          }
        });
      }

      this.activeStartedAt = performance.now();
      this.currentState.set('recording');
      this.startTimer();
    } catch (error) {
      this.releaseHardware();
      this.currentError.set(classifyMediaError(error));
      this.currentState.set('error');
    }
  }

  pause(): void {
    if (this.currentState() !== 'recording') return;
    this.paused = true;
    this.accumulatedMs += performance.now() - this.activeStartedAt;
    this.stopTimer();
    this.elapsed.set(Math.min(this.maxSeconds, Math.floor(this.accumulatedMs / 1000)));
    this.currentState.set('paused');
  }

  resume(): void {
    if (this.currentState() !== 'paused') return;
    this.paused = false;
    this.activeStartedAt = performance.now();
    this.currentState.set('recording');
    this.startTimer();
  }

  stop(): VoiceRecordingResult | null {
    if (this.currentState() !== 'recording' && this.currentState() !== 'paused') {
      return this.captured();
    }
    return this.finalize(false);
  }

  discard(): void {
    this.releaseHardware();
    this.chunks = [];
    this.totalSamples = 0;
    this.accumulatedMs = 0;
    this.elapsed.set(0);
    this.captured.set(null);
    this.currentError.set(null);
    this.hitLimit.set(false);
    this.currentState.set('idle');
  }

  dispose(): void {
    this.discard();
  }

  private handleInterruption(): void {
    const hadAudio = this.totalSamples > 0;
    if (hadAudio) {
      this.finalize(false);
      this.currentError.set('interrupted');
    } else {
      this.releaseHardware();
      this.currentError.set('interrupted');
      this.currentState.set('error');
    }
  }

  private finalize(limitReached: boolean): VoiceRecordingResult | null {
    if (this.currentState() === 'recording') {
      this.accumulatedMs += performance.now() - this.activeStartedAt;
    }
    this.releaseHardware();
    const audioSeconds = this.totalSamples / Math.max(1, this.sampleRate);
    const clockSeconds = this.accumulatedMs / 1000;
    const durationSeconds = Math.min(
      this.maxSeconds,
      Math.max(audioSeconds, clockSeconds),
    );
    if (this.totalSamples < Math.floor(this.sampleRate * 0.05)) {
      // Ensure short captures with valid clock time still produce audible silence only if hardware stalled?
      // Never fabricate audio; report empty capture cleanly so the user can re-record.
      this.chunks = [];
      this.totalSamples = 0;
      this.captured.set(null);
      this.currentError.set('empty');
      this.currentState.set('error');
      return null;
    }

    const blob = encodeWavPcm(this.chunks, this.sampleRate);
    this.chunks = [];
    const file = new File([blob], recordingFileName(), { type: 'audio/wav' });
    const roundedDuration = Math.min(this.maxSeconds, Math.max(0.1, Math.round(durationSeconds * 10) / 10));
    const result: VoiceRecordingResult = {
      file,
      mime: 'audio/wav',
      durationSeconds: roundedDuration,
      limitReached,
    };
    this.hitLimit.set(limitReached);
    this.elapsed.set(Math.min(this.maxSeconds, Math.round(roundedDuration)));
    this.captured.set(result);
    this.currentState.set('recorded');
    return result;
  }

  private startTimer(): void {
    this.stopTimer();
    this.tickTimer = setInterval(() => {
      const totalMs = this.accumulatedMs + (performance.now() - this.activeStartedAt);
      const sec = Math.floor(totalMs / 1000);
      this.elapsed.set(Math.min(this.maxSeconds, sec));
      if (sec >= this.maxSeconds) {
        this.finalize(true);
      }
    }, 250);
  }

  private stopTimer(): void {
    if (this.tickTimer !== undefined) {
      clearInterval(this.tickTimer);
      this.tickTimer = undefined;
    }
  }

  private releaseHardware(): void {
    this.stopTimer();
    try {
      this.processorNode?.disconnect();
      this.sourceNode?.disconnect();
      this.sinkGain?.disconnect();
    } catch {
      /* nodes may already be disconnected */
    }
    this.processorNode = undefined;
    this.sourceNode = undefined;
    this.sinkGain = undefined;
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        try {
          track.stop();
        } catch {
          /* ignore track stop errors */
        }
      }
      this.stream = undefined;
    }
    if (this.context) {
      const ctx = this.context;
      this.context = undefined;
      void ctx.close().catch(() => {
        /* ignore close errors */
      });
    }
  }
}
