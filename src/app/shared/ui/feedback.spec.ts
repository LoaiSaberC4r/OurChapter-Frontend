import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { NoticeQueue, ToastService } from './feedback';
import { localPreview } from './cards';

describe('Transient presentation state', () => {
  it('deduplicates visible notifications, batches bursts, bounds the queue and clears on release', () => {
    const queue = new NoticeQueue();
    const sample = { key: 'first', text: 'ui-catalog.ready', tone: 'success' } as const;
    queue.show(sample, 0);
    queue.show({ ...sample, key: 'second' }, 100);
    queue.show(sample, 900);
    expect(queue.current()).toHaveLength(1);
    queue.dismiss('first');
    expect(queue.current()).toEqual([]);
    for (let i = 1; i <= 4; i++) queue.show({ ...sample, key: String(i) }, i * 1000);
    expect(queue.current().map((item) => item.key)).toEqual(['2', '3', '4']);
    queue.clear();
    expect(queue.current()).toEqual([]);
  });

  it('ToastService deduplicates by key without suppressing unrelated messages, clamps progress and supports actions', () => {
    TestBed.configureTestingModule({});
    const toasts = TestBed.inject(ToastService);
    const retry = vi.fn();

    toasts.loading('Uploading...', { key: 'upload' });
    toasts.progress('Uploading...', 140, { key: 'upload' });
    toasts.error('Network lost', { key: 'net', actionLabel: 'Retry', onAction: retry });

    expect(toasts.items()).toHaveLength(2);
    expect(toasts.items()[0]?.kind).toBe('progress');
    expect(toasts.items()[0]?.progress).toBe(100);
    expect(toasts.items()[1]?.actionLabel).toBe('Retry');

    toasts.items()[1]?.onAction?.();
    expect(retry).toHaveBeenCalledOnce();

    toasts.dismissByKey('upload');
    expect(toasts.items()).toHaveLength(1);
    toasts.clear();
    expect(toasts.items()).toEqual([]);
  });
  it('accepts only a local object URL, never external, decorated or executable URLs', () => {
    const origin = 'https://example.test';
    const valid = 'blob:https://example.test/8c86ad72-656f-465d-98f7-e4da391a857f';
    expect(localPreview(valid, origin)).toBe(valid);
    for (const unsafe of [
      'javascript:void(0)',
      'https://example.test/image.png',
      'blob:https://example.test.invalid/id',
      valid + '?test=blocked',
      valid + '#fragment',
      'data:image/png;base64,AA',
      'blob:null/item',
    ]) {
      expect(localPreview(unsafe, origin)).toBeNull();
    }
  });
});
