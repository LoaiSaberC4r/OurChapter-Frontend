import { describe, it, expect } from 'vitest';
import {
  readingWindow,
  updateChapter,
  reorderChapter,
  reconcile,
  ranges,
  upgrade,
  blank,
  element,
  type Design,
} from './model';
import { Playback } from './player';
describe('Memory Book scenes', () => {
  const page = blank('A4', false);
  const item = element('text', page);
  const base: Design = { title: 'Mixed حكاية', pages: [{ ...page, elements: [item] }] };
  it('keeps explicit spreads, isolated covers and narrow single pages in document order', () => {
    const pages = ['front', null, null, null, null, null, 'back'].map((side, i) => ({
      side,
      id: String(i),
      chapter: null,
      width: 500,
      height: 700,
      spread: [2, 3].includes(i) ? 'pair' : null,
    }));
    expect(pages.map((_, i) => readingWindow(pages, i, true))).toEqual([
      [0],
      [1],
      [2, 3],
      [2, 3],
      [4, 5],
      [4, 5],
      [6],
    ]);
    expect(readingWindow(pages, 3, false)).toEqual([3]);
  });
  it('moves chapter pages without moving the cover and retains pages after removal', () => {
    const a = blank('A4', false),
      b = blank('A4', false);
    const d: Design = {
      ...base,
      binding: {
        direction: 'rtl',
        chapters: [
          { id: 'a', title: 'A' },
          { id: 'b', title: 'B' },
        ],
      },
      pages: [
        { ...page, details: { coverSide: 'front' } },
        { ...a, details: { chapterId: 'a' } },
        { ...b, details: { chapterId: 'b' } },
      ],
    };
    const moved = reorderChapter(d, 0, 1);
    expect(moved.pages.map((p) => p.id)).toEqual([page.id, b.id, a.id]);
    const next = updateChapter(moved, 'b', null);
    expect(next.pages[1]?.details?.chapterId).toBeNull();
    expect(next.pages).toHaveLength(3);
  });
  it('merges two independent changes and requires a named choice on overlap', () => {
    const local = { ...base, title: 'local' };
    expect(reconcile(base, local, { ...base, description: 'partner' }).design).toEqual({
      ...local,
      description: 'partner',
    });
    expect(reconcile(base, local, { ...base, title: 'partner' }).conflicts).toEqual(['title']);
    expect(reconcile(base, local, { ...base, title: 'partner' }, { title: 'mine' }).design).toEqual(
      local,
    );
  });
  it('treats deleting a changed page as a conflict', () => {
    const local = { ...base, pages: [{ ...page, elements: [{ ...item, text: 'edited' }] }] };
    const result = reconcile(base, local, { ...base, pages: [] });
    expect(result.conflicts).toEqual(['pages']);
    expect(result.design.pages).toEqual([]);
  });
  it('keeps document order, validates bounds and deduplicates ranges', () => {
    const pages = [page, blank('A5', true), blank('square', false)];
    expect(ranges('3, 1-2، 1', pages)).toEqual(pages.map((p) => p.id));
    for (const bad of ['4', '-1', '3-2', '1,', '0', '1-500000'])
      expect(ranges(bad, pages)).toEqual([]);
  });
  it('upgrades a legacy page without changing the source', () => {
    const legacy = {
      title: 'رحلة',
      pages: [{ ...page, schema: 1, details: undefined, chapter: 'أ' }],
    };
    const d = upgrade(legacy);
    expect(d.pages[0]?.schema).toBe(2);
    expect(d.binding?.chapters[0]?.title).toBe('أ');
    expect(legacy.pages[0]?.schema).toBe(1);
    expect(upgrade(d)).toBe(d);
  });
  it('pauses competitors and only resumes an active soundtrack', () => {
    const player = new Playback();
    function audio() {
      return {
        paused: false,
        isConnected: true,
        pause() {
          this.paused = true;
        },
        async play() {
          this.paused = false;
        },
      };
    }
    const a = audio(),
      b = audio(),
      c = audio();
    const asMedia = (node: ReturnType<typeof audio>) => node as unknown as HTMLMediaElement;
    player.start(asMedia(a), true);
    player.start(asMedia(b), false);
    expect(a.paused).toBe(true);
    player.start(asMedia(c), false);
    expect(b.paused).toBe(true);
    player.ended(asMedia(c));
    expect(a.paused).toBe(false);
    player.start(asMedia(a), true);
    a.pause();
    player.start(asMedia(c), false);
    player.ended(asMedia(c));
    expect(a.paused).toBe(true);
  });
});
