import { FormControl, FormGroup } from '@angular/forms';
import { describe, expect, it } from 'vitest';
import {
  civilDateValidator,
  emailValidator,
  hexColorValidator,
  isValidCivilDate,
  isValidEmail,
  matchControlValidator,
  normalizeCode,
  passwordLengthValidator,
  trimmedTextValidator,
} from './validators';
import { supportedTimeZones } from './timezones';
import { buildTotpUri, encodeQrSvg, formatSetupKey } from './totp-qr';
import { generateUuid } from './uuid';

describe('shared validation and enrollment utilities', () => {
  it('validates email bounds and control characters', () => {
    expect(isValidEmail('partner@example.test')).toBe(true);
    expect(isValidEmail('bad-email')).toBe(false);
    expect(isValidEmail('a@b.c\n')).toBe(false);
    expect(isValidEmail('a'.repeat(250) + '@example.test')).toBe(false);
    const control = new FormControl('invalid', {
      nonNullable: true,
      validators: [emailValidator()],
    });
    expect(control.errors).toEqual({ emailFormat: true });
  });

  it('enforces backend password length 12-128 and matching confirmation', () => {
    const group = new FormGroup({
      password: new FormControl('short', {
        nonNullable: true,
        validators: [passwordLengthValidator()],
      }),
      confirm: new FormControl('different1234', {
        nonNullable: true,
        validators: [matchControlValidator('password')],
      }),
    });
    expect(group.controls.password.errors).toEqual({ passwordMin: { min: 12 } });
    group.controls.password.setValue('a'.repeat(129));
    expect(group.controls.password.errors).toEqual({ passwordMax: { max: 128 } });
    group.controls.password.setValue('ValidPassphrase123!');
    group.controls.confirm.updateValueAndValidity();
    expect(group.controls.confirm.errors).toEqual({ mismatch: true });
    group.controls.confirm.setValue('ValidPassphrase123!');
    expect(group.controls.confirm.errors).toBeNull();
  });

  it('validates civil dates including leap days, trimmed text, hex colors, and code normalization', () => {
    expect(isValidCivilDate('2020-02-29')).toBe(true);
    expect(isValidCivilDate('2021-02-29')).toBe(false);
    expect(isValidCivilDate('0001-01-01')).toBe(false);
    expect(isValidCivilDate('2025-13-01')).toBe(false);
    const dateCtrl = new FormControl('2021-02-29', {
      nonNullable: true,
      validators: [civilDateValidator()],
    });
    expect(dateCtrl.errors).toEqual({ civilDate: true });

    const textCtrl = new FormControl('   ', {
      nonNullable: true,
      validators: [trimmedTextValidator(120, true)],
    });
    expect(textCtrl.errors).toEqual({ required: true });

    const colorCtrl = new FormControl('#12345g', {
      nonNullable: true,
      validators: [hexColorValidator()],
    });
    expect(colorCtrl.errors).toEqual({ hexColor: true });
    colorCtrl.setValue('#725448');
    expect(colorCtrl.errors).toBeNull();

    expect(normalizeCode(' 123 456 \n')).toBe('123456');
  });

  it('includes UTC and extra account time zones cleanly', () => {
    const zones = supportedTimeZones(['Africa/Cairo', 'Asia/Riyadh']);
    expect(zones[0]).toBe('UTC');
    expect(zones).toContain('Africa/Cairo');
    expect(zones).toContain('Asia/Riyadh');
  });

  it('renders a local ISO QR SVG with quiet zone and valid otpauth URI', () => {
    const uri = buildTotpUri('JBSWY3DPEHPK3PXP', 'partner@example.test');
    expect(uri).toContain('otpauth://totp/OurChapter:partner%40example.test?');
    expect(uri).toContain('secret=JBSWY3DPEHPK3PXP');
    expect(uri).toContain('issuer=OurChapter');
    expect(formatSetupKey('jbswy3dpehpk3pxp')).toBe('JBSW Y3DP EHPK 3PXP');

    const qr = encodeQrSvg(uri);
    expect(qr.size).toBeGreaterThanOrEqual(21);
    expect((qr.size - 21) % 4).toBe(0);
    expect(qr.quietZone).toBe(4);
    expect(qr.viewBox).toBe(`0 0 ${qr.size + 8} ${qr.size + 8}`);
    expect(qr.path.length).toBeGreaterThan(100);
  });

  it('generates valid distinct UUID v4 identifiers with native randomUUID and getRandomValues fallback', () => {
    const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

    const nativeA = generateUuid();
    const nativeB = generateUuid();
    expect(nativeA).toMatch(uuidV4);
    expect(nativeB).toMatch(uuidV4);
    expect(nativeA).not.toBe(nativeB);

    const httpCrypto = {
      getRandomValues: (array: Uint8Array<ArrayBuffer>) => crypto.getRandomValues(array),
    };
    const fallbackA = generateUuid(httpCrypto);
    const fallbackB = generateUuid(httpCrypto);
    expect(fallbackA).toMatch(uuidV4);
    expect(fallbackB).toMatch(uuidV4);
    expect(fallbackA).not.toBe(fallbackB);

    const allZero = generateUuid({
      getRandomValues: (array: Uint8Array<ArrayBuffer>) => array.fill(0x00),
    });
    expect(allZero).toBe('00000000-0000-4000-8000-000000000000');

    const allOnes = generateUuid({
      getRandomValues: (array: Uint8Array<ArrayBuffer>) => array.fill(0xff),
    });
    expect(allOnes).toBe('ffffffff-ffff-4fff-bfff-ffffffffffff');

    expect(() => generateUuid({})).toThrow('Secure random UUID generation is unavailable.');
  });
});
