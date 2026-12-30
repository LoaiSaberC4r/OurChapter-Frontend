import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { API_BASE } from '@core/config/config';
import { apiInterceptor } from '@core/http/api-interceptor';
import { CategoriesDomain } from './categories-api';
import {
  CATEGORY_ICON_KEYS,
  hasDuplicateCategoryName,
  normalizeCategoryKey,
  reorderList,
  type CategoryModel,
} from './categories-models';

const base = 'https://private.example/api/v1';

const sampleCategories: CategoryModel[] = [
  {
    id: 'cat-1',
    name: 'Travel',
    image: null,
    position: 0,
    hidden: false,
    version: 1,
    icon: 'plane',
    color: '#725448',
    description: null,
    isDefault: true,
    representative: '/api/v1/categories/default-image',
    memoryCount: 3,
  },
  {
    id: 'cat-2',
    name: 'أيامنا',
    image: null,
    position: 1,
    hidden: false,
    version: 2,
    icon: 'heart',
    color: '#c86d51',
    description: null,
    isDefault: false,
    representative: '/api/v1/categories/default-image',
    memoryCount: 1,
  },
];

describe('CategoriesDomain & helpers', () => {
  let http: HttpTestingController;
  let domain: CategoriesDomain;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: API_BASE, useValue: base },
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    domain = TestBed.inject(CategoriesDomain);
  });

  afterEach(() => {
    http.verify();
  });

  it('normalizes Arabic Alef/diacritics and whitespace for duplicate detection', () => {
    expect(normalizeCategoryKey('  أَيّامُنا  ')).toBe(normalizeCategoryKey('ايامنا'));
    expect(hasDuplicateCategoryName(sampleCategories, '  travel ')).toBe(true);
    expect(hasDuplicateCategoryName(sampleCategories, 'ايامنا')).toBe(true);
    expect(hasDuplicateCategoryName(sampleCategories, 'Travel', 'cat-1')).toBe(false);
    expect(hasDuplicateCategoryName(sampleCategories, 'Family')).toBe(false);
  });

  it('reorders arrays without mutating the source array', () => {
    const src = ['a', 'b', 'c'];
    expect(reorderList(src, 2, 0)).toEqual(['c', 'a', 'b']);
    expect(reorderList(src, 0, 2)).toEqual(['b', 'c', 'a']);
    expect(src).toEqual(['a', 'b', 'c']);
  });

  it('includes all 20 backend seeded category icon identifiers', () => {
    const seededIcons = [
      'heart',
      'ring',
      'wedding',
      'island',
      'cake',
      'calendar-heart',
      'plane',
      'coffee',
      'mountain',
      'gift',
      'party',
      'family',
      'users',
      'utensils',
      'sparkles',
      'sun',
      'trophy',
      'home',
      'smile',
      'camera',
    ];
    for (const icon of seededIcons) {
      expect(CATEGORY_ICON_KEYS).toContain(icon);
    }
  });

  it('calls reorder, impact, reset, and softDelete with exact backend contracts', async () => {
    const reorderPromise = firstValueFrom(
      domain.reorder([
        { id: 'cat-2', version: 2 },
        { id: 'cat-1', version: 1 },
      ]),
    );
    const reorderReq = http.expectOne(base + '/categories/reorder');
    expect(reorderReq.request.method).toBe('PUT');
    expect(reorderReq.request.body).toEqual({
      items: [
        { id: 'cat-2', version: 2 },
        { id: 'cat-1', version: 1 },
      ],
    });
    reorderReq.flush([sampleCategories[1], sampleCategories[0]]);
    expect((await reorderPromise).map((c) => c.id)).toEqual(['cat-2', 'cat-1']);

    const impactPromise = firstValueFrom(domain.impact('cat-1'));
    const impactReq = http.expectOne(base + '/categories/cat-1/impact');
    expect(impactReq.request.method).toBe('GET');
    impactReq.flush({
      id: 'cat-1',
      affectedMemories: 3,
      exclusiveMemories: 1,
      replacementRequired: true,
    });
    expect(await impactPromise).toMatchObject({ replacementRequired: true, exclusiveMemories: 1 });

    const resetPromise = firstValueFrom(domain.reset('cat-1', 3));
    const resetReq = http.expectOne(base + '/categories/cat-1/reset?version=3');
    expect(resetReq.request.method).toBe('POST');
    resetReq.flush({ id: 'cat-1', version: 4 });
    expect(await resetPromise).toEqual({ id: 'cat-1', version: 4 });

    const deletePromise = firstValueFrom(domain.softDelete('cat-1', 4, 'cat-2'));
    const deleteReq = http.expectOne(base + '/deleted');
    expect(deleteReq.request.method).toBe('POST');
    expect(deleteReq.request.body).toEqual({
      kind: 'category',
      target: 'cat-1',
      version: 4,
      replacement: 'cat-2',
    });
    deleteReq.flush({ id: 'del-1', version: 1 });
    expect(await deletePromise).toEqual({ id: 'del-1', version: 1 });
  });
});
