import { HttpContext } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Lifecycle } from '@core/auth/lifecycle';
import { ApiClient, type ApiInput, type ApiOutput } from '@core/http/api-client';
import { mapApiError } from '@core/http/api-error';
import { keyed, keyedInQuery, type ApiOperations, type OperationName } from '@generated/operations';
import { generateUuid } from '@shared/utils/uuid';
import { defer, finalize, Observable, tap } from 'rxjs';

type HasOperationKey<T> = T extends object
  ? 'operation' extends keyof T
    ? T['operation'] extends string | undefined
      ? true
      : false
    : false
  : false;
type KeyedName = {
  [K in OperationName]: ApiOperations[K]['input'] extends { body: infer B }
    ? HasOperationKey<B> extends true
      ? K
      : 'query' extends keyof ApiOperations[K]['input']
        ? HasOperationKey<NonNullable<ApiOperations[K]['input']['query']>> extends true
          ? K
          : never
        : never
    : 'query' extends keyof ApiOperations[K]['input']
      ? HasOperationKey<NonNullable<ApiOperations[K]['input']['query']>> extends true
        ? K
        : never
      : never;
}[OperationName];
type Draft<T> = {
  [P in keyof T]: HasOperationKey<NonNullable<T[P]>> extends true
    ? Omit<NonNullable<T[P]>, 'operation'>
    : T[P];
};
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
    context?: HttpContext,
  ): CommandTicket<ApiOutput<K>> {
    if (!keyed.has(name)) throw new Error('Operation UUID is unsupported');
    const id = generateUuid();
    const field = keyedInQuery.has(name) ? 'query' : 'body';
    const draft: Record<string, unknown> = structuredClone(input);
    const value = draft[field];
    if (value !== undefined && (!value || typeof value !== 'object' || 'operation' in value))
      throw new Error('Invalid command');
    draft[field] = { ...value, operation: id };
    // TypeScript cannot reconnect a computed query/body key with its operation-specific input.
    let snapshot: ApiInput<K> | undefined = draft as unknown as ApiInput<K>;
    let attempts = 0;
    let throttled = 0;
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
          if (!snapshot || attempts >= 2 || throttled >= 2 || pending)
            throw new Error('Reconcile command before submitting');
          pending = true;
          return this.api
            .request<K>(name, {
              ...structuredClone(snapshot),
              ...(context ? { context } : {}),
            } as ApiInput<K>)
            .pipe(
              tap({
                next: discard,
                error: (error: unknown) => {
                  const { status } = mapApiError(error);
                  if (status === 429) {
                    throttled++;
                    if (throttled >= 2) discard();
                    return;
                  }
                  attempts++;
                  if (attempts >= 2 || !(status === 0 || status >= 500)) discard();
                },
              }),
              finalize(() => {
                pending = false;
              }),
            );
        }),
    };
  }
}
