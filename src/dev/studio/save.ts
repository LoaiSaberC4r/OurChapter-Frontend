import { signal } from '@angular/core';
import { generateUuid } from '@shared/utils/uuid';
import type { Design, Head, Size } from './design';
import { parseDesign } from './design';

export type Write = { version: number; operation: string; design: Design; layoutPreview?: string };
export type SaveStatus = 'dirty' | 'saving' | 'saved' | 'failed' | 'conflict' | 'denied';
type Preview = {
  book: string;
  version: number;
  state: string;
  id: string;
  size: Size;
  landscape: boolean;
  until: number;
};
export function statusOf(value: unknown): number {
  if (value && typeof value === 'object' && 'status' in value && typeof value.status === 'number')
    return value.status;
  return -1;
}
export function denied(error: unknown) {
  return [401, 403, 404, 410].includes(statusOf(error));
}

// One instance per open book. Retries keep the original immutable request and operation UUID.
export class SerialSave {
  readonly state = signal<SaveStatus>('saved');
  readonly head = signal<Head | null>(null);
  readonly draft = signal<Design | null>(null);
  readonly remote = signal<Head | null>(null);
  private running = false;
  private timer?: ReturnType<typeof setTimeout>;
  private generation = 0;
  private uncertain?: Write;
  private layoutPreview?: string;
  private queuedHint = 0;
  constructor(
    readonly book: string,
    initial: Head,
    private readonly send: (request: Write) => Promise<number>,
    private readonly read: () => Promise<Head>,
    private readonly delay = 450,
  ) {
    this.replace(initial);
  }
  edit(design: Design) {
    const head = this.head();
    if (
      !head ||
      head.final ||
      this.state() === 'conflict' ||
      this.state() === 'failed' ||
      this.layoutPreview
    )
      return false;
    if (
      head.design.pages.length &&
      (head.design.size !== design.size || head.design.landscape !== design.landscape)
    )
      return false;
    this.draft.set(design);
    if (!this.running) {
      this.state.set('dirty');
      this.schedule();
    }
    return true;
  }
  resize(preview: Preview, now: number) {
    const h = this.head();
    if (
      !h ||
      h.final ||
      this.state() !== 'saved' ||
      preview.state !== 'ready' ||
      preview.book !== this.book ||
      preview.version !== h.version ||
      !Number.isFinite(preview.until) ||
      preview.until <= now ||
      !preview.id
    )
      return false;
    this.draft.set({ ...h.design, size: preview.size, landscape: preview.landscape });
    this.layoutPreview = preview.id;
    this.state.set('dirty');
    this.schedule();
    return true;
  }
  private schedule() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), this.delay);
  }
  async flush() {
    clearTimeout(this.timer);
    const head = this.head(),
      draft = this.draft();
    if (this.running || !head || head.final || !draft || this.state() !== 'dirty') return;
    this.running = true;
    this.state.set('saving');
    const generation = this.generation;
    let request: Write | undefined;
    try {
      request = {
        version: head.version,
        operation: generateUuid(),
        design: parseDesign(draft),
        ...(this.layoutPreview ? { layoutPreview: this.layoutPreview } : {}),
      };
      let version: number;
      try {
        version = await this.send(request);
      } catch (error) {
        if (this.generation !== generation) return;
        if (statusOf(error) !== 0 && statusOf(error) !== 503 && statusOf(error) !== 504)
          throw error;
        this.uncertain = request;
        version = await this.send(request);
      }
      if (this.generation !== generation) return;
      if (version !== head.version + 1) throw new Error('receipt.version');
      this.head.set({ design: draft, version, final: false });
      this.layoutPreview = undefined;
      this.uncertain = undefined;
      this.state.set(this.draft() === draft ? 'saved' : 'dirty');
    } catch (error) {
      if (this.generation !== generation) return;
      if (denied(error)) {
        this.clear();
        return;
      }
      if (statusOf(error) === 409) {
        this.state.set('conflict');
        await this.review();
      } else this.state.set('failed');
    } finally {
      if (generation === this.generation) {
        this.running = false;
        if (this.queuedHint > 0) {
          const hint = this.queuedHint;
          this.queuedHint = 0;
          await this.changed(hint);
        }
        if (this.state() === 'dirty') this.schedule();
      }
    }
  }
  async changed(version: number) {
    const current = this.head();
    if (!current || current.version >= version) return;
    if (this.running) {
      this.queuedHint = Math.max(this.queuedHint, version);
      return;
    }
    const generation = this.generation;
    try {
      const next = await this.read();
      if (
        generation !== this.generation ||
        next.version < version ||
        next.version <= (this.head()?.version ?? 0)
      )
        return;
      if (this.running) {
        this.queuedHint = Math.max(this.queuedHint, version);
        return;
      }
      if (this.state() === 'saved') this.replace(next);
      else {
        clearTimeout(this.timer);
        this.state.set('conflict');
        this.remote.set(next);
      }
    } catch (error) {
      if (generation === this.generation && denied(error)) this.clear();
      else if (generation === this.generation) this.state.set('failed');
    }
  }
  async review() {
    const generation = this.generation;
    if (!this.head() || !['failed', 'conflict'].includes(this.state())) return;
    try {
      const committed = await this.read();
      if (generation !== this.generation) return;
      if (committed.version >= (this.remote()?.version ?? 0)) this.remote.set(committed);
      this.state.set('conflict');
    } catch (error) {
      if (generation === this.generation && denied(error)) this.clear();
    }
  }
  resolve(choice: 'discard' | 'keep') {
    const remote = this.remote(),
      local = this.draft();
    if (!remote || !local || this.state() !== 'conflict' || this.running) return false;
    if (
      choice === 'keep' &&
      (remote.final ||
        this.layoutPreview ||
        local.size !== remote.design.size ||
        local.landscape !== remote.design.landscape)
    )
      return false;
    this.replace(remote);
    if (choice === 'keep') this.edit(local);
    return true;
  }
  private replace(head: Head) {
    this.generation++;
    clearTimeout(this.timer);
    this.queuedHint = 0;
    this.layoutPreview = undefined;
    this.uncertain = undefined;
    this.head.set(head);
    this.remote.set(null);
    this.draft.set(head.design);
    this.state.set('saved');
  }
  clear() {
    this.generation++;
    clearTimeout(this.timer);
    this.queuedHint = 0;
    this.uncertain = undefined;
    this.layoutPreview = undefined;
    this.head.set(null);
    this.draft.set(null);
    this.remote.set(null);
    this.state.set('denied');
  }
}
