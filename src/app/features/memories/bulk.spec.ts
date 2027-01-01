import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, it, expect, vi } from 'vitest';
import { of, Subject, throwError } from 'rxjs';
import { FeatureAvailabilityService } from '@core/features/feature-availability';
import { I18n } from '@core/i18n/i18n';
import { Lifecycle } from '@core/auth/lifecycle';
import { MemoriesDomain, MemoryComposerHandoff } from '@domains/memories/index';
import { DialogService } from '@shared/ui/dialog';
import { BulkPanel } from './bulk';

function fixture(bulkEnabled = true) {
  const pendingBulk = new Map([[false, 'job']]);
  const api = { recentBulk: vi.fn(), bulk: vi.fn(), bulkStatus: vi.fn(), bulkItems: vi.fn() };
  const featureState = signal<'ready' | 'error'>('ready');
  const bulkFlag = signal(bulkEnabled);
  const features = {
    state: featureState.asReadonly(),
    load: vi.fn(async () => featureState()),
    refresh: vi.fn(async () => featureState()),
    isEnabled: vi.fn((k: string) => featureState() === 'ready' && (k !== 'bulk' || bulkFlag())),
    isConfirmedDisabled: vi.fn(
      (k: string) => featureState() === 'ready' && k === 'bulk' && !bulkFlag(),
    ),
  };
  TestBed.configureTestingModule({
    providers: [
      { provide: MemoriesDomain, useValue: api },
      { provide: MemoryComposerHandoff, useValue: { pendingBulk } },
      { provide: FeatureAvailabilityService, useValue: features },
      { provide: I18n, useValue: { t: (key: string) => key, number: String } },
    ],
  });
  const make = () => TestBed.runInInjectionContext(() => new BulkPanel());
  return { api, pendingBulk, features, bulkFlag, make };
}

describe('resuming memory operations', () => {
  it('rechecks ownership and loads results without repeating the write', () => {
    const { api, make, pendingBulk } = fixture();
    api.bulkStatus.mockReturnValue(of({ id: 'job', state: 'completed' }));
    api.bulkItems.mockReturnValue(of([{ source: 'item', outcome: 'conflict' }]));
    const panel = make();
    panel.ngOnInit();
    expect(api.bulkStatus).toHaveBeenCalledWith('job');
    expect(api.bulkItems).toHaveBeenCalledWith('job', 0);
    expect(panel.outcome(panel.results()[0]?.outcome)).toBe('memories.bulkConflict');
    expect(pendingBulk.size).toBe(0);
    expect(api.bulk).not.toHaveBeenCalled();
  });
  it('rediscovers a pending job after refresh without submitting a command', () => {
    const { api, pendingBulk, make } = fixture();
    pendingBulk.clear();
    api.recentBulk.mockReturnValue(of(['pending']));
    api.bulkStatus.mockReturnValue(of({ id: 'pending', state: 'cancel-requested' }));
    const panel = make();
    panel.ngOnInit();
    expect(api.bulkStatus).toHaveBeenCalledWith('pending');
    expect(panel.running()).toBe(true);
    expect(api.bulk).not.toHaveBeenCalled();
    TestBed.inject(Lifecycle).clear();
    expect(panel.history()).toEqual([]);
  });
  it('forgets a denied job and never requests its items', () => {
    const { api, make, pendingBulk } = fixture();
    api.bulkStatus.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
    const panel = make();
    panel.ngOnInit();
    expect(pendingBulk.size).toBe(0);
    expect(panel.results()).toEqual([]);
    expect(api.bulkItems).not.toHaveBeenCalled();
  });
  it('discards a delayed response after access loss', () => {
    const { api, make } = fixture();
    const reply = new Subject();
    api.bulkStatus.mockReturnValue(reply);
    const panel = make();
    panel.ngOnInit();
    TestBed.inject(Lifecycle).clear();
    reply.next({ id: 'job', state: 'completed' });
    expect(panel.status()).toBeNull();
    expect(api.bulkItems).not.toHaveBeenCalled();
  });
  it('blocks new bulk submissions when bulk is disabled', () => {
    const { api, make } = fixture(false);
    const panel = make();
    panel.submit();
    expect(api.bulk).not.toHaveBeenCalled();
    expect(panel.io.error()).toBe('memories.bulkDisabled');
  });
  it('refreshes feature state on 409 feature.disabled without marking uncertain replay', async () => {
    const { api, features } = fixture(true);
    api.bulk.mockReturnValue({
      id: 'op-1',
      discard: vi.fn(),
      send: () =>
        throwError(
          () =>
            new HttpErrorResponse({
              status: 409,
              error: { status: 409, code: 'feature.disabled', title: 'Disabled' },
            }),
        ),
    });
    const dialog = TestBed.inject(DialogService);
    const confirmSpy = vi.spyOn(dialog, 'confirm').mockResolvedValue(true);
    const comp = TestBed.createComponent(BulkPanel);
    comp.componentRef.setInput('selection', [{ id: 'm1', version: 1, title: 'Sunset' }]);
    comp.componentInstance.action = 'softDelete';
    await comp.componentInstance.submit();
    expect(comp.componentInstance.uncertain()).toBe(false);
    expect(comp.componentInstance.io.error()).toBe('memories.bulkDisabled');
    expect(features.refresh).toHaveBeenCalledTimes(1);
    confirmSpy.mockRestore();
  });
});
