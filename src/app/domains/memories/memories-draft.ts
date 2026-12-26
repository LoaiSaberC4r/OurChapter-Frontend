import { inject, Injectable, signal } from '@angular/core';
import { ProtectedMedia } from '@core/media-transport/protected-media';
import type { MemoryListQuery, MemoryMediaSeed, ProposedGroupModel } from './memories-models';

export interface ComposerSeedPayload {
  readonly mode: 'media-selection' | 'grouping-accept';
  readonly photos: readonly string[];
  readonly mediaSeeds: readonly MemoryMediaSeed[];
  readonly suggestedDate?: string;
  readonly returnToMedia?: boolean;
  readonly groupProposal?: ProposedGroupModel;
}

/**
 * Strictly ephemeral in-memory handoff for Media Library -> Create Memory,
 * Grouping Preview -> Accept Group, and Memories List filter context.
 * Cleared unconditionally on logout, membership loss, or space switch.
 */
@Injectable({ providedIn: 'root' })
export class MemoryComposerHandoff {
  private readonly media = inject(ProtectedMedia);

  // One pending operation per surface. Resume with authorized GETs only.
  readonly pendingBulk = new Map<boolean, string>();
  private readonly filters = new Map<string, MemoryListQuery>();
  rememberFilters(query: MemoryListQuery) {
    const key = crypto.randomUUID();
    if (this.filters.size >= 40) this.filters.delete(this.filters.keys().next().value ?? '');
    this.filters.set(key, query);
    return key;
  }
  filtersFor(key: string) {
    return this.filters.get(key);
  }
  position: { scroll: number; offset: number; count: number; page: number } | null = null;
  private pendingSeed: ComposerSeedPayload | null = null;
  private readonly lastListQueryState = signal<MemoryListQuery | null>(null);
  private readonly listBannerState = signal<string>('');

  readonly lastListQuery = this.lastListQueryState.asReadonly();
  readonly listBanner = this.listBannerState.asReadonly();

  constructor() {
    this.media.onAccessLoss(() => this.clearAll());
  }

  setMediaSelection(assets: readonly MemoryMediaSeed[]): void {
    const uniquePhotos: MemoryMediaSeed[] = [];
    const seen = new Set<string>();
    for (const asset of assets) {
      if (asset.kind !== 'photo' || seen.has(asset.id)) continue;
      seen.add(asset.id);
      uniquePhotos.push(asset);
    }
    this.pendingSeed = {
      mode: 'media-selection',
      photos: uniquePhotos.map((a) => a.id),
      mediaSeeds: uniquePhotos,
      returnToMedia: true,
    };
  }

  setGroupingProposal(
    proposal: ProposedGroupModel,
    mediaSeeds: readonly MemoryMediaSeed[] = [],
  ): void {
    const uniqueIds = Array.from(new Set(proposal.photos));
    this.pendingSeed = {
      mode: 'grouping-accept',
      photos: uniqueIds,
      mediaSeeds,
      suggestedDate: proposal.date,
      returnToMedia: true,
      groupProposal: proposal,
    };
  }

  consumeSeed(): ComposerSeedPayload | null {
    const current = this.pendingSeed;
    this.pendingSeed = null;
    return current;
  }

  saveListQuery(query: MemoryListQuery): void {
    this.lastListQueryState.set({ ...query });
  }

  setListBanner(message: string): void {
    this.listBannerState.set(message);
  }

  consumeListBanner(): string {
    const msg = this.listBannerState();
    this.listBannerState.set('');
    return msg;
  }

  clearAll(): void {
    this.pendingSeed = null;
    this.pendingBulk.clear();
    this.filters.clear();
    this.position = null;
    this.lastListQueryState.set(null);
    this.listBannerState.set('');
  }
}
