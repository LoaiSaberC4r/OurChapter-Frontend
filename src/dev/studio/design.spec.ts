import { describe, expect, it } from 'vitest';
import {
  elementSchema,
  format,
  layers,
  literal,
  parseDesign,
  parseHead,
  pathFor,
  printableQr,
  projection,
  snapshotLength,
} from './design';
import { dense, sample } from './fixture';

function fixture() {
  const data = sample(),
    page = data.pages[0],
    art = page?.elements[0];
  if (!page || !art) throw new Error('sample.empty');
  return { data, page, art };
}

describe('schema 1', () => {
  it('keeps fractional server geometry, null defaults, mixed direction and layer ties in source order', () => {
    const { data, page, art } = fixture();
    const a = { ...art, x: -1.75, layer: 2 },
      b = { ...a, id: crypto.randomUUID(), text: '٣ · شَاطئ · Monday' },
      c = { ...a, id: crypto.randomUUID(), layer: 0 };
    page.elements = [a, b, c];
    expect(layers(page)).toEqual([c, a, b]);
    expect(parseDesign(JSON.parse(JSON.stringify(data)))).toEqual(data);
    expect(
      parseHead({ id: page.id, design: data, final: false, version: 9 }, page.id).version,
    ).toBe(9);
    expect(() =>
      parseHead({ id: page.id, design: data, final: false, version: 9 }, art.id),
    ).toThrow();
  });
  it('rejects unknown features instead of silently losing data', () => {
    const { page, art, data } = fixture();
    for (const change of [
      { schema: 2 },
      { width: 10001 },
      { width: 1.5 },
      { elements: [art, art] },
      { unrecognized: true },
    ]) {
      expect(() => parseDesign({ ...data, pages: [{ ...page, ...change }] })).toThrow();
    }
    for (const change of [
      { x: NaN },
      { rotation: 361 },
      { height: 0 },
      { width: Infinity },
      { link: 'javascript:void(0)' },
      { link: 'https://a:b@example.test' },
      { kind: 'unknown' },
      { font: 'custom' },
      { text: 'a'.repeat(20001) },
      { kind: 'photo', media: null },
      { color: 'url(https://example.test)' },
    ]) {
      expect(elementSchema.safeParse({ ...art, ...change }).success).toBe(false);
    }
    const glyph = { ...art, kind: 'decoration' as const, icon: '<img src=x onerror=alert(1)>' };
    expect(pathFor(glyph)).toBeNull();
    expect(literal(glyph)).toBe(glyph.icon);
    expect(literal({ ...art, kind: 'note', text: 'private' })).toBeNull();
  });
  it('bounds dense books and escaped snapshots independently', () => {
    const data = dense(),
      page = data.pages[0],
      e = page?.elements[0];
    if (!page || !e) throw new Error('fixture');
    expect(data.pages).toHaveLength(500);
    expect(page.elements).toHaveLength(500);
    expect(snapshotLength(data)).toBeLessThan(4_000_000);
    expect(() =>
      parseDesign({ ...data, pages: [...data.pages, { ...page, id: crypto.randomUUID() }] }),
    ).toThrow();
    expect(() =>
      parseDesign({
        ...data,
        pages: [{ ...page, elements: [...page.elements, { ...e, id: crypto.randomUUID() }] }],
      }),
    ).toThrow();
    const large = page.elements.slice(0, 36).map((item) => ({ ...item, text: 'م'.repeat(20000) }));
    expect(() => parseDesign({ ...data, pages: [{ ...page, elements: large }] })).toThrow(
      'canvas.large',
    );
  });
  it('matches the renderer scale, centering, QR boundaries and clear space', () => {
    const { data, page, art } = fixture();
    expect(format('A4', false)).toEqual({ width: 210, height: 297 });
    expect(format('A5', true)).toEqual({ width: 210, height: 148 });
    expect(format('square', true)).toEqual({ width: 210, height: 210 });
    const q = elementSchema.parse({
      ...art,
      kind: 'qr',
      qr: crypto.randomUUID(),
      width: 125,
      height: 125,
      x: 0,
      y: 0,
    });
    const sheet = { ...page, width: 1050, height: 1050, elements: [q] };
    const view = projection(sheet, data);
    expect(view.box(q)).toEqual({ x: 0, y: 43.5, width: 25, height: 25 });
    expect(printableQr(sheet, data, q)).toBe(true);
    for (const variant of [
      { width: 124, height: 124 },
      { x: -1 },
      { rotation: 1 },
      { width: 130 },
      { x: 926 },
    ]) {
      expect(printableQr(sheet, data, { ...q, ...variant })).toBe(false);
    }
    const adjacent = {
      ...art,
      id: crypto.randomUUID(),
      x: 130,
      y: 0,
      layer: 10,
      width: 120,
      height: 180,
      rotation: 45,
    };
    expect(printableQr({ ...sheet, elements: [q, adjacent] }, data, q)).toBe(false);
    expect(elementSchema.safeParse({ ...q, link: 'https://example.test' }).success).toBe(false);
  });
});
