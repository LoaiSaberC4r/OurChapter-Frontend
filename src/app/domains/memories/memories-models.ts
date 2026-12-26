import type { components } from '@generated/api';

export type MemoryCardModel = components['schemas']['MemoryCard'];
export type MemoryPageModel = components['schemas']['PageOfMemoryCard'];
export type MemoryViewModel = components['schemas']['MemoryView'];
export type MemoryContentModel = components['schemas']['MemoryContent'];
export type CategorySummaryModel = components['schemas']['CategorySummary'];
export type MemoryReceiptModel = components['schemas']['Receipt'];
export type MemoryMatchModel = components['schemas']['Match'];
export type MemoryWarningModel = components['schemas']['Warning'];
export type MemoryAuditModel = components['schemas']['AuditView'];
export type MemoryExtraAssetModel = components['schemas']['AssetInfo'];
export type DeletedMemoryItem = components['schemas']['DeletedItem'];
export type TagModel = components['schemas']['TagView'];
export type ProposedGroupModel = components['schemas']['ProposedGroup'];

export type MemorySort = 'newest' | 'oldest' | 'title' | 'created';
export type MemoryViewMode = 'gallery' | 'timeline' | 'category' | 'book';

export interface MemoryListQuery {
  readonly search?: string;
  readonly category?: string;
  readonly tag?: string;
  readonly location?: string;
  readonly from?: string;
  readonly until?: string;
  readonly categories?: string[];
  readonly tags?: string[];
  readonly allCategories?: boolean;
  readonly allTags?: boolean;
  readonly modifiedFrom?: string;
  readonly modifiedUntil?: string;
  readonly creator?: string;
  readonly mediaType?: string;
  readonly favorite?: string;
  readonly favorites?: boolean;
  readonly book?: string;
  readonly after?: string;
  readonly offset?: number;
  readonly limit?: number;
  readonly view?: MemoryViewMode;
  readonly sort?: MemorySort;
}

export interface MemoryMediaSeed {
  readonly id: string;
  readonly kind: 'photo' | 'video' | 'audio' | 'attachment';
  readonly mime: string;
  readonly voice?: boolean;
  readonly width?: number | string;
  readonly height?: number | string;
  readonly size?: number | string;
  readonly seconds?: number | string | null;
  readonly captured?: string | null;
  readonly created?: string | null;
  readonly version?: number | string;
}

export type MemoryDiffField =
  | 'title'
  | 'date'
  | 'location'
  | 'latitude'
  | 'longitude'
  | 'description'
  | 'photos'
  | 'primary'
  | 'categories'
  | 'tags'
  | 'extras'
  | 'links';

export interface MemoryFieldDifference {
  readonly field: MemoryDiffField;
  readonly draft: string;
  readonly server: string;
}

export const MEMORY_MAX_PHOTOS = 100;
export const MEMORY_MAX_CATEGORIES = 100;
export const MEMORY_MAX_TAGS = 100;
export const MEMORY_MAX_EXTRAS = 100;
export const MEMORY_MAX_LINKS = 100;

export function memoryNumeric(value: number | string | null | undefined): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'string') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export function cleanTagText(raw: string): string {
  return raw.normalize().trim().split(/\s+/).filter(Boolean).join(' ');
}

/**
 * Mirrors backend SearchText.Key normalization for tags (Arabic Alef/diacritics + case folding).
 */
export function normalizeTagKey(raw: string): string {
  const cleaned = cleanTagText(raw).toUpperCase();
  let out = '';
  for (const ch of cleaned) {
    const code = ch.charCodeAt(0);
    if ((code >= 0x064b && code <= 0x065f) || code === 0x0670 || code === 0x0640) {
      continue;
    }
    if (ch === 'أ' || ch === 'إ' || ch === 'آ' || ch === 'ٱ') {
      out += 'ا';
    } else {
      out += ch;
    }
  }
  return out;
}

export function deduplicateTags(tags: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of tags) {
    const cleaned = cleanTagText(raw);
    if (!cleaned || cleaned.length > 100) continue;
    const key = normalizeTagKey(cleaned);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
    if (result.length >= MEMORY_MAX_TAGS) break;
  }
  return result;
}

/**
 * Enforces primary-photo business rules:
 * - 0 photos -> null
 * - 1 photo -> automatically primary
 * - 2+ photos -> keeps existing primary if still attached, otherwise null (explicit selection required)
 */
export function reconcilePrimaryPhoto(
  photos: readonly string[],
  currentPrimary: string | null | undefined,
): string | null {
  if (photos.length === 0) return null;
  if (photos.length === 1) return photos[0] ?? null;
  if (currentPrimary && photos.includes(currentPrimary)) {
    return currentPrimary;
  }
  return null;
}

export function reorderMemoryPhotos(
  photos: readonly string[],
  fromIndex: number,
  toIndex: number,
): string[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= photos.length ||
    toIndex >= photos.length ||
    fromIndex === toIndex
  ) {
    return [...photos];
  }
  const next = [...photos];
  const [moved] = next.splice(fromIndex, 1);
  if (moved !== undefined) {
    next.splice(toIndex, 0, moved);
  }
  return next;
}

function normStr(value: string | null | undefined): string {
  return (value ?? '').trim();
}

export function diffMemoryChanges(
  draft: MemoryContentModel,
  server: MemoryContentModel,
): readonly MemoryFieldDifference[] {
  const diffs: MemoryFieldDifference[] = [];
  const compare = (field: MemoryDiffField, local: string, remote: string) => {
    if (local !== remote) {
      diffs.push({ field, draft: local, server: remote });
    }
  };
  compare('title', normStr(draft.title), normStr(server.title));
  compare('date', normStr(draft.date), normStr(server.date));
  compare('location', normStr(draft.location), normStr(server.location));
  compare('latitude', String(draft.latitude ?? ''), String(server.latitude ?? ''));
  compare('longitude', String(draft.longitude ?? ''), String(server.longitude ?? ''));
  compare('description', normStr(draft.description), normStr(server.description));
  if (draft.photos.join(',') !== server.photos.join(',')) {
    compare('photos', String(draft.photos.length), String(server.photos.length));
  }
  if (normStr(draft.primary) !== normStr(server.primary)) {
    compare(
      'primary',
      draft.primary ? `#${draft.photos.indexOf(draft.primary) + 1}` : '',
      server.primary ? `#${server.photos.indexOf(server.primary) + 1}` : '',
    );
  }
  const draftCats = [...draft.categories].sort().join(',');
  const serverCats = [...server.categories].sort().join(',');
  if (draftCats !== serverCats) {
    compare('categories', String(draft.categories.length), String(server.categories.length));
  }
  const draftTags = deduplicateTags(draft.tags ?? []).join(', ');
  const serverTags = deduplicateTags(server.tags ?? []).join(', ');
  if (draftTags !== serverTags) {
    compare('tags', draftTags, serverTags);
  }
  const draftExtras = (draft.extras ?? []).join(',');
  const serverExtras = (server.extras ?? []).join(',');
  if (draftExtras !== serverExtras) {
    compare('extras', String((draft.extras ?? []).length), String((server.extras ?? []).length));
  }
  const draftLinks = (draft.links ?? []).join('\n');
  const serverLinks = (server.links ?? []).join('\n');
  if (draftLinks !== serverLinks) {
    compare('links', String((draft.links ?? []).length), String((server.links ?? []).length));
  }
  return diffs;
}

export function todayCivilDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
