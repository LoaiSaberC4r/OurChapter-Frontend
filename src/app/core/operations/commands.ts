import { inject, Injectable } from '@angular/core';
import { Lifecycle } from '@core/auth/lifecycle';
import { ApiClient, type ApiInput, type ApiOutput } from '@core/http/api-client';
import { mapApiError } from '@core/http/api-error';
import { keyed, keyedInQuery, type ApiOperations, type OperationName } from '@generated/operations';
import { defer, finalize, Observable, tap } from 'rxjs';

type WithOperation = { operation: string };
type KeyedName = {
  [K in OperationName]: ApiOperations[K]['input'] extends
    { body: WithOperation } | { query: WithOperation }
    ? K
    : never;
}[OperationName];
type Draft<T> = { [P in keyof T]: T[P] extends WithOperation ? Omit<T[P], 'operation'> : T[P] };
export interface CommandTicket<T> {
  readonly id: string;
  send(): Observable<T>;
  discard(): void;
}

@Injectable({ providedIn: 'root' })
export class Commands {
  private readonly lifecycle = inject(Lifecycle);
  private readonly api = inject(ApiClient);

  // No automatic retries. A caller can explicitly replay once after an uncertain response.
  prepare<K extends KeyedName>(
    name: K,
    input: Draft<ApiOperations[K]['input']>,
  ): CommandTicket<ApiOutput<K>> {
    if (!keyed.has(name)) throw new Error('Operation UUID is unsupported');
    const id = crypto.randomUUID();
    const field = keyedInQuery.has(name) ? 'query' : 'body';
    const draft: Record<string, unknown> = structuredClone(input);
    const value = draft[field];
    if (value !== undefined && (!value || typeof value !== 'object' || 'operation' in value))
      throw new Error('Invalid command');
    draft[field] = { ...value, operation: id };
    // TypeScript cannot reconnect a computed query/body key with its operation-specific input.
    let snapshot: ApiInput<K> | undefined = draft as unknown as ApiInput<K>;
    let attempts = 0;
    let pending = false;
    const discard = () => {
      snapshot = undefined;
      unregister();
    };
    const unregister = this.lifecycle.register(discard);
    return {
      id,
      discard,
      send: () =>
        defer(() => {
          if (!snapshot || attempts >= 2 || pending)
            throw new Error('Reconcile command before submitting');
          pending = true;
          ++attempts;
          return this.api.request<K>(name, structuredClone(snapshot)).pipe(
            tap({
              next: discard,
              error: (error: unknown) => {
                const { status } = mapApiError(error);
                if (attempts === 2 || !(status === 0 || status >= 500)) discard();
              },
            }),
            finalize(() => {
              pending = false;
              if (attempts === 2) discard();
            }),
          );
        }),
    };
  }
}
