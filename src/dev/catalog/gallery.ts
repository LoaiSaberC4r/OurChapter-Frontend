import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormControl } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { debounceTime } from 'rxjs';
import { TranslatePipe } from '@core/i18n/i18n';
import { Field } from '@shared/forms/fields';
import { PhotoCard, DateGroup, Stat, CoupleHeader } from '@shared/ui/cards';
import { Lightbox } from '@shared/ui/files';
import { Chip, Segments } from '@shared/ui/selection';
import { StateView } from '@shared/ui/feedback';
import { Fixtures } from './fixtures';

@Component({
  selector: 'oc-gallery',
  imports: [
    TranslatePipe,
    Field,
    PhotoCard,
    DateGroup,
    Stat,
    CoupleHeader,
    Lightbox,
    Chip,
    Segments,
    StateView,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <div class="oc-stack">
    <div class="oc-row oc-between">
      <oc-couple-header
        [preview]="fixture.cards()[0]?.url ?? ''"
        [heading]="'ui-catalog.shared' | t"
        >{{ 'ui-catalog.local' | t }}</oc-couple-header
      >
      <oc-stat
        [label]="'ui-catalog.sample' | t"
        [value]="fixture.language.number(filtered().length)"
      />
    </div>
    <oc-field
      id="search-illustrations"
      type="search"
      [control]="search"
      [label]="'ui-catalog.search' | t"
    />
    <div class="oc-row">
      @if (coast()) {
        <oc-chip
          [label]="'ui-catalog.coast' | t"
          [removeLabel]="'ui-catalog.remove' | t"
          (remove)="coast.set(false)"
        />
      } @else {
        <button type="button" class="oc-chip" (click)="coast.set(true)">
          {{ 'ui-catalog.coast' | t }}
        </button>
      }
      <button type="button" class="oc-btn ghost" (click)="reset()">
        {{ 'ui-catalog.clear' | t }}
      </button>
    </div>
    <oc-segments
      id="gallery-view"
      [tabs]="true"
      [label]="'ui-catalog.menu' | t"
      [options]="fixture.views()"
      [(value)]="view"
    >
      <div class="gallery" [class.timeline]="view() === 'timeline'">
        @for (item of filtered(); track item.url) {
          @if (view() === 'timeline') {
            <oc-date-group [date]="item.date" [label]="fixture.language.civil(item.date)">
              <oc-card
                [title]="item.caption"
                [lockedLabel]="'ui-catalog.locked' | t"
                [preview]="item.url"
                [alt]="item.alt"
                (choose)="viewer.open(item.index)"
              />
            </oc-date-group>
          } @else {
            <oc-card
              [kind]="item.index === 0 ? 'memory' : item.index === 1 ? 'category' : 'media'"
              [title]="item.caption"
              [lockedLabel]="'ui-catalog.locked' | t"
              [preview]="item.url"
              [alt]="item.alt"
              [meta]="fixture.language.civil(item.date)"
              (choose)="viewer.open(item.index)"
            />
          }
        } @empty {
          <oc-state
            state="empty"
            [label]="'ui-catalog.empty' | t"
            [actionLabel]="'ui-catalog.clear' | t"
            (action)="reset()"
          />
        }
      </div>
    </oc-segments>
    <oc-lightbox
      #viewer
      [label]="'ui-catalog.lightbox' | t"
      [previousLabel]="'common.previous' | t"
      [nextLabel]="'common.next' | t"
      [closeLabel]="'common.close' | t"
      [unavailable]="'common.unavailable' | t"
      [items]="fixture.cards()"
    />
  </div>`,
  styles: `
    .gallery {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr));
      gap: 1.2rem;
      margin-block-start: var(--s6);
    }
    .timeline {
      grid-template-columns: minmax(0, 1fr);
      max-width: 26rem;
    }
  `,
})
export class Gallery {
  protected readonly fixture = inject(Fixtures);
  protected readonly view = signal('grid');
  protected readonly search = new FormControl('', { nonNullable: true });
  protected readonly coast = signal(false);
  private readonly term = toSignal(this.search.valueChanges.pipe(debounceTime(200)), {
    initialValue: '',
  });
  protected readonly filtered = computed(() =>
    this.fixture
      .cards()
      .filter(
        (card) =>
          (!this.coast() || card.index === 0) &&
          card.caption
            .toLocaleLowerCase(this.fixture.language.locale())
            .includes(this.term().toLocaleLowerCase(this.fixture.language.locale())),
      ),
  );
  protected reset() {
    this.coast.set(false);
    this.search.reset();
  }
}
