import { TestBed } from '@angular/core/testing';
import { it, expect } from 'vitest';
import { I18n, MESSAGES, interpolate, preferred } from './i18n';
it('preserves explicit saved locale and defaults anonymous visitors to Arabic', () => {
  expect(preferred('en', 'ar')).toBe('en');
  expect(preferred('ar', 'en-US')).toBe('ar');
  expect(preferred('fr', 'ar-EG')).toBe('ar');
  expect(preferred(null, 'es')).toBe('ar');
});
it('Arabic uses all six plural categories and plain interpolation preserves mixed text', () => {
  const forms = { zero: 'z', one: 'o', two: 't', few: 'f', many: 'm', other: 'x' };
  expect([0, 1, 2, 4, 12, 102].map((count) => interpolate(forms, 'ar', { count }))).toEqual([
    'z',
    'o',
    't',
    'f',
    'm',
    'x',
  ]);
  expect(interpolate('Hi {title}', 'en', { title: 'يوم <b>Book</b>' })).toBe('Hi يوم <b>Book</b>');
});
it('civil dates stay fixed as offset instants cross the date line', () => {
  TestBed.configureTestingModule({
    providers: [{ provide: MESSAGES, useValue: { ar: {}, en: {} } }],
  });
  const lang = TestBed.inject(I18n);
  lang.account('en', 'Pacific/Kiritimati');
  const date = lang.civil('2024-02-29');
  const time = lang.instant('2024-02-29T20:00:00+00:00', { dateStyle: 'medium' });
  lang.account('en', 'Pacific/Honolulu');
  expect(lang.civil('2024-02-29')).toBe(date);
  expect(time).not.toBe(lang.instant('2024-02-29T20:00:00Z', { dateStyle: 'medium' }));
  expect(() => lang.civil('2023-02-29')).toThrow();
  expect(() => lang.instant('2024-02-20T00:00:00')).toThrow();
});
