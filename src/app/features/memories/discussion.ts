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
import { SessionCoordinator } from '@core/auth/session';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { PrivateRequests } from '@core/operations/private-requests';
import { MemoriesDomain } from '@domains/memories/index';
import type { components } from '@generated/api';

type Entry = components['schemas']['InteractionView'];
type Social = components['schemas']['Engagement'];

@Component({
  selector: 'oc-social',
  imports: [TranslatePipe, FormsModule],
  template: ` @if (summary(); as s) {
    <section
      class="oc-journey"
      [class.is-expanded]="expanded()"
      [attr.aria-label]="'memories.reactions' | t"
    >
      <div class="actions">
        <button
          type="button"
          [disabled]="io.busy()"
          [attr.aria-pressed]="!!s.personal"
          (click)="favorite('favorite', s.personal)"
        >
          {{ 'memories.mine' | t }}
        </button>
        <button
          type="button"
          [disabled]="io.busy()"
          [attr.aria-pressed]="!!s.shared"
          (click)="favorite('shared-favorite', s.shared)"
        >
          {{ 'memories.shared' | t }}
        </button>
        <small>{{ 'memories.comments' | t }} · {{ i18n.number(+s.comments) }}</small>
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
      padding: 0.35rem 0.8rem;
      font-size: 0.84rem;
      border-radius: 999px;
      background: var(--social-bg, rgba(255, 255, 255, 0.08));
      border-color: var(--social-border, rgba(199, 210, 254, 0.28));
      color: var(--social-fg, #e0e7ff);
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
  readonly changed = output<void>();
  readonly i18n = inject(I18n);
  readonly user = inject(SessionCoordinator).account;
  private readonly api = inject(MemoriesDomain);
  readonly icons = ['❤️', '😍', '😂', '🥹', '👏', '👍', '😮', '💕'];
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
  choose(row: Entry, edit: boolean) {
    if (this.body() && !confirm(this.i18n.t('memories.discard'))) return;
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
  remove(row: Entry) {
    if (confirm(this.i18n.t('memories.confirm')))
      this.io.write(this.api.removeInteraction(row.id, +row.version), () => {
        if (this.context()?.id === row.id) this.reset();
        this.changed.emit();
      });
  }
}
