import { HttpErrorResponse } from '@angular/common/http';
import type { AbstractControl } from '@angular/forms';

export type ErrorKind =
  | 'validation'
  | 'unauthenticated'
  | 'unavailable'
  | 'conflict'
  | 'operation-conflict'
  | 'feature-disabled'
  | 'too-large'
  | 'range'
  | 'throttled'
  | 'service'
  | 'offline'
  | 'unexpected';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly kind: ErrorKind,
    readonly code: string,
    readonly title: string,
    readonly fields: Readonly<Record<string, readonly string[]>>,
    readonly traceId: string | undefined,
    readonly retryAfterMs: number | undefined,
  ) {
    super(kind);
    this.name = 'ApiError';
  }
}

function kind(status: number, code: string): ErrorKind {
  switch (status) {
    case 0:
      return 'offline';
    case 400:
      return 'validation';
    case 401:
      return 'unauthenticated';
    case 403:
    case 404:
      return 'unavailable';
    case 409:
      if (code === 'feature.disabled') return 'feature-disabled';
      return code === 'operation.conflict' ? 'operation-conflict' : 'conflict';
    case 413:
      return 'too-large';
    case 416:
      return 'range';
    case 429:
      return 'throttled';
    default:
      return status >= 500 ? 'service' : 'unexpected';
  }
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function bounded(value: unknown, pattern: RegExp): string | undefined {
  return typeof value === 'string' && pattern.test(value) ? value : undefined;
}

function safeText(value: unknown): string | undefined {
  return bounded(value, /^[^<>\p{Cc}]{1,350}$/u);
}

function retryDelay(value: string | null | undefined) {
  if (!value) return undefined;
  const delay = /^\d+$/.test(value) ? Number(value) * 1000 : Date.parse(value) - Date.now();
  return Number.isFinite(delay) ? Math.max(0, Math.min(delay, 60_000)) : undefined;
}

// Never attach HttpErrorResponse, request URLs, raw HTML, stack traces or credentials to public errors.
export function mapApiError(error: unknown, payload?: unknown): ApiError {
  if (error instanceof ApiError) return error;
  const http = error instanceof HttpErrorResponse ? error : undefined;
  const status = http?.status ?? -1;
  const body: unknown = payload ?? http?.error;
  const data =
    record(body) && (body['status'] === undefined || body['status'] === status) ? body : {};
  const code = bounded(data['code'], /^[A-Za-z0-9._-]{1,100}$/) ?? 'unknown';
  const trace = /^[a-zA-Z0-9:._-]{1,128}$/;
  const traceId =
    bounded(data['traceId'], trace) ?? bounded(http?.headers.get('X-Correlation-ID'), trace);
  const fields: Record<string, string[]> = Object.create(null);
  if (status === 400 && record(data['errors'])) {
    for (const [key, messages] of Object.entries(data['errors']).slice(0, 100)) {
      if (!Array.isArray(messages) || !/^[\w.[\]-]{1,128}$/.test(key)) continue;
      const texts = messages
        .slice(0, 10)
        .map(safeText)
        .filter((x): x is string => !!x);
      if (texts.length) fields[key] = texts;
    }
  }
  return new ApiError(
    status,
    kind(status, code),
    code,
    safeText(data['title']) ?? '',
    fields,
    traceId,
    retryDelay(http?.headers.get('Retry-After')),
  );
}

// Returns a summary too, including fields absent from the current form.
export function applyFieldErrors(form: AbstractControl, error: ApiError): readonly string[] {
  const summary: string[] = [];
  for (const [name, messages] of Object.entries(error.fields)) {
    const path = name
      .replace(/\[(\d+)\]/g, '.$1')
      .split('.')
      .map((segment) => segment.replace(/^[A-Z]/, (s) => s.toLowerCase()));
    if (!path.some((p) => ['__proto__', 'prototype', 'constructor'].includes(p))) {
      const field = form.get(path);
      if (field) {
        field.setErrors({ ...field.errors, server: messages });
        field.markAsTouched();
      }
    }
    summary.push(...messages);
  }
  return summary.length ? summary : error.title ? [error.title] : [];
}

export function fallbackErrorKey(
  error: ApiError,
):
  | 'errors.offline'
  | 'errors.session'
  | 'errors.unavailable'
  | 'errors.conflict'
  | 'errors.featureDisabled'
  | 'errors.limit'
  | 'errors.slow'
  | 'errors.invalid'
  | 'errors.failed' {
  switch (error.kind) {
    case 'offline':
      return 'errors.offline';
    case 'unauthenticated':
      return 'errors.session';
    case 'unavailable':
      return 'errors.unavailable';
    case 'feature-disabled':
      return 'errors.featureDisabled';
    case 'conflict':
    case 'operation-conflict':
      return 'errors.conflict';
    case 'too-large':
      return 'errors.limit';
    case 'throttled':
      return 'errors.slow';
    case 'validation':
      return 'errors.invalid';
    default:
      return 'errors.failed';
  }
}
