import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { API_BASE } from '@core/config/config';
import { HANDLE_DENIAL } from '@core/http/api-context';
import {
  catalogLabel,
  CoupleDomain,
  diffSpaceChanges,
  hasPublishedDefaultCategories,
  publishedSpaceThemes,
  type CatalogItemModel,
  type SpaceDetailsModel,
} from './index';

const base = 'https://oc.example.test/api/v1';

describe('CoupleDomain', () => {
  let domain: CoupleDomain;
  let server: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE, useValue: base },
      ],
    });
    domain = TestBed.inject(CoupleDomain);
    server = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    server.verify();
  });

  it('computes exact field-level differences for 409 version conflicts', () => {
    const remote: SpaceDetailsModel = {
      id: '10000000-0000-4000-9000-000000000003',
      name: 'Partner Updated Name',
      photoId: '10000000-0000-4000-9000-000000000009',
      since: '2020-02-29',
      engagement: null,
      wedding: null,
      specialDate: null,
      story: 'Server story',
      theme: null,
      color: '#725448',
      active: true,
      version: 3,
      partners: ['a', 'b'],
    };
    const diffs = diffSpaceChanges(
      {
        name: 'My Draft Name',
        photo: remote.photoId,
        since: '2020-02-29',
        story: 'My draft story',
        color: '#725448',
        version: 2,
      },
      remote,
    );
    expect(diffs).toEqual([
      { field: 'name', draft: 'My Draft Name', server: 'Partner Updated Name' },
      { field: 'story', draft: 'My draft story', server: 'Server story' },
    ]);
  });

  it('filters published categories and space themes with bilingual labels', () => {
    const items: CatalogItemModel[] = [
      {
        id: '1',
        kind: 'category',
        english: 'Trips',
        arabic: 'رحلات',
        definition: null,
        version: 1,
        published: true,
      },
      {
        id: '2',
        kind: 'space-theme',
        english: 'Warm Linen',
        arabic: 'كتان دافئ',
        definition: null,
        version: 1,
        published: true,
      },
      {
        id: '3',
        kind: 'space-theme',
        english: 'Retired',
        arabic: 'متقاعد',
        definition: null,
        version: 1,
        published: false,
      },
      {
        id: '4',
        kind: 'theme',
        english: 'Romantic Book Theme',
        arabic: 'ثيم كتاب رومانسي',
        definition: null,
        version: 1,
        published: true,
      },
    ];
    expect(hasPublishedDefaultCategories(items)).toBe(true);
    const themes = publishedSpaceThemes(items);
    expect(themes).toHaveLength(1);
    expect(themes[0]?.kind).toBe('space-theme');
    const first = themes[0];
    if (!first) throw new Error('expected published theme');
    expect(catalogLabel(first, 'ar')).toBe('كتان دافئ');
    expect(catalogLabel(first, 'en')).toBe('Warm Linen');
  });

  it('opts invitation respond/resend/cancel into HANDLE_DENIAL', async () => {
    const accept = domain.acceptInvitation('opaque-token');
    const req = server.expectOne(base + '/invitations/accept');
    expect(req.request.context.get(HANDLE_DENIAL)).toBe(true);
    expect(req.request.body).toEqual({ token: 'opaque-token' });
    req.flush(null);
    await expect(accept).resolves.toBeNull();
  });
});
