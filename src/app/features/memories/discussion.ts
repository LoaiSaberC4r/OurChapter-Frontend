import {
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideHeart, LucideMessageCircle, LucideSparkles } from '@lucide/angular';
import { SessionCoordinator } from '@core/auth/session';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { PrivateRequests } from '@core/operations/private-requests';
import { MemoriesDomain } from '@domains/memories/index';
import type { components } from '@generated/api';
import { DialogService } from '@shared/ui/dialog';

type Entry = components['schemas']['InteractionView'];
type Social = components['schemas']['Engagement'];

@Component({
  selector: 'oc-social',
  imports: [TranslatePipe, FormsModule, LucideHeart, LucideSparkles, LucideMessageCircle],
  template: ` @if (summary(); as s) {
    <section
      class="oc-journey"
      [class.is-expanded]="expanded()"
      [class.is-compact]="compact()"
      [class.is-paper]="paper()"
      [attr.aria-label]="'memories.reactions' | t"
    >
      <div class="actions">
        <button
          type="button"
          class="social-btn"
          [disabled]="io.busy()"
          [attr.aria-pressed]="!!s.personal"
          [attr.aria-label]="'memories.mine' | t"
          [attr.title]="'memories.mine' | t"
          (click)="favorite('favorite', s.personal)"
        >
          <svg lucideHeart [size]="15" aria-hidden="true"></svg>
          @if (!compact()) {
            <span>{{ 'memories.mine' | t }}</span>
          }
        </button>
        <button
          type="button"
          class="social-btn"
          [disabled]="io.busy()"
          [attr.aria-pressed]="!!s.shared"
          [attr.aria-label]="'memories.shared' | t"
          [attr.title]="'memories.shared' | t"
          (click)="favorite('shared-favorite', s.shared)"
        >
          <svg lucideSparkles [size]="15" aria-hidden="true"></svg>
          @if (!compact()) {
            <span>{{ 'memories.shared' | t }}</span>
          }
        </button>
        <span
          class="comment-count"
          [attr.aria-label]="('memories.comments' | t) + ' ' + i18n.number(+s.comments)"
        >
          <svg lucideMessageCircle [size]="14" aria-hidden="true"></svg>
          @if (!compact()) {
            <span>{{ 'memories.comments' | t }} ·</span>
          }
          <span>{{ i18n.number(+s.comments) }}</span>
        </span>
      </div>
      <div class="actions">
        @for (icon of icons; track icon) {
          @if (expanded() || s.reactions[icon]) {
            <button
              type="button"
              [disabled]="io.busy()"
              [attr.aria-label]="
                ('memories.reactions' | t) +
                ' ' +
                icon +
                ' ' +
                i18n.number(+(s.reactions[icon] ?? 0))
              "
              [attr.aria-pressed]="s.reaction === icon"
              (click)="react(s, icon)"
            >
              {{ icon }} {{ i18n.number(+(s.reactions[icon] ?? 0)) }}
            </button>
          }
        }
      </div>
      @if (expanded()) {
        <h2>{{ 'memories.comments' | t }}</h2>
        @if (io.loading()) {
          <p role="status">{{ 'common.loading' | t }}</p>
        }
        @if (more()) {
          <button (click)="load(true)" [disabled]="io.loading()">{{ 'memories.older' | t }}</button>
        }
        @for (row of comments(); track row.id) {
          <article class="sheet" [class.inset]="row.parent">
            <div class="actions">
              <strong
                ><bdi>{{ row.author }}</bdi></strong
              ><small
                >{{ i18n.instant(row.at) }}
                @if (row.edited && row.body) {
                  · {{ 'memories.edited' | t }}
                }
              </small>
            </div>
            @if (row.parent) {
              <small
                >{{ 'memories.replyTo' | t }} <bdi>{{ parent(row.parent) }}</bdi></small
              >
            }
            <p dir="auto" class="prose">{{ row.body ?? ('memories.deletedComment' | t) }}</p>
            @if (row.body) {
              <div class="actions">
                <button (click)="choose(row, false)">{{ 'memories.reply' | t }}</button>
                @if (row.userId === user()?.id) {
                  <button (click)="choose(row, true)">{{ 'memories.edit' | t }}</button>
                  <button [disabled]="io.busy()" (click)="remove(row)">
                    {{ 'memories.delete' | t }}
                  </button>
                }
              </div>
            }
          </article>
        } @empty {
          @if (!io.loading()) {
            <p>{{ 'memories.none' | t }}</p>
          }
        }
        @if (context(); as entry) {
          <div class="actions">
            {{ (editing() ? 'memories.edit' : 'memories.replyTo') | t }}
            <bdi>{{ entry.author }}</bdi><button (click)="reset()">
              {{ 'common.cancel' | t }}
            </button>
          </div>
        }
        <label
          >{{ 'memories.comments' | t
          }}<textarea
            dir="auto"
            [disabled]="io.busy()"
            maxlength="4000"
            rows="3"
            [(ngModel)]="body"
          ></textarea>
        </label>
        <button class="accent" [disabled]="io.busy() || !body().trim()" (click)="post()">
          {{ (editing() ? 'memories.save' : 'memories.send') | t }}
        </button>
      }
      @if (io.error(); as error) {
        <p role="alert">
          {{ error | t }} <button (click)="reload()">{{ 'common.retry' | t }}</button>
        </p>
      }
    </section>
  }`,
  styles: `
    .oc-journey {
      gap: 0.45rem;
    }
    .oc-journey.is-expanded {
      gap: 0.75rem;
      padding: clamp(1rem, 2.4vw, 1.5rem);
      border-radius: 1.35rem;
      background: var(--glass-bg, var(--surface));
      border: 1px solid var(--glass-border, var(--border));
      box-shadow: var(--glass-shadow, none);
    }
    .oc-journey.is-paper {
      padding: 0;
      border: 0;
      border-radius: 0;
      background: transparent;
      box-shadow: none;
      color: #1b1640;
      --social-bg: rgba(79, 70, 229, 0.08);
      --social-border: rgba(79, 70, 229, 0.24);
      --social-fg: #261e56;
      --social-active-bg: linear-gradient(135deg, #4338ca 0%, #6d28d9 100%);
      --social-active-border: #4338ca;
      --social-active-fg: #ffffff;
    }
    .oc-journey.is-paper h2 {
      color: #151034;
    }
    .oc-journey.is-paper .sheet {
      background: rgba(255, 255, 255, 0.88);
      border: 1px solid rgba(79, 70, 229, 0.16);
      color: #1b1640;
      border-radius: 0.9rem;
    }
    .oc-journey.is-paper small {
      color: #524a78;
    }
    .oc-journey.is-paper label {
      color: #261e56;
    }
    .oc-journey.is-paper textarea {
      background: #ffffff;
      color: #151034;
      border: 1px solid rgba(79, 70, 229, 0.28);
      border-radius: 0.85rem;
    }
    .oc-journey h2 {
      margin: 0;
      font-family: var(--display);
      font-size: 1.2rem;
    }
    .oc-journey .sheet {
      background: rgba(12, 9, 30, 0.68);
      border-color: rgba(199, 210, 254, 0.2);
    }
    .oc-journey :is(button, .action) {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.35rem;
      padding: 0.35rem 0.78rem;
      font-size: 0.84rem;
      border-radius: 999px;
      background: var(--social-bg, rgba(255, 255, 255, 0.08));
      border-color: var(--social-border, rgba(199, 210, 254, 0.28));
      color: var(--social-fg, #e0e7ff);
    }
    .oc-journey.is-compact .social-btn {
      padding: 0.38rem;
      min-inline-size: 2.35rem;
      min-block-size: 2.35rem;
    }
    .oc-journey .comment-count {
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
      font-size: 0.82rem;
      font-weight: 600;
      color: var(--social-fg, #c7d2fe);
      padding-inline: 0.35rem;
    }
    .oc-journey :is(button, .action):is([aria-pressed='true'], .accent) {
      background: var(--social-active-bg, linear-gradient(135deg, #4338ca 0%, #7c3aed 100%));
      border-color: var(--social-active-border, rgba(253, 230, 138, 0.55));
      color: var(--social-active-fg, #ffffff);
    }
    .oc-journey textarea {
      background: rgba(12, 9, 30, 0.86);
      border-color: rgba(199, 210, 254, 0.34);
      color: #f8f7ff;
    }
  `,
})
export class Discussion {
  readonly id = input.required<string>();
  readonly summary = input<Social | null>();
  readonly expanded = input(false);
  readonly compact = input(false);
  readonly paper = input(false);
  readonly changed = output<void>();
  readonly i18n = inject(I18n);
  readonly user = inject(SessionCoordinator).account;
  private readonly api = inject(MemoriesDomain);
  readonly icons = ['❤️', '😍', '😂', '🥹', '👏', '👍', '😮', '💕'];
  private readonly dialog = inject(DialogService);
  readonly rows = signal<Entry[]>([]);
  readonly more = signal(false);
  readonly context = signal<Entry | null>(null);
  readonly editing = signal(false);
  readonly body = signal('');
  readonly io = new PrivateRequests(() => {
    this.reset();
    this.rows.set([]);
  });
  readonly comments = computed(() => {
    const rows = this.rows()
      .filter((x) => x.kind === 'comment')
      .reverse();
    const byId = new Set(rows.map((x) => x.id));
    const children = new Map<string, Entry[]>();
    for (const x of rows) {
      const key = x.parent && byId.has(x.parent) ? x.parent : '';
      children.set(key, [...(children.get(key) ?? []), x]);
    }
    const out: Entry[] = [];
    const visit = (parent: string) => {
      for (const x of children.get(parent) ?? []) {
        out.push(x);
        visit(x.id);
      }
    };
    visit('');
    return out;
  });
  constructor() {
    effect(() => {
      const id = this.id();
      const s = this.summary();
      if (this.expanded() && id && s) untracked(() => this.load(false));
    });
  }
  parent(id: string) {
    const row = this.rows().find((x) => x.id === id);
    return row
      ? (row.body?.slice(0, 100) ?? this.i18n.t('memories.deletedComment'))
      : this.i18n.t('memories.older');
  }
  load(older: boolean) {
    const prev = older ? this.rows() : [];
    this.io.read(
      this.api.interactions(this.id(), prev.length),
      (list) => {
        this.rows.set([...new Map([...prev, ...list].map((x) => [x.id, x])).values()]);
        this.more.set(list.length === 50);
      },
      'main',
      () => this.rows.set([]),
    );
  }
  reset() {
    this.context.set(null);
    this.body.set('');
    this.editing.set(false);
  }
  async choose(row: Entry, edit: boolean) {
    if (this.body()) {
      const ok = await this.dialog.confirm({
        title: this.i18n.t('memories.unsavedTitle'),
        message: this.i18n.t('memories.discard'),
        danger: true,
      });
      if (!ok) return;
    }
    this.context.set(row);
    this.editing.set(edit);
    this.body.set(edit ? (row.body ?? '') : '');
  }
  reload() {
    this.changed.emit();
  }
  favorite(kind: string, id: string | null) {
    this.io.write(
      id ? this.api.removeInteraction(id) : this.api.interact({ kind, target: this.id() }),
      () => this.changed.emit(),
      () => this.changed.emit(),
    );
  }
  react(s: Social, icon: string) {
    this.io.write(
      s.reaction === icon && s.reactionId
        ? this.api.removeInteraction(s.reactionId, Number(s.reactionVersion))
        : this.api.interact({
            kind: 'reaction',
            body: icon,
            target: this.id(),
            version: s.reactionVersion,
          }),
      () => this.changed.emit(),
      () => this.changed.emit(),
    );
  }
  post() {
    const row = this.context();
    const body = this.body();
    if (!body.trim() || body.length > 4000) return;
    this.io.write(
      row && this.editing()
        ? this.api.editComment(row.id, +row.version, body)
        : this.api.interact({ target: this.id(), kind: 'comment', body, parent: row?.id }),
      () => {
        this.reset();
        this.changed.emit();
      },
    );
  }
  async remove(row: Entry) {
    const ok = await this.dialog.confirm({
      title: this.i18n.t('memories.delete'),
      message: this.i18n.t('memories.confirm'),
      confirmLabel: this.i18n.t('memories.delete'),
      danger: true,
    });
    if (ok)
      this.io.write(this.api.removeInteraction(row.id, +row.version), () => {
        if (this.context()?.id === row.id) this.reset();
        this.changed.emit();
      });
  }
}
