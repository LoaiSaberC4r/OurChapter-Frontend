import { describe, expect, it } from 'vitest';
import { localTime, openingTime } from './capsules.page';
describe('capsule civil time', () => {
  it('keeps a non-hour offset and round-trips the civil minute', () => {
    const t = '2026-04-14T00:10';
    expect(openingTime(t, 'Asia/Kathmandu')).toBe('2026-04-13T18:25:00.000Z');
    expect(localTime(new Date('2026-04-13T18:25:00.000Z'), 'Asia/Kathmandu')).toBe(t);
  });
  it('rejects a nonexistent minute during the daylight saving transition', () => {
    expect(openingTime('2026-03-08T02:30', 'America/New_York')).toBeNull();
    expect(openingTime('', 'UTC')).toBeNull();
  });
});
