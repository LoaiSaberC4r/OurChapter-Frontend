import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnDestroy,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { LucideSearch } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { AdminPermissionsService } from '@core/auth/permissions';
import { fallbackErrorKey, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import type { CommandTicket } from '@core/operations/commands';
import {
  AdminDomain,
  UUID_RE,
  type AdminReceiptModel,
  type CoupleInfoModel,
} from '@domains/admin/index';
import { Button } from '@shared/ui/buttons';
import { NoticeView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';

@Component({
  selector: 'oc-admin-search-page',
  imports: [TranslatePipe, LucideSearch, Button, NoticeView, Modal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="oc-stack admin-page" data-testid="admin-search-page">
      <header class="oc-stack heading-group">
        <h1>{{ 'admin-operations.searchTitle' | t }}</h1>
        <p class="lead">{{ 'admin-operations.searchSubtitle' | t }}</p>
      </header>

      @if (feedbackMessage()) {
        <oc-notice
          [tone]="feedbackTone()"
          [dismissLabel]="'common.close' | t"
          (dismiss)="feedbackMessage.set('')"
          data-testid="search-feedback"
        >
          {{ feedbackMessage() }}
        </oc-notice>
      }

      <section class="oc-panel oc-stack form-card">
        @if (spaces().length) {
          <div class="oc-stack field-group">
            <label class="oc-label" for="search-space-select">
              {{ 'admin-operations.searchSelectSpace' | t }}
            </label>
            <select
              id="search-space-select"
              class="oc-input"
              [value]="spaceId()"
              (change)="spaceId.set(selectValue($event))"
            >
              <option value="">{{ 'admin-operations.searchSelectSpacePlaceholder' | t }}</option>
              @for (space of spaces(); track space.id) {
                <option [value]="space.id">{{ space.id }}</option>
              }
            </select>
          </div>
        }

        <div class="oc-stack field-group">
          <label class="oc-label" for="search-space-input">
            {{ 'admin-operations.searchSpaceLabel' | t }}
          </label>
          <input
            id="search-space-input"
            type="text"
            dir="ltr"
            class="oc-input"
            data-testid="search-space-input"
            [value]="spaceId()"
            (input)="spaceId.set(inputValue($event))"
          />
          <small class="oc-metadata">{{ 'admin-operations.searchSpaceHint' | t }}</small>
        </div>

        <div class="oc-row">
          <button
            ocButton
            data-testid="search-rebuild-btn"
            [loading]="submitting()"
            [blocked]="submitting()"
            (click)="promptRebuild()"
          >
            <svg lucideSearch [size]="16" aria-hidden="true"></svg>
            {{ 'admin-operations.searchRebuildAction' | t }}
          </button>
        </div>
      </section>
    </div>

    <oc-modal
      #confirmModal
      [heading]="'admin-operations.searchConfirmTitle' | t"
      [closeLabel]="'common.close' | t"
      [cancelLabel]="'common.cancel' | t"
      [confirmLabel]="'admin-operations.searchRebuildAction' | t"
      (confirmed)="confirmRebuild()"
    >
      <p>{{ 'admin-operations.searchConfirmBody' | t: { space: spaceId().trim() } }}</p>
    </oc-modal>
  `,
  styles: `
    .admin-page {
      gap: var(--s4);
    }
    .heading-group,
    .field-group {
      gap: var(--s1);
    }
    .lead {
      color: var(--muted);
      margin: 0;
    }
    .form-card {
      max-inline-size: 40rem;
      gap: var(--s4);
    }
  `,
})
export class AdminSearchPage implements OnInit, OnDestroy {
  private readonly admin = inject(AdminDomain);
  private readonly permissions = inject(AdminPermissionsService);
  private readonly lifecycle = inject(Lifecycle);
  private readonly i18n = inject(I18n);

  private readonly confirmModal = viewChild.required<Modal>('confirmModal');

  protected readonly spaces = signal<readonly CoupleInfoModel[]>([]);
  protected readonly spaceId = signal('');
  protected readonly submitting = signal(false);
  protected readonly feedbackMessage = signal('');
  protected readonly feedbackTone = signal<'success' | 'danger' | 'warning' | 'info'>('info');

  private pendingTicket?: CommandTicket<AdminReceiptModel>;
  private readonly subs = new Set<Subscription>();
  private readonly unregister: () => void;

  constructor() {
    this.unregister = this.lifecycle.register(() => {
      this.cancelSubs();
      this.pendingTicket?.discard();
      this.pendingTicket = undefined;
      this.spaces.set([]);
    });
  }

  ngOnInit(): void {
    if (this.permissions.hasPermission('couples.read')) {
      const sub = this.admin.listCouples(0).subscribe({
        next: (rows) => this.spaces.set(rows.filter((s) => !s.restricted)),
        error: () => {
          /* space dropdown stays optional */
        },
      });
      this.track(sub);
    }
  }

  protected inputValue(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected selectValue(event: Event): string {
    return (event.target as HTMLSelectElement).value;
  }

  protected promptRebuild(): void {
    if (this.submitting()) return;
    const target = this.spaceId().trim();
    if (!UUID_RE.test(target)) {
      this.feedbackTone.set('warning');
      this.feedbackMessage.set(this.i18n.t('admin-operations.searchInvalidSpace'));
      return;
    }
    this.feedbackMessage.set('');
    this.confirmModal().open();
  }

  protected confirmRebuild(): void {
    const target = this.spaceId().trim();
    if (!UUID_RE.test(target) || this.submitting()) return;
    this.submitting.set(true);
    this.feedbackMessage.set('');
    this.pendingTicket?.discard();
    const ticket = this.admin.prepareSearchRebuild(target);
    this.pendingTicket = ticket;
    const sub = ticket.send().subscribe({
      next: (receipt) => {
        this.submitting.set(false);
        this.pendingTicket = undefined;
        this.feedbackTone.set('success');
        this.feedbackMessage.set(
          this.i18n.t('admin-operations.searchQueuedBanner', { id: receipt.id }),
        );
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        const mapped = mapApiError(err);
        this.feedbackTone.set('danger');
        this.feedbackMessage.set(mapped.title || this.i18n.t(fallbackErrorKey(mapped)));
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
    this.unregister();
    this.cancelSubs();
    this.pendingTicket?.discard();
  }
}
