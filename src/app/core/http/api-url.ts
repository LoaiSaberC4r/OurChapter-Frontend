import { inject, Injectable } from '@angular/core';
import { API_BASE } from '@core/config/config';

@Injectable({ providedIn: 'root' })
export class ApiUrl {
  private readonly base = new URL(inject(API_BASE));

  trusted(value: string): boolean {
    try {
      const address = new URL(value);
      const path = address.pathname;
      return (
        address.origin === this.base.origin &&
        !address.username &&
        !address.password &&
        !address.hash &&
        !/[\\\s]|%(?:2f|5c|2e|25|00)/i.test(value.split('?')[0] ?? '') &&
        path.startsWith(this.base.pathname + '/') &&
        !path.includes('//') &&
        ![...address.searchParams.keys()].some((key) =>
          /^(access_token|refresh_token|authorization|token)$/i.test(key),
        )
      );
    } catch {
      return false;
    }
  }

  build(path: string): string {
    const suffix = path.replace(/^\/?api\/v1\//, '').replace(/^\//, '');
    if (
      !suffix ||
      /[\s\\:?#]|(^|\/)\.{1,2}(\/|$)|^\/|^api\/v1\//i.test(suffix) ||
      path.startsWith('//')
    ) {
      throw new Error('Invalid API route');
    }
    const value = this.base.href + '/' + suffix;
    if (!this.trusted(value)) throw new Error('Invalid API route');
    return value;
  }

  location(value: string): string {
    if (!value || value.startsWith('//') || /[\\\s]|(?:^|\/)\.{1,2}(?:\/|$)/.test(value))
      throw new Error('Invalid API location');
    const target = new URL(value, this.base.href + '/');
    if (!this.trusted(target.href)) throw new Error('Untrusted API location');
    return target.href;
  }
}
