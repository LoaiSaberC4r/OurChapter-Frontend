const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;

export const PNG_DATA_URI_PREFIX = 'data:image/png;base64,';
export const MAX_CATALOG_DEFINITION_CHARS = 65_536;
export const MAX_ARTWORK_DIMENSION = 1024;

export type ArtworkValidationErrorCode =
  'not-png' | 'corrupt' | 'dimensions' | 'unsupported-encoding' | 'disallowed-chunks' | 'too-large';

export interface ArtworkValidationResult {
  readonly ok: boolean;
  readonly error?: ArtworkValidationErrorCode;
  readonly width?: number;
  readonly height?: number;
  readonly dataUri?: string;
}

function crc32(bytes: Uint8Array, start: number, length: number): number {
  let crc = 0xffffffff;
  const end = start + length;
  for (let i = start; i < end; i++) {
    crc ^= bytes[i] ?? 0;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc >>> 1) ^ ((crc & 1) === 0 ? 0 : 0xedb88320);
    }
  }
  return ~crc >>> 0;
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    (((bytes[offset] ?? 0) << 24) |
      ((bytes[offset + 1] ?? 0) << 16) |
      ((bytes[offset + 2] ?? 0) << 8) |
      (bytes[offset + 3] ?? 0)) >>>
    0
  );
}

function chunkType(bytes: Uint8Array, offset: number): string {
  return String.fromCharCode(
    bytes[offset] ?? 0,
    bytes[offset + 1] ?? 0,
    bytes[offset + 2] ?? 0,
    bytes[offset + 3] ?? 0,
  );
}

/**
 * Mirrors backend `OurChapter.Infrastructure.Media.CatalogArtwork.Verify`:
 * accepts only static 8-bit non-interlaced PNGs (<= 1024x1024) containing
 * strictly `IHDR`, `IDAT`, and `IEND` chunks with valid CRC-32 checksums.
 */
export function validateStaticPngBytes(bytes: Uint8Array): ArtworkValidationResult {
  if (bytes.length < 33) return { ok: false, error: 'not-png' };
  for (let i = 0; i < PNG_SIGNATURE.length; i++) {
    if (bytes[i] !== PNG_SIGNATURE[i]) return { ok: false, error: 'not-png' };
  }

  let pos = 8;
  let width = 0;
  let height = 0;
  let hasIdat = false;
  let sawIend = false;

  while (pos < bytes.length) {
    if (bytes.length - pos < 12) return { ok: false, error: 'corrupt' };
    const length = readUint32BE(bytes, pos);
    if (length > bytes.length - pos - 12) return { ok: false, error: 'corrupt' };
    const kind = chunkType(bytes, pos + 4);
    const expectedCrc = readUint32BE(bytes, pos + 8 + length);
    if (crc32(bytes, pos + 4, length + 4) !== expectedCrc) {
      return { ok: false, error: 'corrupt' };
    }
    const dataOffset = pos + 8;
    pos += 12 + length;

    if (kind === 'IHDR') {
      if (width !== 0 || length !== 13) return { ok: false, error: 'corrupt' };
      width = readUint32BE(bytes, dataOffset);
      height = readUint32BE(bytes, dataOffset + 4);
      if (
        width <= 0 ||
        width > MAX_ARTWORK_DIMENSION ||
        height <= 0 ||
        height > MAX_ARTWORK_DIMENSION
      ) {
        return { ok: false, error: 'dimensions' };
      }
      const bitDepth = bytes[dataOffset + 8];
      const colorType = bytes[dataOffset + 9];
      const compression = bytes[dataOffset + 10];
      const filter = bytes[dataOffset + 11];
      const interlace = bytes[dataOffset + 12];
      if (
        bitDepth !== 8 ||
        (colorType !== 0 && colorType !== 2 && colorType !== 4 && colorType !== 6) ||
        compression !== 0 ||
        filter !== 0 ||
        interlace !== 0
      ) {
        return { ok: false, error: 'unsupported-encoding' };
      }
    } else if (kind === 'IDAT') {
      if (width === 0) return { ok: false, error: 'corrupt' };
      if (length > 0) hasIdat = true;
    } else if (kind === 'IEND') {
      if (length !== 0 || pos !== bytes.length || !hasIdat) {
        return { ok: false, error: 'corrupt' };
      }
      sawIend = true;
      break;
    } else {
      return { ok: false, error: 'disallowed-chunks' };
    }
  }

  if (!sawIend || !hasIdat || width <= 0 || height <= 0) {
    return { ok: false, error: 'corrupt' };
  }

  const dataUri = encodePngDataUri(bytes);
  if (dataUri.length > MAX_CATALOG_DEFINITION_CHARS - 64) {
    return { ok: false, error: 'too-large' };
  }

  return { ok: true, width, height, dataUri };
}

export function encodePngDataUri(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    const slice = bytes.subarray(i, i + chunk);
    binary += String.fromCharCode(...slice);
  }
  return PNG_DATA_URI_PREFIX + btoa(binary);
}

export function decodePngDataUri(dataUri: string): Uint8Array | null {
  if (!dataUri.startsWith(PNG_DATA_URI_PREFIX) || dataUri.length > MAX_CATALOG_DEFINITION_CHARS) {
    return null;
  }
  try {
    const raw = atob(dataUri.slice(PNG_DATA_URI_PREFIX.length));
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) {
      bytes[i] = raw.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

export function formatStorageBytes(
  bytes: number | string | null | undefined,
  locale: string,
): string {
  const n = typeof bytes === 'number' ? bytes : Number(bytes ?? 0);
  if (!Number.isFinite(n) || n < 0) return '0 B';
  const units =
    locale === 'ar' ? ['بايت', 'ك.ب', 'م.ب', 'ج.ب', 'ت.ب'] : ['B', 'KB', 'MB', 'GB', 'TB'];
  if (n < 1024) return `${new Intl.NumberFormat(locale).format(Math.round(n))} ${units[0]}`;
  let value = n;
  let idx = 0;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx++;
  }
  const formatted = new Intl.NumberFormat(locale, {
    maximumFractionDigits: value >= 100 ? 0 : value >= 10 ? 1 : 2,
  }).format(value);
  return `${formatted} ${units[idx]}`;
}
