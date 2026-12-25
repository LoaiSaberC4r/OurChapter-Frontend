import { DOCUMENT, inject, Injectable } from '@angular/core';
import { Lifecycle } from '@core/auth/lifecycle';
import { ApiClient } from '@core/http/api-client';
import type { components } from '@generated/api';
import {
  EMPTY,
  Observable,
  concatMap,
  defer,
  expand,
  filter,
  fromEvent,
  map,
  of,
  reduce,
  take,
  takeUntil,
  throwError,
  timer,
} from 'rxjs';

type Job = components['schemas']['WorkStatus'];
type Export = components['schemas']['OutputInfo'];
type Item = components['schemas']['ItemResult'];
type Kind = 'export' | 'bulk' | 'import' | 'reversal' | 'generation';
export interface JobResult {
  status: Job | Export;
  outcome:
    'pending' | 'failed' | 'cancelled' | 'expired' | 'revoked' | 'ready' | 'completed' | 'partial';
  items: readonly Item[];
}

const jobs = {
  bulk: [
    'GET /api/v1/memories/bulk-operations/{id}',
    'GET /api/v1/memories/bulk-operations/{id}/items',
  ],
  generation: [
    'GET /api/v1/books/generation/jobs/{id}',
    'GET /api/v1/books/generation/jobs/{id}/items',
  ],
  import: ['GET /api/v1/imports/{id}', 'GET /api/v1/imports/{id}/items'],
  reversal: ['GET /api/v1/imports/reversals/{id}', 'GET /api/v1/imports/reversals/{id}/items'],
} as const;

export function classify(status: Job | Export, items: readonly Item[]): JobResult {
  const state = status.state;
  switch (state) {
    case 'queued':
    case 'pending':
    case 'running':
    case 'cancel-requested':
    case 'retry-scheduled':
      return { status, outcome: 'pending', items };
    case 'failed':
    case 'cancelled':
    case 'expired':
    case 'revoked':
      return { status, outcome: state, items };
    case 'ready':
      if ('until' in status) return { status, outcome: 'ready', items };
      break;
    case 'completed':
      if ('total' in status) {
        const complete =
          items.length === Number(status.total) &&
          items.length === Number(status.succeeded) &&
          items.length === Number(status.processed) &&
          items.every((i) => i.outcome === 'succeeded');
        return { status, outcome: complete ? 'completed' : 'partial', items };
      }
      break;
  }
  throw new Error('Unrecognized job outcome');
}

@Injectable({ providedIn: 'root' })
export class Jobs {
  private readonly api = inject(ApiClient);
  private readonly lifecycle = inject(Lifecycle);
  private readonly doc = inject(DOCUMENT);

  watch(kind: Kind, id: string, maxReads = 32): Observable<JobResult> {
    if (!Number.isInteger(maxReads) || maxReads < 1 || maxReads > 100)
      throw new Error('Invalid poll budget');
    const epoch = this.lifecycle.epoch();
    const current = () => this.lifecycle.epoch() === epoch;
    const read = () =>
      defer(() => {
        if (!current()) return EMPTY;
        const visible: Observable<unknown> = this.doc.hidden
          ? fromEvent(this.doc, 'visibilitychange').pipe(
              filter(() => !this.doc.hidden),
              take(1),
            )
          : of(null);
        return visible.pipe(concatMap(() => this.status(kind, id)));
      });
    const stopped = new Observable<void>((s) => this.lifecycle.register(() => s.next()));
    return read().pipe(
      expand((result, index) => {
        if (result.outcome !== 'pending') return EMPTY;
        if (index + 1 >= maxReads) return throwError(() => new Error('Job poll limit reached'));
        const delay = Math.min(15_000, 500 * 2 ** index) + Math.floor(Math.random() * 200);
        return timer(delay).pipe(concatMap(read));
      }, 1),
      takeUntil(stopped),
    );
  }

  private status(kind: Kind, id: string): Observable<JobResult> {
    const path = { id };
    const stream: Observable<Job | Export> =
      kind === 'export'
        ? this.api.request('GET /api/v1/exports/{id}', { path })
        : this.api.request(jobs[kind][0], { path });
    return stream.pipe(
      concatMap((status) => {
        if (status.id !== id) throw new Error('Mismatched job identity');
        if (
          kind === 'export' ||
          !('total' in status) ||
          !['completed', 'failed', 'cancelled'].includes(status.state)
        )
          return of(classify(status, []));
        const total = Number(status.total);
        if (!Number.isSafeInteger(total) || total < 0 || total > 100_000)
          throw new Error('Invalid item count');
        if (!total) return of(classify(status, []));
        const page = (offset: number) =>
          this.api.request(jobs[kind][1], { path, query: { offset } });
        return page(0).pipe(
          expand(
            (items, index) =>
              items.length === 100 && (index + 1) * 100 < total ? page((index + 1) * 100) : EMPTY,
            1,
          ),
          reduce((all, items) => all.concat(items), [] as Item[]),
          map((items) => classify(status, items)),
        );
      }),
    );
  }
}
