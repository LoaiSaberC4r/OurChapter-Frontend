import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucidePanelRightOpen } from '@lucide/angular';
import { TranslatePipe } from '@core/i18n/i18n';
import { Identity, Language } from '@layouts/identity';
import { Button, Link } from '@shared/ui/buttons';
import { PhotoCard } from '@shared/ui/cards';
import { StateView, NoticeView, NoticeQueue } from '@shared/ui/feedback';
import { Menu } from '@shared/ui/menu';
import { Modal } from '@shared/ui/modal';
import { Trail } from '@shared/ui/navigation';
import { Segments } from '@shared/ui/selection';
import { Gallery } from './gallery';
import { Fixtures } from './fixtures';
import { JobTable } from './job-table';
import { SampleForm } from './sample-form';
import { TransferSamples } from './transfers';

@Component({
  selector: 'oc-catalog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [Fixtures, NoticeQueue],
  imports: [
    RouterLink,
    LucidePanelRightOpen,
    TranslatePipe,
    Identity,
    Language,
    Button,
    Link,
    PhotoCard,
    StateView,
    NoticeView,
    Menu,
    Modal,
    Trail,
    Segments,
    Gallery,
    JobTable,
    SampleForm,
    TransferSamples,
  ],
  templateUrl: './catalog.html',
  styleUrl: './catalog.scss',
})
export class Catalog {
  protected readonly fixture = inject(Fixtures);
  protected readonly notifications = inject(NoticeQueue);
  private readonly i18n = this.fixture.language;
  protected readonly width = signal('auto');
  protected readonly layout = signal('grid');
  protected readonly selected = signal(false);
  protected readonly failed = signal(true);
  protected readonly routes = ['auth', 'workspace', 'studio', 'reader', 'admin'];
  protected readonly crumbs = computed(() => [
    { label: this.i18n.t('ui-catalog.public'), path: '/' },
    { label: this.i18n.t('ui-catalog.title'), path: '/dev/catalog' },
  ]);
  protected readonly sizes = computed(() =>
    ['auto', 'mobile', 'tablet'].map((value) => ({
      value,
      label: this.i18n.t(`ui-catalog.${value}`),
    })),
  );
  protected notify() {
    this.notifications.show({ key: 'local', tone: 'success', text: 'ui-catalog.confirmed' });
  }
}
