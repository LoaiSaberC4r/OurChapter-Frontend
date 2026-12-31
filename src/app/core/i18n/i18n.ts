import {
  DOCUMENT,
  Injectable,
  InjectionToken,
  Pipe,
  inject,
  isDevMode,
  signal,
  type PipeTransform,
} from '@angular/core';
export type Locale = 'en' | 'ar';
export const namespaces = [
  'common',
  'errors',
  'navigation',
  'auth-shell',
  'workspace-shell',
  'reader-shell',
  'studio-shell',
  'admin-shell',
  'admin',
  'admin-catalog',
  'admin-operations',
  'auth',
  'onboarding',
  'workspace',
  'settings',
  'media',
  'categories',
  'memories',
  'books',
] as const;
type Namespace = (typeof namespaces)[number] | 'ui-catalog' | 'proof' | 'transport';
export type MessageKey = `${Namespace}.${string}`;
type Values = Readonly<Record<string, string | number>>;
type Message = string | Partial<Record<Intl.LDMLPluralRule, string>>;
export type Dictionary = Readonly<Record<string, Message>>;
export const MESSAGES = new InjectionToken<Record<Locale, Dictionary>>('Localized messages');
const preference = 'oc.locale';
export function preferred(saved: unknown, browser: string): Locale {
  return saved === 'ar' || saved === 'en' ? saved : /^ar(?:-|$)/i.test(browser) ? 'ar' : 'en';
}
export function initialLocale(): Locale {
  let saved: unknown;
  try {
    saved = localStorage.getItem(preference);
  } catch {
    /* storage is optional */
  }
  return preferred(saved, navigator.language);
}
export function applyDirection(document: Document, locale: Locale) {
  const html = document.documentElement;
  html.lang = locale;
  html.dir = locale === 'ar' ? 'rtl' : 'ltr';
}
export async function messages(extra: string[] = []): Promise<Record<Locale, Dictionary>> {
  const load = async (locale: Locale) => {
    const entries = await Promise.all(
      [...namespaces, ...extra].map(async (name) => {
        const response = await fetch('i18n/' + locale + '/' + name + '.json', {
          mode: 'same-origin',
          redirect: 'error',
          credentials: 'omit',
          cache: 'no-cache',
          signal: AbortSignal.timeout(8000),
        });
        if (!response.ok) throw new Error('dictionary.missing');
        const rows: unknown = await response.json();
        if (!rows || typeof rows !== 'object' || Array.isArray(rows))
          throw new Error('dictionary.schema');
        return Object.entries(rows).map(([k, v]: [string, unknown]) => {
          if (
            typeof v !== 'string' &&
            (!v ||
              typeof v !== 'object' ||
              !('other' in v) ||
              Object.values(v).some((m) => typeof m !== 'string'))
          )
            throw new Error('dictionary.value');
          return [name + '.' + k, v as Message] as const;
        });
      }),
    );
    return Object.fromEntries(entries.flat());
  };
  const [en, ar] = await Promise.all([load('en'), load('ar')]);
  return { en, ar };
}
export function interpolate(message: Message, locale: Locale, params: Values = {}): string {
  const amount = params['count'];
  const form =
    typeof message === 'string'
      ? message
      : (message[new Intl.PluralRules(locale).select(Number(amount))] ?? message.other);
  return (form ?? '').replace(/\{(\w+)\}/g, (_, key: string) => {
    const value = params[key];
    return typeof value === 'number' ? new Intl.NumberFormat(locale).format(value) : (value ?? '');
  });
}
@Injectable({ providedIn: 'root' })
export class I18n {
  private readonly doc = inject(DOCUMENT);
  private readonly content = inject(MESSAGES);
  private readonly current = signal<Locale>(initialLocale());
  readonly locale = this.current.asReadonly();
  private readonly timeZone = signal('UTC');
  readonly zone = this.timeZone.asReadonly();
  toggle() {
    this.setLocale(this.locale() === 'ar' ? 'en' : 'ar');
  }
  setLocale(locale: Locale, save = true) {
    this.current.set(locale);
    applyDirection(this.doc, locale);
    if (save)
      try {
        localStorage.setItem(preference, locale);
      } catch {
        /* disabled by browser policy */
      }
  }
  account(locale: Locale, zone: string) {
    new Intl.DateTimeFormat(locale, { timeZone: zone });
    this.timeZone.set(zone);
    this.setLocale(locale, false);
  }
  reset() {
    this.timeZone.set('UTC');
    this.setLocale(initialLocale(), false);
  }
  t(key: MessageKey, params: Values = {}): string {
    const locale = this.locale();
    const message = this.content[locale][key];
    if (!message && isDevMode())
      console.warn('Missing localized message', /^[a-zA-Z.-]+$/.test(key) ? key : 'invalid-key');
    return interpolate(
      message ?? this.content.en[key] ?? this.content[locale]['errors.unavailable'] ?? '—',
      locale,
      params,
    );
  }
  number(n: number) {
    return new Intl.NumberFormat(this.locale()).format(n);
  }
  civil(value: string, options: Intl.DateTimeFormatOptions = { dateStyle: 'medium' }) {
    const date = new Date(value + 'T00:00:00Z');
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      !Number.isFinite(date.valueOf()) ||
      date.toISOString().slice(0, 10) !== value
    )
      throw new RangeError('civil');
    return new Intl.DateTimeFormat(this.locale(), {
      ...options,
      timeZone: 'UTC',
      calendar: 'gregory',
    }).format(date);
  }
  instant(
    value: string,
    options: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' },
  ) {
    if (!/T.*(?:Z|[+-]\d\d:\d\d)$/.test(value)) throw new RangeError('instant');
    return new Intl.DateTimeFormat(this.locale(), {
      ...options,
      timeZone: this.zone(),
      calendar: 'gregory',
    }).format(new Date(value));
  }
}
@Pipe({ name: 't', pure: false })
export class TranslatePipe implements PipeTransform {
  private readonly i18n = inject(I18n);
  transform(key: string, params?: Values): string {
    return this.i18n.t(key as MessageKey, params);
  }
}
