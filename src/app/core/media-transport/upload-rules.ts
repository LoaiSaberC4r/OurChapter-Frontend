import type { components } from '@generated/api';

export type Scope = 'personal' | 'staged' | 'shared' | 'capsule';
export type MediaKind = 'photo' | 'video' | 'audio' | 'attachment';
export interface Selection {
  file: Blob;
  scope: Scope;
  voiceSeconds?: number;
  filename?: string;
}
export const CHUNK_BYTES = 4_194_304;
export const MAX_BATCH = 20;
export const MAX_VOICE_SECONDS = 1800;
export const FILE_LIMITS: Readonly<Record<MediaKind, number>> = {
  photo: 25_000_000,
  video: 500_000_000,
  audio: 100_000_000,
  attachment: 50_000_000,
};
export const TYPES: Readonly<Record<MediaKind, readonly string[]>> = {
  photo: ['image/jpeg', 'image/png', 'image/webp', 'image/heic'],
  video: ['video/mp4', 'video/quicktime', 'video/webm'],
  audio: ['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4', 'audio/aac'],
  attachment: [
    'text/plain',
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ],
};
export const ALL_ACCEPT = Object.values(TYPES).flat().join(',');

export function mediaKindForMime(mime: string): MediaKind | null {
  const normalized = mime.split(';')[0]?.trim().toLowerCase() ?? '';
  return (Object.keys(TYPES) as MediaKind[]).find((k) => TYPES[k].includes(normalized)) ?? null;
}

export function validateSelectionFile(
  file: Blob,
  voiceSeconds?: number,
): 'media.unsupported' | 'media.limit' | 'media.duration' | null {
  const kind = mediaKindForMime(file.type);
  if (!kind) return 'media.unsupported';
  if (!Number.isSafeInteger(file.size) || file.size < 1 || file.size > FILE_LIMITS[kind])
    return 'media.limit';
  const voice = voiceSeconds !== undefined;
  if (
    voice &&
    (kind !== 'audio' ||
      !Number.isFinite(voiceSeconds) ||
      voiceSeconds <= 0 ||
      voiceSeconds > MAX_VOICE_SECONDS)
  )
    return 'media.duration';
  return null;
}

function startsWithAscii(bytes: Uint8Array, offset: number, ascii: string): boolean {
  if (bytes.length < offset + ascii.length) return false;
  for (let i = 0; i < ascii.length; i++) {
    if (bytes[offset + i] !== ascii.charCodeAt(i)) return false;
  }
  return true;
}

function containsAscii(bytes: Uint8Array, ascii: string): boolean {
  if (bytes.length < ascii.length) return false;
  for (let i = 0; i <= bytes.length - ascii.length; i++) {
    if (startsWithAscii(bytes, i, ascii)) return true;
  }
  return false;
}

// Client-side magic-byte check mirroring Processor.Signature so renamed/corrupt files are caught early.
export async function verifyFileSignature(file: Blob): Promise<boolean> {
  const mime = file.type.split(';')[0]?.trim().toLowerCase() ?? '';
  if (!mediaKindForMime(mime) || file.size < 1) return false;
  const headerLen = Math.min(64, file.size);
  const b = new Uint8Array(await file.slice(0, headerLen).arrayBuffer());
  if (mime === 'text/plain') return b.length > 0 && !b.includes(0);
  if (b.length < 16) return false;
  switch (mime) {
    case 'image/jpeg':
      return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    case 'image/png':
      return (
        b[0] === 0x89 &&
        b[1] === 0x50 &&
        b[2] === 0x4e &&
        b[3] === 0x47 &&
        b[4] === 0x0d &&
        b[5] === 0x0a &&
        b[6] === 0x1a &&
        b[7] === 0x0a
      );
    case 'image/webp':
      return startsWithAscii(b, 0, 'RIFF') && startsWithAscii(b, 8, 'WEBP');
    case 'image/heic':
      return startsWithAscii(b, 4, 'ftypheic') || startsWithAscii(b, 4, 'ftypmif1');
    case 'video/mp4':
      return (
        startsWithAscii(b, 4, 'ftyp') &&
        (startsWithAscii(b, 8, 'iso') ||
          startsWithAscii(b, 8, 'mp4') ||
          startsWithAscii(b, 8, 'avc1'))
      );
    case 'video/quicktime':
      return startsWithAscii(b, 4, 'ftypqt  ');
    case 'video/webm':
      return (
        b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3 && containsAscii(b, 'webm')
      );
    case 'audio/mp4':
      return (
        startsWithAscii(b, 4, 'ftyp') &&
        (startsWithAscii(b, 8, 'M4A ') ||
          startsWithAscii(b, 8, 'iso') ||
          startsWithAscii(b, 8, 'mp4'))
      );
    case 'audio/aac':
      return b[0] === 0xff && ((b[1] ?? 0) & 0xf6) === 0xf0;
    case 'audio/mpeg':
      return startsWithAscii(b, 0, 'ID3') || (b[0] === 0xff && ((b[1] ?? 0) & 0xe0) === 0xe0);
    case 'audio/wav':
      return startsWithAscii(b, 0, 'RIFF') && startsWithAscii(b, 8, 'WAVE');
    case 'audio/ogg':
      return startsWithAscii(b, 0, 'OggS');
    case 'application/pdf':
      return startsWithAscii(b, 0, '%PDF-');
    case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
      return b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;
    default:
      return false;
  }
}

export function descriptors(selections: readonly Selection[]): components['schemas']['Upload'][] {
  if (!selections.length || selections.length > MAX_BATCH) throw new RangeError('upload.batch');
  return selections.map(({ file, scope, voiceSeconds, filename }) => {
    const kind = mediaKindForMime(file.type);
    if (!kind || !['personal', 'staged', 'shared', 'capsule'].includes(scope))
      throw new TypeError('media.unsupported');
    if (!Number.isSafeInteger(file.size) || file.size < 1 || file.size > FILE_LIMITS[kind])
      throw new RangeError('media.limit');
    const voice = voiceSeconds !== undefined;
    if (
      voice &&
      (kind !== 'audio' ||
        !Number.isFinite(voiceSeconds) ||
        voiceSeconds <= 0 ||
        voiceSeconds > MAX_VOICE_SECONDS)
    )
      throw new RangeError('media.duration');
    const cleanName = filename?.trim().slice(0, 255);
    return cleanName
      ? { scope, mime: file.type, size: file.size, voice, filename: cleanName }
      : { scope, mime: file.type, size: file.size, voice };
  });
}

export interface Checkpoint {
  readonly id: string;
  readonly scope: Scope;
  readonly size: number;
  readonly mime: string;
  readonly chunkBytes: number;
  readonly fingerprint: string;
}

let fallbackSha256: Promise<(data: Uint8Array) => Uint8Array> | undefined;

async function sha256Bytes(data: ArrayBuffer | Uint8Array): Promise<Uint8Array> {
  const subtle = globalThis.crypto?.subtle;
  if (typeof subtle?.digest === 'function') {
    const buffer =
      data instanceof ArrayBuffer
        ? data
        : data.buffer instanceof ArrayBuffer &&
            data.byteOffset === 0 &&
            data.byteLength === data.buffer.byteLength
          ? data.buffer
          : data.slice().buffer;
    return new Uint8Array(await subtle.digest('SHA-256', buffer));
  }
  fallbackSha256 ??= import('@noble/hashes/sha2.js').then((mod) => mod.sha256);
  const hash = await fallbackSha256;
  return hash(data instanceof Uint8Array ? data : new Uint8Array(data));
}

// Bounded full-file identity without retaining the private file or digests in browser storage.
export async function fingerprint(file: Blob): Promise<string> {
  const hashes: Uint8Array[] = [];
  for (let offset = 0; offset < file.size; offset += CHUNK_BYTES) {
    const block = await file.slice(offset, offset + CHUNK_BYTES).arrayBuffer();
    hashes.push(await sha256Bytes(block));
  }
  const joined = new Uint8Array(hashes.reduce((total, hash) => total + hash.byteLength, 0));
  let position = 0;
  for (const hash of hashes) {
    joined.set(hash, position);
    position += hash.byteLength;
  }
  const combined = await sha256Bytes(joined);
  return Array.from(combined, (n) => n.toString(16).padStart(2, '0')).join('');
}
