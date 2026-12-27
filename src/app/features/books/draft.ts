import { present } from './model';
import { computed, inject, signal } from '@angular/core';
import { LiveResource } from '@core/realtime/live-resource';
import type { CommandTicket } from '@core/operations/commands';
import { Surface } from './base';
import { type Design, type Schema, upgrade, reconcile, same } from './model';
type Book = Schema['BookView'];
type Pending = { ticket: CommandTicket<Schema['Receipt']>; snapshot: Design; retried: boolean };
export abstract class Draft extends Surface {
  readonly live = inject(LiveResource);
  readonly work = signal<Design | null>(null);
  readonly pending = signal<Pending | null>(null);
  readonly blocked = signal(false);
  readonly conflict = signal<Book | null>(null);
  readonly answers = signal<Record<string, 'mine' | 'other'>>({});
  readonly merge = computed(() =>
    this.conflict() && this.work() && this.book()
      ? reconcile(
          upgrade(present(this.book()).design),
          present(this.work()),
          upgrade(present(this.conflict()).design),
          this.answers(),
        )
      : null,
  );
  readonly unresolved = computed(
    () => this.merge()?.conflicts.some((k) => !this.answers()[k]) ?? false,
  );
  readonly past = signal<Design[]>([]);
  readonly future = signal<Design[]>([]);
  readonly dirty = signal(false);
  readonly loadingSave = signal(false);
  private refreshDue = false;
  private timer?: ReturnType<typeof setTimeout>;
  private lastText = 0;
  private after?: () => void;
  constructor() {
    super();
    this.read(() => {
      const b = present(this.book());
      this.work.set(upgrade(b.design));
      this.onLoaded(b);
      void this.live.follow(
        { kind: 'book', id: this.id, version: +b.version },
        async (version) => {
          this.refresh();
          return version;
        },
        () => this.deny(),
      );
    });
  }
  protected abstract onLoaded(book: Book): void;
  private deny() {
    this.inactive.set(true);
    this.book.set(null);
    this.clear();
    this.io.error.set('errors.unavailable');
  }
  override clear() {
    clearTimeout(this.timer);
    this.work.set(null);
    this.pending()?.ticket.discard();
    this.pending.set(null);
    this.past.set([]);
    this.future.set([]);
    this.conflict.set(null);
    this.dirty.set(false);
    this.after = undefined;
    this.live.stop();
  }
  edit(next: Design, typing = false) {
    const prior = this.work();
    if (!prior || this.book()?.final || this.conflict() || this.inactive()) return;
    const now = Date.now();
    if (!typing || now - this.lastText > 750) this.past.update((v) => [...v.slice(-39), prior]);
    this.lastText = typing ? now : 0;
    this.future.set([]);
    this.stage(next);
  }
  undo(redo = false) {
    const from = redo ? this.future : this.past,
      to = redo ? this.past : this.future,
      next = from().at(-1);
    if (!next || this.conflict() || this.book()?.final) return;
    to.update((all) => [...all, present(this.work())]);
    from.update((all) => all.slice(0, -1));
    this.lastText = 0;
    this.stage(next);
  }
  private stage(d: Design) {
    this.work.set(d);
    this.dirty.set(true);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.save(), 700);
  }
  flush(run: () => void) {
    if (this.inactive() || this.conflict() || this.blocked()) return;
    if (this.dirty() || this.pending()) {
      this.after = run;
      this.save();
    } else run();
  }
  save() {
    clearTimeout(this.timer);
    const b = this.book(),
      d = this.work();
    if (this.io.busy() && !this.pending() && this.dirty() && !this.inactive()) {
      this.timer = setTimeout(() => this.save(), 300);
      return;
    }
    if (
      !b ||
      !d ||
      b.final ||
      this.conflict() ||
      this.io.busy() ||
      this.blocked() ||
      this.pending() ||
      !this.dirty()
    )
      return;
    const { pages: before, ...meta } = b.design,
      { pages: after, ...changed } = d;
    const edits = after.filter((p, i) => p !== before[i] && !same(p, before[i]));
    const single =
      before.length === after.length &&
      edits.length === 1 &&
      same(meta, changed) &&
      before.every((p, i) => p.id === after[i]?.id);
    const path = { id: this.id },
      version = b.version;
    const ticket = single
      ? this.commands.prepare('PUT /api/v1/books/{id}/pages', {
          path,
          body: { page: present(edits[0]), position: after.indexOf(present(edits[0])), version },
        })
      : this.commands.prepare('PUT /api/v1/books/{id}/canvas', {
          path,
          body: { version, design: d },
        });
    this.pending.set({ snapshot: d, ticket, retried: false });
    this.transmit();
  }
  retrySave() {
    if (this.io.busy()) return;
    this.blocked.set(false);
    if (this.pending()) this.transmit();
    else this.refresh(true);
  }
  private transmit() {
    const pending = present(this.pending());
    this.loadingSave.set(true);
    this.io.write(
      pending.ticket.send(),
      (receipt) => {
        this.loadingSave.set(false);
        this.pending.set(null);
        if (
          receipt.id !== this.id ||
          +present(this.book()).version + 1 !== Number(receipt.version)
        ) {
          this.refresh();
          return;
        }
        this.book.update((b) => ({
          ...present(b),
          design: pending.snapshot,
          version: present(receipt.version),
        }));
        this.dirty.set(pending.snapshot !== this.work());
        queueMicrotask(() => {
          if (this.refreshDue) this.refresh();
          else this.proceed();
        });
      },
      (err) => {
        this.loadingSave.set(false);
        this.after = undefined;
        if (!pending.retried && (err.status === 0 || err.status >= 500)) {
          pending.retried = true;
          this.blocked.set(true);
          return;
        }
        this.pending.set(null);
        if (err.status === 409) {
          this.refresh();
          return;
        }
        if ([401, 403, 404].includes(err.status)) {
          this.deny();
          return;
        }
        this.blocked.set(true);
      },
    );
  }
  private proceed() {
    if (this.dirty()) this.save();
    else if (this.after) {
      const f = this.after;
      this.after = undefined;
      f();
    }
  }
  refresh(resume = false) {
    if (this.loadingSave() || this.pending()) {
      this.refreshDue = true;
      return;
    }
    if (this.inactive()) return;
    this.refreshDue = false;
    this.io.read(
      this.api.request('GET /api/v1/books/{id}', { path: { id: this.id } }),
      (incoming) => {
        const b = this.book();
        if (!b || incoming.id !== this.id || +incoming.version < +b.version) return;
        if (this.loadingSave() || this.pending()) {
          this.refreshDue = true;
          return;
        }
        // A receipt can omit server defaults. A same-version refresh must still
        // detect withdrawals, which do not advance the document version.
        if (
          +incoming.version === +b.version &&
          same(visibility(b.design), visibility(incoming.design))
        ) {
          if (this.dirty() || resume || this.after) this.proceed();
          return;
        }
        this.past.set([]);
        this.future.set([]);
        this.answers.set({});
        if (this.dirty()) {
          this.after = undefined;
          const merged = reconcile(
            upgrade(b.design),
            present(this.work()),
            upgrade(incoming.design),
          );
          if (incoming.version === b.version) {
            this.deny();
            return;
          }
          if (incoming.final || merged.conflicts.length) {
            this.conflict.set(incoming);
            return;
          }
          this.book.set(incoming);
          this.conflict.set(null);
          this.stage(merged.design);
        } else {
          this.book.set(incoming);
          this.work.set(upgrade(incoming.design));
          this.proceed();
        }
      },
      'fresh',
      (err) => {
        if ([401, 403, 404].includes(err.status)) this.deny();
        else this.blocked.set(true);
      },
    );
  }
  resolve(discard = false) {
    const server = this.conflict(),
      proposal = this.merge();
    if (!server || !proposal) return;
    if (!discard && (this.unresolved() || server.final)) return;
    this.book.set(server);
    this.conflict.set(null);
    this.answers.set({});
    this.blocked.set(false);
    if (discard) {
      this.dirty.set(false);
      this.work.set(upgrade(server.design));
    } else this.stage(proposal.design);
  }
  choose(field: string, value: 'mine' | 'other') {
    this.answers.update((a) => ({ ...a, [field]: value }));
  }
  canDeactivate() {
    return !this.dirty() || confirm(this.i.t('books.discard'));
  }
}

function visibility(d: Design) {
  return [
    d.cover,
    d.soundtrack,
    ...d.pages.map((p) => [
      p.id,
      p.audio,
      ...p.elements.map((e) => [e.id, e.kind, e.media, e.qr, e.attachments?.map((a) => a.id)]),
    ]),
  ];
}
