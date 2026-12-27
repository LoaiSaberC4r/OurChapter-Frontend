import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { describe, it, expect, vi } from 'vitest';
import { of, Subject, throwError } from 'rxjs';
import { I18n } from '@core/i18n/i18n';
import { Lifecycle } from '@core/auth/lifecycle';
import { MemoriesDomain, MemoryComposerHandoff } from '@domains/memories/index';
import { BulkPanel } from './bulk';

function fixture() {
  const pendingBulk = new Map([[false, 'job']]);
  const api = { recentBulk: vi.fn(), bulk: vi.fn(), bulkStatus: vi.fn(), bulkItems: vi.fn() };
  TestBed.configureTestingModule({
    providers: [
      { provide: MemoriesDomain, useValue: api },
      { provide: MemoryComposerHandoff, useValue: { pendingBulk } },
      { provide: I18n, useValue: { t: (key: string) => key, number: String } },
    ],
  });
  const make = () => TestBed.runInInjectionContext(() => new BulkPanel());
  return { api, pendingBulk, make };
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
});
