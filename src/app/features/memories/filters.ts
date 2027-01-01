import { Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@core/i18n/i18n';
import { SessionCoordinator } from '@core/auth/session';
import { PrivateRequests } from '@core/operations/private-requests';
import { TagsDomain, type TagModel, type MemoryListQuery } from '@domains/memories/index';
import { WorkspaceDomain, type BookSummaryModel } from '@domains/workspace/index';
import type { CategoryModel } from '@domains/categories/index';

@Component({
  selector: 'oc-explore-filters',
  imports: [FormsModule, TranslatePipe],
  template: `
    <div class="oc-journey">
      <div class="actions">
        <button (click)="begin(panel)">{{ 'memories.advanced' | t }}</button>
        @for (mode of ['personal', 'shared', 'either']; track mode) {
          <button
            [attr.aria-pressed]="
              mode === 'either' ? !!value().favorites : value().favorite === mode
            "
            (click)="favorite(mode)"
          >
            {{
              (mode === 'personal'
                ? 'memories.mine'
                : mode === 'shared'
                  ? 'memories.shared'
                  : 'memories.either'
              ) | t
            }}
          </button>
        }
        @for (key of keys; track key) {
          @if (value()[key]) {
            <button (click)="drop(key)">{{ 'memories.' + labels[key] | t }} ×</button>
          }
        }
      </div>
      <dialog #panel [attr.aria-label]="'memories.advanced' | t">
        <div class="oc-journey">
          <h2>{{ 'memories.advanced' | t }}</h2>
          <div class="flow">
            <label
              >{{ 'memories.by' | t
              }}<select [(ngModel)]="draft.creator">
                <option [ngValue]="undefined">{{ 'memories.all' | t }}</option>
                @for (id of session.space()?.partners; track id) {
                  <option [value]="id">
                    {{ (id === session.account()?.id ? 'memories.you' : 'memories.partner') | t }}
                  </option>
                }
              </select></label
            >
            <label
              >{{ 'memories.mediaType' | t
              }}<select [(ngModel)]="draft.mediaType">
                <option [ngValue]="undefined">{{ 'memories.all' | t }}</option>
                @for (type of ['photo', 'audio', 'video', 'voice', 'attachment']; track type) {
                  <option [value]="type">{{ 'memories.' + type | t }}</option>
                }
              </select></label
            >
            <label
              >{{ 'memories.modFrom' | t }}<input type="datetime-local" [(ngModel)]="from"
            /></label>
            <label
              >{{ 'memories.modUntil' | t }}<input type="datetime-local" [(ngModel)]="until"
            /></label>
            <label
              >{{ 'memories.category' | t
              }}<select multiple [(ngModel)]="draft.categories">
                @for (c of categories(); track c.id) {
                  <option [value]="c.id">{{ c.name }}</option>
                }
              </select></label
            >
            <label
              >{{ 'memories.viewTags' | t
              }}<select multiple [(ngModel)]="draft.tags">
                @for (t of tags(); track t.id) {
                  <option [value]="t.id">{{ t.name }}</option>
                }
              </select></label
            >
            <label
              ><input type="checkbox" [(ngModel)]="draft.allCategories" />{{
                'memories.allCats' | t
              }}</label
            >
            <label
              ><input type="checkbox" [(ngModel)]="draft.allTags" />{{
                'memories.allTags' | t
              }}</label
            >
            <label
              >{{ 'memories.book' | t
              }}<select [(ngModel)]="draft.book">
                <option [ngValue]="undefined">{{ 'memories.all' | t }}</option>
                @for (b of books(); track b.id) {
                  <option [value]="b.id">{{ b.title }}</option>
                }
              </select></label
            >
          </div>
          <div class="actions">
            @if (moreTags()) {
              <button (click)="loadTags(tags().length)">
                {{ 'memories.more' | t }} · {{ 'memories.viewTags' | t }}
              </button>
            }
            @if (moreBooks()) {
              <button (click)="loadBooks(books().length)">
                {{ 'memories.more' | t }} · {{ 'memories.book' | t }}
              </button>
            }
          </div>
          @if (from && until && until < from) {
            <p role="alert">{{ 'memories.dateRangeError' | t }}</p>
          }
          @if (io.error(); as e) {
            <p role="alert">{{ e | t }}</p>
          }
          <div class="actions">
            <button (click)="panel.close()">{{ 'common.cancel' | t }}</button>
            <button
              class="accent"
              [disabled]="!!from && !!until && until < from"
              (click)="apply(panel)"
            >
              {{ 'memories.apply' | t }}
            </button>
          </div>
        </div>
      </dialog>
    </div>
  `,
  styles: `
    dialog {
      margin: auto;
      inline-size: min(42rem, 96vw);
      max-block-size: 90dvh;
      border: 1px solid var(--border);
      border-radius: var(--r16);
      background: var(--surface);
      color: var(--text);
      box-shadow: var(--glass-shadow, var(--shadow));
      padding: var(--s4);
    }
    dialog::backdrop {
      background: var(--overlay);
    }
    @media (max-width: 40rem) {
      dialog {
        margin-block-end: 0;
        inline-size: 100%;
      }
    }
  `,
})
export class ExploreFilters {
  readonly value = input.required<MemoryListQuery>();
  readonly categories = input.required<readonly CategoryModel[]>();
  readonly changed = output<MemoryListQuery>();
  readonly session = inject(SessionCoordinator);
  private readonly workspace = inject(WorkspaceDomain);
  private readonly tagApi = inject(TagsDomain);
  readonly tags = signal<readonly TagModel[]>([]);
  readonly books = signal<BookSummaryModel[]>([]);
  readonly io = new PrivateRequests(() => {
    this.tags.set([]);
    this.books.set([]);
  });
  readonly keys = [
    'creator',
    'categories',
    'tags',
    'modifiedFrom',
    'modifiedUntil',
    'mediaType',
    'book',
  ] as const;
  readonly labels = {
    creator: 'by',
    categories: 'category',
    tags: 'viewTags',
    modifiedFrom: 'modFrom',
    modifiedUntil: 'modUntil',
    mediaType: 'mediaType',
    book: 'book',
  };
  draft: { -readonly [K in keyof MemoryListQuery]: MemoryListQuery[K] } = {};
  from = '';
  until = '';
  readonly moreTags = signal(false);
  readonly moreBooks = signal(false);
  loadTags(offset: number) {
    this.io.read(this.tagApi.list(offset), (t) => {
      this.tags.set(offset ? [...this.tags(), ...t] : t);
      this.moreTags.set(t.length === 50);
    });
  }
  loadBooks(offset: number) {
    this.io.read(
      this.workspace.recentBooks(offset),
      (b) => {
        this.books.set(offset ? [...this.books(), ...b] : b);
        this.moreBooks.set(b.length === 50);
      },
      'books',
    );
  }
  begin(dialog: HTMLDialogElement) {
    this.draft = { ...this.value() };
    this.from = this.draft.modifiedFrom?.slice(0, 16) ?? '';
    this.until = this.draft.modifiedUntil?.slice(0, 16) ?? '';
    this.loadTags(0);
    this.loadBooks(0);
    dialog.showModal();
  }
  apply(dialog: HTMLDialogElement) {
    this.changed.emit({
      ...this.draft,
      categories: this.draft.categories?.length ? this.draft.categories : undefined,
      tags: this.draft.tags?.length ? this.draft.tags : undefined,
      modifiedFrom: this.from ? this.from + ':00Z' : undefined,
      modifiedUntil: this.until ? this.until + ':59.999Z' : undefined,
    });
    dialog.close();
  }
  drop(key: (typeof this.keys)[number]) {
    this.changed.emit({ ...this.value(), [key]: undefined });
  }
  favorite(mode: string) {
    this.changed.emit({
      ...this.value(),
      favorite: mode !== 'either' && this.value().favorite !== mode ? mode : undefined,
      favorites: (mode === 'either' && !this.value().favorites) || undefined,
    });
  }
}
