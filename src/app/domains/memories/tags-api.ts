import { HttpContext } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClient } from '@core/http/api-client';
import { HANDLE_DENIAL } from '@core/http/api-context';
import type { MemoryReceiptModel, TagModel } from './memories-models';

@Injectable({ providedIn: 'root' })
export class TagsDomain {
  private readonly api = inject(ApiClient);

  private denialHandled(): HttpContext {
    return new HttpContext().set(HANDLE_DENIAL, true);
  }

  list(offset = 0): Observable<readonly TagModel[]> {
    return this.api.request('GET /api/v1/tags', {
      query: { offset: Math.max(0, offset) },
    });
  }

  suggestions(q: string): Observable<readonly TagModel[]> {
    return this.api.request('GET /api/v1/tags/suggestions', {
      query: { q: q.trim() },
    });
  }

  usage(id: string): Observable<TagModel> {
    return this.api.request('GET /api/v1/tags/{id}/usage', {
      path: { id },
      context: this.denialHandled(),
    });
  }

  rename(id: string, version: number, name: string): Observable<MemoryReceiptModel> {
    return this.api.request('PUT /api/v1/tags/{id}', {
      path: { id },
      body: { version, name: name.trim() },
      context: this.denialHandled(),
    });
  }

  merge(
    id: string,
    version: number,
    target: string,
    targetVersion: number,
  ): Observable<MemoryReceiptModel> {
    return this.api.request('POST /api/v1/tags/{id}/merge', {
      path: { id },
      body: { version, target, targetVersion },
      context: this.denialHandled(),
    });
  }

  delete(id: string, version: number): Observable<MemoryReceiptModel> {
    return this.api.request('DELETE /api/v1/tags/{id}', {
      path: { id },
      query: { version },
      context: this.denialHandled(),
    });
  }
}
