import { present } from './model';
import { computed, inject, signal } from '@angular/core';
import { LiveResource } from '@core/realtime/live-resource';
import type { CommandTicket } from '@core/operations/commands';
import { Surface } from './base';
import { type Design, type Schema, upgrade, reconcile, same } from './model';
type Book = Schema['BookView'];
type Pending = {
  ticket: CommandTicket<Schema['Receipt']>;
  snapshot: Design;
  uncertain: boolean;
  throttled: number;
};
export abstract class Draft extends Surface {
  readonly live = inject(LiveResource);
  readonly work = signal<Design | null>(null);
  readonly pending = signal<Pending | null>(null);
  readonly blocked = signal(false);
  readonly throttled = signal(false);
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
  readonly canUndo = computed(
    () =>
      !this.book()?.final &&
      !this.conflict() &&
      (this.past().length > 0 ||
        (this.book()?.canUndo === true && !this.dirty() && !this.pending())),
  );
  readonly canRedo = computed(
    () =>
      !this.book()?.final &&
      !this.conflict() &&
      (this.future().length > 0 ||
        (this.book()?.canRedo === true && !this.dirty() && !this.pending())),
  );
  readonly dirty = signal(false);
  readonly loadingSave = signal(false);
  private refreshDue = false;
  private timer?: ReturnType<typeof setTimeout>;
  private throttleTimer?: ReturnType<typeof setTimeout>;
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
          return Number(this.book()?.version ?? version);
        },
        () => this.deny(),
        { unread: false },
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
    clearTimeout(this.throttleTimer);
    this.work.set(null);
    this.pending()?.ticket.discard();
    this.pending.set(null);
    this.blocked.set(false);
    this.throttled.set(false);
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
    // New intent after an uncertain/throttled write must reconcile server version before issuing a fresh ticket.
    const currentPending = this.pending();
    if (currentPending && !this.loadingSave()) {
      clearTimeout(this.throttleTimer);
      currentPending.ticket.discard();
      this.pending.set(null);
      this.throttled.set(false);
      this.blocked.set(false);
      this.refreshDue = true;
    }
    const now = Date.now();
    if (!typing || now - this.lastText > 750) this.past.update((v) => [...v.slice(-39), prior]);
    this.lastText = typing ? now : 0;
    this.future.set([]);
    this.stage(next);
    if (this.refreshDue && !this.loadingSave()) this.refresh();
  }
  undo(redo = false) {
    if (this.conflict() || this.book()?.final || this.inactive()) return;
    const from = redo ? this.future : this.past,
      to = redo ? this.past : this.future,
      next = from().at(-1);
    if (next) {
      to.update((all) => [...all, present(this.work())]);
      from.update((all) => all.slice(0, -1));
      this.lastText = 0;
      this.stage(next);
      return;
    }
    // Author-safe server undo/redo after reload or from another device — never combine with local inversion.
    const book = this.book();
    if (!book || this.dirty() || this.pending() || this.loadingSave()) return;
    if (redo ? book.canRedo !== true : book.canUndo !== true) return;
    const op = redo ? 'POST /api/v1/books/{id}/redo' : 'POST /api/v1/books/{id}/undo';
    const ticket = this.commands.prepare(op, {
      path: { id: this.id },
      body: { version: book.version },
    });
    this.loadingSave.set(true);
    this.io.write(
      ticket.send(),
      (receipt) => {
        this.loadingSave.set(false);
        this.live.acknowledge(Number(receipt.version));
        this.refresh();
      },
      (err) => {
        this.loadingSave.set(false);
        if (err.status === 409) this.refresh();
        else if ([401, 403, 404].includes(err.status)) this.deny();
        else this.blocked.set(true);
      },
    );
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
      if (!this.loadingSave() && !this.throttled()) this.save();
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
      this.throttled() ||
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
    this.pending.set({ snapshot: d, ticket, uncertain: false, throttled: 0 });
    this.transmit();
  }
  retrySave() {
    if (this.io.busy() || this.inactive()) return;
    clearTimeout(this.throttleTimer);
    this.throttled.set(false);
    this.blocked.set(false);
    const current = this.pending();
    if (current) {
      // Only replay the exact same ticket if user intent has not changed; otherwise reconcile first.
      if (same(current.snapshot, this.work())) this.transmit();
      else {
        current.ticket.discard();
        this.pending.set(null);
        this.refresh(true);
      }
    } else this.refresh(true);
  }
  private transmit() {
    const pending = present(this.pending());
    this.loadingSave.set(true);
    this.throttled.set(false);
    this.io.write(
      pending.ticket.send(),
      (receipt) => {
        this.loadingSave.set(false);
        this.pending.set(null);
        this.blocked.set(false);
        this.throttled.set(false);
        const committedVersion = Number(receipt.version);
        if (receipt.id !== this.id || +present(this.book()).version + 1 !== committedVersion) {
          this.refresh();
          return;
        }
        this.live.acknowledge(committedVersion);
        this.book.update((b) => ({
          ...present(b),
          design: pending.snapshot,
          version: present(receipt.version),
          canUndo: true,
          canRedo: false,
        }));
        this.dirty.set(!same(pending.snapshot, this.work()));
        queueMicrotask(() => {
          if (this.refreshDue) this.refresh();
          else this.proceed();
        });
      },
      (err) => {
        this.loadingSave.set(false);
        if (err.status === 429 && pending.throttled < 2) {
          // Server rate-limited before executing mutation: preserve immutable ticket & retry after Retry-After + jitter.
          pending.throttled++;
          this.throttled.set(true);
          const delay =
            Math.max(1000, Math.min(err.retryAfterMs ?? 2000, 60_000)) +
            Math.floor(150 + Math.random() * 500);
          clearTimeout(this.throttleTimer);
          this.throttleTimer = setTimeout(() => {
            this.throttled.set(false);
            if (!this.inactive() && this.pending() === pending && !this.conflict()) {
              this.transmit();
            }
          }, delay);
          return;
        }
        this.after = undefined;
        if (!pending.uncertain && (err.status === 0 || err.status >= 500)) {
          // Uncertain write (lost response or server fault): preserve exact ticket & edits, never auto-retry.
          pending.uncertain = true;
          this.blocked.set(true);
          return;
        }
        pending.ticket.discard();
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
        this.live.acknowledge(+incoming.version);
        // A receipt can omit server defaults. A same-version refresh must still
        // detect withdrawals, which do not advance the document version.
        if (
          +incoming.version === +b.version &&
          same(visibility(b.design), visibility(incoming.design))
        ) {
          if (this.dirty() || resume || this.after) this.proceed();
          return;
        }
        const incomingUpgraded = upgrade(incoming.design);
        this.answers.set({});
        if (this.dirty()) {
          // Lost-response recovery: if our edit already committed on the server, accept cleanly with ZERO duplicate save.
          if (+incoming.version > +b.version && same(incomingUpgraded, present(this.work()))) {
            this.book.set(incoming);
            this.work.set(incomingUpgraded);
            this.dirty.set(false);
            this.blocked.set(false);
            this.conflict.set(null);
            this.proceed();
            return;
          }
          this.past.set([]);
          this.future.set([]);
          this.after = undefined;
          const merged = reconcile(upgrade(b.design), present(this.work()), incomingUpgraded);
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
          if (same(merged.design, incomingUpgraded)) {
            this.work.set(incomingUpgraded);
            this.dirty.set(false);
            this.blocked.set(false);
            this.proceed();
          } else {
            this.stage(merged.design);
          }
        } else {
          this.past.set([]);
          this.future.set([]);
          this.book.set(incoming);
          this.work.set(incomingUpgraded);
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
    const serverDesign = upgrade(server.design);
    if (discard || same(proposal.design, serverDesign)) {
      this.dirty.set(false);
      this.work.set(serverDesign);
    } else this.stage(proposal.design);
  }
  choose(field: string, value: 'mine' | 'other') {
    this.answers.update((a) => ({ ...a, [field]: value }));
  }
  canDeactivate(): boolean | Promise<boolean> {
    if (!this.dirty()) return true;
    return this.dialog.confirm({
      title: this.i.t('books.unsaved'),
      message: this.i.t('books.discard'),
      danger: true,
    });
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
