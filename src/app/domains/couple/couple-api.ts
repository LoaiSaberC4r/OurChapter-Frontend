import { HttpContext } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom, type Observable } from 'rxjs';
import { ApiClient, type ApiInput } from '@core/http/api-client';
import { HANDLE_DENIAL } from '@core/http/api-context';
import type { components } from '@generated/api';

export type PersonalizePayload = ApiInput<'POST /api/v1/space'>['body'];
export type SpaceDetailsModel = components['schemas']['SpaceDetails'];
export type CatalogItemModel = components['schemas']['CatalogView'];
export type ReceiptModel = components['schemas']['Receipt'];
export type PendingInvitationModel = components['schemas']['PendingInvitation'];

export type SpaceDiffField =
  | 'name'
  | 'photo'
  | 'since'
  | 'engagement'
  | 'wedding'
  | 'specialDate'
  | 'story'
  | 'theme'
  | 'color';

export interface SpaceFieldDifference {
  readonly field: SpaceDiffField;
  readonly draft: string;
  readonly server: string;
}

function norm(value: string | null | undefined): string {
  return (value ?? '').trim();
}

export function diffSpaceChanges(
  draft: PersonalizePayload,
  server: SpaceDetailsModel,
): readonly SpaceFieldDifference[] {
  const pairs: readonly [SpaceDiffField, string, string][] = [
    ['name', norm(draft.name), norm(server.name)],
    ['photo', norm(draft.photo), norm(server.photoId)],
    ['since', norm(draft.since), norm(server.since)],
    ['engagement', norm(draft.engagement), norm(server.engagement)],
    ['wedding', norm(draft.wedding), norm(server.wedding)],
    ['specialDate', norm(draft.specialDate), norm(server.specialDate)],
    ['story', norm(draft.story), norm(server.story)],
    ['theme', norm(draft.theme), norm(server.theme)],
    ['color', norm(draft.color), norm(server.color)],
  ];
  return pairs
    .filter(([, local, remote]) => local !== remote)
    .map(([field, local, remote]) => ({ field, draft: local, server: remote }));
}

export function publishedSpaceThemes(
  catalog: readonly CatalogItemModel[],
): readonly CatalogItemModel[] {
  return catalog.filter(
    (item) => item.published && (item.kind === 'space-theme' || item.kind === 'theme'),
  );
}

export function hasPublishedDefaultCategories(catalog: readonly CatalogItemModel[]): boolean {
  return catalog.some((item) => item.published && item.kind === 'category');
}

export function catalogLabel(item: CatalogItemModel, locale: 'en' | 'ar'): string {
  return locale === 'ar' ? item.arabic || item.english : item.english || item.arabic;
}

@Injectable({ providedIn: 'root' })
export class CoupleDomain {
  private readonly api = inject(ApiClient);

  private denialHandled() {
    return new HttpContext().set(HANDLE_DENIAL, true);
  }

  getCatalog() {
    return firstValueFrom(this.api.request('GET /api/v1/catalog'));
  }

  getSpace() {
    return firstValueFrom(this.api.request('GET /api/v1/space'));
  }

  createSpace(body: PersonalizePayload) {
    return firstValueFrom(this.api.request('POST /api/v1/space', { body }));
  }

  updateSpace(body: PersonalizePayload) {
    return firstValueFrom(this.api.request('PUT /api/v1/space', { body }));
  }

  pendingInvitation(): Observable<PendingInvitationModel> {
    return this.api.request('GET /api/v1/invitations');
  }

  sendInvitation(email: string) {
    return firstValueFrom(
      this.api.request('POST /api/v1/invitations', {
        body: { email: email.trim() },
      }),
    );
  }

  resendInvitation() {
    return firstValueFrom(
      this.api.request('POST /api/v1/invitations/resend', {
        context: this.denialHandled(),
      }),
    );
  }

  cancelInvitation() {
    return firstValueFrom(
      this.api.request('DELETE /api/v1/invitations', {
        context: this.denialHandled(),
      }),
    );
  }

  acceptInvitation(token: string) {
    return firstValueFrom(
      this.api.request('POST /api/v1/invitations/accept', {
        body: { token: token.trim() },
        context: this.denialHandled(),
      }),
    );
  }

  rejectInvitation(token: string) {
    return firstValueFrom(
      this.api.request('POST /api/v1/invitations/reject', {
        body: { token: token.trim() },
        context: this.denialHandled(),
      }),
    );
  }
}
