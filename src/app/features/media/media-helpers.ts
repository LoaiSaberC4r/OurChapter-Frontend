import type { I18n, MessageKey } from '@core/i18n/i18n';
import {
  extensionForMime,
  formatBytes,
  formatDuration,
  nullableNumeric,
  numeric,
  shortAssetCode,
  type MediaAsset,
  type ManagedUploadStatus,
} from '@domains/media/index';

export function mediaKindLabel(
  kind: string | null | undefined,
  voice: boolean | null | undefined,
  i18n: I18n,
): string {
  if (kind === 'audio' && voice) return i18n.t('media.kindVoice');
  switch (kind) {
    case 'photo':
      return i18n.t('media.kindPhoto');
    case 'video':
      return i18n.t('media.kindVideo');
    case 'audio':
      return i18n.t('media.kindAudio');
    default:
      return i18n.t('media.kindAttachment');
  }
}

export function mediaAssetTitle(
  asset: Pick<MediaAsset, 'id' | 'kind' | 'voice'>,
  i18n: I18n,
): string {
  return i18n.t('media.itemTitle', {
    kind: mediaKindLabel(asset.kind, asset.voice, i18n),
    code: shortAssetCode(asset.id),
  });
}

export function mediaPreviewAlt(
  asset: Pick<MediaAsset, 'id' | 'kind' | 'voice'>,
  i18n: I18n,
): string {
  return i18n.t('media.itemPreviewAlt', {
    kind: mediaKindLabel(asset.kind, asset.voice, i18n),
    code: shortAssetCode(asset.id),
  });
}

export function formatAssetSize(size: number | string | null | undefined, i18n: I18n): string {
  return formatBytes(numeric(size), i18n.locale());
}

export function formatAssetDuration(
  seconds: number | string | null | undefined,
  i18n: I18n,
): string {
  return formatDuration(nullableNumeric(seconds), i18n.locale());
}

export function formatAssetDate(value: string | null | undefined, i18n: I18n): string {
  if (!value) return '';
  try {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return i18n.civil(value);
    }
    return i18n.instant(value, { dateStyle: 'medium' });
  } catch {
    return '';
  }
}

export function formatAssetDateTime(value: string | null | undefined, i18n: I18n): string {
  if (!value) return '';
  try {
    return i18n.instant(value);
  } catch {
    return '';
  }
}

export function uploadStatusText(
  status: ManagedUploadStatus,
  percent: number | null,
  i18n: I18n,
): string {
  switch (status) {
    case 'selected':
      return i18n.t('media.uploadStatusSelected');
    case 'validating':
      return i18n.t('media.uploadStatusValidating');
    case 'initializing':
      return i18n.t('media.uploadStatusInitializing');
    case 'uploading':
      return i18n.t('media.uploadStatusUploading', { percent: percent ?? 0 });
    case 'paused':
      return i18n.t('media.uploadStatusPaused');
    case 'processing':
      return i18n.t('media.uploadStatusProcessing');
    case 'ready':
      return i18n.t('media.uploadStatusReady');
    case 'duplicate':
      return i18n.t('media.uploadStatusDuplicate');
    case 'failed':
      return i18n.t('media.uploadStatusFailed');
    case 'cancelled':
      return i18n.t('media.uploadStatusCancelled');
    case 'denied':
      return i18n.t('media.uploadStatusDenied');
  }
}

export function uploadErrorMessage(code: string, i18n: I18n): string {
  if (!code) return '';
  const map: Readonly<Record<string, MessageKey>> = {
    'media.unsupported': 'media.uploadErrorUnsupported',
    'media.limit': 'media.uploadErrorLimit',
    'media.duration': 'media.uploadErrorDuration',
    'media.signature': 'media.uploadErrorSignature',
    'media.corrupt': 'media.uploadErrorSignature',
    'storage.quota': 'media.uploadErrorQuota',
    'media.codec': 'media.uploadErrorCodec',
    'media.pixels': 'media.uploadErrorPixels',
    'upload.offset': 'media.uploadErrorOffset',
    offline: 'media.uploadErrorNetwork',
    network: 'media.uploadErrorNetwork',
    'http.429': 'media.uploadErrorRateLimit',
  };
  return i18n.t(map[code] ?? 'media.uploadErrorGeneric');
}

export function triggerBlobDownload(blob: Blob, assetId: string, mime: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `ourchapter-${shortAssetCode(assetId).toLowerCase()}.${extensionForMime(mime)}`;
  anchor.rel = 'noopener noreferrer';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5_000);
}
