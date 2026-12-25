import { z } from 'zod';

export const kinds = [
  'text',
  'photo',
  'video',
  'audio',
  'frame',
  'sticker',
  'decoration',
  'note',
  'shape',
  'date',
  'qr',
  'placeholder',
] as const;
export const sizes = ['A4', 'A5', 'square'] as const;
export const alignments = ['start', 'center', 'end'] as const;
export const fonts = ['sans-serif', 'serif', 'monospace'] as const;
const id = z.guid().refine((v) => v !== '00000000-0000-0000-0000-000000000000');
const rgb = z.string().regex(/^#[0-9a-f]{6}$/i);
const dim = z.number().positive().max(10000);
const axis = z.number().min(-10000).max(10000);
const optionalId = id.nullable().default(null);
const link = z.string().refine((value) => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.username === '' && url.password === '';
  } catch {
    return false;
  }
});

// Reject extensions or protocols we cannot safely edit. Never strip unknown fields on round trip.
export const elementSchema = z
  .strictObject({
    id,
    kind: z.enum(kinds),
    x: axis,
    y: axis,
    width: dim,
    height: dim,
    layer: z.int32(),
    rotation: z.number().min(-360).max(360).default(0),
    text: z.string().max(20000).nullable().default(null),
    media: optionalId,
    color: rgb.nullable().default(null),
    font: z.enum(fonts).nullable().default(null),
    fontSize: z.number().min(4).max(512).default(18),
    alignment: z.enum(alignments).default('start'),
    link: link.nullable().default(null),
    animation: z.enum(['fade', 'slide', 'zoom', 'pulse']).nullable().default(null),
    icon: z.string().max(128).nullable().default(null),
    loop: z.boolean().default(false),
    autoplay: z.boolean().default(false),
    sourceField: z.enum(['title', 'date', 'description', 'primary']).nullable().default(null),
    qr: optionalId,
    print: z.boolean().default(true),
    bold: z.boolean().default(false),
    italic: z.boolean().default(false),
    continueAcrossPages: z.boolean().default(false),
    printFallback: z.string().max(500).nullable().default(null),
    volume: z.number().min(0).max(1).default(1),
  })
  .refine((e) => ['photo', 'video', 'audio'].includes(e.kind) === !!e.media)
  .refine((e) =>
    e.kind === 'qr' ? !!e.qr && e.width === e.height && e.rotation === 0 && e.link === null : !e.qr,
  );

const distinct = (entries: { id: string }[]) =>
  new Set(entries.map((e) => e.id.toLowerCase())).size === entries.length;
const pageSchema = z.strictObject({
  id,
  width: dim.int(),
  height: dim.int(),
  elements: z.array(elementSchema).max(500).refine(distinct),
  chapter: z.string().max(200).nullable().default(null),
  background: rgb.nullable().default(null),
  transition: z.enum(['fade', 'turn', 'flip', 'slide']).nullable().default(null),
  audio: optionalId,
  schema: z.literal(1).default(1),
  sourceMemory: optionalId,
});
const designSchema = z.strictObject({
  title: z
    .string()
    .max(200)
    .refine((v) => v.trim().length > 0),
  pages: z.array(pageSchema).max(500).refine(distinct),
  cover: optionalId,
  theme: z.string().max(200).nullable().default(null),
  template: z.string().max(200).nullable().default(null),
  soundtrack: optionalId,
  description: z.string().max(10000).nullable().default(null),
  dedication: z.string().max(2000).nullable().default(null),
  size: z.enum(sizes).default('A4'),
  landscape: z.boolean().default(false),
  language: z.enum(['ar', 'en', 'mixed']).nullable().default(null),
});

export type Artwork = z.infer<typeof elementSchema>;
export type Sheet = z.infer<typeof pageSchema>;
export type Design = z.infer<typeof designSchema>;
export type Size = Design['size'];
export type Box = Pick<Artwork, 'x' | 'y' | 'width' | 'height'>;
export type Head = { version: number; design: Design; final: boolean };

// System.Text.Json uses the default safe encoder and includes every nullable/default property.
// PascalCase names have the same length. Estimate conservatively for additional escaped characters.
export function snapshotLength(value: Design) {
  return JSON.stringify(value)
    .replace(/\\"/g, '\\u0022')
    .replace(/[^\u0020-\u007e]|[&'<>+\x60]/g, '\\u0000').length;
}
export function parseDesign(raw: unknown): Design {
  const result = designSchema.parse(raw);
  if (snapshotLength(result) > 4_000_000) throw new RangeError('canvas.large');
  return result;
}
export function parseHead(raw: unknown, expectedId: string): Head {
  const head = z
    .object({ id, version: z.int32().positive(), final: z.boolean(), design: z.unknown() })
    .parse(raw);
  if (head.id !== expectedId) throw new Error('book.mismatch');
  return { version: head.version, final: head.final, design: parseDesign(head.design) };
}
export function format(size: Size, landscape: boolean) {
  const [width, height] =
    size === 'A4'
      ? ([210, 297] as const)
      : size === 'A5'
        ? ([148, 210] as const)
        : ([210, 210] as const);
  return landscape ? { width: height, height: width } : { width, height };
}
export function projection(page: Sheet, design: Pick<Design, 'size' | 'landscape'>) {
  const { width, height } = format(design.size, design.landscape);
  const scale = Math.min(width / page.width, height / page.height);
  const offsetX = (width - page.width * scale) / 2,
    offsetY = (height - page.height * scale) / 2;
  const box = (e: Box) => ({
    x: e.x * scale + offsetX,
    y: e.y * scale + offsetY,
    width: e.width * scale,
    height: e.height * scale,
  });
  return { width, height, scale, box };
}
export function layers(page: Sheet) {
  return [...page.elements].sort((a, b) => a.layer - b.layer);
}
function bounds(e: Artwork): Box {
  const angle = (e.rotation * Math.PI) / 180,
    c = Math.abs(Math.cos(angle)),
    s = Math.abs(Math.sin(angle));
  const width = c * e.width + s * e.height,
    height = s * e.width + c * e.height;
  return { x: e.x + (e.width - width) / 2, y: e.y + (e.height - height) / 2, width, height };
}
export function printableQr(page: Sheet, design: Pick<Design, 'size' | 'landscape'>, e: Artwork) {
  const view = projection(page, design),
    b = view.box(e);
  // The server PNG includes its white quiet zone. Overlap uses a conservative rotated bounding box.
  const ordered = layers(page);
  const index = ordered.findIndex((a) => a.id === e.id);
  return (
    index >= 0 &&
    e.kind === 'qr' &&
    e.print &&
    e.rotation === 0 &&
    b.width === b.height &&
    b.width >= 25 &&
    b.x >= 0 &&
    b.y >= 0 &&
    b.x + b.width <= view.width + 1e-7 &&
    b.y + b.height <= view.height + 1e-7 &&
    !ordered.slice(index + 1).some((other) => {
      if (!other.print || (other.kind === 'note' && other.printFallback === null)) return false;
      const r = bounds(other);
      return (
        r.x < e.x + e.width && r.x + r.width > e.x && r.y < e.y + e.height && r.y + r.height > e.y
      );
    })
  );
}

const paths = {
  rectangle: 'M0 0H100V100H0Z',
  ellipse: 'M0 50a50 50 0 1 0 100 0a50 50 0 1 0 -100 0',
  triangle: 'M50 0L100 100H0Z',
  diamond: 'M50 0L100 50L50 100L0 50Z',
  star: 'M50 0L62 35L100 36L70 59L81 96L50 74L19 96L30 59L0 36L38 35Z',
  heart: 'M50 100C45 90 0 59 0 29C0 0 32 -10 50 16C68 -10 100 0 100 29C100 59 55 90 50 100Z',
  flourish: 'M0 50Q32 0 50 50Q68 100 100 50Q68 74 50 50Q32 26 0 50Z',
  frame: 'M0 0H100V100H0ZM4 4H96V96H4Z',
  oval: 'M0 50a50 50 0 1 0 100 0a50 50 0 1 0 -100 0M4 50a46 46 0 1 0 92 0a46 46 0 1 0 -92 0',
};
export function pathFor(e: Artwork) {
  if (e.kind === 'frame')
    return e.icon === 'ellipse' || e.icon === 'round' ? paths.oval : paths.frame;
  if (!['shape', 'sticker', 'decoration'].includes(e.kind)) return null;
  switch (e.icon) {
    case 'rectangle':
    case 'ellipse':
    case 'triangle':
    case 'diamond':
    case 'star':
    case 'heart':
      return paths[e.icon];
    case null:
    case '':
      return e.kind === 'shape'
        ? paths.rectangle
        : e.text !== null
          ? null
          : e.kind === 'sticker'
            ? paths.star
            : paths.flourish;
    default:
      return null;
  }
}
export function literal(e: Artwork) {
  if (e.kind === 'note') return e.printFallback;
  if (e.kind === 'qr') return null;
  if (['frame', 'shape', 'sticker', 'decoration'].includes(e.kind))
    return (
      e.text ??
      (!pathFor(e) || (pathFor(e) === paths.frame && e.icon !== 'rectangle') ? e.icon : null)
    );
  return e.printFallback ?? e.text ?? e.icon;
}
