import type { components } from '@generated/api';

export type CategoryModel = components['schemas']['CategoryView'];
export type CategoryInputModel = components['schemas']['CategoryInput'];
export type CategoryOrderItemModel = components['schemas']['CategoryOrderItem'];
export type CategoryImpactModel = components['schemas']['CategoryImpact'];
export type CategoryReceiptModel = components['schemas']['Receipt'];
export type DeletedCategoryItem = components['schemas']['DeletedItem'];

export const CATEGORY_ICON_KEYS = [
  'heart',
  'ring',
  'wedding',
  'island',
  'cake',
  'calendar-heart',
  'plane',
  'coffee',
  'mountain',
  'gift',
  'party',
  'family',
  'users',
  'utensils',
  'sparkles',
  'sun',
  'trophy',
  'home',
  'smile',
  'camera',
  'calendar',
  'star',
  'music',
  'map-pin',
  'book-open',
] as const;

export type CategoryIconKey = (typeof CATEGORY_ICON_KEYS)[number];

export const CATEGORY_COLOR_SWATCHES = [
  '#725448',
  '#b4917b',
  '#c86d51',
  '#4e7c6d',
  '#3f6a8a',
  '#8f5c7a',
  '#9b651f',
  '#5a6f4e',
] as const;

export function categoryNumeric(value: number | string | null | undefined): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'string') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

/**
 * Mirrors backend SearchText.Key normalization (trim/collapse spaces, uppercase,
 * strip Arabic diacritics/tatweel, normalize Alef variants) for instant client validation.
 */
export function normalizeCategoryKey(text: string): string {
  const cleaned = text.normalize().trim().split(/\s+/).filter(Boolean).join(' ').toUpperCase();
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

export function hasDuplicateCategoryName(
  categories: readonly CategoryModel[],
  candidateName: string,
  excludeId?: string | null,
): boolean {
  const key = normalizeCategoryKey(candidateName);
  if (!key) return false;
  return categories.some(
    (item) => item.id !== excludeId && normalizeCategoryKey(item.name) === key,
  );
}

export function reorderList<T>(items: readonly T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return [...items];
  }
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  if (moved !== undefined) {
    next.splice(toIndex, 0, moved);
  }
  return next;
}
