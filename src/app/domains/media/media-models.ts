import type { components } from '@generated/api';
import type { MediaKind } from '@core/media-transport/upload-rules';

export type MediaAsset = components['schemas']['AssetInfo'];
export type MediaMetadata = components['schemas']['MediaView'];
export type MediaQualityInfo = components['schemas']['MediaQuality'];
export type MediaMatch = components['schemas']['Match'];
export type MediaDependencies = components['schemas']['Dependencies'];
export type MediaGroupInput = components['schemas']['GroupInput'];
export type MediaProposedGroup = components['schemas']['ProposedGroup'];
export type DeletedMediaItem = components['schemas']['DeletedItem'];
export type MediaReceipt = components['schemas']['Receipt'];
export type MediaWarning = components['schemas']['Warning'];
export type MediaDetailsSnapshot = components['schemas']['MediaDetails'];

export type MediaFilterKind = 'all' | 'photo' | 'video' | 'audio' | 'voice' | 'attachment';

export type MediaSort =
  | 'newest'
  | 'oldest'
  | 'captured-desc'
  | 'captured-asc'
  | 'size-desc'
  | 'size-asc'
  | 'duration-desc';

export interface MediaListQuery {
  readonly offset?: number;
  readonly limit?: number;
  readonly kind?: Exclude<MediaFilterKind, 'all'>;
  readonly voice?: boolean;
  readonly scope?: 'shared' | 'personal' | 'staged';
  readonly search?: string;
  readonly from?: string;
  readonly until?: string;
  readonly sort?: MediaSort;
}

export interface MediaListPage {
  readonly items: readonly MediaAsset[];
  readonly offset: number;
  readonly limit: number;
  readonly hasMore: boolean;
}

/**
 * Typed authorized asset reference returned by the reusable Media Picker
 * for Couple Space settings and future Memories, Categories, Book Covers,
 * Creative Studio, and Audio selection flows.
 */
export interface MediaAssetRef {
  readonly id: string;
  readonly kind: MediaKind;
  readonly mime: string;
  readonly voice: boolean;
  readonly width: number;
  readonly height: number;
  readonly size: number;
  readonly seconds: number | null;
  readonly captured: string | null;
  readonly created: string | null;
  readonly version: number;
}

export interface MediaPickerConfig {
  readonly mode: 'single' | 'multiple';
  readonly allowedTypes?: readonly Exclude<MediaFilterKind, 'all'>[];
  readonly maxSelection?: number;
  readonly initialSelectedIds?: readonly string[];
  readonly allowUpload?: boolean;
}

export function numeric(value: number | string | null | undefined): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'string') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export function nullableNumeric(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function toMediaAssetRef(asset: MediaAsset): MediaAssetRef {
  const kind =
    asset.kind === 'photo' ||
    asset.kind === 'video' ||
    asset.kind === 'audio' ||
    asset.kind === 'attachment'
      ? asset.kind
      : 'attachment';
  return {
    id: asset.id,
    kind,
    mime: asset.mime,
    voice: !!asset.voice,
    width: numeric(asset.width),
    height: numeric(asset.height),
    size: numeric(asset.size),
    seconds: nullableNumeric(asset.seconds),
    captured: asset.captured ?? null,
    created: asset.created ?? null,
    version: numeric(asset.version),
  };
}

export function assetHasDimensions(asset: Pick<MediaAsset, 'width' | 'height'>): boolean {
  return numeric(asset.width) > 0 && numeric(asset.height) > 0;
}

export function shortAssetCode(id: string): string {
  return id.replace(/-/g, '').slice(-8).toUpperCase();
}

export function extensionForMime(mime: string): string {
  switch (mime.split(';')[0]?.trim().toLowerCase()) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'image/heic':
      return 'heic';
    case 'video/mp4':
      return 'mp4';
    case 'video/quicktime':
      return 'mov';
    case 'video/webm':
      return 'webm';
    case 'audio/mpeg':
      return 'mp3';
    case 'audio/wav':
      return 'wav';
    case 'audio/ogg':
      return 'ogg';
    case 'audio/mp4':
      return 'm4a';
    case 'audio/aac':
      return 'aac';
    case 'text/plain':
      return 'txt';
    case 'application/pdf':
      return 'pdf';
    case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
      return 'docx';
    default:
      return 'bin';
  }
}

export function formatBytes(bytes: number, locale: string): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  const units = ['byte', 'kilobyte', 'megabyte', 'gigabyte'] as const;
  let value = bytes;
  let idx = 0;
  while (value >= 1000 && idx < units.length - 1) {
    value /= 1000;
    idx++;
  }
  const unit = units[idx] ?? 'byte';
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit,
    unitDisplay: 'short',
    maximumFractionDigits: idx === 0 ? 0 : value >= 100 ? 0 : 1,
  }).format(value);
}

export function formatDuration(seconds: number | null | undefined, locale: string): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds < 0) {
    return '';
  }
  const total = Math.max(0, Math.round(seconds));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const two = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2, useGrouping: false });
  const plain = new Intl.NumberFormat(locale, { useGrouping: false });
  if (hrs > 0) {
    return `${plain.format(hrs)}:${two.format(mins)}:${two.format(secs)}`;
  }
  return `${plain.format(mins)}:${two.format(secs)}`;
}
