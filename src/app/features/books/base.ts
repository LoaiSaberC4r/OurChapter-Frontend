import { Injectable, inject, signal, DestroyRef } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, shareReplay, throwError, type Observable } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { ApiClient, type ApiOutput } from '@core/http/api-client';
import type { ApiError } from '@core/http/api-error';
import { I18n } from '@core/i18n/i18n';
import { PrivateRequests } from '@core/operations/private-requests';
import { Commands, type CommandTicket } from '@core/operations/commands';
import { MediaDomain, type MediaListPage } from '@domains/media/index';
import { DialogService } from '@shared/ui/dialog';
import type { Schema } from './model';

@Injectable({ providedIn: 'root' })
export class BookSessionCache {
  private readonly api = inject(ApiClient);
  private readonly media = inject(MediaDomain);
  private readonly life = inject(Lifecycle);
  private catalog$?: Observable<Schema['CatalogView'][]>;
  private playback$?: Observable<ApiOutput<'GET /api/v1/books/playback'>>;
  private photos$?: Observable<MediaListPage>;

  constructor() {
    this.life.register(() => {
      this.catalog$ = undefined;
      this.playback$ = undefined;
      this.photos$ = undefined;
    });
  }

  catalog(): Observable<Schema['CatalogView'][]> {
    this.catalog$ ??= this.api.request('GET /api/v1/catalog', {}).pipe(
      catchError((err: unknown) => {
        this.catalog$ = undefined;
        return throwError(() => err);
      }),
      shareReplay(1),
    );
    return this.catalog$;
  }

  playback(): Observable<ApiOutput<'GET /api/v1/books/playback'>> {
    this.playback$ ??= this.api.request('GET /api/v1/books/playback', {}).pipe(
      catchError((err: unknown) => {
        this.playback$ = undefined;
        return throwError(() => err);
      }),
      shareReplay(1),
    );
    return this.playback$;
  }

  photos(): Observable<MediaListPage> {
    this.photos$ ??= this.media.list({ kind: 'photo', limit: 12 }).pipe(
      catchError((err: unknown) => {
        this.photos$ = undefined;
        return throwError(() => err);
      }),
      shareReplay(1),
    );
    return this.photos$;
  }
}

export abstract class Surface {
  readonly route = inject(ActivatedRoute);
  readonly router = inject(Router);
  readonly api = inject(ApiClient);
  readonly cache = inject(BookSessionCache);
  readonly commands = inject(Commands);
  readonly i = inject(I18n);
  readonly dialog = inject(DialogService);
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
  send<T>(ticket: CommandTicket<T>, accept: (v: T) => void, onError?: (e: ApiError) => void) {
    if (this.io.busy()) {
      ticket.discard();
      return;
    }
    const execute = (again = false) => {
      this.retry.set(null);
      this.io.write(ticket.send(), accept, (e) => {
        if (!again && (e.status === 0 || e.status >= 500)) this.retry.set(() => execute(true));
        onError?.(e);
      });
    };
    this.destroy.onDestroy(() => ticket.discard());
    execute();
  }
  go(view = '', id = this.id, revision = 0) {
    void this.router.navigate(['/app/books', id, ...(view ? [view] : [])], { state: { revision } });
  }
}
