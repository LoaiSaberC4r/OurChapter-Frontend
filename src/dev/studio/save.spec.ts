import { afterEach, describe, expect, it, vi } from 'vitest';
import { sample } from './fixture';
import { SerialSave, type Write } from './save';
import { Playback } from './playback';

function head(version = 4) {
  return { version, design: sample(), final: false };
}
function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
afterEach(() => {
  vi.useRealTimers();
});

describe('ordered version saves', () => {
  it('debounces and serializes changes against the newly confirmed head', async () => {
    vi.useFakeTimers();
    const first = deferred<number>(),
      original = head();
    const calls: Write[] = [];
    const saver = new SerialSave(
      'book',
      original,
      async (req) => {
        calls.push(req);
        return calls.length === 1 ? first.promise : 6;
      },
      async () => head(),
    );
    saver.edit({ ...original.design, title: '1' });
    saver.edit({ ...original.design, title: '2' });
    await vi.advanceTimersByTimeAsync(449);
    expect(calls).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);
    saver.edit({ ...original.design, title: '3' });
    await vi.advanceTimersByTimeAsync(1000);
    expect(calls).toHaveLength(1);
    first.resolve(5);
    await vi.advanceTimersByTimeAsync(500);
    expect(calls.map((c) => [c.version, c.design.title])).toEqual([
      [4, '2'],
      [5, '3'],
    ]);
    expect(calls[0]?.operation).not.toBe(calls[1]?.operation);
    expect(saver.state()).toBe('saved');
  });
  it('replays an uncertain request exactly once and retains unsaved work on failure', async () => {
    const original = head();
    const send = vi.fn(async (write: Write): Promise<number> => {
      expect(write.version).toBe(original.version);
      throw { status: 0 };
    });
    const saver = new SerialSave('book', original, send, async () => head());
    saver.edit(original.design);
    await saver.flush();
    await saver.flush();
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[0]?.[0]).toBe(send.mock.calls[1]?.[0]);
    expect(saver.state()).toBe('failed');
    expect(saver.draft()).toEqual(original.design);
  });
  it('does not silently overwrite a conflict and guards final heads', async () => {
    const original = head(),
      remote = head(5);
    const send = vi.fn(async (): Promise<number> => {
      throw { status: 409 };
    });
    const saver = new SerialSave('book', original, send, async () => remote);
    saver.edit({ ...original.design, title: 'local' });
    await saver.flush();
    expect(saver.state()).toBe('conflict');
    expect(saver.draft()?.title).toBe('local');
    expect(saver.remote()).toEqual(remote);
    expect(saver.edit(remote.design)).toBe(false);
    expect(saver.resolve('discard')).toBe(true);
    expect(saver.head()).toEqual(remote);
    expect(send).toHaveBeenCalledTimes(1);
    const locked = new SerialSave('book', { ...original, final: true }, send, async () => remote);
    expect(locked.edit(original.design)).toBe(false);
  });
  it('clears data on access loss, including the race against an in-flight receipt', async () => {
    const gate = deferred<number>(),
      original = head();
    const saver = new SerialSave(
      'book',
      original,
      () => gate.promise,
      async () => head(),
    );
    saver.edit(original.design);
    const task = saver.flush();
    saver.clear();
    gate.resolve(5);
    await task;
    expect(saver.state()).toBe('denied');
    expect(saver.draft()).toBeNull();
    expect(saver.head()).toBeNull();
    const rejected = new SerialSave(
      'book',
      original,
      async () => {
        throw { status: 404 };
      },
      async () => head(),
    );
    rejected.edit(original.design);
    await rejected.flush();
    expect(rejected.draft()).toBeNull();
  });
  it('requires a ready, matching, unexpired format preview and preserves the page array', async () => {
    const original = head(),
      requests: Write[] = [];
    const saver = new SerialSave(
      'book',
      original,
      async (req) => {
        requests.push(req);
        return 5;
      },
      async () => head(),
    );
    const preview = {
      book: 'book',
      version: 4,
      id: crypto.randomUUID(),
      size: 'A5' as const,
      landscape: true,
      until: 100,
      state: 'ready',
    };
    expect(saver.edit({ ...original.design, size: 'square' })).toBe(false);
    for (const change of [{ book: 'other' }, { version: 3 }, { state: 'pending' }, { until: 99 }])
      expect(saver.resize({ ...preview, ...change }, 99)).toBe(false);
    expect(saver.resize(preview, 99)).toBe(true);
    expect(saver.edit(original.design)).toBe(false);
    await saver.flush();
    expect(requests[0]?.design.pages).toEqual(original.design.pages);
    expect(requests[0]?.layoutPreview).toBe(preview.id);
  });
  it('holds a remote version while dirty and requires explicit rebase', async () => {
    const original = head(),
      saved = vi.fn(async () => 8);
    const saver = new SerialSave('book', original, saved, async () => head(7));
    saver.edit({ ...original.design, title: 'local' });
    await saver.changed(7);
    expect(saved).not.toHaveBeenCalled();
    expect(saver.state()).toBe('conflict');
    expect(saver.resolve('keep')).toBe(true);
    await saver.flush();
    expect(saver.head()?.version).toBe(8);
    expect(saver.head()?.design.title).toBe('local');
  });
});

it('keeps playback exclusive, resumes only an active bed and cancels late playback', async () => {
  const track = () => ({
    paused: true,
    currentTime: 2,
    pause() {
      this.paused = true;
    },
    async play() {
      this.paused = false;
    },
  });
  const bed = track(),
    page = track(),
    player = new Playback(bed);
  await player.play(page);
  page.pause();
  await player.ended(page);
  expect(bed.paused).toBe(true);
  await player.play(bed);
  await player.play(page);
  expect(bed.paused).toBe(true);
  page.pause();
  await player.ended(page);
  expect(bed.paused).toBe(false);
  const gate = deferred<void>();
  const pending = track();
  pending.play = async () => {
    await gate.promise;
    pending.paused = false;
  };
  const result = player.play(pending);
  player.stop();
  gate.resolve();
  await result;
  expect(pending.paused).toBe(true);
  expect(bed.paused).toBe(true);
  expect(bed.currentTime).toBe(0);
});
