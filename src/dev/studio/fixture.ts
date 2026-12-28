import { generateUuid } from '@shared/utils/uuid';
import { elementSchema, parseDesign, type Artwork, type Design } from './design';
export const artId = 'aaaa0000-0101-4545-8888-000000000001';
export const localKinds = ['photo', 'text', 'shape', 'frame', 'decoration'] as const;
export function newArt(
  kind: (typeof localKinds)[number],
  layer: number,
  caption: string,
  media = artId,
): Artwork {
  const style = {
    photo: { width: 360, height: 228, media },
    text: { width: 460, height: 120, text: caption, fontSize: 42, font: 'serif', color: '#432c37' },
    shape: { width: 200, height: 200, icon: 'ellipse', color: '#d8b987' },
    frame: { width: 440, height: 350, icon: 'rectangle', color: '#85354d' },
    decoration: { width: 125, height: 125, icon: 'star', color: '#bc7f48' },
  };
  return elementSchema.parse({
    id: generateUuid(),
    kind,
    x: 150,
    y: 180,
    layer,
    ...style[kind],
  });
}
export function sample(): Design {
  return parseDesign({
    title: 'Atlas · 09',
    size: 'A4',
    landscape: false,
    language: 'mixed',
    pages: [
      {
        id: generateUuid(),
        width: 800,
        height: 1131,
        schema: 1,
        background: '#fffaf0',
        elements: [
          { kind: 'shape', x: 48, y: 49, width: 704, height: 725, layer: 0, color: '#ead9bf' },
          { kind: 'photo', x: 65, y: 66, width: 670, height: 691, layer: 1, media: artId },
          {
            kind: 'decoration',
            x: 580,
            y: 700,
            width: 105,
            height: 105,
            layer: 2,
            icon: 'star',
            color: '#9b4b45',
            rotation: -8,
          },
          {
            kind: 'text',
            x: 56,
            y: 831,
            width: 690,
            height: 110,
            layer: 3,
            font: 'serif',
            fontSize: 67,
            color: '#52333c',
            text: 'A quiet coast',
          },
          {
            kind: 'text',
            x: 62,
            y: 956,
            width: 676,
            height: 100,
            layer: 4,
            font: 'serif',
            fontSize: 38,
            color: '#745444',
            text: 'بَحْرٌ هادئ  ·  12 / 09 / 2026',
          },
        ].map((e) => ({ ...e, id: generateUuid() })),
      },
    ],
  });
}
export function dense(): Design {
  const page = sample().pages[0];
  if (!page) throw new Error('fixture.page');
  const elements = Array.from({ length: 500 }, (_, n) => ({
    id: generateUuid(),
    kind: 'text',
    text: n % 2 ? 'آب' : 'Jan',
    fontSize: 13,
    x: 10 + (n % 20) * 39,
    y: 12 + Math.floor(n / 20) * 44,
    width: 38,
    height: 32,
    layer: n,
  }));
  return parseDesign({
    title: '500 × 500',
    pages: Array.from({ length: 500 }, (_, i) => ({
      ...page,
      id: generateUuid(),
      elements: i === 0 ? elements : [],
    })),
  });
}

// Generated low-level, non-musical noise bursts for the playback fixture. No audio network requests.
export function noise(seconds: number) {
  const count = seconds * 8000;
  const bytes = new Uint8Array(44 + count);
  const view = new DataView(bytes.buffer);
  function label(start: number, value: string) {
    bytes.set(new TextEncoder().encode(value), start);
  }
  label(0, 'RIFF');
  view.setUint32(4, count + 36, true);
  label(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 8000, true);
  view.setUint32(28, 8000, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  label(36, 'data');
  view.setUint32(40, count, true);
  let seed = 86;
  for (let i = 0; i < count; i++) {
    seed = (seed * 16807) % 2147483647;
    bytes[44 + i] = Math.round(
      128 + 6 * (seed / 2147483647 - 0.5) * Math.sin((Math.PI * i) / count),
    );
  }
  return URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }));
}
