import type { components } from '@generated/api';
export type Schema = components['schemas'];
export type Design = Schema['Design'];
export type Canvas = Schema['Canvas'];
export type Item = Schema['Element'];
export type Style = Schema['Appearance'];
export const uid = () => crypto.randomUUID();
export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
export function blank(size: string, landscape: boolean): Canvas {
  const [width, height] =
    size === 'square'
      ? ([900, 900] as const)
      : landscape
        ? ([1132, 800] as const)
        : ([800, 1132] as const);
  return { id: uid(), schema: 2, width, height, elements: [], details: {} };
}
export function upgrade(d: Design): Design {
  if (d.binding) return d;
  const chapters = new Map<string, string>();
  const used = new Set(d.pages.map((p) => p.id));
  const pages = d.pages.map((p) => {
    if (p.chapter && !chapters.has(p.chapter)) chapters.set(p.chapter, p.id);
    return {
      ...p,
      schema: 2,
      details: { chapterId: p.chapter ? chapters.get(p.chapter) : null },
      elements: p.elements.map((e) => {
        const id = used.has(e.id) ? uid() : e.id;
        used.add(id);
        return { ...e, id };
      }),
    };
  });
  return {
    ...d,
    landscape: d.size === 'square' ? false : d.landscape,
    binding: {
      direction: d.language === 'ar' ? 'rtl' : 'ltr',
      chapters: Array.from(chapters, ([title, id]) => ({ id, title })),
    },
    pages,
  };
}
export function element(kind: string, p: Canvas, media?: string): Item {
  const w = +p.width,
    h = +p.height;
  const wide = ['photo', 'video', 'text', 'date'].includes(kind);
  const width = wide ? w * 0.7 : w * 0.2,
    height = kind === 'photo' || kind === 'video' ? h * 0.42 : h * 0.17;
  return {
    id: uid(),
    kind,
    x: (w - width) / 2,
    y: (h - height) / 2,
    width,
    height,
    layer: Math.max(-1, ...p.elements.map((e) => +e.layer)) + 1,
    media,
    style: { fit: kind === 'photo' ? 'cover' : 'contain' },
    fontSize: Math.round(0.03 * w),
    color: '#30231C',
    alignment: 'start',
    icon: kind === 'sticker' ? 'heart' : undefined,
  };
}
export function reordered<T>(all: T[], i: number, delta: number) {
  const items = [...all];
  const item = items[i];
  if (item === undefined || i + delta < 0 || i + delta >= all.length) return all;
  items.splice(i, 1);
  items.splice(i + delta, 0, item);
  return items;
}
// Arrays with stable IDs merge only when membership and order are unchanged.
// Reordering or removing while another writer edits requires explicit review.
export function reconcile(
  original: Design,
  local: Design,
  remote: Design,
  choices: Record<string, 'mine' | 'other'> = {},
) {
  const conflicts: string[] = [];
  function visit(base: unknown, a: unknown, b: unknown, path: string): unknown {
    if (same(a, b) || same(base, a)) return b;
    if (same(base, b)) return a;
    if (Array.isArray(base) && Array.isArray(a) && Array.isArray(b)) {
      const ids = (x: unknown[]) =>
        x.map((i) => (i && typeof i === 'object' && 'id' in i ? i.id : null));
      if (ids(base).every(Boolean) && same(ids(base), ids(a)) && same(ids(base), ids(b)))
        return base.map((item, i) => visit(item, a[i], b[i], path + '[' + (i + 1) + ']'));
    } else if (
      base &&
      a &&
      b &&
      typeof base === 'object' &&
      typeof a === 'object' &&
      typeof b === 'object'
    ) {
      const get = (o: object, k: string) => (o as Record<string, unknown>)[k];
      return Object.fromEntries(
        [...new Set([...Object.keys(base), ...Object.keys(a), ...Object.keys(b)])].map((k) => [
          k,
          visit(get(base, k), get(a, k), get(b, k), path ? path + '.' + k : k),
        ]),
      );
    }
    conflicts.push(path);
    return choices[path] === 'mine' ? a : b;
  }
  const design = visit(original, local, remote, '') as Design;
  return { design, conflicts };
}
export function ranges(value: string, pages: Canvas[]) {
  const selected = new Set<string>();
  if (!value.trim()) return [];
  for (const token of value.split(/[,،]/)) {
    const match = /^\s*(\d+)\s*(?:-\s*(\d+))?\s*$/.exec(token);
    if (!match) return [];
    const start = Number(match[1]),
      end = Number(match[2] ?? start);
    if (start < 1 || end < start || end > pages.length) return [];
    for (let i = start; i <= end; i++) selected.add(present(pages[i - 1]).id);
  }
  return pages.map((p) => p.id).filter((id) => selected.has(id));
}

export function present<T>(value: T | null | undefined): T {
  if (value == null) throw new Error('Studio resource unavailable');
  return value;
}

// Preserve physical page order in both directions. Only the display row changes direction.
export function readingWindow(pages: Schema['PageRef'][], index: number, wide: boolean) {
  if (!wide) return [index];
  for (let left = 0; left < pages.length;) {
    const a = present(pages[left]),
      b = pages[left + 1];
    const paired =
      b &&
      !a.side &&
      !b.side &&
      a.spread === b.spread &&
      +a.width === +b.width &&
      +a.height === +b.height;
    if (left === index || (paired && left + 1 === index)) return paired ? [left, left + 1] : [left];
    left += paired ? 2 : 1;
  }
  return [];
}
export function updateChapter(d: Design, id: string, title: string | null): Design {
  const binding = present(d.binding);
  const chapters =
    title === null
      ? binding.chapters.filter((c) => c.id !== id)
      : binding.chapters.map((c) => (c.id === id ? { ...c, title } : c));
  const pages = d.pages.map((p) =>
    p.details?.chapterId === id
      ? { ...p, chapter: title, details: { ...p.details, chapterId: title === null ? null : id } }
      : p,
  );
  return { ...d, binding: { ...binding, chapters }, pages };
}
export function reorderChapter(d: Design, from: number, delta: number): Design {
  const binding = present(d.binding),
    chapters = reordered(binding.chapters, from, delta);
  if (chapters === binding.chapters) return d;
  const assigned = chapters.flatMap((c) => d.pages.filter((p) => p.details?.chapterId === c.id));
  let slot = 0;
  const pages = d.pages.map((p) => (p.details?.chapterId ? present(assigned[slot++]) : p));
  return { ...d, binding: { ...binding, chapters }, pages };
}
