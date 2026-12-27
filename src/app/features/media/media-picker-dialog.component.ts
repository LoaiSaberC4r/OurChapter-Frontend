import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  OnDestroy,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  LucideCheck,
  LucideEye,
  LucideFileText,
  LucideFilm,
  LucideImage,
  LucideMic,
  LucideMusic,
  LucideSearch,
  LucideUpload,
} from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { TYPES } from '@core/media-transport/upload-rules';
import {
  MEDIA_ACCEPT,
  MediaDomain,
  toMediaAssetRef,
  type MediaAsset,
  type MediaAssetRef,
  type MediaFilterKind,
} from '@domains/media/index';
import { Button } from '@shared/ui/buttons';
import { localPreview } from '@shared/ui/cards';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';
import {
  formatAssetDate,
  formatAssetDuration,
  formatAssetSize,
  mediaAssetTitle,
  mediaKindLabel,
  mediaPreviewAlt,
} from './media-helpers';
import { MediaViewerComponent } from './media-viewer.component';
import { UploadCenterComponent } from './upload-center.component';

type PickerAllowedKind = Exclude<MediaFilterKind, 'all'>;

@Component({
  selector: 'oc-media-picker-dialog',
  imports: [
    TranslatePipe,
    LucideSearch,
    LucideUpload,
    LucideEye,
    LucideCheck,
    LucideImage,
    LucideFilm,
    LucideMusic,
    LucideMic,
    LucideFileText,
    Modal,
    Button,
    NoticeView,
    StateView,
    UploadCenterComponent,
    MediaViewerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <oc-modal
      #dialog
      variant="viewer"
      [heading]="'media.pickerTitle' | t"
      [closeLabel]="'common.close' | t"
      (closed)="onClosed()"
    >
      <div class="picker-root oc-stack" data-testid="media-picker-dialog">
        <div class="oc-row oc-between">
          <p class="oc-metadata">
            @if (mode() === 'single') {
              {{ 'media.pickerSubtitleSingle' | t }}
            } @else {
              {{ 'media.pickerSubtitleMultiple' | t: { max: effectiveMax() } }}
            }
          </p>
          @if (allowUpload()) {
            <button
              ocButton
              variant="secondary"
              data-testid="picker-toggle-upload"
              (click)="showUpload.update((v) => !v)"
            >
              <svg lucideUpload [size]="16" aria-hidden="true"></svg>
              {{ 'media.pickerUploadToggle' | t }}
            </button>
          }
        </div>

        <small class="oc-metadata">{{ 'media.pickerReadyOnlyNote' | t }}</small>

        @if (showUpload() && allowUpload()) {
          <oc-upload-center
            scope="shared"
            [accept]="uploadAccept()"
            [compact]="true"
            (assetReady)="onUploadedAssetReady($event)"
            (viewExisting)="selectById($event)"
          />
        }

        <div class="picker-controls oc-row">
          <div class="search-wrap">
            <label class="oc-sr" for="picker-search-input">{{ 'media.searchLabel' | t }}</label>
            <input
              id="picker-search-input"
              type="search"
              class="search-input"
              data-testid="picker-search"
              [value]="searchText()"
              [placeholder]="'media.searchPlaceholder' | t"
              (input)="onSearchInput($event)"
              (keydown.enter)="loadPage(true)"
            />
            <button
              ocButton
              variant="secondary"
              data-testid="picker-search-submit"
              (click)="loadPage(true)"
            >
              <svg lucideSearch [size]="16" aria-hidden="true"></svg>
              {{ 'media.searchSubmit' | t }}
            </button>
          </div>

          @if (filterChoices().length > 1) {
            <div
              class="oc-row filter-chips"
              role="group"
              [attr.aria-label]="'media.filterTypeLabel' | t"
            >
              @for (opt of filterChoices(); track opt) {
                <button
                  type="button"
                  class="oc-chip"
                  [attr.aria-pressed]="activeFilter() === opt"
                  [attr.data-testid]="'picker-filter-' + opt"
                  (click)="setFilter(opt)"
                >
                  {{ filterLabel(opt) }}
                </button>
              }
            </div>
          }
        </div>

        @if (limitNotice()) {
          <oc-notice tone="warning" data-testid="picker-limit-notice">
            {{ 'media.pickerLimitReached' | t: { max: effectiveMax() } }}
          </oc-notice>
        }

        @if (loading() && !items().length) {
          <oc-state state="loading" [label]="'media.loadingLibrary' | t" />
        } @else if (loadError()) {
          <oc-state
            state="error"
            [label]="'media.loadError' | t"
            [actionLabel]="'common.retry' | t"
            (action)="loadPage(true)"
          />
        } @else if (!items().length) {
          <oc-state
            state="empty"
            [label]="(searchText().trim() ? 'media.noResultsTitle' : 'media.emptyTitle') | t"
          />
        } @else {
          <div class="picker-grid" data-testid="picker-grid">
            @for (item of items(); track item.id; let idx = $index) {
              <article
                class="picker-tile"
                [class.selected]="isSelected(item.id)"
                [attr.data-testid]="'picker-item-' + item.id"
              >
                <button
                  type="button"
                  class="tile-select"
                  [attr.aria-pressed]="isSelected(item.id)"
                  (click)="toggleSelect(item)"
                >
                  <div class="tile-thumb">
                    @if (item.kind === 'photo' || item.kind === 'video') {
                      @if (thumbOf(item.id); as src) {
                        <img [src]="src" [alt]="previewAlt(item)" loading="lazy" />
                      } @else if (item.kind === 'video') {
                        <svg lucideFilm [size]="28" aria-hidden="true"></svg>
                      } @else {
                        <svg lucideImage [size]="28" aria-hidden="true"></svg>
                      }
                    } @else if (item.voice) {
                      <svg lucideMic [size]="28" aria-hidden="true"></svg>
                    } @else if (item.kind === 'audio') {
                      <svg lucideMusic [size]="28" aria-hidden="true"></svg>
                    } @else {
                      <svg lucideFileText [size]="28" aria-hidden="true"></svg>
                    }
                    @if (isSelected(item.id)) {
                      <span class="check-badge" aria-hidden="true">
                        <svg lucideCheck [size]="16"></svg>
                      </span>
                    }
                  </div>
                  <span class="tile-caption">
                    <strong class="tile-title">{{ titleOf(item) }}</strong>
                    <small class="oc-metadata">
                      <bdi>{{ tileMeta(item) }}</bdi>
                    </small>
                  </span>
                </button>
                <button
                  type="button"
                  class="oc-btn ghost icon preview-btn"
                  [attr.aria-label]="'media.actionOpen' | t"
                  [attr.data-testid]="'picker-preview-' + item.id"
                  (click)="openPreview(idx)"
                >
                  <svg lucideEye [size]="16" aria-hidden="true"></svg>
                </button>
              </article>
            }
          </div>

          @if (hasMore()) {
            <div class="load-more">
              <button
                ocButton
                variant="secondary"
                [loading]="loadingMore()"
                (click)="loadPage(false)"
              >
                {{ (loadingMore() ? 'media.loadingMore' : 'media.loadMore') | t }}
              </button>
            </div>
          }
        }

        <footer class="picker-footer oc-row oc-between">
          <div class="oc-row">
            <span class="oc-metadata" role="status" data-testid="picker-selected-count">
              {{ 'media.pickerSelectedCount' | t: { count: selectedIds().length } }}
            </span>
            @if (selectedIds().length) {
              <button ocButton variant="ghost" (click)="clearSelection()">
                {{ 'media.clearSelection' | t }}
              </button>
            }
          </div>
          <div class="oc-row">
            <button ocButton variant="secondary" data-testid="picker-cancel" (click)="cancel()">
              {{ 'common.cancel' | t }}
            </button>
            <button
              ocButton
              data-testid="picker-confirm"
              [blocked]="!selectedIds().length"
              (click)="confirm()"
            >
              {{ 'media.pickerConfirm' | t }}
            </button>
          </div>
        </footer>
      </div>
    </oc-modal>

    <oc-media-viewer #viewer />
  `,
  styles: `
    .picker-root {
      gap: var(--s3);
    }
    .picker-controls {
      gap: var(--s3);
    }
    .search-wrap {
      display: flex;
      gap: var(--s2);
      flex: 1 1 16rem;
      min-inline-size: 0;
    }
    .search-input {
      flex: 1 1 auto;
      min-inline-size: 0;
      min-block-size: var(--target);
      padding-inline: var(--s3);
      border: 1px solid var(--control-outline);
      border-radius: var(--r8);
      background: var(--surface);
      color: var(--text);
      font: inherit;
    }
    .filter-chips {
      gap: var(--s2);
    }
    .picker-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 10.5rem), 1fr));
      gap: var(--s3);
      max-block-size: 46dvh;
      overflow-y: auto;
      padding: var(--s1);
    }
    :host(.compact-picker) .search-wrap button {
      flex: none;
      white-space: nowrap;
    }
    :host(.compact-picker) .filter-chips [aria-pressed='true'] {
      background: var(--primary);
      color: var(--on-primary);
    }
    :host(.compact-picker) .picker-footer {
      position: sticky;
      inset-block-end: 0;
      z-index: 1;
      background: var(--surface);
      padding-block-end: var(--s2);
    }
    :host(.compact-picker) .picker-grid {
      grid-auto-rows: max-content;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 8rem), 1fr));
    }
    :host(.compact-picker) .tile-select {
      grid-template-columns: minmax(0, 1fr);
      gap: 0;
    }
    :host(.compact-picker) .tile-thumb {
      inline-size: 100%;
    }
    :host(.compact-picker) .preview-btn {
      min-inline-size: 44px;
      min-block-size: 44px;
      padding: 0;
    }
    @media (max-width: 600px) {
      :host(.compact-picker) .picker-grid {
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: var(--s2);
      }
      :host(.compact-picker) .tile-caption {
        grid-template-columns: minmax(0, 1fr);
        padding: var(--s1);
        font-size: 12px;
      }
      :host(.compact-picker) .tile-caption small {
        overflow-wrap: anywhere;
      }
      :host(.compact-picker) .check-badge {
        inset-block-start: auto;
        inset-block-end: var(--s1);
        inset-inline-start: var(--s1);
      }
    }
    .picker-tile {
      position: relative;
      border: 1px solid var(--border);
      border-radius: var(--r12);
      background: var(--surface);
      overflow: hidden;
    }
    .picker-tile.selected {
      outline: 2px solid var(--primary);
      border-color: var(--primary);
    }
    .tile-select {
      display: grid;
      inline-size: 100%;
      padding: 0;
      border: 0;
      background: transparent;
      text-align: start;
      cursor: pointer;
      color: inherit;
    }
    .tile-thumb {
      position: relative;
      aspect-ratio: 1;
      background: var(--surface-alt);
      color: var(--primary);
      display: grid;
      place-items: center;
      overflow: hidden;
    }
    .tile-thumb img {
      inline-size: 100%;
      block-size: 100%;
      object-fit: cover;
    }
    .check-badge {
      position: absolute;
      inset-block-start: var(--s2);
      inset-inline-start: var(--s2);
      inline-size: 1.75rem;
      block-size: 1.75rem;
      border-radius: 50%;
      background: var(--primary);
      color: var(--on-primary);
      display: grid;
      place-items: center;
    }
    .tile-caption {
      display: grid;
      gap: 0.15rem;
      padding: var(--s2);
    }
    .tile-title {
      font-size: 0.875rem;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .preview-btn {
      position: absolute;
      inset-block-start: var(--s1);
      inset-inline-end: var(--s1);
      background: var(--surface);
      border: 1px solid var(--border);
      min-inline-size: 2.25rem;
      min-block-size: 2.25rem;
    }
    .load-more {
      display: flex;
      justify-content: center;
    }
    .picker-footer {
      padding-block-start: var(--s3);
      border-block-start: 1px solid var(--border);
    }
  `,
})
export class MediaPickerDialogComponent implements OnDestroy {
  private readonly media = inject(MediaDomain);
  private readonly lifecycle = inject(Lifecycle);
  private readonly i18n = inject(I18n);

  readonly mode = input<'single' | 'multiple'>('single');
  readonly allowedTypes = input<readonly PickerAllowedKind[]>([]);
  readonly maxSelection = input(10);
  readonly allowUpload = input(true);

  readonly confirmed = output<readonly MediaAssetRef[]>();
  readonly cancelled = output<void>();

  private readonly dialog = viewChild.required<Modal>('dialog');
  private readonly viewer = viewChild.required<MediaViewerComponent>('viewer');

  protected readonly items = signal<readonly MediaAsset[]>([]);
  protected readonly loading = signal(false);
  protected readonly loadingMore = signal(false);
  protected readonly loadError = signal(false);
  protected readonly hasMore = signal(false);
  protected readonly searchText = signal('');
  protected readonly activeFilter = signal<MediaFilterKind>('all');
  protected readonly showUpload = signal(false);
  protected readonly limitNotice = signal(false);
  protected readonly thumbs = signal<Readonly<Record<string, string>>>({});
  private readonly selectedMap = signal<ReadonlyMap<string, MediaAsset>>(new Map());
  private readonly pendingSelectIds = new Set<string>();
  private confirmedClosing = false;

  private readonly subs = new Set<Subscription>();
  private readonly unregisterLifecycle: () => void;

  protected readonly effectiveMax = computed(() =>
    this.mode() === 'single' ? 1 : Math.max(1, this.maxSelection()),
  );

  protected readonly selectedIds = computed(() => Array.from(this.selectedMap().keys()));

  protected readonly filterChoices = computed<readonly MediaFilterKind[]>(() => {
    const allowed = this.allowedTypes();
    if (!allowed.length) return ['all', 'photo', 'video', 'audio', 'voice', 'attachment'];
    if (allowed.length === 1) return allowed;
    return ['all', ...allowed];
  });

  protected readonly uploadAccept = computed(() => {
    const allowed = this.allowedTypes();
    if (!allowed.length) return MEDIA_ACCEPT;
    const mimes = new Set<string>();
    for (const kind of allowed) {
      if (kind === 'voice' || kind === 'audio') {
        for (const m of TYPES.audio) mimes.add(m);
      } else {
        for (const m of TYPES[kind]) mimes.add(m);
      }
    }
    return Array.from(mimes).join(',');
  });

  constructor() {
    this.unregisterLifecycle = this.lifecycle.register(() => {
      this.reset();
      this.dialog().close();
    });
  }

  open(initialSelectedIds: readonly string[] = []): void {
    this.confirmedClosing = false;
    this.searchText.set('');
    this.showUpload.set(false);
    this.limitNotice.set(false);
    this.pendingSelectIds.clear();
    for (const id of initialSelectedIds) this.pendingSelectIds.add(id);
    this.selectedMap.set(new Map());

    const allowed = this.allowedTypes();
    this.activeFilter.set(allowed.length === 1 ? (allowed[0] ?? 'all') : 'all');

    this.dialog().open();
    this.loadPage(true);
  }

  close(): void {
    this.dialog().close();
  }

  protected loadPage(resetList: boolean): void {
    if (resetList) {
      this.cancelSubs();
      this.loading.set(true);
      this.loadError.set(false);
    } else {
      if (this.loadingMore()) return;
      this.loadingMore.set(true);
    }

    const offset = resetList ? 0 : this.items().length;
    const filter = this.activeFilter();
    const kind = filter === 'all' ? undefined : filter;
    const allowed = this.allowedTypes();

    const sub = this.media
      .list({
        offset,
        limit: 24,
        scope: 'shared',
        kind,
        search: this.searchText().trim() || undefined,
        sort: 'newest',
      })
      .subscribe({
        next: (page) => {
          // If multiple allowedTypes were configured with "all" active, filter to allowed kinds cleanly.
          const filtered =
            filter === 'all' && allowed.length > 0
              ? page.items.filter((a) => this.matchesAllowed(a, allowed))
              : page.items;
          const merged = resetList ? filtered : [...this.items(), ...filtered];
          this.items.set(merged);
          this.hasMore.set(page.hasMore);
          this.loading.set(false);
          this.loadingMore.set(false);

          if (this.pendingSelectIds.size) {
            this.selectedMap.update((cur) => {
              const next = new Map(cur);
              for (const item of filtered) {
                if (this.pendingSelectIds.has(item.id) && next.size < this.effectiveMax()) {
                  next.set(item.id, item);
                  this.pendingSelectIds.delete(item.id);
                }
              }
              return next;
            });
          }

          for (const item of filtered) {
            if (item.kind === 'photo' || item.kind === 'video') {
              const thumbSub = this.media.acquirePreview(item.id, 'small').subscribe({
                next: (url) => this.thumbs.update((cur) => ({ ...cur, [item.id]: url })),
                error: () => {
                  /* fallback icon */
                },
              });
              this.track(thumbSub);
            }
          }
        },
        error: () => {
          this.loadError.set(resetList);
          this.loading.set(false);
          this.loadingMore.set(false);
        },
      });
    this.track(sub);
  }

  protected onSearchInput(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.searchText.set(event.target.value);
    }
  }

  protected setFilter(kind: MediaFilterKind): void {
    if (this.activeFilter() === kind) return;
    this.activeFilter.set(kind);
    this.loadPage(true);
  }

  protected isSelected(id: string): boolean {
    return this.selectedMap().has(id);
  }

  protected toggleSelect(item: MediaAsset): void {
    this.limitNotice.set(false);
    if (this.mode() === 'single') {
      const next = new Map<string, MediaAsset>();
      if (!this.selectedMap().has(item.id)) {
        next.set(item.id, item);
      }
      this.selectedMap.set(next);
      return;
    }
    const current = this.selectedMap();
    const next = new Map(current);
    if (next.has(item.id)) {
      next.delete(item.id);
    } else if (next.size >= this.effectiveMax()) {
      this.limitNotice.set(true);
      return;
    } else {
      next.set(item.id, item);
    }
    this.selectedMap.set(next);
  }

  protected clearSelection(): void {
    this.limitNotice.set(false);
    this.selectedMap.set(new Map());
  }

  protected onUploadedAssetReady(assetId: string): void {
    this.pendingSelectIds.add(assetId);
    this.loadPage(true);
  }

  protected selectById(assetId: string): void {
    const found = this.items().find((a) => a.id === assetId);
    if (found) {
      if (!this.isSelected(found.id)) this.toggleSelect(found);
      return;
    }
    this.pendingSelectIds.add(assetId);
    this.loadPage(true);
  }

  protected openPreview(index: number): void {
    this.viewer().open(this.items(), index);
  }

  protected confirm(): void {
    const refs = Array.from(this.selectedMap().values(), (asset) => toMediaAssetRef(asset));
    if (!refs.length) return;
    this.confirmedClosing = true;
    this.dialog().close();
    this.confirmed.emit(refs);
  }

  protected cancel(): void {
    this.dialog().close();
  }

  protected onClosed(): void {
    const wasConfirmed = this.confirmedClosing;
    this.reset();
    if (!wasConfirmed) this.cancelled.emit();
  }

  protected filterLabel(kind: MediaFilterKind): string {
    switch (kind) {
      case 'photo':
        return this.i18n.t('media.filterPhoto');
      case 'video':
        return this.i18n.t('media.filterVideo');
      case 'audio':
        return this.i18n.t('media.filterAudio');
      case 'voice':
        return this.i18n.t('media.filterVoice');
      case 'attachment':
        return this.i18n.t('media.filterAttachment');
      default:
        return this.i18n.t('media.filterAll');
    }
  }

  protected thumbOf(id: string): string | null {
    const raw = this.thumbs()[id];
    return raw ? localPreview(raw) : null;
  }

  protected titleOf(item: MediaAsset): string {
    return mediaAssetTitle(item, this.i18n);
  }

  protected previewAlt(item: MediaAsset): string {
    return mediaPreviewAlt(item, this.i18n);
  }

  protected tileMeta(item: MediaAsset): string {
    const parts = [
      mediaKindLabel(item.kind, item.voice, this.i18n),
      formatAssetSize(item.size, this.i18n),
    ];
    const dur = formatAssetDuration(item.seconds, this.i18n);
    if (dur) parts.push(dur);
    else {
      const date = formatAssetDate(item.captured ?? item.created, this.i18n);
      if (date) parts.push(date);
    }
    return parts.join(' · ');
  }

  private matchesAllowed(asset: MediaAsset, allowed: readonly PickerAllowedKind[]): boolean {
    if (asset.kind === 'audio' && asset.voice) {
      return allowed.includes('voice') || allowed.includes('audio');
    }
    return allowed.includes(asset.kind as PickerAllowedKind);
  }

  private track(sub: Subscription): void {
    this.subs.add(sub);
    sub.add(() => this.subs.delete(sub));
  }

  private cancelSubs(): void {
    for (const sub of this.subs) sub.unsubscribe();
    this.subs.clear();
  }

  private reset(): void {
    this.cancelSubs();
    this.items.set([]);
    this.thumbs.set({});
    this.selectedMap.set(new Map());
    this.pendingSelectIds.clear();
    this.loading.set(false);
    this.loadingMore.set(false);
    this.loadError.set(false);
    this.limitNotice.set(false);
    this.confirmedClosing = false;
  }

  ngOnDestroy(): void {
    this.unregisterLifecycle();
    this.reset();
  }
}
