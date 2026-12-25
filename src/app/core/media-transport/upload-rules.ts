import type { components } from '@generated/api';

export type Scope = 'personal' | 'staged' | 'shared' | 'capsule';
export interface Selection {
  file: Blob;
  scope: Scope;
  voiceSeconds?: number;
}
export const CHUNK_BYTES = 4_194_304;
export const FILE_LIMITS = {
  photo: 25_000_000,
  video: 500_000_000,
  audio: 100_000_000,
  attachment: 50_000_000,
};
export const TYPES = {
  photo: ['image/jpeg', 'image/png', 'image/webp', 'image/heic'],
  video: ['video/mp4', 'video/quicktime', 'video/webm'],
  audio: ['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4', 'audio/aac'],
  attachment: [
    'text/plain',
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ],
};

export function descriptors(selections: readonly Selection[]): components['schemas']['Upload'][] {
  if (!selections.length || selections.length > 20) throw new RangeError('upload.batch');
  return selections.map(({ file, scope, voiceSeconds }) => {
    const kind = (Object.keys(TYPES) as (keyof typeof TYPES)[]).find((k) =>
      TYPES[k].includes(file.type),
    );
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
        voiceSeconds > 1800)
    )
      throw new RangeError('media.duration');
    return { scope, mime: file.type, size: file.size, voice };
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

// Bounded full-file identity without retaining the private file or digests in browser storage.
export async function fingerprint(file: Blob): Promise<string> {
  const hashes = [];
  for (let offset = 0; offset < file.size; offset += CHUNK_BYTES) {
    const block = await file.slice(offset, offset + CHUNK_BYTES).arrayBuffer();
    hashes.push(new Uint8Array(await crypto.subtle.digest('SHA-256', block)));
  }
  const combined = await crypto.subtle.digest(
    'SHA-256',
    new Uint8Array(hashes.flatMap((h) => [...h])),
  );
  return Array.from(new Uint8Array(combined), (n) => n.toString(16).padStart(2, '0')).join('');
}
