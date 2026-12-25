import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { PhotoUploadController } from './photo-controller';
import type { MediaDomain, PhotoUploadTask } from './media-facade';

describe('PhotoUploadController', () => {
  it('rejects unsupported file types without initiating an upload', () => {
    const media = {
      startPhotoUpload: vi.fn(),
      createLocalPreview: vi.fn(),
    } as unknown as MediaDomain;
    const ctrl = new PhotoUploadController(media);
    const badFile = new File(['hello'], 'note.txt', { type: 'text/plain' });
    ctrl.pick([badFile], 'staged');
    expect(ctrl.status()).toBe('failed');
    expect(ctrl.errorCode()).toBe('media.unsupported');
    expect(ctrl.readyAssetId()).toBeNull();
    expect(media.startPhotoUpload).not.toHaveBeenCalled();
  });

  it('tracks uploading progress, ready asset ID, and releases preview URL on dispose', () => {
    const state = signal<'uploading' | 'processing' | 'ready' | 'duplicate' | 'cancelled'>(
      'uploading',
    );
    const received = signal(50);
    const failure = signal<string | undefined>(undefined);
    const disposeTask = vi.fn();
    const fakeTask = {
      state: state.asReadonly(),
      received: received.asReadonly(),
      failure: failure.asReadonly(),
      size: 100,
      get assetId() {
        return state() === 'ready' ? 'asset-123' : state() === 'duplicate' ? 'dup-456' : undefined;
      },
      get canCancel() {
        return state() === 'uploading';
      },
      get canRetryProcessing() {
        return false;
      },
      pause: vi.fn(),
      resume: vi.fn(),
      cancel: vi.fn(async () => state.set('cancelled')),
      retryProcessing: vi.fn(),
      check: vi.fn(),
      dispose: disposeTask,
    } as unknown as PhotoUploadTask;

    const releasePreview = vi.fn();
    const media = {
      startPhotoUpload: vi.fn(() => fakeTask),
      createLocalPreview: vi.fn(() => ({
        url: 'blob:https://oc.example.test/1',
        release: releasePreview,
      })),
    } as unknown as MediaDomain;

    const ctrl = new PhotoUploadController(media);
    const photo = new File([new Uint8Array(100)], 'couple.png', { type: 'image/png' });
    ctrl.pick([photo], 'shared');

    expect(media.startPhotoUpload).toHaveBeenCalledWith(photo, 'shared');
    expect(ctrl.status()).toBe('uploading');
    expect(ctrl.percent()).toBe(50);
    expect(ctrl.readyAssetId()).toBeNull();

    state.set('processing');
    expect(ctrl.percent()).toBeNull();
    expect(ctrl.inProgress()).toBe(true);

    state.set('ready');
    expect(ctrl.percent()).toBe(100);
    expect(ctrl.readyAssetId()).toBe('asset-123');
    expect(ctrl.inProgress()).toBe(false);

    ctrl.dispose();
    expect(releasePreview).toHaveBeenCalledOnce();
    expect(ctrl.previewUrl()).toBe('');
  });
});
