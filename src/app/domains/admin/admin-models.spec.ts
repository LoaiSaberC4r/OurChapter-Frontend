import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { API_BASE } from '@core/config/config';
import { HANDLE_DENIAL } from '@core/http/api-context';
import {
  formatStorageBytes,
  PNG_DATA_URI_PREFIX,
  validateStaticPngBytes,
} from '@shared/utils/catalog-artwork';
import { AdminDomain } from './admin-api';
import {
  parseCategoryDefinition,
  parseFeatureSetting,
  parseTemplateCanvas,
  parseThemePalette,
  serializeCategoryDefinition,
  serializeFeatureSetting,
  serializeTemplateCanvas,
  serializeThemePalette,
  validateTemplateCanvas,
} from './admin-models';
import { AdminCatalogDomain } from './catalog-api';

const base = 'https://oc.example.test/api/v1';

// Minimal valid 1x1 static 8-bit RGB PNG (IHDR + IDAT + IEND only).
const VALID_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

function decodeBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

describe('Admin catalog definitions, artwork validation & domain requests (ET-03 / ET-05)', () => {
  let admin: AdminDomain;
  let catalog: AdminCatalogDomain;
  let server: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE, useValue: base },
      ],
    });
    admin = TestBed.inject(AdminDomain);
    catalog = TestBed.inject(AdminCatalogDomain);
    server = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    server.verify();
  });

  it('validates static PNG artwork mirroring backend CatalogArtwork rules', () => {
    const valid = validateStaticPngBytes(decodeBase64(VALID_PNG_BASE64));
    expect(valid.ok).toBe(true);
    expect(valid.width).toBe(1);
    expect(valid.height).toBe(1);
    expect(valid.dataUri?.startsWith(PNG_DATA_URI_PREFIX)).toBe(true);

    expect(validateStaticPngBytes(new Uint8Array([1, 2, 3, 4])).error).toBe('not-png');

    // Corrupt a CRC byte inside the valid PNG.
    const corrupted = decodeBase64(VALID_PNG_BASE64);
    corrupted[corrupted.length - 1] = (corrupted[corrupted.length - 1] ?? 0) ^ 0xff;
    expect(validateStaticPngBytes(corrupted).error).toBe('corrupt');

    expect(formatStorageBytes(0, 'en')).toBe('0 B');
    expect(formatStorageBytes(1536, 'en')).toBe('1.5 KB');
  });

  it('preserves category artwork and unknown properties across parse/serialize cycles', () => {
    const artwork = `${PNG_DATA_URI_PREFIX}${VALID_PNG_BASE64}`;
    const original = JSON.stringify({
      icon: 'calendar-heart',
      color: '#E76F81',
      description: 'Anniversaries',
      artwork,
      customMetadata: { order: 6 },
    });
    const parsed = parseCategoryDefinition(original);
    expect(parsed.icon).toBe('calendar-heart');
    expect(parsed.artwork).toBe(artwork);
    expect(parsed.extra).toEqual({ customMetadata: { order: 6 } });

    const serialized = serializeCategoryDefinition({
      ...parsed,
      description: 'Updated description',
    });
    const reparsed = JSON.parse(serialized ?? '{}') as Record<string, unknown>;
    expect(reparsed['artwork']).toBe(artwork);
    expect(reparsed['icon']).toBe('calendar-heart');
    expect(reparsed['description']).toBe('Updated description');
    expect(reparsed['customMetadata']).toEqual({ order: 6 });
  });

  it('validates template canvas definitions and rejects private media references or external URLs', () => {
    const safeTemplate = parseTemplateCanvas(
      JSON.stringify({
        width: 800,
        height: 1120,
        background: '#FFF5E3',
        elements: [
          {
            id: '10000000-0000-4000-9000-000000000010',
            kind: 'placeholder',
            x: 60,
            y: 60,
            width: 680,
            height: 600,
            layer: 1,
          },
        ],
      }),
    );
    if (!safeTemplate) throw new Error('Expected parsed template');
    expect(validateTemplateCanvas(safeTemplate)).toBeNull();
    const out = serializeTemplateCanvas(safeTemplate);
    expect((JSON.parse(out) as { elements: unknown[] }).elements).toHaveLength(1);

    const unsafe = {
      ...safeTemplate,
      elements: [
        {
          id: '10000000-0000-4000-9000-000000000011',
          kind: 'text' as const,
          x: 40,
          y: 40,
          width: 300,
          height: 80,
          layer: 2,
          extra: { media: 'private-id', link: 'https://evil.example/image.png' },
        },
      ],
    };
    expect(validateTemplateCanvas(unsafe)).toBe('forbidden-private-ref');

    const palette = parseThemePalette(
      JSON.stringify({ background: '#FFF5E3', text: '#794B36', font: 'serif', extraKey: 1 }),
    );
    expect(JSON.parse(serializeThemePalette(palette))).toEqual({
      background: '#FFF5E3',
      text: '#794B36',
      font: 'serif',
      extraKey: 1,
    });

    const setting = parseFeatureSetting(JSON.stringify({ key: 'generation', enabled: false }));
    if (!setting) throw new Error('Expected parsed setting');
    expect(setting.key).toBe('generation');
    expect(setting.enabled).toBe(false);
    expect(JSON.parse(serializeFeatureSetting({ ...setting, enabled: true }))).toEqual({
      key: 'generation',
      enabled: true,
    });
  });

  it('sends HANDLE_DENIAL and exact contracts for account suspension, permissions, and catalog updates', async () => {
    const suspendCall = firstValueFrom(admin.setAccountSuspension('acc-1', true));
    const suspendReq = server.expectOne(`${base}/admin/accounts/acc-1/suspension?suspended=true`);
    expect(suspendReq.request.method).toBe('PUT');
    expect(suspendReq.request.context.get(HANDLE_DENIAL)).toBe(true);
    suspendReq.flush(null);
    await suspendCall;

    const permsCall = firstValueFrom(
      admin.assignAccountPermissions('acc-2', {
        permissions: ['permissions.manage', 'catalog.manage'],
        version: 'ver-7',
      }),
    );
    const permsReq = server.expectOne(`${base}/admin/accounts/acc-2/permissions`);
    expect(permsReq.request.method).toBe('PUT');
    expect(permsReq.request.context.get(HANDLE_DENIAL)).toBe(true);
    expect(permsReq.request.body).toEqual({
      permissions: ['permissions.manage', 'catalog.manage'],
      version: 'ver-7',
    });
    permsReq.flush({ permissions: ['permissions.manage', 'catalog.manage'], version: 'ver-8' });
    expect((await permsCall).version).toBe('ver-8');

    const catalogCall = firstValueFrom(
      catalog.update('cat-1', {
        kind: 'category',
        english: 'Wedding',
        arabic: 'الفرح',
        definition: JSON.stringify({ icon: 'wedding', color: '#E76F81' }),
        published: true,
        version: 3,
        rightsConfirmed: true,
      }),
    );
    const catalogReq = server.expectOne(`${base}/admin/catalog/cat-1`);
    expect(catalogReq.request.method).toBe('PUT');
    expect(catalogReq.request.context.get(HANDLE_DENIAL)).toBe(true);
    expect(catalogReq.request.body.rightsConfirmed).toBe(true);
    expect(catalogReq.request.body.version).toBe(3);
    catalogReq.flush({
      id: 'cat-1',
      kind: 'category',
      english: 'Wedding',
      arabic: 'الفرح',
      definition: JSON.stringify({ icon: 'wedding', color: '#E76F81' }),
      version: 4,
      published: true,
    });
    expect((await catalogCall).version).toBe(4);
  });
});
