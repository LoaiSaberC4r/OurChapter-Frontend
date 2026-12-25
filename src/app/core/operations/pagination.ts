import { signal } from '@angular/core';
import type { Lifecycle } from '@core/auth/lifecycle';
import { Subscription, type Observable } from 'rxjs';

export type Cursor =
  { offset: number; limit?: number } | { after: number | string } | { before: number | string };
export interface Page<T> {
  items: readonly T[];
  next?: Cursor;
}

// One instance per list and account/tenant generation. The adapter defines that route's cursor.
export class PagedCollection<T extends { id: string }, Filter> {
  private active?: Subscription;
  private disposed = false;
  private readonly unregister: () => void;
  private filters?: Filter;
  private readonly records = signal<readonly T[]>([]);
  readonly items = this.records.asReadonly();
  readonly next = signal<Cursor | undefined>(undefined);
  readonly state = signal<'idle' | 'loading' | 'loaded' | 'error'>('idle');
  constructor(
    lifecycle: Lifecycle,
    private readonly read: (filters: Filter, cursor?: Cursor) => Observable<Page<T>>,
  ) {
    this.unregister = lifecycle.register(() => this.dispose());
  }
  reset(filters: Filter) {
    if (this.disposed) return;
    this.active?.unsubscribe();
    this.filters = structuredClone(filters);
    this.records.set([]);
    this.next.set(undefined);
    this.fetch();
  }
  more() {
    if (this.next() && this.state() !== 'loading') this.fetch(this.next());
  }
  private fetch(cursor?: Cursor) {
    if (this.disposed || this.filters === undefined) return;
    this.active?.unsubscribe();
    this.state.set('loading');
    this.active = this.read(this.filters, cursor).subscribe({
      next: (page) => {
        const map = new Map(this.records().map((item) => [item.id, item]));
        for (const row of page.items) map.set(row.id, row);
        this.records.set([...map.values()]);
        this.next.set(page.next);
        this.state.set('loaded');
      },
      error: () => this.state.set('error'),
    });
  }
  dispose() {
    this.disposed = true;
    this.active?.unsubscribe();
    this.filters = undefined;
    this.next.set(undefined);
    this.records.set([]);
    this.state.set('idle');
    this.unregister();
  }
}
