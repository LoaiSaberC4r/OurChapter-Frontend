import type { components } from '@generated/api';
import { MAX_CATALOG_DEFINITION_CHARS, PNG_DATA_URI_PREFIX } from '@shared/utils/catalog-artwork';
import { generateUuid } from '@shared/utils/uuid';

export type PlatformStatsModel = components['schemas']['PlatformStats'];
export type ServiceHealthModel = components['schemas']['ServiceHealth'];
export type AccountInfoModel = components['schemas']['AccountInfo'];
export type PermissionSetModel = components['schemas']['PermissionSet'];
export type CoupleInfoModel = components['schemas']['CoupleInfo'];
export type CatalogViewModel = components['schemas']['CatalogView'];
export type CatalogInputModel = components['schemas']['CatalogInput'];
export type AdminReceiptModel = components['schemas']['Receipt'];
export type JobViewModel = components['schemas']['JobView'];
export type StorageHealthModel = components['schemas']['StorageHealth'];
export type BackupStatusModel = components['schemas']['BackupStatus'];
export type SecurityCountModel = components['schemas']['SecurityCount'];
export type TicketViewModel = components['schemas']['TicketView'];
export type AuditViewModel = components['schemas']['AuditView'];

export const CATALOG_KINDS = [
  'category',
  'template',
  'theme',
  'space-theme',
  'font',
  'frame',
  'sticker',
  'decoration',
  'background',
] as const;

export type CatalogKind = (typeof CATALOG_KINDS)[number];

export const STUDIO_ASSET_KINDS = ['frame', 'sticker', 'decoration', 'background'] as const;
export type StudioAssetKind = (typeof STUDIO_ASSET_KINDS)[number];

export const SUPPORTED_FONTS = ['sans-serif', 'serif', 'monospace'] as const;
export type SupportedFontFamily = (typeof SUPPORTED_FONTS)[number];

export const SUPPORTED_SETTING_KEYS = ['generation', 'import', 'bulk'] as const;
export type SupportedSettingKey = (typeof SUPPORTED_SETTING_KEYS)[number];

export const STUDIO_ANIMATIONS = ['fade', 'slide', 'zoom', 'pulse'] as const;
export type StudioAnimation = (typeof STUDIO_ANIMATIONS)[number];

export const TEMPLATE_ELEMENT_KINDS = [
  'placeholder',
  'text',
  'date',
  'shape',
  'frame',
  'sticker',
  'decoration',
] as const;
export type TemplateElementKind = (typeof TEMPLATE_ELEMENT_KINDS)[number];

export const JOB_STATES = [
  'pending',
  'retry-scheduled',
  'running',
  'completed',
  'failed',
  'cancelled',
  'cancel-requested',
] as const;

export const JOB_KINDS = [
  'media',
  'export',
  'generation',
  'bulk',
  'import',
  'backup',
  'restore-check',
  'retire-backup',
  'reconcile',
  'search-rebuild',
  'erase-account',
  'erase-space',
  'dispose-object',
  'retire-previews',
  'erase',
] as const;

export const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;
export const UUID_RE = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export function adminNumeric(value: number | string | null | undefined): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'string') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function parseJsonObject(raw: string | null | undefined): Record<string, unknown> | null {
  if (!raw || !raw.trim()) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isPlainObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export interface CategoryDefinitionData {
  readonly icon: string | null;
  readonly color: string | null;
  readonly description: string | null;
  readonly artwork: string | null;
  readonly extra: Readonly<Record<string, unknown>>;
}

export function parseCategoryDefinition(
  definition: string | null | undefined,
): CategoryDefinitionData {
  const obj = parseJsonObject(definition);
  if (!obj) {
    return { icon: null, color: null, description: null, artwork: null, extra: {} };
  }
  const { icon, color, description, artwork, ...rest } = obj;
  return {
    icon: typeof icon === 'string' && icon.trim() ? icon.trim() : null,
    color: typeof color === 'string' && color.trim() ? color.trim() : null,
    description: typeof description === 'string' && description.trim() ? description.trim() : null,
    artwork:
      typeof artwork === 'string' && artwork.startsWith(PNG_DATA_URI_PREFIX) ? artwork : null,
    extra: rest,
  };
}

export function serializeCategoryDefinition(data: CategoryDefinitionData): string | null {
  const out: Record<string, unknown> = { ...data.extra };
  if (data.icon?.trim()) out['icon'] = data.icon.trim();
  else delete out['icon'];
  if (data.color?.trim()) out['color'] = data.color.trim();
  else delete out['color'];
  if (data.description?.trim()) out['description'] = data.description.trim();
  else delete out['description'];
  if (data.artwork) out['artwork'] = data.artwork;
  else delete out['artwork'];
  if (!Object.keys(out).length) return null;
  return JSON.stringify(out);
}

export interface ThemePaletteData {
  readonly background: string;
  readonly text: string;
  readonly font: SupportedFontFamily;
  readonly extra: Readonly<Record<string, unknown>>;
}

export function parseThemePalette(definition: string | null | undefined): ThemePaletteData {
  const obj = parseJsonObject(definition);
  if (!obj) {
    return { background: '#FFF5E3', text: '#794B36', font: 'serif', extra: {} };
  }
  const { background, text, font, ...rest } = obj;
  return {
    background:
      typeof background === 'string' && HEX_COLOR_RE.test(background) ? background : '#FFF5E3',
    text: typeof text === 'string' && HEX_COLOR_RE.test(text) ? text : '#794B36',
    font:
      typeof font === 'string' && (SUPPORTED_FONTS as readonly string[]).includes(font)
        ? (font as SupportedFontFamily)
        : 'serif',
    extra: rest,
  };
}

export function serializeThemePalette(data: ThemePaletteData): string {
  return JSON.stringify({
    ...data.extra,
    background: data.background.trim(),
    text: data.text.trim(),
    font: data.font,
  });
}

export interface TemplateSlotData {
  readonly id: string;
  readonly kind: TemplateElementKind;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly layer: number;
  readonly color?: string | null;
  readonly font?: SupportedFontFamily | null;
  readonly icon?: string | null;
  readonly extra?: Readonly<Record<string, unknown>>;
}

export interface TemplateCanvasData {
  readonly id: string;
  readonly width: number;
  readonly height: number;
  readonly background: string | null;
  readonly elements: readonly TemplateSlotData[];
  readonly extra: Readonly<Record<string, unknown>>;
}

export function parseTemplateCanvas(
  definition: string | null | undefined,
): TemplateCanvasData | null {
  const obj = parseJsonObject(definition);
  if (!obj) return null;
  const { id, width, height, background, elements, ...rest } = obj;
  const rawElements = Array.isArray(elements) ? elements : [];
  const parsedElements: TemplateSlotData[] = [];
  for (let i = 0; i < rawElements.length; i++) {
    const entry = rawElements[i];
    if (!isPlainObject(entry)) continue;
    const {
      id: elId,
      kind,
      x,
      y,
      width: ew,
      height: eh,
      layer,
      color,
      font,
      icon,
      ...elRest
    } = entry;
    const safeKind =
      typeof kind === 'string' && (TEMPLATE_ELEMENT_KINDS as readonly string[]).includes(kind)
        ? (kind as TemplateElementKind)
        : 'placeholder';
    parsedElements.push({
      id: typeof elId === 'string' && UUID_RE.test(elId) ? elId : generateUuid(),
      kind: safeKind,
      x: Number.isFinite(Number(x)) ? Number(x) : 40,
      y: Number.isFinite(Number(y)) ? Number(y) : 40,
      width: Number.isFinite(Number(ew)) && Number(ew) > 0 ? Number(ew) : 320,
      height: Number.isFinite(Number(eh)) && Number(eh) > 0 ? Number(eh) : 320,
      layer: Number.isFinite(Number(layer)) ? Math.round(Number(layer)) : i,
      color: typeof color === 'string' && HEX_COLOR_RE.test(color) ? color : null,
      font:
        typeof font === 'string' && (SUPPORTED_FONTS as readonly string[]).includes(font)
          ? (font as SupportedFontFamily)
          : null,
      icon: typeof icon === 'string' ? icon : null,
      extra: elRest,
    });
  }
  return {
    id: typeof id === 'string' && UUID_RE.test(id) ? id : generateUuid(),
    width: Number.isFinite(Number(width)) && Number(width) > 0 ? Math.round(Number(width)) : 800,
    height:
      Number.isFinite(Number(height)) && Number(height) > 0 ? Math.round(Number(height)) : 1132,
    background: typeof background === 'string' && HEX_COLOR_RE.test(background) ? background : null,
    elements: parsedElements,
    extra: rest,
  };
}

export function validateTemplateCanvas(data: TemplateCanvasData): string | null {
  if (!UUID_RE.test(data.id)) return 'invalid-id';
  if (data.width <= 0 || data.width > 10000 || data.height <= 0 || data.height > 10000) {
    return 'invalid-bounds';
  }
  if (data.background && !HEX_COLOR_RE.test(data.background)) return 'invalid-color';
  if (data.elements.length > 500) return 'too-many-elements';
  if (data.extra['audio'] != null || data.extra['sourceMemory'] != null) {
    return 'forbidden-private-ref';
  }
  const ids = new Set<string>();
  for (const el of data.elements) {
    if (!UUID_RE.test(el.id) || ids.has(el.id)) return 'duplicate-element-id';
    ids.add(el.id);
    if (
      el.x < -10000 ||
      el.x > 10000 ||
      el.y < -10000 ||
      el.y > 10000 ||
      el.width <= 0 ||
      el.width > 10000 ||
      el.height <= 0 ||
      el.height > 10000
    ) {
      return 'invalid-bounds';
    }
    if (el.color && !HEX_COLOR_RE.test(el.color)) return 'invalid-color';
    const extra = el.extra ?? {};
    if (
      extra['media'] != null ||
      extra['qr'] != null ||
      extra['sourceField'] != null ||
      extra['attachments'] != null ||
      extra['link'] != null
    ) {
      return 'forbidden-private-ref';
    }
  }
  const serialized = serializeTemplateCanvas(data);
  if (serialized.length > MAX_CATALOG_DEFINITION_CHARS) return 'too-large';
  return null;
}

export function serializeTemplateCanvas(data: TemplateCanvasData): string {
  const out: Record<string, unknown> = {
    ...data.extra,
    id: data.id,
    width: Math.round(data.width),
    height: Math.round(data.height),
    elements: data.elements.map((el) => {
      const item: Record<string, unknown> = {
        ...(el.extra ?? {}),
        id: el.id,
        kind: el.kind,
        x: el.x,
        y: el.y,
        width: el.width,
        height: el.height,
        layer: Math.round(el.layer),
      };
      if (el.color) item['color'] = el.color;
      else delete item['color'];
      if (el.font) item['font'] = el.font;
      else delete item['font'];
      if (el.icon) item['icon'] = el.icon;
      else delete item['icon'];
      delete item['media'];
      delete item['qr'];
      delete item['sourceField'];
      delete item['attachments'];
      delete item['link'];
      return item;
    }),
  };
  if (data.background) out['background'] = data.background;
  else delete out['background'];
  delete out['audio'];
  delete out['sourceMemory'];
  return JSON.stringify(out);
}

export interface StudioElementData {
  readonly id: string;
  readonly kind: 'frame' | 'sticker' | 'decoration';
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly layer: number;
  readonly icon: string;
  readonly color: string;
  readonly animation: StudioAnimation | null;
  readonly extra: Readonly<Record<string, unknown>>;
}

export function parseStudioElement(
  kind: 'frame' | 'sticker' | 'decoration',
  definition: string | null | undefined,
): StudioElementData {
  const defaultIcon = kind === 'frame' ? 'ellipse' : kind === 'sticker' ? 'heart' : 'star';
  const obj = parseJsonObject(definition);
  if (!obj) {
    return {
      id: generateUuid(),
      kind,
      x: 320,
      y: 480,
      width: 160,
      height: 160,
      layer: 8,
      icon: defaultIcon,
      color: '#794B36',
      animation: null,
      extra: {},
    };
  }
  const { id, x, y, width, height, layer, icon, color, animation, ...rest } = obj;
  delete rest['kind'];
  return {
    id: typeof id === 'string' && UUID_RE.test(id) ? id : generateUuid(),
    kind,
    x: Number.isFinite(Number(x)) ? Number(x) : 320,
    y: Number.isFinite(Number(y)) ? Number(y) : 480,
    width: Number.isFinite(Number(width)) && Number(width) > 0 ? Number(width) : 160,
    height: Number.isFinite(Number(height)) && Number(height) > 0 ? Number(height) : 160,
    layer: Number.isFinite(Number(layer)) ? Math.round(Number(layer)) : 8,
    icon: typeof icon === 'string' && icon.trim() ? icon.trim().slice(0, 32) : defaultIcon,
    color: typeof color === 'string' && HEX_COLOR_RE.test(color) ? color : '#794B36',
    animation:
      typeof animation === 'string' && (STUDIO_ANIMATIONS as readonly string[]).includes(animation)
        ? (animation as StudioAnimation)
        : null,
    extra: rest,
  };
}

export function serializeStudioElement(data: StudioElementData): string {
  const out: Record<string, unknown> = {
    ...data.extra,
    id: data.id,
    kind: data.kind,
    x: data.x,
    y: data.y,
    width: data.width,
    height: data.height,
    layer: Math.round(data.layer),
    icon: data.icon.trim(),
    color: data.color.trim(),
    animation: data.animation ?? null,
  };
  delete out['media'];
  delete out['qr'];
  delete out['link'];
  delete out['sourceField'];
  delete out['attachments'];
  return JSON.stringify(out);
}

export interface FeatureSettingData {
  readonly key: SupportedSettingKey;
  readonly enabled: boolean;
  readonly extra: Readonly<Record<string, unknown>>;
}

export function parseFeatureSetting(
  definition: string | null | undefined,
): FeatureSettingData | null {
  const obj = parseJsonObject(definition);
  if (!obj) return null;
  const { key, enabled, ...rest } = obj;
  if (typeof key !== 'string' || !(SUPPORTED_SETTING_KEYS as readonly string[]).includes(key)) {
    return null;
  }
  return {
    key: key as SupportedSettingKey,
    enabled: typeof enabled === 'boolean' ? enabled : true,
    extra: rest,
  };
}

export function serializeFeatureSetting(data: FeatureSettingData): string {
  return JSON.stringify({
    ...data.extra,
    key: data.key,
    enabled: data.enabled,
  });
}
