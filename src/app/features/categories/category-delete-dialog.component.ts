import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnDestroy,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { fallbackErrorKey, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import {
  CategoriesDomain,
  categoryNumeric,
  type CategoryImpactModel,
  type CategoryModel,
} from '@domains/categories/index';
import { Field, type Option } from '@shared/forms/fields';
import { Button } from '@shared/ui/buttons';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';

@Component({
  selector: 'oc-category-delete-dialog',
  imports: [ReactiveFormsModule, TranslatePipe, Modal, Field, Button, NoticeView, StateView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <oc-modal
      #dialog
      [heading]="'categories.deleteTitle' | t"
      [closeLabel]="'common.close' | t"
      (closed)="reset()"
    >
      <div class="delete-body oc-stack" data-testid="category-delete-dialog">
        @if (loadingImpact()) {
          <oc-state state="loading" [label]="'categories.deleteLoadingImpact' | t" />
        } @else if (impactError()) {
          <oc-state
            state="error"
            [label]="'categories.deleteImpactError' | t"
            [actionLabel]="'common.retry' | t"
            (action)="loadImpact()"
          />
        } @else if (target(); as cat) {
          @if (impact(); as imp) {
            @if (affectedCount() === 0 && !imp.replacementRequired) {
              <p>{{ 'categories.deleteNoMemories' | t: { name: cat.name } }}</p>
            } @else {
              @if (affectedCount() > 0) {
                <oc-notice tone="info" data-testid="category-delete-affected">
                  {{
                    'categories.deleteAffectedSummary'
                      | t: { count: affectedCount(), name: cat.name }
                  }}
                </oc-notice>
              }
              @if (exclusiveCount() > 0) {
                <oc-notice tone="warning" data-testid="category-delete-exclusive">
                  {{ 'categories.deleteExclusiveWarning' | t: { count: exclusiveCount() } }}
                </oc-notice>
              } @else if (imp.replacementRequired) {
                <oc-notice tone="warning" data-testid="category-delete-exclusive">
                  {{ 'categories.deleteReplacementRequiredNote' | t }}
                </oc-notice>
              }
            }

            @if (imp.replacementRequired) {
              @if (replacementOptions().length <= 1) {
                <oc-notice tone="danger" data-testid="category-no-replacement">
                  {{ 'categories.deleteNoReplacementAvailable' | t }}
                </oc-notice>
              } @else {
                <oc-field
                  id="category-replacement-select"
                  testId="category-replacement-select"
                  type="select"
                  [label]="'categories.deleteReplacementLabel' | t"
                  [required]="true"
                  [options]="replacementOptions()"
                  [control]="replacementControl"
                  [error]="replacementError()"
                />
              }
            }
          }

          @if (actionError()) {
            <oc-notice tone="danger" data-testid="category-delete-error">
              {{ actionError() }}
            </oc-notice>
          }

          <div class="oc-row oc-between delete-footer">
            <button
              ocButton
              type="button"
              variant="secondary"
              data-testid="category-delete-cancel"
              [blocked]="deleting()"
              (click)="close()"
            >
              {{ 'common.cancel' | t }}
            </button>
            <button
              ocButton
              type="button"
              variant="danger"
              data-testid="category-delete-confirm"
              [loading]="deleting()"
              [blocked]="cannotConfirm()"
              (click)="confirmDelete()"
            >
              {{
                (deleting() ? 'categories.deleteDeleting' : 'categories.deleteConfirmAction') | t
              }}
            </button>
          </div>
        }
      </div>
    </oc-modal>
  `,
  styles: `
    .delete-body {
      gap: var(--s4);
    }
    .delete-footer {
      padding-block-start: var(--s3);
      border-block-start: 1px solid var(--border);
    }
  `,
})
export class CategoryDeleteDialogComponent implements OnDestroy {
  private readonly categoriesDomain = inject(CategoriesDomain);
  private readonly lifecycle = inject(Lifecycle);
  private readonly i18n = inject(I18n);

  readonly deleted = output<string>();

  private readonly dialog = viewChild.required<Modal>('dialog');

  protected readonly target = signal<CategoryModel | null>(null);
  protected readonly allCategories = signal<readonly CategoryModel[]>([]);
  protected readonly loadingImpact = signal(false);
  protected readonly impactError = signal(false);
  protected readonly impact = signal<CategoryImpactModel | null>(null);
  protected readonly deleting = signal(false);
  protected readonly attempted = signal(false);
  protected readonly actionError = signal('');

  protected readonly replacementControl = new FormControl('', { nonNullable: true });

  private readonly subs = new Set<Subscription>();
  private readonly unregisterLifecycle: () => void;

  protected readonly affectedCount = computed(() =>
    categoryNumeric(this.impact()?.affectedMemories),
  );
  protected readonly exclusiveCount = computed(() =>
    categoryNumeric(this.impact()?.exclusiveMemories),
  );

  protected readonly replacementOptions = computed<readonly Option[]>(() => {
    const targetId = this.target()?.id;
    const candidates = this.allCategories().filter((c) => c.id !== targetId);
    // Present visible categories before hidden categories.
    const ordered = [...candidates].sort((a, b) => Number(a.hidden) - Number(b.hidden));
    const opts: Option[] = [
      { value: '', label: this.i18n.t('categories.deleteReplacementPlaceholder') },
    ];
    for (const c of ordered) {
      const label = c.hidden ? `${c.name} (${this.i18n.t('categories.badgeHidden')})` : c.name;
      opts.push({ value: c.id, label });
    }
    return opts;
  });

  protected readonly cannotConfirm = computed(() => {
    if (this.deleting() || this.loadingImpact() || !this.impact()) return true;
    if (this.impact()?.replacementRequired && this.replacementOptions().length <= 1) return true;
    return false;
  });

  constructor() {
    this.unregisterLifecycle = this.lifecycle.register(() => {
      this.reset();
      this.dialog().close();
    });
  }

  open(category: CategoryModel, all: readonly CategoryModel[]): void {
    this.reset();
    this.target.set(category);
    this.allCategories.set(all);
    this.dialog().open();
    this.loadImpact();
  }

  close(): void {
    this.dialog().close();
  }

  protected loadImpact(): void {
    const cat = this.target();
    if (!cat) return;
    this.loadingImpact.set(true);
    this.impactError.set(false);
    this.actionError.set('');
    const sub = this.categoriesDomain.impact(cat.id).subscribe({
      next: (result) => {
        this.impact.set(result);
        this.loadingImpact.set(false);
      },
      error: () => {
        this.impactError.set(true);
        this.loadingImpact.set(false);
      },
    });
    this.track(sub);
  }

  protected replacementError(): string {
    if (!this.attempted()) return '';
    if (this.impact()?.replacementRequired && !this.replacementControl.value) {
      return this.i18n.t('categories.deleteReplacementRequiredError');
    }
    return '';
  }

  protected confirmDelete(): void {
    const cat = this.target();
    const imp = this.impact();
    if (!cat || !imp || this.deleting()) return;
    this.attempted.set(true);
    this.actionError.set('');

    const replacement = this.replacementControl.value || null;
    if (imp.replacementRequired && (!replacement || replacement === cat.id)) {
      return;
    }

    this.deleting.set(true);
    const sub = this.categoriesDomain
      .softDelete(cat.id, categoryNumeric(cat.version), replacement)
      .subscribe({
        next: () => {
          this.deleting.set(false);
          this.deleted.emit(cat.id);
          this.dialog().close();
        },
        error: (err: unknown) => {
          this.deleting.set(false);
          const mapped = mapApiError(err);
          if (mapped.code === 'categories.replacement' || mapped.status === 409) {
            this.actionError.set(this.i18n.t('categories.deleteConflictError'));
            this.loadImpact();
          } else {
            this.actionError.set(mapped.title || this.i18n.t(fallbackErrorKey(mapped)));
          }
        },
      });
    this.track(sub);
  }

  protected reset(): void {
    for (const sub of this.subs) sub.unsubscribe();
    this.subs.clear();
    this.target.set(null);
    this.allCategories.set([]);
    this.loadingImpact.set(false);
    this.impactError.set(false);
    this.impact.set(null);
    this.deleting.set(false);
    this.attempted.set(false);
    this.actionError.set('');
    this.replacementControl.setValue('');
  }

  private track(sub: Subscription): void {
    this.subs.add(sub);
    sub.add(() => this.subs.delete(sub));
  }

  ngOnDestroy(): void {
    this.unregisterLifecycle();
    this.reset();
  }
}
