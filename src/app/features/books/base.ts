import { inject, signal, DestroyRef } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiClient } from '@core/http/api-client';
import { I18n } from '@core/i18n/i18n';
import { PrivateRequests } from '@core/operations/private-requests';
import { Commands, type CommandTicket } from '@core/operations/commands';
import { MediaDomain } from '@domains/media/index';
import type { Schema } from './model';

export abstract class Surface {
  readonly route = inject(ActivatedRoute);
  readonly router = inject(Router);
  readonly api = inject(ApiClient);
  readonly commands = inject(Commands);
  readonly i = inject(I18n);
  readonly media = inject(MediaDomain);
  readonly destroy = inject(DestroyRef);
  readonly id = this.route.snapshot.paramMap.get('id') ?? '';
  readonly revision = Number(this.router.currentNavigation()?.extras.state?.['revision'] ?? 0);
  readonly book = signal<Schema['BookView'] | null>(null);
  readonly inactive = signal(false);
  readonly retry = signal<(() => void) | null>(null);
  readonly io = new PrivateRequests(() => {
    this.inactive.set(true);
    this.book.set(null);
    this.retry.set(null);
    this.clear();
  });
  clear() {}
  read(done: () => void = () => {}) {
    this.io.read(
      this.api.request('GET /api/v1/books/{id}', { path: { id: this.id } }),
      (b) => {
        if (b.id !== this.id) {
          this.book.set(null);
          this.io.error.set('errors.unavailable');
          return;
        }
        this.book.set(b);
        done();
      },
      'main',
      () => this.book.set(null),
    );
  }
  send<T>(ticket: CommandTicket<T>, accept: (v: T) => void) {
    if (this.io.busy()) {
      ticket.discard();
      return;
    }
    const execute = (again = false) => {
      this.retry.set(null);
      this.io.write(ticket.send(), accept, (e) => {
        if (!again && (e.status === 0 || e.status >= 500)) this.retry.set(() => execute(true));
      });
    };
    this.destroy.onDestroy(() => ticket.discard());
    execute();
  }
  go(view = '', id = this.id, revision = 0) {
    void this.router.navigate(['/app/books', id, ...(view ? [view] : [])], { state: { revision } });
  }
}
