import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { Subject, of } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { PrivateRequests } from './private-requests';

describe('private requests', () => {
  it('retires replaced reads and cancels a nested next page on access loss', () => {
    const clear = vi.fn(),
      accept = vi.fn();
    const io = TestBed.runInInjectionContext(() => new PrivateRequests(clear));
    const old = new Subject<string>(),
      second = new Subject<string>();
    io.read(old, accept);
    io.read(of(1), () => io.read(second, accept));
    old.next('stale');
    expect(io.loading()).toBe(true);
    TestBed.inject(Lifecycle).clear();
    second.next('stale');
    expect(accept).not.toHaveBeenCalled();
    expect(clear).toHaveBeenCalledOnce();
    expect(io.loading()).toBe(false);
  });
  it('prevents a concurrent write and does not replay after an error', () => {
    const io = TestBed.runInInjectionContext(() => new PrivateRequests(vi.fn()));
    const submit = new Subject<number>(),
      accept = vi.fn();
    io.write(submit, accept);
    io.write(of(2), accept);
    expect(io.busy()).toBe(true);
    submit.error(new Error());
    expect(io.busy()).toBe(false);
    expect(accept).not.toHaveBeenCalled();
    expect(io.error()).toBe('errors.failed');
  });
});
