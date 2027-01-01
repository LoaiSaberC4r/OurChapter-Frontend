import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnDestroy,
  OnInit,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import {
  LucideGitMerge,
  LucidePencil,
  LucideRefreshCw,
  LucideSearch,
  LucideTag,
  LucideTrash2,
} from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { fallbackErrorKey, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { memoryNumeric, TagsDomain, type TagModel } from '@domains/memories/index';
import { Field, type Option } from '@shared/forms/fields';
import { Button } from '@shared/ui/buttons';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';
import { ScrollAwaken } from '@shared/motion/scroll-awaken';
import { LivingText } from '@shared/typography/living-text';
import { trimmedTextValidator } from '@shared/utils/validators';
import { MemoryEmblem } from './memory-emblem';

const PAGE_SIZE = 50;

@Component({
  selector: 'oc-tags-manager',
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    LucideTag,
    LucideRefreshCw,
    LucideSearch,
    LucidePencil,
    LucideGitMerge,
    LucideTrash2,
    Field,
    Button,
    NoticeView,
    StateView,
    Modal,
    ScrollAwaken,
    LivingText,
    MemoryEmblem,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="tags-panel oc-stack"
      ocScrollAwaken
      aria-labelledby="tags-heading"
      data-testid="tags-manager"
    >
      <div class="panel-header oc-row oc-between">
        <div class="header-identity">
          <oc-memory-emblem kind="tags" [active]="loading()" />
          <div class="oc-stack heading-group">
            <oc-living-text
              class="panel-whisper"
              [text]="'memories.tagsWhisper' | t"
              variant="handwritten"
              reveal="ink"
              [durationMs]="1500"
            />
            <h2 id="tags-heading">
              <oc-living-text
                tag="span"
                variant="inherit"
                [text]="'memories.tagsManagerTitle' | t"
                reveal="curtain"
                [durationMs]="1300"
              />
            </h2>
            <p class="oc-metadata">{{ 'memories.tagsManagerSubtitle' | t }}</p>
          </div>
        </div>
        <button
          ocButton
          variant="secondary"
          data-testid="tags-refresh"
          [loading]="loading()"
          (click)="loadTags(true)"
        >
          <svg lucideRefreshCw [size]="16" aria-hidden="true"></svg>
          {{ 'memories.refreshAction' | t }}
        </button>
      </div>

      @if (bannerMessage()) {
        <oc-notice
          [tone]="bannerTone()"
          [dismissLabel]="'common.close' | t"
          (dismiss)="bannerMessage.set('')"
          data-testid="tags-status-notice"
        >
          {{ bannerMessage() }}
        </oc-notice>
      }

      @if (loading() && !tags().length) {
        <oc-state state="loading" [label]="'memories.tagsManagerLoading' | t" />
      } @else if (loadError()) {
        <oc-state
          state="error"
          [label]="'memories.tagsManagerError' | t"
          [actionLabel]="'common.retry' | t"
          (action)="loadTags(true)"
        />
      } @else if (!tags().length) {
        <div class="oc-panel empty-card oc-stack" data-testid="tags-empty">
          <h3>{{ 'memories.tagsManagerEmptyTitle' | t }}</h3>
          <p class="oc-metadata">{{ 'memories.tagsManagerEmptyBody' | t }}</p>
        </div>
      } @else {
        <ul class="tags-list oc-stack" data-testid="tags-list">
          @for (tag of tags(); track tag.id) {
            <li class="tag-row oc-panel oc-row oc-between" [attr.data-testid]="'tag-row-' + tag.id">
              <div class="oc-row tag-info">
                <span class="tag-icon" aria-hidden="true">
                  <svg lucideTag [size]="18"></svg>
                </span>
                <div class="oc-stack tag-text">
                  <strong
                    ><bdi>{{ tag.name }}</bdi></strong
                  >
                  <small class="oc-metadata" data-testid="tag-uses">
                    {{ 'memories.tagsManagerUses' | t: { count: usesOf(tag) } }}
                  </small>
                </div>
              </div>

              <div class="oc-row tag-actions">
                <button
                  ocButton
                  variant="secondary"
                  [attr.data-testid]="'tag-filter-' + tag.id"
                  (click)="filterByTag.emit(tag.name)"
                >
                  <svg lucideSearch [size]="15" aria-hidden="true"></svg>
                  {{ 'memories.tagsManagerFilterAction' | t }}
                </button>
                <button
                  ocButton
                  variant="ghost"
                  [attr.data-testid]="'tag-rename-' + tag.id"
                  [blocked]="busy()"
                  (click)="openRename(tag)"
                >
                  <svg lucidePencil [size]="15" aria-hidden="true"></svg>
                  {{ 'memories.tagsManagerRenameAction' | t }}
                </button>
                <button
                  ocButton
                  variant="ghost"
                  [attr.data-testid]="'tag-merge-' + tag.id"
                  [blocked]="busy() || tags().length < 2"
                  (click)="openMerge(tag)"
                >
                  <svg lucideGitMerge [size]="15" aria-hidden="true"></svg>
                  {{ 'memories.tagsManagerMergeAction' | t }}
                </button>
                <button
                  ocButton
                  variant="danger"
                  [attr.data-testid]="'tag-delete-' + tag.id"
                  [blocked]="busy()"
                  (click)="openDelete(tag)"
                >
                  <svg lucideTrash2 [size]="15" aria-hidden="true"></svg>
                  {{ 'memories.tagsManagerDeleteAction' | t }}
                </button>
              </div>
            </li>
          }
        </ul>

        @if (hasMore()) {
          <div class="oc-row">
            <button
              ocButton
              variant="secondary"
              data-testid="tags-load-more"
              [loading]="loadingMore()"
              (click)="loadTags(false)"
            >
              {{ 'memories.tagsManagerLoadMore' | t }}
            </button>
          </div>
        }
      }
    </section>

    <oc-modal
      #renameModal
      [heading]="'memories.tagsRenameTitle' | t"
      [closeLabel]="'common.close' | t"
      (closed)="renameTarget.set(null)"
    >
      <form
        class="oc-stack"
        [formGroup]="renameForm"
        (ngSubmit)="submitRename()"
        novalidate
        data-testid="tag-rename-form"
      >
        @if (dialogError()) {
          <oc-notice tone="danger">{{ dialogError() }}</oc-notice>
        }
        <oc-field
          id="tag-rename-input"
          testId="tag-rename-input"
          [label]="'memories.tagsRenameLabel' | t"
          [control]="renameControl"
          [required]="true"
          [maxLength]="100"
          [error]="renameError()"
        />
        <div class="oc-row oc-between">
          <button
            ocButton
            type="button"
            variant="secondary"
            [blocked]="busy()"
            (click)="renameModal.close()"
          >
            {{ 'common.cancel' | t }}
          </button>
          <button ocButton kind="submit" data-testid="tag-rename-confirm" [loading]="busy()">
            {{ 'memories.tagsRenameConfirm' | t }}
          </button>
        </div>
      </form>
    </oc-modal>

    <oc-modal
      #mergeModal
      [heading]="'memories.tagsMergeTitle' | t"
      [closeLabel]="'common.close' | t"
      (closed)="mergeTarget.set(null)"
    >
      @if (mergeTarget(); as source) {
        <div class="oc-stack" data-testid="tag-merge-dialog">
          <p>
            {{ 'memories.tagsMergeBody' | t: { source: source.name, count: usesOf(source) } }}
          </p>
          @if (dialogError()) {
            <oc-notice tone="danger">{{ dialogError() }}</oc-notice>
          }
          @if (mergeOptions().length <= 1) {
            <oc-notice tone="warning">{{ 'memories.tagsMergeNoTargets' | t }}</oc-notice>
          } @else {
            <oc-field
              id="tag-merge-select"
              testId="tag-merge-select"
              type="select"
              [label]="'memories.tagsMergeTargetLabel' | t"
              [required]="true"
              [options]="mergeOptions()"
              [control]="mergeControl"
            />
          }
          <div class="oc-row oc-between">
            <button
              ocButton
              type="button"
              variant="secondary"
              [blocked]="busy()"
              (click)="mergeModal.close()"
            >
              {{ 'common.cancel' | t }}
            </button>
            <button
              ocButton
              type="button"
              data-testid="tag-merge-confirm"
              [loading]="busy()"
              [blocked]="!mergeControl.value || busy()"
              (click)="submitMerge()"
            >
              {{ 'memories.tagsMergeConfirm' | t }}
            </button>
          </div>
        </div>
      }
    </oc-modal>

    <oc-modal
      #deleteModal
      [heading]="'memories.tagsDeleteTitle' | t"
      [closeLabel]="'common.close' | t"
      (closed)="deleteTarget.set(null)"
    >
      @if (deleteTarget(); as tag) {
        <div class="oc-stack" data-testid="tag-delete-dialog">
          <p>{{ 'memories.tagsDeleteBody' | t: { name: tag.name, count: usesOf(tag) } }}</p>
          @if (dialogError()) {
            <oc-notice tone="danger">{{ dialogError() }}</oc-notice>
          }
          <div class="oc-row oc-between">
            <button
              ocButton
              type="button"
              variant="secondary"
              [blocked]="busy()"
              (click)="deleteModal.close()"
            >
              {{ 'common.cancel' | t }}
            </button>
            <button
              ocButton
              type="button"
              variant="danger"
              data-testid="tag-delete-confirm"
              [loading]="busy()"
              (click)="submitDelete()"
            >
              {{ 'memories.tagsDeleteConfirm' | t }}
            </button>
          </div>
        </div>
      }
    </oc-modal>
  `,
  styles: `
    .tags-panel {
      gap: var(--s4);
    }
    .panel-header {
      padding: clamp(1rem, 2.2vw, 1.45rem);
      border-radius: 1.35rem;
      background: var(--glass-bg, var(--surface));
      border: 1px solid var(--glass-border, var(--border));
      box-shadow: var(--glass-shadow, var(--shadow));
    }
    .header-identity {
      display: flex;
      align-items: center;
      gap: 0.9rem;
    }
    .panel-whisper {
      color: var(--warning);
      font-size: 0.98rem;
    }
    .heading-group,
    .tag-text {
      gap: var(--s1);
    }
    .empty-card {
      gap: var(--s2);
      background: var(--glass-bg, var(--surface));
      border-color: var(--glass-border, var(--border));
    }
    .tags-list {
      list-style: none;
      margin: 0;
      padding: 0;
      gap: var(--s3);
    }
    .tag-row {
      gap: var(--s3);
      background: var(--glass-bg, var(--surface));
      border-color: var(--glass-border, var(--border));
      box-shadow: var(--glass-shadow, none);
    }
    .tag-icon {
      inline-size: 2.35rem;
      block-size: 2.35rem;
      border-radius: 0.75rem;
      background: var(--surface-alt);
      color: var(--warning);
      border: 1px solid var(--border);
      display: grid;
      place-items: center;
    }
    .tag-actions {
      gap: var(--s2);
    }
  `,
})
export class TagsManagerComponent implements OnInit, OnDestroy {
  private readonly tagsDomain = inject(TagsDomain);
  private readonly lifecycle = inject(Lifecycle);
  private readonly i18n = inject(I18n);

  readonly filterByTag = output<string>();
  readonly tagsChanged = output<void>();

  private readonly renameModal = viewChild.required<Modal>('renameModal');
  private readonly mergeModal = viewChild.required<Modal>('mergeModal');
  private readonly deleteModal = viewChild.required<Modal>('deleteModal');

  protected readonly tags = signal<readonly TagModel[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadingMore = signal(false);
  protected readonly loadError = signal(false);
  protected readonly hasMore = signal(false);
  protected readonly busy = signal(false);
  protected readonly bannerMessage = signal('');
  protected readonly bannerTone = signal<'success' | 'danger' | 'warning' | 'info'>('info');
  protected readonly dialogError = signal('');

  protected readonly renameTarget = signal<TagModel | null>(null);
  protected readonly mergeTarget = signal<TagModel | null>(null);
  protected readonly deleteTarget = signal<TagModel | null>(null);

  protected readonly renameControl = new FormControl('', {
    nonNullable: true,
    validators: [trimmedTextValidator(100, true)],
  });
  protected readonly renameForm = new FormGroup({
    name: this.renameControl,
  });
  protected readonly mergeControl = new FormControl('', { nonNullable: true });

  private readonly subs = new Set<Subscription>();
  private readonly unregisterLifecycle: () => void;

  protected readonly mergeOptions = computed<readonly Option[]>(() => {
    const sourceId = this.mergeTarget()?.id;
    const opts: Option[] = [
      { value: '', label: this.i18n.t('memories.tagsMergeTargetPlaceholder') },
    ];
    for (const tag of this.tags()) {
      if (tag.id === sourceId) continue;
      opts.push({
        value: tag.id,
        label: `${tag.name} (${this.i18n.number(this.usesOf(tag))})`,
      });
    }
    return opts;
  });

  constructor() {
    this.unregisterLifecycle = this.lifecycle.register(() => {
      this.cancelSubs();
      this.tags.set([]);
    });
  }

  ngOnInit(): void {
    this.loadTags(true);
  }

  loadTags(reset: boolean): void {
    if (reset) {
      this.loading.set(true);
    } else {
      this.loadingMore.set(true);
    }
    this.loadError.set(false);
    const offset = reset ? 0 : this.tags().length;
    const sub = this.tagsDomain.list(offset).subscribe({
      next: (rows) => {
        this.tags.set(reset ? rows : [...this.tags(), ...rows]);
        this.hasMore.set(rows.length >= PAGE_SIZE);
        this.loading.set(false);
        this.loadingMore.set(false);
      },
      error: () => {
        this.loadError.set(true);
        this.loading.set(false);
        this.loadingMore.set(false);
      },
    });
    this.track(sub);
  }

  protected usesOf(tag: TagModel): number {
    return memoryNumeric(tag.uses);
  }

  protected renameError(): string {
    if (!this.renameControl.touched && !this.renameControl.dirty) return '';
    if (this.renameControl.errors?.['maxLength']) return this.i18n.t('memories.tagsMaxLength');
    if (this.renameControl.errors?.['required']) return this.i18n.t('errors.invalid');
    return '';
  }

  protected openRename(tag: TagModel): void {
    this.dialogError.set('');
    this.renameTarget.set(tag);
    this.renameControl.reset(tag.name);
    this.refreshUsage(tag.id, (fresh) => this.renameTarget.set(fresh));
    this.renameModal().open();
  }

  protected openMerge(tag: TagModel): void {
    this.dialogError.set('');
    this.mergeTarget.set(tag);
    this.mergeControl.reset('');
    this.refreshUsage(tag.id, (fresh) => this.mergeTarget.set(fresh));
    this.mergeModal().open();
  }

  protected openDelete(tag: TagModel): void {
    this.dialogError.set('');
    this.deleteTarget.set(tag);
    this.refreshUsage(tag.id, (fresh) => this.deleteTarget.set(fresh));
    this.deleteModal().open();
  }

  protected submitRename(): void {
    const target = this.renameTarget();
    if (!target || this.busy()) return;
    this.renameControl.markAsTouched();
    if (this.renameControl.invalid) return;
    this.busy.set(true);
    this.dialogError.set('');
    const sub = this.tagsDomain
      .rename(target.id, memoryNumeric(target.version), this.renameControl.value)
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.renameModal().close();
          this.bannerTone.set('success');
          this.bannerMessage.set(this.i18n.t('memories.tagsRenameSuccess'));
          this.tagsChanged.emit();
          this.loadTags(true);
        },
        error: (err: unknown) => {
          this.busy.set(false);
          const mapped = mapApiError(err);
          if (mapped.status === 409) {
            this.dialogError.set(this.i18n.t('memories.tagsRenameDuplicate'));
            this.loadTags(true);
          } else {
            this.dialogError.set(mapped.title || this.i18n.t(fallbackErrorKey(mapped)));
          }
        },
      });
    this.track(sub);
  }

  protected submitMerge(): void {
    const source = this.mergeTarget();
    const targetId = this.mergeControl.value;
    const target = this.tags().find((t) => t.id === targetId);
    if (!source || !target || target.id === source.id || this.busy()) return;
    this.busy.set(true);
    this.dialogError.set('');
    const sub = this.tagsDomain
      .merge(source.id, memoryNumeric(source.version), target.id, memoryNumeric(target.version))
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.mergeModal().close();
          this.bannerTone.set('success');
          this.bannerMessage.set(this.i18n.t('memories.tagsMergeSuccess'));
          this.tagsChanged.emit();
          this.loadTags(true);
        },
        error: (err: unknown) => {
          this.busy.set(false);
          const mapped = mapApiError(err);
          if (mapped.status === 409) {
            this.dialogError.set(this.i18n.t('memories.tagsActionConflict'));
            this.loadTags(true);
          } else {
            this.dialogError.set(mapped.title || this.i18n.t(fallbackErrorKey(mapped)));
          }
        },
      });
    this.track(sub);
  }

  protected submitDelete(): void {
    const target = this.deleteTarget();
    if (!target || this.busy()) return;
    this.busy.set(true);
    this.dialogError.set('');
    const sub = this.tagsDomain.delete(target.id, memoryNumeric(target.version)).subscribe({
      next: () => {
        this.busy.set(false);
        this.deleteModal().close();
        this.bannerTone.set('success');
        this.bannerMessage.set(this.i18n.t('memories.tagsDeleteSuccess'));
        this.tagsChanged.emit();
        this.loadTags(true);
      },
      error: (err: unknown) => {
        this.busy.set(false);
        const mapped = mapApiError(err);
        if (mapped.status === 409) {
          this.dialogError.set(this.i18n.t('memories.tagsActionConflict'));
          this.loadTags(true);
        } else {
          this.dialogError.set(mapped.title || this.i18n.t(fallbackErrorKey(mapped)));
        }
      },
    });
    this.track(sub);
  }

  private refreshUsage(id: string, apply: (tag: TagModel) => void): void {
    const sub = this.tagsDomain.usage(id).subscribe({
      next: (fresh) => {
        apply(fresh);
        this.tags.update((list) => list.map((item) => (item.id === fresh.id ? fresh : item)));
      },
      error: () => {
        /* keep list snapshot if usage endpoint returned 404/transient failure */
      },
    });
    this.track(sub);
  }

  private track(sub: Subscription): void {
    this.subs.add(sub);
    sub.add(() => this.subs.delete(sub));
  }

  private cancelSubs(): void {
    for (const sub of this.subs) sub.unsubscribe();
    this.subs.clear();
  }

  ngOnDestroy(): void {
    this.unregisterLifecycle();
    this.cancelSubs();
  }
}
