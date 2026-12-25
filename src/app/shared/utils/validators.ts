import type { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

const EMAIL_PATTERN = /^[^\s@<>()[\]\\,;:"']+@[^\s@<>()[\]\\,;:"']+\.[^\s@<>()[\]\\,;:"']+$/;
const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
const CIVIL_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const CONTROL_CHARS = /[\p{Cc}]/u;

export function isValidEmail(value: string): boolean {
  if (CONTROL_CHARS.test(value)) return false;
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= 256 && EMAIL_PATTERN.test(trimmed);
}

export function emailValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = typeof control.value === 'string' ? control.value : '';
    if (!raw.trim()) return null;
    return isValidEmail(raw) ? null : { emailFormat: true };
  };
}

export function passwordLengthValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = typeof control.value === 'string' ? control.value : '';
    if (!raw) return null;
    if (raw.length < 12) return { passwordMin: { min: 12 } };
    if (raw.length > 128) return { passwordMax: { max: 128 } };
    return null;
  };
}

export function matchControlValidator(targetName: string): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const parent = control.parent;
    if (!parent) return null;
    const target = parent.get(targetName);
    if (!target) return null;
    const value = typeof control.value === 'string' ? control.value : '';
    const other = typeof target.value === 'string' ? target.value : '';
    if (!value) return null;
    return value === other ? null : { mismatch: true };
  };
}

export function trimmedTextValidator(maxLength: number, required = true): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = typeof control.value === 'string' ? control.value : '';
    const trimmed = raw.trim();
    if (!trimmed) return required ? { required: true } : null;
    if (trimmed.length > maxLength) return { maxLength: { max: maxLength } };
    return null;
  };
}

export function hexColorValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = typeof control.value === 'string' ? control.value.trim() : '';
    if (!raw) return null;
    return HEX_COLOR_PATTERN.test(raw) ? null : { hexColor: true };
  };
}

export function isValidCivilDate(value: string): boolean {
  const trimmed = value.trim();
  if (!CIVIL_DATE_PATTERN.test(trimmed)) return false;
  if (trimmed === '0001-01-01') return false;
  const parsed = new Date(trimmed + 'T00:00:00Z');
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === trimmed;
}

export function civilDateValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = typeof control.value === 'string' ? control.value.trim() : '';
    if (!raw) return null;
    return isValidCivilDate(raw) ? null : { civilDate: true };
  };
}

export function normalizeCode(value: string): string {
  return value.replace(/\s+/g, '').trim();
}

export function defaultDeviceLabel(): string {
  try {
    const nav = globalThis.navigator;
    if (!nav) return 'Web browser';
    const ua = nav.userAgent ?? '';
    const browser = /Edg\//.test(ua)
      ? 'Edge'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Chrome\//.test(ua)
          ? 'Chrome'
          : /Safari\//.test(ua)
            ? 'Safari'
            : 'Web browser';
    const os = /Windows/.test(ua)
      ? 'Windows'
      : /Mac OS X|Macintosh/.test(ua)
        ? 'macOS'
        : /Android/.test(ua)
          ? 'Android'
          : /iPhone|iPad/.test(ua)
            ? 'iOS'
            : /Linux/.test(ua)
              ? 'Linux'
              : 'Device';
    return `${browser} on ${os}`.slice(0, 160);
  } catch {
    return 'Web browser';
  }
}
